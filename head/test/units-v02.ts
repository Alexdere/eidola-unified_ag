// Every v0.2 library unit, through the real engine. Pure units: what it says, and what it does
// NOT say (absence is a member of the set). Delays: what they remember. Sources: what a door gives.
import { Value } from "../../core/src/index.js";
import { STARTER, putLib, unitOf } from "../src/library.js";
import { done, eq, rig } from "./rig.js";

// a one-unit rig: feed inputs as constants, read out
function run1(lib: string, ins: Record<string, Value | undefined>, config?: Value, port = "out") {
  const panes: Record<string, { lib: string; config?: Value }> = { u: { lib, config } };
  const wires: Array<[string, string]> = [];
  for (const k of Object.keys(ins)) { if (ins[k] === undefined) continue; panes[`i_${k}`] = { lib: "const", config: ins[k] as Value }; wires.push([`i_${k}.out`, `u.${k}`]); }
  const r = rig(panes, wires); r.tick(); return r.val(`u.${port}`);
}

// ---- the library is what it says it is
eq("every id is unique", new Set(STARTER.map((a) => a.id)).size, STARTER.length);
eq("the original 24 are untouched in front", STARTER.slice(0, 24).map((a) => a.id).join(","),
  "number,text,clock,fetch,const,add,sub,mul,div,sum5,round,gt,eq,pick,join,label,show,last,total,history,ask,reply,context,log");
{ const ids = (u: ReturnType<typeof unitOf>) => u.ports.map((p) => p.name).join(",");
  const u = unitOf(STARTER.find((a) => a.id === "changed")!);
  eq("changed is a chip: a container with an interior and no powers of its own", [u.cls, u.powers, ids(u), Object.keys(u.graph!.panes)], ["container", [], "x,out", ["was", "diff"]]);
}

// a unit's source text is its identity: the originals must hash exactly as they did at alpha-0.1
import { unitId } from "../../core/src/index.js";
const ORIGINAL: Record<string, string> = {"number":"unit:cef03b26394","text":"unit:b269dd1a74a","clock":"unit:cbbb6f62724","fetch":"unit:9161456404f","const":"unit:725ea3f0e0b","add":"unit:5490a3bbc00","sub":"unit:0a5a9fe07a7","mul":"unit:a03a0f1983b","div":"unit:93582c12b14","sum5":"unit:4c9acda1005","round":"unit:8bee1d55c0b","gt":"unit:c95a18c1040","eq":"unit:192283bc70e","pick":"unit:dbfdae63b7b","join":"unit:afc1a7a1180","label":"unit:a925ee323bd","show":"unit:dff71011b54","last":"unit:35bb252b1e4","total":"unit:861ee09f34b","history":"unit:c63ce230ed1","ask":"unit:2afec5b05c2","reply":"unit:b642961881f","context":"unit:f1dc28f6304","log":"unit:d183f9f2db1"};
eq("the 24 original units still hash exactly as at alpha-0.1 (identity is content)",
  Object.fromEntries(STARTER.slice(0, 24).map((a) => [a.id, unitId(unitOf(a)).slice(0, 16)])), ORIGINAL);
eq("no unit shares an id with another (every body+boundary+powers is distinct)", new Set(STARTER.map((a) => unitId(unitOf(a)))).size, STARTER.length);

