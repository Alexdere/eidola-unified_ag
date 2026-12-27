// The library — presets, the things you make, and the things you import.
//
// NOTHING here is core. Every entry below is an ordinary authored leaf: a class, a boundary,
// declared powers, and a body written in JavaScript. `add` is not a primitive of anything —
// it is four lines someone wrote, and you can open it, change it, and declare your own.
// That is the whole point: the core limits what a node IS, never what a node DOES.

import { Cls, Port, Store, Unit, Value, container, graph, leaf, pane, port, unitId, wire } from "../../core/src/index.js";

export interface Authored {
  id: string;                 // library key, not identity — identity is the hash of the unit
  name: string;
  group: string;
  note: string;
  cls: Exclude<Cls, "container">;
  ports: Array<[string, "in" | "out", string]>;
  powers: string[];
  src: string;
  /** a library unit that is not a leaf but a small assembly of other library units: the
   *  library can ship chips, not only bodies. It is declared the same way a person's would be. */
  inside?: Inside;
  /** how a typed argument becomes this unit's config (`every 5`, `split ,`); presentation of the
   *  verb only — the config it makes is content, as always */
  configFrom?: (args: string[]) => Value | undefined;
}
/** an interior, written in library ids: panes[occ] = the library unit it holds (and a memory
 *  name if that unit is a delay); wires are [from, to] pairs, `@in`/`@out` being the boundary */
export interface Inside {
  panes: Record<string, { lib: string; mem?: string; config?: Value; pinned?: boolean }>;
  wires: Array<[[string, string], [string, string]]>;
}

const P = (ps: Array<[string, "in" | "out", string]>): Port[] =>
  ps.map(([n, d, s]) => port(n, d, s));

export function unitOf(a: Authored): Unit {
  if (a.inside) return composedUnit(a);
  return leaf(a.cls, { "@": "host/1", lang: "js", src: a.src }, P(a.ports), a.powers);
}

/** the unit of an assembly: its children are looked up by library id, so a chip in the library
 *  is exactly as honest as one you wrapped yourself — an interior and a boundary, nothing else */
function composedUnit(a: Authored): Unit {
  const ins = a.inside!;
  const panes = Object.fromEntries(Object.entries(ins.panes).map(([occ, p]) => {
    const child = STARTER.find((x) => x.id === p.lib)!;
    return [occ, pane(unitId(unitOf(child)), { mem: p.mem, config: p.config, pinned: p.pinned })];
  }));
  return container(P(a.ports), graph(panes, ins.wires.map(([f, t]) => wire(f, t))));
}

/** put a library unit into a store, children first, and return its id */
export function putLib(store: Store, a: Authored): string {
  if (a.inside) for (const p of Object.values(a.inside.panes)) putLib(store, STARTER.find((x) => x.id === p.lib)!);
  return store.putUnit(unitOf(a));
}

const A = (
  id: string, name: string, group: string, cls: Authored["cls"],
  ports: Authored["ports"], powers: string[], src: string, note: string,
): Authored => ({ id, name, group, cls, ports, powers, src, note });

const n = (x: Value | undefined) => (typeof x === "number" ? x : 0);

export const STARTER: Authored[] = [
  // ---------------------------------------------------------------- values
  A("number", "number", "values", "source",
    [["out", "out", "num"]], ["emit:typed"],
    `return (i, ctx) => {
  const v = ctx.journal();
  return v === undefined ? {} : { out: v };
}`,
    "A number you type. Novelty enters only at a source — so this declares `emit:typed`: the power to receive what a person types. The door is part of what it IS."),

  A("text", "text", "values", "source",
    [["out", "out", "str"]], ["emit:typed"],
    `return (i, ctx) => {
  const v = ctx.journal();
  return v === undefined ? {} : { out: v };
}`,
    "Some text. Same shape as number — a source is defined by where change enters, not by what it carries."),

  A("clock", "clock", "values", "source",
    [["out", "out", "num"]], ["emit:clock"],
    `return (i, ctx) => {
  const v = ctx.journal();
  return v === undefined ? {} : { out: v };
}`,
    "Ticks. There is no `now` anywhere in a ctx — time is not a power. A clock is a source with the clock door (`emit:clock`), or it does not exist."),

  A("fetch", "fetch", "values", "source",
    [["out", "out", "str"]], ["emit:fetch"],
    `return (i, ctx) => {
  const v = ctx.journal();
  return v === undefined ? {} : { out: v };
}`,
    "What a url answered. The host does the fetching and journals the text; the unit only says which door it listens at."),

  A("const", "constant", "values", "pure",
    [["out", "out", "any"]], [],
    `return (i, ctx) => ({ out: ctx.config ?? 0 })`,
    "A fixed value, held in config — so it is content, part of the hash. A number you type is novelty and enters at a source; a constant is part of what a thing IS. Change it in inspect."),

  // ---------------------------------------------------------------- number
  A("add", "add", "number", "pure",
    [["a", "in", "num"], ["b", "in", "num"], ["out", "out", "num"]], [],
    `return (i) => ({ out: (i.a || 0) + (i.b || 0) })`,
    "a + b. Four lines. Nothing in the kernel knows what addition is — copy this and make one that takes five inputs."),

  A("sub", "subtract", "number", "pure",
    [["a", "in", "num"], ["b", "in", "num"], ["out", "out", "num"]], [],
    `return (i) => ({ out: (i.a || 0) - (i.b || 0) })`, "a − b."),

  A("mul", "multiply", "number", "pure",
    [["a", "in", "num"], ["b", "in", "num"], ["out", "out", "num"]], [],
    `return (i) => ({ out: (i.a || 0) * (i.b || 0) })`, "a × b."),

  A("div", "divide", "number", "pure",
    [["a", "in", "num"], ["b", "in", "num"], ["out", "out", "num"]], [],
    `return (i) => ({ out: (i.b || 0) === 0 ? 0 : (i.a || 0) / i.b })`, "a ÷ b, and 0 rather than an explosion."),

  A("sum5", "sum (five in)", "number", "pure",
    [["a", "in", "num"], ["b", "in", "num"], ["c", "in", "num"], ["d", "in", "num"],
     ["e", "in", "num"], ["out", "out", "num"]], [],
    `return (i) => ({ out: (i.a||0)+(i.b||0)+(i.c||0)+(i.d||0)+(i.e||0) })`,
    "Five inputs, because a boundary is whatever you declare. There is no arity limit anywhere — this exists to prove it."),

  A("round", "round", "number", "pure",
    [["a", "in", "num"], ["out", "out", "num"]], [],
    `return (i) => ({ out: Math.round(i.a || 0) })`, "Nearest whole number."),

  // ---------------------------------------------------------------- test
  A("gt", "greater than", "test", "pure",
    [["a", "in", "num"], ["b", "in", "num"], ["out", "out", "bool"]], [],
    `return (i) => ({ out: (i.a || 0) > (i.b || 0) })`, "a > b."),

  A("eq", "equal", "test", "pure",
    [["a", "in", "any"], ["b", "in", "any"], ["out", "out", "bool"]], [],
    `return (i) => ({ out: JSON.stringify(i.a ?? null) === JSON.stringify(i.b ?? null) })`, "Same value?"),

  A("pick", "pick", "test", "pure",
    [["c", "in", "bool"], ["a", "in", "any"], ["b", "in", "any"], ["out", "out", "any"]], [],
    `return (i) => ({ out: i.c === true ? (i.a ?? null) : (i.b ?? null) })`,
    "c ? a : b. Both branches are computed — this is dataflow, not control flow."),

  // ---------------------------------------------------------------- text
  A("join", "join", "text", "pure",
    [["a", "in", "any"], ["b", "in", "any"], ["out", "out", "str"]], [],
    `return (i) => ({ out: String(i.a ?? '') + String(i.b ?? '') })`, "Two things, one string."),

  A("label", "label", "text", "pure",
    [["x", "in", "any"], ["out", "out", "str"]], [],
    `return (i, ctx) => ({ out: String(ctx.config ?? '') + String(i.x ?? '') })`,
    "Puts its config in front of whatever arrives. Config is content — it is part of the hash."),

  A("show", "show", "text", "pure",
    [["x", "in", "any"], ["out", "out", "any"]], [],
    `return (i) => ({ out: i.x === undefined ? '' : i.x })`,
    "Passes a value straight through. A source holds what you type; this shows what arrives — which is why a display is a pure node and not a special kind of pane."),

  // ---------------------------------------------------------------- memory
  A("last", "last tick", "memory", "delay",
    [["x", "in", "any"], ["out", "out", "any"]], ["mem:r", "mem:w"],
    `return {
  read:  (ctx)    => ({ out: ctx.memFold((acc, v) => v, ctx.config ?? null) }),
  write: (i, ctx) => { if (i.x !== undefined) ctx.memAppend(i.x); }
}`,
    "What came in last tick. A delay reads BEFORE anything computes and writes after — which is why it can safely close a loop. The fold is written here: the core names no folds."),

  A("total", "running total", "memory", "delay",
    [["x", "in", "num"], ["out", "out", "num"]], ["mem:r", "mem:w"],
    `return {
  read:  (ctx)    => ({ out: ctx.memFold((acc, v) => acc + (typeof v === 'number' ? v : 0),
                                         typeof ctx.config === 'number' ? ctx.config : 0) }),
  write: (i, ctx) => { if (i.x !== undefined) ctx.memAppend(i.x); }
}`,
    "Adds up everything it has ever seen. The log is append-only, so this is replayable."),

  A("history", "history", "memory", "delay",
    [["x", "in", "any"], ["out", "out", "list"]], ["mem:r", "mem:w"],
    `return {
  read:  (ctx)    => ({ out: ctx.memFold((acc, v) => { acc.push(v); return acc; }, []) }),
  write: (i, ctx) => { if (i.x !== undefined) ctx.memAppend(i.x); }
}`,
    "The whole log, as a value. A chart of history is then an ordinary node, not a feature."),

  // ---------------------------------------------------------------- talking
  // A key is NOT content. It never appears in a body, never in a config, never in the hash —
  // it lives with the host, and a unit asks for the power to use it. That is Law 4 doing the
  // only job it has.
  A("ask", "ask", "talking", "effect",
    [["prompt", "in", "str"]], ["world"],
    `return {
  act: (i, ctx) => {
    if (i.prompt === undefined || i.prompt === '') return;
    ctx.world({ "@": "ask/1", prompt: String(i.prompt), to: String(ctx.config ?? '') });
  }
}`,
    "Sends its prompt out of the graph. An effect has no output — the answer comes back as novelty, through a reply. Its config names which reply pane receives it."),

  A("reply", "reply", "talking", "source",
    [["out", "out", "str"]], ["emit:reply"],
    `return (i, ctx) => {
  const v = ctx.journal();
  return v === undefined ? {} : { out: v };
}`,
    "Where an answer arrives. Novelty enters only at a source, so this is the only shape an async reply can take — and it means a conversation replays exactly."),

  A("context", "context", "talking", "source",
    [["out", "out", "str"]], ["emit:context"],
    `return (i, ctx) => {
  const v = ctx.journal();
  return v === undefined ? {} : { out: v };
}`,
    "Describes what it is pointed at — a container, or this view. Reflection is an ordinary source, not a privileged channel. Wire it into a prompt and that is exactly what gets seen: scope is wiring, not permission."),

  // ---------------------------------------------------------------- world
  A("log", "log", "world", "effect",
    [["x", "in", "any"]], ["world"],
    `return { act: (i, ctx) => ctx.world(i.x ?? null) }`,
    "Sends a value out of the graph. An effect has no output, so nothing can observe it — it is dead unless pinned."),
];

