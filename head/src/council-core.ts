// Council core — the DOM-free half of Eidola · council.
//
// A council is ONE container (a chip) built from authored leaves: three occurrences of one agent
// unit, three occurrences of one append-only ledger (LOG, BLACKBOARD, LATENT), and a few pure
// folds. The agents talk only through the ledgers (a loop through a delay). The model is reached
// only through two doors: an `ask` effect leaves, a `reply` source brings chunks back, one chunk
// per tick. Everything a tick received is recorded, so a session replays bit-identically offline.
//
// This file is the head's side: it builds the graph, owns the doors' queues, pumps effects,
// records the tape, and runs agent-authored units in a sandbox.

import {
  Engine, Graph, Store, Unit, Value, WorkspaceSpec, container, dumpWorkspace, graph, hash, JsHost, leaf, loadWorkspace, outPorts, pane, port, unitId,
  wire, fromSpec, toSpec, isMap, type VSpec,
} from "../../core/src/index.js";
import {
  ALL_BODIES, ASK, BANNED, BOARDVIEW, CONDUCTOR, CONST, COMPOSE, GATE, LEDGER, PERSONAS, REPLY, ROLES, RUN,
  SPEAK, TASKPOST, TOOL, TYPED, VERDICTPOST, Role, unitOf, withBanned,
} from "./council-bodies.js";
import { Backend, Piece, mockBackend } from "./council-models.js";
import { derivedSeam, seamFace, type DerivedSeam } from "./seam.js";

export { ROLES, BANNED, PERSONAS };
export type { Role };

// ------------------------------------------------------------------------------------ limits
export interface Limits {
  maxRounds: number; maxAsks: number; maxDrafts: number; maxBytes: number; maxRuns: number;
  runMs: number; criticMay: boolean;
}
export const DEFAULT_LIMITS: Limits = {
  maxRounds: 3, maxAsks: 12, maxDrafts: 4, maxBytes: 6000, maxRuns: 6, runMs: 400, criticMay: false,
};

// ------------------------------------------------------------------------------------ the graph
export interface Built {
  root: Graph;
  councilId: string;
  agentId: string;
  ids: Record<string, string>;
}

/** Build the council into `store`. Pure construction; nothing runs. */
export function buildCouncil(
  store: Store, limits: Limits = DEFAULT_LIMITS, personas: Partial<Record<Role, string>> = {},
): Built {
  const U: Record<string, string> = {};
  for (const b of ALL_BODIES) U[b.id] = store.putUnit(unitOf(withBanned(b)));

  const P = port;
  // ---- the agent: one unit, three occurrences. Its only connections are its ports.
  const agent = container(
    [P("role", "in", "map"), P("turn", "in", "map"), P("log", "in", "list"), P("board", "in", "map"),
     P("gate", "in", "map"), P("entry", "out", "map"), P("note", "out", "list"), P("spec", "out", "list")],
    graph(
      {
        compose: pane(U.compose),
        ask: pane(U.ask, { pinned: true }),        // an effect is dead unless pinned (Law 6)
        reply: pane(U.reply),                      // the door the model answers through
        speak: pane(U.speak),
        run: pane(U.run, { pinned: true }),
      },
      [
        wire(["@in", "role"], ["compose", "role"]), wire(["@in", "turn"], ["compose", "turn"]),
        wire(["@in", "log"], ["compose", "log"]), wire(["@in", "board"], ["compose", "board"]),
        wire(["@in", "gate"], ["compose", "gate"]),
        wire(["compose", "prompt"], ["ask", "prompt"]), wire(["@in", "role"], ["ask", "role"]),
        wire(["compose", "meta"], ["ask", "meta"]),
        wire(["compose", "claim"], ["speak", "claim"]), wire(["reply", "out"], ["speak", "chunk"]),
        wire(["@in", "gate"], ["speak", "gate"]), wire(["@in", "role"], ["speak", "role"]),
        wire(["speak", "entry"], ["@out", "entry"]), wire(["speak", "note"], ["@out", "note"]),
        wire(["speak", "spec"], ["@out", "spec"]), wire(["speak", "use"], ["run", "use"]),
      ],
    ),
  );
  const agentId = store.putUnit(agent);

  // ---- the council: a chip
  const panes: Record<string, ReturnType<typeof pane>> = {
    log: pane(U.ledger, { mem: "log", pinned: true }),
    board: pane(U.ledger, { mem: "board", pinned: true }),
    latent: pane(U.ledger, { mem: "latent", pinned: true }),
    taskpost: pane(U.taskpost), verdictpost: pane(U.verdictpost),
    boardview: pane(U.boardview),
    gate: pane(U.gate, { config: { ...limits } as unknown as Value }),
    conductor: pane(U.conductor),
    planner: pane(agentId), worker: pane(agentId), critic: pane(agentId),
  };
  const wires = [
    wire(["@in", "task"], ["taskpost", "text"]), wire(["log", "out"], ["taskpost", "log"]), wire(["taskpost", "entry"], ["log", "d"]),
    wire(["@in", "verdict"], ["verdictpost", "cmd"]), wire(["verdictpost", "entry"], ["latent", "d"]),
    wire(["@in", "tool"], ["log", "e"]),
    wire(["log", "out"], ["conductor", "log"]), wire(["gate", "gate"], ["conductor", "gate"]),
    wire(["latent", "out"], ["gate", "latent"]), wire(["log", "out"], ["gate", "log"]),
    wire(["board", "out"], ["boardview", "board"]), wire(["conductor", "turn"], ["boardview", "turn"]),
    wire(["conductor", "turn"], ["@out", "turn"]), wire(["conductor", "answer"], ["@out", "answer"]),
    wire(["log", "out"], ["@out", "log"]), wire(["boardview", "view"], ["@out", "board"]),
    wire(["gate", "gate"], ["@out", "latent"]),
  ];
  ROLES.forEach((r, k) => {
    const slot = "abc"[k];
    panes[`role_${r}`] = pane(U.const, { config: { role: r, persona: personas[r] ?? PERSONAS[r] } as unknown as Value });
    wires.push(
      wire([`role_${r}`, "out"], [r, "role"]), wire(["conductor", "turn"], [r, "turn"]),
      wire(["log", "out"], [r, "log"]), wire(["boardview", "view"], [r, "board"]), wire(["gate", "gate"], [r, "gate"]),
      wire([r, "entry"], ["log", slot]), wire([r, "note"], ["board", slot]), wire([r, "spec"], ["latent", slot]),
    );
  });
  const council = container(
    [P("task", "in", "str"), P("verdict", "in", "str"), P("tool", "in", "map"),
     P("log", "out", "list"), P("board", "out", "map"), P("latent", "out", "map"), P("turn", "out", "map"), P("answer", "out", "str")],
    graph(panes, wires),
  );
  const councilId = store.putUnit(council);

  const root = graph(
    {
      task: pane(U.typed), verdict: pane(U.typed), tool: pane(U.tool),
      council: pane(councilId),
    },
    [wire(["task", "out"], ["council", "task"]), wire(["verdict", "out"], ["council", "verdict"]), wire(["tool", "out"], ["council", "tool"])],
  );
  return { root, councilId, agentId, ids: U };
}