// ---- events
eq("sample: takes y on a pulse", run1("sample", { p: 1, y: "hi" }), "hi");
eq("sample: silent without a pulse", run1("sample", { y: "hi" }), undefined);
eq("sample: false is no pulse", run1("sample", { p: false, y: "hi" }), undefined);
eq("sample: 0 is a pulse (a press is anything present)", run1("sample", { p: 0, y: "hi" }), "hi");
eq("differs: x vs a different prev", run1("differs", { x: 5, prev: 3 }), 5);
eq("differs: x equal prev is silent", run1("differs", { x: 5, prev: 5 }), undefined);
eq("differs: first value (no prev) counts as a change", run1("differs", { x: 5 }), 5);
{ // changed, through the engine: a level typed once, held, then changed
  const r = rig({ n: { lib: "const", config: 0 }, c: { lib: "changed" }, t: { lib: "total" } }, [["n.out", "c.x"], ["c.out", "t.x"]]);
  const outs: Array<Value | undefined> = [];
  for (let i = 0; i < 4; i++) { r.tick(); outs.push(r.val("c/diff.out")); }
  eq("changed: a held level is one change, at the first tick, with no lag", outs, [0, undefined, undefined, undefined]);
}
{ // changed on a source that changes: 3 3 3 5 5 7
  const r = rig({ s: { lib: "number" }, c: { lib: "changed" }, t: { lib: "total" } }, [["s.out", "c.x"], ["c.out", "t.x"]]);
  const seq = [3, 3, 3, 5, 5, 7]; const outs: Array<Value | undefined> = [];
  for (const v of seq) { r.tick({ s: v }); outs.push(r.val("c/diff.out")); }
  eq("changed: 3 3 3 5 5 7 gives 3 . . 5 . 7", outs, [3, undefined, undefined, 5, undefined, 7]);
  r.tick({ s: 7 }); r.tick({ s: 7 });
  eq("total after changed counts arrivals, not ticks (3+5+7)", r.val("t.out"), 15);
}
{ // the double-counting bug, shown and fixed side by side
  const r = rig({ s: { lib: "number" }, naive: { lib: "total" }, c: { lib: "changed" }, fixed: { lib: "total" } },
    [["s.out", "naive.x"], ["s.out", "c.x"], ["c.out", "fixed.x"]]);
  r.tick({ s: 3 }); for (let i = 0; i < 4; i++) r.tick({ s: 3 }); r.tick({ s: 5 }); r.tick({ s: 5 }); r.tick({ s: 5 }); r.tick({ s: 5 });
  eq("a held level re-added every tick (the old behaviour, still true of number → total)", r.val("naive.out"), 3 * 5 + 5 * 3);
  eq("the same typing through changed: counted once each", r.val("fixed.out"), 8);
}
{ // a one-tick pulse source through the engine: button gives 1 on exactly the ticks it is journalled
  const r = rig({ b: { lib: "button" }, t: { lib: "total" } }, [["b.out", "t.x"]]);
  r.tick({ b: 1 }); r.tick(); r.tick(); r.tick({ b: 1 }); r.tick({ b: 1 }); r.tick(); r.tick();
  eq("button: three presses over seven ticks is a total of 3", r.val("t.out"), 3);
  eq("button: absent on a tick with no press", (r.tick(), r.val("b.out")), undefined);
}
eq("send: carries a string", (() => { const r = rig({ s: { lib: "send" } }, []); r.tick({ s: "hello" }); return r.val("s.out"); })(), "hello");
eq("toggle: carries a bool", (() => { const r = rig({ s: { lib: "toggle" } }, []); r.tick({ s: true }); return r.val("s.out"); })(), true);
{ const mk = (v: Value, cfg?: Value) => { const r = rig({ s: { lib: "slider", config: cfg } }, []); r.tick({ s: v }); return r.val("s.out"); };
  eq("slider: default range 0..100", mk(42), 42);
  eq("slider: clamps to max", mk(250), 100);
  eq("slider: honours min/max/step in config", mk(7.4, { min: 0, max: 10, step: 0.5 }), 7.5);
  eq("slider: below min", mk(-3, { min: 1, max: 9 }), 1);
  eq("slider: a non-number is nothing", mk("x"), undefined);
}
eq("seconds: carries a number", (() => { const r = rig({ s: { lib: "seconds" } }, []); r.tick({ s: 1.4 }); return r.val("s.out"); })(), 1.4);
eq("door powers are declared, not assumed", ["button", "send", "toggle", "slider", "seconds"].map((id) => unitOf(STARTER.find((a) => a.id === id)!).powers[0]),
  ["emit:press", "emit:send", "emit:toggle", "emit:slide", "emit:seconds"]);

// ---- time
{ const r = rig({ t: { lib: "clock" }, e: { lib: "every", config: 3 } }, [["t.out", "e.t"]]);
  const outs: Array<Value | undefined> = [];
  for (let t = 0; t < 10; t++) { r.tick({ t }); outs.push(r.val("e.out")); }
  eq("every 3: a pulse the tick after t crosses 3, 6, 9 (a delay's one tick)", outs, [undefined, undefined, undefined, undefined, 3, undefined, undefined, 6, undefined, undefined]);
}
{ const r = rig({ t: { lib: "seconds" }, e: { lib: "every", config: 1 } }, [["t.out", "e.t"]]);
  let pulses = 0; for (let k = 0; k < 20; k++) { r.tick({ t: Math.round(k * 80) / 1000 }); if (r.val("e.out") !== undefined) pulses++; }
  eq("every 1 s at an 80 ms tick still fires once a second (it detects crossing, not equality)", pulses, 1);
}
eq("after: false before", run1("after", { t: 2 }, 5), false);
eq("after: true at and past", run1("after", { t: 5 }, 5), true);
eq("after: default 1", run1("after", { t: 1 }), true);
eq("after: silent with no t", run1("after", {}, 5), undefined);