// =====================================================================================
// v0.2 — events, time, text, lists, routing, folds. Nothing below touches an older unit: a unit's
// source text is its identity, so number/text/total/history/last stay exactly as they were, and
// every addition is a NEW unit with its own hash.
// =====================================================================================

const JOURNAL_BODY = `return (i, ctx) => {
  const v = ctx.journal();
  return v === undefined ? {} : { out: v };
}`;

const V02: Authored[] = [
  // ------------------------------------------------------------ events: doors for novelty
  // number and text are LEVELS: what you typed stays present on every tick, so a pure chain
  // keeps showing it. That is right for display and wrong for counting. These doors are EVENTS:
  // the head journals each arrival exactly once, one per tick, queueing any that come faster.
  A("button", "button", "events", "source",
    [["out", "out", "num"]], ["emit:press"], JOURNAL_BODY,
    "A press. It exists for exactly one tick — a 1 on the tick it was pressed, absent otherwise — so a total of it counts presses, not ticks. Two quick presses are two ticks, never one."),

  A("send", "send", "events", "source",
    [["out", "out", "str"]], ["emit:send"], JOURNAL_BODY,
    "Text you SEND: type, press Enter. Each send is one event on one tick. Unlike `text`, it does not stay held, so a history of it is the list of things you sent."),

  A("toggle", "toggle", "events", "source",
    [["out", "out", "bool"]], ["emit:toggle"], JOURNAL_BODY,
    "A switch: a level, true or false, held until you flip it. A level, not an event — wire it to gate or pick."),

  A("slider", "slider", "events", "source",
    [["out", "out", "num"]], ["emit:slide"],
    `return (i, ctx) => {
  const v = ctx.journal();
  if (typeof v !== 'number') return {};
  const c = ctx.config && typeof ctx.config === 'object' ? ctx.config : {};
  const lo = typeof c.min === 'number' ? c.min : 0, hi = typeof c.max === 'number' ? c.max : 100;
  const st = typeof c.step === 'number' && c.step > 0 ? c.step : 1;
  const q = lo + Math.round((v - lo) / st) * st;
  return { out: Math.min(hi, Math.max(lo, Number(q.toPrecision(12)))) };
}`,
    "A number you slide. Its range is config — {\"min\":0,\"max\":100,\"step\":1} — so the range is part of what it IS and moves the hash; where the handle sits is novelty, journalled like anything typed.",
  ),

  A("seconds", "seconds", "time", "source",
    [["out", "out", "num"]], ["emit:seconds"], JOURNAL_BODY,
    "Elapsed seconds, counted by the head while the room runs and journalled like any other arrival — a ctx has no `now`, so wall time exists only as a door. Moves with the tick rate; stepping by hand moves it one tick's worth."),

  A("differs", "differs", "events", "pure",
    [["x", "in", "any"], ["prev", "in", "any"], ["out", "out", "any"]], [],
    `return (i) => {
  if (i.x === undefined) return {};
  return JSON.stringify(i.x) === JSON.stringify(i.prev ?? null) ? {} : { out: i.x };
}`,
    "x, but only when it is not what prev says it was. With nothing to say it says nothing at all. The half of `changed` that needs no memory."),

  A("changed", "changed", "events", "pure",
    [["x", "in", "any"], ["out", "out", "any"]], [],
    "", "x on the tick it differs from the tick before, and nothing otherwise. A chip, not a body: a `last` delay and a `differs` — wrap it yourself, or look through this one. No lag, because the delay is read before anything computes. A value typed twice in a row is not a second change; use `send` or `button` for that.",
  ),

  A("sample", "sample", "events", "pure",
    [["p", "in", "any"], ["y", "in", "any"], ["out", "out", "any"]], [],
    `return (i) => {
  const pulsed = i.p !== undefined && i.p !== null && i.p !== false;
  return pulsed && i.y !== undefined ? { out: i.y } : {};
}`,
    "Take y on the tick p pulses; say nothing on every other tick. A pulse is anything present that is not false or null — a press, a `changed`, an `every`."),

  A("every", "every", "time", "delay",
    [["t", "in", "num"], ["out", "out", "num"]], ["mem:r", "mem:w"],
    `return {
  read: (ctx) => {
    const n = typeof ctx.config === 'number' && ctx.config > 0 ? ctx.config : 5;
    const s = ctx.memFold((a, v) => ({ prev: a.last, last: v }), { prev: null, last: null });
    if (typeof s.last !== 'number' || typeof s.prev !== 'number') return {};
    return Math.floor(s.last / n + 1e-9) > Math.floor(s.prev / n + 1e-9) ? { out: s.last } : {};
  },
  write: (i, ctx) => { if (typeof i.t === 'number') ctx.memAppend(i.t); }
}`,
    "A pulse every N (config, default 5) — of whatever t counts: clock ticks or seconds. It is a delay, so the pulse lands one tick after t crosses the line; a ctx cannot read this tick's input before computing, and that is the honest price of memory.",
  ),

  A("after", "after", "time", "pure",
    [["t", "in", "num"], ["out", "out", "bool"]], [],
    `return (i, ctx) => {
  if (typeof i.t !== 'number') return {};
  const n = typeof ctx.config === 'number' ? ctx.config : 1;
  return { out: i.t >= n };
}`,
    "false until t reaches N (config, default 1), true from then on. A level. Put `changed` after it for a one-time pulse.",
  ),

  // ------------------------------------------------------------ routing
  A("gate", "gate", "routing", "pure",
    [["c", "in", "any"], ["x", "in", "any"], ["out", "out", "any"]], [],
    `return (i) => (i.c !== undefined && i.c !== null && i.c !== false && i.c !== 0 && i.x !== undefined) ? { out: i.x } : {}`,
    "x if c is true, silence if not. `pick` computes both branches and always answers; a gate lets a value not exist."),

  A("select", "select", "routing", "pure",
    [["k", "in", "any"], ["a", "in", "any"], ["b", "in", "any"], ["c", "in", "any"], ["d", "in", "any"], ["out", "out", "any"]], [],
    `return (i) => {
  const k = i.k;
  const slot = typeof k === 'number' ? ['a', 'b', 'c', 'd'][Math.floor(k)] : k === true ? 'b' : k === false ? 'a' : k;
  const v = typeof slot === 'string' ? i[slot] : undefined;
  return v === undefined || v === null || slot === 'k' ? {} : { out: v };
}`,
    "One of a b c d, chosen by k: 0 1 2 3, the letters themselves, or false/true. Nothing selected, nothing said."),

  A("merge", "merge", "routing", "pure",
    [["a", "in", "any"], ["b", "in", "any"], ["c", "in", "any"], ["d", "in", "any"], ["out", "out", "any"]], [],
    `return (i) => { for (const k of ['a', 'b', 'c', 'd']) if (i[k] !== undefined && i[k] !== null) return { out: i[k] }; return {}; }`,
    "The first of a b c d that is present (∅ — what a fresh `last` holds — counts as nothing yet). Several events into one place."),

  // ------------------------------------------------------------ memory: a fold you choose
  A("scan", "scan", "memory", "delay",
    [["x", "in", "any"], ["r", "in", "any"], ["out", "out", "any"]], ["mem:r", "mem:w"],
    `return (function () {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const OPS = {
    sum:     { init: 0,    step: (a, v) => a + (typeof v === 'number' ? v : 0) },
    count:   { init: 0,    step: (a) => a + 1 },
    product: { init: 1,    step: (a, v) => a * (typeof v === 'number' ? v : 1) },
    min:     { init: null, step: (a, v) => typeof v !== 'number' ? a : a === null ? v : Math.min(a, v) },
    max:     { init: null, step: (a, v) => typeof v !== 'number' ? a : a === null ? v : Math.max(a, v) },
    last:    { init: null, step: (a, v) => v },
    push:    { init: [],   step: (a, v) => [...a, v] },
    toggle:  { init: [],   step: (a, v) => a.some((x) => same(x, v)) ? a.filter((x) => !same(x, v)) : [...a, v] },
    concat:  { init: '',   step: (a, v) => a + String(v) },
    mean:    { init: { n: 0, sum: 0 }, step: (a, v) => typeof v === 'number' ? { n: a.n + 1, sum: a.sum + v } : a },
  };
  const spec = (c) => {
    const op = typeof c === 'string' ? c : (c && typeof c === 'object' && typeof c.op === 'string' ? c.op : 'sum');
    const o = OPS[op] || OPS.sum;
    return { op, step: o.step, init: c && typeof c === 'object' && 'init' in c ? c.init : o.init };
  };
  return {
    read: (ctx) => {
      const s = spec(ctx.config);
      const acc = ctx.memFold((a, e) => e && e.r ? s.init : s.step(a, e.v), s.init);
      return { out: s.op === 'mean' ? (acc.n ? acc.sum / acc.n : null) : acc };
    },
    write: (i, ctx) => {
      if (i.r !== undefined && i.r !== null && i.r !== false) ctx.memAppend({ r: 1 });
      else if (i.x !== undefined) ctx.memAppend({ v: i.x });
    }
  };
})()`,
    "A fold you choose, kept in the log. Config names the step: sum count product min max mean last push toggle concat — {\"op\":\"push\",\"init\":[]} to set a start. Feed r to start over. `toggle` is a set: send the same thing twice and it comes out again. It is a delay, so an arrival shows on the NEXT tick.",
  ),

  // ------------------------------------------------------------ text
  A("trim", "trim", "text", "pure",
    [["s", "in", "any"], ["out", "out", "str"]], [],
    `return (i) => i.s === undefined ? {} : { out: String(i.s).trim() }`, "Without the spaces at either end."),
  A("upper", "upper", "text", "pure",
    [["s", "in", "any"], ["out", "out", "str"]], [],
    `return (i) => i.s === undefined ? {} : { out: String(i.s).toUpperCase() }`, "UPPER CASE."),
  A("lower", "lower", "text", "pure",
    [["s", "in", "any"], ["out", "out", "str"]], [],
    `return (i) => i.s === undefined ? {} : { out: String(i.s).toLowerCase() }`, "lower case."),
  A("split", "split", "text", "pure",
    [["s", "in", "any"], ["out", "out", "list"]], [],
    `return (i, ctx) => {
  if (i.s === undefined) return {};
  const t = String(i.s), sep = typeof ctx.config === 'string' && ctx.config !== '' ? ctx.config : null;
  return { out: sep ? t.split(sep) : t.trim().split(/\\s+/).filter(Boolean) };
}`,
    "A string into a list of strings. Config is the separator; with none, it splits on spaces.",
    ),
  A("replace", "replace", "text", "pure",
    [["s", "in", "any"], ["out", "out", "str"]], [],
    `return (i, ctx) => {
  if (i.s === undefined) return {};
  const c = ctx.config;
  if (!c || typeof c !== 'object' || typeof c.find !== 'string' || c.find === '') return { out: String(i.s) };
  return { out: String(i.s).split(c.find).join(String(c.with ?? '')) };
}`,
    "Every `find` becomes `with`. Config is {\"find\":\"a\",\"with\":\"b\"}, so what it replaces is part of what it IS.",
    ),
  A("format", "format", "text", "pure",
    [["a", "in", "any"], ["b", "in", "any"], ["c", "in", "any"], ["out", "out", "str"]], [],
    `return (i, ctx) => {
  const t = typeof ctx.config === 'string' ? ctx.config : '{a}';
  return { out: t.replace(/\\{([abc])\\}/g, (_m, k) => (i[k] === undefined ? '' : typeof i[k] === 'string' ? i[k] : JSON.stringify(i[k]))) };
}`,
    "A template with holes: config \"{a} is {b}°\" and the inputs fill {a} {b} {c}. Say it once, in one place.",
    ),
  A("tonum", "to number", "text", "pure",
    [["s", "in", "any"], ["out", "out", "num"]], [],
    `return (i) => { const n = typeof i.s === 'number' ? i.s : (typeof i.s === 'string' && i.s.trim() !== '' ? Number(i.s) : NaN); return Number.isFinite(n) ? { out: n } : {}; }`,
    "A string read as a number, or silence if it is not one. What you `send` is text; this is how it becomes arithmetic.",
    ),

  // ------------------------------------------------------------ lists
  A("length", "length", "lists", "pure",
    [["x", "in", "any"], ["out", "out", "num"]], [],
    `return (i) => (typeof i.x === 'string' || Array.isArray(i.x)) ? { out: i.x.length } : (i.x && typeof i.x === 'object') ? { out: Object.keys(i.x).length } : {}`,
    "How many characters, items, or keys."),
  A("nth", "nth", "lists", "pure",
    [["xs", "in", "list"], ["i", "in", "num"], ["out", "out", "any"]], [],
    `return (i, ctx) => {
  if (!Array.isArray(i.xs)) return {};
  const k = typeof i.i === 'number' ? i.i : (typeof ctx.config === 'number' ? ctx.config : 0);
  const v = i.xs[k < 0 ? i.xs.length + k : k];
  return v === undefined ? {} : { out: v };
}`,
    "Item i of a list, counting from 0, negative from the end (config is the index when none is wired). Off the end it says nothing."),
  A("push", "push", "lists", "pure",
    [["xs", "in", "list"], ["x", "in", "any"], ["out", "out", "list"]], [],
    `return (i) => {
  if (!Array.isArray(i.xs) && i.x === undefined) return {};
  return { out: [...(Array.isArray(i.xs) ? i.xs : []), ...(i.x === undefined ? [] : [i.x])] };
}`,
    "The list with x on the end — a new list; nothing is changed in place. To keep a growing list over time use `scan`."),
  A("sort", "sort", "lists", "pure",
    [["xs", "in", "list"], ["out", "out", "list"]], [],
    `return (i) => {
  if (!Array.isArray(i.xs)) return {};
  const ys = [...i.xs];
  return { out: ys.every((v) => typeof v === 'number') ? ys.sort((a, b) => a - b) : ys.sort((a, b) => String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0) };
}`,
    "Ascending: numbers as numbers, anything else as text."),
  A("reverse", "reverse", "lists", "pure",
    [["xs", "in", "any"], ["out", "out", "any"]], [],
    `return (i) => Array.isArray(i.xs) ? { out: [...i.xs].reverse() } : typeof i.xs === 'string' ? { out: [...i.xs].reverse().join('') } : {}`,
    "A list or a string, the other way round."),
  A("joinlist", "join list", "lists", "pure",
    [["xs", "in", "list"], ["out", "out", "str"]], [],
    `return (i, ctx) => Array.isArray(i.xs) ? { out: i.xs.map((v) => typeof v === 'string' ? v : JSON.stringify(v)).join(typeof ctx.config === 'string' ? ctx.config : ', ') } : {}`,
    "A list as one string. Config is what goes between (default \", \")."),
  A("stats", "stats", "lists", "pure",
    [["xs", "in", "list"], ["n", "out", "num"], ["sum", "out", "num"], ["min", "out", "num"], ["max", "out", "num"], ["mean", "out", "num"]], [],
    `return (i) => {
  if (!Array.isArray(i.xs)) return {};
  const v = i.xs.filter((x) => typeof x === 'number' && Number.isFinite(x));
  if (!v.length) return { n: 0, sum: 0 };
  const sum = v.reduce((a, b) => a + b, 0);
  return { n: v.length, sum, min: Math.min(...v), max: Math.max(...v), mean: sum / v.length };
}`,
    "Five things about a list of numbers at once: how many, the sum, the smallest, the largest, the mean. Items that are not numbers are skipped."),
];

