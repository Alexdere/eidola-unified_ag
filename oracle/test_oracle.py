"""Tests for the rules that are the ORACLE's to get right — the ones that only exist because
Python has types JavaScript does not. The shared behaviour is tested by conform.py (static)
and grade.py (differential); duplicating it here would only test the transcription."""

from __future__ import annotations

import math
import sys

from graphmap_oracle import (
    CanonError, Engine, PowerDenied, canon_hex, conformance_frames, flatten, GraphError,
    load_workspace, prim_unit, unit_id, h,
)
from graphmap_oracle.prims import Ctx

FAILURES: list[str] = []


def check(name, fn):
    try:
        fn()
    except Exception as e:  # noqa: BLE001
        FAILURES.append(f"{name}: {type(e).__name__}: {e}")
        print(f"  x {name}")
        return
    print(f"  . {name}")


# ---------------------------------------------------------------- Python-only canon rules

def t_bool_before_int():
    # isinstance(True, int) is True in Python. A canonical encoding must not inherit that.
    assert canon_hex(True) == "74"
    assert canon_hex(1) != canon_hex(True)


def t_int_float_unified():
    # one numeric type: the deliberate narrowing on the Python side
    assert canon_hex(1) == canon_hex(1.0)
    assert h(3) == h(3.0)


def t_exact_int_or_refuse():
    assert canon_hex(2 ** 53 - 1)                       # exactly representable
    assert canon_hex(10 ** 20)                          # also exact — and a value
    try:
        canon_hex(2 ** 53 + 1)                          # not representable: must refuse
    except CanonError:
        return
    raise AssertionError("2^53+1 was silently rounded")


def t_neg_zero_and_nan():
    assert canon_hex(-0.0) == canon_hex(0.0)
    assert canon_hex(float("nan")) == "64" + "7ff8000000000000"
    assert canon_hex(math.inf) != canon_hex(-math.inf)


def t_utf8_key_order():
    a = {"Ｚ": 1, "\U0001D400": 2}
    b = {"\U0001D400": 2, "Ｚ": 1}
    assert canon_hex(a) == canon_hex(b)
    assert canon_hex(a).index("efbcba") < canon_hex(a).index("f09d9080")


def t_duplicate_and_bad_keys():
    try:
        canon_hex({1: "x"})                              # non-string key
    except CanonError:
        pass
    else:
        raise AssertionError("non-string key accepted")


# ---------------------------------------------------------------- law-shaped checks

def t_powers():
    ctx = Ctx(set(), None, lambda: [], lambda v: None, None, lambda v: None, False)
    for fn in (lambda: ctx.mem_fold("last", 0), lambda: ctx.mem_append(1),
               ctx.journal, lambda: ctx.world(1)):
        try:
            fn()
        except PowerDenied:
            continue
        raise AssertionError("an undeclared power was granted")
    assert not hasattr(ctx, "now")                        # time is a source or nothing


def t_route_agreement():
    assert conformance_frames().check_route_agreement() == []


def t_cycle_refused():
    ws = {
        "@": "workspace/1",
        "units": {"k": {"prim": "core.const"}, "add": {"prim": "core.add"}},
        "root": {
            "panes": {"c": {"unit": "k"}, "s": {"unit": "add"}},
            "wires": [[["c", "out"], ["s", "b"]], [["s", "out"], ["s", "a"]]],
        },
    }
    root, units, _ = load_workspace(ws)
    try:
        flatten(root, units, conformance_frames())
    except GraphError as e:
        assert "cycle" in str(e)
        return
    raise AssertionError("a cycle without a delay was accepted")


def t_primitive_unit_ids_are_stable():
    # the shared ground: an op name denotes one unit, and it must not drift
    assert unit_id(prim_unit("core.add")) == unit_id(prim_unit("core.add"))
    assert unit_id(prim_unit("core.add")) != unit_id(prim_unit("core.sub"))


# ---------------------------------------------------------------- alpha-0.1 (ADR-0003..0005)

