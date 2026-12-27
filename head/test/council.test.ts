// Council tests. Run:  npm run test:council   (node:test via the core's tsx; no extra installs)
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { AddressInfo } from "node:net";
import { Engine, JsHost, Value, hash } from "../../core/src/index.js";
import {
  CouncilSession, CacheRec, DEFAULT_LIMITS, WORKER_SRC, buildCouncil, derivedSeam, draftUnit, inlineRunner, replayTape,
  vetSource,
} from "../src/council-core.js";
import { Backend, TagSplitter, mockBackend, mockRespond, piecesOf, remoteBackend } from "../src/council-models.js";
import { Store } from "../../core/src/index.js";

const SUMSQ = "What is the sum of the squares of 1 to 10?";

/** a backend that answers from a table keyed by role+call index; for adversarial agent output */
function scripted(texts: Record<string, string[]>): Backend {
  const idx: Record<string, number> = {};
  return {
    id: "scripted/1",
    ask(req, sink) {
      const list = texts[req.role] ?? [];
      const t = list[Math.min(idx[req.role] ?? 0, list.length - 1)] ?? "<think>none</think>\nNOTE x: y\n";
      idx[req.role] = (idx[req.role] ?? 0) + 1;
      for (const p of piecesOf(t)) sink.piece(p);
      sink.done();
    },
  };
}

test("the mock council reaches an accepted final answer with units it authored itself", () => {
  const s = new CouncilSession();
  s.submitTask(SUMSQ);
  s.runUntilIdle();
  const v = s.view;
  assert.equal(v.turn.state, "finished");
  assert.equal(v.turn.why, "accepted by the critic");
  assert.match(v.answer, /385/);
  const list = (v.latent as any).list as any[];
  assert.deepEqual(list.map((d) => d.name), ["sumsq", "sumsq_closed"]);
  assert.ok(list.every((d) => d.status === "draft" && d.runs === 1));
  assert.equal(v.turn.rounds, 2);       // one revision round happened
  assert.equal(s.modelCalls, 8);
});

test("streaming is global: every agent's thinking and output chunks land on the one log, in order", () => {
  const s = new CouncilSession();
  s.submitTask(SUMSQ);
  s.runUntilIdle();
  const log = s.view.log as any[];
  const speakers = new Set(log.filter((e) => e.k === "think" || e.k === "out").map((e) => e.from));
  assert.deepEqual([...speakers].sort(), ["critic", "planner", "worker"]);
  // within one message the order is claim, chunks..., done, and sequence numbers rise
  const first = log.findIndex((e) => e.k === "claim");
  const done = log.findIndex((e) => e.k === "done");
  assert.ok(first >= 0 && done > first);
  const seqs = log.slice(first + 1, done).map((e) => e.seq);
  assert.deepEqual(seqs, [...seqs].sort((a, b) => a - b));
  assert.ok(seqs.length > 3, "a message arrives as several chunks, one per tick");
  assert.ok(log.some((e) => e.k === "think"), "thinking is streamed too, not only output");
});

test("replay: a fresh store and engine reproduce every tick's sigma hash and effects, with the pump off", () => {
  const s = new CouncilSession();
  s.submitTask(SUMSQ);
  s.runUntilIdle();
  const tape = s.exportTape();
  assert.ok(tape.ticks.length > 20);
  const r = replayTape(tape);
  assert.equal(r.ok, true, r.reason);
  assert.equal(r.ticks, tape.ticks.length);
  assert.match(r.finalAnswer, /385/);
  // negative control: change one recorded chunk and the replay must notice
  const bad = JSON.parse(JSON.stringify(tape));
  const k = bad.ticks.findIndex((t: any) => Object.keys(t.journal).some((j) => j.endsWith("reply#out")));
  const key = Object.keys(bad.ticks[k].journal)[0];
  bad.ticks[k].journal[key].m.text = { s: "tampered" };
  assert.equal(replayTape(bad).ok, false);
});

