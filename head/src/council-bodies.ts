// Council bodies — every behaviour of the council is an ordinary authored leaf (host/1, JS).
//
// NOTHING here is core. These are the same kind of thing as `add` in library.ts: a class, a
// boundary, declared powers, and source text whose hash is the unit's identity. The council is
// built only from these plus the kernel's `container`.
//
// Source texts avoid template literals on purpose: they are embedded as strings, and a `${`
// would be interpolated by this file instead of living in the unit.

import { Cls, Port, Unit, leaf, port } from "../../core/src/index.js";

/** Words an agent-authored unit may not contain. The same list is embedded in the `speak` unit
 *  (so vetting is replayable, content) and re-checked by the host that runs a draft. */
export const BANNED: string[] = [
  "eval", "Function", "constructor", "prototype", "__proto__", "globalThis", "window", "self",
  "document", "fetch", "XMLHttpRequest", "WebSocket", "Worker", "importScripts", "import",
  "require", "process", "localStorage", "sessionStorage", "indexedDB", "setTimeout",
  "setInterval", "setImmediate", "queueMicrotask", "Date", "performance", "random", "crypto",
  "navigator", "location", "postMessage", "Reflect", "Proxy", "Atomics", "SharedArrayBuffer",
  "WebAssembly", "while", "do", "async", "await", "yield", "this", "arguments", "with",
  "Symbol", "getPrototypeOf", "defineProperty", "setPrototypeOf",
];

export const ROLES = ["planner", "worker", "critic"] as const;
export type Role = (typeof ROLES)[number];

export const PERSONAS: Record<Role, string> = {
  planner:
    "You are the PLANNER. Break the task into a short plan, put the plan and key facts on the " +
    "blackboard with NOTE lines, and propose small pure units (UNIT ... END) when a computation " +
    "would be more reliable as code than as prose. When the critic asked for a revision, change " +
    "the plan accordingly. Do not write the final answer.",
  worker:
    "You are the WORKER. Carry out the plan. Run units with USE (one per turn; the result comes " +
    "back on the log and you speak again). When you have what you need, give the answer with " +
    "FINAL: and put the key result on the blackboard with NOTE result: ... ",
  critic:
    "You are the CRITIC. Check the worker's answer against the task and the evidence on the " +
    "log. Finish with exactly one VERDICT: ACCEPT, or VERDICT: REVISE <what must change>. Ask " +
    "for an independent cross-check when the answer rests on a single computation.",
};

const P = (ps: Array<[string, "in" | "out", string]>): Port[] => ps.map(([n, d, s]) => port(n, d, s));

export interface Body {
  id: string;
  cls: Exclude<Cls, "container">;
  ports: Array<[string, "in" | "out", string]>;
  powers: string[];
  src: string;
}
export const unitOf = (b: Body): Unit =>
  leaf(b.cls, { "@": "host/1", lang: "js", src: b.src }, P(b.ports), b.powers);

const DOOR = `return (i, ctx) => { const v = ctx.journal(); return v === undefined ? {} : { out: v }; }`;

// ---------------------------------------------------------------------------- doors
export const TYPED: Body = { id: "typed", cls: "source", ports: [["out", "out", "any"]], powers: ["emit:typed"], src: DOOR };
export const REPLY: Body = { id: "reply", cls: "source", ports: [["out", "out", "any"]], powers: ["emit:reply"], src: DOOR };
export const TOOL: Body = { id: "tool", cls: "source", ports: [["out", "out", "any"]], powers: ["emit:tool"], src: DOOR };

export const CONST: Body = {
  id: "const", cls: "pure", ports: [["out", "out", "any"]], powers: [],
  src: `return (i, ctx) => ({ out: ctx.config === null || ctx.config === undefined ? null : ctx.config })`,
};

// ---------------------------------------------------------------------------- the shared memory
// One generic append-only log. The council's LOG, BLACKBOARD and LATENT are three occurrences of
// this ONE unit; what each means is decided by what is wired into it and which folds read it.
export const LEDGER: Body = {
  id: "ledger", cls: "delay",
  ports: [["a", "in", "any"], ["b", "in", "any"], ["c", "in", "any"], ["d", "in", "any"],
          ["e", "in", "any"], ["f", "in", "any"], ["out", "out", "list"]],
  powers: ["mem:r", "mem:w"],
  src: `return {
  read: (ctx) => ({ out: ctx.memFold((acc, e) => { acc.push(e); return acc; }, []) }),
  write: (i, ctx) => {
    for (const k of ["a", "b", "c", "d", "e", "f"]) {
      const v = i[k];
      if (v === undefined) continue;
      if (Array.isArray(v)) { for (const e of v) ctx.memAppend(e); } else ctx.memAppend(v);
    }
  }
}`,
};