STARTER.push(...V02);
// the one assembly the library ships: a `last` and a `differs`, wired. No lag — the delay is read first.
Object.assign(STARTER.find((a) => a.id === "changed")!, {
  inside: {
    panes: { was: { lib: "last", mem: "was" }, diff: { lib: "differs" } },
    wires: [
      [["@in", "x"], ["diff", "x"]], [["@in", "x"], ["was", "x"]],
      [["was", "out"], ["diff", "prev"]], [["diff", "out"], ["@out", "out"]],
    ],
  } as Inside,
});
// =====================================================================================
// v0.3 — JSON, the network as a door, the clock as a door, lists of records, the omnifeed's parts,
// the local database as two doors, and a few small chips (widgets). As before: nothing above is
// touched; every unit here is NEW and hashes on its own. The 24 originals still hash as at alpha-0.1.
// =====================================================================================

const V03: Authored[] = [
  // ------------------------------------------------------------ json
  A("jparse", "parse json", "json", "pure",
    [["s", "in", "any"], ["out", "out", "any"], ["err", "out", "str"]], [],
    `return (i) => {
  if (i.s === undefined) return {};
  if (typeof i.s !== 'string') return { out: i.s };
  try { return { out: JSON.parse(i.s) }; } catch (e) { return { err: String(e && e.message || e).slice(0, 160) }; }
}`,
    "Text into a value. Bad text is not an explosion: it says nothing on `out` and says why on `err`, so a feed that returns HTML one day is a value you can look at."),

  A("jget", "get path", "json", "pure",
    [["x", "in", "any"], ["out", "out", "any"]], [],
    String.raw`return (i, ctx) => {
  if (i.x === undefined) return {};
  const path = typeof ctx.config === 'string' ? ctx.config : '';
  const parts = path.replace(/\[(\d+)\]/g, '.$1').split('.').filter((p) => p !== '');
  const walk = (v, k) => {
    if (k === parts.length) return v;
    const p = parts[k];
    if (p === '*') return Array.isArray(v) ? v.map((e) => walk(e, k + 1)).filter((e) => e !== undefined) : undefined;
    if (v === null || typeof v !== 'object') return undefined;
    const idx = Array.isArray(v) && /^-?\d+$/.test(p) ? (Number(p) < 0 ? v.length + Number(p) : Number(p)) : p;
    return walk(v[idx], k + 1);
  };
  const r = walk(i.x, 0);
  return r === undefined ? {} : { out: r };
}`,
    "Reach into a value. Config is the path: \"items.0.title\", \"data[2].name\", or \"items.*.title\" for the title of every item. Nothing there, nothing said."),

  A("jstr", "to json", "json", "pure",
    [["x", "in", "any"], ["out", "out", "str"]], [],
    `return (i, ctx) => i.x === undefined ? {} : { out: JSON.stringify(i.x, null, ctx.config === 'pretty' ? 2 : 0) }`,
    "A value as text. Config \"pretty\" indents it."),

  A("jkeys", "keys", "json", "pure",
    [["x", "in", "any"], ["out", "out", "list"]], [],
    `return (i) => (i.x && typeof i.x === 'object' && !Array.isArray(i.x)) ? { out: Object.keys(i.x) } : Array.isArray(i.x) ? { out: i.x.map((_, k) => k) } : {}`,
    "The keys of a record (or the positions of a list)."),

  // ------------------------------------------------------------ the network, and the clock, as doors
  A("get", "get url", "world", "source",
    [["out", "out", "str"], ["err", "out", "str"], ["status", "out", "num"]], ["emit:get"],
    `return (i, ctx) => {
  const v = ctx.journal();
  return v === undefined ? {} : (v !== null && typeof v === 'object' && !Array.isArray(v) ? v : { out: v });
}`,
    "A url, fetched by the host. Config is {\"url\":\"…\",\"every\":300} — every N seconds (0 or none: once). The answer arrives as novelty through the `get` door and is held until the next one: `out` is the body, `err` says why not (the last good body stays on `out`), `status` is the HTTP status (0 = not reached). The url is content; any proxy you choose is the host's business and never enters a hash."),

  A("now", "wall clock", "time", "source",
    [["ms", "out", "num"]], ["emit:now"],
    `return (i, ctx) => {
  const v = ctx.journal();
  return v === undefined ? {} : { ms: v };
}`,
    "Milliseconds since 1970, to the minute. A ctx has no `now`: wall time is a door like every other, so it is journalled and a replay sees the same minute."),

  // ------------------------------------------------------------ lists of records
  A("take", "take", "lists", "pure",
    [["xs", "in", "list"], ["out", "out", "list"]], [],
    `return (i, ctx) => Array.isArray(i.xs) ? { out: i.xs.slice(0, typeof ctx.config === 'number' && ctx.config >= 0 ? ctx.config : 10) } : {}`,
    "The first N items (config, default 10)."),

  A("where", "where", "lists", "pure",
    [["xs", "in", "list"], ["out", "out", "list"]], [],
    String.raw`return (i, ctx) => {
  if (!Array.isArray(i.xs)) return {};
  const c = ctx.config && typeof ctx.config === 'object' ? ctx.config : {};
  const key = typeof c.key === 'string' ? c.key : null, op = typeof c.op === 'string' ? c.op : 'contains';
  const want = c.value, not = c.not === true;
  const text = (v) => typeof v === 'string' ? v : v === undefined ? '' : JSON.stringify(v);
  const test = (x) => {
    const v = key === null ? x : (x && typeof x === 'object' ? x[key] : undefined);
    if (op === 'equals') return text(v) === text(want);
    if (op === 'gt') return typeof v === 'number' && v > Number(want);
    if (op === 'lt') return typeof v === 'number' && v < Number(want);
    if (op === 'has') return v !== undefined && v !== null && v !== '';
    if (op === 'regex') { try { return new RegExp(String(want), 'i').test(text(v)); } catch (e) { return false; } }
    return text(v).toLowerCase().includes(text(want).toLowerCase());
  };
  return { out: i.xs.filter((x) => test(x) !== not) };
}`,
    "Keep the items that pass. Config is {\"key\":\"title\",\"op\":\"contains\",\"value\":\"rust\",\"not\":false}; ops are contains, equals, gt, lt, regex, has. The test is data, so a filter is a thing you can read."),

  A("concatl", "join lists", "lists", "pure",
    [["a", "in", "list"], ["b", "in", "list"], ["c", "in", "list"], ["d", "in", "list"], ["out", "out", "list"]], [],
    `return (i, ctx) => {
  const key = typeof ctx.config === 'string' && ctx.config ? ctx.config : null;
  const seen = new Set(), out = [];
  for (const k of ['a', 'b', 'c', 'd']) {
    if (!Array.isArray(i[k])) continue;
    for (const x of i[k]) {
      const id = key && x && typeof x === 'object' ? x[key] : undefined;
      if (id !== undefined) { if (seen.has(id)) continue; seen.add(id); }
      out.push(x);
    }
  }
  return { out };
}`,
    "Lists end to end. Config is a key (\"link\"): items that share it are kept once. Absent lists count as empty, so a source that has not answered yet does not hold the rest back."),

  // ------------------------------------------------------------ the omnifeed's parts
  A("feedparse", "feed items", "feed", "pure",
    [["s", "in", "any"], ["out", "out", "list"], ["err", "out", "str"]], [],
    String.raw`return (function () {
  const dec = (t) => String(t).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (m, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, '&');
  const strip = (t) => dec(dec(t).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
  const tag = (x, n) => { const m = x.match(new RegExp('<' + n + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + n + '>', 'i')); return m ? m[1] : ''; };
  const attr = (x, n, a) => { const m = x.match(new RegExp('<' + n + '\\s[^>]*' + a + '="([^"]*)"', 'i')); return m ? dec(m[1]) : ''; };
  const ms = (t) => { const v = Date.parse(strip(String(t))); return Number.isFinite(v) ? v : null; };
  const host = (u) => { const m = String(u).match(/^https?:\/\/([^\/?#]+)/i); return m ? m[1].replace(/^www\./, '') : ''; };
  const cut = (t) => (t.length > 280 ? t.slice(0, 277) + '…' : t);
  const field = (o, k) => { if (typeof k !== 'string' || k === '') return undefined; let v = o; for (const p of k.split('.')) { if (v === null || typeof v !== 'object') return undefined; v = v[p]; } return v; };
  const norm = (o) => ({ id: String(o.id), title: o.title, link: o.link, summary: o.summary, time: o.time, source: o.source });
  return (i, ctx) => {
    if (i.s === undefined) return {};
    const cfg = ctx.config && typeof ctx.config === 'object' ? ctx.config : {};
    const src = typeof ctx.config === 'string' ? ctx.config : (typeof cfg.source === 'string' ? cfg.source : '');
    let v = i.s;
    if (typeof v === 'string') {
      const t = v.trim();
      if (t[0] === '{' || t[0] === '[') { try { v = JSON.parse(t); } catch (e) { return { err: 'looks like json but does not parse' }; } }
      else if (/<(rss|feed|rdf:RDF)[\s>]/i.test(t.slice(0, 2000))) {
        const atom = /<feed[\s>]/i.test(t.slice(0, 2000));
        const ftitle = strip(tag(t.replace(/<(item|entry)[\s>][\s\S]*$/i, ''), 'title'));
        const blocks = t.match(atom ? /<entry[\s>][\s\S]*?<\/entry>/gi : /<item[\s>][\s\S]*?<\/item>/gi) || [];
        const items = blocks.map((b, k) => {
          const link = atom ? (attr(b.replace(/<link[^>]*rel="(?!alternate)[^"]*"[^>]*>/gi, ''), 'link', 'href') || strip(tag(b, 'link'))) : strip(tag(b, 'link'));
          const guid = strip(tag(b, atom ? 'id' : 'guid')) || link || String(k);
          const body = tag(b, atom ? 'summary' : 'description') || tag(b, 'content:encoded') || tag(b, 'content');
          return norm({ id: guid, title: strip(tag(b, 'title')) || '(untitled)', link, summary: cut(strip(body)),
            time: ms(tag(b, atom ? 'updated' : 'pubDate') || tag(b, 'published') || tag(b, 'dc:date')), source: src || ftitle || host(link) });
        });
        return { out: items };
      } else return { err: 'not a feed: no rss, atom or json at the top' };
    }
    // json: a JSON Feed ({items:[…]}), or any list of records with a map saying where the parts are
    let arr = Array.isArray(v) ? v : null;
    if (!arr && v && typeof v === 'object') arr = typeof cfg.path === 'string' ? field(v, cfg.path) : (Array.isArray(v.items) ? v.items : (Array.isArray(v.data) ? v.data : null));
    if (!Array.isArray(arr)) return { err: 'no list of items found' };
    const m = cfg.map && typeof cfg.map === 'object' ? cfg.map : { id: 'id', title: 'title', link: 'url', summary: 'summary', time: 'date_published' };
    const items = arr.filter((o) => o && typeof o === 'object').map((o, k) => {
      const link = field(o, m.link) ?? o.url ?? o.link ?? '';
      const tm = field(o, m.time) ?? o.date_published ?? o.created_at ?? o.time;
      const tms = typeof tm === 'number' ? (tm < 1e11 ? tm * 1000 : tm) : (typeof tm === 'string' ? ms(tm) : null);
      const raw = field(o, m.title) ?? o.title ?? o.text ?? o.content ?? '';
      const sm = field(o, m.summary) ?? o.summary ?? o.content_text ?? o.content ?? o.text ?? '';
      return norm({ id: String(field(o, m.id) ?? link ?? k), title: cut(strip(raw)) || '(untitled)', link: String(link), summary: raw === sm ? '' : cut(strip(sm)),
        time: tms, source: src || (v && v.title ? String(v.title) : host(String(link))) });
    });
    return { out: items };
  };
})()`,
    "Anything feed-shaped into one list of items {id, title, link, summary, time, source}: RSS, Atom, JSON Feed, or any list of records with a field map in config ({\"source\":\"HN\",\"path\":\"hits\",\"map\":{\"title\":\"title\",\"link\":\"url\",\"time\":\"created_at_i\",\"id\":\"objectID\"}}). This is the one place the shapes of the world are written down; everything after it sees the same item."),

  A("feedfilter", "feed filter", "feed", "pure",
    [["xs", "in", "list"], ["now", "in", "num"], ["out", "out", "list"], ["hidden", "out", "num"]], [],
    String.raw`return (i, ctx) => {
  if (!Array.isArray(i.xs)) return {};
  const c = ctx.config && typeof ctx.config === 'object' ? ctx.config : {};
  const list = (k) => (Array.isArray(c[k]) ? c[k].map((w) => String(w).toLowerCase()).filter(Boolean) : []);
  const inc = list('include'), exc = list('exclude'), hide = list('hideSources');
  const maxAge = typeof c.maxAgeHours === 'number' && c.maxAgeHours > 0 && typeof i.now === 'number' ? c.maxAgeHours * 3600000 : 0;
  const keep = i.xs.filter((x) => {
    const hay = ((x.title || '') + ' ' + (x.summary || '')).toLowerCase();
    if (inc.length && !inc.some((w) => hay.includes(w))) return false;
    if (exc.some((w) => hay.includes(w))) return false;
    if (hide.includes(String(x.source || '').toLowerCase())) return false;
    if (maxAge && typeof x.time === 'number' && i.now - x.time > maxAge) return false;
    return true;
  });
  return { out: keep, hidden: i.xs.length - keep.length };
}`,
    "Your filters, as data. Config: {\"include\":[words — any of], \"exclude\":[words — none of], \"hideSources\":[names], \"maxAgeHours\":48}. Open it: it is twelve lines, and you can write a stricter one."),

  A("feedrank", "feed rank", "feed", "pure",
    [["xs", "in", "list"], ["now", "in", "num"], ["out", "out", "list"]], [],
    String.raw`return (i, ctx) => {
  if (!Array.isArray(i.xs)) return {};
  const c = ctx.config && typeof ctx.config === 'object' ? ctx.config : {};
  const half = typeof c.halfLifeHours === 'number' && c.halfLifeHours > 0 ? c.halfLifeHours : 12;
  const rw = typeof c.recency === 'number' ? c.recency : 10;
  const boost = c.boost && typeof c.boost === 'object' ? c.boost : {};
  const srcw = c.sources && typeof c.sources === 'object' ? c.sources : {};
  const newest = i.xs.reduce((m, x) => (typeof x.time === 'number' && x.time > m ? x.time : m), 0);
  const ref = typeof i.now === 'number' ? i.now : newest;
  const scored = i.xs.map((x, k) => {
    const why = [];
    let s = 0;
    if (typeof x.time === 'number' && ref) {
      const age = Math.max(0, (ref - x.time) / 3600000);
      const r = rw * Math.pow(0.5, age / half);
      s += r; why.push('recent ' + r.toFixed(1));
    }
    const hay = ((x.title || '') + ' ' + (x.summary || '')).toLowerCase();
    for (const w of Object.keys(boost)) if (w && hay.includes(w.toLowerCase())) { s += Number(boost[w]) || 0; why.push('“' + w + '” ' + (boost[w] > 0 ? '+' : '') + boost[w]); }
    const sw = Number(srcw[x.source]);
    if (Number.isFinite(sw) && sw !== 0) { s += sw; why.push(x.source + ' ' + (sw > 0 ? '+' : '') + sw); }
    return { ...x, score: Math.round(s * 100) / 100, why: why.join(' · '), _k: k };
  });
  scored.sort((a, b) => b.score - a.score || a._k - b._k);
  return { out: scored.map(({ _k, ...rest }) => rest) };
}`,
    "Your algorithm, as a body you can read and rewrite. Score = recency (halves every N hours) + a bonus for each boost word + a weight per source. Config: {\"halfLifeHours\":12,\"recency\":10,\"boost\":{\"rust\":3},\"sources\":{\"HN\":1}}. Every item carries `why`, so the ranking explains itself."),

  A("readable", "readable text", "feed", "pure",
    [["html", "in", "any"], ["text", "out", "str"], ["title", "out", "str"], ["links", "out", "list"]], [],
    String.raw`return (i) => {
  if (typeof i.html !== 'string') return {};
  const h = i.html;
  const dec = (t) => t.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&');
  const tm = h.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const body = h.replace(/<(script|style|noscript|svg|head)[\s\S]*?<\/\1>/gi, ' ');
  const links = [];
  body.replace(/<a\s[^>]*href="([^"#][^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (m, href, inner) => { const t = dec(inner.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim(); if (t && links.length < 60) links.push({ text: t.slice(0, 120), href }); return m; });
  const text = dec(body.replace(/<\/(p|div|h[1-6]|li|tr|br|section|article)>|<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, ' '))
    .replace(/[ \t\r\f\v]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return { text: text.slice(0, 20000), title: tm ? dec(tm[1]).replace(/\s+/g, ' ').trim() : '', links };
}`,
    "A page's own words, without the markup: text, title, and links. A regex-grade reader (no DOM), good enough to read an article when the site will not be framed — the fallback for the url pane."),

  // ------------------------------------------------------------ the local database: two doors
  A("dbtable", "table (db)", "db", "source",
    [["out", "out", "list"], ["err", "out", "str"]], ["emit:db"],
    `return (i, ctx) => {
  const v = ctx.journal();
  return v === undefined ? {} : (v !== null && typeof v === 'object' && !Array.isArray(v) ? v : { out: v });
}`,
    "The rows of a table in the browser's own database (IndexedDB), as a list. Config is the table's name. The host journals the rows when they change, like any arrival. Rows are {key, value}."),

  A("dbput", "save to table", "db", "effect",
    [["row", "in", "any"], ["key", "in", "any"]], ["world"],
    `return {
  act: (i, ctx) => {
    if (i.row === undefined) return;
    const t = typeof ctx.config === 'string' && ctx.config ? ctx.config : 'notes';
    ctx.world({ "@": "db/put/1", table: t, key: i.key === undefined ? null : i.key, value: i.row });
  }
}`,
    "Writes its row to a table when the row changes (key optional: the same key replaces). An effect: it touches the world, so it needs the `world` power, and there is no output — read the table back through `table (db)`."),

  // ------------------------------------------------------------ external bridge / MCP / runtime doors (_ag)
  A("bridgecall", "bridge (external)", "net", "source",
    [["out", "out", "any"], ["err", "out", "str"], ["status", "out", "num"]], ["emit:bridge"],
    `return (i, ctx) => {
  const v = ctx.journal();
  return v === undefined ? {} : (v !== null && typeof v === 'object' && !Array.isArray(v) ? v : { out: v });
}`,
    "Reads from a connected external bridge (MCP tool/resource, local dev runtime, or authenticated API) configured in Bridge. Config holds {connection, mode, target, args, every} — secrets stay in browser-only bridge settings, never in the graph."),

  A("bridgepush", "bridge invoke", "net", "effect",
    [["args", "in", "any"], ["go", "in", "num"]], ["world"],
    `return {
  act: (i, ctx) => {
    if (i.go === undefined && i.args === undefined) return;
    const c = ctx.config && typeof ctx.config === 'object' ? ctx.config : {};
    if (!c.connection) return;
    ctx.world({ "@": "bridge/call/1", connection: String(c.connection), mode: String(c.mode || 'mcp'), target: String(c.target || ''), args: i.args ?? c.args ?? {}, replyTo: String(c.replyTo || '') });
  }
}`,
    "Invokes an external bridge tool or endpoint (MCP tools/call, local runtime /eval, or REST POST) when triggered. Needs `world` power; credentials stay in browser-only bridge settings."),

  // ------------------------------------------------------------ hermione + ntdb bag: associative self-learning doors (_ag)
  A("bagfind", "bag find (hermione)", "db", "source",
    [["out", "out", "list"], ["outcome", "out", "map"], ["tier", "out", "str"], ["err", "out", "str"]], ["emit:bag"],
    `return (i, ctx) => {
  // hermione bag find: races exact Clerk + learned Intron Cortex
  const v = ctx.journal();
  return v === undefined ? {} : (v !== null && typeof v === 'object' && !Array.isArray(v) ? v : { out: v });
}`,
    "Searches the Hermione + NTDB Bag by racing exact Clerk lookup against the learned Intron Cortex (teaching Cortex on every query). Config is the query string or {query, limit}. Works standalone in IndexedDB and auto-upgrades to local Hermione disk companion."),

  A("bagstatus", "bag status & towers", "db", "source",
    [["out", "out", "map"], ["towers", "out", "list"], ["gaps", "out", "list"], ["answer", "out", "str"], ["tier", "out", "str"]], ["emit:bag"],
    `return (i, ctx) => {
  // hermione bag status, emergent NTDB towers, negative-space gaps & computed ask()
  const v = ctx.journal();
  return v === undefined ? {} : (v !== null && typeof v === 'object' && !Array.isArray(v) ? v : { out: v });
}`,
    "Live telemetry from the Hermione + NTDB Bag: Ledger counts, Intron Cortex size, emergent k-means NTDB Towers, Negative-Space Gaps, and optional zero-hallucination Computed Voice answer (set config to a question like 'what did I add this week')."),

  A("bagput", "drop in bag", "db", "effect",
    [["data", "in", "any"], ["name", "in", "str"], ["vault", "in", "str"]], ["world"],
    `return {
  act: (i, ctx) => {
    if (i.data === undefined) return;
    const cfgName = typeof ctx.config === 'string' && ctx.config ? ctx.config : '';
    ctx.world({ "@": "bag/ingest/1", data: i.data, name: String(i.name || cfgName || 'field-drop.txt'), vault_id: i.vault ? String(i.vault) : '' });
  }
}`,
    "Drops text, notes, JSON records, or imported tables straight into the Hermione + NTDB Bag (append-only SHA-256 Ledger + Clerk + Intron Cortex with automatic revision lineage inheritance)."),

  A("bagquery", "ask bag", "db", "effect",
    [["query", "in", "str"]], ["world"],
    `return {
  act: (i, ctx) => {
    if (i.query === undefined || String(i.query).trim() === '') return;
    ctx.world({ "@": "bag/query/1", query: String(i.query), to: typeof ctx.config === 'string' ? ctx.config : '' });
  }
}`,
    "Sends a live query string from a wire (e.g. a `send` box) to a `bag find (hermione)` pane (named in config, or the nearest one in the room). The answer arrives journalled so replay stays deterministic."),

  // ------------------------------------------------------------ pure encoder & decoder (codec _ag)
  A("encode", "encode (codec)", "text", "pure",
    [["x", "in", "any"], ["fmt", "in", "str"], ["out", "out", "str"], ["bytes", "out", "num"]], [],
    `return (i, ctx) => {
  if (i.x === undefined) return {};
  const fmt = String(i.fmt || ctx.config || 'base64').toLowerCase().trim();
  const toUtf8 = (s) => {
    const u = unescape(encodeURIComponent(s));
    const arr = [];
    for (let k = 0; k < u.length; k++) arr.push(u.charCodeAt(k));
    return arr;
  };
  const b64 = (bytes, urlSafe) => {
    const A = urlSafe ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let o = '';
    for (let k = 0; k < bytes.length; k += 3) {
      const a = bytes[k], b = bytes[k + 1], c = bytes[k + 2];
      const n = (a << 16) | ((b || 0) << 8) | (c || 0);
      o += A[(n >> 18) & 63] + A[(n >> 12) & 63] + (b === undefined ? (urlSafe ? '' : '=') : A[(n >> 6) & 63]) + (c === undefined ? (urlSafe ? '' : '=') : A[n & 63]);
    }
    return o;
  };
  let raw = typeof i.x === 'string' ? i.x : JSON.stringify(i.x);
  let out = raw;
  if (fmt === 'base64' || fmt === 'b64') out = b64(toUtf8(raw), false);
  else if (fmt === 'base64url' || fmt === 'b64url') out = b64(toUtf8(raw), true);
  else if (fmt === 'hex') out = toUtf8(raw).map((b) => b.toString(16).padStart(2, '0')).join('');
  else if (fmt === 'url' || fmt === 'uri') out = encodeURIComponent(raw);
  else if (fmt === 'json') out = JSON.stringify(i.x);
  else if (fmt === 'pretty' || fmt === 'pretty-json') out = JSON.stringify(i.x, null, 2);
  else if (fmt === 'querystring' || fmt === 'qs') {
    const obj = (i.x && typeof i.x === 'object' && !Array.isArray(i.x)) ? i.x : { value: i.x };
    out = Object.entries(obj).map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(typeof v === 'object' ? JSON.stringify(v) : String(v ?? ''))).join('&');
  } else if (fmt === 'csv') {
    const rows = Array.isArray(i.x) ? i.x : [i.x];
    const objs = rows.filter((r) => r && typeof r === 'object' && !Array.isArray(r));
    if (objs.length) {
      const cols = [...new Set(objs.flatMap((r) => Object.keys(r)))];
      const cell = (v) => { const s = v === null || v === undefined ? '' : String(v); return /[",\\n\\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
      out = [cols.map(cell).join(','), ...objs.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\\n');
    }
  } else if (fmt === 'data-uri') {
    out = 'data:text/plain;charset=utf-8;base64,' + b64(toUtf8(raw), false);
  }
  return { out, bytes: toUtf8(out).length };
}`,
    "Pure universal encoder: converts any text, map, or table into `base64`, `base64url`, `hex`, `url`, `json`, `pretty-json`, `csv`, `querystring`, or `data-uri` (set format via `fmt` port or config). 100% pure Core leaf."),

  A("decode", "decode (codec)", "text", "pure",
    [["s", "in", "str"], ["fmt", "in", "str"], ["out", "out", "any"], ["meta", "out", "map"], ["err", "out", "str"]], [],
    `return (i, ctx) => {
  if (i.s === undefined) return {};
  const str = typeof i.s === 'string' ? i.s.trim() : JSON.stringify(i.s);
  if (!str) return {};
  let fmt = String(i.fmt || ctx.config || 'auto').toLowerCase().trim();
  const fromB64 = (inp) => {
    const clean = inp.replace(/-/g, '+').replace(/_/g, '/').replace(/[^A-Za-z0-9+/=]/g, '');
    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const bytes = [];
    for (let k = 0; k < clean.length; k += 4) {
      const c0 = A.indexOf(clean[k]), c1 = A.indexOf(clean[k + 1]);
      const c2 = clean[k + 2] === '=' || clean[k + 2] === undefined ? -1 : A.indexOf(clean[k + 2]);
      const c3 = clean[k + 3] === '=' || clean[k + 3] === undefined ? -1 : A.indexOf(clean[k + 3]);
      if (c0 < 0 || c1 < 0) break;
      const n = (c0 << 18) | (c1 << 12) | ((c2 < 0 ? 0 : c2) << 6) | (c3 < 0 ? 0 : c3);
      bytes.push((n >> 16) & 255);
      if (c2 >= 0) bytes.push((n >> 8) & 255);
      if (c3 >= 0) bytes.push(n & 255);
    }
    let bin = '';
    for (let k = 0; k < bytes.length; k++) bin += '%' + bytes[k].toString(16).padStart(2, '0');
    return { text: decodeURIComponent(bin), bytes: bytes.length };
  };
  try {
    if (fmt === 'auto') {
      if (/^data:([^;,]+)?(;base64)?,/i.test(str)) fmt = 'data-uri';
      else if (/^[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]*$/.test(str)) fmt = 'jwt';
      else if ((str.startsWith('{') && str.endsWith('}')) || (str.startsWith('[') && str.endsWith(']'))) fmt = 'json';
      else if (/^[0-9a-fA-F]+$/.test(str) && str.length % 2 === 0 && str.length >= 8) fmt = 'hex';
      else if (str.includes('=') && (str.includes('&') || str.startsWith('?'))) fmt = 'querystring';
      else if (str.includes('\\n') && str.includes(',')) fmt = 'csv';
      else fmt = 'base64';
    }
    if (fmt === 'data-uri') {
      const m = /^data:([^;,]+)?(;base64)?,(.*)$/is.exec(str);
      if (!m) return { err: 'invalid data URI' };
      const mime = m[1] || 'text/plain', isB = Boolean(m[2]);
      if (mime.startsWith('image/')) return { out: { '@': 'image', src: str, mime, bytes: Math.floor((m[3].length * 3) / 4) }, meta: { format: 'data-uri', mime, base64: isB } };
      const val = isB ? fromB64(m[3]).text : decodeURIComponent(m[3]);
      return { out: val, meta: { format: 'data-uri', mime, base64: isB } };
    }
    if (fmt === 'jwt') {
      const parts = str.split('.');
      const header = JSON.parse(fromB64(parts[0]).text);
      const payload = JSON.parse(fromB64(parts[1]).text);
      return { out: payload, meta: { format: 'jwt', header, hasSignature: Boolean(parts[2]) } };
    }
    if (fmt === 'json') return { out: JSON.parse(str), meta: { format: 'json' } };
    if (fmt === 'url' || fmt === 'uri') return { out: decodeURIComponent(str.replace(/\\+/g, ' ')), meta: { format: 'url' } };
    if (fmt === 'hex') {
      let pct = '';
      for (let k = 0; k + 1 < str.length; k += 2) pct += '%' + str.slice(k, k + 2);
      return { out: decodeURIComponent(pct), meta: { format: 'hex', bytes: str.length / 2 } };
    }
    if (fmt === 'querystring' || fmt === 'qs') {
      const q = str.replace(/^\\?/, '');
      const out = {};
      for (const seg of q.split('&').filter(Boolean)) {
        const eq = seg.indexOf('=');
        const k = decodeURIComponent(eq >= 0 ? seg.slice(0, eq) : seg);
        const v = eq >= 0 ? decodeURIComponent(seg.slice(eq + 1).replace(/\\+/g, ' ')) : '';
        out[k] = v;
      }
      return { out, meta: { format: 'querystring', keys: Object.keys(out).length } };
    }
    if (fmt === 'csv') {
      const lines = str.split(/\\r?\\n/).filter((l) => l.trim());
      const parseRow = (line) => {
        const cells = []; let cur = '', inQ = false;
        for (let k = 0; k < line.length; k++) {
          const ch = line[k];
          if (inQ) { if (ch === '"' && line[k + 1] === '"') { cur += '"'; k++; } else if (ch === '"') inQ = false; else cur += ch; }
          else if (ch === '"') inQ = true;
          else if (ch === ',') { cells.push(cur); cur = ''; }
          else cur += ch;
        }
        cells.push(cur);
        return cells;
      };
      if (lines.length < 2) return { out: lines.map(parseRow), meta: { format: 'csv', rows: lines.length } };
      const hdr = parseRow(lines[0]).map((h, idx) => h.trim() || ('col_' + (idx + 1)));
      const rows = lines.slice(1).map((l) => {
        const vals = parseRow(l), o = {};
        hdr.forEach((h, idx) => { const raw = (vals[idx] ?? '').trim(); const num = Number(raw); o[h] = raw !== '' && Number.isFinite(num) ? num : raw; });
        return o;
      });
      return { out: rows, meta: { format: 'csv', columns: hdr, rows: rows.length } };
    }
    const dec = fromB64(str);
    let parsed = dec.text;
    try { if ((parsed.startsWith('{') && parsed.endsWith('}')) || (parsed.startsWith('[') && parsed.endsWith(']'))) parsed = JSON.parse(parsed); } catch {}
    return { out: parsed, meta: { format: 'base64', bytes: dec.bytes } };
  } catch (e) {
    return { err: String(e && e.message ? e.message : e), meta: { format: fmt } };
  }
}`,
    "Pure universal decoder (`auto`, `base64`, `hex`, `url`, `json`, `csv`, `querystring`, `jwt`, `data-uri`). Auto-detects JWT payloads, image data-URIs, CSV tables, JSON, Hex, and Base64 with metadata on `meta` and clean error reporting on `err`."),

  // ------------------------------------------------------------ primes: the field's own first words
  A("note", "note", "primes", "source",
    [["out", "out", "str"]], ["emit:typed"],
    `return (i, ctx) => {
  // a note: what you wrote, held on every tick
  const v = ctx.journal();
  return v === undefined ? {} : { out: v };
}`,
    "Text you write, held — the open field's first card. It is `text` with a different name written in its body, so it is its own unit with its own hash, and the field can offer it as the card you write on."),

  // ------------------------------------------------------------ small chips: widgets you can open
  A("counter", "counter", "widgets", "pure", [["count", "out", "num"]], [], "",
    "A button and a running total, wired. It is a chip: look through it, open the total, change what a press adds."),
  A("todo", "todo list", "widgets", "pure", [["items", "out", "list"]], [], "",
    "A `send` into a toggling `scan`: type a thing and Enter to add it, send it again to take it off. The list is the scan's own memory."),
  A("stopwatch", "stopwatch", "widgets", "pure", [["secs", "out", "num"]], [], "",
    "Seconds, rounded. A door (`seconds`) and a `round`, wired — wall time enters only through the door."),
  A("page", "page", "world", "pure", [["text", "out", "str"], ["title", "out", "str"], ["err", "out", "str"], ["status", "out", "num"]], [], "",
    "A url as a pane: the `get` door fetches it, `readable text` takes the markup off. The pane can show the live site in a frame, or its words. Opened from the field, the url is part of the chip — content."),
  A("readinglist", "reading list", "widgets", "pure", [["items", "out", "list"]], [], "",
    "Send it an item and it keeps it, in the browser's own database: a `send`, a `save to table` (keyed by the item's link, so saving twice is once) and the `table` read back. The one chip in the kit that writes to the world — look at its seam."),
  A("omnifeed", "omnifeed", "feed", "pure", [["items", "out", "list"], ["hidden", "out", "num"]], [], "",
    "Sources → feed items → one list → your filters → your ranking → the top. Every stage is a unit you can open: the sources are `get url` doors, the filter and the ranker are bodies with config. Nothing about the order of your feed lives anywhere you cannot see."),
];
STARTER.push(...V03);
const INSIDE_V03: Record<string, Inside> = {
  counter: {
    panes: { b: { lib: "button" }, t: { lib: "total", mem: "t" } },
    wires: [[["b", "out"], ["t", "x"]], [["t", "out"], ["@out", "count"]]],
  },
  todo: {
    panes: { s: { lib: "send" }, l: { lib: "scan", mem: "l", config: "toggle" } },
    wires: [[["s", "out"], ["l", "x"]], [["l", "out"], ["@out", "items"]]],
  },
  stopwatch: {
    panes: { s: { lib: "seconds" }, r: { lib: "round" } },
    wires: [[["s", "out"], ["r", "a"]], [["r", "out"], ["@out", "secs"]]],
  },
  page: {
    panes: { g: { lib: "get", config: { url: "", every: 0 } }, r: { lib: "readable" } },
    wires: [[["g", "out"], ["r", "html"]], [["r", "text"], ["@out", "text"]], [["r", "title"], ["@out", "title"]],
            [["g", "err"], ["@out", "err"]], [["g", "status"], ["@out", "status"]]],
  },
  readinglist: {
    panes: { s: { lib: "send" }, k: { lib: "jget", config: "link" }, w: { lib: "dbput", config: "saved", pinned: true }, t: { lib: "dbtable", config: "saved" } },
    wires: [[["s", "out"], ["k", "x"]], [["s", "out"], ["w", "row"]], [["k", "out"], ["w", "key"]], [["t", "out"], ["@out", "items"]]],
  },
  omnifeed: {
    panes: {
      g1: { lib: "get", config: { url: "https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=30", every: 600 } },
      p1: { lib: "feedparse", config: { source: "HN", path: "hits", map: { id: "objectID", title: "title", link: "url", time: "created_at_i" } } },
      g2: { lib: "get", config: { url: "https://api.github.com/repos/microsoft/TypeScript/releases?per_page=8", every: 1800 } },
      p2: { lib: "feedparse", config: { source: "TypeScript releases", map: { id: "id", title: "name", link: "html_url", time: "published_at", summary: "body" } } },
      g3: { lib: "get", config: { url: "https://mastodon.social/api/v1/timelines/tag/opensource?limit=20", every: 600 } },
      p3: { lib: "feedparse", config: { source: "Mastodon #opensource", map: { id: "id", title: "content", link: "url", time: "created_at" } } },
      c: { lib: "concatl", config: "link" },
      n: { lib: "now" },
      f: { lib: "feedfilter", config: { include: [], exclude: [], hideSources: [], maxAgeHours: 0 } },
      r: { lib: "feedrank", config: { halfLifeHours: 12, recency: 10, boost: {}, sources: {} } },
      t: { lib: "take", config: 30 },
    },
    wires: [
      [["g1", "out"], ["p1", "s"]], [["g2", "out"], ["p2", "s"]], [["g3", "out"], ["p3", "s"]],
      [["p1", "out"], ["c", "a"]], [["p2", "out"], ["c", "b"]], [["p3", "out"], ["c", "c"]],
      [["c", "out"], ["f", "xs"]], [["n", "ms"], ["f", "now"]], [["f", "out"], ["r", "xs"]], [["n", "ms"], ["r", "now"]],
      [["r", "out"], ["t", "xs"]], [["t", "out"], ["@out", "items"]], [["f", "hidden"], ["@out", "hidden"]],
    ],
  },
};
for (const [id, ins] of Object.entries(INSIDE_V03)) Object.assign(STARTER.find((a) => a.id === id)!, { inside: ins });