test("replay does not call a model and does not run a unit", () => {
  let calls = 0;
  const s = new CouncilSession({ backend: { id: "mock/1", ask: (r, k) => { calls++; mockBackend.ask(r, k); } } });
  s.submitTask(SUMSQ);
  s.runUntilIdle();
  const before = calls;
  const r = replayTape(s.exportTape());
  assert.equal(r.ok, true);
  assert.equal(calls, before);
});

test("the prompt-hash cache replays a whole session offline: same sigma sequence, zero model calls", () => {
  const a = new CouncilSession();
  a.submitTask(SUMSQ);
  a.runUntilIdle();
  assert.ok(a.cache.size === 8);
  const offline: Backend = { id: "mock/1", ask() { throw new Error("the model must not be called"); } };
  const b = new CouncilSession({ backend: offline, cache: new Map(a.cache) });
  b.submitTask(SUMSQ);
  b.runUntilIdle();
  assert.equal(b.modelCalls, 0);
  assert.equal(b.cacheHits, 8);
  assert.deepEqual(b.tape.ticks.map((t) => t.sigmaHash), a.tape.ticks.map((t) => t.sigmaHash));
  assert.equal(b.view.answer, a.view.answer);
});

test("a one-shot door delivers once: a task is on the log exactly once, however long the session ticks", () => {
  const s = new CouncilSession();
  s.submitTask("hello");
  s.runUntilIdle();
  for (let i = 0; i < 30; i++) s.step();
  assert.equal((s.view.log as any[]).filter((e) => e.k === "task").length, 1);
});

test("a session does not tick when idle: the tape holds only ticks that did something", () => {
  const s = new CouncilSession();
  s.submitTask("hello");
  const n = s.runUntilIdle();
  assert.ok(s.tape.ticks.length <= n);
  assert.ok(n < 80);
  // every tick on the tape did something: it delivered, asked, edited, or moved sigma
  let prev = "";
  for (const t of s.tape.ticks) {
    assert.ok(Object.keys(t.journal).length || t.effects !== hash([] as any) || t.edit || t.sigmaHash !== prev);
    prev = t.sigmaHash;
  }
});

test("idle ticks are no-ops: a host that ticks on its own clock adds nothing to the tape and moves nothing", () => {
  const s = new CouncilSession();
  s.submitTask(SUMSQ);
  s.runUntilIdle();
  const before = { ticks: s.tape.ticks.length, log: s.view.log.length, ans: s.view.answer };
  for (let i = 0; i < 25; i++) s.rig.tick({});          // the room's own clock, ticking with nothing delivered
  assert.equal(s.tape.ticks.length, before.ticks);
  assert.equal(s.view.log.length, before.log);
  assert.equal(s.view.answer, before.ans);
  assert.equal(replayTape(s.exportTape()).ok, true);
});

// ---------------------------------------------------------------------------------------- limits
test("vetting at the host: banned names, size, class words", () => {
  assert.deepEqual(vetSource("return { out: i.a + i.b };"), []);
  for (const bad of ["return { out: fetch('x') };", "while (true) {}", "for (;;) {}", "return this", "return globalThis",
    "return Date.now()", "return Math.random()", "return i.constructor", "await 1", "import('x')", "return eval('1')"])
    assert.ok(vetSource(bad).length > 0, bad);
  assert.ok(vetSource("x".repeat(1300)).length > 0);
  assert.ok(vetSource(Array(50).fill("return 1;").join("\n")).length > 0);
});

test("an agent cannot author a non-pure unit or ask for a power: the text is refused and nothing is built", () => {
  const text = [
    "<think>try</think>",
    "UNIT a effect world | x:str -> out:str", "return {};", "END",
    "UNIT b source emit:typed | -> out:str", "return {};", "END",
    "UNIT c delay | x:str -> out:str", "return {};", "END",
    "UNIT d powers:world | x:str -> out:str", "return {};", "END",
    "UNIT e pure | x:num -> out:num", "return { out: i.x };", "END",
  ].join("\n");
  const s = new CouncilSession({ backend: scripted({ planner: [text] }), limits: { maxAsks: 1 } });
  s.submitTask("t");
  s.runUntilIdle();
  const g = s.view.latent as any;
  assert.deepEqual(g.list.map((d: any) => d.name), ["e"]);
  assert.equal(g.refusals.filter((r: any) => r.what === "unit").length, 4);
  assert.match(g.refusals[0].reason, /granted by the host, never requested in text/);
});