def _shared_memory(order):
    panes = {"one": {"unit": "core.const", "config": {"d": "3ff0000000000000"}},
             "two": {"unit": "core.const", "config": {"d": "4000000000000000"}},
             "wa": {"unit": "core.delay", "mem": "m", "pinned": True},
             "wb": {"unit": "core.delay", "mem": "m", "pinned": True}}
    return {"@": "workspace/1",
            "units": {"core.const": {"prim": "core.const"}, "core.delay": {"prim": "core.delay"}},
            "root": {"panes": {k: panes[k] for k in order},
                     "wires": [[["one", "out"], ["wa", "x"]], [["two", "out"], ["wb", "x"]]]}}


def t_one_hash_one_sigma_under_shared_memory():
    from graphmap_oracle import graph_hash
    out = []
    for order in (["one", "two", "wa", "wb"], ["one", "two", "wb", "wa"]):
        root, units, _ = load_workspace(_shared_memory(order))
        e = Engine(root, units)
        r = [e.tick() for _ in range(3)][-1]
        out.append((graph_hash(root), r["sigmaHash"]))
    assert out[0][0] == out[1][0], "precondition: same graph hash"
    assert out[0][1] == out[1][1], "pane insertion order changed sigma"


def t_relay_only_loop_is_refused():
    ws = {"@": "workspace/1",
          "units": {"pass": {"container": {"ports": [["i", "in", "any", None], ["o", "out", "any", None]],
                                            "graph": {"panes": {}, "wires": [[["@in", "i"], ["@out", "o"]]]}}}},
          "root": {"panes": {"p": {"unit": "pass"}}, "wires": [[["p", "o"], ["p", "i"]]]}}
    root, units, _ = load_workspace(ws)
    try:
        Engine(root, units)
    except GraphError as e:
        assert "cycle without a delay" in str(e)
        return
    raise AssertionError("a relay-only loop was accepted")


def t_loop_check_sees_round_trips():
    from graphmap_oracle import FrameRegistry
    r = FrameRegistry()
    for f in ("temp.c", "temp.f"):
        r.add_frame(f, 1e-9, [0.0, 100.0])
    r.add_transition("temp.c", "temp.f", lambda v: v * 9 / 5 + 32)
    r.add_transition("temp.f", "temp.c", lambda v: (v - 30) * 5 / 9)   # wrong
    assert r.check_route_agreement() == []
    assert r.check_loops(), "round trip not seen"
    assert conformance_frames().check_loops() == []


def t_canonical_blob_key_order():
    from graphmap_oracle.model import graph, pane
    cu = prim_unit("core.const")
    cid = unit_id(cu)
    e = Engine(graph({"c": pane(cid, config={"b": 2, "a": 1})}, []), {cid: cu})
    e.put_blob({"b": 2, "a": 1})
    r = e.tick(observed=["c"])
    assert list(e.blobs[r["sigma"]["c#out"]].keys()) == ["a", "b"]


def t_council_expr_map_filter_call():
    from graphmap_oracle.exprhost import expr_definition
    from graphmap_oracle.model import graph, pane, wire
    hid, hu = expr_definition({
        "op": "add",
        "args": [{"op": "mul", "args": [{"op": "input"}, {"op": "literal", "value": 2}]}, {"op": "literal", "value": 1}],
    })
    pid, pu = expr_definition({
        "op": "object",
        "fields": {
            "transformed": {
                "op": "map",
                "from": {
                    "op": "filter",
                    "from": {"op": "input"},
                    "body": {"op": "gt", "args": [{"op": "item"}, {"op": "literal", "value": 2}]},
                },
                "body": {"op": "call", "unit": hid, "input": {"op": "item"}},
            },
            "count": {"op": "len", "from": {"op": "input"}},
        },
    })
    cu = prim_unit("core.const")
    cid = unit_id(cu)
    units = {cid: cu, hid: hu, pid: pu}
    e = Engine(graph({"s": pane(cid, config=[1, 2, 3, 5]), "p": pane(pid)}, [wire(["s", "out"], ["p", "data"])]), units)
    r = e.tick(observed=["p"])
    assert e.blobs[r["sigma"]["p#result"]] == {"count": 4, "transformed": [7.0, 11.0]}


def main() -> int:
    print("oracle:")
    for name, fn in sorted(globals().items()):
        if name.startswith("t_"):
            check(name[2:].replace("_", " "), fn)
    if FAILURES:
        print(f"\n{len(FAILURES)} failure(s)")
        for f in FAILURES:
            print("  -", f)
        return 1
    print("all green")
    return 0


if __name__ == "__main__":
    sys.exit(main())
