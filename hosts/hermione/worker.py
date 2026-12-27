#!/usr/bin/env python3
"""Long-lived JSON-lines stdio worker & CLI bridge for Hermione + NTDB Bag.

Zero application / pane logic ("if the daemon knows what a pane is, the
architecture leaked"). Keeps a single `hermione.runtime.Bag` instance hot in RAM
(`w_fast`, `w_slow`, byte-major `blooms`, SQLite FTS5 Clerk) so queries run in
<2 ms and serialize cleanly on one thread.

Protocol (stdin -> stdout, one JSON line per request):
    {"id": 1, "method": "bag.find/1", "params": {"query": "sparrow"}}
  ->
    {"id": 1, "ok": true, "result": {...}}

Also supports one-shot CLI invocation:
    python3 worker.py --bag .eidola-bag --once bag.status/1 '{}'
"""
from __future__ import annotations

import argparse
import base64
from dataclasses import asdict
import json
from pathlib import Path
import re
import signal
import sys
import tempfile
import traceback
from typing import Any, Dict

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

from hermione.ask import ask as hermione_ask, _gaps as hermione_gaps  # noqa: E402
from hermione.runtime import Bag  # noqa: E402

_SAFE_NAME = re.compile(r"[^a-zA-Z0-9._ -]+")


def _clean_filename(name: str, fallback: str = "drop.txt") -> str:
    base = Path(name or fallback).name.strip()
    cleaned = _SAFE_NAME.sub("_", base)[:120].strip(" .")
    if not cleaned:
        return fallback
    if "." not in cleaned:
        cleaned += ".txt"
    return cleaned


def _towers_on_disk(bag: Bag) -> list:
    tp = bag.root / "towers.json"
    if tp.exists():
        try:
            return json.loads(tp.read_text(encoding="utf-8"))
        except Exception:
            return []
    return []


def _enrich_status(bag: Bag) -> Dict[str, Any]:
    st = bag.status()
    gaps_ans = hermione_gaps(bag, "what am I missing")
    gaps_detail = gaps_ans.detail or {}
    heads = sorted(bag.ledger.heads(), key=lambda e: -e.ingested_at)[:50]
    return {
        **st,
        "tier": "hermione-disk",
        "vaults": dict(bag.ledger.vaults),
        "towers": _towers_on_disk(bag),
        "gaps": gaps_detail.get("gaps", []),
        "learned": gaps_detail.get("learned", []),
        "evaluate": bag.evaluate(limit=50),
        "unreachable_items": bag.unreachable()[:30],
        "heads": [
            {
                "entry_id": e.entry_id,
                "sha256": e.sha256,
                "name": e.name,
                "suffix": e.suffix,
                "size": e.size,
                "ingested_at": e.ingested_at,
                "kind": e.kind,
                "parent_id": e.parent_id,
                "presence": e.presence,
                "vault_id": e.vault_id,
                **bag.ledger.whereabouts(e),
            }
            for e in heads
        ],
    }