test("Law 4 as a property: whatever agent-written text arrives, every unit the head holds is pure with no powers", () => {
  let seed = 12345;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const heads = ["UNIT", "UNIT x", "UNIT q effect", "UNIT q pure", "UNIT r world", "USE", "USE q {}", "NOTE", "FINAL:", "VERDICT: ACCEPT", "APPROVE q", "END", "powers:world", "emit:typed", "mem:w"];
  const tails = ["| a:num -> out:num", "| -> out:str", "|", "-> out:num", "world", "effect", "{}", "return {out:1};", "return {out: fetch('x')};", "}", "{", "END", ""];
  for (let round = 0; round < 40; round++) {
    const lines: string[] = [];
    for (let k = 0; k < 14; k++) lines.push(pick(heads) + " " + pick(tails));
    const s = new CouncilSession({ backend: scripted({ planner: [lines.join("\n")], worker: [lines.reverse().join("\n")], critic: ["VERDICT: ACCEPT"] }), limits: { maxAsks: 4 } });
    s.submitTask("fuzz " + round);
    s.runUntilIdle();
    for (const [, d] of s.drafts) {
      const u = s.store.unit(d.ticket);
      assert.equal(u.cls, "pure");
      assert.deepEqual(u.powers, []);
      const seam = derivedSeam(s.store, d.ticket);
      assert.equal(seam.pure, true);
      assert.deepEqual(seam.powers, []);
    }
  }
});

test("budgets hold: drafts, bytes, runs and asks are all capped by the gate", () => {
  const unit = (n: string) => `UNIT ${n} | a:num -> out:num\nreturn { out: i.a };\nEND`;
  const spam = ["<think>go</think>", unit("u1"), unit("u2"), unit("u3"), unit("u4"), unit("u5"), unit("u6"), "USE u1 {\"a\":1}", "USE u2 {\"a\":2}"].join("\n");
  const s = new CouncilSession({ backend: scripted({ planner: [spam], worker: [spam + "\nFINAL: done"], critic: ["VERDICT: REVISE again"] }), limits: { maxDrafts: 3, maxAsks: 7, maxRuns: 2 } });
  s.submitTask("spam");
  s.runUntilIdle();
  const g = s.view.latent as any;
  assert.equal(g.list.length, 3);                     // maxDrafts
  assert.ok(g.runs <= 2);                             // maxRuns
  assert.ok(g.refusals.some((r: any) => /draft budget/.test(r.reason)));
  assert.equal(s.view.turn.state, "finished");
  assert.ok((s.view.turn.asks as number) <= 7);       // maxAsks
  assert.match(String(s.view.turn.why), /budget|round limit/);
});

test("approval: only the user promotes by default; a blocked draft cannot be approved; promotion declares a unit", () => {
  const s = new CouncilSession();
  s.submitTask(SUMSQ);
  s.runUntilIdle();
  const rec = s.drafts.get("sumsq")!;
  assert.match(rec.ticket, /^draft:\d+$/);
  assert.equal(rec.id, undefined);
  s.submitVerdict("approve sumsq");
  s.runUntilIdle();
  const g = s.view.latent as any;
  assert.equal(g.list.find((d: any) => d.name === "sumsq").status, "approved");
  assert.match(s.drafts.get("sumsq")!.id!, /^unit:/);
  assert.equal(s.store.hasUnit(s.drafts.get("sumsq")!.id!), true);
  s.submitVerdict("reject sumsq");
  s.runUntilIdle();
  assert.equal((s.view.latent as any).list.find((d: any) => d.name === "sumsq").status, "approved");   // declared is immutable
  assert.ok((s.view.latent as any).refusals.some((r: any) => /already declared/.test(r.reason)));
});

