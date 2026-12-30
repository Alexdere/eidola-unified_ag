"""Bounded pure expression host (`council-expr/1`) for the Python Oracle.

Matches `core/src/exprhost.ts` and `eidola-studio-0.3/workshop.py` bit-for-bit so authored
`council-expr/1` units execute identically across TypeScript Core and Python Oracle.
"""

from __future__ import annotations

import json
import math
from typing import Any

from .canon import canon_hex, canonical_value, same_value
from .model import leaf, port, unit_id


class ExprRefused(ValueError):
    pass


OPS = {
    "input", "item", "literal", "get",
    "add", "sub", "mul", "div", "min", "max", "sum",
    "len", "concat", "join", "lines", "lower", "strip",
    "unique", "sort", "contains", "eq", "gt", "if",
    "map", "filter", "object", "call",
}

FIELDS = {
    "input": set(),
    "item": set(),
    "literal": {"value"},
    "get": {"from", "path"},
    "add": {"args"},
    "sub": {"args"},
    "mul": {"args"},
    "div": {"args"},
    "min": {"args"},
    "max": {"args"},
    "sum": {"from"},
    "len": {"from"},
    "concat": {"args"},
    "join": {"from", "separator"},
    "lines": {"from"},
    "lower": {"from"},
    "strip": {"from"},
    "unique": {"from"},
    "sort": {"from"},
    "contains": {"args"},
    "eq": {"args"},
    "gt": {"args"},
    "if": {"test", "then", "else"},
    "map": {"from", "body"},
    "filter": {"from", "body"},
    "object": {"fields"},
    "call": {"unit", "input"},
}


def strict_json(text: str) -> Any:
    def pairs(xs):
        out = {}
        for k, v in xs:
            if k in out:
                raise ExprRefused("Duplicate JSON key: " + k)
            out[k] = v
        return out

    def bad(x):
        raise ExprRefused("Non-finite JSON number: " + x)

    try:
        return json.loads(text, object_pairs_hook=pairs, parse_constant=bad)
    except (ValueError, RecursionError) as e:
        raise ExprRefused(str(e)) from e


def bounded(v: Any, depth: int = 0) -> Any:
    if depth > 16:
        raise ExprRefused("Data nesting exceeds 16")
    if v is None or isinstance(v, bool):
        return v
    if isinstance(v, (int, float)):
        if not math.isfinite(v) or abs(v) > 1e100:
            raise ExprRefused("Number outside finite host range")
        if isinstance(v, int) and int(float(v)) != v:
            raise ExprRefused("Integer not exactly binary64")
        return 0.0 if v == 0.0 else v
    if isinstance(v, str):
        if len(v) > 16000:
            raise ExprRefused("String exceeds 16000 characters")
        return v
    if isinstance(v, list):
        if len(v) > 256:
            raise ExprRefused("List exceeds 256 entries")
        return [bounded(x, depth + 1) for x in v]
    if isinstance(v, dict):
        if len(v) > 64 or any(not isinstance(k, str) or len(k) > 128 for k in v):
            raise ExprRefused("Map exceeds host limits")
        return canonical_value({k: bounded(x, depth + 1) for k, x in v.items()})
    raise ExprRefused("Only JSON values are supported")


def _extract_declared_expr(u: dict | None) -> dict | None:
    if not u or u.get("cls") != "pure" or u.get("powers"):
        return None
    b = u.get("body")
    if isinstance(b, dict) and b.get("@") == "host/1" and b.get("lang") == "council-expr/1":
        return strict_json(b["src"])
    return None