// verbs that take their config as an argument: `every 2`, `split ,`, `replace a b`, `scan max`
const num1 = (a: string[]): Value | undefined => { const n = Number(a[0]); return a[0] !== undefined && Number.isFinite(n) ? n : undefined; };
const text1 = (a: string[]): Value | undefined => (a.length ? a.join(" ").replace(/^["']|["']$/g, "") : undefined);
const cfgFor: Record<string, (a: string[]) => Value | undefined> = {
  every: num1, after: num1, nth: num1, split: text1, joinlist: text1, format: text1,
  scan: (a) => (a[0] ? a[0] : undefined),
  take: num1, jget: text1, feedparse: text1, dbtable: text1, dbput: text1,
  bagfind: text1, bagstatus: text1, bagput: text1, bagquery: text1, encode: text1, decode: text1,
  get: (a) => { if (!a[0]) return undefined; const e = a.findIndex((x) => x === "every"); const url = /^https?:\/\//.test(a[0]) ? a[0] : `https://${a[0]}`; return e > 0 && Number(a[e + 1]) > 0 ? { url, every: Number(a[e + 1]) } : { url, every: 0 }; },
  replace: (a) => (a.length >= 2 ? { find: a[0], with: a.slice(1).join(" ") } : undefined),
  slider: (a) => { const lo = Number(a[0]), hi = Number(a[1]); return Number.isFinite(lo) && Number.isFinite(hi) ? { min: lo, max: hi, step: Number(a[2]) > 0 ? Number(a[2]) : 1 } : undefined; },
};
for (const [id, f] of Object.entries(cfgFor)) STARTER.find((a) => a.id === id)!.configFrom = f;

/**
 * Starting points for the author panel — a blank page is the hardest page. Each one is only a
 * class, a boundary, the powers it asks for, and a body to rewrite; picking one changes nothing
 * until you declare, and what you declare is an ordinary unit like any in the library.
 */
export interface Template { id: string; label: string; why: string; cls: Exclude<Cls, "container">; powers: string[]; ports: Array<[string, "in" | "out", string]>; src: string }
export const TEMPLATES: Template[] = [
  { id: "pure", label: "pure", why: "outputs from inputs, nothing remembered", cls: "pure", powers: [],
    ports: [["a", "in", "num"], ["out", "out", "num"]],
    src: "return (i, ctx) => {\n  if (i.a === undefined) return {};       // nothing in, nothing said\n  return { out: i.a };\n}" },
  { id: "fold", label: "delay · a fold", why: "a state that changes by a step you write", cls: "delay", powers: ["mem:r", "mem:w"],
    ports: [["x", "in", "any"], ["out", "out", "any"]],
    src: `return {
  // the log holds every x that ever arrived; the STEP says how the state changes with each one
  read:  (ctx) => ({ out: ctx.memFold((acc, v) => acc + (typeof v === 'number' ? v : 0), 0) }),
  write: (i, ctx) => { if (i.x !== undefined) ctx.memAppend(i.x); }
}` },
  { id: "gate", label: "delay · only when changed", why: "remember x, but only log it when it is new", cls: "delay", powers: ["mem:r", "mem:w"],
    ports: [["x", "in", "any"], ["out", "out", "list"]],
    src: `return {
  read:  (ctx) => ({ out: ctx.memFold((acc, v) => [...acc, v], []) }),
  write: (i, ctx) => {
    const prev = ctx.memFold((acc, v) => v, undefined);
    if (i.x !== undefined && JSON.stringify(i.x) !== JSON.stringify(prev)) ctx.memAppend(i.x);
  }
}` },
  { id: "source", label: "source · a door", why: "where novelty enters; the door is part of what it is", cls: "source", powers: ["emit:typed"],
    ports: [["out", "out", "any"]],
    src: "return (i, ctx) => {\n  const v = ctx.journal();\n  return v === undefined ? {} : { out: v };\n}" },
  { id: "effect", label: "effect · act", why: "touch the world; runs only when its inputs change", cls: "effect", powers: ["world"],
    ports: [["x", "in", "any"]],
    src: "return { act: (i, ctx) => ctx.world(i.x ?? null) }" },
];

/**
 * Examples — authored leaves that are not presets. They are not offered in the palette or the
 * omnibar; the tour writes them into a room as "a body written here", and from then on they are
 * yours like anything you author. Kept in this file only so they ship precompiled.
 */
export const EXAMPLES: Authored[] = [
  A("fizzbuzz", "fizzbuzz", "examples", "pure",
    [["n", "in", "num"], ["out", "out", "str"]], [],
    `return (i) => {
  if (typeof i.n !== "number") return {};
  const n = Math.floor(i.n);
  if (n % 15 === 0) return { out: "FizzBuzz" };
  if (n % 3 === 0) return { out: "Fizz" };
  if (n % 5 === 0) return { out: "Buzz" };
  return { out: String(n) };
}`,
    "One port in, one out, a few lines. Nothing absent is invented: with no number arriving it says nothing at all."),
];

/**
 * Bodies written before 2026-10-14 named their folds (`ctx.memFold('sum', 0)`); the kernel no
 * longer knows those names. Their source text is their identity, so it is not rewritten — the
 * head reads these three old names on their behalf instead. Library vocabulary, kept with the
 * library, never in the core.
 */
export const LEGACY_FOLDS: Record<string, { step: (acc: Value, v: Value) => Value; init: (i: Value) => Value }> = {
  last: { step: (_a, v) => v, init: (i) => i },
  sum: { step: (a, v) => (a as number) + (typeof v === "number" ? v : 0), init: (i) => (typeof i === "number" ? i : 0) },
  all: { step: (a, v) => [...(a as Value[]), v], init: () => [] },
};

/** the delay bodies as they were written before 2026-10-14 — still shipped precompiled, so a
 *  room saved with them still runs on a page that may not eval */
export const LEGACY_SRC: string[] = [
  `return {
  read:  (ctx)    => ({ out: ctx.memFold('last', ctx.config ?? null) }),
  write: (i, ctx) => { if (i.x !== undefined) ctx.memAppend(i.x); }
}`,
  `return {
  read:  (ctx)    => ({ out: ctx.memFold('sum', ctx.config ?? 0) }),
  write: (i, ctx) => { if (i.x !== undefined) ctx.memAppend(i.x); }
}`,
  `return {
  read:  (ctx)    => ({ out: ctx.memFold('all', []) }),
  write: (i, ctx) => { if (i.x !== undefined) ctx.memAppend(i.x); }
}`,
];

/** which door a source listens at — read off its declared powers, so it is content */
export function doorOf(powers: string[]): string | null {
  const p = powers.find((x) => x.startsWith("emit:"));
  return p ? p.slice(5) : null;
}

/** The words, fixed. Anything not on this list is not a concept. */
export const WORDS: Array<[string, string]> = [
  ["unit", "The thing itself — what something IS. Content-addressed: change a character and it is a different unit. Every unit is one of exactly two kinds."],
  ["leaf", "A unit with a BODY: source you wrote, plus the ports and powers it declares. It computes directly."],
  ["container", "A unit with an INTERIOR: a graph of panes and wires. It computes by way of what is inside it. Nothing outside can reach in except through its ports."],
  ["pane", "An OCCURRENCE of a unit — and the rectangle you see. Two panes may hold the same unit, in which case they are one thing computed once."],
  ["port", "A named opening on a unit's boundary, with a direction and a shape. A unit may have any number."],
  ["wire", "A connection between two ports at ONE level. There is no such thing as a wire that crosses a boundary."],
  ["draft", "A unit that exists and has no identity yet. It runs, it can be built in and given ports — but nothing may cite it, and it is not in your library."],
  ["declared", "A unit that has been sealed and hashed. Citable, shareable, memoised, in your library."],
  ["wrap", "Verb. Make the marked panes the interior of a new container. What you get is a DRAFT."],
  ["declare", "Verb. Seal a draft. Everything below it is sealed too, and the whole assembly becomes one unit with one identity."],
  ["expose", "Verb. Turn a child's port into a port on its container's boundary."],
  ["look", "Verb. Open a window through a container: its interior, live, inside its own rectangle, without leaving this level."],
  ["enter", "Verb. Go inside a container as a whole surface, one level down."],
];

export const GUIDE: Array<[string, string]> = [
  ["two kinds of unit, and nothing else",
   "A leaf has a body — code you wrote. A container has an interior — a graph. That is the whole taxonomy. A pane is where one of them appears; wrap makes a container; declare gives it an identity."],
  ["a pane is nothing until you say so",
   "Box out an area and you get an empty pane. It has no ports, no body and computes nothing — and that is the base state, not a broken state. It becomes something because you put something in it."],
  ["two ways to fill one",
   "Write a body — a class, a boundary, and some source — and it is a leaf. Or go inside it and build from other panes, and it is a group. Both end up as ordinary units with a content hash."],
  ["ports are yours",
   "Any number, in or out, any shape you like. The core never limits arity; it only cares that a boundary exists. If something you use has two inputs and you want five, open it and write one that takes five."],
  ["class is the one thing the core cares about",
   "pure computes · source is where novelty enters · delay remembers across ticks · effect touches the world. That is about time and consequence, not about what you compute — which is why the kernel needs it and needs nothing else."],
  ["powers are asked for, never assumed",
   "A body only gets what its unit declares: mem:r, mem:w, emit, world. Ask for nothing and the ctx has nothing on it — a violation is unwritable, not merely caught."],
  ["identity is content",
   "Change a character of a body and it is a different unit with a different hash. So moving, renaming, folding and zooming can never change what a thing is — and two panes over one unit really are one thing, computed once."],
  ["shape, then declare",
   "Fix a boundary while the inside is still moving: it can be wired and played. Freeze it when it settles and it gets a hash, a name, and a place in your library."],
];