// ---------------------------------------------------------------------------- user doors -> entries
export const TASKPOST: Body = {
  id: "taskpost", cls: "pure", ports: [["text", "in", "str"], ["log", "in", "list"], ["entry", "out", "any"]], powers: [],
  src: `return (i) => {
  if (typeof i.text !== "string" || !i.text.trim()) return {};
  const log = Array.isArray(i.log) ? i.log : [];
  let s = 1;
  for (const e of log) if (e && e.k === "task") s++;
  return { entry: { k: "task", by: "user", s, text: i.text.trim().slice(0, 2000) } };
}`,
};

export const VERDICTPOST: Body = {
  id: "verdictpost", cls: "pure", ports: [["cmd", "in", "str"], ["entry", "out", "any"]], powers: [],
  src: `return (i) => {
  if (typeof i.cmd !== "string") return {};
  const m = /^\\s*(approve|reject)\\s+([a-z][a-z0-9_]*)\\s*$/i.exec(i.cmd);
  if (!m) return {};
  return { entry: { k: "verdict", name: m[2], v: m[1].toLowerCase(), by: "user", s: 0, n: 0 } };
}`,
};

// ---------------------------------------------------------------------------- the folds (pure views)
export const BOARDVIEW: Body = {
  id: "boardview", cls: "pure",
  ports: [["board", "in", "list"], ["turn", "in", "map"], ["view", "out", "map"]], powers: [],
  src: `return (i) => {
  const board = Array.isArray(i.board) ? i.board : [];
  const s = i.turn && typeof i.turn.s === "number" ? i.turn.s : 0;
  const view = {};
  for (const e of board) {
    if (!e || e.k !== "note" || e.s !== s) continue;
    view[e.key] = { text: e.text, from: e.from, n: e.n };
  }
  return { view };
}`,
};

export const GATE: Body = {
  id: "gate", cls: "pure",
  ports: [["latent", "in", "list"], ["log", "in", "list"], ["gate", "out", "map"]], powers: [],
  src: `return (i, ctx) => {
  const L = Object.assign({ maxRounds: 3, maxAsks: 12, maxDrafts: 4, maxBytes: 6000, maxRuns: 6, runMs: 400, criticMay: false }, ctx.config || {});
  const latent = Array.isArray(i.latent) ? i.latent : [];
  const log = Array.isArray(i.log) ? i.log : [];
  let s = 0;
  for (const e of log) if (e && e.k === "task") s = e.s;
  const list = [];
  const refusals = [];
  const find = (n) => list.find((d) => d.name === n);
  let runs = 0;
  for (const e of latent) {
    if (!e) continue;
    if (e.k === "propose") {
      list.push({ name: e.name, from: e.from, s: e.s, n: e.n, ins: e.ins, outs: e.outs, src: e.src, bytes: e.bytes,
        ok: e.ok, issues: e.issues, status: e.ok ? "draft" : "blocked", runs: 0, by: "" });
    } else if (e.k === "run") {
      const d = find(e.name);
      if (d) d.runs++;
      if (e.s === s) runs++;
    } else if (e.k === "verdict") {
      const d = find(e.name);
      if (!d) { refusals.push({ what: "verdict", name: e.name, reason: "no such draft", by: e.by, s: e.s }); continue; }
      const may = e.by === "user" || (L.criticMay === true && e.by === "critic" && d.from !== "critic" && d.ok);
      if (!may) { refusals.push({ what: "verdict", name: e.name, reason: e.by + " may not " + e.v + " " + e.name, by: e.by, s: e.s }); continue; }
      if (d.status === "approved") { refusals.push({ what: "verdict", name: e.name, reason: "already declared", by: e.by, s: e.s }); continue; }
      if (e.v === "approve") {
        if (d.ok) { d.status = "approved"; d.by = e.by; }
        else refusals.push({ what: "verdict", name: e.name, reason: "a blocked draft cannot be approved", by: e.by, s: e.s });
      } else { d.status = "rejected"; d.by = e.by; }
    } else if (e.k === "refuse") {
      refusals.push({ what: e.what, name: e.name, reason: e.reason, by: e.from, s: e.s });
    }
  }
  let nDrafts = 0, bytes = 0;
  for (const d of list) if (d.s === s) { nDrafts++; bytes += d.bytes; }
  return { gate: { limits: L, list, nDrafts, bytes, runs, refusals: refusals.slice(-30), s } };
}`,
};