// ---- routing
eq("gate: passes when c is true", run1("gate", { c: true, x: "v" }), "v");
eq("gate: silent when c is false", run1("gate", { c: false, x: "v" }), undefined);
eq("gate: silent when c is absent", run1("gate", { x: "v" }), undefined);
eq("gate: silent when x is absent", run1("gate", { c: true }), undefined);
eq("select: by index", run1("select", { k: 2, a: "A", b: "B", c: "C", d: "D" }), "C");
eq("select: by letter", run1("select", { k: "b", a: "A", b: "B" }), "B");
eq("select: by bool", run1("select", { k: true, a: "no", b: "yes" }), "yes");
eq("select: out of range is silence", run1("select", { k: 9, a: "A" }), undefined);
eq("select: the chosen one absent is silence", run1("select", { k: 1, a: "A" }), undefined);
eq("select: k cannot select itself", run1("select", { k: "k", a: "A" }), undefined);
eq("merge: first present", run1("merge", { b: 2, c: 3 }), 2);
eq("merge: nothing present", run1("merge", {}), undefined);
{ const r = rig({ l: { lib: "last" }, c: { lib: "const", config: 2 }, m: { lib: "merge" } }, [["l.out", "m.a"], ["c.out", "m.b"]]); r.tick();
  eq("merge: ∅ (what a fresh last holds) is nothing yet", r.val("m.out"), 2); }
{ const r = rig({ l: { lib: "last" }, k: { lib: "const", config: "a" }, s: { lib: "select" } }, [["l.out", "s.a"], ["k.out", "s.k"]]); r.tick();
  eq("select: a chosen ∅ is silence", r.val("s.out"), undefined); }

// ---- scan (a fold you choose)
function scanRun(cfg: Value | undefined, xs: Array<Value | undefined>, rs: Array<Value | undefined> = []) {
  const r = rig({ x: { lib: "send" }, r: { lib: "button" }, s: { lib: "scan", config: cfg } }, [["x.out", "s.x"], ["r.out", "s.r"]]);
  const outs: Value[] = [];
  xs.forEach((v, i) => { const j: Record<string, Value> = {}; if (v !== undefined) j.x = v; if (rs[i] !== undefined) j.r = rs[i] as Value; r.tick(j); outs.push(r.val("s.out") as Value); });
  r.tick(); return { last: r.val("s.out"), all: outs };
}
eq("scan sum (default)", scanRun(undefined, [1, 2, 3]).last, 6);
eq("scan sum: shows an arrival on the NEXT tick (a delay)", scanRun("sum", [5]).all, [0]);
eq("scan count", scanRun("count", ["a", "b", undefined, "c"]).last, 3);
eq("scan product", scanRun("product", [2, 3, 4]).last, 24);
eq("scan min", scanRun("min", [5, 2, 9]).last, 2);
eq("scan max", scanRun("max", [5, 2, 9]).last, 9);
eq("scan mean", scanRun("mean", [2, 4, 9]).last, 5);
eq("scan mean of nothing is null", scanRun("mean", []).last, null);
eq("scan last", scanRun("last", ["a", "b"]).last, "b");
eq("scan push", scanRun("push", ["a", "b", "c"]).last, ["a", "b", "c"]);
eq("scan toggle: the same thing twice takes it out", scanRun("toggle", ["milk", "eggs", "milk"]).last, ["eggs"]);
eq("scan concat", scanRun("concat", ["a", "b"]).last, "ab");
eq("scan: config {op, init}", scanRun({ op: "sum", init: 100 }, [1, 2]).last, 103);
eq("scan: an unknown op falls back to sum", scanRun("nonsense", [1, 2]).last, 3);
eq("scan: r starts over", scanRun("sum", [1, 2, undefined, 5], [undefined, undefined, 1, undefined]).last, 5);
eq("scan: a reset with an arrival the same tick: reset wins", scanRun("count", [1, 1, 1], [undefined, undefined, 1]).last, 0);