def validate_expr(expr: Any, units: dict[str, dict]) -> dict:
    nodes = 0
    refs: set[str] = set()

    def visit(e: Any, depth: int = 0, in_map: bool = False) -> None:
        nonlocal nodes
        nodes += 1
        if nodes > 64 or depth > 12:
            raise ExprRefused("Expression exceeds 64 nodes / 12 levels")
        if not isinstance(e, dict) or e.get("op") not in OPS:
            raise ExprRefused("Unknown expression operation")
        op = e["op"]
        if set(e) != {"op"} | FIELDS[op]:
            raise ExprRefused("Wrong fields for " + op)
        if op == "item" and not in_map:
            raise ExprRefused("item requires map/filter scope")
        if op == "literal":
            bounded(e["value"])
        if op == "get":
            if not isinstance(e["path"], list) or len(e["path"]) > 12 or any(type(x) not in (int, str) for x in e["path"]):
                raise ExprRefused("Bad field path")
        if op == "join" and (not isinstance(e["separator"], str) or len(e["separator"]) > 64):
            raise ExprRefused("Bad separator")
        if op == "call":
            uid = e["unit"]
            if not isinstance(uid, str) or not uid.startswith("unit:") or _extract_declared_expr(units.get(uid)) is None:
                raise ExprRefused("Calls require an already declared unit ID")
            refs.add(uid)
        for key in ("from", "test", "then", "else", "input"):
            if key in e:
                visit(e[key], depth + 1, in_map)
        if "body" in e:
            visit(e["body"], depth + 1, True)
        if "args" in e:
            if not isinstance(e["args"], list) or not 1 <= len(e["args"]) <= 16:
                raise ExprRefused("args needs 1-16 expressions")
            if op in ("contains", "eq", "gt", "sub", "div") and len(e["args"]) != 2:
                raise ExprRefused(op + " needs two args")
            for a in e["args"]:
                visit(a, depth + 1, in_map)
        if op == "object":
            if not isinstance(e["fields"], dict) or len(e["fields"]) > 32:
                raise ExprRefused("object needs at most 32 fields")
            for k, a in e["fields"].items():
                if not isinstance(k, str) or not k or len(k) > 128:
                    raise ExprRefused("Bad object key")
                visit(a, depth + 1, in_map)

    if len(json.dumps(expr, ensure_ascii=False, sort_keys=True, separators=(",", ":"))) > 16000:
        raise ExprRefused("Definition exceeds 16000 characters")
    visit(expr)
    return {"nodes": nodes, "references": sorted(refs), "powers": [], "host": "council-expr/1"}


def expr_definition(expr: dict, in_port: str = "data", out_port: str = "result") -> tuple[str, dict]:
    src = json.dumps(expr, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False)
    u = leaf("pure", {"@": "host/1", "lang": "council-expr/1", "src": src}, [
        port(in_port, "in", "any"),
        port(out_port, "out", "any"),
    ], [])
    return unit_id(u), u