// ---------------------------------------------------------------------------- the conductor
export const CONDUCTOR: Body = {
  id: "conductor", cls: "pure",
  ports: [["log", "in", "list"], ["gate", "in", "map"], ["turn", "out", "map"], ["answer", "out", "str"]], powers: [],
  src: `return (i, ctx) => {
  const log = Array.isArray(i.log) ? i.log : [];
  const lim = (i.gate && i.gate.limits) || {};
  const order = (ctx.config && Array.isArray(ctx.config.order) && ctx.config.order) || ["planner", "worker", "critic"];
  let ti = -1;
  for (let k = log.length - 1; k >= 0; k--) if (log[k] && log[k].k === "task") { ti = k; break; }
  if (ti < 0) return { turn: { state: "idle", speaker: "", n: 0, s: 0, asks: 0, rounds: 0, why: "no task yet" }, answer: "" };
  const s = log[ti].s;
  let asks = 0, rounds = 0, open = "", last = null, awaiting = false, resume = false, verdict = "", answer = "", err = "";
  for (let k = ti + 1; k < log.length; k++) {
    const e = log[k];
    if (!e) continue;
    if (e.k === "claim") { asks++; open = e.from; resume = false; }
    else if (e.k === "done") {
      open = ""; last = e; awaiting = e.use === true && !e.err; resume = false;
      if (e.final) answer = e.final;
      if (e.err) err = e.err;
      if (e.from === "critic") { rounds++; verdict = e.verdict || "revise"; }
    } else if (e.k === "result" && awaiting) { awaiting = false; resume = true; }
  }
  const T = (state, speaker, why) => ({ turn: { state, speaker, n: asks + 1, s, asks, rounds, why }, answer });
  if (err) return T("finished", "", "model error: " + err);
  if (open) return T("stream", open, "streaming");
  if (awaiting) return T("wait", last.from, "waiting for the tool result");
  if (last && last.from === "critic") {
    if (verdict === "accept") return T("finished", "", "accepted by the critic");
    if (rounds >= (lim.maxRounds || 3)) return T("finished", "", "round limit reached (" + rounds + ")");
  }
  if (asks >= (lim.maxAsks || 12)) return T("finished", "", "ask budget used up (" + asks + ")");
  if (resume) return T("ask", last.from, "continuing after the tool result");
  if (!last) return T("ask", order[0], "first turn");
  const idx = order.indexOf(last.from);
  return T("ask", order[(idx + 1) % order.length], "next in order");
}`,
};

