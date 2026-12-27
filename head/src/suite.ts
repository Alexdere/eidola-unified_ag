// Suites over the base head — the mechanism. (See docs/adr/0010-suites-over-the-head.md.)
//
// A suite is not a separate program. It is three things bolted to the room that already exists:
//
//   CONTENT   units, panes and wires that live in the room's workspace graph like any others. They
//             are installed by an edit, they have content ids, and they can be opened, rewritten
//             and re-wired in the workshop. There are no locked units (sealing is future work).
//   RUNTIME   host behaviour for the doors that content leaves open: which sources get pulses,
//             what happens to the effects it emits. It FINDS its content by shape each time the
//             room changes, so an edit does not orphan it, and says so if the shape is gone.
//   SURFACE   a view over that content: a DOM panel the room shows in a tab, with a way back.
//
// The head gives a suite a deliberately small surface (SuiteHost). A suite may read the graph, ask
// for an edit (the only way content changes), ask for a tick, move the view, and use the shared
// settings. It never touches the room's DOM, undo stack, or presentation records directly.

import { Graph, Pane, Store, Unit, Value, Engine } from "../../core/src/index.js";
import { SettingsStore } from "./settings.js";

/** panes a suite wants installed, in suite-local names; the head picks free occurrence names */
export interface Assembly {
  panes: Record<string, { pane: Pane; kind: string; label: string; w: number; h: number }>;
  wires: Array<[[string, string], [string, string]]>;
}

export interface SuiteHost {
  readonly store: Store;
  readonly settings: SettingsStore;
  root(): Graph;
  /** false while the person is inside a draft level (the room plays that draft instead of the root) */
  isRoot(): boolean;
  /** the only way content changes: goes through the room's edit(), so it is validated, undoable and ticked */
  edit(fn: (g: Graph) => Graph, what: string): boolean;
  /** one tick of the room with this extra journal (pulses for the suite's doors) */
  tick(journal: Record<string, Value>): void;
  say(msg: string, kind?: "ok" | "no" | "wait"): void;
  refresh(): void;
  /** install an assembly as one undoable edit; returns suite-local name → occurrence name */
  install(a: Assembly, what: string): Record<string, string> | null;
  memAddress(path: string, mem: string | null): string | null;
  /** forget the memory logs under a root occurrence (a new session starts from empty logs) */
  resetMemory(path: string): void;
  /** put an existing unit into the workshop as a pane. Returns its occurrence name. */
  addUnit(unitId: string, kind: string, label: string): string | null;
  nav: {
    home(): void;
    workspace(): void;
    /** the chip, opened in the workshop: placed in the home view, its interior showing, focused */
    workshop(path: string): void;
    view(id: string): void;
  };
  /** where a suite's own view is, so a suite can raise it */
  viewId(): string;
  // ---- v0.3: what a surface needs to read and to move the room by hand (all still ordinary doors)
  /** a value at an endpoint (`path#port`, full path) */
  valueAt(ep: string): Value | undefined;
  /** the value of a container's (or leaf's) output port at the root */
  outValue(occ: string, port: string): Value | undefined;
  /** the full path of a root occurrence */
  pathOf(occ: string): string;
  /** the name a root occurrence goes by in the room (a label, gauge-side) */
  labelOf(occ: string): string;
  /** an EVENT into a press/send source anywhere in the room (queued, one per tick, replays) */
  fire(path: string, value: Value): void;
  /** a LEVEL into a typed/toggle/slide source anywhere in the room */
  setLevel(path: string, value: Value): void;
  /** the held value of a typed source */
  srcValue(path: string): Value | undefined;
  /** the network/db doors: fetch again now, or read a source's last status */
  doors: { refreshNow(path?: string): void; status(path: string): "wait" | "ok" | "no" | undefined };
  /** the page chip for a url, in the field (a pane like any other) */
  openPage(url: string): string | null;
  /** is anything in the room currently hiding what a surface shows? (a draft level) */
  shows(): boolean;
  /** the shared model settings (keys, profiles, mode) */
  openSettings(): void;
  /** v-home: what a calm surface needs to stay a surface over the same room (all ordinary head actions) */
  home?: {
    undo(): void; redo(): void;
    /** an undo point before a typed level changes (a note's words), like typing into a box on the field */
    mark(): void;
    depth(): { undo: number; redo: number };
    /** the workbench, focused on a root occurrence, on a tab (panes | tape) */
    bench(occ: string, tab?: string): void;
    /** a creator view (e.g. the Chrome extension builder), made if it is not there */
    creator(kind: string): void;
    /** the creator view a root occurrence belongs to, if any (those panes are one card, not many) */
    creatorOf(occ: string): string | null;
    /** a pane's graph-level identity, for showing that a card is a real chip */
    graphHash(): string;
    /** remember where to come back to (a "back to Home" pill in the head) */
    cameFrom(viewId: string | null): void;
    /** settle one tick when paused, so a delay-backed readout is not one press behind */
    settle(): void;
  };
}

export interface SuiteInstance {
  readonly suiteId: string;
  /** the store this instance was attached to; the room replaces it on load/reset and the instance is then stale */
  readonly store: Store;
  /** door endpoints (`occ#port`, full paths) this suite supplies; the room gives them no level of its own */
  claims(): Set<string>;
  /** pulses for the next tick, taken once */
  before(): Record<string, Value>;
  /** called after every root tick with what the suite's doors received */
  after(out: { sigma: Record<string, string>; tick: number; effects: Value[]; observed: string[] }, journal: Record<string, Value>, quiet: boolean): void;
  /** show the surface inside `parent` (idempotent) */
  mount(parent: HTMLElement): void;
  refresh(): void;
  /** is the suite's content still the shape it needs? */
  status(): { ok: boolean; why: string };
  dispose(): void;
}

export interface Suite {
  id: string;
  name: string;
  glyph: string;
  /** the label of its tab when a kit frames the room (kit.ts) */
  tab?: string;
  blurb: string;
  /** is this suite's content in the workspace graph? (found by shape, never by remembered names) */
  installed(g: Graph, store: Store): boolean;
  /** install its content. Idempotent: returns [] if already there. */
  install(host: SuiteHost): string[];
  /** bind the runtime to content that is already there */
  attach(host: SuiteHost): SuiteInstance | null;
  /** where the surface can be navigated: the chip's occurrence path in the root graph, if installed */
  chipPath(g: Graph, store: Store): string | null;
}

export type { Unit, Engine };
