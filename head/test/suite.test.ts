// Suite tests: the council as content in a room that is NOT the council's own — found by shape,
// edited in the workshop, replayed across edits, started from a room that already has memory.
// Plus the lineage of a draft ticket into a declared unit.  Run: npm run test:council
import test from "node:test";
import assert from "node:assert/strict";
import { Engine, Graph, JsHost, Store, Value, graph } from "../../core/src/index.js";
import {
  CouncilSession, DEFAULT_LIMITS, Rig, TickSink, buildCouncil, locateCouncil, replayTape, retuneCouncil,
} from "../src/council-core.js";
import { seamFace } from "../src/seam.js";

const SUMSQ = "What is the sum of the squares of 1 to 10?";

/** a rig that behaves like the base head: it owns the engine, has other things in the room, ticks on
 *  its own clock (idle room ticks the council did not ask for), and edits the room's graph */
class HeadLikeRig implements Rig {
  store = new Store(); engine: Engine; sink: TickSink | null = null; n = 0; roomTicks = 0;
  constructor(root?: (b: ReturnType<typeof buildCouncil>) => Graph) {
    const b = buildCouncil(this.store, DEFAULT_LIMITS);
    // another source in the room — the room's own novelty, unrelated to the council
    const r = root ? root(b) : graph({ ...b.root.panes, other: b.root.panes.task }, b.root.wires);
    this.engine = new Engine(this.store, r, undefined, new JsHost());
  }
  root() { return this.engine.root; }
  memAddress(path: string, mem: string | null | undefined) { return this.engine.memAddress(path, mem ?? null); }
  attach(s: TickSink) { this.sink = s; }
  tick(journal: Record<string, Value>) { this.run(journal); }
  roomTick() { this.run({}); }
  private run(j: Record<string, Value>) {
    this.roomTicks++;
    const journal = { ...j, ["other#out"]: ++this.n };
    const observed = ["council", "other"];
    const r = this.engine.tick({ observed, journal });
    // the head hands the session only the pulses of ITS doors, never the room's own novelty
    this.sink!.afterTick({ sigma: r.sigma, tick: r.tick, effects: r.effects, observed }, j);
  }
  /** a workshop edit: replace the root, then tick, as the head's edit() does */
  edit(fn: (g: Graph) => Graph) { this.engine.root = fn(this.engine.root); this.engine.validate(); this.roomTick(); }
}

test("a council is found by shape among other panes, runs on a room's clock, and replays bit-identically", () => {
  const rig = new HeadLikeRig();
  assert.equal(locateCouncil(rig.store, rig.root()).ok, true);
  const s = new CouncilSession({ rig });
  s.submitTask(SUMSQ);
  for (let i = 0; i < 4; i++) rig.roomTick();             // the room ticks on its own
  s.runUntilIdle();
  for (let i = 0; i < 4; i++) rig.roomTick();
  assert.equal(s.view.turn.state, "finished");
  assert.match(s.view.answer, /385/);
  assert.ok(s.tape.ticks.length < rig.roomTicks, "idle room ticks are not recorded on the tape");
  const r = replayTape(s.exportTape());
  assert.equal(r.ok, true, r.reason);
});

test("a workshop edit gives a new content id; the session follows it, records it, and replays across it", () => {
  const rig = new HeadLikeRig();
  const s = new CouncilSession({ rig });
  const id0 = s.loc.councilId;
  s.submitTask(SUMSQ);
  for (let i = 0; i < 3; i++) s.step();
  rig.edit((g) => retuneCouncil(rig.store, g, s.loc, { limits: { maxAsks: 30 } }));
  assert.notEqual(s.loc.councilId, id0, "a limit is content: the chip has a new id");
  assert.equal(s.limits.maxAsks, 30);
  assert.equal(s.detached, "");
  assert.ok(s.tape.ticks.some((t) => t.edit), "the edit rides on the tape");
  s.runUntilIdle();
  assert.equal(s.view.turn.state, "finished");
  const r = replayTape(s.exportTape());
  assert.equal(r.ok, true, r.reason);
  // a tape whose post-edit history was altered does not replay as the same history
  const t = s.exportTape(); const k = t.ticks.findIndex((x) => x.edit);
  t.ticks[k + 1].sigmaHash = "0".repeat(64);
  assert.equal(replayTape(t).ok, false);
});

test("an edit that changes the shape detaches the session with a reason, and the room no longer reads as a council", () => {
  const rig = new HeadLikeRig();
  const s = new CouncilSession({ rig });
  s.submitTask(SUMSQ); s.runUntilIdle();
  const loc = s.loc;
  // break the shape: take the gate out of the chip
  rig.edit((g) => {
    const p = g.panes[loc.councilPath], u = rig.store.unit(p.unit).graph!;
    const { gate: _g, ...rest } = u.panes;
    const wires = u.wires.filter((w) => w.from[0] !== "gate" && w.to[0] !== "gate");
    const id = rig.store.putUnit({ ...rig.store.unit(p.unit), graph: graph(rest, wires) } as any);
    return graph({ ...g.panes, [loc.councilPath]: { ...p, unit: id } }, g.wires);
  });
  assert.ok(s.detached, "reported, not guessed");
  assert.match(s.detached, /council|chip|gate|shape/i);
  assert.equal(locateCouncil(rig.store, rig.root()).ok, false);
});

test("a session that starts in a room that already has memory records that memory, and replays from it", () => {
  const rig = new HeadLikeRig();
  const a = new CouncilSession({ rig });
  a.submitTask(SUMSQ); a.runUntilIdle();
  const b = new CouncilSession({ rig });          // the page reloaded: a new session over a room with ledgers
  assert.ok(Object.values(b.tape.memory0).some((v) => v.length > 0), "the tape starts from the room's logs");
  b.submitTask("How many words are in: the quick brown fox?"); b.runUntilIdle();
  assert.equal(b.view.turn.state, "finished");
  const r = replayTape(b.exportTape());
  assert.equal(r.ok, true, r.reason);
  // a tape that claims a different starting memory must not replay as this history
  const bad = b.exportTape(); bad.memory0 = {};
  assert.equal(replayTape(bad).ok, false);
});

test("lineage: approving a draft forwards its ticket to the declared unit, and the ticket resolves everywhere", () => {
  const s = new CouncilSession();
  s.submitTask(SUMSQ); s.runUntilIdle();
  const rec = s.drafts.get("sumsq")!;
  const ticket = rec.ticket;
  assert.match(ticket, /^draft:/);
  const before = s.unitIdOf("sumsq");
  assert.equal(before, ticket, "before approval the name resolves to its ticket");
  s.submitVerdict("approve sumsq"); s.runUntilIdle();
  const after = s.unitIdOf("sumsq")!;
  assert.match(after, /^unit:/);
  assert.equal(s.store.resolve(ticket), after, "the ticket forwards to the declared id");
  assert.equal(s.store.hasUnit(ticket), true, "…so the old ticket still opens the unit");
  assert.equal(s.store.unit(ticket).cls, "pure");
  assert.equal(s.store.unit(ticket), s.store.unit(after));
});

test("the seam face sums powers up through containers and says what the chip keeps alive unwatched", () => {
  const rig = new HeadLikeRig();
  const id = rig.root().panes.council.unit;
  const face = seamFace(rig.store, id);
  assert.ok(face && /keeps \d+ alive unwatched/.test(face), String(face));
  assert.match(face!, /emit:reply/);
});