// ---------------------------------------------------------------------------- one agent
export const COMPOSE: Body = {
  id: "compose", cls: "pure",
  ports: [["turn", "in", "map"], ["log", "in", "list"], ["board", "in", "map"], ["gate", "in", "map"], ["role", "in", "map"],
          ["prompt", "out", "str"], ["claim", "out", "map"], ["meta", "out", "map"]],
  powers: [],
  src: `const PROTOCOL = [
  "## Protocol",
  "Write your reasoning first inside <think>...</think>. Then write directives, one per line:",
  "  NOTE key: text                      put a fact on the shared blackboard",
  "  UNIT name | n:num,m:num -> out:num  author a small PURE unit; the body follows, then a line END",
  "  USE name {\\"n\\": 3}                 run a unit (one USE per turn); the result returns on the log",
  "  FINAL: text                         the answer to the task (planner: never; worker: yes)",
  "  VERDICT: ACCEPT | REVISE reason     critic only",
  "Unit rules: the body is the inside of function(i){...}: read inputs as i.port, return an object keyed by",
  "output ports. Pure computation only: no globals, no clock, no randomness, no while/do, at most 40 lines",
  "and 1200 characters. You cannot ask for powers; units are drafts until the user approves them.",
].join("\\n");
const clip = (t, n) => { t = String(t || ""); return t.length > n ? t.slice(0, n) + " ..." : t; };
return (i) => {
  const role = (i.role && i.role.role) || "";
  const turn = i.turn || {};
  if (!role || turn.state !== "ask" || turn.speaker !== role) return {};
  const persona = (i.role && i.role.persona) || "";
  const log = Array.isArray(i.log) ? i.log : [];
  const gate = i.gate || {};
  const lim = gate.limits || {};
  let ti = -1;
  for (let k = log.length - 1; k >= 0; k--) if (log[k] && log[k].k === "task") { ti = k; break; }
  if (ti < 0) return {};
  const task = log[ti];
  const seg = log.slice(ti + 1);
  let mine = 0, lastVerdict = "none", critique = "";
  const results = [];
  const tr = [];
  for (const e of seg) {
    if (!e) continue;
    if (e.k === "done") {
      if (e.from === role) mine++;
      if (e.from === "critic") { lastVerdict = e.verdict || "revise"; critique = e.critique || ""; }
      tr.push("[" + e.from + " #" + e.n + "] " + (e.think ? "thinking: " + clip(e.think, 280) + " | " : "") + "said: " + clip(e.out, 520));
    } else if (e.k === "result") {
      results.push(e);
      tr.push("[tool result " + e.name + "] " + (e.ok ? "ok " + JSON.stringify(e.value) : "error " + clip(e.error, 160)));
    } else if (e.k === "refuse") {
      tr.push("[refused] " + e.what + " " + e.name + ": " + clip(e.reason, 200));
    }
  }
  const lines = [
    "@council eidola-council/1",
    "@role " + role,
    "@session " + turn.s,
    "@turn " + turn.n,
    "@mine " + mine,
    "@last_verdict " + lastVerdict,
    "@critique " + critique,
    "@task " + task.text.replace(/\\s+/g, " "),
  ];
  for (const d of (gate.list || [])) lines.push("@draft " + d.name + " " + d.status + " " + d.runs);
  for (const r of results) lines.push("@result " + r.name + " " + (r.ok ? "ok " + JSON.stringify(r.value) : "error"));
  lines.push(persona || "");
  lines.push(PROTOCOL);
  lines.push("## Task", task.text);
  lines.push("## Blackboard");
  const keys = Object.keys(i.board || {});
  if (keys.length === 0) lines.push("(empty)");
  for (const k of keys) lines.push("- " + k + ": " + i.board[k].text + " (by " + i.board[k].from + ")");
  lines.push("## Toolbox (units authored in this council)");
  const dl = gate.list || [];
  if (dl.length === 0) lines.push("(none yet)");
  for (const d of dl) lines.push("- " + d.name + " [" + d.status + "] " + d.ins.map((p) => p[0] + ":" + p[1]).join(",") + " -> " + d.outs.map((p) => p[0] + ":" + p[1]).join(",") + (d.ok ? "" : "  issues: " + d.issues.join("; ")));
  lines.push("## Budget");
  lines.push("asks " + turn.asks + "/" + (lim.maxAsks || 12) + " . drafts " + (gate.nDrafts || 0) + "/" + (lim.maxDrafts || 4) + " . runs " + (gate.runs || 0) + "/" + (lim.maxRuns || 6) + " . rounds " + turn.rounds + "/" + (lim.maxRounds || 3));
  lines.push("## Transcript (completed messages this session)");
  if (tr.length === 0) lines.push("(nothing yet)");
  for (const t of tr.slice(-14)) lines.push(t);
  lines.push("## Your turn, " + role + ". Think first, then directives.");
  return { prompt: lines.join("\\n"), claim: { k: "claim", from: role, s: turn.s, n: turn.n }, meta: { s: turn.s, n: turn.n } };
}`,
};

export const ASK: Body = {
  id: "ask", cls: "effect",
  ports: [["prompt", "in", "str"], ["role", "in", "map"], ["meta", "in", "map"]], powers: ["world"],
  src: `return (i, ctx) => {
  if (typeof i.prompt !== "string" || i.prompt === "") return;
  ctx.world({ "@": "council/ask/1", prompt: i.prompt, to: (i.role && i.role.role) || "", s: i.meta ? i.meta.s : 0, n: i.meta ? i.meta.n : 0 });
}`,
};

export const RUN: Body = {
  id: "run", cls: "effect", ports: [["use", "in", "map"]], powers: ["world"],
  src: `return (i, ctx) => {
  if (!i.use || typeof i.use !== "object") return;
  ctx.world(Object.assign({ "@": "council/run/1" }, i.use));
}`,
};

