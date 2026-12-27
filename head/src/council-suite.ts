// The council as a suite over the base room (suite.ts). All of the council's behaviour is content —
// the chip and its three door sources, in the room's own graph. What this file adds is the host
// part: pulses for the doors, the model and unit-runner pumps, a tape, and a surface.

import { Graph, Store, Value } from "../../core/src/index.js";
import {
  CacheRec, CouncilSession, DEFAULT_LIMITS, Located, Rig, TickOut, TickSink, buildCouncil, inlineRunner, locateCouncil,
  personasOf, retuneCouncil, workerRunner,
} from "./council-core.js";
import { MountedUI, mountCouncilUI } from "./council-ui.js";
import { openSettings } from "./settings-ui.js";
import { Assembly, Suite, SuiteHost, SuiteInstance } from "./suite.js";

const CACHE_KEY = "eidola/council/cache";
function loadCache(): Map<string, CacheRec> {
  try { return new Map(Object.entries(JSON.parse(localStorage.getItem(CACHE_KEY) ?? "{}"))); } catch { return new Map(); }
}
function saveCache(c: Map<string, CacheRec>) {
  try { const o = JSON.stringify(Object.fromEntries(c)); if (o.length < 3_000_000) localStorage.setItem(CACHE_KEY, o); } catch { /* quota */ }
}
/** one reply cache for the page: replies by prompt hash (never keys) */
const sharedCache = loadCache();

/** the council, as an assembly the room can place: the chip, three door sources, three wires */
export function councilAssembly(): Assembly {
  const scratch = new Store();
  const b = buildCouncil(scratch, DEFAULT_LIMITS);
  // the units must exist in the room's own store; the room puts them there when it installs
  return {
    panes: {
      council: { pane: b.root.panes.council, kind: "council", label: "council", w: 232, h: 168 },
      task: { pane: b.root.panes.task, kind: "task", label: "task door", w: 168, h: 96 },
      verdict: { pane: b.root.panes.verdict, kind: "verdict", label: "verdict door", w: 168, h: 96 },
      tool: { pane: b.root.panes.tool, kind: "tool", label: "tool door", w: 168, h: 96 },
    },
    wires: b.root.wires.map((w) => [w.from, w.to] as [[string, string], [string, string]]),
  };
}

class HeadRig implements Rig {
  private sink: TickSink | null = null;
  constructor(private host: SuiteHost, private inst: { inject(j: Record<string, Value>): void }) {}
  get store() { return this.host.store; }
  root() { return this.host.root(); }
  attach(s: TickSink) { this.sink = s; }
  memAddress(path: string, mem: string | null | undefined) { return this.host.memAddress(path, mem ?? null); }
  /** ask the room to run one tick carrying this journal; the room calls back into the instance's `after` */
  tick(journal: Record<string, Value>) { this.inst.inject(journal); this.host.tick(journal); }
  deliver(out: TickOut, j: Record<string, Value>, quiet: boolean) { this.sink!.afterTick(out, j, quiet); }
}

class CouncilInstance implements SuiteInstance {
  readonly suiteId = "council";
  readonly store: Store;
  session!: CouncilSession;
  private rig: HeadRig;
  private injected: Record<string, Value> | null = null;
  private ui: MountedUI | null = null;
  private running = true;
  private active = false;
  private timer = 0;
  private tasksList: string[] = [];
  private why = "";

  constructor(private host: SuiteHost) {
    this.store = host.store;
    this.rig = new HeadRig(host, { inject: (j) => { this.injected = j; } });
    this.make();
    this.restartTimer();
    host.settings.onChange(() => { this.restartTimer(); this.ui?.refresh(); });
  }

  private make() {
    this.session = new CouncilSession({
      rig: this.rig, cache: sharedCache,
      backendFor: (r) => this.host.settings.backendFor(r),
      runner: typeof Worker !== "undefined" ? workerRunner : inlineRunner,
      onChange: () => { this.ui?.refresh(); },
    });
  }

  // ---- the room's hooks
  claims(): Set<string> { return this.session.detached ? new Set() : new Set(this.session.doorEndpoints()); }
  before(): Record<string, Value> {
    if (this.injected) { const j = this.injected; this.injected = null; return j; }
    return this.session.takeJournal();
  }
  after(out: TickOut, journal: Record<string, Value>, quiet: boolean) { this.rig.deliver(out, journal, quiet); }
  status() { return this.session.detached ? { ok: false, why: this.session.detached } : { ok: true, why: "" }; }