// ---- text
eq("trim", run1("trim", { s: "  hi  " }), "hi");
eq("trim: absent is silence", run1("trim", {}), undefined);
eq("upper", run1("upper", { s: "aBc" }), "ABC");
eq("lower", run1("lower", { s: "aBc" }), "abc");
eq("split: on spaces by default", run1("split", { s: "  one two   three " }), ["one", "two", "three"]);
eq("split: on a separator", run1("split", { s: "a,b,,c" }, ","), ["a", "b", "", "c"]);
eq("split: empty string, no separator", run1("split", { s: "" }), []);
eq("replace", run1("replace", { s: "a-b-c" }, { find: "-", with: "+" }), "a+b+c");
eq("replace: no config leaves it", run1("replace", { s: "a-b" }), "a-b");
eq("replace: empty find leaves it", run1("replace", { s: "a-b" }, { find: "", with: "x" }), "a-b");
eq("format", run1("format", { a: "Oslo", b: 7.5 }, "{a} is {b}°"), "Oslo is 7.5°");
eq("format: a missing hole is empty", run1("format", { a: "x" }, "[{a}][{c}]"), "[x][]");
eq("tonum", run1("tonum", { s: " 12.5 " }), 12.5);
eq("tonum: not a number is silence", run1("tonum", { s: "twelve" }), undefined);
eq("tonum: empty is silence", run1("tonum", { s: "" }), undefined);
eq("tonum: a number passes", run1("tonum", { s: 4 }), 4);

// ---- lists
eq("length: string", run1("length", { x: "héllo" }), 5);
eq("length: list", run1("length", { x: [1, 2, 3] }), 3);
eq("length: absent is silence", run1("length", {}), undefined);
eq("nth: by input", run1("nth", { xs: ["a", "b", "c"], i: 1 }), "b");
eq("nth: negative from the end", run1("nth", { xs: ["a", "b", "c"], i: -1 }), "c");
eq("nth: config index when none wired", run1("nth", { xs: ["a", "b", "c"] }, 2), "c");
eq("nth: off the end is silence", run1("nth", { xs: ["a"], i: 5 }), undefined);
eq("push", run1("push", { xs: [1, 2], x: 3 }), [1, 2, 3]);
eq("push: no list starts one", run1("push", { x: 3 }), [3]);
eq("push: no x leaves the list", run1("push", { xs: [1] }), [1]);
eq("sort: numbers as numbers", run1("sort", { xs: [10, 9, 100, 1] }), [1, 9, 10, 100]);
eq("sort: text as text", run1("sort", { xs: ["b", "a", "c"] }), ["a", "b", "c"]);
eq("reverse: list", run1("reverse", { xs: [1, 2, 3] }), [3, 2, 1]);
eq("reverse: string", run1("reverse", { xs: "abc" }), "cba");
eq("joinlist: default", run1("joinlist", { xs: ["a", "b", 3] }), "a, b, 3");
eq("joinlist: separator", run1("joinlist", { xs: ["a", "b"] }, "-"), "a-b");
eq("stats: n sum min max mean", ["n", "sum", "min", "max", "mean"].map((p) => run1("stats", { xs: [3, 5, 10, "x"] }, undefined, p)), [3, 18, 3, 10, 6]);
eq("stats: empty list is n=0 sum=0 and silence otherwise", ["n", "sum", "min", "mean"].map((p) => run1("stats", { xs: [] }, undefined, p)), [0, 0, undefined, undefined]);

// ---- verbs that take their config as an argument
{ const f = (id: string) => STARTER.find((a) => a.id === id)!.configFrom!;
  eq("every 2 → 2", f("every")(["2"]), 2);
  eq("every with no number → nothing (a pane name, not a config)", f("every")(["num1"]), undefined);
  eq("replace a b", f("replace")(["a", "b"]), { find: "a", with: "b" });
  eq("slider 0 10", f("slider")(["0", "10"]), { min: 0, max: 10, step: 1 });
  eq("split ,", f("split")([","]), ",");
}

// ---- the compiled library: every body (and the chip's children) is shipped precompiled
import { readFileSync } from "node:fs";
const compiled = readFileSync(new URL("../src/library.compiled.ts", import.meta.url), "utf8");
eq("every v0.2 body is in the precompiled bundle", STARTER.filter((a) => a.src).every((a) => compiled.includes(JSON.stringify(a.src))), true);

// ---- presentation never reaches content: the same graph hashes the same whatever the lens
{ const r1 = rig({ a: { lib: "const", config: 3 } }, []); const r2 = rig({ a: { lib: "const", config: 3 } }, []);
  eq("two rigs of one graph hash alike", r1.eng.graphHash(), r2.eng.graphHash()); }
done("units-v02");