def dispatch(bag: Bag, method: str, params: Dict[str, Any]) -> Any:
    m = method.strip()
    if m in ("bag.status/1", "status"):
        return _enrich_status(bag)

    if m in ("bag.note/1", "note", "add_note"):
        text = str(params.get("text") or "").strip()
        if not text:
            return {"ingested": 0, "empty": True}
        name = str(params.get("name") or "note").strip() or "note"
        counts = bag.add_note(text, name=name)
        return {**counts, "tier": "hermione-disk"}

    if m in ("bag.ingest/1", "ingest", "add"):
        vault_id = str(params.get("vault_id") or params.get("vault") or "").strip()
        copy_flag = params.get("copy")
        prev_copy = bag.cfg.copy_blobs
        try:
            if isinstance(copy_flag, bool):
                bag.cfg.copy_blobs = copy_flag

            raw_path = params.get("path")
            if isinstance(raw_path, str) and raw_path.strip():
                p = Path(raw_path).expanduser()
                if not p.exists():
                    raise FileNotFoundError(f"Path does not exist: {raw_path}")
                recursive = bool(params.get("recursive", True))
                counts = bag.add(p, recursive=recursive, vault_id=vault_id)
                return {**counts, "tier": "hermione-disk"}

            name = _clean_filename(str(params.get("name") or "drop.txt"))
            if "bytes_b64" in params and params["bytes_b64"]:
                raw_bytes = base64.b64decode(str(params["bytes_b64"]))
            elif "data" in params and not isinstance(params["data"], str):
                name = _clean_filename(str(params.get("name") or "data.json"), "data.json")
                if not name.endswith(".json"):
                    name += ".json"
                raw_bytes = json.dumps(params["data"], indent=2, ensure_ascii=False).encode("utf-8")
            else:
                txt = str(params.get("text") if params.get("text") is not None else params.get("data") or "")
                if not txt.strip():
                    return {"ingested": 0, "empty": True, "tier": "hermione-disk"}
                raw_bytes = txt.encode("utf-8")

            with tempfile.TemporaryDirectory(prefix="hermione_drop_") as td:
                staged = Path(td) / name
                staged.write_bytes(raw_bytes)
                counts = bag.add(staged, recursive=False, vault_id=vault_id)
            return {**counts, "name": name, "tier": "hermione-disk"}
        finally:
            bag.cfg.copy_blobs = prev_copy

    if m in ("bag.find/1", "find"):
        query = str(params.get("query") or "").strip()
        if not query:
            return {"results": [], "outcome": None, "tier": "hermione-disk"}
        limit = max(1, min(100, int(params.get("limit") or 10)))
        learn = bool(params.get("learn", True))
        results, outcome = bag.find(query, limit=limit, learn=learn)
        entries_by_id = {e.entry_id: e for e in bag.ledger.entries()}
        enriched_results = []
        for r in results:
            eid = r.chunk_id.split(":")[0]
            ent = entries_by_id.get(eid)
            where = bag.ledger.whereabouts(ent) if ent else {"reachable": True, "where": "bag"}
            enriched_results.append({
                **asdict(r),
                "entry_id": eid,
                "presence": ent.presence if ent else "here",
                "vault_id": ent.vault_id if ent else "",
                "parent_id": ent.parent_id if ent else "",
                **where,
            })
        return {
            "results": enriched_results,
            "outcome": asdict(outcome),
            "tier": "hermione-disk",
        }

    if m in ("bag.ask/1", "ask"):
        question = str(params.get("question") or params.get("query") or "")
        ans = hermione_ask(bag, question)
        return {
            "text": ans.text,
            "intent": ans.intent,
            "detail": ans.detail,
            "tier": "hermione-disk",
        }

    if m in ("bag.consolidate/1", "consolidate"):
        return {**bag.consolidate(), "tier": "hermione-disk"}

    if m in ("bag.dream/1", "dream"):
        k = max(2, min(24, int(params.get("n_towers") or params.get("k") or 6)))
        top_terms = max(3, min(12, int(params.get("top_terms") or 6)))
        towers = bag.dream(n_towers=k, top_terms=top_terms)
        return {"towers": towers, "tier": "hermione-disk"}

    if m in ("bag.forget/1", "forget"):
        return {**bag.forget(), "tier": "hermione-disk"}

    if m in ("bag.rebuild/1", "rebuild"):
        cortex_only = bool(params.get("cortex_only", False))
        return {**bag.rebuild(cortex_only=cortex_only), "tier": "hermione-disk"}

    if m in ("bag.relearn/1", "relearn"):
        passes = max(1, min(10, int(params.get("passes") or 1)))
        return {"history": bag.relearn(passes=passes), "tier": "hermione-disk"}

    if m in ("bag.vault/1", "vault"):
        op = str(params.get("op") or "list").strip()
        vid = str(params.get("vault_id") or "").strip()
        if op == "attach":
            if not vid or not params.get("path"):
                raise ValueError("attach requires vault_id and path")
            vaults = bag.attach_vault(vid, Path(str(params["path"])))
            return {"vaults": vaults, "unreachable": bag.unreachable(), "tier": "hermione-disk"}
        if op == "detach":
            if not vid:
                raise ValueError("detach requires vault_id")
            vaults = bag.detach_vault(vid)
            return {"vaults": vaults, "unreachable": bag.unreachable(), "tier": "hermione-disk"}
        return {"vaults": dict(bag.ledger.vaults), "unreachable": bag.unreachable(), "tier": "hermione-disk"}

    if m in ("bag.chunk/1", "chunk"):
        cid = str(params.get("chunk_id") or "")
        info = bag.clerk.chunk_info(cid) if cid else None
        return {"chunk": info, "tier": "hermione-disk"}

    if m in ("bag.teach/1", "teach"):
        query = str(params.get("query") or "").strip()
        target = str(params.get("target") or "").strip()
        steps = max(1, min(30, int(params.get("steps") or 6)))
        if not query or not target:
            return {"taught": 0, "tier": "hermione-disk"}
        matched_eids = {
            e.entry_id
            for e in bag.ledger.heads()
            if e.entry_id == target or e.name == target
        }
        cids = [
            cid
            for cid in bag.cortex.ids
            if cid == target or cid.split(":")[0] in matched_eids
        ]
        for _ in range(steps):
            bag.cortex.reinforce(query, cids, [])
        if cids:
            bag.cortex.save()
        return {"taught": len(cids), "chunk_ids": cids, "tier": "hermione-disk"}

    raise ValueError(f"Unknown Hermione worker method: {method!r}")


def main() -> int:
    ap = argparse.ArgumentParser(description="Hermione + NTDB JSON-lines worker")
    ap.add_argument("--bag", default=".eidola-bag", help="Bag directory path")
    ap.add_argument("--once", nargs="*", help="Run one method [json_params] and exit")
    args = ap.parse_args()

    bag = Bag(Path(args.bag))

    def _shutdown(*_a):
        try:
            bag.close()
        finally:
            sys.exit(0)

    signal.signal(signal.SIGINT, _shutdown)
    signal.signal(signal.SIGTERM, _shutdown)

    if args.once is not None:
        method = args.once[0] if len(args.once) >= 1 else "bag.status/1"
        params = json.loads(args.once[1]) if len(args.once) >= 2 else {}
        try:
            res = dispatch(bag, method, params)
            sys.stdout.write(json.dumps({"ok": True, "result": res}, ensure_ascii=False) + "\n")
            return 0
        finally:
            bag.close()

    for line in sys.stdin:
        s = line.strip()
        if not s:
            continue
        req_id = None
        try:
            msg = json.loads(s)
            req_id = msg.get("id")
            method = str(msg.get("method") or "")
            params = msg.get("params") or {}
            if not isinstance(params, dict):
                params = {}
            res = dispatch(bag, method, params)
            out = {"id": req_id, "ok": True, "result": res}
        except Exception as exc:
            out = {
                "id": req_id,
                "ok": False,
                "error": f"{type(exc).__name__}: {exc}",
                "trace": traceback.format_exc(limit=4),
            }
        sys.stdout.write(json.dumps(out, ensure_ascii=False) + "\n")
        sys.stdout.flush()

    bag.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