def evaluate_expr(expr: dict, data: Any, units: dict[str, dict]) -> Any:
    clean_data = bounded(data)
    validate_expr(expr, units)
    budget = [2048]

    def num(v: Any) -> float:
        if isinstance(v, bool) or not isinstance(v, (int, float)):
            raise ExprRefused("Expected a number")
        return float(v)

    def seq(v: Any) -> list:
        if not isinstance(v, list):
            raise ExprRefused("Expected a list")
        return v

    def text(v: Any) -> str:
        if not isinstance(v, str):
            raise ExprRefused("Expected text")
        return v

    def ev(e: dict, d: Any, item: Any = None, depth: int = 0) -> Any:
        budget[0] -= 1
        if budget[0] < 0:
            raise ExprRefused("Execution exceeds 2048 steps")
        if depth > 4:
            raise ExprRefused("Nested unit calls exceed 4")
        op = e["op"]
        sub = lambda x: ev(x, d, item, depth)
        if op == "input":
            v = d
        elif op == "item":
            v = item
        elif op == "literal":
            v = e["value"]
        elif op == "get":
            v = sub(e["from"])
            for k in e["path"]:
                if isinstance(v, dict) and isinstance(k, str) and k in v:
                    v = v[k]
                elif isinstance(v, list) and type(k) is int and 0 <= k < len(v):
                    v = v[k]
                else:
                    raise ExprRefused("Missing/incompatible field " + str(k))
        elif op in ("map", "filter"):
            xs = seq(sub(e["from"]))
            v = []
            for x in xs:
                r = ev(e["body"], d, x, depth)
                if op == "map":
                    v.append(r)
                elif r is True:
                    v.append(x)
        elif op == "object":
            v = {k: sub(x) for k, x in e["fields"].items()}
        elif op == "call":
            child_ast = _extract_declared_expr(units.get(e["unit"]))
            if child_ast is None:
                raise ExprRefused("Unit not declared")
            v = ev(child_ast, sub(e["input"]), None, depth + 1)
        elif op == "if":
            v = sub(e["then"] if sub(e["test"]) is True else e["else"])
        elif "args" in e:
            xs = [sub(x) for x in e["args"]]
            if op == "add":
                v = sum(num(x) for x in xs)
            elif op == "sub":
                v = num(xs[0]) - num(xs[1])
            elif op == "mul":
                v = 1.0
                for x in xs:
                    v *= num(x)
            elif op == "div":
                den = num(xs[1])
                if den == 0.0:
                    raise ExprRefused("Division by zero")
                v = num(xs[0]) / den
            elif op == "min":
                v = min(num(x) for x in xs)
            elif op == "max":
                v = max(num(x) for x in xs)
            elif op == "concat":
                strs = [text(x) for x in xs]
                if sum(len(s) for s in strs) > 16000:
                    raise ExprRefused("Concatenation exceeds limit")
                v = "".join(strs)
            elif op == "contains":
                hay, needle = xs[0], xs[1]
                if isinstance(hay, str):
                    if not isinstance(needle, str):
                        raise ExprRefused("String contains requires string needle")
                    v = needle in hay
                elif isinstance(hay, list):
                    v = any(same_value(el, needle) for el in hay)
                elif isinstance(hay, dict):
                    v = isinstance(needle, str) and needle in hay
                else:
                    v = False
            elif op == "eq":
                v = same_value(xs[0], xs[1])
            elif op == "gt":
                v = num(xs[0]) > num(xs[1])
            else:
                raise ExprRefused("Unknown args op " + op)
        else:
            x = sub(e["from"])
            if op == "sum":
                v = sum(num(y) for y in seq(x))
            elif op == "len":
                v = len(x) if isinstance(x, (list, dict, str)) else 0
            elif op == "lower":
                v = text(x).lower()
            elif op == "strip":
                v = text(x).strip()
            elif op == "lines":
                v = text(x).split("\n") if "\r" not in text(x) else text(x).replace("\r\n", "\n").replace("\r", "\n").split("\n")
            elif op == "join":
                strs = [text(y) for y in seq(x)]
                sep = e["separator"]
                if sum(len(s) for s in strs) + len(sep) * max(0, len(strs) - 1) > 16000:
                    raise ExprRefused("Join exceeds limit")
                v = sep.join(strs)
            elif op == "unique":
                v = []
                seen = set()
                for y in seq(x):
                    key = canon_hex(y)
                    if key not in seen:
                        seen.add(key)
                        v.append(y)
            elif op == "sort":
                v = sorted(seq(x), key=lambda y: json.dumps(y, sort_keys=True, separators=(",", ":"), ensure_ascii=False))
            else:
                raise ExprRefused("Unknown unary op " + op)
        return bounded(v)

    result = ev(expr, clean_data)
    if len(json.dumps(result, sort_keys=True, separators=(",", ":"), ensure_ascii=False)) > 32000:
        raise ExprRefused("Result exceeds 32000 characters")
    return result


def resolve_expr_unit(unit: dict, units: dict[str, dict]) -> dict:
    if unit.get("cls") != "pure" or unit.get("powers"):
        raise ExprRefused("council-expr/1 units must be pure with no powers")
    ast = strict_json(unit["body"]["src"])
    validate_expr(ast, units)
    ins = [p for p in unit["ports"] if p["dir"] == "in"]
    outs = [p for p in unit["ports"] if p["dir"] == "out"]

    def cook(inp: dict, _ctx: Any) -> dict:
        if len(ins) == 1:
            pname = ins[0]["name"]
            if pname not in inp:
                return {}
            data = inp[pname]
        elif len(ins) == 0:
            data = None
        else:
            if any(p["name"] not in inp for p in ins):
                return {}
            data = inp
        val = evaluate_expr(ast, data, units)
        if len(outs) == 1:
            return {outs[0]["name"]: val}
        if isinstance(val, dict):
            return {p["name"]: val[p["name"]] for p in outs if p["name"] in val}
        return {outs[0]["name"]: val} if outs else {}

    return {"cook": cook}