// ------------------------------------------------------------------------------------ vetting at the host
export interface Spec { name: string; ins: Array<[string, string]>; outs: Array<[string, string]>; src: string }

/** The host's own check, run again before anything executes: the graph vetted once, and the host
 *  does not trust that it did. Returns the list of issues (empty = ok). */
export function vetSource(src: string, maxBytes = 1200): string[] {
  const issues: string[] = [];
  if (src.length === 0) issues.push("empty body");
  if (src.length > maxBytes) issues.push("body too long");
  if (src.split("\n").length > 40) issues.push("body over 40 lines");
  for (const w of BANNED) if (new RegExp("(^|[^A-Za-z0-9_$])" + w + "($|[^A-Za-z0-9_$])").test(src)) issues.push("banned: " + w);
  if (/for\s*\([^;)]*;\s*;/.test(src)) issues.push("banned: for(;;)");
  return issues;
}

/** An agent-authored unit as a Unit. There is no parameter for a class or a power: whatever the
 *  agent wrote, this builds a PURE leaf with NO powers. Law 4, as the only constructor on offer. */
export function draftUnit(spec: Spec): Unit {
  return leaf(
    "pure",
    { "@": "host/1", lang: "js", src: "return (i) => {\n" + spec.src + "\n}" },
    [...spec.ins.map(([n, s]) => port(n, "in", s)), ...spec.outs.map(([n, s]) => port(n, "out", s))],
    [],
  );
}

// ------------------------------------------------------------------------------------ sandbox
const SHADOW = [
  "window", "self", "document", "globalThis", "fetch", "XMLHttpRequest", "WebSocket", "Worker", "importScripts",
  "process", "require", "localStorage", "sessionStorage", "indexedDB", "setTimeout", "setInterval", "setImmediate",
  "queueMicrotask", "Date", "performance", "crypto", "navigator", "location", "postMessage", "Reflect", "Proxy",
  "Atomics", "SharedArrayBuffer", "WebAssembly", "Function", "Symbol",
];

export interface RunResult { ok: boolean; value?: Value; error?: string }
export type DraftRunner = (spec: Spec, input: Record<string, Value>, ms: number) => Promise<RunResult> | RunResult;