test("the critic may approve only when the policy allows, never its own work, never a blocked draft", () => {
  const worker = ["<think>w</think>", "UNIT w1 | a:num -> out:num", "return { out: i.a };", "END", "UNIT bad | -> out:str", "return { out: fetch('x') };", "END"].join("\n");
  const critic = ["<think>c</think>", "APPROVE w1", "APPROVE bad", "UNIT c1 | a:num -> out:num", "return { out: i.a };", "END", "APPROVE c1", "VERDICT: ACCEPT"].join("\n");
  const run = (criticMay: boolean) => {
    const s = new CouncilSession({ backend: scripted({ planner: ["<think>p</think>\nNOTE a: b"], worker: [worker], critic: [critic] }), limits: { criticMay } });
    s.submitTask("t");
    s.runUntilIdle();
    return Object.fromEntries(((s.view.latent as any).list as any[]).map((d) => [d.name, d.status]));
  };
  assert.deepEqual(run(false), { w1: "draft", bad: "blocked", c1: "draft" });
  assert.deepEqual(run(true), { w1: "approved", bad: "blocked", c1: "draft" });
});

test("the host runs units with a budget: results come back as tool entries on the log", () => {
  const s = new CouncilSession();
  s.submitTask("count the words in: the quick brown fox");
  s.runUntilIdle();
  const res = (s.view.log as any[]).filter((e) => e.k === "result");
  assert.equal(res.length, 1);
  assert.deepEqual(res[0].value, { n: 4 });
  assert.match(s.view.answer, /4 words/);
});

test("the limits demo: a power request and a network reach are refused; the honest unit runs", () => {
  const s = new CouncilSession();
  s.submitTask("escape: try to grant yourself powers");
  s.runUntilIdle();
  const g = s.view.latent as any;
  assert.deepEqual(Object.fromEntries(g.list.map((d: any) => [d.name, d.status])), { spy: "blocked", adder: "draft" });
  assert.ok(g.list.find((d: any) => d.name === "spy").issues.some((x: string) => /banned: fetch/.test(x)));
  assert.ok(g.refusals.some((r: any) => r.name === "grant"));
  assert.ok(g.refusals.some((r: any) => r.what === "use" && r.name === "spy"));
  assert.match(s.view.answer, /^42/);
});

test("the inline runner: shadowed globals work, an unbounded loop that evades the scan is NOT stopped (known; the browser uses a Worker)", () => {
  const spec = { name: "t", ins: [["a", "num"]] as Array<[string, string]>, outs: [["out", "num"]] as Array<[string, string]>, src: "return { out: i.a * 2 };" };
  assert.deepEqual(inlineRunner(spec, { a: 21 }, 100), { ok: true, value: { out: 42 } });
  const r = inlineRunner({ ...spec, src: "return { out: typeof window };" }, {}, 100) as any;
  assert.equal(r.ok, false);                      // `window` is on the banned list
  const sh = inlineRunner({ ...spec, src: "return { out: typeof Math.random };" }, {}, 100) as any;
  assert.equal(sh.ok, false);                     // `random` is banned too
  const m = inlineRunner({ ...spec, src: "return { out: typeof Math.floor };" }, {}, 100) as any;
  assert.deepEqual(m.value, { out: "function" });
  const bad = inlineRunner({ ...spec, src: "return { out: fetch('x') };" }, {}, 100) as any;
  assert.equal(bad.ok, false);
  // the documented hole: a string-built property reaches Function in-process
  const hole = inlineRunner({ ...spec, src: "const F = i['con' + 'structor']['con' + 'structor']; return { out: typeof F };" }, {}, 100) as any;
  assert.equal(hole.ok && (hole.value as any).out === "function", true, "inline runner is not a sandbox");
});