export const SPEAK: Body = {
  id: "speak", cls: "pure",
  ports: [["chunk", "in", "map"], ["claim", "in", "map"], ["gate", "in", "map"], ["role", "in", "map"],
          ["entry", "out", "map"], ["note", "out", "list"], ["spec", "out", "list"], ["use", "out", "map"]],
  powers: [],
  src: `const BANNED = __BANNED__;
const SHAPES = ["num", "str", "bool", "list", "any", "map"];
const NAME = /^[a-z][a-z0-9_]{0,23}$/;
const PORTN = /^[a-z][A-Za-z0-9]{0,15}$/;
function scan(text) {
  const hits = [];
  for (const w of BANNED) if (new RegExp("(^|[^A-Za-z0-9_$])" + w + "($|[^A-Za-z0-9_$])").test(text)) hits.push(w);
  if (/for\\s*\\([^;)]*;\\s*;/.test(text)) hits.push("for(;;)");
  return hits;
}
function ports(s) {
  s = s.trim();
  if (!s) return [];
  const out = [];
  for (const part of s.split(",")) {
    const m = part.trim().split(":");
    if (m.length !== 2 || !PORTN.test(m[0].trim()) || SHAPES.indexOf(m[1].trim()) < 0) return "bad port " + JSON.stringify(part.trim());
    out.push([m[0].trim(), m[1].trim()]);
  }
  return out;
}
function balanced(t) {
  let d = 0;
  for (const c of t) { if (c === "{") d++; else if (c === "}") { d--; if (d < 0) return false; } }
  return d === 0;
}
return (i) => {
  const role = (i.role && i.role.role) || "?";
  const c = i.chunk;
  if (c === undefined) return i.claim === undefined ? {} : { entry: i.claim };
  if (c.k === "think" || c.k === "out") return { entry: { k: c.k, from: role, text: c.text, seq: c.seq, s: c.s, n: c.n } };
  if (c.k !== "done") return {};
  const full = c.full || {};
  const out = String(full.out || "");
  const think = String(full.think || "");
  const gate = i.gate || {};
  const lim = gate.limits || {};
  const drafts = gate.list || [];
  const tag = { s: c.s, n: c.n, from: role };
  const notes = [];
  const specs = [];
  let use = null, final = "", verdict = "", critique = "";
  let nDrafts = gate.nDrafts || 0, bytes = gate.bytes || 0, runs = gate.runs || 0;
  const refuse = (what, name, reason) => specs.push(Object.assign({ k: "refuse", what: what, name: name, reason: String(reason).slice(0, 220) }, tag));
  const proposed = {};
  const lines = out.split("\\n");
  let k = 0;
  while (k < lines.length) {
    const line = lines[k].trim();
    k++;
    let m;
    if ((m = /^NOTE\\s+([A-Za-z][A-Za-z0-9_-]{0,23})\\s*:\\s*(.*)$/.exec(line))) {
      notes.push(Object.assign({ k: "note", key: m[1], text: m[2].slice(0, 400) }, tag));
    } else if ((m = /^FINAL\\s*:\\s*(.*)$/.exec(line))) {
      let t = m[1];
      while (k < lines.length && !/^(NOTE|UNIT|USE|APPROVE|REJECT|FINAL|VERDICT)\\b/.test(lines[k].trim())) { t += "\\n" + lines[k]; k++; }
      final = t.trim().slice(0, 1500);
    } else if ((m = /^VERDICT\\s*:\\s*(ACCEPT|REVISE)\\b\\s*(.*)$/i.exec(line))) {
      if (role === "critic") { verdict = m[1].toLowerCase(); critique = m[2].slice(0, 300); }
      else refuse("verdict", "", "only the critic may give a verdict");
    } else if ((m = /^(APPROVE|REJECT)\\s+([a-z][a-z0-9_]*)\\s*$/.exec(line))) {
      specs.push(Object.assign({ k: "verdict", name: m[2], v: m[1].toLowerCase(), by: role }, tag));
    } else if ((m = /^USE\\s+([a-z][a-z0-9_]*)\\s*(.*)$/.exec(line))) {
      const name = m[1];
      const rest = m[2].trim();
      if (use) { refuse("use", name, "one run per turn"); continue; }
      let input = {};
      if (rest) { try { input = JSON.parse(rest); } catch (e) { refuse("use", name, "input is not JSON"); continue; } }
      if (input === null || typeof input !== "object" || Array.isArray(input)) { refuse("use", name, "input must be a JSON object"); continue; }
      const d = drafts.find((x) => x.name === name);
      const p = specs.find((e) => e.k === "propose" && e.name === name);
      const u = d || p;
      if (!u) { refuse("use", name, "no such unit"); continue; }
      const status = d ? d.status : (p.ok ? "draft" : "blocked");
      if (status === "blocked" || status === "rejected") { refuse("use", name, "unit is " + status); continue; }
      if (runs >= (lim.maxRuns || 6)) { refuse("use", name, "run budget used up"); continue; }
      runs++;
      use = { name: name, input: input, ins: u.ins, outs: u.outs, src: u.src, s: c.s, n: c.n, from: role, ms: lim.runMs || 400, status: status };
      specs.push(Object.assign({ k: "run", name: name }, tag));
    } else if ((m = /^UNIT\\s+(.*)$/.exec(line))) {
      const hdr = m[1];
      const bar = hdr.indexOf("|");
      const body = [];
      let closed = false;
      while (k < lines.length) {
        if (lines[k].trim() === "END") { closed = true; k++; break; }
        body.push(lines[k]);
        k++;
      }
      const left = (bar < 0 ? hdr : hdr.slice(0, bar)).trim().split(/\\s+/);
      const right = bar < 0 ? "" : hdr.slice(bar + 1);
      const name = left[0] || "";
      if (!NAME.test(name)) { refuse("unit", name, "bad unit name"); continue; }
      if (left.length > 2 || (left.length === 2 && left[1] !== "pure")) {
        refuse("unit", name, "agents may only author pure units: " + JSON.stringify(left.slice(1).join(" ")) + " is refused. Classes and powers are granted by the host, never requested in text");
        continue;
      }
      const arrow = right.split("->");
      if (arrow.length !== 2) { refuse("unit", name, "ports must read: ins -> outs"); continue; }
      const ins = ports(arrow[0]);
      const outs = ports(arrow[1]);
      if (typeof ins === "string") { refuse("unit", name, ins); continue; }
      if (typeof outs === "string") { refuse("unit", name, outs); continue; }
      if (outs.length === 0) { refuse("unit", name, "a unit needs at least one output"); continue; }
      const src = body.join("\\n").trim();
      if (drafts.find((x) => x.name === name) || proposed[name]) { refuse("unit", name, "name taken"); continue; }
      if (nDrafts >= (lim.maxDrafts || 4)) { refuse("unit", name, "draft budget used up (" + (lim.maxDrafts || 4) + ")"); continue; }
      if (bytes + src.length > (lim.maxBytes || 6000)) { refuse("unit", name, "byte budget used up"); continue; }
      const issues = [];
      if (!closed) issues.push("missing END");
      if (src.length === 0) issues.push("empty body");
      if (src.length > 1200) issues.push("body over 1200 characters");
      if (body.length > 40) issues.push("body over 40 lines");
      if (!balanced(src)) issues.push("unbalanced braces");
      if (!/\\breturn\\b/.test(src)) issues.push("no return");
      for (const h of scan(src)) issues.push("banned: " + h);
      nDrafts++;
      bytes += src.length;
      proposed[name] = true;
      specs.push(Object.assign({ k: "propose", name: name, ins: ins, outs: outs, src: src, bytes: src.length, ok: issues.length === 0, issues: issues }, tag));
    }
  }
  const entry = { k: "done", from: role, s: c.s, n: c.n, think: think.slice(0, 3000), out: out.slice(0, 3000), use: use !== null };
  if (final) entry.final = final;
  if (verdict) entry.verdict = verdict;
  if (critique) entry.critique = critique;
  if (c.err) entry.err = String(c.err).slice(0, 200);
  const res = { entry: entry };
  if (notes.length) res.note = notes;
  if (specs.length) res.spec = specs;
  if (use) res.use = use;
  return res;
}`,
};

export const ALL_BODIES: Body[] = [TYPED, REPLY, TOOL, CONST, LEDGER, TASKPOST, VERDICTPOST, BOARDVIEW, GATE, CONDUCTOR, COMPOSE, ASK, RUN, SPEAK];

/** the source of `speak` with the banned list embedded — the list is part of the unit's hash */
export function withBanned(b: Body): Body {
  return b.src.includes("__BANNED__") ? { ...b, src: b.src.replace("__BANNED__", JSON.stringify(BANNED)) } : b;
}
