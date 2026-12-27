// A small rig for exercising library units through the real engine, in node, without a page.
import { Engine, MemoryPersistence, Store, Value, graph, pane, wire } from "../../core/src/index.js";
import { STARTER, putLib } from "../src/library.js";
import { ROOM_HOST } from "../src/host.js";

export type Spec = Record<string, { lib: string; config?: Value }>;
export function rig(panes: Spec, wires: Array<[string, string]>) {
  const store = new Store(new MemoryPersistence());
  const ps = Object.fromEntries(Object.entries(panes).map(([occ, p]) => {
    const a = STARTER.find((x) => x.id === p.lib);
    if (!a) throw new Error(`no library unit ${p.lib}`);
    const uid = putLib(store, a);
    const needsMem = store.unit(uid).powers.some((x) => x.startsWith("mem:"));
    return [occ, pane(uid, { config: p.config, mem: needsMem ? occ : undefined })];
  }));
  const at = (s: string): [string, string] => { const [o, pt] = s.split("."); return [o, pt ?? "out"]; };
  const g = graph(ps, wires.map(([f, t]) => wire(at(f), at(t))));
  const eng = new Engine(store, g, undefined, ROOM_HOST);
  let last: Record<string, string> = {};
  const api = {
    store, eng,
    /** one tick; journal is { "occ": value } for the sources that arrive this tick */
    tick(j: Record<string, Value> = {}) {
      const journal = Object.fromEntries(Object.entries(j).map(([o, v]) => [o.includes("#") ? o : `${o}#out`, v]));
      const r = eng.tick({ observed: Object.keys(ps), journal });
      last = r.sigma;
      return r;
    },
    val(s: string): Value | undefined {
      const [o, pt] = at(s); const id = last[`${o}#${pt}`];
      return id === undefined ? undefined : store.blob(id);
    },
  };
  return api;
}
let fails = 0, checks = 0;
export function eq(name: string, got: unknown, want: unknown) {
  checks++;
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) { fails++; console.log(`  XX  ${name}\n      got  ${JSON.stringify(got)}\n      want ${JSON.stringify(want)}`); }
  else console.log(`  ok  ${name}`);
}
export function done(label: string) {
  console.log(`${label}: ${fails ? `${fails} FAILED of ${checks}` : `all green (${checks} checks)`}`);
  if (fails) process.exit(1);
}