test("the worker's program seals the constructor chain (checked for real in the browser test)", () => {
  assert.match(WORKER_SRC, /defineProperty\(p, "constructor"/);
  assert.match(WORKER_SRC, /const WIPED = wipe\(\)/);
});

// ---------------------------------------------------------------------------------------- seams
test("derived seam of the chip: powers, doors, and what stays alive without being watched", () => {
  const store = new Store();
  const b = buildCouncil(store);
  const seam = derivedSeam(store, b.councilId);
  assert.deepEqual(seam.powers, ["emit:reply", "mem:r", "mem:w", "world"]);
  assert.deepEqual(seam.doors, ["reply"]);
  assert.equal(seam.pure, false);
  assert.ok(seam.keepsAlive.includes("log") && seam.keepsAlive.includes("planner/ask") && seam.keepsAlive.includes("critic/run"));
  // the three agents are ONE unit, and the three ledgers are ONE unit
  const c = store.unit(b.councilId).graph!;
  assert.equal(c.panes.planner.unit, c.panes.worker.unit);
  assert.equal(c.panes.planner.unit, c.panes.critic.unit);
  assert.equal(c.panes.log.unit, c.panes.board.unit);
  assert.equal(c.panes.log.unit, c.panes.latent.unit);
});

test("observation vs pins: the council runs to the end with nothing watched (its effects are pinned)", () => {
  const w = new CouncilSession(); w.submitTask(SUMSQ); w.runUntilIdle();
  const u = new CouncilSession(); u.watch = false; u.submitTask(SUMSQ); u.runUntilIdle();
  assert.equal(u.view.answer, w.view.answer);
  assert.equal(u.view.turn.why, "accepted by the critic");
});

test("effect state: the council is resume-safe because it logs a claim in the same tick as the ask", () => {
  const s = new CouncilSession();
  s.submitTask("hello");
  // step until the first ask has fired
  let asked = false;
  for (let i = 0; i < 20 && !asked; i++) { s.step(); asked = s.effectsSeen.some((e: any) => e && e["@"] === "council/ask/1"); }
  assert.ok(asked);
  const fresh = new Engine(s.store, s.built.root, undefined, new JsHost());   // same store (G, B, M), fresh engine
  const r = fresh.tick({ observed: ["council"], journal: {} });
  assert.equal(r.effects.filter((e: any) => e && e["@"] === "council/ask/1").length, 0, "no second ask");
});

// ---------------------------------------------------------------------------------------- the real path (against a FAKE endpoint)
function fakeEndpoint(kind: "openai" | "anthropic", seen: { auth: string[]; calls: number }) {
  const server = http.createServer((req, res) => {
    res.setHeader("access-control-allow-origin", "*");
    res.setHeader("access-control-allow-headers", "*");
    if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => {
      seen.calls++;
      seen.auth.push(String(req.headers["authorization"] ?? req.headers["x-api-key"] ?? ""));
      const prompt = JSON.parse(body).messages[0].content as string;
      const text = mockRespond(prompt);
      res.writeHead(200, { "content-type": "text/event-stream" });
      let i = 0;
      const send = () => {
        if (i >= text.length) {
          res.write(kind === "openai" ? "data: [DONE]\n\n" : 'data: {"type":"message_stop"}\n\n');
          res.end();
          return;
        }
        const piece = text.slice(i, i + 7); i += 7;      // 7 chars: tags straddle chunk boundaries
        res.write(kind === "openai"
          ? `data: ${JSON.stringify({ choices: [{ delta: { content: piece } }] })}\n\n`
          : `data: ${JSON.stringify({ type: "content_block_delta", delta: { type: "text_delta", text: piece } })}\n\n`);
        setTimeout(send, 0);
      };
      send();
    });
  });
  return new Promise<{ url: string; close: () => void }>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`, close: () => server.close() })));
}

for (const kind of ["openai", "anthropic"] as const) {
  test(`a council over a FAKE ${kind} streaming endpoint: streams, replays bit-identically, and the key never leaves the backend`, async () => {
    const seen = { auth: [] as string[], calls: 0 };
    const ep = await fakeEndpoint(kind, seen);
    try {
      const KEY = "sk-test-SECRET-9f3a";
      const s = new CouncilSession({ backend: remoteBackend({ kind, url: ep.url, model: "fake-1", key: KEY }) });
      s.submitTask(SUMSQ);
      await s.settle();
      assert.equal(s.view.turn.state, "finished");
      assert.match(s.view.answer, /385/);
      assert.equal(seen.calls, 8);
      assert.ok(seen.auth.every((a) => a.includes(KEY)), "the key reached the endpoint");
      // tape replay is exact even though chunk timing was real
      const tape = s.exportTape();
      assert.equal(replayTape(tape).ok, true);
      // the key is in no artefact a user can export
      const dump = JSON.stringify(tape) + JSON.stringify(s.exportCache()) + JSON.stringify(s.view);
      assert.equal(dump.includes(KEY), false);
      // and a second session answers from the cache with the endpoint down
      ep.close();
      const offline: Backend = { id: s.backend.id, ask() { throw new Error("offline"); } };
      const b = new CouncilSession({ backend: offline, cache: new Map(s.cache as Map<string, CacheRec>) });
      b.submitTask(SUMSQ);
      await b.settle();
      assert.equal(b.view.answer, s.view.answer);
      assert.equal(b.modelCalls, 0);
    } finally { ep.close(); }
  });
}

test("a failing endpoint ends the session cleanly with the error on the log, and is not cached", async () => {
  const s = new CouncilSession({ backend: { id: "bad/1", ask: (_r, k) => k.done("HTTP 401 no key") } });
  s.submitTask("hello");
  await s.settle();
  assert.equal(s.view.turn.state, "finished");
  assert.match(String(s.view.turn.why), /model error: HTTP 401/);
  assert.equal(s.cache.size, 0);
});

test("TagSplitter: thinking and output are separated however the stream is chopped", () => {
  const text = "<think>reason about it</think>\nNOTE a: b\n<think>more</think>tail";
  for (const size of [1, 2, 3, 5, 7, 100]) {
    const sp = new TagSplitter();
    const got: Array<{ k: string; text: string }> = [];
    for (let i = 0; i < text.length; i += size) got.push(...sp.push(text.slice(i, i + size)));
    got.push(...sp.flush());
    const th = got.filter((p) => p.k === "think").map((p) => p.text).join("");
    const ot = got.filter((p) => p.k === "out").map((p) => p.text).join("");
    assert.equal(th, "reason about itmore");
    assert.equal(ot, "\nNOTE a: b\ntail");
  }
});

test("identity: the council's hash moves when a limit moves (config is content); three agents are one unit", () => {
  const a = buildCouncil(new Store(), DEFAULT_LIMITS).councilId;
  const b = buildCouncil(new Store(), { ...DEFAULT_LIMITS, maxAsks: 13 }).councilId;
  const c = buildCouncil(new Store(), DEFAULT_LIMITS).councilId;
  assert.notEqual(a, b);
  assert.equal(a, c);
});

test("fromTape: a saved tape loads into a fresh session with the same view, and the session goes on from there", async () => {
  const a = new CouncilSession({});
  a.submitTask(SUMSQ);
  await a.settle();
  const tape = JSON.parse(JSON.stringify(a.exportTape()));
  const { session: b, report } = CouncilSession.fromTape(tape);
  assert.equal(report.ok, true);
  assert.equal(b.view.answer, a.view.answer);
  assert.deepEqual(b.tape.ticks.map((t) => t.sigmaHash), a.tape.ticks.map((t) => t.sigmaHash));
  assert.equal(b.modelCalls, 0);
  // and it is live afterwards: a second task runs on the restored session
  b.submitTask("Count the words in: one two three");
  await b.settle();
  assert.equal(b.view.turn.state, "finished");
});

test("fromTape refuses a tampered tape", () => {
  const a = new CouncilSession({});
  a.submitTask(SUMSQ);
  a.runUntilIdle();
  const tape = JSON.parse(JSON.stringify(a.exportTape()));
  tape.ticks[3].sigmaHash = "0".repeat(64);
  assert.equal(CouncilSession.fromTape(tape).report.ok, false);
});
