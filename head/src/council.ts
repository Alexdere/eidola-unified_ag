// Eidola · council — the standalone page. The same surface the base room mounts as a suite, over a
// session that owns its own engine. Kept so the council can be tested and demoed on its own; the
// real home of the council is inside the room (see council-suite.ts).

import {
  CacheRec, CouncilSession, Limits, OwnRig, Role, Tape, inlineRunner, personasOf, replayTape, retuneCouncil, viewOf, workerRunner, WORKER_SRC,
} from "./council-core.js";
import { mountCouncilUI } from "./council-ui.js";
import { openSettings } from "./settings-ui.js";
import { SettingsStore } from "./settings.js";

const settings = new SettingsStore();

function loadCache(): Map<string, CacheRec> {
  try { return new Map(Object.entries(JSON.parse(localStorage.getItem("eidola/council/cache") ?? "{}"))); } catch { return new Map(); }
}
function saveCache(c: Map<string, CacheRec>) {
  try { const o = JSON.stringify(Object.fromEntries(c)); if (o.length < 3_000_000) localStorage.setItem("eidola/council/cache", o); } catch { /* quota */ }
}
const cache = loadCache();
const runner = typeof Worker !== "undefined" ? workerRunner : inlineRunner;

const S = { session: null as unknown as CouncilSession, running: true, active: false, tasks: [] as string[] };
const root = document.getElementById("mount") as HTMLElement;

function make(session?: CouncilSession) {
  S.session = session ?? new CouncilSession({ backendFor: (r) => settings.backendFor(r), cache, runner, onChange: () => ui.refresh() });
  S.session.onChange = () => ui.refresh();
  S.active = false; S.tasks = [];
  ui.refresh();
}

function newSession() {
  make(new CouncilSession({
    backendFor: (r) => settings.backendFor(r), cache, runner, onChange: () => ui.refresh(),
    limits: S.session.limits, personas: personasOf(S.session.store, S.session.rig.root(), S.session.loc),
  }));
}

const content = () => {
  const s = S.session, rig = s.rig as OwnRig;
  return {
    limits: s.limits, personas: personasOf(s.store, rig.root(), s.loc), id: s.loc.councilId,
    apply(patch: { limits?: Partial<Limits>; personas?: Partial<Record<Role, string>> }) {
      try {
        rig.edit((g) => retuneCouncil(s.store, g, s.loc, patch));
        s.step();                       // one tick: the session sees the new content and records the edit
        return { ok: true, message: "the council now has a new content id: " + s.loc.councilId.slice(0, 18), id: s.loc.councilId };
      } catch (e) { return { ok: false, message: (e as Error).message, id: s.loc.councilId }; }
    },
  };
};

const ui = mountCouncilUI(root, {
  settings,
  session: () => S.session,
  detachedWhy: () => S.session.detached,
  cache,
  tasks: () => S.tasks,
  submit(text) { const t = text.trim(); if (!t) return; S.tasks.push(t); S.session.submitTask(t); S.active = true; S.running = true; },
  verdict(cmd) { S.session.submitVerdict(cmd); S.active = true; },
  newSession,
  running: () => S.running,
  setRunning(v) { S.running = v; },
  step() { S.active = S.session.step(); },
  openSettings() { openSettings({ settings, content, onChange: () => { restartTimer(); ui.refresh(); } }); },
  watchSwitch: { get: () => S.session.watch, toggle: () => { S.session.watch = !S.session.watch; } },
  importTape(tape: Tape, c: Record<string, CacheRec>) {
    for (const [k, v] of Object.entries(c)) cache.set(k, v);
    const { session, report } = CouncilSession.fromTape(tape, { backendFor: (r) => settings.backendFor(r), cache, runner, onChange: () => ui.refresh() });
    if (!report.ok) throw new Error(report.reason);
    make(session);
    return `✓ loaded and replayed: ${report.ticks} ticks bit-identical`;
  },
});

let timer = 0;
function restartTimer() {
  clearInterval(timer);
  timer = window.setInterval(() => {
    if (S.running && (S.session.pending || S.active)) { S.active = S.session.step(); }
    if (S.session.cacheHits + S.session.modelCalls > 0 && S.session.busy === false) saveCache(cache);
  }, settings.prefs.speed);
}
make();
restartTimer();
(window as any).__council = {
  S, get session() { return S.session; }, settings, replayTape, viewOf, workerRunner, inlineRunner, WORKER_SRC,
  submit: (t: string) => { S.tasks.push(t); S.session.submitTask(t); S.active = true; },
  newSession,
};