  // ---- the run loop: the suite ticks the room only while something is moving
  private restartTimer() {
    clearInterval(this.timer);
    this.timer = window.setInterval(() => {
      if (!this.running || !this.host.isRoot() || this.session.detached) return;
      if (this.session.pending || this.session.moving || this.active) {
        this.active = this.session.step();
        this.host.refresh();
      }
      if (!this.session.busy && (this.session.cacheHits + this.session.modelCalls) > 0) saveCache(sharedCache);
    }, this.host.settings.prefs.speed) as unknown as number;
  }

  /** what the settings panel may edit in the workspace: limits and personas, as a graph edit */
  content() {
    const s = this.session;
    if (s.detached) return null;
    return {
      limits: s.limits, personas: personasOf(s.store, this.host.root(), s.loc), id: s.loc.councilId,
      apply: (patch: Parameters<typeof retuneCouncil>[3]) => {
        const before = s.loc.councilId;
        const ok = this.host.edit((g) => retuneCouncil(this.host.store, g, s.loc, patch), "council retuned");
        const after = this.session.loc.councilId;
        return ok
          ? { ok: true, message: after === before ? "nothing changed (same content, same id)" : `new content id ${after.slice(0, 18)} (was ${before.slice(0, 18)})`, id: after }
          : { ok: false, message: "the room refused the edit", id: before };
      },
    };
  }

  mount(parent: HTMLElement) {
    if (this.ui && this.ui.el.parentElement === parent) { this.ui.refresh(); return; }
    this.ui?.dispose();
    const host = this.host;
    this.ui = mountCouncilUI(parent, {
      settings: host.settings,
      session: () => (this.session.detached ? null : this.session),
      detachedWhy: () => this.session.detached,
      cache: sharedCache,
      tasks: () => this.tasksList,
      submit: (text) => { const t = text.trim(); if (!t || this.session.detached) return; this.tasksList.push(t); this.session.submitTask(t); this.active = true; this.running = true; },
      verdict: (cmd) => { this.session.submitVerdict(cmd); this.active = true; },
      newSession: () => this.newSession(),
      running: () => this.running, setRunning: (v) => { this.running = v; },
      step: () => { this.active = this.session.step(); host.refresh(); },
      openSettings: () => openSettings({ settings: host.settings, content: () => this.content(), onChange: () => { this.ui?.refresh(); } }),
      nav: {
        label: "in the room",
        home: () => host.nav.home(), systems: () => host.nav.workspace(),
        workshop: () => host.nav.workshop(this.session.loc.councilPath),
        unitToWorkshop: (name) => {
          const id = this.session.unitIdOf(name);
          return id ? (host.addUnit(id, "authored", name) ?? "") : "";
        },
      },
      reinstall: () => { councilSuite.install(host); },
    });
  }
  refresh() { this.ui?.refresh(); }

  newSession() {
    const path = this.session.loc.councilPath;
    this.host.resetMemory(path);
    this.tasksList = [];
    this.active = false;
    this.session.detached = "closed";
    this.make();
    this.ui?.refresh();
    this.host.refresh();
  }

  dispose() { clearInterval(this.timer); this.ui?.dispose(); this.ui = null; }
}

export const councilSuite: Suite = {
  id: "council",
  name: "Council",
  glyph: "◍",
  blurb: "Three agents — planner, worker, critic — share a log and a blackboard, and may author new pure units in a latent workshop under limits. Everything it is made of is ordinary content you can open and edit.",
  installed: (g, store) => locateCouncil(store, g).ok,
  chipPath: (g, store) => { const f = locateCouncil(store, g); return f.ok ? f.loc.councilPath : null; },
  install(host) {
    if (locateCouncil(host.store, host.root()).ok) return [];
    // the units go into the room's store by building into it; the assembly then points at them
    const b = buildCouncil(host.store, DEFAULT_LIMITS);
    const a = councilAssembly();
    a.panes.council.pane = b.root.panes.council; a.panes.task.pane = b.root.panes.task;
    a.panes.verdict.pane = b.root.panes.verdict; a.panes.tool.pane = b.root.panes.tool;
    const names = host.install(a, "council installed");
    return names ? Object.values(names) : [];
  },
  attach(host) {
    const f = locateCouncil(host.store, host.root());
    if (!f.ok) return null;
    return new CouncilInstance(host);
  },
};
export type { Located, Graph };