function plain(v: unknown, depth = 0): Value {
  if (depth > 6) throw new Error("value too deep");
  if (v === null) return null;
  if (typeof v === "boolean" || typeof v === "string") return v;
  if (typeof v === "number") { if (!Number.isFinite(v)) throw new Error("non-finite number"); return v; }
  if (Array.isArray(v)) { if (v.length > 200) throw new Error("list too long"); return v.map((x) => plain(x, depth + 1)); }
  if (typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype) {
    const o: Record<string, Value> = {};
    for (const k of Object.keys(v as object)) { const x = (v as Record<string, unknown>)[k]; if (x !== undefined) o[k] = plain(x, depth + 1); }
    return o;
  }
  throw new Error("only plain values may come out of a unit");
}
export function shapeResult(raw: unknown, outs: Spec["outs"]): RunResult {
  try {
    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, error: "a unit must return an object keyed by its output ports" };
    const o: Record<string, Value> = {};
    for (const [n] of outs) { const x = (raw as Record<string, unknown>)[n]; if (x !== undefined) o[n] = plain(x); }
    if (JSON.stringify(o).length > 4000) return { ok: false, error: "output over 4000 bytes" };
    return { ok: true, value: o };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** In-process runner: shadowed globals, a Math without random, the static scan, a size cap.
 *  It CANNOT stop an unbounded loop and does not seal the prototype chain — for tests and as a
 *  fallback only. The browser uses the Worker runner below. */
export const inlineRunner: DraftRunner = (spec, input) => {
  const issues = vetSource(spec.src);
  if (issues.length) return { ok: false, error: "refused at the host: " + issues.join("; ") };
  try {
    const mathCopy = Object.freeze(Object.fromEntries(Object.getOwnPropertyNames(Math).filter((k) => k !== "random").map((k) => [k, (Math as unknown as Record<string, unknown>)[k]])));
    const made = new Function(...SHADOW, "Math", '"use strict";\nreturn function(i){\n' + spec.src + "\n}")(...SHADOW.map(() => undefined), mathCopy);
    return shapeResult(made(structuredCloneSafe(input)), spec.outs);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
};
const structuredCloneSafe = (v: unknown) => JSON.parse(JSON.stringify(v));

/** What survives on the Worker's global object: the language's own built-ins and nothing that
 *  talks to the outside. An ALLOWLIST. The first version only shadowed a denylist of names, and a
 *  string-free name nobody had listed (BroadcastChannel) reached the page: see F-sandbox. */
const KEEP = [
  "Object", "Function", "Array", "String", "Number", "Boolean", "BigInt", "Symbol", "Math", "JSON", "Map", "Set", "WeakMap", "WeakSet",
  "WeakRef", "Error", "TypeError", "RangeError", "SyntaxError", "ReferenceError", "EvalError", "URIError", "AggregateError", "RegExp", "Date",
  "Promise", "Intl", "ArrayBuffer", "DataView", "Int8Array", "Uint8Array", "Uint8ClampedArray", "Int16Array", "Uint16Array", "Int32Array",
  "Uint32Array", "Float32Array", "Float64Array", "BigInt64Array", "BigUint64Array", "parseInt", "parseFloat", "isNaN", "isFinite",
  "encodeURIComponent", "decodeURIComponent", "encodeURI", "decodeURI", "escape", "unescape", "NaN", "Infinity", "undefined",
  "constructor",
];

/** The worker's program. Before it reads any message it (1) captures the two things it needs,
 *  (2) deletes every global that is not a language built-in, walking the whole prototype chain of the
 *  global object, (3) seals the `constructor` links so string-built property access cannot reach
 *  `Function`. Then each run gets shadowed names on top. It is a fresh Worker per run, killed on the
 *  time budget. Defence in depth, not a proof: see F-sandbox. */
export const WORKER_SRC = `
"use strict";
const F = Function;
const G = self;
const post = G.postMessage.bind(G);
const listen = G.addEventListener.bind(G);
const SHADOW = ${JSON.stringify(SHADOW)};
const KEEP = new Set(${JSON.stringify(KEEP)});
const wipe = () => {
  const gone = [];
  let o = G;
  while (o && o !== Object.prototype) {
    for (const k of Object.getOwnPropertyNames(o)) {
      if (KEEP.has(k)) continue;
      let dead = false;
      try { dead = delete o[k]; } catch (e) {}
      if (!dead) { try { Object.defineProperty(o, k, { value: undefined, writable: false, configurable: false }); dead = true; } catch (e) {} }
      gone.push(k + (dead ? "" : "!"));
    }
    o = Object.getPrototypeOf(o);
  }
  return gone;
};
const seal = () => {
  const protos = [F.prototype, Object.getPrototypeOf(async function () {}), Object.getPrototypeOf(function* () {}), Object.getPrototypeOf(async function* () {})];
  for (const p of protos) { try { Object.defineProperty(p, "constructor", { value: undefined, writable: false, configurable: false }); } catch (e) {} }
};
const WIPED = wipe();
seal();
listen("message", (ev) => {
  if (ev.data.probe) { post({ ok: true, probe: { wiped: WIPED.length, stuck: WIPED.filter((k) => k.endsWith("!")), left: Object.getOwnPropertyNames(G).filter((k) => !KEEP.has(k)) } }); return; }
  const { src, input } = ev.data;
  try {
    const mathCopy = Object.freeze(Object.fromEntries(Object.getOwnPropertyNames(Math).filter((k) => k !== "random").map((k) => [k, Math[k]])));
    const made = new F(...SHADOW, "Math", '"use strict";\\nreturn function(i){\\n' + src + "\\n}")(...SHADOW.map(() => undefined), mathCopy);
    const out = made(input);
    post({ ok: true, out: JSON.parse(JSON.stringify(out === undefined ? null : out)) });
  } catch (e) {
    post({ ok: false, error: String(e && e.message || e) });
  }
});
`;

/** Browser runner: a fresh Worker per run, killed after `ms`. A budget that is actually enforced. */
export const workerRunner: DraftRunner = (spec, input, ms) => {
  const issues = vetSource(spec.src);
  if (issues.length) return { ok: false, error: "refused at the host: " + issues.join("; ") };
  return new Promise<RunResult>((resolve) => {
    const url = URL.createObjectURL(new Blob([WORKER_SRC], { type: "text/javascript" }));
    const w = new Worker(url);
    let settled = false;
    const end = (r: RunResult) => { if (settled) return; settled = true; clearTimeout(t); w.terminate(); URL.revokeObjectURL(url); resolve(r); };
    const t = setTimeout(() => end({ ok: false, error: "time budget exceeded (" + ms + " ms): the run was killed" }), ms);
    w.onmessage = (ev) => end(ev.data.ok ? shapeResult(ev.data.out, spec.outs) : { ok: false, error: ev.data.error });
    w.onerror = (ev) => end({ ok: false, error: String(ev.message || "worker error") });
    w.postMessage({ src: spec.src, input });
  });
};

// ------------------------------------------------------------------------------------ where the council lives
// A council is ordinary workspace content: one chip pane and three source panes wired into its
// task / verdict / tool ports. The host does not remember where it put them; it FINDS them, by
// shape (the interior occurrence names and the doors), every time the content changes. A chip you
// have edited in the workshop is found again if it still has the shape, and the session says so if
// it does not. Names of the panes at the root are gauge to the head, but here the occurrence names
// ARE the addresses (ADR-0001), so the finder reads them off the graph instead of assuming them.
export interface Located {
  councilPath: string;     // the chip's occurrence at the root
  councilId: string;       // its unit id (a declared id: it moves when any limit, persona or body moves)
  agentId: string;
  taskEp: string; verdictEp: string; toolEp: string;   // `occ#port` of the three door sources
}
export type Locate = { ok: true; loc: Located } | { ok: false; why: string };
const SHAPE = ["planner", "worker", "critic", "log", "board", "latent", "gate", "conductor"];

export function locateCouncil(store: Store, root: Graph): Locate {
  for (const [occ, p] of Object.entries(root.panes)) {
    let u: Unit;
    try { u = store.unit(p.unit); } catch { continue; }
    if (!u.graph || !SHAPE.every((n) => n in u.graph!.panes)) continue;
    const door = (port: string): string | null => {
      const w = root.wires.find((x) => x.to[0] === occ && x.to[1] === port);
      const fp = w && root.panes[w.from[0]];
      if (!w || !fp) return null;
      try { return store.unit(fp.unit).cls === "source" ? `${w.from[0]}#${w.from[1]}` : null; } catch { return null; }
    };
    const taskEp = door("task"), verdictEp = door("verdict"), toolEp = door("tool");
    if (!taskEp || !verdictEp || !toolEp)
      return { ok: false, why: `the chip “${occ}” is here, but its ${!taskEp ? "task" : !verdictEp ? "verdict" : "tool"} port is not wired to a source` };
    for (const r of ROLES) {
      try {
        const au = store.unit(u.graph.panes[r].unit);
        const rp = au.graph?.panes.reply;
        if (!rp || store.unit(rp.unit).cls !== "source") return { ok: false, why: `agent ${r} has lost its reply door` };
      } catch { return { ok: false, why: `agent ${r} is not an agent any more` }; }
    }
    return { ok: true, loc: { councilPath: occ, councilId: store.resolve(p.unit), agentId: store.resolve(u.graph.panes.planner.unit), taskEp, verdictEp, toolEp } };
  }
  return { ok: false, why: "no council chip in this workspace" };
}
const occOf = (ep: string) => ep.slice(0, ep.indexOf("#"));

/** the part of a workspace a council tape is about: the chip and its three door sources, and the
 *  wires between them. A tape never contains the rest of the room. */
export function subRoot(root: Graph, loc: Located): Graph {
  const keep = [loc.councilPath, occOf(loc.taskEp), occOf(loc.verdictEp), occOf(loc.toolEp)];
  const panes: Record<string, Graph["panes"][string]> = {};
  for (const o of keep) if (root.panes[o]) panes[o] = root.panes[o];
  return graph(panes, root.wires.filter((w) => keep.includes(w.from[0]) && keep.includes(w.to[0])));
}
const plainHash = (g: Graph): string => hash(JSON.parse(JSON.stringify({ r: g })) as Value);

/** sigma restricted to the council: a head may be running a whole room, and the tape only vouches
 *  for the part that is the council. */
function scopedSigma(sigma: Record<string, string>, loc: Located): Record<string, string> {
  const out: Record<string, string> = {};
  const eps = [loc.taskEp, loc.verdictEp, loc.toolEp];
  for (const k of Object.keys(sigma).sort())
    if (k.startsWith(loc.councilPath + "/") || k.startsWith(loc.councilPath + "#") || eps.includes(k)) out[k] = sigma[k];
  return out;
}
const scopedHash = (sigma: Record<string, string>, loc: Located) => hash(scopedSigma(sigma, loc) as unknown as Value);
const isCouncilEffect = (e: Value) => isMap(e) && typeof e["@"] === "string" && (e["@"] as string).startsWith("council/");

// ------------------------------------------------------------------------------------ the tape
export interface TapeTick {
  journal: Record<string, VSpec>; observed: string[]; effects: string; sigmaHash: string;
  /** the council's content as it stood from this tick on, when it changed (an edit in the workshop).
   *  Edits are not novelty through a source (Law 5), but they change what the next tick means, so
   *  they ride on the tape beside the journal (finding F-edit). */
  edit?: WorkspaceSpec;
}
export interface Tape {
  "@": "council-tape/2";
  /** the council's content when the session began */
  workspace: WorkspaceSpec;
  graphHash: string;
  councilId: string;
  limits: Limits;
  /** the council's three logs as they stood when the session began (empty for a fresh council; not
   *  empty after a reload or a re-attach). Keyed by pane name inside the chip. */
  memory0: Record<string, VSpec[]>;
  ticks: TapeTick[];
}
export interface ChunkRec { k: "think" | "out"; text: string }
export interface CacheRec { chunks: ChunkRec[]; err?: string }

const MAX_CHUNK = 48;

export interface View {
  tick: number;
  log: Array<Record<string, Value>>;
  board: Record<string, Value>;
  latent: Record<string, Value>;
  turn: Record<string, Value>;
  answer: string;
}

export interface Sig { sigma: Record<string, string>; sigmaHash: string; tick: number }

/** The value at one of the council's interior endpoints, read off sigma. A container's own `@out`
 *  ports are relays and do not appear in sigma (finding F-sigma), so the view reads the interior
 *  endpoint that feeds each boundary port. */
function read<T extends Value>(store: Store, sigma: Record<string, string>, base: string, endpoint: string, empty: T): T {
  const id = sigma[`${base}/${endpoint}`];
  return id ? (store.blob(id) as T) : empty;
}

export function viewOf(store: Store, sig: Sig | null, base = "council"): View {
  if (!sig) return { tick: -1, log: [], board: {}, latent: {}, turn: {}, answer: "" };
  return {
    tick: sig.tick,
    log: read(store, sig.sigma, base, "log#out", [] as Value[]) as Array<Record<string, Value>>,
    board: read(store, sig.sigma, base, "boardview#view", {} as Record<string, Value>),
    latent: read(store, sig.sigma, base, "gate#gate", {} as Record<string, Value>),
    turn: read(store, sig.sigma, base, "conductor#turn", {} as Record<string, Value>),
    answer: String(read(store, sig.sigma, base, "conductor#answer", "" as Value)),
  };
}

/** the limits a council is running under, read off its own content (the gate pane's config) */
export function limitsOf(store: Store, root: Graph, loc: Located): Limits {
  try {
    const u = store.unit(root.panes[loc.councilPath].unit);
    const cfg = u.graph!.panes.gate.config as Record<string, Value> | undefined;
    return { ...DEFAULT_LIMITS, ...(cfg ?? {}) } as Limits;
  } catch { return { ...DEFAULT_LIMITS }; }
}

/** the personas a council is running with, read off its own content (the role const panes) */
export function personasOf(store: Store, root: Graph, loc: Located): Record<Role, string> {
  const out = { ...PERSONAS } as Record<Role, string>;
  try {
    const g = store.unit(root.panes[loc.councilPath].unit).graph!;
    for (const r of ROLES) { const c = g.panes[`role_${r}`]?.config as Record<string, Value> | undefined; if (c && typeof c.persona === "string") out[r] = c.persona; }
  } catch { /* shape lost: defaults */ }
  return out;
}

/** The ONE way a council's limits and personas change: rewrite the config on the gate pane and the
 *  role const panes inside the chip, store the new chip (new content id), and point the root pane at
 *  it. Returns the new root. It is the same edit a person makes by opening the chip in the workshop
 *  and editing a pane's config, and it is subject to the same rule: new content, new id. */
export function retuneCouncil(
  store: Store, root: Graph, loc: Located, patch: { limits?: Partial<Limits>; personas?: Partial<Record<Role, string>> },
): Graph {
  const p = root.panes[loc.councilPath];
  const u = store.unit(p.unit);
  if (!u.graph) throw new Error("the council chip has no interior");
  const panes = { ...u.graph.panes };
  if (patch.limits && panes.gate) {
    const cur = limitsOf(store, root, loc);
    const next = { ...cur, ...patch.limits } as Limits;
    for (const k of ["maxRounds", "maxAsks", "maxDrafts", "maxBytes", "maxRuns", "runMs"] as const)
      if (!Number.isFinite(next[k]) || next[k] < 1) throw new Error(`${k} must be a whole number of at least 1`);
    panes.gate = { ...panes.gate, config: { ...next } as unknown as Value };
  }
  if (patch.personas) for (const r of ROLES) {
    const t = patch.personas[r];
    if (t !== undefined && panes[`role_${r}`]) {
      if (!t.trim()) throw new Error(`the ${r} persona cannot be empty`);
      panes[`role_${r}`] = { ...panes[`role_${r}`], config: { role: r, persona: t.trim() } as unknown as Value };
    }
  }
  const id = store.putUnit(container(u.ports, graph(panes, u.graph.wires)));
  return graph({ ...root.panes, [loc.councilPath]: { ...p, unit: id } }, root.wires);
}

// ------------------------------------------------------------------------------------ the rig
/** What a session needs from whoever runs the engine. The standalone page and the tests run their
 *  own (OwnRig). The base room is a rig too: it owns the engine, the store and the tick, and the
 *  session rides on them (see council-suite.ts). */
export interface TickOut { sigma: Record<string, string>; tick: number; effects: Value[]; observed: string[] }
export interface TickSink { afterTick(out: TickOut, journal: Record<string, Value>, quiet?: boolean): void }
export interface Rig {
  store: Store;
  root(): Graph;
  /** run exactly one tick with this journal added, then call sink.afterTick once */
  tick(journal: Record<string, Value>): void;
  attach(sink: TickSink): void;
  /** the address of a pane's memory log, so a session can snapshot where it started */
  memAddress(path: string, mem: string | null | undefined): string | null;
}

export class OwnRig implements Rig {
  store = new Store();
  engine: Engine;
  built: Built;
  watch = true;
  private sink: TickSink | null = null;
  constructor(limits: Limits, personas?: Partial<Record<Role, string>>) {
    this.built = buildCouncil(this.store, limits, personas);
    this.engine = new Engine(this.store, this.built.root, undefined, new JsHost());
  }
  root() { return this.engine.root; }
  memAddress(path: string, mem: string | null | undefined) { return this.engine.memAddress(path, mem ?? null); }
  attach(s: TickSink) { this.sink = s; }
  /** a content edit made through the rig's own surface (the standalone page has no workshop) */
  edit(fn: (g: Graph) => Graph) { this.engine.root = fn(this.engine.root); this.engine.validate(); }
  tick(journal: Record<string, Value>) {
    const observed = this.watch ? ["council"] : [];
    const r = this.engine.tick({ observed, journal });
    this.sink!.afterTick({ sigma: r.sigma, tick: r.tick, effects: r.effects, observed }, journal);
  }
}

// ------------------------------------------------------------------------------------ the session
export interface SessionOpts {
  backend?: Backend;
  /** a backend per agent (per-agent model choice); falls back to `backend` */
  backendFor?: (role: string) => Backend;
  limits?: Partial<Limits>;
  personas?: Partial<Record<Role, string>>;
  cache?: Map<string, CacheRec>;
  runner?: DraftRunner;
  /** run the session on someone else's engine (the base room). Without it the session owns one. */
  rig?: Rig;
  /** called whenever the view may have changed (the UI repaints) */
  onChange?: () => void;
}

export interface DeclaredUnit { name: string; ticket: string; id?: string; spec: Spec; from: string }

export class CouncilSession implements TickSink {
  rig: Rig;
  loc: Located;
  /** why the session lost its council, if it did (the chip was deleted or reshaped in the workshop) */
  detached = "";
  backend: Backend;
  private backendFor: (role: string) => Backend;
  /** the backend id each role last asked through: cache keys include it, so an offline re-run must present the same ids */
  readonly usedBackend: Record<string, string> = {};
  cache: Map<string, CacheRec>;
  runner: DraftRunner;
  tape: Tape;
  /** one-shot queues per door: a pulse is consumed by exactly one tick */
  private queues = new Map<string, Value[]>();
  private inflight = 0;
  private lastSig = "";
  private lastRecorded = "";
  private contentHash = "";
  private lastMoving = false;
  private lastView: View = viewOf(new Store(), null);
  /** the drafts the head holds for the latent unit: name -> ticket / declared id */
  drafts = new Map<string, DeclaredUnit>();
  /** every ask that actually reached a backend (cache misses), for tests and the UI */
  modelCalls = 0;
  cacheHits = 0;
  effectsSeen: Value[] = [];
  onChange: () => void;
  private pumping = true;
  /** a run that was cut off (the room reloaded mid-turn): nothing is in flight but the council is still waiting */
  interrupted = false;

  constructor(opts: SessionOpts = {}) {
    this.backend = opts.backend ?? mockBackend;
    this.backendFor = opts.backendFor ?? (() => this.backend);
    this.cache = opts.cache ?? new Map();
    this.runner = opts.runner ?? inlineRunner;
    this.onChange = opts.onChange ?? (() => {});
    this.rig = opts.rig ?? new OwnRig({ ...DEFAULT_LIMITS, ...opts.limits }, opts.personas);
    const found = locateCouncil(this.rig.store, this.rig.root());
    if (!found.ok) throw new Error(found.why);
    this.loc = found.loc;
    this.contentHash = plainHash(subRoot(this.rig.root(), this.loc));
    this.tape = {
      "@": "council-tape/2", workspace: dumpWorkspace(this.store, subRoot(this.rig.root(), this.loc)),
      graphHash: this.contentHash, councilId: this.loc.councilId, limits: this.limits, memory0: this.snapshotMemory(), ticks: [],
    };
    this.lastView = viewOf(this.store, null, this.loc.councilPath);
    this.rig.attach(this);
  }

  get store(): Store { return this.rig.store; }
  /** the standalone rig's engine (tests and the standalone page); undefined in the base room */
  get engine(): Engine { return (this.rig as OwnRig).engine; }
  get built(): Built {
    return { root: this.rig.root(), councilId: this.loc.councilId, agentId: this.loc.agentId, ids: (this.rig as OwnRig).built?.ids ?? {} };
  }
  get limits(): Limits { return limitsOf(this.store, this.rig.root(), this.loc); }
  get watch(): boolean { return (this.rig as OwnRig).watch ?? true; }
  set watch(v: boolean) { if ("watch" in this.rig) (this.rig as OwnRig).watch = v; }
  get councilHash(): string { return this.loc.councilId; }
  get view(): View { return this.lastView; }

  // ---- doors
  private push(key: string, v: Value) { const q = this.queues.get(key); if (q) q.push(v); else this.queues.set(key, [v]); }
  private replyEp(role: string) { return `${this.loc.councilPath}/${role}/reply#out`; }
  submitTask(text: string) { this.push(this.loc.taskEp, text); this.onChange(); }
  submitVerdict(cmd: string) { this.push(this.loc.verdictEp, cmd); this.onChange(); }
  /** every endpoint this session claims as a door: the head must not give them its own levels */
  doorEndpoints(): string[] { return [this.loc.taskEp, this.loc.verdictEp, this.loc.toolEp, ...ROLES.map((r) => this.replyEp(r))]; }

  private queuesBusy(): boolean { for (const q of this.queues.values()) if (q.length) return true; return false; }

  /** What one tick takes from a door. A reply door delivers the text that has arrived since the
   *  last tick (a tick is a frame): consecutive pieces of one kind merge, up to MAX_CHUNK chars, so
   *  the log grows by a few entries per frame rather than one per token. Journal content either way. */
  private take(q: Value[]): Value {
    const first = q.shift()!;
    if (!isMap(first) || (first.k !== "think" && first.k !== "out")) return first;
    let text = String(first.text);
    while (q.length && text.length < MAX_CHUNK) {
      const nx = q[0];
      if (!isMap(nx) || nx.k !== first.k || nx.s !== first.s || nx.n !== first.n) break;
      text += String(nx.text); q.shift();
    }
    return { ...first, text };
  }
  /** consume what each door holds for the next tick (once) */
  takeJournal(): Record<string, Value> {
    const journal: Record<string, Value> = {};
    if (this.detached) return journal;
    for (const [k, q] of this.queues) if (q.length) journal[k] = this.take(q);
    return journal;
  }

  /** one tick on the rig. Returns whether anything is still moving. */
  step(): boolean {
    if (this.detached) return false;
    this.rig.tick(this.takeJournal());
    return this.lastMoving;
  }

  /** called by the rig after every engine tick it ran, with the journal that tick received */
  afterTick(out: TickOut, journal: Record<string, Value>, quiet = false): void {
    if (this.detached) return;
    const root = this.rig.root();
    // did the council's CONTENT change since the last tick? (an edit in the workshop: new ids)
    let edit: WorkspaceSpec | undefined;
    let ch = "";
    try { ch = plainHash(subRoot(root, this.loc)); } catch { ch = "gone"; }
    if (ch !== this.contentHash || !root.panes[this.loc.councilPath]) {
      const f = locateCouncil(this.store, root);
      if (!f.ok) { this.detached = f.why; this.onChange(); return; }
      this.loc = f.loc;
      ch = plainHash(subRoot(root, this.loc));
      edit = dumpWorkspace(this.store, subRoot(root, this.loc));
      this.contentHash = ch;
    }
    const effects = out.effects.filter(isCouncilEffect);
    const sigmaHash = scopedHash(out.sigma, this.loc);
    const sub = subRoot(root, this.loc);
    const observed = out.observed.filter((o) => o in sub.panes);
    if (Object.keys(journal).length || effects.length || edit || sigmaHash !== this.lastRecorded) {
      const t: TapeTick = {
        journal: Object.fromEntries(Object.entries(journal).map(([k, v]) => [k, toSpec(v)])),
        observed, effects: hash(effects as Value), sigmaHash,
      };
      if (edit) t.edit = edit;
      this.tape.ticks.push(t);
      this.lastRecorded = sigmaHash;
    }
    this.effectsSeen.push(...effects);
    this.lastView = viewOf(this.store, { sigma: out.sigma, sigmaHash, tick: out.tick }, this.loc.councilPath);
    if (this.pumping && !quiet) this.pump(effects);
    this.reconcile();
    // moving = something queued, something in flight, or the shared state changed this tick
    const fp = `${this.lastView.log.length}|${String(this.lastView.turn.state)}|${String(this.lastView.turn.speaker)}|${this.lastView.latent.nDrafts}`;
    const changed = fp !== this.lastSig;
    this.lastSig = fp;
    this.lastMoving = this.queuesBusy() || changed || effects.length > 0 || Object.keys(journal).length > 0 || !!edit;
    this.onChange();
  }

  /** the last tick changed something (the shared state, a queue, an effect): worth ticking again */
  get moving(): boolean { return this.lastMoving; }
  /** something is queued at a door: the next tick has something to deliver */
  get pending(): boolean { return this.queuesBusy(); }
  /** a model call or a unit run is in flight (nothing to deliver yet, so no tick is needed) */
  get waiting(): boolean { return this.inflight > 0; }
  get busy(): boolean { return this.queuesBusy() || this.inflight > 0; }
  /** is the council mid-task with nothing in flight and nothing queued? (a reload cut it off) */
  get stalled(): boolean {
    const st = String(this.lastView.turn.state ?? "idle");
    return (st === "stream" || st === "wait" || st === "ask") && this.inflight === 0 && !this.queuesBusy();
  }

  /** tick until nothing moves (mock sessions finish synchronously; real ones use settle) */
  runUntilIdle(max = 600): number {
    let n = 0, moving = true;
    while (n < max) { if (!moving && !this.pending) break; n++; moving = this.step(); }
    return n;
  }
  /** the async flavour for real backends and the worker runner: tick only when a door has
   *  something to deliver or the shared state is still settling; sleep while a call is in flight */
  async settle(max = 4000, gapMs = 5): Promise<number> {
    let n = 0, moving = true;
    while (n < max) {
      if (moving || this.pending) { n++; moving = this.step(); }
      else if (this.inflight > 0) await new Promise((r) => setTimeout(r, gapMs));
      else break;
    }
    return n;
  }

  // ---- effects: council/ask/1 and council/run/1 are the only two the council acts on. They are
  // namespaced so a room full of other effects (the base room has its own ask/1) cannot be mistaken
  // for them, and so they cannot mistake the room's. An effect carries no origin path (F-origin).
  private pump(effects: Value[]) {
    for (const e of effects) {
      if (!isMap(e)) continue;
      if (e["@"] === "council/ask/1") this.startAsk(e);
      else if (e["@"] === "council/run/1") this.startRun(e);
    }
  }

  private startAsk(e: Record<string, Value>) {
    const role = String(e.to), prompt = String(e.prompt), s = Number(e.s), n = Number(e.n);
    const backend = this.backendFor(role);
    this.usedBackend[role] = backend.id;
    const key = hash({ "@": "ask-key/1", backend: backend.id, to: role, prompt } as Value);
    const rkey = this.replyEp(role);
    let seq = 0;
    const out = { think: "", out: "" };
    const deliver = (p: Piece) => { out[p.k] += p.text; this.push(rkey, { k: p.k, text: p.text, seq: seq++, s, n }); };
    const finish = (err?: string) => { this.push(rkey, err ? { k: "done", full: out, s, n, err } : { k: "done", full: out, s, n }); };
    const hit = this.cache.get(key);
    if (hit) {
      this.cacheHits++;
      for (const c of hit.chunks) deliver(c);
      finish(hit.err);
      return;
    }
    this.modelCalls++;
    const rec: CacheRec = { chunks: [] };
    this.inflight++;
    let ended = false;
    backend.ask({ prompt, role, s, n }, {
      piece: (p) => { rec.chunks.push(p); deliver(p); },
      done: (err) => {
        if (ended) return; ended = true;
        this.inflight--;
        if (!err) this.cache.set(key, rec);
        finish(err);
        this.onChange();
      },
    });
  }

  private startRun(e: Record<string, Value>) {
    const name = String(e.name), s = Number(e.s), n = Number(e.n), by = String(e.from);
    const spec: Spec = {
      name, ins: (e.ins as Value[]).map((p) => [String((p as Value[])[0]), String((p as Value[])[1])]),
      outs: (e.outs as Value[]).map((p) => [String((p as Value[])[0]), String((p as Value[])[1])]), src: String(e.src),
    };
    const post = (r: RunResult) => {
      const entry: Record<string, Value> = r.ok
        ? { k: "result", name, ok: true, value: r.value as Value, s, n, from: "tool", by }
        : { k: "result", name, ok: false, error: String(r.error).slice(0, 300), s, n, from: "tool", by };
      this.push(this.loc.toolEp, entry);
      this.onChange();
    };
    let res: Promise<RunResult> | RunResult;
    try { res = this.runner(spec, e.input as Record<string, Value>, Number(e.ms) || this.limits.runMs); }
    catch (err) { res = { ok: false, error: (err as Error).message }; }
    if (res instanceof Promise) {
      this.inflight++;
      res.then(post, (err) => post({ ok: false, error: String(err) })).finally(() => { this.inflight--; });
    } else post(res);
  }

  /** the head's reaction to the latent unit: a draft ticket for every vetted proposal, a declared
   *  unit for every approval. Derived from the view alone, so replay derives the same.
   *  The ticket is kept as the lineage record: store.resolve(ticket) is the declared id. */
  private reconcile() {
    const g = this.lastView.latent as { list?: Array<Record<string, Value>> };
    for (const d of g.list ?? []) {
      const name = String(d.name);
      let rec = this.drafts.get(name);
      if (!rec && d.ok === true) {
        const spec: Spec = {
          name, ins: (d.ins as Value[]).map((p) => [String((p as Value[])[0]), String((p as Value[])[1])]),
          outs: (d.outs as Value[]).map((p) => [String((p as Value[])[0]), String((p as Value[])[1])]), src: String(d.src),
        };
        rec = { name, ticket: this.store.putDraft(draftUnit(spec)), spec, from: String(d.from) };
        this.drafts.set(name, rec);
      }
      if (rec && !rec.id && d.status === "approved") rec.id = this.store.declare(rec.ticket);
    }
  }

  /** the unit's current name: the declared id once approved, the ticket until then */
  unitIdOf(name: string): string | undefined {
    const r = this.drafts.get(name);
    return r ? this.store.resolve(r.ticket) : undefined;
  }

  /** adopt a recorded tape in a session that owns its engine: feed it in with the pump off, then
   *  go live. Used to load a saved session file. Returns the same report replayTape would. */
  static fromTape(tape: Tape, opts: SessionOpts = {}): { session: CouncilSession; report: ReplayReport } {
    const report = replayTape(tape);
    const store = new Store();
    const { root } = loadWorkspace(tape.workspace, store);
    const rig = new OwnRigFrom(store, root);
    seedMemory(store, rig, root, tape.memory0);
    const session = new CouncilSession({ ...opts, rig });
    if (!report.ok) return { session, report };
    session.pumping = false;
    for (const t of tape.ticks) {
      if (t.edit) rig.engine.root = loadWorkspace(t.edit, store).root;
      const journal: Record<string, Value> = {};
      for (const [k, v] of Object.entries(t.journal)) journal[k] = fromSpec(v);
      rig.tickObserved(journal, t.observed);
    }
    session.pumping = true;
    session.lastSig = "";
    session.onChange();
    return { session, report };
  }

  // ---- tape: export / replay
  exportTape(): Tape { return JSON.parse(JSON.stringify(this.tape)) as Tape; }
  /** the chip's ledgers as they stand now, by pane name (what a tape must start from) */
  private snapshotMemory(): Record<string, VSpec[]> {
    const out: Record<string, VSpec[]> = {};
    const g = this.store.unit(this.rig.root().panes[this.loc.councilPath].unit).graph!;
    for (const [occ, p] of Object.entries(g.panes)) {
      if (!p.mem) continue;
      const a = this.rig.memAddress(`${this.loc.councilPath}/${occ}`, p.mem);
      if (!a) continue;
      const ids = this.store.persist.readMem(a);
      if (ids.length) out[occ] = ids.map((id) => toSpec(this.store.blob(id)));
    }
    return out;
  }
  /** a tape with the council's CURRENT content and no ticks: the starting point for a fresh run of it */
  contentTape(): Tape {
    const sub = subRoot(this.rig.root(), this.loc);
    return { "@": "council-tape/2", workspace: dumpWorkspace(this.store, sub), graphHash: plainHash(sub), councilId: this.loc.councilId, limits: this.limits, memory0: {}, ticks: [] };
  }
  /** a replay of this session's own tape in a fresh store and engine */
  replay(): ReplayReport { return replayTape(this.exportTape()); }
  /** a human cache export: reply chunks by prompt hash. Contains prompts and replies, never keys. */
  exportCache(): Record<string, CacheRec> { return Object.fromEntries(this.cache); }
}

/** a rig over an already-loaded root (used to restore a saved tape) */
class OwnRigFrom implements Rig {
  engine: Engine;
  private sink: TickSink | null = null;
  constructor(public store: Store, root: Graph) { this.engine = new Engine(store, root, undefined, new JsHost()); }
  root() { return this.engine.root; }
  memAddress(path: string, mem: string | null | undefined) { return this.engine.memAddress(path, mem ?? null); }
  attach(s: TickSink) { this.sink = s; }
  tick(journal: Record<string, Value>) { this.tickObserved(journal, ["council"]); }
  tickObserved(journal: Record<string, Value>, observed: string[]) {
    const r = this.engine.tick({ observed, journal });
    this.sink!.afterTick({ sigma: r.sigma, tick: r.tick, effects: r.effects, observed }, journal);
  }
}

/** put a tape's starting logs back at their addresses in a fresh store */
function seedMemory(store: Store, rig: { memAddress(p: string, m: string | null | undefined): string | null }, root: Graph, mem0: Record<string, VSpec[]> | undefined) {
  if (!mem0) return;
  const f = locateCouncil(store, root);
  if (!f.ok) return;
  const g = store.unit(root.panes[f.loc.councilPath].unit).graph!;
  for (const [occ, vs] of Object.entries(mem0)) {
    const p = g.panes[occ]; if (!p?.mem) continue;
    const a = rig.memAddress(`${f.loc.councilPath}/${occ}`, p.mem); if (!a) continue;
    for (const v of vs) store.persist.appendMem(a, store.putBlob(fromSpec(v)));
  }
}

// ------------------------------------------------------------------------------------ replay
export interface ReplayReport {
  ok: boolean; ticks: number; firstDiff: number; reason: string; finalAnswer: string; sigmaHashes: string[];
}

/** Rebuild the council from the tape's own content, in a FRESH store and engine, and feed it exactly
 *  what the tape recorded. The pump is off: replay never calls a model and never runs a unit. Every
 *  tick's sigma hash (scoped to the council) AND effect list must match what was recorded. Edits made
 *  in the workshop during the session are re-applied at the tick they happened. */
export function replayTape(tape: Tape): ReplayReport {
  const bad = (reason: string, i = -1, hashes: string[] = []): ReplayReport =>
    ({ ok: false, ticks: i + 1, firstDiff: i, reason, finalAnswer: "", sigmaHashes: hashes });
  if (tape["@"] !== "council-tape/2") return bad("not a council-tape/2 file");
  const store = new Store();
  let root: Graph;
  try { root = loadWorkspace(tape.workspace, store).root; } catch (e) { return bad("the tape's content does not load: " + (e as Error).message); }
  let found = locateCouncil(store, root);
  if (!found.ok) return bad(found.why);
  if (plainHash(subRoot(root, found.loc)) !== tape.graphHash) return bad("the content the tape was recorded on does not reproduce the same hash");
  const engine = new Engine(store, root, undefined, new JsHost());
  seedMemory(store, { memAddress: (p, m) => engine.memAddress(p, m ?? null) }, root, tape.memory0);
  const hashes: string[] = [];
  let last: Sig | null = null;
  let loc = found.loc;
  for (let i = 0; i < tape.ticks.length; i++) {
    const t = tape.ticks[i];
    if (t.edit) {
      try { engine.root = loadWorkspace(t.edit, store).root; engine.validate(); } catch (e) { return bad("an edit on the tape does not load: " + (e as Error).message, i, hashes); }
      found = locateCouncil(store, engine.root);
      if (!found.ok) return bad(found.why, i, hashes);
      loc = found.loc;
    }
    const journal: Record<string, Value> = {};
    for (const [k, v] of Object.entries(t.journal)) journal[k] = fromSpec(v);
    const r = engine.tick({ observed: t.observed, journal });
    const sh = scopedHash(r.sigma, loc);
    hashes.push(sh);
    last = { sigma: r.sigma, sigmaHash: sh, tick: r.tick };
    if (sh !== t.sigmaHash) return bad(`sigma differs at tick ${i}`, i, hashes);
    if (hash(r.effects.filter(isCouncilEffect) as Value) !== t.effects) return bad(`effects differ at tick ${i}`, i, hashes);
  }
  return { ok: true, ticks: tape.ticks.length, firstDiff: -1, reason: "bit-identical", finalAnswer: viewOf(store, last, loc.councilPath).answer, sigmaHashes: hashes };
}

export { derivedSeam, seamFace };
export type { DerivedSeam };
export { unitId, outPorts };
