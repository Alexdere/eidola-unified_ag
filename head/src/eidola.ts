// @ts-nocheck
import {
  Engine, Liminal, MemoryPersistence, PRIMS, Store, blobId, canon, canonHex,
  collapse, container, dumpWorkspace, exprDefinition, fromSpec, graph, graphHash, hash,
  inPorts, isMap, leaf, loadWorkspace, melt, outPorts, pane, port, primUnit,
  sameValue, toSpec, unitId, verifyExprExamples, wire,
} from "../../core/src/index.js";
import { short, isSceneV, renderSceneSvg } from "./lens.js";
import { BGS, bgById, paint } from "./bg.js";
import { EXAMPLES, GUIDE, STARTER, TEMPLATES, doorOf, putLib, unitOf } from "./library.js";
import { ROOM_HOST } from "./host.js";
import { PARKED_VIEWS, PARKED_VERBS, parkedNote } from "./parked.js";
import { Workbench, TAPE_MAX } from "./workbench.js";
import { WINGS, CLS_GLYPH, matches } from "./libwings.js";
import { CX_UNITS, CX_STARTER, CX_WING, cxUnit, popupChip } from "./cx-chrome.js";
import { zip } from "./zip.js";
import { SettingsStore } from "./settings.js";
import { openSettings } from "./settings-ui.js";
import { remoteBackend } from "./council-models.js";
import { vetSource } from "./council-core.js";
import { councilSuite } from "./council-suite.js";
import { derivedSeam, seamBadge, seamFace } from "./seam.js";
import { Doors, netPrefs, setNetPrefs } from "./doors.js";
import { BRIDGES } from "./bridge-store.js";
import { POLYGLOT, LANGS, languageOf, isPoly, PendingEvaluation } from "./polyglot.js";
import { KIT, KIT_SUITES, PRIMES } from "./kit.js";
import { homeSuite } from "./home.js";
import { roomFrames } from "./room-frames.js";
import { bootStudioGaugeAndInspector } from "./studio-suite.js";
import { compileFormulaUnit, extractFormulaSource, parseInformalFormula, prettifyFormula } from "./formula.js";
import { BAG } from "./bag-store.js";
import { bagSuite } from "./bag-suite.js";
import { vibepressSuite } from "./vibepress-suite.js";
import { explainSuite, BUILTIN_EXPLANATIONS, synthesizeOfflineConcept } from "./explain-suite.js";
import {
  listMyLib, saveToMyLib, removeMyLibItem, shelvesOfMyLib,
  exportMyLibJson, importMyLibJson, installClosureIntoStore,
} from "./mylib.js";
import {
  parseSpreadsheetOrDataFile, readImageFileToValue, probeImageDimensions, showImportPlanModal,
} from "./importer.js";
import { buildBazaarRecipeHtml, extractBazaarChipFromHtml } from "./bazaar-recipe.js";
import "./library.compiled.js";

var EDITION = typeof __EIDOLA_EDITION__ !== "undefined" ? __EIDOLA_EDITION__ : "home";
var IS_BASE = EDITION === "base";
var UI_KEY = IS_BASE ? "eidola/base/ui" : "eidola/ui";
var SESSION_KEY = IS_BASE ? "eidola/base/session" : "eidola/session";
var BASE_VERSION = IS_BASE ? "0.6.0-base_ag" : "0.6.0-home_ag";
var ROOM_FRAMES = (() => {
  const r = roomFrames();
  const bad = r.checkLoops();
  if (bad.length) console.warn("Eidola frame loop warning:", bad);
  return r;
})();
var DEF_SIZE = {
  num: [180, 104],
  text: [252, 152],
  clock: [180, 104],
  fetch: [300, 190],
  button: [170, 100],
  send: [250, 98],
  toggle: [170, 96],
  slider: [240, 104],
  seconds: [180, 104],
  container: [204, 122],
  op: [176, 100]
};
var sizeFor = (k) => DEF_SIZE[k] ?? DEF_SIZE.op;
function emptyPresent() {
  const mk = (id2, name, showsAll, rich) => ({ id: id2, name, members: {}, showsAll, horizon: id2 === "systems" ? 0.16 : 0.34, rich, zoom: 1 });
  return {
    "@": "presentation/2",
    // v0.5: the media view is parked (parked.ts); "systems" keeps its id (sessions and verbs use it) and is the workbench
    views: { free: mk("free", "free", false, false), systems: mk("systems", "workbench", true, false) },
    order: ["free", "systems"],
    active: "free",
    home: "free",
    label: {},
    unitLabel: {},
    kind: {},
    portLabel: {},
    inner: {},
    mine: {},
    opts: {
      suggest: true,
      snap: false,
      recede: true,
      motion: true,
      hash: "systems",
      rate: 200,
      bg: "calm",
      apiKey: "",
      apiUrl: "https://api.anthropic.com/v1/messages",
      model: "claude-sonnet-4-5"
    }
  };
}
var TONES = [[38, 92], [16, 78], [344, 60], [268, 52], [200, 60], [168, 52], [92, 48], [56, 68]];
function toneOf(unitId2) {
  let h = 0;
  for (let i = unitId2.length - 6; i < unitId2.length; i++) h = h * 31 + unitId2.charCodeAt(i) >>> 0;
  return TONES[h % TONES.length];
}
var ALIAS = {
  concat: "join",
  sum: "total",
  delay: "last",
  hist: "history",
  if: "pick",
  print: "log"
};
var HEAD_VERBS = [
  ["new", "an empty pane \u2014 nothing yet, on purpose"],
  ["author", "give the focused pane a body: class, ports, powers, source"],
  ["look", "see through a container without leaving this layer"],
  ["expose", "give a container a port \u2014 expose grp child.out"],
  ["declare", "seal a draft \u2014 everything below becomes part of one unit"],
  ["library", "presets, what you have made, and the guide"],
  ["guide", "how any of this works"],
  ["tour", "a view that shows what this can do \u2014 built when you ask, undone in one step"],
  ["dump", "the workspace as a file you can copy \u2014 or paste one in and load it"],
  ["note", "a caption in this view \u2014 note some words \xB7 note clear"],
  ["num", "a number \u2014 num 42"],
  ["text", "some text \u2014 text hello"],
  ["clock", "a live tick source"],
  ["fetch", "fetch a url \u2014 fetch example.com"]
];
var TAIL_VERBS = [
  ["wrap", "make the marked panes one prior"],
  ["into", "descend into a prior"],
  ["up", "back out (a draft stays a draft)"],
  ["name", "rename \u2014 name number1 revenue"],
  ["lens", "how it renders \u2014 lens number1 big"],
  ["fold", "recede to a name-tag"],
  ["pin", "stay alive while unwatched"],
  ["del", "remove"],
  ["grid", "tidy the marked panes"],
  ["sky", "send to the sky"],
  ["ground", "send to the ground"],
  ["view", "switch/create a view \u2014 view workbench \xB7 view new notes"],
  ["workbench", "the explicit view: every unit, id, port, wire, door and the tape"],
  ["zoom", "zoom in \xB7 out \xB7 fit \xB7 150"],
  ["inspect", "the manifest of what's focused"],
  ["ports", "what it takes and gives \u2014 ports add1"],
  ["run", "start/stop ticking"],
  ["step", "one tick"],
  ["undo", "step back"],
  ["suite", "open a suite \u2014 suite council \xB7 suites"],
  ["bridge", "connect external MCP servers, local runtimes & authenticated APIs"],
  ["share", "export a single content-addressed chip bundle (eidola-chip/1, zero secrets)"],
  ["import", "import a shared chip bundle with cryptographic seam preview"],
  ["models", "keys, profiles and per-agent models"],
  ["options", "settings"],
  ["help", "everything"]
];
var VERBS = [
  ...HEAD_VERBS,
  ...STARTER.filter((a) => !["number", "text", "clock", "fetch"].includes(a.id)).map((a) => {
    const ins = a.ports.filter((p) => p[1] === "in").map((p) => p[0]);
    return [a.id, `${a.cls}${ins.length ? " \xB7 " + ins.join(" ") : ""} \u2014 ${a.note.split(/[.—]/)[0].trim().toLowerCase()}`];
  }),
  ...TAIL_VERBS
];
var SUITES = [councilSuite, homeSuite, ...KIT_SUITES, bagSuite, vibepressSuite, explainSuite];
// v4: every word the room's own command line already understands (run(): its switch)
var OMNI_CMDS = new Set("num number text clock const constant fetch kit proxy open page paste lit literal portname pname go focus mark route name rename lens fold pin del rm delete grid tidy sky ground wrap group into descend up ascend declare seal chip draft welcome vibemath vm studio core coremap bag hermione vibepress press codec encode decode explain instance inst bgnote mylib image wires view zoom ai talk chat workbench bench creator cx make-extension lines fm focusmode expand zen tour demo showcase workstation inspector export dump home bridge import share note caption key suite suites models keys profiles forget workshop look through peek expose unexpose inspect manifest new pane empty author body edit library lib guide ports run play step undo redo options settings save reset formula fx dup help ?".split(" "));

var Eidola = class {
  store = new Store(new MemoryPersistence());
  present = emptyPresent();
  levels = [];
  sigma = {};
  ran = [];
  scratch = null;
  srcValues = {};
  /** EVENTS waiting for a tick, by source path. A press or a send is journalled once, one per
   *  tick, so a burst queues rather than collapses. Never in a snapshot, never in the session:
   *  an arrival that has not happened yet is not content (Law 5). */
  pending = {};
  /** how many times a button has been pressed in this page — a face's courtesy, not content */
  presses = {};
  /** the widget being dragged right now (a slider): its markup must not be rebuilt under the hand */
  holding = null;
  /** elapsed milliseconds the head has counted while ticking — the `seconds` door */
  msT = 0;
  fetchStatus = {};
  /** the doors the network, the wall clock and the local database come in through (doors.ts) */
  doors = new Doors({
    sv: () => this.srcValues,
    fs: () => this.fetchStatus,
    sources: () => this.doorSources(),
    observed: (p) => this.isObserved(p),
    arrived: () => this.doorArrived()
  });
  /** root-level paths observed on the last tick (a get source out of view does not fetch) */
  obsPaths = /* @__PURE__ */ new Set();
  focus = null;
  marked = /* @__PURE__ */ new Set();
  editing = null;
  routeFrom = null;
  running = false;
  lastHash = "";
  undoStack = [];
  redoStack = [];
  menuEl = null;
  suggIdx = 0;
  suggItems = [];
  pulses = /* @__PURE__ */ new Set();
  pendingSize = null;
  // a box drawn over nothing = a size
  authoring = null;
  libReturn = null;
  optionsReturn = null;
  authorReturn = null;
  draft = null;
  libTab = "starter";
  libQ = "";
  libSort = "wing";
  libInfo = null;
  /** shared, host-side settings: profiles, per-agent choice, mode. Keys live in their own record. */
  settings = new SettingsStore();
  /** suites that are installed in this workspace AND attached to the head; found by shape, re-found after every change */
  suites = /* @__PURE__ */ new Map();
  suiteSeen = { root: null, store: null };
  drag = null;
  subDrag = null;
  /** a wire being dragged from a port dot on a pane's edge */
  lastStag = null;
  portDrag = null;
  dotDrag = null;
  hdrag = false;
  /** the workbench's tape: the last ticks as the engine saw them. Head memory only — never content, never saved */
  tape = [];
  bench;
  get benchOn() {
    return this.present.active === "systems" && this.levels.length === 1;
  }
  graphHashNow() {
    return this.level.kind === "root" ? this.level.engine.graphHash() : graphHash(this.graph);
  }
  focusPane(occ) {
    if (!this.graph.panes[occ]) return;
    this.focus = occ;
    this.marked.clear();
    this.render();
    this.reveal();
  }
  /** a tick, as the workbench records it. An anchor (an engine copy) is kept only at a segment start while the bench is open. */
  recordTape(r, observed, journal, graphHashBefore, anchor) {
    this.tape.push({ tick: r.tick, graphHash: graphHashBefore, sigmaHash: r.sigmaHash, observed: [...observed], journal: { ...journal }, sigma: r.sigma, ran: r.ran.length, at: this.clockT, anchor });
    if (this.tape.length > TAPE_MAX) this.tape.splice(0, this.tape.length - TAPE_MAX);
  }
  /** an engine copy before this tick, when the bench is open and this tick starts a new graph segment */
  tapeAnchor(engine) {
    if (!this.benchOn) return void 0;
    const last = this.tape[this.tape.length - 1];
    if (last && last.graphHash === engine.graphHash() && this.tape.some((t) => t.anchor && t.graphHash === last.graphHash)) return void 0;
    try {
      return engine.migrate(new Store(new MemoryPersistence()));
    } catch {
      return void 0;
    }
  }
  /** UI preferences — chrome, never content (Law 8): kept by this browser, never in a session, a dump or a hash */
  ui = (() => {
    try {
      const u = JSON.parse(localStorage.getItem(UI_KEY) ?? "{}");
      const w = u.welcome && typeof u.welcome === "object" ? u.welcome : {};
      return {
        sky: ["open", "up", "down"].includes(u.sky) ? u.sky : "open",
        dockPinned: !!u.dockPinned,
        welcome: {
          state: ["open", "min", "closed"].includes(w.state) ? w.state : "open",
          x: typeof w.x === "number" ? w.x : null,
          y: typeof w.y === "number" ? w.y : null,
          w: typeof w.w === "number" ? w.w : 660,
          h: typeof w.h === "number" ? w.h : null
        }
      };
    } catch {
      return { sky: "open", dockPinned: false, welcome: { state: "open", x: null, y: null, w: 660, h: null } };
    }
  })();
  optTab = "surface";
  lastPtr = null;
  wcDrag = null;
  wcRz = null;
  saveUi() {
    try {
      localStorage.setItem(UI_KEY, JSON.stringify(this.ui));
    } catch {
    }
  }

  gaugeMoves = 0;
  lastTrackedHash = "";
  noteGaugeMove(_why = "") {
    this.gaugeMoves = (this.gaugeMoves || 0) + 1;
    this.updateInvarianceBadge(false);
  }
  updateInvarianceBadge(moved = false) {
    const b = this.el.invBadge;
    if (!b) return;
    if (moved) {
      b.className = "inv-badge moved";
      b.textContent = "◆ moved";
    } else {
      b.className = "inv-badge still";
      b.textContent = this.gaugeMoves > 0 ? `◇ still·${this.gaugeMoves}` : "◇ still";
    }
  }
  toggleWiresFocus(force) {
    this.ui.wiresFocus = typeof force === "boolean" ? force : !this.ui.wiresFocus;
    this.saveUi();
    this.applyWiresMode();
    this.noteGaugeMove("wires mode");
    this.renderWires();
    this.say(this.ui.wiresFocus ? "Calm wires: focus mode (background wires recede until you select a pane)" : "Wires: showing all connections at full brightness");
  }
  applyWiresMode() {
    const wf = !!this.ui?.wiresFocus;
    this.el.app.classList.toggle("wires-focus", wf);
    if (this.el.wiremodeBtn) {
      this.el.wiremodeBtn.classList.toggle("on", wf);
      this.el.wiremodeBtn.textContent = wf ? "⟿ focus" : "⟿ wires";
    }
  }

  setDockPinned(on) {
    this.ui.dockPinned = !!on;
    this.saveUi();
    this.applyDockState();
    this.applyWiresMode();
    this.layout();
    this.renderWires();
    this.echo(this.ui.dockPinned ? "lower dock pinned open" : "lower dock auto-folds — hover bottom edge to reveal");
  }
  applyDockState() {
    const pinned = !!this.ui.dockPinned;
    this.el.app.classList.toggle("dock-auto", !pinned);
    const dp = document.getElementById("dock-pin");
    if (dp) dp.textContent = pinned ? "📌 unpin" : "📌 pin";
    const bp = document.getElementById("base-pin");
    if (bp) {
      bp.classList.toggle("on", pinned);
      bp.textContent = pinned ? "📌 pinned" : "📌";
      bp.title = pinned ? "Unpin lower bar (auto-fold)" : "Pin lower bar open";
    }
  }
  setWelcomeState(state) {
    this.ui.welcome = { ...this.ui.welcome, state };
    this.saveUi();
    this.applyWelcome();
  }
  applyWelcome(forceShow = false) {
    const bare = !this.visible().length && !this.notesHere().length && !this.isLiminal && !this.view.suite;
    const ws = this.ui.welcome ?? { state: "open", x: null, y: null, w: 660, h: null };
    const showCard = (ws.state === "open" && bare) || forceShow;
    const showPill = ws.state === "min" && bare && !forceShow;
    this.el.empty.style.opacity = showCard ? "1" : "0";
    this.el.empty.style.display = showCard ? "" : "none";
    this.el.empty.classList.toggle("on", showCard);
    const card = document.getElementById("welcomecard");
    if (card) {
      if (ws.x !== null && ws.y !== null) {
        card.classList.add("placed");
        card.style.left = `${Math.max(8, Math.min(ws.x, window.innerWidth - 260))}px`;
        card.style.top = `${Math.max(42, Math.min(ws.y, window.innerHeight - 100))}px`;
      } else {
        card.classList.remove("placed");
        card.style.left = "50%";
        card.style.top = "14%";
      }
      if (ws.w) card.style.width = `${Math.max(360, Math.min(ws.w, window.innerWidth - 24))}px`;
      card.style.height = ws.h ? `${Math.max(200, Math.min(ws.h, window.innerHeight - 100))}px` : "";
    }
    const pill = document.getElementById("welcome-pill");
    if (pill) pill.style.display = showPill ? "" : "none";
  }
  /** the sky everywhere: open (each view keeps its own split), folded up to a strip, or folded down out of sight */
  setSky(f) {
    this.ui.sky = f;
    this.saveUi();
    if (f === "open" && this.view.horizon < 0.05) this.view.horizon = 0.34;
    this.bgKey = "";
    this.layout();
    this.render();
    this.echo(f === "open" ? "sky open" : f === "up" ? "sky folded up \u2014 a strip you can open again" : "sky folded down \u2014 out of sight; \u2601 in the top bar brings it back");
  }
  /** the split actually drawn: a panel that lives in the sky (library, author) opens it regardless */
  effHorizon() {
    const panel = ["lib", "author"].some((k) => this.el[k]?.classList.contains("on"));
    return panel || this.ui.sky === "open" ? this.view.horizon : 0;
  }
  marq = null;
  rz = null;
  el = {
    sky: document.getElementById("sky"),
    skyHost: document.getElementById("sky-host"),
    ground: document.getElementById("ground"),
    gcanvas: document.getElementById("gcanvas"),
    groundHost: document.getElementById("ground-host"),
    app: document.getElementById("app"),
    draftbar: document.getElementById("draftbar"),
    insp: document.getElementById("insp"),
    inspBody: document.getElementById("insp-body"),
    inspBtn: document.getElementById("inspbtn"),
    lib: document.getElementById("lib"),
    libBody: document.getElementById("lib-body"),
    libBtn: document.getElementById("libbtn"),
    author: document.getElementById("author"),
    authorBody: document.getElementById("author-body"),
    zoomtag: document.getElementById("zoomtag"),
    horizon: document.getElementById("horizon"),
    hgrip: document.getElementById("hgrip"),
    wires: document.getElementById("wires"),
    tabs: document.getElementById("tabs"),
    omni: document.getElementById("omni"),
    ombox: document.getElementById("ombox"),
    echo: document.getElementById("echo"),
    sugg: document.getElementById("sugg"),
    selchip: document.getElementById("selchip"),
    hash: document.getElementById("hash"),
    hashwrap: document.getElementById("hashwrap"),
    tickno: document.getElementById("tickno"),
    clock: document.getElementById("clock"),
    ambient: document.getElementById("ambient"),
    empty: document.getElementById("emptyhint"),
    help: document.getElementById("help"),
    helpCard: document.getElementById("help-card"),
    options: document.getElementById("options"),
    optionsBody: document.getElementById("options-body"),
    gear: document.getElementById("gear"),
    wordmark: document.getElementById("wordmark"),
    marquee: document.getElementById("marquee"),
    suite: document.getElementById("suite"),
    suiteSurf: document.getElementById("suite-surf"),
    suiteMissing: document.getElementById("suite-missing"),
    suiteBtn: document.getElementById("suitebtn"),
    bridgeBtn: document.getElementById("bridgebtn"),
    vibemathBtn: document.getElementById("vibemathbtn"),
    studioBtn: document.getElementById("studiobtn"),
    coremapBtn: document.getElementById("coremapbtn"),
    wiremodeBtn: document.getElementById("wiremodebtn"),
    invBadge: document.getElementById("invbadge"),
    dock: document.getElementById("dock")
  };
  constructor() {
    this.levels = [{ kind: "root", engine: new Engine(this.store, graph({}, []), ROOM_FRAMES, ROOM_HOST) }];
    const loaded = this.load();
    this.mirrorKeys(true);
    this.settings.onChange(() => {
      this.mirrorKeys(false);
    });
    this.buildHelp();
    this.events();
    if (!loaded) this.safeTick();
    this.applyDockState();
    this.applyWiresMode();
    if (IS_BASE) this.applyBaseEdition();
    this.paintBg();
    this.layout();
    this.render();
    this.startClock();
    window.addEventListener("beforeunload", () => this.save());
    this.el.omni.focus();
  }
  applyBaseEdition() {
    this.el.app.classList.add("edition-base");
    const wm = document.getElementById("wordmark");
    if (wm) wm.textContent = "◇ EIDOLA · BASE ◇";
    const bb = document.getElementById("bridgebtn");
    if (bb) { bb.textContent = "⚡ connect"; bb.title = "Connect external runtimes, MCP servers, local Hermione & APIs"; }
    const wc = document.getElementById("welcomecard");
    if (wc) {
      wc.innerHTML = `<div class="wc-bar" data-wc-drag="1"><span class="eyebrow">◇ EIDOLA · BASE v0.6_ag · CLEAN EMPTY ROOM OVER CORE</span><span class="wc-acts"><button type="button" data-wc="min" title="Minimize welcome card">—</button><button type="button" data-wc="close" title="Dismiss welcome card (reopen in Options or type 'welcome')">✕</button></span></div>
        <h1>Start from an empty room.<br/>Every box is real.</h1>
        <p>The quiet, unprefilled foundation around <b>@eidola/core</b>. Draft loosely, write cross-core <code>council-expr/1</code> math (identical in TypeScript &amp; Python), wire honest seams, share self-booting Bazaar <code>.html</code> chips, or plug into MCP &amp; Hermione when you need more.</p>
        <div class="home-actions">
          <button class="tourlink" data-base="draft"><b>✎ Scratch / Draft</b><small>write anything · declare later</small></button>
          <button class="tourlink" data-base="formula"><b>ƒx Cross-Core Formula</b><small>a + x times y → expr/1</small></button>
          <button class="tourlink" data-base="import-chip"><b>⤓ Import Chip / Recipe</b><small>drop .html Bazaar or .json</small></button>
          <button class="tourlink" data-base="connect"><b>⚡ Connect Tissue</b><small>MCP · APIs · Hermione disk</small></button>
        </div>
        <div class="home-links"><button class="tourlink" data-suite="coremap">◈ Core &amp; Laws</button> · <button class="tourlink" data-base="bgnote">✎ bg note</button> · <button class="tourlink" data-base="import-sheet">📊 Import Excel/CSV</button> · <button class="tourlink" data-base="load-image">🖼 Image</button> · <button class="tourlink" data-base="library">▦ Library</button> · <button class="tourlink" data-base="demo-formula">Formula demo</button> · <button class="tourlink" data-base="bench">Workbench</button></div>
        <p class="home-help">Drag empty space to draw a box · Alt+double-click ground to write on background · Drop a Bazaar <code>.html</code> recipe or <code>.xlsx</code> sheet anywhere · Dragging/renaming never moves <code>graphHash</code> (<code>◇ still</code>).</p>
        <div class="wc-rz" data-wc-rz="1" title="Drag to resize"></div>`;
    }
  }
  // ------------------------------------------------------------ access
  get level() {
    return this.levels[this.levels.length - 1];
  }
  get isLiminal() {
    return this.level.kind === "liminal";
  }
  get graph() {
    const l = this.level;
    return l.kind === "root" ? l.engine.root : l.lim.graph;
  }
  get view() {
    return this.present.views[this.present.active];
  }
  unitOf(occ) {
    return this.store.unit(this.graph.panes[occ].unit);
  }
  valueStore() {
    return this.scratch ?? this.store;
  }
  pathOf(occ) {
    return [...this.levels.slice(1).map((l) => l.occ), occ].join("/");
  }
  valueAt(ep2) {
    const id2 = this.sigma[ep2];
    if (id2 === void 0) return void 0;
    try {
      return this.valueStore().blob(id2);
    } catch {
      return void 0;
    }
  }
  /**
   * A boundary is an ALIAS, not a copy: nothing is stored at `chip#sum` because the value
   * already lives at the interior producer. Follow it down to show what a chip is putting out.
   */
  epOf(unitId2, path, portName) {
    const u = this.store.unit(unitId2);
    if (!u.graph) return `${path}#${portName}`;
    const w = u.graph.wires.find((x) => x.to[0] === "@out" && x.to[1] === portName);
    if (!w || !u.graph.panes[w.from[0]]) return `${path}#${portName}`;
    return this.epOf(u.graph.panes[w.from[0]].unit, `${path}/${w.from[0]}`, w.from[1]);
  }
  /**
   * The IN-side twin of epOf. Nothing is stored at `chip#x` either; the value lands at the
   * interior consumer that `@in.x` feeds. Descending uses this to hand the draft the values it
   * actually receives out here, so you hear it in context rather than in a vacuum.
   */
  inValue(unitId2, path, portName) {
    const u = this.store.unit(unitId2);
    if (!u.graph) return this.valueAt(`${path}#${portName}`);
    for (const w of u.graph.wires) {
      if (w.from[0] !== "@in" || w.from[1] !== portName) continue;
      const inner = u.graph.panes[w.to[0]];
      if (!inner) continue;
      const v = this.inValue(inner.unit, `${path}/${w.to[0]}`, w.to[1]);
      if (v !== void 0) return v;
    }
    return void 0;
  }
  outValue(occ, portName) {
    const p = portName ?? outPorts(this.unitOf(occ))[0]?.name;
    if (!p) return void 0;
    return this.valueAt(this.epOf(this.graph.panes[occ].unit, this.pathOf(occ), p));
  }
  nameOf(occ) {
    return this.present.label[this.pathOf(occ)] ?? occ;
  }
  /** a source a person types into — number or text, read off its door and its port's shape */
  typedAs(occ) {
    const p = this.graph.panes[occ];
    if (!p) return null;
    const u = this.store.unit(p.unit);
    if (this.doorAt(u, this.pathOf(occ)) !== "typed") return null;
    return outPorts(u)[0]?.shape === "num" ? "number" : "text";
  }
  /** a source that is a hand on the room: press, send, toggle, slide — read off its door */
  widgetOf(occ) {
    const p = this.graph.panes[occ];
    if (!p) return null;
    const d = this.doorAt(this.store.unit(p.unit), this.pathOf(occ));
    return d === "press" || d === "send" || d === "toggle" || d === "slide" ? d : null;
  }
  /** an EVENT: queued for the next tick, journalled once. A stopped room ticks once now. */
  fire(occ, value) {
    const path = this.pathOf(occ);
    (this.pending[path] ??= []).push(value);
    if (this.widgetOf(occ) === "press") this.presses[path] = (this.presses[path] ?? 0) + 1;
    if (!this.running) {
      this.step();
      if (this.widgetOf(occ) === "press" && !this.pending[path]?.length && this.graph.wires.some((w) => w.from[0] === occ && this.unitOf(w.to[0]).cls === "effect")) this.step();
      this.render();
    }
    this.touch();
  }
  /** an event into any press/send source by full path (a surface that is not the ground, e.g. the board) */
  fireAt(path, value) {
    (this.pending[path] ??= []).push(value);
    this.presses[path] = (this.presses[path] ?? 0) + 1;
    if (!this.running) {
      this.step();
      this.render();
    }
    this.touch();
  }
  setLevelAt(path, value) {
    this.srcValues[path] = value;
    this.safeTick();
    this.refresh();
    this.touch();
  }
  /** a LEVEL set by hand (toggle, slider): held until it is set again */
  setLevel(occ, value) {
    this.srcValues[this.pathOf(occ)] = value;
    this.safeTick();
    this.refresh();
    this.touch();
  }
  renderWidget(occ, w) {
    const path = this.pathOf(occ), cfg = this.graph.panes[occ].config;
    if (w === "press") {
      const n = this.presses[path] ?? 0;
      return `<button class="wgt wbtn" data-press="${esc5(occ)}">press</button><div class="val-muted wcnt">${n ? `pressed \xD7${n}` : "not pressed yet"}</div>`;
    }
    if (w === "send")
      return `<input class="wgt wsend" data-send="${esc5(occ)}" placeholder="type, then Enter to send" spellcheck="false" autocomplete="off"/>`;
    if (w === "toggle") {
      const on = this.srcValues[path] === true;
      return `<button class="wgt wtog${on ? " on" : ""}" data-toggle="${esc5(occ)}">${on ? "\u25CF on" : "\u25CB off"}</button>`;
    }
    const c = cfg && typeof cfg === "object" && !Array.isArray(cfg) ? cfg : {};
    const lo = typeof c.min === "number" ? c.min : 0, hi = typeof c.max === "number" ? c.max : 100;
    const st = typeof c.step === "number" && c.step > 0 ? c.step : 1;
    const raw = this.srcValues[path], v = typeof raw === "number" ? raw : lo;
    return `<div class="val-num wval">${esc5(short(v))}</div><input type="range" class="wgt wslide" data-slide="${esc5(occ)}" min="${lo}" max="${hi}" step="${st}" value="${v}"/>`;
  }
  kindOf(occ) {
    const k = this.present.kind[this.pathOf(occ)];
    if (k) return k;
    const door = doorOf(this.unitOf(occ).powers);
    if (door && door !== "typed") return door;
    const named = this.present.unitLabel[this.graph.panes[occ].unit];
    if (named) return named;
    const u = this.unitOf(occ);
    if (u.cls === "container") return Object.keys(u.graph?.panes ?? {}).length ? "group" : "empty";
    return u.body && u.body["@"] === "prim/1" ? u.body.op.replace("core.", "") : u.cls;
  }
  /** membership of the active view, with systems auto-including everything */
  pv(occ) {
    const path = this.pathOf(occ), v = this.view;
    let m = v.members[path];
    if (!m && (v.showsAll || this.isLiminal)) {
      m = this.autoPlace(occ);
      v.members[path] = m;
    }
    return m ?? null;
  }
  curInst() {
    return Number(this.view.activeInst) || 1;
  }
  instMap() {
    const v = this.view;
    if (!v.instances || typeof v.instances !== "object") v.instances = { "1": "Main" };
    if (!v.instances["1"]) v.instances["1"] = "Main";
    for (const m of Object.values(v.members || {})) {
      const k = String(Number(m.inst) || 1);
      if (!v.instances[k]) v.instances[k] = `Instance ${k}`;
    }
    return v.instances;
  }
  inView(occ) {
    return this.pv(occ) !== null;
  }
  inInst(occ) {
    const m = this.pv(occ);
    if (!m) return false;
    if (this.view.showsAll || this.isLiminal) return true;
    return (Number(m.inst) || 1) === this.curInst();
  }
  visible() {
    return Object.keys(this.graph.panes).filter((o) => this.inInst(o) && !this.pv(o).tuck);
  }
  /** the readable name of a port: yours if you gave one, else the boundary's own */
  portName(occ, port2) {
    return this.present.portLabel?.[`${this.pathOf(occ)}/@${port2}`] ?? port2;
  }
  /** a literal on a port: a tucked `const` wired into it (see PaneView.tuck) */
  literalOf(occ, port2) {
    const w = this.wireInto(occ, port2);
    if (!w) return null;
    const lp = this.graph.panes[w.from[0]];
    if (!lp || !this.pv(w.from[0])?.tuck) return null;
    return { lit: w.from[0], value: lp.config ?? null };
  }
  /** first free ground spot that overlaps nothing already placed in this view instance */
  spotFor(w, h) {
    const ci = this.curInst();
    const taken = [
      ...Object.values(this.view.members).filter((m) => m.zone === "ground" && (this.view.showsAll || (Number(m.inst) || 1) === ci)),
      ...this.notesHere().filter((n) => (n.zone ?? "ground") === "ground").map((n) => ({ ...n, h: noteHeight(n) }))
    ];
    const W = Math.max(440, this.el.ground.clientWidth - 16);
    for (let y = 52; y < 5e3; y += 26)
      for (let x = 22; x + w < W; x += 26)
        if (!taken.some((m) => x < m.x + m.w + 18 && x + w + 18 > m.x && y < m.y + m.h + 16 && y + h + 16 > m.y))
          return { x, y, zone: "ground" };
    return { x: 22, y: 52, zone: "ground" };
  }
  autoPlace(occ) {
    const [w, h] = sizeFor(this.kindOf(occ));
    const s = this.spotFor(w, h);
    return { x: s.x, y: s.y, w, h, zone: "ground", lens: "auto", folded: false, inst: this.curInst() };
  }
  resolve(tok) {
    if (!tok) return null;
    const t = tok.toLowerCase();
    if (this.graph.panes[t]) return t;
    for (const o of Object.keys(this.graph.panes))
      if ((this.present.label[this.pathOf(o)] ?? "").toLowerCase() === t) return o;
    return null;
  }
  /** args, defaulting to the marked set (then focus) when none are typed */
  argsOrMarked(rest) {
    const named = rest.map((r) => this.resolve(r)).filter(Boolean);
    if (named.length) return named;
    if (this.marked.size) return [...this.marked];
    return this.focus ? [this.focus] : [];
  }
  // ------------------------------------------------------------ presentation follows paths
  // Everything a head keeps beside the graph (names, kinds, placements, typed values) is keyed
  // by PATH. When a path moves (wrap) the record must move with it, and when a path ends
  // (delete) it must end too — or the next pane to reuse the name inherits a ghost.
  pathRecords() {
    return [
      this.present.label,
      this.present.kind,
      this.present.inner,
      this.present.portLabel ??= {},
      this.srcValues,
      this.fetchStatus,
      ...Object.values(this.present.views).map((v) => v.members)
    ];
  }
  movePath(from, to) {
    for (const rec of this.pathRecords())
      for (const k of Object.keys(rec))
        if (k === from || k.startsWith(from + "/")) {
          rec[to + k.slice(from.length)] = rec[k];
          delete rec[k];
        }
    for (const v of Object.values(this.present.views))
      for (const n of v.notes ?? [])
        if (n.at && (n.at === from || n.at.startsWith(from + "/"))) n.at = to + n.at.slice(from.length);
  }
  dropPath(path) {
    for (const rec of this.pathRecords())
      for (const k of Object.keys(rec))
        if (k === path || k.startsWith(path + "/")) delete rec[k];
    for (const v of Object.values(this.present.views))
      if (v.notes) v.notes = v.notes.filter((n) => !(n.at && (n.at === path || n.at.startsWith(path + "/"))));
  }
  // ------------------------------------------------------------ undo
  snap() {
    return { graph: this.graph, present: JSON.stringify(this.present), src: { ...this.srcValues } };
  }
  /** did it push? A draft has no undo stack, and a build in progress (the tour) records one
   *  step for the whole of itself — so callers take back only what they actually pushed. */
  pushUndo() {
    if (this.isLiminal || this.quiet) return false;
    this.undoStack.push(this.undoBase ?? this.snap());
    this.undoBase = null;
    if (this.undoStack.length > 60) this.undoStack.shift();
    this.redoStack = [];
    return true;
  }
  quiet = 0;
  clockT = 0;
  undoBase = null;
  /**
   * Several edits, one undo step. Runs `fn` quietly and records the state from before it, if
   * anything changed. Nested batches fold into the outermost one.
   */
  batch(fn) {
    if (this.quiet || this.isLiminal) return fn();
    const before = this.snap();
    this.quiet++;
    let out;
    try {
      out = fn();
    } finally {
      this.quiet--;
    }
    if (before.graph !== this.graph || before.present !== JSON.stringify(this.present) || JSON.stringify(before.src) !== JSON.stringify(this.srcValues)) {
      this.undoStack.push(before);
      if (this.undoStack.length > 60) this.undoStack.shift();
      this.redoStack = [];
    }
    return out;
  }
  undo() {
    if (this.isLiminal) return this.say("come up first", "no");
    const s = this.undoStack.pop();
    if (!s) return this.echo("nothing to undo");
    const now = this.snap(), nm = this.stepName(s, now), act = this.present.active;
    this.redoStack.push(now);
    this.restoreSnap(s);
    this.stayIn(act);
    this.echo(`undo — took back: ${nm}`);
  }
  redo() {
    if (this.isLiminal) return this.say("come up first", "no");
    const s = this.redoStack.pop();
    if (!s) return this.echo("nothing to redo");
    const now = this.snap(), nm = this.stepName(now, s), act = this.present.active;
    this.undoStack.push(now);
    this.restoreSnap(s);
    this.stayIn(act);
    this.echo(`redo — ${nm}`);
  }
  /** v3: undo restores content and names, not where you are standing (presentation of place) */
  stayIn(act) {
    if (this.present.views[act] && this.present.active !== act) {
      this.present.active = act;
      this.layout();
      this.render();
    }
  }
  /** v3: a plain name for one undo step, read off the two snapshots on either side of it */
  stepName(a, b) {
    try {
      const pa = a.graph.panes, pb = b.graph.panes;
      let la = {}, lb = {};
      try {
        la = JSON.parse(a.present).label ?? {};
      } catch {
      }
      try {
        lb = JSON.parse(b.present).label ?? {};
      } catch {
      }
      const nm = (o, L) => L[o] ?? L[o.split("/")[0]] ?? o;
      const list = (xs, L) => xs.length > 2 ? `${nm(xs[0], L)} and ${xs.length - 1} more` : xs.map((o) => nm(o, L)).join(", ");
      const add = Object.keys(pb).filter((o) => !(o in pa)), rem = Object.keys(pa).filter((o) => !(o in pb));
      if (add.length && rem.length) return `changed ${list(rem, la)} into ${list(add, lb)}`;
      if (add.length) return `made ${list(add, lb)}`;
      if (rem.length) return `removed ${list(rem, la)}`;
      const ch = Object.keys(pb).filter((o) => pa[o].unit !== pb[o].unit || JSON.stringify(pa[o].config) !== JSON.stringify(pb[o].config));
      if (ch.length) return `changed ${list(ch, lb)}`;
      if (JSON.stringify(a.graph.wires) !== JSON.stringify(b.graph.wires)) return "rewired the room";
      const ks = [.../* @__PURE__ */ new Set([...Object.keys(a.src ?? {}), ...Object.keys(b.src ?? {})])].filter((k) => JSON.stringify(a.src[k]) !== JSON.stringify(b.src[k]));
      if (ks.length) return `changed the words of ${list([...new Set(ks.map((k) => k.split("/")[0]))], lb)}`;
      const rn = Object.keys(lb).filter((k) => la[k] !== lb[k]);
      if (rn.length) return la[rn[0]] ? `renamed ${la[rn[0]]} → ${lb[rn[0]]}` : `named ${lb[rn[0]]}`;
      return "a layout change";
    } catch {
      return "a change";
    }
  }
  /** v3: did this step touch that occurrence? (per-card history) */
  stepTouches(a, b, occ) {
    const pa = a.graph.panes[occ], pb = b.graph.panes[occ];
    if (!!pa !== !!pb) return true;
    if (pa && pb && (pa.unit !== pb.unit || JSON.stringify(pa.config) !== JSON.stringify(pb.config))) return true;
    const pre = this.pathOf(occ);
    for (const k of new Set([...Object.keys(a.src ?? {}), ...Object.keys(b.src ?? {})])) if ((k === pre || k.startsWith(pre + "/")) && JSON.stringify(a.src[k]) !== JSON.stringify(b.src[k])) return true;
    try {
      if ((JSON.parse(a.present).label ?? {})[pre] !== (JSON.parse(b.present).label ?? {})[pre]) return true;
    } catch {
    }
    return false;
  }
  restoreSnap(s) {
    const l = this.levels[0];
    l.engine.root = s.graph;
    l.engine.validate();
    this.present = JSON.parse(s.present);
    this.srcValues = { ...s.src };
    this.marked.clear();
    this.focus = null;
    this.resurrectMemory();
    this.gcMemory();
    this.tick();
    this.layout();
    this.render();
  }
  // ------------------------------------------------------------ memory belongs to living panes
  // A log is history at an address. When the pane bound to it is gone, its history goes too —
  // or the next pane at that address inherits a ghost (a counter that starts at 8), and the
  // address has to be dodged with a suffix, which made the hash depend on history. Ended logs
  // are kept aside for this session only, so undo and redo can bring a pane back WITH its
  // history; a new pane never resurrects anything.
  graveyard = /* @__PURE__ */ new Map();
  boundMem() {
    const e = this.levels[0].engine;
    const out = /* @__PURE__ */ new Set();
    const walk = (g, at) => {
      for (const occ of Object.keys(g.panes)) {
        const p = g.panes[occ], path = at ? `${at}/${occ}` : occ;
        const a = e.memAddress(path, p.mem);
        if (a) out.add(a);
        const u = this.store.unit(p.unit);
        if (u.graph) walk(u.graph, path);
      }
    };
    walk(e.root, "");
    return out;
  }
  gcMemory() {
    const live = this.boundMem(), P4 = this.store.persist;
    for (const a of P4.memAddrs()) if (!live.has(a)) {
      this.graveyard.set(a, P4.readMem(a));
      P4.dropMem(a);
    }
  }
  resurrectMemory() {
    const P4 = this.store.persist;
    for (const a of this.boundMem()) {
      const g = this.graveyard.get(a);
      if (g && !P4.readMem(a).length) {
        for (const id2 of g) P4.appendMem(a, id2);
        this.graveyard.delete(a);
      }
    }
  }
  // ------------------------------------------------------------ edit
  /**
   * Every graph change goes through here — and every one of them can be refused. A body is
   * something a person wrote, so it will throw; when it does, the change is rolled back and
   * reported. A bad node must never take the room down with it.
   */
  edit(fn, what) {
    const l = this.level;
    const isRoot = l.kind === "root";
    const before = isRoot ? l.engine.root : l.lim.graph;
    const restore = () => {
      if (isRoot) {
        l.engine.root = before;
        l.engine.validate();
      } else {
        l.lim.graph = before;
      }
    };
    const pushed = this.pushUndo();
    if (isRoot) l.engine.root = fn(before);
    else l.lim.graph = fn(before);
    try {
      if (isRoot) l.engine.validate();
      this.tick();
      if (isRoot) this.gcMemory();
    } catch (e) {
      restore();
      if (pushed) this.undoStack.pop();
      try {
        this.tick();
      } catch {
      }
      this.say(e.message, "no");
      this.render();
      return false;
    }
    this.render();
    this.touch();
    if (what) this.say(what, "ok");
    return true;
  }
  /** a tick that cannot take the page down. Used anywhere a throw would be fatal. */
  safeTick() {
    try {
      this.tick();
      return true;
    } catch (e) {
      this.running = false;
      this.say(`${e.message} \u2014 stopped`, "no");
      return false;
    }
  }
  freshOcc(type) {
    const base = (type || "n").toLowerCase().replace(/[^a-z0-9]/g, "") || "n";
    let i = 1;
    while (this.graph.panes[`${base}${i}`]) i++;
    return `${base}${i}`;
  }
  addPane(unitId2, kind2, at, config) {
    const occ = this.freshOcc(kind2);
    this.dropPath(this.pathOf(occ));
    const u = this.store.unit(unitId2);
    const p = pane(unitId2, {
      mem: u.powers.some((x) => x.startsWith("mem:")) ? this.memFor(occ) : void 0,
      pinned: u.cls === "effect",
      config
    });
    const ps = this.pendingSize;
    this.pendingSize = null;
    const [w, h] = ps ? [ps.w, ps.h] : sizeFor(kind2);
    const spot = at ?? this.freeSpot(w, h);
    this.view.members[this.pathOf(occ)] = { x: spot.x, y: spot.y, w, h, zone: spot.zone, lens: "auto", folded: false, inst: this.curInst() };
    if (u.cls === "source") this.present.kind[this.pathOf(occ)] = kind2;
    if (!this.edit((g) => graph({ ...g.panes, [occ]: p }, g.wires), occ)) return null;
    this.focus = occ;
    this.marked.clear();
    return occ;
  }
  /**
   * A memory address for a new pane. It is content, so it must not depend on history: the
   * occurrence name, and only if a log already lives there (a deleted pane of the same name)
   * a suffix, so the new pane never inherits a ghost's memory. The kernel scopes it by the
   * enclosing occurrence, so copies of one unit never share it.
   */
  memFor(occ) {
    const prefix = this.levels.slice(1).map((l) => l.occ).join("/");
    const used = (m2) => this.store.persist.readMem(prefix ? `${prefix}/${m2}` : m2).length > 0 || Object.values(this.graph.panes).some((p) => p.mem === m2);
    let m = occ, i = 1;
    while (used(m)) m = `${occ}.${++i}`;
    return m;
  }
  /** as spotFor, but a showsAll view first places everything it displays */
  freeSpot(w, h) {
    if (this.view.showsAll) for (const o of Object.keys(this.graph.panes)) this.pv(o);
    return this.spotFor(w, h);
  }
  /** an undeclared writable DRAFT pane: write anything freely; Core only checks when you Declare (and you can still Force it). */
  empty(at, initialText = "") {
    const u = this.store.putDraft(container([], graph({}, [])));
    this.pendingSize ??= { w: 248, h: 152 };
    const occ = this.addPane(u, "draft", at, { "@": "scratch/1", text: String(initialText ?? ""), err: null });
    if (occ) this.say(`${occ} — undeclared draft. Write anything freely; click declare when ready (or force it).`, "wait");
    return occ;
  }
  isScratchDraft(occ) {
    const p = this.graph.panes[occ];
    if (!p || !Store.isDraft(p.unit)) return false;
    const u = this.store.unit(p.unit);
    return u.cls === "container" && !Object.keys(u.graph?.panes ?? {}).length && isMap(p.config) && p.config["@"] === "scratch/1";
  }
  scratchHint(raw) {
    const txt = String(raw ?? "").trim();
    if (!txt) return "empty · write anything";
    if (/^[\[{]/.test(txt)) {
      try {
        JSON.parse(txt);
        return "looks like valid json";
      } catch {
        return "rough json (checked on declare)";
      }
    }
    const p = parseInformalFormula(txt);
    if (p.isNum) return `number (${p.numVal})`;
    if (p.hasOp) return p.err ? "rough formula (checked on declare)" : `formula (${p.vars.join(", ") || "const"})`;
    return `${txt.length} chars · text`;
  }
  declareScratch(occ, force = false) {
    const p = this.graph.panes[occ];
    if (!p || !this.isScratchDraft(occ)) return false;
    const txt = String(p.config?.text ?? "").trim();
    const path = this.pathOf(occ);
    const disagree = (msg) => {
      p.config = { ...p.config, text: p.config?.text ?? "", err: msg };
      const m = this.pv(occ);
      if (m) m.h = Math.max(m.h, 212);
      this.render();
      this.touch();
      this.say(`${this.nameOf(occ)} — Core disagrees: ${msg} (fix or click force declare)`, "no");
      return false;
    };
    if (!txt) {
      const sealed = this.store.declare(p.unit);
      const ok = this.edit((g) => graph({ ...g.panes, [occ]: { ...g.panes[occ], unit: sealed, config: null } }, g.wires), `declared empty block ${this.nameOf(occ)}`);
      if (ok) this.render();
      return ok;
    }
    if (force) {
      let val = txt;
      if (/^[\[{]/.test(txt)) {
        try {
          val = JSON.parse(txt);
        } catch {
          val = txt;
        }
      }
      const a = STARTER.find((x) => x.id === "const");
      const uid = putLib(this.store, a);
      this.present.unitLabel[uid] = a.id;
      const ok = this.edit((g) => graph({ ...g.panes, [occ]: { ...g.panes[occ], unit: uid, config: val } }, g.wires), `⚡ force-declared ${this.nameOf(occ)} as sealed const (${uid.slice(5, 13)}…)`);
      if (ok) {
        this.present.kind[path] = "const";
        this.render();
      }
      return ok;
    }
    if (/^[\[{]/.test(txt)) {
      try {
        const val = JSON.parse(txt);
        const a = STARTER.find((x) => x.id === "const");
        const uid = putLib(this.store, a);
        this.present.unitLabel[uid] = a.id;
        const ok = this.edit((g) => graph({ ...g.panes, [occ]: { ...g.panes[occ], unit: uid, config: val } }, g.wires), `declared ${this.nameOf(occ)} as json const`);
        if (ok) {
          this.present.kind[path] = "const";
          if (this.pv(occ)) this.pv(occ).lens = Array.isArray(val) ? "rows" : "json";
          this.render();
        }
        return ok;
      } catch (e) {
        return disagree(`invalid JSON (${e?.message || "syntax error"})`);
      }
    }
    const parsed = parseInformalFormula(txt);
    if (parsed.isNum) {
      const a = STARTER.find((x) => x.id === "number");
      const uid = putLib(this.store, a);
      this.present.unitLabel[uid] = a.id;
      this.srcValues[path] = parsed.numVal;
      const ok = this.edit((g) => graph({ ...g.panes, [occ]: { ...g.panes[occ], unit: uid, config: null } }, g.wires), `declared ${this.nameOf(occ)} = ${parsed.numVal}`);
      if (ok) {
        this.present.kind[path] = "number";
        this.safeTick();
        this.render();
      }
      return ok;
    }
    if (parsed.hasOp) {
      if (parsed.err) return disagree(parsed.err);
      try {
        const unit = compileFormulaUnit(txt, parsed.vars);
        const uid = this.store.putUnit(unit);
        this.present.unitLabel[uid] = "formula";
        const ok = this.edit((g) => graph({ ...g.panes, [occ]: { ...g.panes[occ], unit: uid, config: null } }, g.wires), `declared formula ${this.nameOf(occ)} (${parsed.vars.join(", ") || "const"})`);
        if (ok) {
          this.present.kind[path] = "formula";
          const m = this.pv(occ);
          if (m) m.h = Math.max(m.h, 118, 56 + parsed.vars.length * 18);
          this.safeTick();
          this.render();
        }
        return ok;
      } catch (e) {
        return disagree(e?.message || String(e));
      }
    }
    const a = STARTER.find((x) => x.id === "text");
    const uid = putLib(this.store, a);
    this.present.unitLabel[uid] = a.id;
    this.srcValues[path] = txt;
    const ok = this.edit((g) => graph({ ...g.panes, [occ]: { ...g.panes[occ], unit: uid, config: null } }, g.wires), `declared ${this.nameOf(occ)} as text`);
    if (ok) {
      this.present.kind[path] = "text";
      this.safeTick();
      this.render();
    }
    return ok;
  }
  /** put an authored unit into a pane (from the library) */
  fromLibrary(a, at, value, config) {
    const uid = putLib(this.store, a);
    this.present.unitLabel[uid] = a.id;
    const occ = this.addPane(uid, a.id, at, config);
    if (occ && value !== void 0) this.srcValues[this.pathOf(occ)] = value;
    if (occ) {
      this.safeTick();
      this.render();
    }
    return occ;
  }
  /**
   * A constant: a fixed value held in the pane's config. Config is content, so unlike a number
   * you type (novelty, journalled at a source) it is part of the hash — and it travels with a
   * unit when that unit is declared and placed again somewhere else.
   */
  constant(value, at) {
    const a = STARTER.find((x) => x.id === "const");
    const uid = putLib(this.store, a);
    this.present.unitLabel[uid] = a.id;
    const occ = this.addPane(uid, a.id, at, value);
    if (!occ) return null;
    this.say(`${occ} = ${short(value)} \u2014 a constant, so it is part of the hash`, "ok");
    return occ;
  }
  source(kind2, value, at) {
    const a = STARTER.find((x) => x.id === kind2);
    if (!a) {
      this.say(`no \u201C${kind2}\u201D in the library`, "no");
      return null;
    }
    return this.fromLibrary(a, at, value);
  }
  op(prim, args, at) {
    this.batch(() => this.op_(prim, args, at));
  }
  op_(prim, args, at) {
    const a = STARTER.find((x) => x.id === prim);
    if (!a) return this.say(`no \u201C${prim}\u201D in the library`, "no");
    const words = args.filter((w) => !this.resolve(w)), panes = args.filter((w) => this.resolve(w));
    const config = a.configFrom && words.length ? a.configFrom(words) : void 0;
    if (a.cls === "source") {
      const c = config;
      const start = a.id === "toggle" ? false : a.id === "slider" ? typeof c?.min === "number" ? c.min : 0 : void 0;
      this.fromLibrary(a, at, start, config);
      return;
    }
    const from = this.argsOrMarked(panes);
    const uid = putLib(this.store, a);
    this.present.unitLabel[uid] = a.id;
    const occ = this.addPane(uid, a.id, at, config);
    if (!occ) return;
    const ins = inPorts(this.unitOf(occ));
    let n = 0;
    from.slice(0, ins.length).forEach((f, i) => {
      const fp = outPorts(this.unitOf(f))[0]?.name;
      if (!fp) return;
      const ok = this.edit((g) => graph(g.panes, [...g.wires, wire([f, fp], [occ, ins[i].name])]), "");
      if (ok) n++;
    });
    if (n) {
      this.safeTick();
      this.render();
      this.say(`${this.nameOf(occ)} \u2190 ${from.slice(0, n).map((f) => this.nameOf(f)).join(", ")}`, "ok");
    } else if (config !== void 0) {
      this.safeTick();
      this.render();
      this.say(`${this.nameOf(occ)} \u2014 config ${short(config)}`, "ok");
    }
  }
  // ---------------------------------------------------------------- routing
  // A port with nothing in it is not broken — absence is a member of the set, so an unwired
  // input simply reads as absent. Nothing here refuses: a taken port is REPLACED, and a unit
  // with no room left offers to chain rather than saying no. Presets, never walls.
  /** "num1" | "num1.out" -> [occ, port] */
  endpoint(tok, dir) {
    const dot = tok.lastIndexOf(".");
    const name = dot > 0 ? tok.slice(0, dot) : tok;
    const want = dot > 0 ? tok.slice(dot + 1) : null;
    const occ = this.resolve(name);
    if (!occ) return null;
    const ps = dir === "in" ? inPorts(this.unitOf(occ)) : outPorts(this.unitOf(occ));
    if (want) {
      const p = ps.find((x) => x.name === want);
      return p ? [occ, p.name] : null;
    }
    return ps[0] ? [occ, ps[0].name] : null;
  }
  wireInto(occ, port2) {
    return this.graph.wires.find((w) => w.to[0] === occ && w.to[1] === port2);
  }
  /** a port with only a typed literal on it counts as free: wiring something there replaces the literal */
  freeIns(occ) {
    return inPorts(this.unitOf(occ)).filter((p) => !this.wireInto(occ, p.name) || this.literalOf(occ, p.name));
  }
  /** connect, replacing whatever already fed that port */
  connect(from, to) {
    const old = this.literalOf(to[0], to[1]);
    const drop = old && old.lit !== from[0] && this.graph.wires.filter((w) => w.from[0] === old.lit).length === 1 ? old.lit : null;
    const ok = this.edit((g) => {
      const wires = [...g.wires.filter((w) => !(w.to[0] === to[0] && w.to[1] === to[1])), wire(from, to)];
      if (!drop) return graph(g.panes, wires);
      const panes = { ...g.panes };
      delete panes[drop];
      return graph(panes, wires);
    }, `${this.nameOf(from[0])} \u2192 ${this.nameOf(to[0])}.${to[1]}`);
    if (ok && drop) this.dropPath(this.pathOf(drop));
    return ok;
  }
  // ---------------------------------------------------------------- literals on ports
  /** what a person types onto a port: JSON if it is JSON (5, true, [1,2], "hi"), else the words as they are */
  parseLiteral(t) {
    const s = t.trim();
    if (s === "") return void 0;
    try {
      return JSON.parse(s);
    } catch {
      return s.replace(/^["']|["']$/g, "");
    }
  }
  /**
   * A value typed straight onto an input port. It is not a new kind of thing: it is a `const`
   * pane, wired, which the room draws as a value on the port. So it is content (it moves the
   * hash), it is in the dump, and the workshop (systems, inspect) shows it as the pane it is.
   * Empty text takes it off again.
   */
  setLiteral(occ, port2, text) {
    const value = this.parseLiteral(text);
    const cur = this.literalOf(occ, port2);
    if (value === void 0) {
      if (cur) this.del([cur.lit]);
      return;
    }
    if (cur) {
      if (JSON.stringify(cur.value) === JSON.stringify(value)) return;
      this.edit((g) => graph({ ...g.panes, [cur.lit]: { ...g.panes[cur.lit], config: value } }, g.wires), `${this.nameOf(occ)}.${port2} = ${short(value)}`);
      this.render();
      return;
    }
    const m = this.pv(occ);
    if (!m) return;
    const a = STARTER.find((x) => x.id === "const");
    const uid = putLib(this.store, a);
    this.present.unitLabel[uid] = a.id;
    this.batch(() => {
      const lit = this.addPane(uid, "const", { x: m.x, y: m.y, zone: m.zone }, value);
      if (!lit) return;
      this.pv(lit).tuck = true;
      this.connect([lit, "out"], [occ, port2]);
      this.focus = occ;
    });
    this.render();
    this.echo(`${this.nameOf(occ)}.${port2} = ${short(value)} \u2014 a constant wired in; the workbench shows it as a pane`);
  }
  /** the little field that opens on a port */
  litEdit = null;
  openLiteral(occ, port2, at) {
    this.closeLiteral();
    this.litEdit = { occ, port: port2 };
    const cur = this.literalOf(occ, port2);
    const inp = document.createElement("input");
    inp.className = "litin";
    inp.id = "litin";
    inp.value = cur ? typeof cur.value === "string" ? cur.value : JSON.stringify(cur.value) : "";
    inp.placeholder = `${this.portName(occ, port2)} =`;
    inp.style.left = `${Math.min(at.x + 8, window.innerWidth - 200)}px`;
    inp.style.top = `${at.y - 11}px`;
    document.getElementById("app").appendChild(inp);
    inp.focus();
    inp.select();
    inp.addEventListener("keydown", (ev) => {
      ev.stopPropagation();
      if (ev.key === "Enter") {
        const t = inp.value;
        this.closeLiteral();
        this.setLiteral(occ, port2, t);
      } else if (ev.key === "Escape") this.closeLiteral();
    });
    inp.addEventListener("blur", () => setTimeout(() => this.closeLiteral(), 80));
  }
  closeLiteral() {
    document.getElementById("litin")?.remove();
    this.litEdit = null;
  }
  route(a, b) {
    const src = this.endpoint(a, "out");
    if (!src) return this.say(`no output on \u201C${a}\u201D`, "no");
    const dot = b.lastIndexOf(".");
    const to = this.resolve(dot > 0 ? b.slice(0, dot) : b);
    if (!to) return this.say(`no \u201C${b}\u201D`, "no");
    const ins = inPorts(this.unitOf(to));
    if (!ins.length) return this.say(`${this.nameOf(to)} takes no input`, "no");
    if (dot > 0) {
      const want = b.slice(dot + 1);
      const p = ins.find((x) => x.name === want);
      if (!p) return this.say(`${this.nameOf(to)} has no port \u201C${want}\u201D (${ins.map((x) => x.name).join(", ")})`, "no");
      this.connect(src, [to, p.name]);
      return;
    }
    const free = this.freeIns(to);
    if (free.length) {
      this.connect(src, [to, free[0].name]);
      return;
    }
    this.chainOrPick(src, to);
  }
  /** every in-port is taken. Chain a second op of the same kind, or replace a port. */
  chainOrPick(src, to) {
    const u = this.unitOf(to);
    const ins = inPorts(u);
    if (ins.length === 2 && outPorts(u).length === 1) {
      const m = this.pv(to);
      const at = m ? { x: m.x + m.w + 26, y: m.y, zone: m.zone } : void 0;
      const occ = this.addPane(this.graph.panes[to].unit, this.kindOf(to), at);
      if (!occ) return;
      const nIns = inPorts(this.unitOf(occ));
      const tOut = outPorts(u)[0].name;
      this.connect([to, tOut], [occ, nIns[0].name]);
      this.connect(src, [occ, nIns[1].name]);
      this.say(`${this.nameOf(to)} was full \u2014 chained ${this.nameOf(occ)}. Or open it and declare a third port.`, "ok");
      return;
    }
    this.pickPort(src, to);
  }
  /** a small menu of ports, so an ambiguous drop is a choice and not a guess */
  pickPort(src, to, at) {
    const ins = inPorts(this.unitOf(to));
    const el = document.createElement("div");
    el.className = "menu";
    el.innerHTML = `<div class="mh">${esc5(this.nameOf(src[0]))} \u2192 ${esc5(this.nameOf(to))}</div>` + ins.map((p2) => {
      const w = this.wireInto(to, p2.name);
      return `<button data-p="${esc5(p2.name)}"><span class="g">${w ? "\u21BB" : "\u2192"}</span>${esc5(p2.name)}<span style="margin-left:auto;color:var(--ink4);font-size:10px">${esc5(p2.shape)}${w ? " \xB7 replaces " + esc5(this.nameOf(w.from[0])) : ""}</span></button>`;
    }).join("");
    el.addEventListener("click", (ev) => {
      const b = ev.target.closest("button");
      if (!b) return;
      this.closeMenu();
      this.connect(src, [to, b.dataset.p]);
    });
    const m = this.pv(to);
    const p = at ?? (m ? { x: 0, y: 0 } : { x: 0, y: 0 });
    if (!at && m) {
      const [sx, sy] = this.toScreen(m.zone, m.x + m.w, m.y);
      p.x = sx + 6;
      p.y = sy;
    }
    this.closeMenu();
    this.placeMenu(el, p.x, p.y);
  }
  unroute(a, b) {
    const from = this.resolve(a);
    const dot = b.lastIndexOf(".");
    const to = this.resolve(dot > 0 ? b.slice(0, dot) : b);
    const port2 = dot > 0 ? b.slice(dot + 1) : null;
    if (!from || !to) return this.say("need two names", "no");
    this.edit(
      (g) => graph(g.panes, g.wires.filter((w) => !(w.from[0] === from && w.to[0] === to && (!port2 || w.to[1] === port2)))),
      `${this.nameOf(from)} \u2715 ${this.nameOf(to)}`
    );
  }
  del(targets) {
    const occs = this.argsOrMarked(targets);
    if (!occs.length) return this.say("nothing marked", "no");
    const set = new Set(occs);
    const names = occs.map((o) => this.nameOf(o));
    if (this.focus && set.has(this.focus)) this.focus = null;
    const saved = { present: JSON.stringify(this.present), src: { ...this.srcValues } };
    const pushed = this.pushUndo();
    const depth = this.undoStack.length;
    for (const o of occs) {
      this.marked.delete(o);
      this.dropPath(this.pathOf(o));
    }
    const ok = this.edit((g) => {
      const panes = {};
      for (const k of Object.keys(g.panes)) if (!set.has(k)) panes[k] = g.panes[k];
      return graph(panes, g.wires.filter((w) => !set.has(w.from[0]) && !set.has(w.to[0])));
    }, `\u2212 ${names.join(", ")}`);
    if (this.undoStack.length > depth) this.undoStack.splice(depth, 1);
    if (!ok) {
      this.present = JSON.parse(saved.present);
      this.srcValues = saved.src;
      if (pushed) this.undoStack.pop();
      this.render();
    }
  }
  // ---- gauge acts: no coloured message, only a grey echo
  rename(a, name) {
    const occ = this.resolve(a);
    if (!occ) return this.say(`no \u201C${a}\u201D`, "no");
    if (!name) return this.say("name it what?", "no");
    const low = name.toLowerCase();
    const clash = Object.keys(this.graph.panes).find((o) => o !== occ && (o.toLowerCase() === low || (this.present.label[this.pathOf(o)] ?? "").toLowerCase() === low));
    if (clash) return this.say(`\u201C${name}\u201D already points at ${clash} \u2014 pick another name`, "no");
    this.pushUndo();
    this.present.label[this.pathOf(occ)] = name;
    this.render();
    this.echo(`name ${occ} ${name}`);
  }
  setLens(a, id2) {
    const occs = a ? [this.resolve(a)].filter(Boolean) : this.argsOrMarked([]);
    if (!occs.length) return this.say("nothing marked", "no");
    this.pushUndo();
    for (const o of occs) {
      const m = this.pv(o);
      if (m) m.lens = id2;
    }
    this.render();
    this.echo(`lens ${occs.map((o) => this.nameOf(o)).join(" ")} ${id2}`);
  }
  fold(targets) {
    const occs = this.argsOrMarked(targets);
    if (!occs.length) return;
    this.pushUndo();
    for (const o of occs) {
      const m = this.pv(o);
      if (m) m.folded = !m.folded;
    }
    this.safeTick();
    this.render();
    this.echo(`fold ${occs.map((o) => this.nameOf(o)).join(" ")}`);
  }
  toZone(targets, zone) {
    const occs = this.argsOrMarked(targets);
    if (!occs.length) return;
    this.pushUndo();
    let i = 0;
    for (const o of occs) {
      const m = this.pv(o);
      if (!m) continue;
      m.zone = zone;
      m.x = 22 + i % 5 * (m.w + 18);
      m.y = 14 + Math.floor(i / 5) * (m.h + 16);
      i++;
    }
    if (zone === "sky" && this.view.horizon < 0.24) this.view.horizon = 0.34;
    if (zone === "sky" && this.ui.sky !== "open") {
      this.ui.sky = "open";
      this.saveUi();
    }
    this.layout();
    this.safeTick();
    this.render();
    this.echo(`${zone} ${occs.map((o) => this.nameOf(o)).join(" ")}`);
  }
  grid(targets) {
    const occs = this.argsOrMarked(targets);
    if (occs.length < 2) return this.say("mark a few panes first", "no");
    this.pushUndo();
    const ms = occs.map((o) => this.pv(o)).filter(Boolean);
    const zone = ms[0].zone;
    const w = Math.max(...ms.map((m) => m.w)), h = Math.max(...ms.map((m) => m.h));
    const x0 = Math.min(...ms.map((m) => m.x)), y0 = Math.min(...ms.map((m) => m.y));
    const cols = Math.max(1, Math.round(Math.sqrt(ms.length)));
    ms.forEach((m, i) => {
      m.zone = zone;
      m.w = w;
      m.h = h;
      m.x = x0 + i % cols * (w + 20);
      m.y = y0 + Math.floor(i / cols) * (h + 18);
    });
    this.render();
    this.echo(`grid ${occs.map((o) => this.nameOf(o)).join(" ")}`);
  }
  /** Topological DAG auto-layout: places panes left-to-right by dataflow depth, ignoring delay feedback edges. */
  tidyDag(targets) {
    const occs = targets?.length ? this.argsOrMarked(targets) : this.visible();
    if (occs.length < 2) return this.say("need at least 2 panes to tidy flow", "no");
    this.pushUndo();
    const set = new Set(occs);
    const isDelay = (o) => {
      try {
        return this.unitOf(o).cls === "delay";
      } catch {
        return false;
      }
    };
    const inDeps = new Map(occs.map((o) => [o, []]));
    for (const w of this.graph.wires) {
      if (!set.has(w.from[0]) || !set.has(w.to[0]) || w.from[0] === w.to[0]) continue;
      if (isDelay(w.to[0])) continue;
      inDeps.get(w.to[0]).push(w.from[0]);
    }
    const rank = new Map();
    const visiting = new Set();
    const depth = (o) => {
      if (rank.has(o)) return rank.get(o);
      if (visiting.has(o)) return 0;
      visiting.add(o);
      let d = 0;
      for (const p of inDeps.get(o) ?? []) d = Math.max(d, depth(p) + 1);
      visiting.delete(o);
      rank.set(o, d);
      return d;
    };
    for (const o of occs) depth(o);
    const cols = new Map();
    for (const o of occs) {
      const r = rank.get(o) ?? 0;
      (cols.get(r) ?? cols.set(r, []).get(r)).push(o);
    }
    const others = this.visible().filter((o) => !set.has(o)).map((o) => this.pv(o)).filter(Boolean);
    const startY = others.length ? Math.max(...others.map((m) => m.y + m.h)) + 36 : 32;
    const ranks = [...cols.keys()].sort((a, b) => a - b);
    let x = 28;
    for (const r of ranks) {
      const list = cols.get(r);
      let y = startY, maxW = 180;
      for (const o of list) {
        const m = this.pv(o);
        if (!m) continue;
        m.zone = "ground";
        m.x = x;
        m.y = y;
        y += m.h + 24;
        maxW = Math.max(maxW, m.w);
      }
      x += maxW + 76;
    }
    this.render();
    this.touch();
    this.echo(`tidy flow — arranged ${occs.length} panes across ${ranks.length} column${ranks.length === 1 ? "" : "s"}`);
  }
  pin(targets) {
    const occs = this.argsOrMarked(targets);
    if (!occs.length) return;
    const on = !this.graph.panes[occs[0]].pinned;
    this.edit((g) => {
      const panes = { ...g.panes };
      for (const o of occs) panes[o] = { ...panes[o], pinned: on };
      return graph(panes, g.wires);
    }, `${occs.map((o) => this.nameOf(o)).join(", ")} ${on ? "pinned" : "unpinned"}`);
  }
  // ------------------------------------------------------------ composition & depth
  wrap(targets) {
    if (this.isLiminal) return this.say("declare this draft first", "no");
    const occs = this.argsOrMarked(targets);
    if (occs.length < 1) return this.say("mark some panes first", "no");
    const name = this.freshOcc("container");
    let out;
    try {
      out = collapse(this.graph, occs, this.store, name, void 0, { draft: true });
    } catch (e) {
      return this.say(e.message, "no");
    }
    const first = this.pv(occs[0]);
    const elsewhere = [];
    for (const v of Object.values(this.present.views)) {
      if (v === this.view || v.showsAll) continue;
      const m = occs.map((o) => v.members[this.pathOf(o)]).find(Boolean);
      if (m) elsewhere.push([v, m]);
    }
    const newOcc = Object.keys(out.graph.panes).find((k) => !(k in this.graph.panes));
    const saved = { present: JSON.stringify(this.present), src: { ...this.srcValues } };
    const pushed = this.pushUndo();
    const depth = this.undoStack.length;
    this.present.unitLabel[out.unit] = name;
    const [w, h] = sizeFor("container");
    this.view.members[this.pathOf(newOcc)] = first ? { x: first.x, y: first.y, w, h, zone: first.zone, lens: "auto", folded: false } : { ...this.freeSpot(w, h), w, h, lens: "auto", folded: false };
    for (const [v, m] of elsewhere)
      v.members[this.pathOf(newOcc)] = { x: m.x, y: m.y, w, h, zone: m.zone, lens: "auto", folded: false };
    for (const o of occs) this.movePath(this.pathOf(o), `${this.pathOf(newOcc)}/${o}`);
    for (const o of occs) this.carryMemory(o, newOcc);
    this.marked.clear();
    this.focus = newOcc;
    const ok = this.edit(() => out.graph, "");
    if (this.undoStack.length > depth) this.undoStack.splice(depth, 1);
    if (!ok) {
      this.present = JSON.parse(saved.present);
      this.srcValues = saved.src;
      if (pushed) this.undoStack.pop();
      this.render();
      return;
    }
    this.say(`${occs.map((o) => this.nameOf(o)).join(" + ")} \u2192 ${name} \u2014 a draft. Build inside it, give it ports, then declare it.`, "wait");
  }
  /** copy the logs of `occ` (its own and everything inside it) to where they live once `occ`
   *  sits inside `into`. Logs are append-only, so the old ones stay — orphaned, never reused:
   *  a new pane of the old name gets a fresh address (memFor). */
  carryMemory(occ, into) {
    const P4 = this.store.persist;
    const prefix = this.levels.slice(1).map((l) => l.occ).join("/");
    const at = (x) => prefix ? `${prefix}/${x}` : x;
    const moves = [];
    const m = this.graph.panes[occ]?.mem;
    if (m) moves.push([at(m), at(`${into}/${m}`)]);
    for (const addr of P4.memAddrs())
      if (addr.startsWith(at(occ) + "/")) moves.push([addr, at(`${into}/${addr.slice(at("").length)}`)]);
    for (const [from, to] of moves)
      if (!P4.readMem(to).length) for (const id2 of P4.readMem(from)) P4.appendMem(to, id2);
  }
  /** is this pane still unfinished work? */
  isDraftPane(occ) {
    const id2 = this.graph.panes[occ]?.unit;
    return !!id2 && (Store.isDraft(id2) || this.store.hasDraft(this.store.unit(id2)));
  }
  /**
   * DECLARE — the moment a draft becomes one thing. Everything below it is sealed too (Merkle
   * leaves no choice), so what was a loose interior becomes a chip: one name, one hash, and
   * an inside that nothing outside can reach except through the ports it chose to show.
   */
  declareChip(targets) {
    const occs = this.argsOrMarked(targets);
    if (!occs.length) return this.say("mark a draft to declare", "no");
    const scratches = occs.filter((o) => this.isScratchDraft(o));
    if (scratches.length) {
      for (const s of scratches) this.declareScratch(s, false);
      if (scratches.length === occs.length) return;
    }
    const drafts = occs.filter((o) => !this.isScratchDraft(o) && Store.isDraft(this.graph.panes[o].unit));
    if (!drafts.length) return this.say(`${occs.map((o) => this.nameOf(o)).join(", ")} \u2014 already declared`, "no");
    const sealed = {};
    for (const o of drafts) {
      try {
        sealed[o] = this.store.declare(this.graph.panes[o].unit);
      } catch (e) {
        return this.say(e.message, "no");
      }
    }
    const names = [];
    const ok = this.edit((g) => {
      const panes = { ...g.panes };
      for (const [o, id2] of Object.entries(sealed)) {
        panes[o] = { ...panes[o], unit: id2 };
        const nm = this.present.label[this.pathOf(o)] ?? o;
        this.present.unitLabel[id2] = nm;
        this.present.mine[id2] = { name: nm, note: `container \xB7 ${this.store.unit(id2).ports.length} ports` };
        names.push(nm);
      }
      return graph(panes, g.wires);
    }, "");
    if (ok) this.say(`${names.join(", ")} declared \u2014 one unit now, and in your library.`, "ok");
  }
  descend(a) {
    if (this.polyTicket) return this.say("a language tick is waiting \u2014 let it finish or reset runtimes before entering a draft", "wait");
    const occ = a ? this.resolve(a) : this.focus;
    if (!occ) return this.say("focus a prior first", "no");
    const u = this.unitOf(occ);
    if (u.cls !== "container") return this.say(`${this.nameOf(occ)} has no inside`, "no");
    const stubs = {};
    for (const p of inPorts(u)) {
      const v = this.inValue(this.graph.panes[occ].unit, this.pathOf(occ), p.name);
      if (v !== void 0) stubs[p.name] = v;
    }
    const title = this.nameOf(occ);
    if (this.levels.length === 1) this.undoBase = this.snap();
    this.levels.push({ kind: "liminal", occ, lim: melt(this.store, this.graph.panes[occ].unit), stubs, title });
    this.focus = null;
    this.marked.clear();
    this.safeTick();
    this.layout();
    this.render();
    this.say(this.insideDraft ? `inside ${title} \u2014 a draft. Nothing is stored until you declare it.` : `inside ${title} \u2014 melted for editing. Coming up declares a new version (the old one stays what it was).`, "wait");
  }
  /** was the thing we are inside a draft when we went in? */
  get insideDraft() {
    const l = this.level;
    return l.kind === "liminal" && !!l.lim.meltedFrom && Store.isDraft(l.lim.meltedFrom);
  }
  /**
   * Come back up. Out of a declared unit this declares the new version (same id if nothing
   * changed). Out of a DRAFT it stays a draft — working on something is not finishing it, the
   * same rule editing through a window already keeps. `seal` declares it on the way out.
   */
  ascend(seal = false) {
    const l = this.level;
    if (l.kind !== "liminal") return;
    const draft = this.insideDraft;
    const occ = l.occ;
    const was = l.lim.meltedFrom;
    if (was && unitId(container(l.lim.ports, l.lim.graph)) === unitId(this.store.unit(was))) {
      this.levels.pop();
      if (this.levels.length === 1) this.undoBase = null;
      this.focus = occ;
      this.safeTick();
      this.layout();
      this.render();
      if (draft && seal) this.declareChip([occ]);
      else this.echo(`up from ${l.title}`);
      return;
    }
    let id2;
    if (draft) {
      id2 = this.store.putDraft(container(l.lim.ports, l.lim.graph));
    } else {
      try {
        id2 = l.lim.declare(this.store);
      } catch (e) {
        return this.say(e.message, "no");
      }
    }
    this.present.unitLabel[id2] = l.title;
    this.levels.pop();
    const base = this.undoBase;
    const ok = this.edit(
      (g) => graph({ ...g.panes, [occ]: { ...g.panes[occ], unit: id2 } }, g.wires),
      draft || l.lim.meltedFrom === id2 ? "" : `declared ${l.title}`
    );
    if (!ok) {
      this.levels.push(l);
      this.undoBase = base;
      return this.say("the new boundary doesn't fit the wires outside", "no");
    }
    this.focus = occ;
    this.layout();
    this.render();
    if (draft && seal) this.declareChip([occ]);
    else if (draft) this.say(`${l.title} \u2014 still a draft. Declare it when it settles.`, "wait");
  }
  // ------------------------------------------------------------ views
  switchView(id2) {
    if (this.present.active === id2) {
      this.render();
      return;
    }
    if (!this.present.views[id2]) return this.say(`no view \u201C${id2}\u201D`, "no");
    this.present.active = id2;
    this.marked.clear();
    this.focus = null;
    if (this.view.inspect) this.toggleInsp(true);
    this.layout();
    this.safeTick();
    this.render();
    this.echo(`view ${id2}`);
  }
  /** the inspect mode: what the workstation was, as a view of this same room */
  inspectView() {
    this.ensureBench();
    this.switchView("systems");
    this.toggleInsp(true);
    this.say("the workbench \u2014 every pane, every wire, the inspector and the hash (the inspect view is parked into it)", "ok");
  }
  /** the workbench is the `systems` view (its id is kept for old sessions and verbs) */
  ensureBench() {
    const v = this.present.views;
    if (!v.systems) v.systems = { id: "systems", name: "workbench", members: {}, showsAll: true, horizon: 0.16, rich: false, zoom: 1 };
    v.systems.name = "workbench";
    v.systems.showsAll = true;
    if (!this.present.order.includes("systems")) this.present.order.push("systems");
  }
  /** a parked view, opened by name: it still works (parked.ts) */
  parkedView(id2) {
    if (!this.present.views[id2]) {
      this.present.views[id2] = { id: id2, name: id2, members: {}, showsAll: false, horizon: 0.34, rich: id2 === "media", zoom: 1 };
      if (!this.present.order.includes(id2)) this.present.order.push(id2);
    }
    this.switchView(id2);
    this.say(parkedNote(id2), "ok");
  }
  /**
   * The workspace as a file: WORKSPACE/1 plus the typed values, exactly what any conformant
   * reader can open. Edit it or paste another in, and load it — a load replaces the room's
   * content and keeps nothing presentational from it, because a file carries none.
   */
  dumpBox() {
    const l = this.levels[0];
    const full = this.session();
    const file = {
      "@": "eidola/1",
      workspace: full.workspace,
      inputs: full.inputs,
      pending: full.pending,
      memory: full.memory,
      lineage: full.lineage,
      clock: full.clock,
      ms: full.ms,
      tick: full.tick
    };
    document.getElementById("wsbox")?.remove();
    const box = document.createElement("div");
    box.id = "wsbox";
    box.innerHTML = `<div class="wscard">
    <div class="ah"><span>WORKSPACE/1 <em>content only \u2014 no layout, no names, no key</em></span>
      <span><button data-wsload="1">load what is in the box</button><button data-wsclose="1">close \u238B</button></span></div>
    <textarea spellcheck="false">${esc5(JSON.stringify(file, null, 1))}</textarea>
    <div class="anote">Copy it out to keep or send. Paste another workspace in and load it to open it here \u2014 the room's undo history starts again, because the old steps refer to content that will be gone.</div></div>`;
    document.body.appendChild(box);
    const ta = box.querySelector("textarea");
    ta.focus();
    ta.select();
    box.addEventListener("click", (ev) => {
      const t = ev.target;
      if (t.closest("[data-wsclose]") || t === box) {
        box.remove();
        this.el.omni.focus();
      } else if (t.closest("[data-wsload]")) {
        try {
          const f = JSON.parse(ta.value);
          const ws = f.workspace ?? (f["@"] === "workspace/1" ? f : null);
          if (!ws || ws["@"] !== "workspace/1") throw new Error("not a workspace/1 file");
          const keep = this.present;
          this.restore({
            workspace: ws,
            present: { ...emptyPresent(), opts: keep.opts },
            inputs: f.inputs,
            lineage: f.lineage,
            ...{ pending: f.pending, clock: f.clock, ms: f.ms, memory: f.memory, tick: f.tick }
          });
          this.present.active = "systems";
          this.undoStack = [];
          this.redoStack = [];
          this.undoBase = null;
          this.graveyard.clear();
          box.remove();
          this.assembling = true;
          try {
            this.tick();
          } finally {
            this.assembling = false;
          }
          this.layout();
          this.render();
          this.touch();
          this.say(`loaded \u2014 ${Object.keys(this.graph.panes).length} panes, shown in the workbench`, "ok");
        } catch (e) {
          this.say(`could not load: ${e.message}`, "no");
        }
      }
    });
    ta.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Escape") {
        box.remove();
        this.el.omni.focus();
      }
    });
  }
  newView(name) {
    const id2 = (name || "view").toLowerCase().replace(/[^a-z0-9_-]/g, "") || `v${this.present.order.length}`;
    if (this.present.views[id2]) return this.switchView(id2);
    this.pushUndo();
    this.present.views[id2] = { id: id2, name: id2, members: {}, showsAll: false, horizon: 0.34, rich: false, zoom: 1 };
    this.present.order.push(id2);
    this.switchView(id2);
  }
  addToView(targets) {
    const occs = this.argsOrMarked(targets);
    if (!occs.length) return this.say("nothing marked", "no");
    this.pushUndo();
    for (const o of occs) if (!this.view.members[this.pathOf(o)]) this.view.members[this.pathOf(o)] = this.autoPlace(o);
    this.safeTick();
    this.render();
    this.echo(`added ${occs.length} to ${this.view.name}`);
  }
  // ------------------------------------------------------------ view instances & notes — pure gauge
  switchInstance(instNum) {
    const n = Math.max(1, Math.floor(Number(instNum) || 1));
    const map = this.instMap();
    if (!map[String(n)]) map[String(n)] = `Instance ${n}`;
    this.view.activeInst = n;
    this.editingNote = null;
    this.marked.clear();
    this.noteGaugeMove("instance");
    this.render();
    this.touch();
    this.echo(`instance ${n} · ${map[String(n)]} (pure gauge — same Core graph)`);
  }
  newInstance(customName) {
    const map = this.instMap();
    const nums = Object.keys(map).map((k) => Number(k) || 1);
    const next = Math.max(1, ...nums) + 1;
    map[String(next)] = (customName || "").trim() || `Instance ${next}`;
    this.view.activeInst = next;
    this.editingNote = null;
    this.marked.clear();
    this.noteGaugeMove("new-instance");
    this.render();
    this.touch();
    this.echo(`opened ${map[String(next)]} — clean space, same Core graph`);
    return next;
  }
  renameInstance(instNum, newName) {
    const map = this.instMap();
    const k = String(Number(instNum) || this.curInst());
    const clean = (newName || "").trim();
    if (!clean) return;
    map[k] = clean;
    this.noteGaugeMove("rename-instance");
    this.render();
    this.touch();
  }
  deleteInstance(instNum) {
    const n = Number(instNum);
    if (!n || n <= 1) return this.say("Instance 1 (Main) cannot be removed", "no");
    const map = this.instMap();
    // Move any panes or notes on that instance safely back to Instance 1 so nothing is orphaned
    for (const m of Object.values(this.view.members || {})) {
      if ((Number(m.inst) || 1) === n) m.inst = 1;
    }
    for (const note of this.view.notes || []) {
      if ((Number(note.inst) || 1) === n) note.inst = 1;
    }
    delete map[String(n)];
    if (this.curInst() === n) this.view.activeInst = 1;
    this.noteGaugeMove("close-instance");
    this.render();
    this.touch();
    this.echo(`closed Instance ${n} (panes kept in Main · graphHash ◇ still)`);
  }
  movePaneToInstance(occ, instNum) {
    const m = this.pv(occ);
    if (!m) return;
    const n = Math.max(1, Math.floor(Number(instNum) || 1));
    const map = this.instMap();
    if (!map[String(n)]) map[String(n)] = `Instance ${n}`;
    m.inst = n;
    this.noteGaugeMove("move-to-instance");
    this.render();
    this.touch();
    this.say(`moved ${this.nameOf(occ)} to ${map[String(n)]} (◇ still)`, "ok");
  }
  /** the notes of the active view & instance at the level you are on */
  notesHere() {
    const at = this.levels.slice(1).map((x) => x.occ).join("/");
    const ci = this.curInst();
    return (this.view.notes ?? []).filter((n) => (n.at ?? "") === at && (this.view.showsAll || (Number(n.inst) || 1) === ci));
  }
  addNote(text, atSpot, title) {
    this.pushUndo();
    const cleanText = text ?? "Write directly on the background…";
    const w = Math.min(420, Math.max(240, cleanText.length * 4));
    const spot = atSpot ?? this.spotFor(w, noteHeight({ x: 0, y: 0, w, text: cleanText, title }));
    const at = this.levels.slice(1).map((x) => x.occ).join("/");
    const noteObj = {
      id: `n-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      x: Math.round(spot.x),
      y: Math.round(spot.y),
      w,
      zone: spot.zone ?? "ground",
      ...(title ? { title } : {}),
      text: cleanText,
      at: at || void 0,
      inst: this.curInst(),
    };
    (this.view.notes ??= []).push(noteObj);
    this.noteGaugeMove("bg-note");
    this.render();
    this.touch();
    this.echo("note");
    return noteObj;
  }
  spawnInteractiveBgNote(atSpot) {
    const noteObj = this.addNote("", atSpot, "Caption");
    this.editingNote = noteObj;
    this.render();
    setTimeout(() => {
      const inp = document.querySelector(".note-ed-b") as HTMLTextAreaElement | null;
      inp?.focus();
    }, 20);
  }
  clearNotes() {
    const here = new Set(this.notesHere());
    if (!here.size) return this.echo("no notes here");
    this.pushUndo();
    this.view.notes = (this.view.notes ?? []).filter((n) => !here.has(n));
    this.noteGaugeMove("clear-notes");
    this.render();
    this.touch();
    this.echo(`cleared ${here.size} note${here.size > 1 ? "s" : ""}`);
  }
  // ------------------------------------------------------------ the tour
  /**
   * A view that shows what this head can do, built out of the gestures you would use yourself:
   * library units and wires, lenses, pin, a body written here, wrap · expose · declare, a window
   * to look through, a second pane over one unit, and the talking assembly. Nothing is staged —
   * it is an ordinary view over the one graph, so it can be taken apart, and one `undo` takes
   * all of it away. The other views never see it: building it here observes it only here.
   */
  tour() {
    if (this.isLiminal) return this.say("come up first \u2014 the tour is built on the surface", "no");
    const was = this.present.views.tour;
    if (was && Object.keys(was.members).some((p) => !p.includes("/") && this.graph.panes[p]))
      return this.switchView("tour");
    const before = this.snap();
    const v = was ?? { id: "tour", name: "tour", members: {}, showsAll: false, horizon: 0.24, rich: false, zoom: 1 };
    v.members = {};
    v.notes = [];
    v.horizon = 0.24;
    if (!was) {
      this.present.views.tour = v;
      this.present.order.push("tour");
    }
    this.present.active = "tour";
    this.focus = null;
    this.marked.clear();
    this.layout();
    const asm = this.assembling;
    this.quiet++;
    this.assembling = true;
    try {
      this.buildTour(v);
    } catch (e) {
      this.quiet--;
      this.assembling = asm;
      this.restoreSnap(before);
      return this.say(`the tour could not be built: ${e.message}`, "no");
    }
    this.quiet--;
    this.assembling = asm;
    this.undoStack.push(before);
    if (this.undoStack.length > 60) this.undoStack.shift();
    this.redoStack = [];
    v.zoom = Math.max(0.55, Math.min(1, Number(((this.el.ground.clientWidth - 24) / 1100).toFixed(3))));
    this.focus = null;
    this.marked.clear();
    this.layout();
    this.safeTick();
    this.render();
    this.el.ground.scrollTo(0, 0);
    if (!this.running) this.toggleRun();
    this.touch();
    this.say("the tour \u2014 five things this can do, made of ordinary units. It is running; undo takes all of it away.", "ok");
  }
  buildTour(v) {
    const at = (x, y, zone = "ground") => ({ x, y, zone });
    const lib2 = (id2) => STARTER.find((a2) => a2.id === id2) ?? EXAMPLES.find((a2) => a2.id === id2);
    const put2 = (id2, p, o = {}) => {
      const a2 = lib2(id2);
      if (!a2) throw new Error(`no ${id2} in the library`);
      const occ = this.fromLibrary(a2, p, o.value);
      if (!occ) throw new Error(`could not place ${id2}`);
      const m = v.members[this.pathOf(occ)];
      if (o.w) m.w = o.w;
      if (o.h) m.h = o.h;
      if (o.lens) m.lens = o.lens;
      if (o.name) this.present.label[this.pathOf(occ)] = o.name;
      return occ;
    };
    const link = (from, to, port2, fromPort) => {
      const fp = fromPort ?? outPorts(this.unitOf(from))[0]?.name;
      if (!fp || !this.connect([from, fp], [to, port2])) throw new Error(`could not wire ${from} \u2192 ${to}.${port2}`);
    };
    const note = (x, y, w, title, text, zone = "ground") => v.notes.push({ x, y, w, title, text, zone });
    note(
      22,
      14,
      470,
      "\u2460 values flow",
      "Two numbers and an add. Click 20, type another number, press enter \u2014 the sum follows. A wire is not an object here: you see what a connection does. Focus a pane to see its wires."
    );
    const a = put2("number", at(22, 100), { value: 20, name: "a", w: 160, h: 96 });
    const b = put2("number", at(22, 212), { value: 22, name: "b", w: 160, h: 96 });
    const sum = put2("add", at(222, 150), { name: "a + b", w: 210, h: 112, lens: "big" });
    link(a, sum, "a");
    link(b, sum, "b");
    note(
      560,
      14,
      470,
      "\u2461 watching is computing",
      "Two running totals of the same 1. Out of view means not computed, so only the pinned one \u25C8 keeps counting while you are somewhere else. Switch to free, wait, come back."
    );
    const one = put2("number", at(560, 156), { value: 1, name: "one", w: 140, h: 96 });
    const seen = put2("total", at(740, 100), { name: "while watched", w: 230, h: 104, lens: "big" });
    const kept = put2("total", at(740, 222), { name: "always", w: 230, h: 104, lens: "big" });
    link(one, seen, "x");
    link(one, kept, "x");
    if (!this.edit((g) => graph({ ...g.panes, [kept]: { ...g.panes[kept], pinned: true } }, g.wires), ""))
      throw new Error("could not pin");
    const clk = put2("clock", at(22, 16, "sky"), { name: "clock", w: 200, h: 96, lens: "bar" });
    note(244, 22, 330, "the sky", "is for what you glance at. This clock is what fizzbuzz reads, down on the ground.", "sky");
    note(
      22,
      352,
      330,
      "\u2462 a body written here",
      "fizzbuzz is not a preset. It is a few lines of JavaScript, one port in and one out. Focus it and type `author` to read it \u2014 change a word and it is a different unit."
    );
    const fz = put2("fizzbuzz", at(22, 458), { w: 230, h: 104, lens: "big" });
    link(clk, fz, "n");
    const fzId = this.graph.panes[fz].unit;
    this.present.mine[fzId] = { name: "fizzbuzz", note: "pure \xB7 n \u2192 out \u2014 written in the tour" };
    note(
      400,
      352,
      640,
      "\u2463 wrap \xB7 expose \xB7 declare",
      "A \xD71.8 and a +32 \u2014 constants, so they are part of what it is \u2014 wrapped into a draft, given two ports (`c` in, `f` out) and declared into one unit. You are looking through it, live. Below, chip1 is a second pane over the same unit: same colour, its own input."
    );
    const c = put2("number", at(400, 478), { value: 21, name: "\xB0C", w: 130, h: 96 });
    const k = this.constant(1.8, at(560, 440));
    const mul = put2("mul", at(560, 440));
    const k32 = this.constant(32, at(560, 440));
    if (!k || !k32) throw new Error("could not place a constant");
    const add = put2("add", at(560, 440));
    link(k, mul, "b");
    link(mul, add, "a");
    link(k32, add, "b");
    this.wrap([mul, k, k32, add]);
    const box = this.focus;
    if (!box || !this.graph.panes[box] || this.unitOf(box).cls !== "container") throw new Error("could not wrap");
    const bp = this.pathOf(box);
    this.present.inner[`${bp}/${k}`] = [26, 62];
    this.present.inner[`${bp}/${mul}`] = [132, 12];
    this.present.inner[`${bp}/${k32}`] = [132, 104];
    this.present.inner[`${bp}/${add}`] = [238, 56];
    this.expose(box, mul, "a", "c");
    this.expose(box, add, "out", "f");
    if (this.unitOf(box).ports.length !== 2) throw new Error("could not expose");
    link(c, box, "c");
    const f = put2("show", at(930, 478), { name: "\xB0F", w: 140, h: 96, lens: "big" });
    link(box, f, "x", "f");
    this.present.label[bp] = "c-to-f";
    this.declareChip([box]);
    if (Store.isDraft(this.graph.panes[box].unit)) throw new Error("could not declare");
    Object.assign(v.members[bp], { x: 556, y: 430, w: 356, h: 196, open: true });
    const sealed = this.graph.panes[box].unit;
    const boil = put2("number", at(400, 668), { value: 100, name: "boil", w: 130, h: 96 });
    const twin = this.addPane(sealed, "chip", at(556, 654));
    if (!twin) throw new Error("could not place a second c-to-f");
    Object.assign(v.members[this.pathOf(twin)], { w: 230, h: 118 });
    link(boil, twin, "c");
    note(
      22,
      806,
      760,
      "\u2464 something to talk to",
      "Six ordinary panes: what you type, a context pointed at c-to-f (it sees only what it is wired to), a join, an ask that leaves the graph, and the reply that comes back in. Add a key in options, type in \u201Cyou\u201D, and it answers."
    );
    this.makeAI(box, at(22, 896));
  }
  // Language workers are asynchronous; the kernel remains synchronous. A scratch engine
  // preflights exactly the same journal, so nothing is committed or pumped while a worker waits.
  // Head event queues are only consumed after the scratch tick completes. A reload loses no press.
  polyTicket = null;
  hasPoly(g) {
    return Object.values(g.panes).some((p) => {
      const u = this.store.unit(p.unit);
      return isPoly(u.body) || (u.graph ? this.hasPoly(u.graph) : false);
    });
  }
  tickPoly(observed) {
    if (this.polyTicket?.waiting) {
      this.polyTicket.observed = observed;
      this.polyTicket.dirty = true;
      return;
    }
    let ticket = this.polyTicket;
    if (!ticket) {
      this.syncSuites();
      const journal = this.journalFor(this.graph, "", this.clockT, false, this.msT + this.present.opts.rate);
      ticket = { journal, observed, store: this.store, waiting: false, dirty: false, suited: false };
      this.polyTicket = ticket;
    }
    if (ticket.store !== this.store) {
      this.polyTicket = null;
      return;
    }
    try {
      if (!ticket.suited) {
        this.suiteBefore(ticket.journal);
        ticket.suited = true;
      }
      const engine = this.levels[0].engine;
      const scratch = new Store(new MemoryPersistence());
      const preview = engine.migrate(scratch);
      preview.tick({ observed: ticket.observed, journal: ticket.journal });
      const gh = engine.graphHash();
      const r = engine.tick({ observed: ticket.observed, journal: ticket.journal });
      this.recordTape(r, ticket.observed, ticket.journal, gh);
      for (const ref of this.doorSources()) {
        if ((ref.door === "press" || ref.door === "send") && Object.keys(ticket.journal).some((k) => k.startsWith(ref.path + "#"))) this.pending[ref.path]?.shift();
      }
      this.msT += this.present.opts.rate;
      this.clockT++;
      this.sigma = r.sigma;
      this.ran = r.ran;
      this.scratch = null;
      this.suiteAfter(r, ticket.journal, ticket.observed);
      this.polyTicket = null;
      if (r.effects.length && !this.assembling) queueMicrotask(() => this.pump(r.effects));
      if (ticket.dirty) queueMicrotask(() => {
        this.safeTick();
        this.refresh();
        this.touch();
      });
    } catch (e) {
      if (e instanceof PendingEvaluation) {
        ticket.waiting = true;
        const own = ticket;
        void e.ready.then(() => {
          if (this.polyTicket !== own || this.store !== own.store) return;
          own.waiting = false;
          this.safeTick();
          this.refresh();
          this.touch();
        });
      } else {
        this.polyTicket = null;
        throw e;
      }
    }
  }
  // ------------------------------------------------------------ tick
  tick() {
    const l = this.level, g = this.graph;
    const observed = Object.keys(g.panes).filter((o) => this.inView(o) && !this.pv(o).folded);
    if (this.hasPoly(g)) {
      if (l.kind !== "root") throw Error("language workers run in the root field; declare / leave the draft to run this box");
      this.obsPaths = new Set(observed);
      this.tickPoly(observed);
      return;
    }
    this.polyTicket = null;
    const prev = new Set(this.ran);
    const prefix = this.levels.slice(1).map((x) => x.occ).join("/");
    this.obsPaths = new Set(observed.map((o) => prefix ? `${prefix}/${o}` : o));
    this.msT += this.present.opts.rate;
    const journal = this.journalFor(g, prefix, this.clockT++);
    let effects = [];
    if (l.kind === "root") {
      this.suiteBefore(journal);
      const gh = l.engine.graphHash(), anchor = this.tapeAnchor(l.engine);
      const r = l.engine.tick({ observed, journal });
      this.recordTape(r, observed, journal, gh, anchor);
      this.sigma = r.sigma;
      this.ran = r.ran;
      this.scratch = null;
      effects = r.effects;
      this.suiteAfter(r, journal, observed);
    } else {
      const rel = (k) => prefix && k.startsWith(prefix + "/") ? k.slice(prefix.length + 1) : k;
      const abs = (k) => prefix ? `${prefix}/${k}` : k;
      const relJournal = Object.fromEntries(Object.entries(journal).map(([k, v]) => [rel(k), v]));
      const { result, scratch } = l.lim.play(this.store, l.stubs, { observed, journal: relJournal }, ROOM_FRAMES, prefix, ROOM_HOST);
      this.sigma = Object.fromEntries(Object.entries(result.sigma).map(([k, v]) => [abs(k), v]));
      this.ran = result.ran.map(abs);
      this.scratch = scratch;
      effects = result.effects;
    }
    if (effects.length && !this.assembling) queueMicrotask(() => this.pump(effects));
    if (this.present.opts.motion) {
      this.pulses.clear();
      for (const p of this.ran) if (!prev.has(p)) this.pulses.add(p);
    }
  }
  // ------------------------------------------------------------ suites (see suite.ts, ADR-0010)
  rootGraph() {
    return this.levels[0].engine.root;
  }
  /** attach what is installed, detach what is gone — by SHAPE, after every change to the root or the store */
  syncSuites() {
    const root = this.rootGraph(), seen = this.suiteSeen;
    const stale = [...this.suites.values()].some((i) => i.store !== this.store || !i.status().ok);
    if (seen.root === root && seen.store === this.store && !stale) return;
    this.suiteSeen = { root, store: this.store };
    for (const s of SUITES) {
      let inst = this.suites.get(s.id);
      if (inst && (inst.store !== this.store || !inst.status().ok)) {
        inst.dispose();
        this.suites.delete(s.id);
        inst = void 0;
      }
      if (!inst && s.installed(root, this.store)) {
        const n = s.attach(this.suiteHost());
        if (n) this.suites.set(s.id, n);
      }
    }
  }
  /** the doors a suite supplies get ITS pulses, not the head's (there is one author of a source's level) */
  suiteBefore(journal) {
    this.syncSuites();
    for (const inst of this.suites.values()) {
      if (!inst.status().ok) continue;
      for (const k of inst.claims()) delete journal[k];
      Object.assign(journal, inst.before());
    }
  }
  suiteAfter(r, journal, observed) {
    for (const inst of this.suites.values()) {
      const mine = {};
      for (const k of inst.claims()) if (k in journal) mine[k] = journal[k];
      inst.after({ sigma: r.sigma, tick: r.tick, effects: r.effects, observed }, mine, this.assembling);
    }
  }
  suiteHostObj = null;
  /** every source in the graph being played, nested ones included, with the config it was placed with */
  doorSources() {
    const out = [];
    const prefix = this.levels.slice(1).map((x) => x.occ).join("/");
    const walk = (gr, at) => {
      for (const occ of Object.keys(gr.panes)) {
        const u = this.store.unit(gr.panes[occ].unit);
        const path = at ? `${at}/${occ}` : occ;
        if (u.cls === "source") {
          const d = this.doorAt(u, path);
          if (d) out.push({ path, door: d, config: gr.panes[occ].config, ports: u.ports.map((p) => p.name) });
        }
        if (u.graph) walk(u.graph, path);
      }
    };
    walk(this.graph, prefix);
    return out;
  }
  isObserved(path) {
    for (const p of this.obsPaths) if (path === p || path.startsWith(p + "/")) return true;
    return false;
  }
  /** something came in through a door: let the graph see it now */
  doorArrived() {
    this.safeTick();
    this.refresh();
    this.touch();
  }
  suiteHost() {
    if (this.suiteHostObj) return this.suiteHostObj;
    const self = this;
    const houseView = () => {
      const h = self.present.views[self.present.home];
      return h && !h.suite ? h.id : "free";
    };
    this.suiteHostObj = {
      get store() {
        return self.store;
      },
      settings: self.settings,
      root: () => self.rootGraph(),
      isRoot: () => self.levels.length === 1,
      edit: (fn, what) => {
        if (self.levels.length !== 1) {
          self.say("go back up to the room first \u2014 a draft is open", "no");
          return false;
        }
        return self.edit(fn, what);
      },
      tick: () => {
        self.safeTick();
      },
      say: (m, k) => self.say(m, k),
      refresh: () => self.refresh(),
      memAddress: (path, mem2) => self.levels[0].engine.memAddress(path, mem2),
      resetMemory: (path) => {
        const e = self.levels[0].engine, P4 = self.store.persist;
        const walk = (g, at) => {
          for (const occ of Object.keys(g.panes)) {
            const p = g.panes[occ], pp = at ? `${at}/${occ}` : occ;
            const a = e.memAddress(pp, p.mem);
            if (a && (pp === path || pp.startsWith(path + "/"))) P4.dropMem(a);
            const u = self.store.unit(p.unit);
            if (u.graph) walk(u.graph, pp);
          }
        };
        walk(e.root, "");
      },
      install: (a, what) => self.installAssembly(a, what),
      addUnit: (unitId2, kind2, label) => {
        self.switchView(houseView());
        const o = self.addPane(unitId2, kind2);
        if (o) {
          self.present.label[self.pathOf(o)] = label;
          self.render();
        }
        return o;
      },
      nav: {
        home: () => self.switchView(houseView()),
        workspace: () => self.switchView("systems"),
        view: (id2) => self.switchView(id2),
        workshop: (path) => {
          self.switchView(houseView());
          const occ = path.split("/")[0];
          if (!self.graph.panes[occ]) return;
          let m = self.pv(occ);
          if (!m) {
            const [w, h] = sizeFor("container"), at = self.freeSpot(w, h);
            m = { x: at.x, y: at.y, w, h, zone: at.zone, lens: "auto", folded: false };
            self.view.members[self.pathOf(occ)] = m;
          }
          m.open = true;
          m.folded = false;
          m.w = Math.max(m.w, 500);
          m.h = Math.max(m.h, 430);
          self.focus = occ;
          self.marked.clear();
          self.safeTick();
          self.render();
          self.echo(`${self.nameOf(occ)} opened in the workshop \u2014 into ${self.nameOf(occ)} to change it`);
        }
      },
      viewId: () => self.present.active,
      valueAt: (ep2) => self.valueAt(ep2),
      outValue: (occ, port2) => self.graph.panes[occ] ? self.outValue(occ, port2) : void 0,
      pathOf: (occ) => self.pathOf(occ),
      fire: (path, v) => self.fireAt(path, v),
      setLevel: (path, v) => self.setLevelAt(path, v),
      srcValue: (path) => self.srcValues[path],
      doors: { refreshNow: (p) => self.doors.refreshNow(p), status: (p) => self.fetchStatus[p] },
      openPage: (url) => self.makePage(url),
      openSettings: () => self.openModelSettings(),
      labelOf: (occ) => self.nameOf(occ),
      shows: () => self.levels.length === 1,
      home: {
        // undo takes back content and values; it must not also carry you off to another view
        // (installAssembly snapshots while the house view is briefly active)
        undo: () => {
          const a = self.present.active;
          self.undo();
          if (self.present.views[a]) self.present.active = a;
          self.layout();
          self.render();
        },
        redo: () => {
          const a = self.present.active;
          self.redo();
          if (self.present.views[a]) self.present.active = a;
          self.layout();
          self.render();
        },
        depth: () => ({ undo: self.undoStack.length, redo: self.redoStack.length }),
        mark: () => {
          self.pushUndo();
        },
        bench: (occ, tab) => {
          self.ensureBench();
          self.switchView("systems");
          if (tab === "tape" || tab === "panes") self.bench.tab = tab;
          if (occ && self.graph.panes[occ]) self.focusPane(occ);
          else self.render();
        },
        creator: (kind2) => self.openCreator(kind2),
        creatorOf: (occ) => {
          const path = self.pathOf(occ);
          for (const v of Object.values(self.present.views)) if (v.creator && v.members[path]) return v.id;
          return null;
        },
        graphHash: () => self.graphHashNow(),
        // v2: Home's own card affordances go through the room's ordinary acts (one undo step each)
        rename: (occ, name) => self.rename(occ, name),
        remove: (occ) => {
          const a = self.present.active;
          self.del([occ]);
          if (self.present.views[a]) self.present.active = a;
          self.render();
        },
        cameFrom: (id2, info) => {
          self.homeBack = id2;
          self.homeTrail = info ?? null;
          self.homeLanded = null;
        },
        steps: () => {
          const U = self.undoStack, R = self.redoStack, c = self._stepsC;
          if (c && c.u === U[U.length - 1] && c.n === U.length && c.r === R[R.length - 1] && c.g === self.graph && c.p === JSON.stringify(self.present)) return c.v;
          const cur = self.snap(), undo = [];
          let after = cur;
          for (let i = U.length - 1; i >= 0 && undo.length < 12; i--) {
            undo.push(self.stepName(U[i], after));
            after = U[i];
          }
          const v = { undo, redo: R.length ? [self.stepName(cur, R[R.length - 1])] : [] };
          self._stepsC = { u: U[U.length - 1], n: U.length, r: R[R.length - 1], g: self.graph, p: cur.present, v };
          return v;
        },
        historyOf: (occ) => {
          const U = self.undoStack, out = [];
          let after = self.snap();
          for (let i = U.length - 1; i >= 0 && out.length < 6; i--) {
            if (self.stepTouches(U[i], after, occ)) out.push(self.stepName(U[i], after));
            after = U[i];
          }
          return out;
        },
        openSuite: (id2) => self.openSuite(id2),
        putStarter: (id2) => {
          const a = STARTER.find((x) => x.id === id2);
          return a ? putLib(self.store, a) : "";
        },
        suiteInstalled: (id2) => {
          const s = SUITES.find((x) => x.id === id2);
          return !!s && !!s.installed(self.rootGraph(), self.store);
        },
        replace: (occ, a, what) => {
          const act = self.present.active;
          let names = null;
          self.batch(() => {
            self.del([occ]);
            names = self.installAssembly(a, what);
          });
          if (self.present.views[act]) self.present.active = act;
          self.render();
          return names;
        },
        toMake: (text) => {
          self.openSuite("make");
          const put = (n) => {
            const inst = self.suites.get("make"), a = inst?.sh?.querySelector("#ask");
            if (!a) return n > 0 && setTimeout(() => put(n - 1), 60);
            a.value = text;
            void inst.make?.();
          };
          put(12);
        },
        settle: () => {
          if (!self.running) {
            self.safeTick();
            self.render();
          }
        },
        shareChip: (occ) => self.shareChip(occ),
        importChipDialog: (prefill) => self.openImportChip(prefill),
        wireCards: (fromOcc, fromPort, toOcc, toPort) => {
          const act = self.present.active;
          const ok = self.connect([fromOcc, fromPort], [toOcc, toPort]);
          if (self.present.views[act]) self.present.active = act;
          if (ok) self.say(`wired ${self.nameOf(fromOcc)}.${fromPort} → ${self.nameOf(toOcc)}.${toPort} — one undoable step`, "ok");
          self.render();
          return ok;
        },
        askAI: (text) => self.aiAsk(text)
      }
    };
    return this.suiteHostObj;
  }
  /** put a suite's panes into the room as ONE undoable edit; sources get their kind, panes a home in the free view */
  installAssembly(a, what) {
    if (this.levels.length !== 1) {
      this.say("go back up to the room first", "no");
      return null;
    }
    const taken = new Set(Object.keys(this.graph.panes)), names = {};
    for (const k of Object.keys(a.panes)) {
      let o = k, i = 2;
      while (taken.has(o)) o = k + i++;
      taken.add(o);
      names[k] = o;
    }
    const prevActive = this.present.active;
    const house = this.present.views[this.present.home]?.suite ? "free" : this.present.home;
    if (!this.quiet && !this.isLiminal) this.undoBase = this.snap();
    this.installing = true;
    this.present.active = house;
    if (this.ui?.spawnNewInst && Object.keys(a.panes).length > 1 && this.visible().length > 0) {
      this.newInstance(what ? String(what).slice(0, 18) : void 0);
    }
    const targetInst = this.curInst();
    const placed = [];
    for (const [k, def] of Object.entries(a.panes)) {
      const occ = names[k], path = this.pathOf(occ);
      this.dropPath(path);
      const at = this.freeSpot(def.w, def.h);
      this.view.members[path] = { x: at.x, y: at.y, w: def.w, h: def.h, zone: at.zone, lens: "auto", folded: false, inst: targetInst };
      placed.push(path);
      this.present.label[path] = def.label;
      if (this.store.unit(def.pane.unit).cls === "source") this.present.kind[path] = def.kind;
    }
    const ok = this.edit((g) => graph(
      { ...g.panes, ...Object.fromEntries(Object.entries(a.panes).map(([k, d]) => [names[k], d.pane])) },
      [...g.wires, ...a.wires.map(([f, t]) => wire([names[f[0]], f[1]], [names[t[0]], t[1]]))]
    ), what);
    this.undoBase = null;
    this.installing = false;
    if (!ok) {
      for (const p of placed) {
        delete this.view.members[p];
        delete this.present.label[p];
        delete this.present.kind[p];
      }
    }
    this.present.active = this.present.views[prevActive] ? prevActive : house;
    this.render();
    return ok ? names : null;
  }
  /** the view a suite lives in: made on first use, a tab like any other */
  ensureSuiteView(s) {
    if (this.present.views[s.id]) {
      this.present.views[s.id].suite = s.id;
      return;
    }
    this.present.views[s.id] = { id: s.id, name: s.id, members: {}, showsAll: true, horizon: 0.16, rich: false, zoom: 1, suite: s.id };
    if (!this.present.order.includes(s.id)) this.present.order.push(s.id);
  }
  // ------------------------------------------------------------ the kit (see kit.ts, ADR-0011)
  get kitOn() {
    return this.present.kit === KIT.id;
  }
  /** open the field kit: tabs for its suites, a row of primes, a slightly different frame. Presentation only — no content is added until a tab is opened. */
  openKit(tab = this.present.home) {
    if (this.levels.length !== 1) return this.say("go back up to the room first \u2014 a draft is open", "no");
    this.present.kit = KIT.id;
    this.autoTried.clear();
    const v = this.present.views;
    if (v.free) v.free.name = "field";
    if (v.systems) v.systems.name = "workbench";
    for (const s of KIT_SUITES) {
      this.ensureSuiteView(s);
      v[s.id].name = s.tab ?? s.id;
    }
    const want = ["free", ...KIT_SUITES.map((s) => s.id), "systems"].filter((x) => v[x]);
    this.present.order = [...want, ...this.present.order.filter((x) => !want.includes(x))];
    this.toggleLib(false);
    this.applyKit();
    this.switchView(v[tab] ? tab : "free");
    this.touch();
    this.say("the field kit \u2014 a field, a feed, a board, a place to make things. Every tab is the same room.", "ok");
  }
  closeKit() {
    this.present.kit = void 0;
    const v = this.present.views;
    if (v.free) v.free.name = "free";
    if (v.systems) v.systems.name = "workbench";
    for (const s of KIT_SUITES) if (v[s.id]) v[s.id].name = s.id;
    this.applyKit();
    this.render();
    this.touch();
    this.say("the kit's frame is off \u2014 its content stays in the room", "ok");
  }
  applyKit() {
    const on = this.kitOn;
    this.el.app.classList.toggle("kit", on);
    this.el.wordmark.textContent = on ? "\u25C7 EIDOLA \xB7 FIELD KIT \u25C7" : "\u25C7 EIDOLA \u25C7";
    this.renderKitBar();
  }
  renderKitBar() {
    const bar = document.getElementById("kitbar");
    if (!bar) return;
    bar.style.display = this.kitOn ? "flex" : "none";
    if (!this.kitOn) {
      bar.innerHTML = "";
      return;
    }
    if (bar.dataset.built === "1") return;
    bar.dataset.built = "1";
    const groups = [...new Set(PRIMES.map((p) => p.group))];
    bar.innerHTML = `<span class="kb-name">field kit</span>` + groups.map((g) => `<span class="kb-g" title="${esc5(g)}">${PRIMES.filter((p) => p.group === g).map((p) => `<button data-prime="${esc5(p.id)}" title="${esc5(p.note)}">${esc5(p.label)}</button>`).join("")}</span>`).join("") + `<input id="kb-url" placeholder="\u2315 a url, or paste anything" spellcheck="false" autocomplete="off" title="Enter opens a url as a page. Ctrl+V anywhere on the field pastes text, json, csv, rss, an image."/>`;
    bar.onclick = (ev) => {
      const b = ev.target.closest("[data-prime]");
      if (b) this.prime(b.dataset.prime);
    };
    const inp = bar.querySelector("#kb-url");
    inp.addEventListener("keydown", (ev) => {
      ev.stopPropagation();
      if (ev.key === "Enter" && inp.value.trim()) {
        const t = inp.value.trim();
        inp.value = "";
        if (this.present.views[this.present.active]?.suite) this.switchView("free");
        void this.pasteAnything({ text: /^[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(t) ? `https://${t}` : t });
      }
      if (ev.key === "Escape") inp.blur();
    });
    inp.addEventListener("paste", (ev) => {
      ev.stopPropagation();
    });
  }
  /** a prime: the field's own first words. Each is an ordinary library unit, placed. */
  prime(id2) {
    const p = PRIMES.find((x) => x.id === id2);
    if (!p) return;
    if (this.view.suite) this.switchView("free");
    if (p.id === "script") {
      const o = this.empty();
      if (o) this.openAuthor(o);
      return;
    }
    if (p.id === "page") {
      document.getElementById("kb-url")?.focus();
      return;
    }
    const a = STARTER.find((x) => x.id === p.lib);
    if (!a) return;
    if (a.cls === "source" || a.inside) {
      const o = this.fromLibrary(a, void 0, a.id === "toggle" ? false : a.id === "slider" ? 0 : void 0);
      if (o && (a.id === "note" || a.id === "number")) this.startEdit(o);
      return;
    }
    this.op(a.id, []);
  }
  /** open a suite: installs it if the workspace does not have it yet, then shows its view */
  openSuite(id2) {
    const s = SUITES.find((x) => x.id === id2);
    if (!s) return this.say(`no suite \u201C${id2}\u201D \u2014 suites: ${SUITES.map((x) => x.id).join(" ")}`, "no");
    if (this.levels.length !== 1) return this.say("go back up to the room first \u2014 a draft is open", "no");
    const have = s.installed(this.rootGraph(), this.store);
    if (!have) {
      if (!s.install(this.suiteHost()).length) return;
    }
    this.ensureSuiteView(s);
    this.suiteSeen = { root: null, store: null };
    this.syncSuites();
    this.toggleLib(false);
    this.switchView(s.id);
    this.touch();
  }
  autoTried = /* @__PURE__ */ new Set();
  /** the suite surface: shown when the active view is a suite's; otherwise out of the way */
  /** a way back to Home after the depth gesture took you down to the field or the workbench (presentation) */
  homeBack = null;
  homeTrail = null;
  homeLanded = null;
  renderHomeBack() {
    let b = document.getElementById("homeback");
    const act = this.present.active;
    if (this.installing) return;
    // v3: the trail lives in the view Home sent you to; step sideways to another view and it is gone
    if (this.homeBack && act === this.homeBack) {
      if (this.homeLanded != null) this.homeBack = this.homeTrail = this.homeLanded = null;
    } else if (this.homeBack) {
      if (this.homeLanded == null) this.homeLanded = act;
      else if (this.homeLanded !== act) this.homeBack = this.homeTrail = this.homeLanded = null;
    }
    const show = !!this.homeBack && !!this.present.views[this.homeBack] && !this.isLiminal;
    if (!show) {
      if (b) b.style.display = "none";
      return;
    }
    if (!b) {
      b = document.createElement("div");
      b.id = "homeback";
      this.el.app.appendChild(b);
      b.addEventListener("mousedown", (e) => e.stopPropagation());
      b.addEventListener("click", (e) => {
        const t = e.target.closest("[data-crumb]");
        if (!t) return;
        const id2 = this.homeBack, tr = this.homeTrail;
        this.homeBack = this.homeTrail = this.homeLanded = null;
        if (t.dataset.crumb === "card" && tr) this.suites.get("home")?.reopen?.(tr.occ);
        if (id2) this.switchView(id2);
        this.renderHomeBack();
      });
    }
    const v = this.present.views[act];
    const here = act === "systems" ? "workbench" : v?.creator ? "its builder" : v?.suite ? SUITES.find((x) => x.id === v.suite)?.name ?? v.suite : "on the field";
    const tr = this.homeTrail;
    b.style.display = "";
    b.innerHTML = `<button data-crumb="home">⌂ Home</button>${tr && tr.label !== here ? `<span>›</span><button data-crumb="card">${esc5(tr.label)}</button>` : ""}<span>›</span><b>${esc5(here)}</b>`;
    b.title = "you came here from Home — the same room, one level deeper. Click a step to go back up.";
  }
  renderSuite() {
    this.el.app.classList.toggle("homeview", this.view.suite === "home" && !this.isLiminal);
    // v3: the frame is a function of the active view. A suite view hides the field's own bars.
    this.el.app.classList.toggle("suiteview", !!this.view.suite && !this.isLiminal);
    this.renderHomeBack();
    const sv = this.view.suite, box = this.el.suite;
    box.classList.toggle("on", !!sv && !this.isLiminal);
    this.el.suiteBtn.classList.toggle("on", !!sv && !["bridge", "vibemath", "studio", "coremap"].includes(sv));
    this.el.bridgeBtn?.classList.toggle("on", sv === "bridge" && !this.isLiminal);
    this.el.vibemathBtn?.classList.toggle("on", sv === "vibemath" && !this.isLiminal);
    this.el.studioBtn?.classList.toggle("on", sv === "studio" && !this.isLiminal);
    this.el.coremapBtn?.classList.toggle("on", sv === "coremap" && !this.isLiminal);
    if (!sv || this.isLiminal) {
      for (const ch of [...this.el.suiteSurf.children]) ch.style.display = "none";
      return;
    }
    this.syncSuites();
    const s = SUITES.find((x) => x.id === sv), inst = this.suites.get(sv);
    if (inst) {
      this.el.suiteMissing.style.display = "none";
      this.el.suiteSurf.style.display = "";
      for (const ch of [...this.el.suiteSurf.children]) ch.style.display = ch.dataset.suite === sv ? "" : "none";
      inst.mount(this.el.suiteSurf);
      // v3: every suite keeps its own tree on the stage; exactly one is shown, the active one
      for (const ch of [...this.el.suiteSurf.children]) ch.style.display = ch.dataset.suite === sv ? "" : "none";
      return;
    }
    if (this.kitOn && s && !this.autoTried.has(sv) && this.levels.length === 1) {
      this.autoTried.add(sv);
      return this.openSuite(sv);
    }
    this.el.suiteSurf.style.display = "none";
    this.el.suiteMissing.style.display = "";
    this.el.suiteMissing.innerHTML = `<div class="smcard"><h3>${esc5(s?.name ?? sv)} is not in this workspace</h3>
    <p>${esc5(s?.blurb ?? "")}</p>
    <p class="dim">A suite is content in the room. Yours has no ${esc5(s?.name ?? sv)} chip right now (it was removed, reshaped, or never added).</p>
    <div class="smrow"><button data-suite-install="${esc5(sv)}">install it here</button><button data-view="${esc5(this.present.home)}">back to the room</button></div></div>`;
  }
  /** keep the base room's `ai` key/model/endpoint as a mirror of the settings' base profile. The settings own the key. */
  baseProfile() {
    const a = this.settings.activeProfile;
    return a && a.kind === "anthropic" ? a : this.settings.prefs.profiles.find((p) => p.kind === "anthropic");
  }
  mirrorKeys(fromSession) {
    const bp = this.baseProfile(), o = this.present.opts;
    if (!bp) return;
    if (fromSession && o.apiKey && !this.settings.hasKey(bp.id)) this.settings.updateProfile(bp.id, {}, o.apiKey);
    const key = this.settings.keyOf(bp.id);
    const changed = o.apiKey !== key || o.model !== bp.model || o.apiUrl !== bp.url;
    o.apiKey = key;
    o.model = bp.model;
    o.apiUrl = bp.url;
    if (changed && !fromSession) this.touch();
  }
  /** the base room's talking: set the base profile's key/model/endpoint (the mirror follows) */
  setBase(patch) {
    const bp = this.baseProfile();
    if (!bp) return;
    try {
      this.settings.updateProfile(bp.id, { ...patch.model !== void 0 ? { model: patch.model } : {}, ...patch.apiUrl !== void 0 ? { url: patch.apiUrl } : {} }, patch.apiKey);
    } catch (e) {
      this.say(e.message, "no");
    }
  }
  forgetKeys() {
    this.settings.forgetKeys();
    this.mirrorKeys(false);
    this.save();
    this.say("every key forgotten \u2014 from this browser's settings, from this room's session record", "ok");
  }
  openModelSettings() {
    openSettings({
      settings: this.settings,
      content: () => {
        const inst = this.suites.get("council");
        return inst?.content?.() ?? null;
      },
      onChange: () => {
        this.renderOptions();
      }
    });
  }
  /** a tick changes values, not structure — so touch only what changed. Rebuilding the DOM
   *  every 200ms would kill text selection, scroll position and any in-flight edit. */
  /**
   * A source emits wherever it lives — nested inside a group just as much as on the surface.
   * Novelty enters only at sources (Law 5), so the journal has to reach ALL of them or a
   * value quietly vanishes the moment you wrap it.
   */
  journalFor(g, prefix, tickIndex, consume = true, ms = this.msT) {
    const out = {};
    const walk = (gr, at) => {
      for (const occ of Object.keys(gr.panes)) {
        const u = this.store.unit(gr.panes[occ].unit);
        const path = at ? `${at}/${occ}` : occ;
        if (u.cls === "source") {
          const door = this.doorAt(u, path);
          const v = door === "clock" ? tickIndex : door === "seconds" ? ms / 1e3 : door === "context" ? this.describe(String(gr.panes[occ].config ?? ""), gr, at) : door === "press" || door === "send" ? consume ? this.pending[path]?.shift() : this.pending[path]?.[0] : this.srcValues[path];
          const op = outPorts(u)[0]?.name ?? "out";
          if (v !== void 0) out[`${path}#${op}`] = v;
        }
        if (u.graph) walk(u.graph, path);
      }
    };
    walk(g, prefix);
    return out;
  }
  /**
   * Effects leave the graph; answers come back in through a source. The engine only re-runs
   * an effect when its inputs change, so one prompt asks once — and because the reply is
   * journalled like any other novelty, the whole conversation replays exactly.
   */
  pump(effects) {
    for (const e of effects) {
      if (!e || typeof e !== "object" || Array.isArray(e)) continue;
      const m = e;
      if (m["@"] === "db/put/1") {
        void this.doors.put(String(m.table ?? "notes"), m.key ?? null, m.value ?? null);
        continue;
      }
      if (m["@"] === "download/1") {
        this.download(String(m.name ?? "export.zip"), m.files ?? {});
        continue;
      }
      if (m["@"] === "bridge/call/1") {
        void this.doors.callBridge(m);
        continue;
      }
      if (m["@"] === "bag/ingest/1") {
        void this.doors.bagIngest(m);
        continue;
      }
      if (m["@"] === "bag/query/1") {
        const to = String(m.to ?? "");
        const target = this.findPane(to, "bag") ?? this.findPane("", "bag");
        if (target) void this.doors.bagQuery(String(m.query ?? ""), target);
        continue;
      }
      if (m["@"] !== "ask/1") continue;
      const prompt = String(m.prompt ?? ""), to = String(m.to ?? "");
      if (!prompt) continue;
      const target = this.findPane(to, "reply") ?? this.findPane("", "reply");
      if (!target) {
        this.say("nothing to answer into \u2014 add a reply pane and name it in ask's config", "no");
        continue;
      }
      if (this.asking.has(target)) {
        this.pendingAsk.set(target, prompt);
        continue;
      }
      const since = (this.askLog.get(target) ?? []).filter((t) => t >= this.lastHuman);
      if (since.length >= 3) {
        this.say(`${target} keeps asking by itself \u2014 its prompt changes with its own answers. Narrow the context or unwire it; it will ask again after your next edit.`, "no");
        this.running = false;
        continue;
      }
      this.askLog.set(target, [...since, Date.now()]);
      void this.callModel(prompt, target);
    }
  }
  asking = /* @__PURE__ */ new Set();
  pendingAsk = /* @__PURE__ */ new Map();
  askLog = /* @__PURE__ */ new Map();
  /** when a person last did something — keys, clicks, paste. Asks are counted against it. */
  lastHuman = 0;
  assembling = false;
  /**
   * What a `context` source emits. Point it at a container and it describes that container;
   * point it at nothing and it describes the graph it lives in. Scope is WIRING, not
   * permission: whatever you connect is exactly what is seen, and nothing else can be reached.
   *
   * It describes CONTENT only — occurrence names, classes, ports, wires and values. Never
   * labels, kinds or views: those are gauge, and a description is a value that flows into the
   * graph (and on into an ask that may cost money). Renaming a pane or switching a view must
   * not be able to change what a prompt says.
   */
  describe(target, home, at) {
    try {
      return this.describe_(target, home, at);
    } catch (e) {
      return `(could not describe: ${e.message})`;
    }
  }
  /** which door a source listens at: its declared power, or — for a unit made before doors
   *  existed — the kind it was placed as */
  doorAt(u, path) {
    const d = doorOf(u.powers);
    if (d) return d;
    if (u.cls !== "source") return null;
    const k = this.present.kind[path] ?? "number";
    return k === "number" || k === "text" ? "typed" : k;
  }
  /**
   * What a context must NOT see, in one graph: every context and every reply there, all they
   * feed, and all that feeds that. Those are functions of a context's own output — the prompt
   * it builds, the answer that comes back. Describing them closes a loop through the head: each
   * answer changes the context, which changes the prompt, which asks again. With no key that
   * recursed until the tab froze; with a key it would ask forever, paid. It is the AI-node
   * freeze (the-ai-node.md §1) arriving by reflection instead of by wire. It is applied at
   * EVERY depth, so wrapping the assembly cannot smuggle the loop back in.
   */
  talkLoop(g, at) {
    const out = /* @__PURE__ */ new Set();
    const talks = (u, path) => {
      const d = this.doorAt(u, path);
      if (d === "context" || d === "reply") return true;
      return !!u.graph && Object.keys(u.graph.panes).some((o) => talks(this.store.unit(u.graph.panes[o].unit), `${path}/${o}`));
    };
    for (const occ of Object.keys(g.panes))
      if (talks(this.store.unit(g.panes[occ].unit), at ? `${at}/${occ}` : occ)) out.add(occ);
    for (const dir of ["down", "up"]) {
      let grew = true;
      while (grew) {
        grew = false;
        for (const w of g.wires) {
          const [a, b] = dir === "down" ? [w.from[0], w.to[0]] : [w.to[0], w.from[0]];
          if (out.has(a) && !out.has(b) && g.panes[b]) {
            out.add(b);
            grew = true;
          }
        }
      }
    }
    return out;
  }
  describe_(target, home, at) {
    const lines = [];
    const clip2 = (v) => {
      const t = short(v);
      return t.length > 160 ? `${t.slice(0, 157)}\u2026` : t;
    };
    const sig = (u) => {
      const ins = inPorts(u).map((p) => p.name), outs = outPorts(u).map((p) => p.name);
      return `${u.cls}${ins.length ? ` ${ins.join(",")}` : ""}${outs.length ? ` \u2192 ${outs.join(",")}` : ""}`;
    };
    const one = (g, gat, depth) => {
      const skip = this.talkLoop(g, gat);
      for (const occ of Object.keys(g.panes)) {
        if (skip.has(occ)) continue;
        const path = gat ? `${gat}/${occ}` : occ;
        const u = this.store.unit(g.panes[occ].unit);
        const v = u.graph ? void 0 : this.valueAt(`${path}#${outPorts(u)[0]?.name ?? "out"}`);
        const fed = g.wires.filter((w) => w.to[0] === occ && !skip.has(w.from[0])).map((w) => `${w.to[1]}\u2190${w.from[0]}.${w.from[1]}`).join(" ");
        lines.push(`${"  ".repeat(depth)}${occ} (${sig(u)})` + (v !== void 0 ? ` = ${clip2(v)}` : "") + (fed ? `  [${fed}]` : ""));
        if (u.graph && depth < 3) one(u.graph, path, depth + 1);
      }
    };
    if (target && !home.panes[target]) {
      return `${target} \u2014 not here; this context describes nothing until it is pointed at something that is`;
    }
    if (target && home.panes[target]) {
      const u = this.store.unit(home.panes[target].unit);
      const path = at ? `${at}/${target}` : target;
      lines.push(`${target} \u2014 ${u.graph ? "container" : "leaf"}, ports: ${u.ports.map((p) => `${p.name}:${p.dir}:${p.shape}`).join(" ") || "none"}`);
      if (u.graph) one(u.graph, path, 1);
      else lines.push(`  value = ${clip2(this.valueAt(`${path}#${outPorts(u)[0]?.name ?? "out"}`))}`);
    } else {
      lines.push(`${at || "the surface"} \u2014 ${Object.keys(home.panes).length} panes`);
      one(home, at, 1);
    }
    return lines.join("\n");
  }
  /** find a pane by occ name at any depth; door narrows it (e.g. only reply panes) */
  findPane(occName, door) {
    let hit = null;
    const walk = (g, at) => {
      for (const occ of Object.keys(g.panes)) {
        const path = at ? `${at}/${occ}` : occ;
        const u = this.store.unit(g.panes[occ].unit);
        if (!hit && (!occName || occ === occName) && (!door || this.doorAt(u, path) === door)) hit = path;
        if (u.graph) walk(u.graph, path);
      }
    };
    walk(this.graph, this.levels.slice(1).map((x) => x.occ).join("/"));
    return hit;
  }
  async callModel(prompt, targetPath) {
    const o = this.present.opts;
    if (!o.apiKey) {
      this.srcValues[targetPath] = "No API key yet. Open options \u2192 talking and paste one. It is kept by this browser and never enters the graph, a unit or a hash.";
      this.safeTick();
      this.render();
      return;
    }
    this.asking.add(targetPath);
    this.srcValues[targetPath] = "\u2026thinking";
    this.safeTick();
    this.render();
    try {
      const res = await window.fetch(o.apiUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": o.apiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true"
        },
        body: JSON.stringify({ model: o.model, max_tokens: 1024, messages: [{ role: "user", content: prompt }] })
      });
      const j = await res.json();
      this.srcValues[targetPath] = j.error?.message ? `error: ${j.error.message}` : (j.content ?? []).map((c) => c.text ?? "").join("") || "(empty)";
    } catch (err) {
      this.srcValues[targetPath] = `could not reach the model: ${err.message}`;
    }
    this.asking.delete(targetPath);
    this.safeTick();
    this.render();
    const next = this.pendingAsk.get(targetPath);
    if (next !== void 0) {
      this.pendingAsk.delete(targetPath);
      this.pump([{ "@": "ask/1", prompt: next, to: targetPath.split("/").pop() }]);
    }
  }
  step() {
    if (this.safeTick()) this.refresh();
    else this.render();
  }
  toggleRun() {
    this.running = !this.running;
    const run = document.getElementById("base-run");
    if (run) run.textContent = this.running ? "\u2161 pause" : "\u25B6 run";
    this.el.ambient.textContent = this.running ? "running" : "a quiet space";
    if (this.running) {
      const loop = () => {
        if (!this.running) return;
        this.step();
        if (this.running) setTimeout(loop, this.present.opts.rate);
      };
      loop();
    }
    this.render();
  }
  // ------------------------------------------------------------ omnibar
  run(raw) {
    const line = raw.trim();
    if (!line) return;
    const [head2, ...rest] = line.split(/\s+/);
    const cmd = head2.toLowerCase();
    const base = (tok) => tok.includes(".") ? tok.slice(0, tok.lastIndexOf(".")) : tok;
    const rM = line.match(/^(\S+)\s*(->|>|→)\s*(\S+)$/);
    if (rM && this.resolve(base(rM[1]))) return this.route(rM[1], rM[3]);
    const bM = line.match(/^(\S+)\s+x\s+(\S+)$/i) ?? line.match(/^(\S+)\s*(?:✕|!>)\s*(\S+)$/);
    if (bM && this.resolve(base(bM[1])) && this.resolve(base(bM[2]))) return this.unroute(bM[1], bM[2]);
    switch (cmd) {
      case "num":
      case "number": {
        const n = Number(rest[0]);
        if (!Number.isFinite(n)) return this.say("num 42", "no");
        this.source("number", n);
        return;
      }
      case "text":
        this.source("text", line.slice(head2.length).trim().replace(/^["']|["']$/g, ""));
        return;
      case "clock":
        this.source("clock", 0);
        return;
      case "const":
      case "constant": {
        const t = line.slice(head2.length).trim();
        let v = 0;
        if (t) {
          const n = Number(t);
          v = Number.isFinite(n) ? n : t.replace(/^["']|["']$/g, "");
        }
        this.constant(v);
        return;
      }
      case "fetch":
        void this.fetch(rest[0]);
        return;
      case "kit": {
        if (rest[0] === "off") return this.closeKit();
        return this.openKit(rest[0] && this.present.views[rest[0]] ? rest[0] : void 0);
      }
      case "proxy": {
        if (!rest.length) return this.say(netPrefs().proxy ? `proxy: ${netPrefs().proxy}` : "no proxy \u2014 cross-origin reads go straight from the browser. `proxy https://your.proxy/?u={url}` sets one; `proxy off` clears it", "ok");
        if (rest[0] === "off") {
          setNetPrefs({ proxy: "" });
          return this.say("proxy off", "ok");
        }
        setNetPrefs({ proxy: rest[0] });
        this.doors.refreshNow();
        return this.say(`proxy set \u2014 kept in this browser only; it never enters a hash, a dump or an export`, "ok");
      }
      case "open":
      case "page": {
        if (!rest[0]) return this.say("open example.com", "no");
        this.makePage(rest[0]);
        return;
      }
      case "paste": {
        void this.pasteAnything({ text: line.slice(head2.length).trim() });
        return;
      }
      case "lit":
      case "literal": {
        const [tok, ...v] = rest;
        const ep2 = tok ? this.endpoint(tok, "in") : null;
        if (!ep2) return this.say("lit pane.port value", "no");
        return this.setLiteral(ep2[0], ep2[1], v.join(" "));
      }
      case "portname":
      case "pname": {
        const [tok, ...v] = rest;
        const dot = tok ? tok.lastIndexOf(".") : -1;
        const occ = dot > 0 ? this.resolve(tok.slice(0, dot)) : null;
        if (!occ) return this.say("portname pane.port readable name", "no");
        const port2 = tok.slice(dot + 1);
        if (!this.unitOf(occ).ports.some((p) => p.name === port2)) return this.say(`${this.nameOf(occ)} has no port \u201C${port2}\u201D`, "no");
        this.pushUndo();
        const k = `${this.pathOf(occ)}/@${port2}`, nm = v.join(" ").trim();
        this.present.portLabel ??= {};
        if (nm) this.present.portLabel[k] = nm;
        else delete this.present.portLabel[k];
        this.render();
        return this.echo(`${this.nameOf(occ)}.${port2} is shown as \u201C${nm || port2}\u201D \u2014 a name for reading; the boundary keeps ${port2}`);
      }
      case "go":
      case "focus": {
        const o = this.resolve(rest[0]);
        if (o) {
          this.focus = o;
          this.marked.clear();
          this.render();
          this.reveal();
        } else this.say(`no \u201C${rest[0]}\u201D`, "no");
        return;
      }
      case "mark": {
        const o = this.resolve(rest[0]);
        if (o) {
          this.marked.add(o);
          this.render();
        }
        return;
      }
      case "route":
        if (rest.length >= 2) return this.route(rest[0], rest[1]);
        return this.say("route a b", "no");
      case "name":
      case "rename":
        return this.rename(rest[0], rest.slice(1).join(" ").replace(/^["']|["']$/g, ""));
      case "lens": {
        const t = this.resolve(rest[0]);
        return t ? this.setLens(rest[0], rest[1] ?? "auto") : this.setLens("", rest[0] ?? "auto");
      }
      case "fold":
        return this.fold(rest);
      case "pin":
        return this.pin(rest);
      case "del":
      case "rm":
      case "delete":
        return this.del(rest);
      case "grid":
        return this.grid(rest);
      case "sky":
        if (rest.length === 1 && ["open", "up", "down"].includes(rest[0])) return this.setSky(rest[0]);
        return this.toZone(rest, "sky");
      case "ground":
        return this.toZone(rest, "ground");
      case "wrap":
      case "group":
        return this.wrap(rest);
      case "into":
      case "descend":
        return this.descend(rest[0]);
      case "up":
      case "ascend":
        return this.ascend();
      case "declare":
      case "seal":
      case "chip":
        if (this.isLiminal && !rest.length) return this.ascend(true);
        return this.declareChip(rest);
      case "view": {
        const a = (rest[0] ?? "").toLowerCase();
        if (a === "new") return this.newView(rest[1] ?? "");
        if (a === "home") {
          this.present.home = this.present.active;
          this.render();
          return this.echo(`${this.view.name} is home`);
        }
        if (a === "add") return this.addToView(rest.slice(1));
        if (a === "inspect") return this.inspectView();
        if (a === "workbench" || a === "bench") {
          this.ensureBench();
          return this.switchView("systems");
        }
        if (a === "media" && !this.present.views.media) return this.parkedView("media");
        if (a) return this.switchView(a);
        return this.say(`views: ${this.present.order.join(" \xB7 ")}`, "ok");
      }
      case "zoom": {
        const a = (rest[0] ?? "").toLowerCase();
        if (a === "in") return this.setZoom(this.view.zoom * 1.2);
        if (a === "out") return this.setZoom(this.view.zoom / 1.2);
        if (a === "fit" || a === "reset" || !a) return this.setZoom(1);
        const n = Number(a.replace(/%$/, ""));
        if (!Number.isFinite(n) || n <= 0) return this.say("zoom in \xB7 out \xB7 fit \xB7 150", "no");
        return this.setZoom(n > 3 ? n / 100 : n);
      }
      case "ai":
      case "talk":
      case "chat": {
        this.makeAI(rest[0]);
        this.echo(parkedNote("ai"));
        return;
      }
      case "workbench":
      case "bench":
        this.ensureBench();
        return this.switchView("systems");
      case "creator":
      case "cx":
      case "make-extension":
        return this.openCreator((rest[0] ?? "chrome").toLowerCase().replace(/^chrome-?ext(ension)?$/, "chrome"));
      case "lines": {
        const a = (rest[0] ?? "").toLowerCase();
        if (!["on", "off", "auto"].includes(a)) return this.say("lines on \xB7 off \xB7 auto \u2014 wires in this view (gauge)", "no");
        this.view.lines = { ...this.view.lines ?? {}, all: a === "on", none: a === "off" };
        if (a === "auto") {
          delete this.view.lines.all;
          delete this.view.lines.none;
        }
        this.render();
        this.touch();
        return this.echo(`lines ${a} \u2014 gauge`);
      }
      case "fm":
      case "focusmode":
      case "expand":
      case "zen": {
        const o = rest[0] ? this.resolve(rest[0]) : this.focus;
        if (!o) return this.say("focus mode: fm <name> \u2014 or \u2922 on any box", "no");
        return this.openFocusMode(o);
      }
      case "tour":
      case "showcase":
        return this.tour();
      case "demo": {
        const w = (rest[0] ?? "").toLowerCase();
        if (w === "formula" || w === "1" || w === "fx") return this.openVisualDemo("formula");
        if (w === "pricing" || w === "2" || w === "margin") return this.openVisualDemo("pricing");
        if (w === "thermostat" || w === "3" || w === "stress" || w === "loop") return this.openVisualDemo("thermostat");
        if (w === "scene" || w === "4" || w === "visual") return this.spawnSceneDemo();
        return this.tour();
      }
      case "vibemath":
      case "vm":
        return this.openSuite("vibemath");
      case "studio":
        return this.openSuite("studio");
      case "core":
      case "coremap":
        return this.openSuite("coremap");
      case "bag":
      case "hermione":
        return this.openSuite("bag");
      case "vibepress":
      case "codec":
        return this.openSuite("vibepress");
      case "press":
        return this.pressFieldLayout();
      case "explain": {
        if (rest.length) {
          const bp = synthesizeOfflineConcept(rest.join(" "));
          return this.materializeExplanation(bp, "new-instance");
        }
        return this.openSuite("explain");
      }
      case "instance":
      case "inst": {
        if (!rest.length || rest[0] === "new" || rest[0] === "+") return void this.newInstance(rest.slice(1).join(" "));
        const n = Number(rest[0]);
        if (Number.isFinite(n) && n >= 1) return this.switchInstance(n);
        return void this.newInstance(rest.join(" "));
      }
      case "bgnote":
        return rest.length ? void this.addNote(rest.join(" ")) : this.spawnInteractiveBgNote();
      case "mylib": {
        this.libTab = "mine";
        return this.toggleLib(true);
      }
      case "image":
        return document.getElementById("eidola-img-picker")?.click();
      case "welcome": {
        this.ui.welcome = { ...this.ui.welcome, state: "open", x: null, y: null };
        this.saveUi();
        return this.applyWelcome(true);
      }
      case "tidy":
        return this.tidyDag(rest);
      case "draft": {
        const o = this.empty(void 0, line.slice(head2.length).trim());
        if (o) {
          this.focus = o;
          this.render();
          setTimeout(() => document.querySelector(`[data-scratch="${o}"]`)?.focus(), 20);
        }
        return;
      }
      case "formula":
      case "fx": {
        const expr = line.slice(head2.length).trim();
        if (!expr) return this.openQuickBox({ initialMode: "formula" });
        try {
          const p = parseInformalFormula(expr);
          return this.makeFormulaPane(p.raw, p.vars, {});
        } catch (e) {
          return this.say(e?.message ?? String(e), "no");
        }
      }
      case "dup": {
        const o = rest[0] ? this.resolve(rest[0]) : this.focus;
        if (!o) return this.say("dup <pane> — focus a box to duplicate it", "no");
        return this.duplicatePane(o);
      }
      case "workstation":
      case "inspector":
        return this.inspectView();
      case "export":
        if (this.view.creator) return this.creatorExport();
        return this.dumpBox();
      case "dump":
        return this.dumpBox();
      case "home":
        return this.openSuite("home");
      case "bridge":
        return this.openSuite("bridge");
      case "import":
        return this.openImportChip(line.slice(head2.length).trim() || void 0);
      case "share": {
        const o = rest[0] ? this.resolve(rest[0]) : this.focus;
        if (!o) return this.say("share <pane> — exports a single content-addressed chip (no secrets)", "no");
        return this.shareChip(o);
      }
      case "note":
      case "caption": {
        const t = line.slice(head2.length).trim();
        if (t.toLowerCase() === "clear") return this.clearNotes();
        if (!t) return this.say("note some words \u2014 a caption that lives in this view, never in the graph", "no");
        return this.addNote(t);
      }
      case "key": {
        const k = line.slice(head2.length).trim();
        if (!k) {
          this.toggleOptions(true);
          return this.say("paste a key in options \u2192 talking", "wait");
        }
        if (k === "forget") return this.forgetKeys();
        this.setBase({ apiKey: k });
        return this.say(`key kept by this browser only \u2014 not in any unit, config or hash`, "ok");
      }
      case "suite":
      case "suites": {
        const a = (rest[0] ?? "").toLowerCase();
        if (!a) {
          this.libTab = "suites";
          return this.toggleLib(true);
        }
        return this.openSuite(a);
      }
      case "models":
      case "keys":
      case "profiles":
        return this.openModelSettings();
      case "forget":
        return this.forgetKeys();
      case "workshop": {
        const inst = this.suites.get(rest[0] ?? "council");
        const sid2 = rest[0] ?? "council", s = SUITES.find((x) => x.id === sid2);
        const path = s?.chipPath(this.rootGraph(), this.store);
        if (!path) return this.say(`no ${sid2} in this workspace \u2014 suite ${sid2} installs it`, "no");
        return this.suiteHost().nav.workshop(path);
      }
      case "look":
      case "through":
      case "peek":
        return this.look(rest);
      case "expose": {
        const h = this.resolve(rest[0] ?? "");
        const cp = (rest[1] ?? "").split(".");
        if (!h || cp.length !== 2) return this.say("expose <container> <child>.<port> [name]", "no");
        return this.expose(h, cp[0], cp[1], rest[2]);
      }
      case "unexpose": {
        const h = this.resolve(rest[0] ?? "");
        if (!h || !rest[1]) return this.say("unexpose <container> <port>", "no");
        return this.unexpose(h, rest[1]);
      }
      case "inspect":
      case "manifest": {
        const o = rest[0] ? this.resolve(rest[0]) : null;
        if (rest[0] && !o) return this.say(`no pane \u201C${rest[0]}\u201D \u2014 inspect <name>`, "no");
        if (o) {
          this.focus = o;
          this.marked.clear();
        }
        this.toggleInsp(true);
        if (o) this.render();
        return;
      }
      case "new":
      case "pane":
      case "empty":
        this.empty();
        return;
      case "author":
      case "body":
      case "edit":
        this.openAuthor(this.resolve(rest[0] ?? "") ?? void 0);
        return;
      case "library":
      case "lib":
        this.toggleLib(true);
        return;
      case "guide":
        this.libTab = "guide";
        this.toggleLib(true);
        return;
      case "ports": {
        const o = this.resolve(rest[0] ?? "") ?? this.focus;
        if (!o) return this.say("ports <name>", "no");
        const u = this.unitOf(o);
        const ins = inPorts(u).map((p) => `${p.name}:${p.shape}${this.wireInto(o, p.name) ? "\u2190" + this.nameOf(this.wireInto(o, p.name).from[0]) : "\xB7"}`);
        const outs = outPorts(u).map((p) => `${p.name}:${p.shape}`);
        this.focus = o;
        this.toggleInsp(true);
        this.render();
        return this.say(`${this.nameOf(o)}  in[${ins.join(" ")}]  out[${outs.join(" ")}]`, "ok");
      }
      case "run":
      case "play":
        this.toggleRun();
        return;
      case "step":
        this.step();
        return;
      case "undo":
        return this.undo();
      case "redo":
        return this.redo();
      case "options":
      case "settings":
        this.toggleOptions(true);
        return;
      case "save":
        this.save();
        this.say("saved", "ok");
        return;
      case "reset": {
        let sure = rest[0] === "yes";
        if (!sure) {
          try {
            sure = confirm("discard everything?");
          } catch {
            sure = false;
          }
        }
        if (sure) {
          this.reset();
          return this.say("an empty room", "ok");
        }
        return this.say("type reset yes to discard everything", "wait");
      }
      case "help":
      case "?":
        this.el.help.classList.add("on");
        return;
    }
    const opId = ALIAS[cmd] ?? cmd;
    if (STARTER.some((a) => a.id === opId)) return this.op(opId, rest);
    this.say(`unknown: ${cmd} \u2014 try help`, "no");
  }
  async fetch(url, at) {
    if (!url) return this.say("fetch example.com", "no");
    const full = /^https?:\/\//.test(url) ? url : `https://${url}`;
    const occ = this.source("fetch", "", at);
    if (!occ) return;
    const path = this.pathOf(occ);
    this.fetchStatus[path] = "wait";
    this.render();
    this.say(`fetching ${full}\u2026`, "wait");
    try {
      const res = await window.fetch(full);
      const t = await res.text();
      this.srcValues[path] = t.slice(0, 4e3);
      this.fetchStatus[path] = "ok";
      this.say(`${this.nameOf(occ)} \u2190 ${t.length} bytes`, "ok");
    } catch {
      this.srcValues[path] = "(blocked \u2014 the browser tier can't reach this origin)";
      this.fetchStatus[path] = "no";
      this.say("blocked by CORS \u2014 most origins need the extension tier", "no");
    }
    this.safeTick();
    this.render();
  }
  // ------------------------------------------------------------ messages
  say(m, kind2 = "ok") {
    this.el.echo.textContent = m;
    this.el.echo.className = kind2 === "ok" ? "say" : kind2;
    if (this.present.opts.motion && kind2 === "ok") {
      this.el.horizon.classList.add("settling");
      setTimeout(() => this.el.horizon.classList.remove("settling"), 420);
    }
  }
  /** grey: a description changed, the world did not */
  echo(m) {
    this.el.echo.textContent = m;
    this.el.echo.className = "";
    this.touch();
  }
  // ------------------------------------------------------------ layout (sky / ground split)
  layout() {
    const h = Math.max(0, Math.min(0.72, this.effHorizon()));
    const top = 36;
    const dockH = this.ui.dockPinned ? 104 : 30;
    const avail = window.innerHeight - top - dockH;
    const skyH = Math.round(avail * h);
    const pad = skyH < 44 ? 34 : 0;
    this.el.sky.style.height = `${skyH}px`;
    this.el.horizon.style.top = `${top + skyH - 8}px`;
    const draft = this.isLiminal ? 26 : 0;
    this.el.draftbar.style.top = `${top + skyH + pad}px`;
    this.el.ground.style.top = `${top + skyH + pad + draft}px`;
    this.el.ground.style.bottom = `${dockH}px`;
    this.el.insp.style.bottom = `${dockH}px`;
    const benchEl = document.getElementById("bench");
    if (benchEl) benchEl.style.bottom = `${dockH}px`;
    this.el.wordmark.style.opacity = skyH > 92 ? "1" : "0";
    this.el.sky.style.display = skyH < 6 ? "none" : "block";
    this.el.suite.style.top = `${top + skyH + pad}px`;
    this.el.suite.style.bottom = `${this.view.suite ? 96 : dockH}px`;
    this.el.app.classList.toggle("sky-down", this.ui.sky === "down" && h === 0);
    const sb = document.getElementById("skybtn");
    if (sb) {
      sb.textContent = this.ui.sky === "open" ? "\u2601 sky" : this.ui.sky === "up" ? "\u2601 sky \u25B4" : "\u2601 sky \u25BE";
      sb.classList.toggle("on", this.ui.sky !== "open");
      sb.title = `sky: ${this.ui.sky === "open" ? "open" : this.ui.sky === "up" ? "folded up" : "folded down (hidden)"} \u2014 click to cycle`;
    }
    this.paintBg();
  }
  // ------------------------------------------------------------ render
  render() {
    if (this.focus && !this.graph.panes[this.focus]) this.focus = null;
    for (const m of [...this.marked]) if (!this.graph.panes[m]) this.marked.delete(m);
    this.renderStatus();
    this.renderTabs();
    this.renderPanes();
    this.renderWires();
    this.renderSel();
    this.renderInsp();
    this.renderBench();
    this.renderFocusMode();
    this.renderCreatorBar();
    this.renderSuite();
    if (this.el.app.classList.contains("kit") !== this.kitOn) this.applyKit();
    this.applyDockState();
    this.applyWiresMode();
    this.applyWelcome();
    this.el.hgrip.innerHTML = this.effHorizon() > 0.04 ? `<span>sky</span><button data-sky="up">fold up</button><button data-sky="down">fold down</button>` : `<span>sky</span><button data-sky="open">open</button><button data-sky="down">fold down</button>`;
  }
  /** the workbench panel: shown on the workbench view at the room's top level */
  renderBench() {
    const on = this.benchOn;
    if (this.el.app.classList.contains("bench") !== on) {
      this.el.app.classList.toggle("bench", on);
      requestAnimationFrame(() => this.renderWires());
    }
    if (!this.bench) {
      const el = document.getElementById("bench");
      if (!el) return;
      this.bench = new Workbench(this, el);
    }
    if (on) this.bench.render();
  }
  // ------------------------------------------------------------ focus mode (v0.5) — presentation only
  /** the box blown up: a large, readable place to write. Its edits are the same ordinary edits
   *  (a typed value is journalled through its door; a script's source declares a new unit). */
  fm = null;
  openFocusMode(occ, force) {
    if (!this.graph.panes[occ]) return;
    const u = this.unitOf(occ), t = this.typedAs(occ), cfg = this.graph.panes[occ].config;
    const script = !!(u.body && u.body["@"] === "host/1") && !t && u.cls !== "source";
    const fileText = isMap(cfg) && typeof cfg.text === "string";
    const objCfg = isMap(cfg);
    const mode = force ?? (t === "text" ? "text" : t === "number" ? "number" : fileText ? "filetext" : objCfg ? "config" : script ? "script" : "view");
    this.fm = { occ, path: this.pathOf(occ), mode, dirty: false };
    this.focus = occ;
    this.marked.clear();
    this.closeMenu();
    let el = document.getElementById("focusmode");
    if (!el) {
      el = document.createElement("div");
      el.id = "focusmode";
      this.el.app.appendChild(el);
    }
    this.buildFocusMode(el);
    this.render();
    this.echo(`focus mode \u2014 ${this.nameOf(occ)} \xB7 Esc or \u2921 to go back`);
  }
  closeFocusMode(commit = true) {
    const f = this.fm;
    if (!f) return;
    if (commit && f.dirty) this.commitFocusMode();
    this.fm = null;
    document.getElementById("focusmode")?.remove();
    this.render();
    this.el.omni.focus();
  }
  commitFocusMode() {
    const f = this.fm;
    if (!f || !this.graph.panes[f.occ]) return;
    const ta = document.querySelector("#focusmode .fm-edit");
    if (!ta) return;
    if (f.mode === "text" || f.mode === "number") {
      this.editing = f.path;
      this.commitEdit(f.path, ta.value);
    } else if (f.mode === "filetext" || f.mode === "config") {
      const cur = this.graph.panes[f.occ].config;
      let next;
      if (f.mode === "filetext") next = { ...cur, text: ta.value };
      else {
        try {
          next = JSON.parse(ta.value);
        } catch (e) {
          return this.say(`not JSON: ${e.message}`, "no");
        }
      }
      this.edit((g) => graph({ ...g.panes, [f.occ]: { ...g.panes[f.occ], config: next } }, g.wires), `${this.nameOf(f.occ)} \xB7 config`);
      this.safeTick();
      this.render();
      this.touch();
    } else if (f.mode === "script") {
      this.openAuthor(f.occ);
      if (this.draft) {
        this.draft.src = ta.value;
        this.applyAuthor();
      }
      if (this.el.author.classList.contains("on")) {
        const m = this.el.authorBody.querySelector("#a-err")?.textContent;
        this.closeAuthor();
        if (m) this.say(m, "no");
        return;
      }
    }
    f.dirty = false;
    this.paintFocusModeState();
    document.querySelector("#focusmode .fm-edit")?.focus();
  }
  paintFocusModeState() {
    const st = document.querySelector("#focusmode .fm-state");
    if (!st || !this.fm) return;
    const ta = document.querySelector("#focusmode .fm-edit");
    const words = ta ? ta.value.trim() ? ta.value.trim().split(/\s+/).length : 0 : 0;
    st.textContent = (this.fm.dirty ? "\u25CF not yet in the room \u2014 Ctrl+Enter or close to commit" : "\u2713 in the room") + (ta && (this.fm.mode === "text" || this.fm.mode === "filetext") ? ` \xB7 ${words} words` : "");
    st.classList.toggle("dirty", this.fm.dirty);
  }
  buildFocusMode(el) {
    const f = this.fm;
    const occ = f.occ, u = this.unitOf(occ);
    const lang = languageOf(u.body);
    const targets = Object.keys(this.graph.panes).filter((o) => o !== occ && this.freeIns(o).length);
    const outs = outPorts(u);
    let editor = "";
    if (f.mode === "text") editor = `<textarea class="fm-edit fm-prose" spellcheck="true" placeholder="write\u2026">${esc5(String(this.srcValues[f.path] ?? ""))}</textarea>`;
    else if (f.mode === "number") editor = `<input class="fm-edit fm-num" value="${esc5(String(this.srcValues[f.path] ?? 0))}"/>`;
    else if (f.mode === "script") editor = `<textarea class="fm-edit fm-code" spellcheck="false">${esc5(String(u.body.src))}</textarea>`;
    else if (f.mode === "filetext") editor = `<textarea class="fm-edit fm-code" spellcheck="false">${esc5(String(this.graph.panes[occ].config.text))}</textarea>`;
    else if (f.mode === "config") editor = `<textarea class="fm-edit fm-code" spellcheck="false">${esc5(JSON.stringify(this.graph.panes[occ].config, null, 2))}</textarea>`;
    el.innerHTML = `<div class="fm-card">
    <div class="fm-hd"><span class="tag">${esc5(occ)}</span><b>${esc5(this.nameOf(occ))}</b><span class="fm-kind">${esc5(this.kindOf(occ))}${f.mode === "script" ? ` \xB7 ${esc5(lang ?? "js")}` : f.mode === "filetext" ? ` \xB7 ${esc5(String(this.graph.panes[occ].config.path ?? ""))}` : f.mode === "config" ? " \xB7 config" : ""}</span>
      ${(f.mode === "config" || f.mode === "filetext") && u.body && u.body["@"] === "host/1" ? `<button data-fm-act="body" title="edit the unit's body instead of its config">body</button>` : ""}
      <span class="fm-sp"></span>
      ${outs.length && targets.length ? `<label class="fm-pipe">pipe ${esc5(outs[0].name)} to <select id="fm-pipe"><option value="">\u2026</option>${targets.map((o) => `<option value="${esc5(o)}">${esc5(this.nameOf(o))}</option>`).join("")}</select></label>` : ""}
      ${u.cls === "container" ? `<button data-fm-act="descend">explore inside</button>` : `<button data-fm-act="bench">see it on the workbench</button>`}
      <button data-fm-act="close" title="back to the field (Esc)">\u2921 back</button></div>
    <div class="fm-bd">${editor || `<div class="fm-view"></div>`}</div>
    <div class="fm-ft"><span class="fm-state"></span><span>${f.mode === "view" ? "read-only here: this box computes its value \u2014 change what feeds it, or its body" : f.mode === "script" ? "Ctrl+Enter applies: a new body is a new unit id (content)" : f.mode === "filetext" || f.mode === "config" ? "Ctrl+Enter commits \xB7 the config is content: it moves the graph hash, and undo takes it back" : "Ctrl+Enter commits \xB7 the value enters through the box's door, journalled like any edit"}</span></div></div>`;
    for (const k of ["mousedown", "dblclick", "wheel", "paste", "contextmenu"]) el.addEventListener(k, (ev) => ev.stopPropagation());
    el.addEventListener("keydown", (ev) => {
      ev.stopPropagation();
      if (ev.key === "Escape") {
        ev.preventDefault();
        this.closeFocusMode();
      } else if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) {
        ev.preventDefault();
        this.commitFocusMode();
      } else if (ev.key === "Tab" && f.mode === "script") {
        ev.preventDefault();
        const t = ev.target;
        const a = t.selectionStart;
        t.setRangeText("  ", a, t.selectionEnd, "end");
        f.dirty = true;
        this.paintFocusModeState();
      }
    });
    el.addEventListener("input", (ev) => {
      if (ev.target.classList.contains("fm-edit")) {
        f.dirty = true;
        this.paintFocusModeState();
      }
    });
    el.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-fm-act]");
      if (ev.target === el) return this.closeFocusMode();
      if (!b) return;
      const a = b.dataset.fmAct;
      if (a === "close") return this.closeFocusMode();
      if (a === "bench") {
        this.closeFocusMode();
        this.ensureBench();
        this.switchView("systems");
        this.focusPane(occ);
        return;
      }
      if (a === "descend") {
        this.closeFocusMode();
        return this.descend(this.nameOf(occ));
      }
      if (a === "body") {
        this.closeFocusMode();
        return this.openFocusMode(occ, "script");
      }
    });
    el.querySelector("#fm-pipe")?.addEventListener("change", (ev) => {
      const to = ev.target.value;
      if (!to) return;
      const free = this.freeIns(to);
      if (free.length && this.connect([occ, outs[0].name], [to, free[0].name])) this.say(`${this.nameOf(occ)}.${outs[0].name} \u2192 ${this.nameOf(to)}.${free[0].name} \u2014 a wire, content like any other`, "ok");
      ev.target.value = "";
    });
    const ed = el.querySelector(".fm-edit");
    if (ed) {
      setTimeout(() => {
        ed.focus();
        if (ed.tagName === "TEXTAREA") ed.setSelectionRange(ed.value.length, ed.value.length);
      }, 0);
    }
    this.paintFocusModeState();
  }
  /** a computed box's value, kept live while it is blown up */
  renderFocusMode() {
    const f = this.fm;
    if (!f) return;
    if (!this.graph.panes[f.occ]) {
      this.fm = null;
      document.getElementById("focusmode")?.remove();
      return;
    }
    const v = document.querySelector("#focusmode .fm-view");
    if (v) {
      const m = this.pv(f.occ);
      const big = { ...m ?? { x: 0, y: 0, zone: "ground", lens: "auto", folded: false }, w: 900, h: 600, lens: m?.lens ?? "auto", fixed: true };
      v.innerHTML = this.renderValue(f.occ, this.unitOf(f.occ), big);
    }
  }
  // ------------------------------------------------------------ effects that leave as files (v0.5)
  /** the head's side of an export effect: zip the folder the graph computed, and hand it to the browser */
  lastDownload = null;
  download(name, files) {
    const text = {};
    for (const [k, v] of Object.entries(files)) if (typeof v === "string" && !k.includes("..") && !k.startsWith("/")) text[k] = v;
    const bytes = zip(text);
    this.lastDownload = { name, files: Object.keys(text).sort(), bytes: bytes.length };
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/zip" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3e4);
    this.say(`exported ${name} \u2014 ${Object.keys(text).length} files, ${bytes.length} bytes. Unzip it, then chrome://extensions \u2192 Load unpacked`, "ok");
  }
  // ------------------------------------------------------------ creator views (v0.5)
  /** a creator view: a field laid out for making one kind of thing. Its boxes are ordinary content;
   *  its layout, branches and line toggles are presentation. The first one builds Chrome extensions. */
  openCreator(id2 = "chrome") {
    if (id2 !== "chrome") return this.say(`no creator view \u201C${id2}\u201D \u2014 creator chrome`, "no");
    if (this.levels.length !== 1) return this.say("go back up to the room first \u2014 a draft is open", "no");
    const vid = "cx-chrome";
    if (this.present.views[vid]) {
      this.toggleLib(false);
      return this.switchView(vid);
    }
    this.present.views[vid] = { id: vid, name: "chrome ext", members: {}, showsAll: false, horizon: 0.12, rich: false, zoom: 1, creator: "chrome", branch: {}, lines: { manifest: true, files: true } };
    if (!this.present.order.includes(vid)) this.present.order.push(vid);
    this.toggleLib(false);
    this.present.active = vid;
    this.marked.clear();
    this.focus = null;
    this.layout();
    const was = this.assembling;
    this.assembling = true;
    try {
      this.batch(() => this.scaffoldChrome());
    } finally {
      this.assembling = was;
    }
    this.safeTick();
    this.render();
    this.touch();
    this.say("a Chrome extension: files on the left, the manifest in the middle, the check and the export on the right. Every box is content \u2014 open any of them (\u2922) and change it.", "ok");
  }
  scaffoldChrome() {
    const v = this.view, at = (x, y) => ({ x, y, zone: "ground" });
    const put2 = (lib2, x, y, branch, name, config, w = 220, h = 112) => {
      const o = this.fromLibrary(cxUnit(lib2), at(x, y), void 0, config);
      const m = this.pv(o);
      m.w = w;
      m.h = h;
      m.fixed = true;
      this.present.label[this.pathOf(o)] = name;
      v.branch[this.pathOf(o)] = branch;
      return o;
    };
    const S = CX_STARTER;
    const bg = put2("cxfile", 20, 108, "files", "background.js", S.background, 275, 122);
    const cs = put2("cxfile", 20, 240, "files", "content.js", S.content, 275, 122);
    const pu = this.addPane(popupChip(this.store), "chip", at(20, 372));
    {
      const m = this.pv(pu);
      Object.assign(m, { w: 275, h: 178, open: true, fixed: true });
      this.present.label[this.pathOf(pu)] = "popup";
      v.branch[this.pathOf(pu)] = "files";
    }
    const op = put2("cxfile", 20, 560, "files", "options.html", S.options, 275, 114);
    const mf = put2("cxmanifest", 325, 186, "manifest", "manifest.json", S.manifest, 305, 368);
    const ck = put2("cxcheck", 660, 134, "manifest", "check", void 0, 285, 166);
    const bd = put2("cxbundle", 660, 336, "manifest", "bundle", void 0, 285, 146);
    const btn = this.fromLibrary(STARTER.find((a) => a.id === "button"), at(975, 346));
    this.present.label[this.pathOf(btn)] = "export";
    v.branch[this.pathOf(btn)] = "manifest";
    const ex = put2("cxexport", 975, 472, "manifest", "export .zip", void 0, 205, 94);
    this.connect([bg, "file"], [mf, "background"]);
    this.connect([cs, "file"], [mf, "content"]);
    this.connect([pu, "files"], [mf, "popup"]);
    this.connect([op, "file"], [mf, "options"]);
    this.connect([mf, "manifest"], [ck, "manifest"]);
    this.connect([mf, "files"], [ck, "files"]);
    this.connect([mf, "manifest"], [bd, "manifest"]);
    this.connect([mf, "files"], [bd, "files"]);
    this.connect([bd, "bundle"], [ex, "bundle"]);
    this.connect([btn, "out"], [ex, "go"]);
    this.graph.panes[ex] && this.edit((g) => graph({ ...g.panes, [ex]: { ...g.panes[ex], pinned: true } }, g.wires), "");
    v.notes = [
      { x: 20, y: 54, w: 275, title: "files branch", text: "each box is one file \u2014 its config is the file. The popup is a sub-chip: look through it." },
      { x: 325, y: 136, w: 305, title: "manifest branch", text: "what you declare (config) + what is wired in = manifest.json" },
      { x: 660, y: 78, w: 285, title: "check", text: "red when a file uses an API without its permission, or points at a file that is not there" },
      { x: 975, y: 288, w: 210, title: "export", text: "press \u2192 a zip you can load unpacked" }
    ];
    this.focus = mf;
  }
  /** the creator bar: what this view is for, its line toggles, the check, the export */
  renderCreatorBar() {
    let bar = document.getElementById("cxbar");
    const v = this.view;
    if (!v.creator || this.levels.length !== 1) {
      if (bar) bar.style.display = "none";
      return;
    }
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "cxbar";
      this.el.app.appendChild(bar);
      bar.addEventListener("click", (ev) => this.onCreatorBar(ev));
      bar.addEventListener("mousedown", (ev) => ev.stopPropagation());
    }
    bar.style.display = "flex";
    bar.style.top = `${parseInt(this.el.ground.style.top || "78", 10) + 6}px`;
    const report = Object.keys(this.graph.panes).map((o) => this.outValue(o, "report")).find((x) => isMap(x) && x["@"] === "check/1");
    const probs = report?.problems ?? [];
    const errs = probs.filter((x) => x.level === "error").length, warns = probs.length - errs;
    const L2 = v.lines ?? {};
    bar.innerHTML = `<span class="cx-name">\u25E7 CHROME EXTENSION</span>
    <span class="cx-g">lines <button data-cx="lines" data-v="manifest" class="${L2.manifest !== false ? "on" : ""}">manifest</button><button data-cx="lines" data-v="files" class="${L2.files !== false ? "on" : ""}">files</button></span>
    <span class="cx-check ${report ? errs ? "bad" : "good" : ""}">${report ? (errs ? `\u2717 ${errs} problem${errs > 1 ? "s" : ""}` : "\u2713 check passes") + (warns ? ` \xB7 ${warns} note${warns > 1 ? "s" : ""}` : "") : "no check box"}</span>
    <span class="cx-g"><button data-cx="wing">\u25A6 extension wing</button><button data-cx="export">\u21E9 export .zip</button><button data-cx="bench">workbench</button></span>${this.lastDownload ? `<span class="cx-last" title="${esc5(this.lastDownload.files.join(", "))}">last: ${esc5(this.lastDownload.name)} \xB7 ${this.lastDownload.bytes} B \u2014 unzip, then chrome://extensions \u2192 Load unpacked</span>` : ""}`;
    bar.title = probs.map((x) => `${x.level}: ${x.msg}`).join("\n");
  }
  onCreatorBar(ev) {
    const b = ev.target.closest("[data-cx]");
    if (!b) return;
    const v = this.view;
    if (b.dataset.cx === "lines") {
      v.lines = { ...v.lines ?? {}, [b.dataset.v]: v.lines?.[b.dataset.v] === false };
      this.render();
      this.touch();
      return this.echo(`lines \xB7 ${b.dataset.v} ${v.lines[b.dataset.v] ? "shown" : "hidden"} \u2014 gauge`);
    }
    if (b.dataset.cx === "wing") {
      this.libTab = "cx-chrome";
      return this.toggleLib(true);
    }
    if (b.dataset.cx === "bench") {
      this.ensureBench();
      return this.switchView("systems");
    }
    if (b.dataset.cx === "export") return this.creatorExport();
  }
  /** the bar's export, and `export` typed in a creator view: press the field's own export button (a door press) */
  creatorExport() {
    const btn = Object.keys(this.graph.panes).find((o) => this.widgetOf(o) === "press" && this.graph.wires.some((w) => w.from[0] === o && this.unitOf(w.to[0]).powers.includes("world") && this.kindOf(w.to[0]) === "cxexport"));
    if (!btn) return this.say("no export button wired to an export box here", "no");
    this.fire(btn, 1);
  }
  renderStatus() {
    const l = this.level;
    this.el.app.classList.toggle("liminal", this.isLiminal);
    if (this.isLiminal) {
      const t = l.title;
      const n = Object.keys(this.graph.panes).length;
      this.el.draftbar.innerHTML = `<span>\u25C8 <b>${esc5(t)}</b> is a draft <span class="dim">\u2014 mutable, playable, and it has no identity yet. Nothing here is stored until you declare it.</span></span><span class="dim">${n} inside</span>` + (this.insideDraft ? `<span><button data-up="1">up \u238B</button> <button data-declare="1">declare &amp; up</button></span>` : `<button data-declare="1">declare &amp; ascend \u238B</button>`);
      this.el.draftbar.onclick = (ev) => {
        const t2 = ev.target;
        if (t2.closest("[data-up]")) this.ascend();
        else if (t2.closest("[data-declare]")) this.ascend(true);
      };
    }
    const showHash = this.present.opts.hash !== "never";
    this.el.hashwrap.style.display = showHash ? "" : "none";
    if (l.kind === "root") {
      const h = l.engine.graphHash();
      const moved = this.lastTrackedHash !== "" && this.lastTrackedHash !== h;
      if (moved) { this.gaugeMoves = 0; this.updateInvarianceBadge(true); } else if (!this.lastTrackedHash) { this.updateInvarianceBadge(false); }
      this.lastTrackedHash = h;
      this.lastHash = h;
      const drafts = Object.keys(l.engine.root.panes).filter((o) => this.isDraftPane(o)).length;
      const shortH = h.startsWith("sha256:") ? h.slice(7, 15) : h.slice(0, 8);
      this.el.hash.textContent = drafts ? `${drafts} draft${drafts > 1 ? "s" : ""}` : shortH;
      this.el.hashwrap.classList.toggle("draft", drafts > 0);
      this.el.tickno.textContent = `t${l.engine.tickIndex}`;
      if (this._bridgeSubs?.size) {
        const snapKey = `${h}|${l.engine.tickIndex}|${this.present.active}`;
        if (this._lastBridgeKey !== snapKey) {
          this._lastBridgeKey = snapKey;
          for (const fn of this._bridgeSubs) try {
            fn({ hash: h, tick: l.engine.tickIndex, view: this.present.active });
          } catch {
          }
        }
      }
    } else {
      this.el.hash.textContent = "no identity yet";
      this.el.tickno.textContent = "t\u2014";
    }
  }
  renderTabs() {
    const crumb = this.levels.slice(1).map((l) => l.title);
    const tabs = this.present.order.filter((id2) => !PARKED_VIEWS.has(id2) || id2 === this.present.active).map((id2) => {
      const v = this.present.views[id2];
      const canClose = id2 !== "free" && id2 !== "systems";
      return `<button class="tab${id2 === this.present.active ? " on" : ""}" data-view="${id2}">${esc5(v.name)}${this.present.home === id2 ? `<span class="home">\u25C6</span>` : ""}${canClose ? `<span class="tx" data-closeview="${esc5(id2)}" title="close tab (gauge only)">×</span>` : ""}</button>`;
    }).join("");
    const inside = crumb.length ? `<button class="tab on" data-up="1">\u25B8 ${esc5(crumb[crumb.length - 1])} \xB7 ${this.insideDraft ? "up" : "declare &amp; up"}</button>` : "";
    this.el.tabs.innerHTML = inside || tabs + `<button class="tab-add" data-newview="1">+</button>`;
    this.renderInstBar();
  }
  renderInstBar() {
    const bar = document.getElementById("instbar");
    if (!bar) return;
    if (this.view.suite || this.view.showsAll || this.levels.length > 1) {
      bar.style.display = "none";
      return;
    }
    bar.style.display = "flex";
    const map = this.instMap();
    const ci = this.curInst();
    const keys = Object.keys(map).map(Number).filter((n) => Number.isFinite(n) && n >= 1).sort((a, b) => a - b);
    const counts = new Map();
    for (const occ of Object.keys(this.graph.panes)) {
      const m = this.view.members[this.pathOf(occ)];
      if (m && !m.tuck) {
        const k = Number(m.inst) || 1;
        counts.set(k, (counts.get(k) || 0) + 1);
      }
    }
    const spawnNew = Boolean(this.ui?.spawnNewInst);
    bar.innerHTML =
      `<span class="ilbl" title="Instances within this view — pure Law 8 gauge spaces over the same Core graph">space</span>` +
      keys.map((n) => {
        const nm = map[String(n)] || `Instance ${n}`;
        const cnt = counts.get(n) || 0;
        const on = n === ci;
        return `<button type="button" class="${on ? "on" : ""}" data-inst="${n}" title="Click to switch · Double-click to rename (${cnt} box${cnt === 1 ? "" : "es"}, pure gauge)">${n}·${esc5(nm)}${cnt ? ` <span style="opacity:.6">(${cnt})</span>` : ""}${n > 1 ? `<span class="ix" data-delinst="${n}" title="Close instance (moves boxes to Main)">×</span>` : ""}</button>`;
      }).join("") +
      `<button type="button" data-newinst="1" title="Open a clean new Instance inside this view (same Core graph, zero clutter)">+</button>` +
      `<span class="i-sep"></span>` +
      `<button type="button" class="i-spawn ${spawnNew ? "new" : ""}" data-togglespawn="1" title="Where multi-box rigs/imports land by default">spawn: ${spawnNew ? "+new" : "here"}</button>`;
  }
  renderInstPortals(occ) {
    if (this.view.showsAll || this.levels.length > 1) return "";
    const ci = this.curInst();
    const map = this.instMap();
    const badges = [];
    for (const w of this.graph.wires) {
      if (w.from[0] === occ) {
        const om = this.pv(w.to[0]);
        const oi = om ? (Number(om.inst) || 1) : ci;
        if (oi !== ci) {
          badges.push(`<span class="inst-portal" data-goto-inst="${oi}" data-goto-occ="${esc5(w.to[0])}" title="Wired to ${esc5(this.nameOf(w.to[0]))}.${esc5(w.to[1])} in ${esc5(map[String(oi)] || `Instance ${oi}`)} — click to jump">↗ ${oi}·${esc5(map[String(oi)] || "")}: ${esc5(this.nameOf(w.to[0]))}</span>`);
        }
      } else if (w.to[0] === occ) {
        const om = this.pv(w.from[0]);
        const oi = om ? (Number(om.inst) || 1) : ci;
        if (oi !== ci) {
          badges.push(`<span class="inst-portal" data-goto-inst="${oi}" data-goto-occ="${esc5(w.from[0])}" title="Fed by ${esc5(this.nameOf(w.from[0]))}.${esc5(w.from[1])} in ${esc5(map[String(oi)] || `Instance ${oi}`)} — click to jump">↙ ${oi}·${esc5(map[String(oi)] || "")}: ${esc5(this.nameOf(w.from[0]))}</span>`);
        }
      }
    }
    return badges.length ? `<div class="inst-portals">${badges.join("")}</div>` : "";
  }
  renderSel() {
    const n = this.marked.size;
    this.el.selchip.style.display = n ? "" : "none";
    if (n) this.el.selchip.textContent = [...this.marked].map((o) => this.nameOf(o)).join(" ");
  }
  renderPanes() {
    const skyF = document.createDocumentFragment(), grF = document.createDocumentFragment();
    for (const occ of this.visible()) {
      const m = this.pv(occ), path = this.pathOf(occ), u = this.unitOf(occ);
      const kind2 = this.kindOf(occ);
      const lit = this.focus === occ, marked = this.marked.has(occ);
      const live = this.ran.includes(path) || this.graph.panes[occ].pinned;
      const [th, ts] = toneOf(this.graph.panes[occ].unit);
      const d = document.createElement("div");
      const isEmpty = u.cls === "container" && !u.body && !(u.graph && Object.keys(u.graph.panes).length);
      const isDraft = this.isDraftPane(occ);
      d.className = `pane${lit ? " lit" : ""}${marked ? " marked" : ""}${m.folded ? " folded" : ""}${isEmpty ? " isempty" : ""}${isDraft ? " isdraft" : ""}${!live && this.present.opts.recede && !lit ? " quiet" : ""}${this.pulses.has(path) ? " pulse" : ""}${this.routeFrom === occ ? " marked" : ""}${(() => {
        const r = this.outValue(occ, "report");
        return isMap(r) && r["@"] === "check/1" ? r.ok === false ? " flagged" : " checked" : "";
      })()}`;
      d.style.cssText = `left:${m.x}px;top:${m.y}px;width:${m.w}px;height:${m.h}px;--tone:${th};--tone-s:${ts}%`;
      d.dataset.occ = occ;
      const label = this.present.label[path];
      d.innerHTML = `
      <div class="hd">
        <span class="tag">${esc5(occ)}</span>
        ${label ? `<span class="name">${esc5(label)}</span>` : `<span class="name">${esc5(kind2)}</span>`}
        ${this.graph.panes[occ].pinned ? `<span class="mk" title="pinned">\u25C8</span>` : ""}
        ${isDraft ? `<span class="draftmk" data-declare="${esc5(occ)}" title="a draft \u2014 no identity yet. Click to declare it into one thing.">draft</span>` : ""}
        ${u.cls === "container" && !isDraft ? `<span class="mk" title="a declared container">\u25A3</span>` : ""}
        <button class="fmb" data-fm="${esc5(occ)}" title="focus mode \u2014 blow this box up to read or write in it">\u2922</button>
      </div>
      <div class="bd">${this.renderValue(occ, u, m)}</div>
      ${this.renderLits(occ, u)}
      ${this.renderInstPortals(occ)}
      <div class="ft">${esc5(this.footFor(occ, u))}</div>
      ${this.renderDots(occ, u)}
      <div class="rz" data-rz="1"></div>`;
      (m.zone === "sky" ? skyF : grF).appendChild(d);
    }
    const allNotes = this.view.notes ?? [];
    for (const n of this.notesHere()) {
      const idx = allNotes.indexOf(n);
      const d = document.createElement("div");
      const isEd = this.editingNote === n;
      d.className = `note${isEd ? " editing" : ""}`;
      d.dataset.noteIdx = String(idx);
      d.style.cssText = `left:${n.x}px;top:${n.y}px;width:${n.w}px`;
      if (isEd) {
        d.innerHTML =
          `<input class="note-ed-t" data-note-title="${idx}" placeholder="HEADING (OPTIONAL)" value="${esc5(n.title ?? "")}"/>` +
          `<textarea class="note-ed-b" data-note-body="${idx}" placeholder="Write directly on the background (pure gauge — never moves graphHash)…">${esc5(n.text ?? "")}</textarea>` +
          `<div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;font:10px var(--mono);color:var(--ink4)"><span>pure gauge · ◇ still</span><button type="button" data-note-done="${idx}" style="color:var(--amber);border:1px solid var(--edge-lit);border-radius:5px;padding:1px 8px">done ↵</button></div>`;
      } else {
        d.title = "Double-click to edit · Drag to move (pure gauge)";
        d.innerHTML =
          `<span class="nx" data-note-del="${idx}" title="Remove background caption (gauge)">✕</span>` +
          (n.title ? `<b>${esc5(n.title)}</b>` : "") +
          `<span>${esc5(n.text || "double-click to write…").replace(/`([^`]+)`/g, "<code>$1</code>")}</span>` +
          `<div class="nrz" data-note-rz="${idx}" title="Drag to widen"></div>`;
      }
      (n.zone === "sky" ? skyF : grF).appendChild(d);
    }
    this.el.skyHost.innerHTML = "";
    this.el.skyHost.appendChild(skyF);
    this.el.groundHost.replaceChildren(this.el.wires, grF);
    this.sizeGround();
    for (const occ of this.visible()) {
      const el = document.querySelector(`[data-occ="${occ}"]`);
      if (el) this.fit(el, occ, this.pv(occ));
    }
    if (this.editing) {
      const ed = document.querySelector(`[data-edit="${this.editing}"]`);
      if (ed) {
        this.attachEditor(ed);
        if (document.activeElement !== ed) {
          ed.focus();
          if (ed.tagName !== "TEXTAREA") ed.select();
        }
      }
    }
    if (this.pulses.size) setTimeout(() => {
      this.pulses.clear();
    }, 560);
  }
  /**
   * Focus and marking are presentation. Repaint the CLASSES, never rebuild the nodes — a
   * rebuild between the two halves of a double-click destroys the double-click.
   */
  paintFocus() {
    for (const el of Array.from(this.el.skyHost.children).concat(Array.from(this.el.groundHost.children))) {
      const o = el.dataset.occ;
      if (!o) continue;
      el.classList.toggle("lit", this.focus === o);
      el.classList.toggle("marked", this.marked.has(o) || this.routeFrom === o);
    }
    this.renderWires();
    this.renderSel();
    this.renderInsp();
  }
  /** value + liveness only. Never rebuilds a node, so nothing under the cursor is disturbed. */
  refresh() {
    const run = document.getElementById("base-run");
    if (run) run.textContent = this.running ? "\u2161 pause" : "\u25B6 run";
    this.renderStatus();
    if (this.view.suite) this.suites.get(this.view.suite)?.refresh();
    for (const occ of this.visible()) {
      const el = document.querySelector(`[data-occ="${occ}"]`);
      if (!el) return this.render();
      const m = this.pv(occ), path = this.pathOf(occ), u = this.unitOf(occ);
      if (this.editing !== path && this.holding !== occ) {
        const bd = el.querySelector(".bd");
        const html = this.renderValue(occ, u, m);
        if (bd && bd.innerHTML !== html && !(bd.contains(document.activeElement) && document.activeElement?.tagName === "INPUT")) bd.innerHTML = html;
      }
      this.fit(el, occ, m);
      const live = this.ran.includes(path) || this.graph.panes[occ].pinned;
      el.classList.toggle("quiet", !live && this.present.opts.recede && this.focus !== occ);
      if (this.pulses.has(path) && this.present.opts.motion) {
        el.classList.remove("pulse");
        void el.offsetWidth;
        el.classList.add("pulse");
      }
    }
  }
  // Keyed by this view's actual member, not an occurrence name (views have independent sizes).
  fitContent = /* @__PURE__ */ new WeakMap();
  /** Fit intrinsic content, never the previous flex-filled viewport. A cache makes unrelated
   * clicks a no-op. Measure an offscreen auto-height clone, not the stretched live .bd.
   * Footer/border/literal strip are included exactly once. No content/hash is edited. */
  fit(el, occ, m) {
    if (m.fixed || m.folded || this.unitOf(occ).cls === "container" || this.editing === this.pathOf(occ)) return;
    const bd = el.querySelector(".bd");
    if (!bd) return;
    const sig = JSON.stringify([m.w, m.lens, bd.innerHTML, el.querySelector(".lts")?.innerHTML ?? "", el.querySelector(".ft")?.textContent]);
    if (this.fitContent.get(m) === sig) return;
    if (m.h0 === void 0) m.h0 = m.h;
    const probe = el.cloneNode(true);
    probe.removeAttribute("data-occ");
    probe.style.cssText += `;height:auto;min-height:0;max-height:none;visibility:hidden;pointer-events:none;left:-10000px;top:0;transition:none;animation:none`;
    const body = probe.querySelector(".bd");
    body.style.cssText = "flex:none;height:auto;min-height:0;max-height:none;overflow:visible";
    el.parentElement.appendChild(probe);
    const want = Math.ceil(Math.min(520, Math.max(m.h0, probe.offsetHeight)));
    probe.remove();
    this.fitContent.set(m, sig);
    if (Math.abs(want - m.h) > 1) {
      m.h = want;
      el.style.height = `${want}px`;
      this.renderWires();
      this.sizeGround();
    }
  }
  /** the ground has no edge: it is always the work plus room to keep going */
  sizeGround() {
    const z = this.view.zoom;
    let w = 0, h = 0;
    for (const o of this.visible()) {
      const m = this.pv(o);
      if (m.zone !== "ground") continue;
      w = Math.max(w, m.x + m.w);
      h = Math.max(h, m.y + m.h);
    }
    for (const n of this.notesHere()) if ((n.zone ?? "ground") === "ground") {
      w = Math.max(w, n.x + n.w);
      h = Math.max(h, n.y + noteHeight(n));
    }
    const W = Math.max(w + 600, this.el.ground.clientWidth / z + 200);
    const H = Math.max(h + 500, this.el.ground.clientHeight / z + 160);
    this.el.groundHost.style.width = `${W}px`;
    this.el.groundHost.style.height = `${H}px`;
    this.el.groundHost.style.transform = z === 1 ? "" : `scale(${z})`;
    this.el.gcanvas.style.width = `${W * z}px`;
    this.el.gcanvas.style.height = `${H * z}px`;
    const wires = this.el.wires;
    wires.style.width = `${W}px`;
    wires.style.height = `${H}px`;
    this.el.zoomtag.textContent = z === 1 ? "" : `${Math.round(z * 100)}%`;
  }
  /** zoom is presentation: it cannot move the hash, so it lives on the view */
  setZoom(z, anchor) {
    if (!Number.isFinite(z) || z <= 0) return;
    const nz = Math.max(0.35, Math.min(2.5, Number(z.toFixed(3))));
    const old = this.view.zoom;
    if (nz === old) return;
    const g = this.el.ground;
    const ax = anchor ? anchor.x : g.clientWidth / 2, ay = anchor ? anchor.y : g.clientHeight / 2;
    const wx = (g.scrollLeft + ax) / old, wy = (g.scrollTop + ay) / old;
    this.view.zoom = nz;
    this.render();
    g.scrollLeft = wx * nz - ax;
    g.scrollTop = wy * nz - ay;
    this.echo(`zoom ${Math.round(nz * 100)}%`);
  }
  /**
   * LOOK THROUGH. The container's interior drawn inside the container's own rectangle: a
   * viewport, not a journey. The values are the real ones — nesting is already flattened, so
   * sigma holds `parent/child#port` and nothing extra has to be computed. Two of these open
   * at once is two sublayers worked on at the same time.
   */
  renderThrough(occ, inside) {
    const base = this.pathOf(occ);
    const kids = Object.keys(inside.panes);
    const cells = kids.map((k, i) => {
      const cp = `${base}/${k}`;
      const cu = this.store.unit(inside.panes[k].unit);
      const op = outPorts(cu)[0]?.name;
      const v = op ? this.valueAt(`${cp}#${op}`) : void 0;
      const cols = kids.length > 6 ? 3 : 2;
      const pos = this.present.inner[cp] ?? [12 + i % cols * 104, 10 + Math.floor(i / cols) * 52];
      this.present.inner[cp] = pos;
      const [th, ts] = toneOf(inside.panes[k].unit);
      const ran = this.ran.includes(cp);
      const ins = inPorts(cu), outs = outPorts(cu);
      const bound = (nm, dir) => inside.wires.some((w) => dir === "in" ? w.to[0] === k && w.to[1] === nm : w.from[0] === k && w.from[1] === nm);
      const dots = (ps, dir) => ps.map((pp) => `<span class="sdot ${dir}${bound(pp.name, dir) ? " on" : ""}" data-dot="${esc5(pp.name)}"
         data-dir="${dir}" data-sub="${esc5(k)}" data-in="${esc5(occ)}"
         title="${esc5(pp.name)} \xB7 ${esc5(pp.shape)} \u2014 drag to another port, or out to the wall to expose"></span>`).join("");
      return `<div class="sub${ran ? " ran" : ""}" data-sub="${esc5(k)}" data-in="${esc5(occ)}"
      style="left:${pos[0]}px;top:${pos[1]}px;--tone:${th};--tone-s:${ts}%">
      <span class="sports in">${dots(ins, "in")}</span>
      <span class="sports out">${dots(outs, "out")}</span>
      <span class="stag" data-ecfg="${esc5(k)}" data-in="${esc5(occ)}" title="double-click to edit this unit's config (it is content: the chip becomes a new version)">${esc5(k)}</span>
      <span class="sdel" data-sdel="${esc5(k)}" data-in="${esc5(occ)}" title="remove from this chip">\xD7</span>
      <span class="sval"${this.doorAt(cu, cp) === "typed" ? ` data-esrc="${esc5(cp)}" title="click to type a value"` : ""}>${v === void 0 ? "\u2014" : isFileV(v) ? esc5(String(v.path)) : Array.isArray(v) && v.length && v.every(isFileV) ? esc5(v.map((f) => String(f.path)).join(" + ")) : esc5(short(v))}</span>
    </div>`;
    }).join("");
    const wires = inside.wires.filter((w) => w.from[0] !== "@in" && w.to[0] !== "@out").map((w) => {
      const a = this.present.inner[`${base}/${w.from[0]}`], b = this.present.inner[`${base}/${w.to[0]}`];
      if (!a || !b) return "";
      return `<line x1="${a[0] + 96}" y1="${a[1] + 15}" x2="${b[0]}" y2="${b[1] + 15}"/>`;
    }).join("");
    const u = this.unitOf(occ);
    const seam = this.isDraftPane(occ) ? null : seamFace(this.store, this.graph.panes[occ].unit);
    const edge = (dir) => u.ports.filter((pp) => pp.dir === dir).map((pp) => `<span class="bport ${dir}" data-bport="${esc5(pp.name)}" data-in="${esc5(occ)}"
      title="boundary ${dir} port \u2014 click to remove">${esc5(pp.name)}</span>`).join("");
    return `<div class="through" data-through="${esc5(occ)}">
    <svg class="swires">${wires}</svg>${cells}
    <span class="bports left">${edge("in")}</span>
    <span class="bports right">${edge("out")}</span>
    <span class="thru-add" data-sadd="${esc5(occ)}" title="add a unit inside this chip">\uFF0B</span>
    <span class="thru-tag">${u.ports.length ? `${u.ports.length} port${u.ports.length > 1 ? "s" : ""}` : "no ports yet \u2014 drag one to the wall"}${seam ? ` \xB7 <span class="seamface" title="what this chip is allowed to do, summed over everything inside it">${esc5(seam)}</span>` : ""}</span></div>`;
  }
  // ---------------------------------------------------------------- editing THROUGH a window
  // A container's interior is just a graph, so changing it is an ordinary edit: build the new
  // interior, rebuild the unit, swap it in. No descent, no draft — which is what makes two
  // windows editable at the same time.
  /** replace a container's interior (and optionally its boundary) in place */
  editInside(host, fn, what, ports) {
    const u = this.unitOf(host);
    if (!u.graph) {
      this.say(`${this.nameOf(host)} has no inside`, "no");
      return false;
    }
    const nu = container(ports ?? u.ports, fn(u.graph));
    const old = this.graph.panes[host].unit;
    const id2 = Store.isDraft(old) ? this.store.putDraft(nu) : this.store.putUnit(nu);
    const label = this.present.unitLabel[old];
    if (label) this.present.unitLabel[id2] = label;
    if (this.present.mine[old]) this.present.mine[id2] = this.present.mine[old];
    const others = Object.keys(this.graph.panes).filter((o) => o !== host && this.graph.panes[o].unit === old);
    const note = !Store.isDraft(old) && others.length ? ` \u2014 ${others.map((o) => this.nameOf(o)).join(", ")} still ${others.length > 1 ? "hold" : "holds"} the earlier version` : "";
    const ok = this.edit((g) => graph({ ...g.panes, [host]: { ...g.panes[host], unit: id2 } }, g.wires), what ? what + note : "");
    if (ok && note && !what) this.say(`${this.nameOf(host)} is a new version${note}`, "ok");
    return ok;
  }
  // ---------------------------------------------------------------- editing a chip's parts through the glass
  /** a field for one thing inside a chip: its config (content), or the value a typed source holds */
  openInner(what, host, child, x, y) {
    this.closeLiteral();
    const u = this.unitOf(host);
    const cp = this.graph.panes[host] && u.graph?.panes[child];
    if (!cp) return;
    const path = `${this.pathOf(host)}/${child}`;
    const cur = what === "config" ? cp.config : this.srcValues[path];
    const ta = document.createElement("textarea");
    ta.className = "litin big";
    ta.id = "litin";
    ta.spellcheck = false;
    ta.value = cur === void 0 ? "" : typeof cur === "string" && what === "value" ? cur : JSON.stringify(cur, null, 1);
    ta.placeholder = what === "config" ? `${child} config (JSON, or plain text) \u2014 Enter to apply, empty to clear` : `${child} =`;
    ta.style.left = `${Math.min(x, window.innerWidth - 300)}px`;
    ta.style.top = `${Math.min(y + 8, window.innerHeight - 160)}px`;
    document.getElementById("app").appendChild(ta);
    ta.focus();
    ta.select();
    ta.addEventListener("keydown", (ev) => {
      ev.stopPropagation();
      if (ev.key === "Enter" && !ev.shiftKey) {
        ev.preventDefault();
        const t = ta.value;
        this.closeLiteral();
        if (what === "config") this.setInnerConfig(host, child, t);
        else {
          const v = typeof cur === "number" || /^-?\d/.test(t.trim()) ? this.parseLiteral(t) : t;
          this.srcValues[path] = v ?? "";
          this.safeTick();
          this.refresh();
          this.touch();
        }
      } else if (ev.key === "Escape") this.closeLiteral();
    });
    ta.addEventListener("blur", () => setTimeout(() => this.closeLiteral(), 80));
  }
  setInnerConfig(host, child, text) {
    const t = text.trim();
    let v;
    if (t === "") v = void 0;
    else {
      try {
        v = JSON.parse(t);
      } catch {
        v = t.replace(/^["']|["']$/g, "");
      }
    }
    this.editInside(host, (gi) => {
      const p = gi.panes[child];
      const np = { ...p };
      if (v === void 0) delete np.config;
      else np.config = v;
      return graph({ ...gi.panes, [child]: np }, gi.wires);
    }, `${child} inside ${this.nameOf(host)}: ${v === void 0 ? "config cleared" : short(v, 1)}`);
    this.render();
  }
  removeInside(host, child) {
    this.editInside(host, (gi) => {
      const panes = { ...gi.panes };
      delete panes[child];
      return graph(panes, gi.wires.filter((w) => w.from[0] !== child && w.to[0] !== child));
    }, `${child} removed from ${this.nameOf(host)}`);
    this.dropPath(`${this.pathOf(host)}/${child}`);
    this.render();
  }
  addInsideMenu(host, x, y) {
    this.closeMenu();
    const el = document.createElement("div");
    el.className = "menu";
    el.style.maxHeight = "340px";
    el.style.overflow = "auto";
    const groups = /* @__PURE__ */ new Map();
    for (const a of STARTER) {
      if (a.inside) continue;
      (groups.get(a.group) ?? groups.set(a.group, []).get(a.group)).push(a);
    }
    el.innerHTML = `<div class="mh">add inside ${esc5(this.nameOf(host))}</div>` + [...groups].map(([g, as]) => `<div class="mh">${esc5(g)}</div><div class="grid">${as.map((a) => `<button data-lib="${esc5(a.id)}">${esc5(a.id)}</button>`).join("")}</div>`).join("");
    el.addEventListener("click", (ev) => {
      const b = ev.target.closest("button");
      if (!b) return;
      this.closeMenu();
      this.addInside(host, b.dataset.lib);
    });
    this.placeMenu(el, x, y);
  }
  /** a new unit inside a chip, in place — the chip becomes a new version of itself */
  addInside(host, libId) {
    const a = STARTER.find((x) => x.id === libId);
    if (!a) return null;
    const uid = putLib(this.store, a);
    this.present.unitLabel[uid] = a.id;
    const u = this.unitOf(host);
    if (!u.graph) return null;
    let k = libId.replace(/[^a-z0-9]/g, "") || "n";
    let i = 1;
    while (u.graph.panes[`${k}${i}`]) i++;
    const occ = `${k}${i}`;
    const usedMem = (m) => Object.values(u.graph.panes).some((p) => p.mem === m);
    let mem2;
    if (this.store.unit(uid).powers.some((p) => p.startsWith("mem:"))) {
      mem2 = occ;
      let j = 1;
      while (usedMem(mem2)) mem2 = `${occ}.${++j}`;
    }
    const n = Object.keys(u.graph.panes).length, cols = n + 1 > 6 ? 3 : 2;
    this.present.inner[`${this.pathOf(host)}/${occ}`] = [12 + n % cols * 104, 10 + Math.floor(n / cols) * 52];
    const ok = this.editInside(host, (gi) => graph({ ...gi.panes, [occ]: pane(uid, { mem: mem2 }) }, gi.wires), `${occ} added inside ${this.nameOf(host)}`);
    if (ok) this.render();
    return ok ? occ : null;
  }
  /** wire two children of the same container, without going inside */
  wireInside(host, from, to) {
    this.editInside(host, (gi) => graph(
      gi.panes,
      [...gi.wires.filter((w) => !(w.to[0] === to[0] && w.to[1] === to[1])), wire(from, to)]
    ), `${from[0]}.${from[1]} \u2192 ${to[0]}.${to[1]} inside ${this.nameOf(host)}`);
  }
  /**
   * EXPOSE — the gesture that makes containers wireable to each other. A child's port becomes
   * a port on the container's own boundary, with the internal wire that connects them. This
   * is the authoring path a boundary always needed: `collapse` can only derive ports from
   * what happened to cross a selection, which is no use when you are building deliberately.
   */
  expose(host, child, portName, as) {
    const u = this.unitOf(host);
    if (!u.graph || !u.graph.panes[child]) return this.say(`${child} is not inside ${this.nameOf(host)}`, "no");
    const cu = this.store.unit(u.graph.panes[child].unit);
    const p = cu.ports.find((x) => x.name === portName);
    if (!p) return this.say(`${child} has no port \u201C${portName}\u201D`, "no");
    let bn = (as ?? `${child}_${portName}`).replace(/[^A-Za-z0-9_.-]/g, "_");
    let i = 1;
    while (u.ports.some((x) => x.name === bn)) bn = `${as ?? `${child}_${portName}`}${++i}`;
    const ports = [...u.ports, port(bn, p.dir, p.shape)];
    const rewire = (gi) => p.dir === "in" ? graph(gi.panes, [
      ...gi.wires.filter((w) => !(w.to[0] === child && w.to[1] === portName)),
      wire(["@in", bn], [child, portName])
    ]) : graph(gi.panes, [...gi.wires, wire([child, portName], ["@out", bn])]);
    if (this.editInside(host, rewire, "", ports))
      this.say(`${this.nameOf(host)}.${bn} \u2014 a ${p.dir} port. It can be wired now.`, "ok");
  }
  /** unexpose: drop a boundary port and the wire that served it */
  unexpose(host, portName) {
    const u = this.unitOf(host);
    if (!u.graph) return;
    if (!u.ports.some((x) => x.name === portName)) return this.say(`no port \u201C${portName}\u201D`, "no");
    const ports = u.ports.filter((x) => x.name !== portName);
    this.editInside(host, (gi) => graph(
      gi.panes,
      gi.wires.filter((w) => !(w.from[0] === "@in" && w.from[1] === portName || w.to[0] === "@out" && w.to[1] === portName))
    ), `${this.nameOf(host)}.${portName} removed`, ports);
  }
  /** open / close the window into a container */
  look(targets) {
    const occs = this.argsOrMarked(targets);
    if (!occs.length) return this.say("nothing marked", "no");
    let opened = 0;
    for (const o of occs) {
      const u = this.unitOf(o), m = this.pv(o);
      if (!m) continue;
      if (u.cls !== "container" || !u.graph || !Object.keys(u.graph.panes).length) {
        this.say(`${this.nameOf(o)} has nothing inside to look at`, "no");
        continue;
      }
      m.open = !m.open;
      if (m.open) {
        const kids = Object.keys(u.graph.panes).length, cols = kids > 6 ? 3 : 2;
        m.w = Math.max(m.w, 38 + cols * 104);
        m.h = Math.min(560, Math.max(m.h, 170, 62 + Math.ceil(kids / cols) * 52));
        opened++;
      }
    }
    this.safeTick();
    this.render();
    this.echo(opened ? `looking through ${occs.map((o) => this.nameOf(o)).join(" ")}` : "closed");
  }
  renderValue(occ, u, m) {
    const path = this.pathOf(occ), kind2 = this.typedAs(occ);
    const wgt = this.widgetOf(occ);
    if (wgt) return this.renderWidget(occ, wgt);
    if (kind2) {
      const raw = this.srcValues[path];
      if (this.editing === path)
        return kind2 === "text" ? `<textarea class="ed" data-edit="${esc5(path)}">${esc5(String(raw ?? ""))}</textarea>` : `<input class="ed" data-edit="${esc5(path)}" value="${esc5(String(raw ?? 0))}"/>`;
      const disp = raw === void 0 ? "\u2014" : kind2 === "number" ? short(raw) : String(raw) || "\u2014";
      if (kind2 === "number") {
        return `<div class="num-wrap"><button class="nudge" data-nudge="-1" data-nocc="${esc5(occ)}" title="decrease by 1 (Shift = 10)">\u2212</button><div class="val-num editable" title="click to edit">${esc5(disp)}</div><button class="nudge" data-nudge="1" data-nocc="${esc5(occ)}" title="increase by 1 (Shift = 10)">+</button></div>`;
      }
      return `<div class="val-str editable" title="click to edit">${esc5(disp)}</div>`;
    }
    if (u.cls === "container" && (m.lens === "page" || m.lens === "reader")) {
      const pf = this.pageFace(occ, u, m);
      if (pf) return pf;
    }
    if (u.cls === "container") {
      const inside = u.graph;
      const n = inside ? Object.keys(inside.panes).length : 0;
      if (this.isScratchDraft(occ)) {
        const cfg = this.graph.panes[occ].config;
        const txt = String(cfg?.text ?? "");
        const err = cfg?.err ? String(cfg.err) : "";
        const hint = this.scratchHint(txt);
        return `<div class="scratch-box"><textarea class="scratch-ed" data-scratch="${esc5(occ)}" spellcheck="false" placeholder="Write anything freely — words, numbers, rough math (a + x times y), JSON… Checked only when you Declare.">${esc5(txt)}</textarea>${err ? `<div class="scratch-err"><span>⚠ Core disagrees: ${esc5(err)}</span><div class="scratch-err-acts"><button type="button" data-sc-clear="${esc5(occ)}">keep editing</button><button type="button" class="force" data-sc-force="${esc5(occ)}">⚡ force declare</button></div></div>` : ""}<div class="scratch-bar"><span class="sc-hint">undeclared · ${esc5(hint)}</span><button type="button" data-sc-vars="${esc5(occ)}" title="Pick variables &amp; ports">ƒx</button><button type="button" class="pri" data-sc-decl="${esc5(occ)}" title="Validate &amp; seal into a Core unit (Ctrl+Enter)">declare</button></div></div>`;
      }
      if (m.open && inside && n) return this.renderThrough(occ, inside);
      const v2 = this.outValue(occ);
      if (!n) return `<div class="val-muted">\u25A2 block</div><div class="val-muted" style="margin-top:5px">double-click to go inside, or click <b style="color:var(--amber);cursor:pointer" data-fxedit="${esc5(occ)}">turn into formula</b></div>`;
      const draft = this.isDraftPane(occ);
      const outs2 = outPorts(u);
      const vals = outs2.length ? outs2.map((pp) => `<div class="val-num" style="font-size:18px">${esc5(short(this.outValue(occ, pp.name)))}<span class="val-muted" style="font-size:9.5px;margin-left:6px">${esc5(pp.name)}</span></div>`).join("") : `<div class="val-muted">${draft ? "no ports yet" : "\u25A3"}</div>`;
      const seam = !draft ? seamFace(this.store, this.graph.panes[occ].unit) : null;
      return vals + `<div class="val-muted" style="margin-top:6px">${n} inside \xB7 ${draft ? `<b style="color:#a5b4fc">a draft</b> \u2014 <b>declare</b> to seal it` : `sealed`} \xB7 <b>look</b> or double-click</div>` + (seam ? `<div class="val-muted seamface" style="margin-top:3px;font-size:10px" title="what this chip is allowed to do, summed over everything inside it">${esc5(seam)}</div>` : "");
    }
    const fx = extractFormulaSource(u);
    if (fx !== null) {
      const v = this.outValue(occ);
      const missing = inPorts(u).filter((p) => !this.wireInto(occ, p.name));
      const valHtml = v === void 0
        ? `<div class="fx-miss">${missing.map((p) => `<button data-mp="${esc5(p.name)}" data-mocc="${esc5(occ)}" title="click to set ${esc5(p.name)}">${esc5(p.name)} = ?</button>`).join("")}${missing.length ? `<button class="sp" data-spawn-in="${esc5(occ)}" title="create &amp; wire editable number boxes for every missing input">+ inputs</button>` : `<span class="val-muted">\u2014</span>`}</div>`
        : renderLens(m.lens === "auto" && this.view.rich && !Array.isArray(v) && !(typeof v === "string" && v.includes("\n")) ? "big" : m.lens, v);
      return `<div class="fx-face"><div class="fx-expr" data-fxedit="${esc5(occ)}" title="click to edit informal formula or variables"><b>\u0192x</b><span>${esc5(prettifyFormula(fx))}</span></div>${valHtml}</div>`;
    }
    const outs = outPorts(u);
    if (outs.length > 1 && u.cls !== "source") {
      return `<div class="mouts">${outs.map((pp) => {
        const pv = this.outValue(occ, pp.name);
        return `<div class="mo"><span class="mol">${esc5(pp.name)}</span><span class="mov">${pv === void 0 ? `<span class="val-muted">\u2014</span>` : renderLens(m.lens === "auto" ? "cell" : m.lens, pv)}</span></div>`;
      }).join("")}</div>`;
    }
    const v = this.outValue(occ);
    if (v === void 0)
      return `<div class="val-muted">${this.fetchStatus[path] === "wait" ? "fetching\u2026" : "\u2014"}</div>`;
    return renderLens(m.lens === "auto" && this.view.rich && !Array.isArray(v) && !(typeof v === "string" && v.includes("\n")) ? "big" : m.lens, v);
  }
  /** the dots on a pane's edge: one per port, drag to wire, click an input to type a value onto it */
  renderDots(occ, u) {
    if (this.pv(occ)?.folded) return "";
    const one = (p, dir) => {
      const w = dir === "in" ? this.wireInto(occ, p.name) : null;
      const lit = dir === "in" ? this.literalOf(occ, p.name) : null;
      const used = dir === "in" ? !!w : this.graph.wires.some((x) => x.from[0] === occ && x.from[1] === p.name);
      const nm = this.portName(occ, p.name);
      const fr = p.frame ? ` [${p.frame}]` : "";
      const tip = dir === "in" ? `${nm} \xB7 ${p.shape}${fr} \u2014 ${lit ? "= " + short(lit.value) + " (click to change)" : w ? "fed by " + this.nameOf(w.from[0]) : "click to type a value, or drag a wire here"}` : `${nm} \xB7 ${p.shape}${fr} \u2014 drag to an input or empty space`;
      return `<i class="pd ${dir}${used ? " on" : ""}${lit ? " litd" : ""}" data-pd="${dir}" data-pocc="${esc5(occ)}" data-port="${esc5(p.name)}" style="top:${this.portY(occ, dir, p.name) - 5}px" title="${esc5(tip)}"><b>${esc5(nm)}</b></i>`;
    };
    return inPorts(u).map((p) => one(p, "in")).join("") + outPorts(u).map((p) => one(p, "out")).join("");
  }
  /** literals that sit on this pane's inputs, shown as values (a value on a port is a value, not a card) */
  renderLits(occ, u) {
    const l = inPorts(u).map((p) => {
      const x = this.literalOf(occ, p.name);
      return x ? { p, x } : null;
    }).filter(Boolean);
    if (!l.length) return "";
    return `<div class="lts">${l.map(({ p, x }) => `<span class="lt" data-lt="${esc5(p.name)}" title="typed onto ${esc5(p.name)} \u2014 click to change">${esc5(this.portName(occ, p.name))}=<b>${esc5(short(x.value, 1))}</b></span>`).join("")}</div>`;
  }
  footFor(occ, u) {
    if (extractFormulaSource(u) !== null) return u.body?.lang === "council-expr/1" ? `formula \xB7 core expr/1 \xB7 TS+Py` : `formula \xB7 js-safe worker \xB7 pure`;
    if (isPoly(u.body)) return `${languageOf(u.body) === "jssafe" ? "js-safe" : languageOf(u.body)} \xB7 worker \xB7 pure JSON`;
    if (u.cls === "source") return "source";
    const ins = inPorts(u);
    if (!ins.length) return u.cls;
    return ins.map((p) => {
      const w = this.graph.wires.find((w2) => w2.to[0] === occ && w2.to[1] === p.name);
      const lit = w && this.graph.panes[w.from[0]] && this.pv(w.from[0])?.tuck;
      return `${this.portName(occ, p.name)}${lit ? "=" + short(this.graph.panes[w.from[0]].config ?? null, 1) : w ? "\u2190" + this.nameOf(w.from[0]) : "\xB7"}`;
    }).join("  ");
  }
  renderWires() {
    const parts = [];
    const V = this.view, L2 = V.lines ?? {};
    const show = !L2.none;
    const always = !this.ui?.wiresFocus && (V.showsAll || !!V.creator || L2.all === true || this.focus === null);
    const bad = (o) => {
      const r = this.outValue(o, "report");
      return isMap(r) && r["@"] === "check/1" && r.ok === false;
    };
    if (show) {
      for (const w of this.graph.wires) {
        if (w.from[0] === "@in" || w.to[0] === "@out") continue;
        if (V.branch && V.lines) {
          const br = V.branch[this.pathOf(w.from[0])];
          if (br && V.lines[br] === false) continue;
        }
        const a = this.anchor(w.from[0], "out", w.from[1]), b = this.anchor(w.to[0], "in", w.to[1]);
        if (!a || !b) continue;
        const near = always || w.from[0] === this.focus || w.to[0] === this.focus;
        const isBack = b[0] < a[0] - 24;
        const dx = isBack ? Math.max(72, Math.min(150, (a[0] - b[0]) * 0.32)) : Math.max(28, Math.abs(b[0] - a[0]) * 0.42);
        const d = isBack
          ? `M${a[0]},${a[1]} C${a[0] + dx},${a[1] + 104} ${b[0] - dx},${b[1] + 104} ${b[0]},${b[1]}`
          : `M${a[0]},${a[1]} C${a[0] + dx},${a[1]} ${b[0] - dx},${b[1]} ${b[0]},${b[1]}`;
        const liveV = this.outValue(w.from[0], w.from[1]);
        const tip = `${this.nameOf(w.from[0])}.${w.from[1]} \u2192 ${this.nameOf(w.to[0])}.${w.to[1]}${liveV !== void 0 ? " = " + short(liveV, 1) : ""} (click to insert formula or snip)`;
        const cls = bad(w.to[0]) ? "wire bad" : isBack ? "wire back" : `wire${near ? "" : " dim"}`;
        parts.push(`<g class="wire-g"><path class="${cls}" d="${d}"/><path class="wire-hit" data-wf="${esc5(w.from[0] + "." + w.from[1])}" data-wt="${esc5(w.to[0] + "." + w.to[1])}" d="${d}"><title>${esc5(tip)}</title></path></g>`);
      }
    }
    this.el.wires.innerHTML = parts.join("");
  }
  /** ground-space anchor; sky panes have none (wires are drawn in the ground layer only) */
  anchor(occ, dir, port2) {
    if (!this.graph.panes[occ] || !this.inInst(occ)) return null;
    const m = this.pv(occ);
    if (m.zone !== "ground" || m.tuck) return null;
    return [dir === "out" ? m.x + m.w : m.x, m.y + this.portY(occ, dir, port2)];
  }
  /** where a port's dot sits down the pane's edge: under the header, one every 16px */
  portY(occ, dir, port2) {
    if (!port2) return 13;
    const u = this.unitOf(occ);
    const ps = dir === "in" ? inPorts(u) : outPorts(u);
    const i = ps.findIndex((p) => p.name === port2);
    return i < 0 ? 13 : 38 + i * 16;
  }
  // ------------------------------------------------------------ zones & pointer
  /** screen → world. The ground is scrolled and scaled, so both come out here. */
  zoneOf(e) {
    const sr = this.el.sky.getBoundingClientRect(), gr = this.el.ground.getBoundingClientRect();
    if (this.el.sky.style.display !== "none" && e.clientY >= sr.top && e.clientY <= sr.bottom)
      return { zone: "sky", x: e.clientX - sr.left, y: e.clientY - sr.top };
    if (e.clientY >= gr.top && e.clientY <= gr.bottom) {
      const z = this.view.zoom;
      return {
        zone: "ground",
        x: (e.clientX - gr.left + this.el.ground.scrollLeft) / z,
        y: (e.clientY - gr.top + this.el.ground.scrollTop) / z
      };
    }
    return null;
  }
  /** world → screen, for overlays that live outside the scaled host */
  toScreen(zone, x, y) {
    if (zone === "sky") {
      const r2 = this.el.sky.getBoundingClientRect();
      return [r2.left + x, r2.top + y];
    }
    const r = this.el.ground.getBoundingClientRect(), z = this.view.zoom;
    return [r.left + x * z - this.el.ground.scrollLeft, r.top + y * z - this.el.ground.scrollTop];
  }
  events() {
    const omni = this.el.omni;
    omni.addEventListener("focus", () => this.el.ombox.classList.add("lit"));
    omni.addEventListener("blur", () => this.el.ombox.classList.remove("lit"));
    omni.addEventListener("input", () => this.suggest());
    document.addEventListener("keydown", (e) => this.onKey(e));
    document.addEventListener("dragover", (e) => {
      if (e.dataTransfer && (e.dataTransfer.types.includes("Files") || e.dataTransfer.types.includes("text/uri-list"))) e.preventDefault();
    });
    document.addEventListener("drop", (e) => this.onDrop(e));
    document.addEventListener("click", (e) => this.onPageClick(e));
    for (const ev of ["keydown", "mousedown", "paste"])
      document.addEventListener(ev, () => {
        this.lastHuman = Date.now();
      }, true);
    document.addEventListener("click", (e) => {
      const t = e.target.closest?.("[data-press],[data-toggle]");
      if (!t) return;
      if (t.dataset.press) {
        this.focus = t.dataset.press;
        this.fire(t.dataset.press, 1);
        return;
      }
      const occ = t.dataset.toggle;
      this.focus = occ;
      this.setLevel(occ, this.srcValues[this.pathOf(occ)] !== true);
      this.render();
    });
    document.addEventListener("input", (e) => {
      const t = e.target;
      if (!t.dataset?.slide) return;
      this.setLevel(t.dataset.slide, Number(t.value));
      const out = t.closest(".pane")?.querySelector(".wval");
      if (out) out.textContent = short(Number(t.value));
    });
    document.addEventListener("keydown", (e) => {
      const t = e.target;
      if (!t.dataset?.send || e.key !== "Enter") return;
      e.preventDefault();
      e.stopPropagation();
      const text = t.value;
      if (text === "") return;
      t.value = "";
      this.fire(t.dataset.send, text);
    }, true);
    document.addEventListener("mousedown", (e) => {
      if (e.target.closest?.(".wslide")) this.holding = e.target.closest(".pane")?.getAttribute("data-occ") ?? null;
    }, true);
    window.addEventListener("mouseup", () => {
      this.holding = null;
    }, true);
    for (const host of [this.el.sky, this.el.ground]) {
      host.addEventListener("mousedown", (e) => this.onDown(e));
      host.addEventListener("dblclick", (e) => this.onDbl(e));
      host.addEventListener("contextmenu", (e) => this.onContext(e));
    }
    window.addEventListener("mousemove", (e) => this.onMove(e));
    window.addEventListener("mouseup", (e) => this.onUp(e));
    let rt = 0;
    window.addEventListener("resize", () => {
      this.layout();
      this.render();
      clearTimeout(rt);
      rt = setTimeout(() => {
        this.bgKey = "";
        this.paintBg();
      }, 220);
    });
    this.el.horizon.addEventListener("mousedown", (e) => {
      if (e.target.closest("button")) return;
      this.hdrag = true;
      e.preventDefault();
    });
    this.el.hgrip.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.sky) return this.setSky(b.dataset.sky);
      this.view.horizon = Number(b.dataset.h);
      this.layout();
      this.render();
      this.echo("horizon");
    });
    this.el.tabs.addEventListener("click", (e) => {
      const tx = e.target.closest("[data-closeview]");
      if (tx) {
        e.stopPropagation();
        const vid = tx.dataset.closeview;
        if (!vid || vid === "free" || vid === "systems") return;
        const closedSuite = this.present.views[vid]?.suite;
        delete this.present.views[vid];
        this.present.order = this.present.order.filter((x) => x !== vid);
        if (closedSuite && this.el.suiteSurf) {
          for (const ch of [...this.el.suiteSurf.children]) {
            if (ch.dataset.suite === closedSuite) ch.style.display = "none";
          }
        }
        if (this.present.active === vid) this.present.active = this.present.views.free ? "free" : this.present.order[0] ?? "systems";
        if (this.present.home === vid) this.present.home = "free";
        this.layout();
        this.render();
        this.touch();
        this.echo(`closed view ${vid} (gauge only — content untouched)`);
        return;
      }
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.view) this.switchView(b.dataset.view);
      else if (b.dataset.newview) {
        omni.focus();
        omni.value = "view new ";
        this.suggest();
      } else if (b.dataset.up) this.ascend();
    });
    const instBar = document.getElementById("instbar");
    instBar?.addEventListener("click", (e) => {
      const del = e.target.closest?.("[data-delinst]");
      if (del) {
        e.stopPropagation();
        return this.deleteInstance(Number(del.dataset.delinst));
      }
      const btn = e.target.closest?.("button");
      if (!btn) return;
      if (btn.dataset.inst) return this.switchInstance(Number(btn.dataset.inst));
      if (btn.dataset.newinst) return void this.newInstance();
      if (btn.dataset.togglespawn) {
        this.ui.spawnNewInst = !this.ui.spawnNewInst;
        this.saveUi();
        this.renderInstBar();
        this.echo(this.ui.spawnNewInst ? "multi-box spawns now open a +New Instance" : "spawns land in the current Instance");
      }
    });
    instBar?.addEventListener("dblclick", (e) => {
      const btn = e.target.closest?.("[data-inst]");
      if (!btn) return;
      const n = Number(btn.dataset.inst);
      const cur = this.instMap()[String(n)] || `Instance ${n}`;
      const next = prompt(`Rename Instance ${n}:`, cur);
      if (next && next.trim()) this.renameInstance(n, next.trim());
    });
    const imgPicker = document.getElementById("eidola-img-picker") as HTMLInputElement | null;
    imgPicker?.addEventListener("change", () => {
      const f = imgPicker.files?.[0];
      imgPicker.value = "";
      if (f) void this.pasteAnything({ files: [f] });
    });
    const sheetPicker = document.getElementById("eidola-sheet-picker") as HTMLInputElement | null;
    sheetPicker?.addEventListener("change", () => {
      const f = sheetPicker.files?.[0];
      sheetPicker.value = "";
      if (f) void this.pasteAnything({ files: [f] });
    });
    document.addEventListener("input", (e) => {
      const t = e.target as HTMLElement | null;
      if (!t?.dataset) return;
      if (t.dataset.noteTitle !== undefined) {
        const n = this.view.notes?.[Number(t.dataset.noteTitle)];
        if (n) { n.title = (t as HTMLInputElement).value; this.touch(); }
      } else if (t.dataset.noteBody !== undefined) {
        const n = this.view.notes?.[Number(t.dataset.noteBody)];
        if (n) { n.text = (t as HTMLTextAreaElement).value; this.touch(); }
      }
    });
    document.addEventListener("keydown", (e) => {
      const t = e.target as HTMLElement | null;
      if (!t?.classList?.contains("note-ed-t") && !t?.classList?.contains("note-ed-b")) return;
      e.stopPropagation();
      if (e.key === "Escape" || (e.key === "Enter" && (e.ctrlKey || e.metaKey || t.classList.contains("note-ed-t")))) {
        e.preventDefault();
        this.editingNote = null;
        this.noteGaugeMove("bg-note");
        this.render();
      }
    }, true);
    this.el.gear.addEventListener("click", () => this.toggleOptions());
    this.el.inspBtn.addEventListener("click", () => this.toggleInsp());
    this.el.libBtn.addEventListener("click", () => this.toggleLib());
    document.getElementById("skybtn")?.addEventListener("click", () => this.setSky(this.ui.sky === "open" ? "up" : this.ui.sky === "up" ? "down" : "open"));
    this.el.ground.addEventListener("wheel", (e) => {
      const ev = e;
      if (ev.ctrlKey || ev.metaKey) {
        ev.preventDefault();
        const r = this.el.ground.getBoundingClientRect();
        this.setZoom(
          this.view.zoom * (ev.deltaY < 0 ? 1.12 : 1 / 1.12),
          { x: ev.clientX - r.left, y: ev.clientY - r.top }
        );
      } else if (ev.shiftKey && ev.deltaX === 0) {
        ev.preventDefault();
        this.el.ground.scrollLeft += ev.deltaY;
      }
    }, { passive: false });
    this.el.help.addEventListener("click", () => this.el.help.classList.remove("on"));
    this.el.app.addEventListener("click", (e) => {
      const b = e.target.closest("[data-base]");
      if (b) {
        e.stopPropagation();
        this.baseAction(b.dataset.base);
      }
      const dp = e.target.closest("[data-dock-pin]");
      if (dp) {
        e.stopPropagation();
        this.setDockPinned(!this.ui.dockPinned); this.noteGaugeMove("dock");
        return;
      }
      const scDecl = e.target.closest("[data-sc-decl]");
      if (scDecl) {
        e.stopPropagation();
        this.declareScratch(scDecl.dataset.scDecl, false);
        return;
      }
      const scForce = e.target.closest("[data-sc-force]");
      if (scForce) {
        e.stopPropagation();
        this.declareScratch(scForce.dataset.scForce, true);
        return;
      }
      const scClear = e.target.closest("[data-sc-clear]");
      if (scClear) {
        e.stopPropagation();
        const occ = scClear.dataset.scClear;
        const p = this.graph.panes[occ];
        if (p && isMap(p.config)) {
          p.config = { ...p.config, err: null };
          this.render();
          this.touch();
        }
        return;
      }
      const scVars = e.target.closest("[data-sc-vars]");
      if (scVars) {
        e.stopPropagation();
        const occ = scVars.dataset.scVars;
        const p = this.graph.panes[occ];
        if (p) this.openQuickBox({ editOcc: occ, initialText: String(p.config?.text ?? ""), initialMode: "formula" });
        return;
      }
    });
    // Dock handle click expands/closes on touch/click devices
    document.getElementById("dock-handle")?.addEventListener("click", (e) => {
      if (e.target.closest("[data-dock-pin]")) return;
      this.el.dock?.classList.toggle("open");
    });
    // Live undeclared scratch editor (never steals focus or triggers global omnibar)
    document.addEventListener("input", (e) => {
      const ta = e.target;
      if (!ta?.classList?.contains("scratch-ed")) return;
      const occ = ta.dataset.scratch;
      const p = this.graph.panes[occ];
      if (!p || !isMap(p.config)) return;
      p.config.text = ta.value;
      p.config.err = null;
      const hintEl = ta.closest(".scratch-box")?.querySelector(".sc-hint");
      if (hintEl) hintEl.textContent = `undeclared · ${this.scratchHint(ta.value)}`;
      this.touch();
    });
    for (const evName of ["keydown", "keyup", "keypress", "paste"]) {
      document.addEventListener(evName, (e) => {
        const ta = e.target;
        if (!ta?.classList?.contains("scratch-ed")) return;
        e.stopPropagation();
        if (evName === "keydown" && e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          this.declareScratch(ta.dataset.scratch, false);
        }
      }, true);
    }
    // Welcome card window controls (drag, resize, minimize, dismiss, restore pill)
    this.el.empty.addEventListener("mousedown", (e) => {
      const card = document.getElementById("welcomecard");
      if (!card) return;
      if (e.target.closest("[data-wc-rz]")) {
        e.preventDefault();
        e.stopPropagation();
        const r = card.getBoundingClientRect();
        this.wcRz = { x: e.clientX, y: e.clientY, w: r.width, h: r.height };
        return;
      }
      if (e.target.closest("[data-wc-drag]") && !e.target.closest("button")) {
        e.preventDefault();
        e.stopPropagation();
        const r = card.getBoundingClientRect();
        this.wcDrag = { ox: e.clientX - r.left, oy: e.clientY - r.top };
        this.ui.welcome = { ...this.ui.welcome, x: r.left, y: r.top };
      }
    });
    this.el.empty.addEventListener("click", (e) => {
      const wc = e.target.closest("[data-wc]");
      if (wc) {
        e.stopPropagation();
        this.setWelcomeState(wc.dataset.wc === "min" ? "min" : "closed");
        return;
      }
      if (e.target.closest("[data-tour]")) this.tour();
      const sb = e.target.closest("[data-suite]");
      if (sb) this.openSuite(sb.dataset.suite);
      if (e.target.closest("[data-kit]")) this.openKit();
    });
    document.getElementById("welcome-pill")?.addEventListener("click", () => this.setWelcomeState("open"));
    // v2: the landing's sentence box goes straight into Home with a proposal ready
    document.getElementById("homeask")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const t = document.getElementById("homeaskq").value.trim();
      this.openSuite("home");
      const put = (n) => {
        const inst = this.suites.get("home");
        const q = inst?.sh?.querySelector("#q");
        if (!q) return n > 0 && setTimeout(() => put(n - 1), 60);
        q.value = t;
        if (t) inst.propose(t);
        q.focus();
      };
      put(10);
    });
    for (const ev of ["keydown", "keyup", "keypress", "paste"]) document.getElementById("homeaskq")?.addEventListener(ev, (e) => e.stopPropagation());
    this.el.suiteBtn.addEventListener("click", () => {
      this.libTab = "suites";
      this.toggleLib(true);
    });
    this.el.suiteMissing.addEventListener("click", (e) => {
      const t = e.target;
      const i = t.closest("[data-suite-install]");
      if (i) return this.openSuite(i.dataset.suiteInstall);
      const v = t.closest("[data-view]");
      if (v) this.switchView(v.dataset.view);
    });
    this.el.sugg.addEventListener("mousedown", (e) => {
      const s = e.target.closest(".sg");
      if (!s) return;
      e.preventDefault();
      const it = this.suggItems[Number(s.dataset.i)];
      if (!it) return;
      if (!it.act) return this.applySugg(it);
      const v = this.el.omni.value;
      this.el.omni.value = "";
      this.hideSugg();
      this.omniDo(v || it.k, it);
    });
    document.addEventListener("keyup", (e) => this.keysOnUp(e));
    document.getElementById("keysbtn")?.addEventListener("click", () => this.openKeys());
    this.el.bridgeBtn?.addEventListener("click", () => this.openSuite("bridge"));
    this.el.vibemathBtn?.addEventListener("click", () => this.openSuite("vibemath"));
    this.el.studioBtn?.addEventListener("click", () => this.openSuite("studio"));
    this.el.wiremodeBtn?.addEventListener("click", () => this.toggleWiresFocus());
    this.el.hashwrap?.addEventListener("click", () => this.openSuite("coremap"));
    this.el.coremapBtn?.addEventListener("click", () => this.openSuite("coremap"));
    omni.addEventListener("blur", () => setTimeout(() => {
      if (document.activeElement !== omni) this.hideSugg();
    }, 120));
    document.addEventListener("paste", (e) => this.onPaste(e));
    document.addEventListener("mousedown", (e) => {
      if (this.menuEl && !e.target.closest(".menu")) this.closeMenu();
      if (this.el.dock?.classList.contains("open") && !e.target.closest("#dock")) this.el.dock.classList.remove("open");
    }, true);
  }
  onKey(e) {
    const omni = this.el.omni, ae = document.activeElement;
    if (this.el.help.classList.contains("on")) {
      if (e.key === "Escape" || e.key === "?") {
        e.preventDefault();
        this.el.help.classList.remove("on");
      }
      return;
    }
    if (ae && ae.classList.contains("ed")) return;
    if (this.keysOnDown(e)) return;
    if (e.composedPath().some((n) => n instanceof HTMLElement && n.matches("button,a[href]")) && ["Tab", "Enter", " "].includes(e.key)) return;
    if (ae && ae !== omni && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA" || ae.tagName === "SELECT" || ae.isContentEditable)) {
      if (e.key === "Escape") {
        e.preventDefault();
        ae.blur();
        this.escape();
      }
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      return e.shiftKey ? this.redo() : this.undo();
    }
    const suggOpen = this.el.sugg.classList.contains("on");
    if (ae === omni) {
      if (suggOpen && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
        e.preventDefault();
        this.suggIdx = Math.max(0, Math.min(this.suggItems.length - 1, this.suggIdx + (e.key === "ArrowDown" ? 1 : -1)));
        return this.paintSugg();
      }
      if (e.key === "Enter") {
        e.preventDefault();
        const v = omni.value, it = suggOpen ? this.suggItems[this.suggIdx] : null;
        if (it && !it.act && it.fill) return this.applySugg(it);
        omni.value = "";
        this.hideSugg();
        this.omniDo(v, it);
        return;
      }
      if (e.key === "Tab") {
        e.preventDefault();
        if (suggOpen && this.suggItems[this.suggIdx]) return this.applySugg(this.suggItems[this.suggIdx]);
        if (omni.value === "") this.descend();
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        if (omni.value) {
          omni.value = "";
          this.hideSugg();
        } else this.escape();
        return;
      }
      if (omni.value === "" && this.navKey(e.key)) {
        e.preventDefault();
        return;
      }
      return;
    }
    if (this.navKey(e.key)) {
      e.preventDefault();
      return;
    }
    if (e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      return this.del([]);
    }
    if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      omni.focus();
      omni.value = e.key;
      this.suggest();
      e.preventDefault();
    }
  }
  navKey(k) {
    switch (k) {
      case "ArrowUp":
        this.moveFocus("up");
        return true;
      case "ArrowDown":
        this.moveFocus("down");
        return true;
      case "ArrowLeft":
        this.moveFocus("left");
        return true;
      case "ArrowRight":
        this.moveFocus("right");
        return true;
      case "Tab":
        this.descend();
        return true;
      case "Escape":
        this.escape();
        return true;
      case "?":
        this.el.help.classList.add("on");
        return true;
    }
    return false;
  }
  escape() {
    this.closeMenu();
    if (this.fm) return this.closeFocusMode();
    if (this.el.author.classList.contains("on")) return this.closeAuthor();
    if (this.el.lib.classList.contains("on")) return this.toggleLib(false);
    if (this.el.options.classList.contains("on")) return this.toggleOptions(false);
    if (this.el.insp.classList.contains("on")) return this.toggleInsp(false);
    if (this.routeFrom) {
      this.routeFrom = null;
      this.render();
      return this.echo("cancelled");
    }
    if (document.getElementById("quickbox")) {
      this.closeQuickBox();
      return;
    }
    if (this.editing) {
      this.editing = null;
      this.render();
      return;
    }
    if (this.marked.size) {
      this.marked.clear();
      this.render();
      return;
    }
    if (this.isLiminal) return this.ascend();
    if (this.focus) {
      this.focus = null;
      this.render();
    }
  }
  onDown(e) {
    if (e.button !== 0) return;
    const t = e.target;
    if (t.closest(".menu, #quickbox, #options, #author, #lib, #horizon, #focusmode, #bench, #welcomecard, #welcome-pill, #dock-handle, .scratch-ed, .scratch-bar, .scratch-err")) return;
    const fmb = t.closest(".fmb");
    if (fmb) {
      e.preventDefault();
      e.stopPropagation();
      this.openFocusMode(fmb.dataset.fm);
      return;
    }
    this.closeMenu();
    this.closeQuickBox();
    const nudge = t.closest?.(".nudge");
    if (nudge) {
      e.preventDefault();
      e.stopPropagation();
      const occ = nudge.dataset.nocc;
      const delta = Number(nudge.dataset.nudge) * (e.shiftKey ? 10 : 1);
      const path = this.pathOf(occ);
      const cur = typeof this.srcValues[path] === "number" ? this.srcValues[path] : 0;
      this.srcValues[path] = Math.round((cur + delta) * 1e4) / 1e4;
      this.focus = occ;
      this.safeTick();
      this.render();
      this.touch();
      return;
    }
    const fxEd = t.closest?.("[data-fxedit]");
    if (fxEd) {
      e.preventDefault();
      e.stopPropagation();
      this.openQuickBox({ editOcc: fxEd.dataset.fxedit, screenAt: [e.clientX, e.clientY] });
      return;
    }
    const mp = t.closest?.("[data-mp]");
    if (mp) {
      e.preventDefault();
      e.stopPropagation();
      this.openLiteral(mp.dataset.mocc, mp.dataset.mp, { x: e.clientX, y: e.clientY });
      return;
    }
    const spIn = t.closest?.("[data-spawn-in]");
    if (spIn) {
      e.preventDefault();
      e.stopPropagation();
      this.spawnInputs(spIn.dataset.spawnIn);
      return;
    }
    const wh = t.closest?.(".wire-hit");
    if (wh) {
      e.preventDefault();
      e.stopPropagation();
      this.openWireMenu(e.clientX, e.clientY, wh.dataset.wf.split("."), wh.dataset.wt.split("."));
      return;
    }
    if (t.classList.contains("sdot")) {
      this.dotDrag = {
        host: t.dataset.in,
        sub: t.dataset.sub,
        port: t.dataset.dot,
        dir: t.dataset.dir,
        x: e.clientX,
        y: e.clientY
      };
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const pdEl = t.closest?.(".pd");
    if (pdEl && !t.closest(".menu")) {
      this.portDrag = { occ: pdEl.dataset.pocc, port: pdEl.dataset.port, dir: pdEl.dataset.pd, x: e.clientX, y: e.clientY, moved: false };
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const ltEl = t.closest?.(".lt");
    if (ltEl) {
      const o = ltEl.closest(".pane").dataset.occ;
      this.openLiteral(o, ltEl.dataset.lt, { x: e.clientX, y: e.clientY });
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (t.dataset.declare) {
      this.declareChip([t.dataset.declare]);
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (t.classList.contains("bport")) {
      this.unexpose(t.dataset.in, t.dataset.bport);
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const sdel = t.closest?.(".sdel");
    if (sdel) {
      this.removeInside(sdel.dataset.in, sdel.dataset.sdel);
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const sadd = t.closest?.(".thru-add");
    if (sadd) {
      this.addInsideMenu(sadd.dataset.sadd, e.clientX, e.clientY);
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const esrc = t.closest?.(".sval[data-esrc]");
    if (esrc) {
      this.openInner("value", esrc.closest(".sub").dataset.in, esrc.closest(".sub").dataset.sub, e.clientX, e.clientY);
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const stg = t.closest?.(".stag[data-ecfg]");
    if (stg) {
      const key = `${stg.dataset.in}/${stg.dataset.ecfg}`, now = Date.now();
      if (this.lastStag && this.lastStag.key === key && now - this.lastStag.t < 450) {
        this.lastStag = null;
        this.openInner("config", stg.dataset.in, stg.dataset.ecfg, e.clientX, e.clientY);
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      this.lastStag = { key, t: now };
    }
    const sub = t.closest(".sub");
    if (sub) {
      const cp = `${this.pathOf(sub.dataset.in)}/${sub.dataset.sub}`;
      const st = this.present.inner[cp] ?? [0, 0];
      this.subDrag = { path: cp, el: sub, ox: e.clientX - st[0], oy: e.clientY - st[1] };
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (t.classList.contains("editable")) {
      e.preventDefault();
      this.startEdit(t.closest(".pane").dataset.occ);
      return;
    }
    const portal = t.closest?.("[data-goto-inst]");
    if (portal) {
      e.preventDefault();
      e.stopPropagation();
      const targetInst = Number(portal.dataset.gotoInst) || 1;
      const targetOcc = portal.dataset.gotoOcc;
      this.switchInstance(targetInst);
      if (targetOcc && this.graph.panes[targetOcc]) {
        this.focus = targetOcc;
        this.paintFocus();
        this.reveal();
      }
      return;
    }
    const noteDone = t.closest?.("[data-note-done]");
    if (noteDone) {
      e.preventDefault();
      e.stopPropagation();
      this.editingNote = null;
      this.noteGaugeMove("bg-note");
      this.render();
      return;
    }
    const noteDel = t.closest?.("[data-note-del]");
    if (noteDel) {
      e.preventDefault();
      e.stopPropagation();
      const idx = Number(noteDel.dataset.noteDel);
      if (this.view.notes?.[idx]) {
        this.pushUndo();
        this.view.notes.splice(idx, 1);
        this.editingNote = null;
        this.noteGaugeMove("del-note");
        this.render();
        this.touch();
      }
      return;
    }
    if (t.closest(".ed, .wgt, .note-ed-t, .note-ed-b")) return;
    const z = this.zoneOf(e);
    if (!z) return;
    const noteRzEl = t.closest?.("[data-note-rz]");
    if (noteRzEl) {
      const idx = Number(noteRzEl.dataset.noteRz);
      const nObj = this.view.notes?.[idx];
      if (nObj) {
        this.noteRz = { note: nObj, el: noteRzEl.closest(".note"), x: e.clientX, w: nObj.w };
        e.preventDefault();
        return;
      }
    }
    const noteEl = t.closest?.(".note[data-note-idx]");
    if (noteEl && !t.closest(".pane")) {
      const idx = Number(noteEl.dataset.noteIdx);
      const nObj = this.view.notes?.[idx];
      if (nObj && this.editingNote !== nObj) {
        if (this.editingNote) { this.editingNote = null; this.render(); }
        this.noteDrag = { note: nObj, el: noteEl, dx: z.x - nObj.x, dy: z.y - nObj.y, moved: false };
        e.preventDefault();
        return;
      }
    }
    if (this.editingNote && !t.closest(".note")) {
      this.editingNote = null;
      this.render();
    }
    const pe = t.closest(".pane");
    if (t.dataset.rz && pe) {
      const m2 = this.pv(pe.dataset.occ);
      this.rz = { occ: pe.dataset.occ, x: e.clientX, y: e.clientY, w: m2.w, h: m2.h };
      e.preventDefault();
      return;
    }
    if (!pe) {
      if (!e.shiftKey) {
        this.marked.clear();
        this.focus = null;
        this.paintFocus();
      }
      this.marq = { x: z.x, y: z.y, zone: z.zone };
      e.preventDefault();
      return;
    }
    const occ = pe.dataset.occ;
    if (this.routeFrom && this.routeFrom !== occ) {
      this.route(this.nameOf(this.routeFrom), this.nameOf(occ));
      this.routeFrom = null;
      this.render();
      return;
    }
    if (e.shiftKey) {
      this.marked.has(occ) ? this.marked.delete(occ) : this.marked.add(occ);
      this.focus = occ;
      this.paintFocus();
      return;
    }
    this.focus = occ;
    if (!this.marked.has(occ)) this.marked.clear();
    this.paintFocus();
    const m = this.pv(occ);
    this.drag = { occ, dx: z.x - m.x, dy: z.y - m.y, moved: false, zone: z.zone };
    e.preventDefault();
  }
  onMove(e) {
    if (this.noteRz) {
      const sc = this.view.zoom || 1;
      const nw = Math.max(150, Math.round(this.noteRz.w + (e.clientX - this.noteRz.x) / sc));
      this.noteRz.note.w = nw;
      if (this.noteRz.el) this.noteRz.el.style.width = `${nw}px`;
      return;
    }
    if (this.noteDrag) {
      const z2 = this.zoneOf(e);
      if (!z2) return;
      const nx = Math.max(6, Math.round(z2.x - this.noteDrag.dx));
      const ny = Math.max(6, Math.round(z2.y - this.noteDrag.dy));
      if (Math.hypot(nx - this.noteDrag.note.x, ny - this.noteDrag.note.y) > 3) this.noteDrag.moved = true;
      if (this.noteDrag.moved) {
        this.noteDrag.note.x = nx;
        this.noteDrag.note.y = ny;
        if (this.noteDrag.el) {
          this.noteDrag.el.style.left = `${nx}px`;
          this.noteDrag.el.style.top = `${ny}px`;
        }
      }
      return;
    }
    if (this.portDrag) {
      const d = this.portDrag;
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) d.moved = true;
      const g = document.getElementById("dotline");
      const host = document.getElementById("dotlayer");
      if (host && g && d.moved) {
        host.style.display = "block";
        g.setAttribute("x1", String(d.x));
        g.setAttribute("y1", String(d.y));
        g.setAttribute("x2", String(e.clientX));
        g.setAttribute("y2", String(e.clientY));
      }
      const hot = e.target.closest?.(".pd");
      document.querySelectorAll(".pd.hot").forEach((x) => x.classList.remove("hot"));
      if (hot && hot.dataset.pd !== d.dir && hot.dataset.pocc !== d.occ) hot.classList.add("hot");
      document.getElementById("app").classList.toggle("wiring", d.moved);
      return;
    }
    if (this.dotDrag) {
      const g = document.getElementById("dotline");
      const host = document.getElementById("dotlayer");
      if (host && g) {
        host.style.display = "block";
        g.setAttribute("x1", String(this.dotDrag.x));
        g.setAttribute("y1", String(this.dotDrag.y));
        g.setAttribute("x2", String(e.clientX));
        g.setAttribute("y2", String(e.clientY));
      }
      const over2 = e.target.closest?.(".through");
      const wall = !over2 && e.target.closest?.(".pane");
      document.querySelectorAll(".pane").forEach((p) => p.classList.toggle(
        "wall",
        !!wall && p.dataset.occ === this.dotDrag.host
      ));
      return;
    }
    if (this.subDrag) {
      const x = Math.max(0, e.clientX - this.subDrag.ox), y = Math.max(0, e.clientY - this.subDrag.oy);
      this.present.inner[this.subDrag.path] = [x, y];
      this.subDrag.el.style.left = `${x}px`;
      this.subDrag.el.style.top = `${y}px`;
      return;
    }
    const zPtr = this.zoneOf(e);
    if (zPtr && !e.target.closest?.(".menu, #quickbox, #options, #welcomecard")) this.lastPtr = zPtr;
    if (this.wcDrag) {
      const x = Math.max(8, Math.min(e.clientX - this.wcDrag.ox, window.innerWidth - 220));
      const y = Math.max(40, Math.min(e.clientY - this.wcDrag.oy, window.innerHeight - 80));
      this.ui.welcome = { ...this.ui.welcome, x, y };
      const card = document.getElementById("welcomecard");
      if (card) {
        card.classList.add("placed");
        card.style.left = `${x}px`;
        card.style.top = `${y}px`;
      }
      return;
    }
    if (this.wcRz) {
      const w = Math.max(360, Math.min(e.clientX - this.wcRz.x + this.wcRz.w, window.innerWidth - 24));
      const h = Math.max(200, Math.min(e.clientY - this.wcRz.y + this.wcRz.h, window.innerHeight - 90));
      this.ui.welcome = { ...this.ui.welcome, w, h };
      const card = document.getElementById("welcomecard");
      if (card) {
        card.style.width = `${w}px`;
        card.style.height = `${h}px`;
      }
      return;
    }
    if (this.hdrag) {
      const top = 36, dockH = this.ui.dockPinned ? 104 : 30, avail = window.innerHeight - top - dockH;
      this.view.horizon = Math.max(0, Math.min(0.72, (e.clientY - top) / avail));
      if (this.ui.sky !== "open") {
        this.ui.sky = "open";
        this.saveUi();
      }
      this.layout();
      this.renderWires();
      return;
    }
    if (this.rz) {
      const m2 = this.pv(this.rz.occ);
      if (!m2) return;
      m2.w = Math.max(120, this.rz.w + (e.clientX - this.rz.x));
      m2.h = Math.max(60, this.rz.h + (e.clientY - this.rz.y));
      const el2 = document.querySelector(`[data-occ="${this.rz.occ}"]`);
      if (el2) {
        el2.style.width = `${m2.w}px`;
        el2.style.height = `${m2.h}px`;
      }
      return;
    }
    if (this.marq) {
      const z2 = this.zoneOf(e);
      if (!z2) return;
      const host = this.marq.zone === "sky" ? this.el.sky : this.el.ground;
      const r = host.getBoundingClientRect();
      const x = Math.min(this.marq.x, z2.x), y = Math.min(this.marq.y, z2.y);
      const w = Math.abs(z2.x - this.marq.x), h = Math.abs(z2.y - this.marq.y);
      const [sx, sy] = this.toScreen(this.marq.zone, x, y);
      const sc = this.marq.zone === "ground" ? this.view.zoom : 1;
      const mq = this.el.marquee;
      mq.style.display = "block";
      mq.style.left = `${sx}px`;
      mq.style.top = `${sy}px`;
      mq.style.width = `${w * sc}px`;
      mq.style.height = `${h * sc}px`;
      mq.classList.toggle("make", w > 60 && h > 44 && !this.panesIn(this.marq.zone, x, y, x + w, y + h).length);
      return;
    }
    if (!this.drag) return;
    const z = this.zoneOf(e);
    if (!z) return;
    const el = document.querySelector(`[data-occ="${this.drag.occ}"]`);
    if (!el) return;
    const m = this.pv(this.drag.occ);
    const nx = z.x - this.drag.dx, ny = z.y - this.drag.dy;
    if (!this.drag.moved && Math.hypot(nx - m.x, ny - m.y) > 4) {
      this.drag.moved = true;
      el.classList.add("dragging");
    }
    if (!this.drag.moved) return;
    el.style.left = `${nx}px`;
    el.style.top = `${ny}px`;
    const over = this.paneUnder(e, this.drag.occ);
    for (const p of Array.from(document.querySelectorAll(".pane"))) p.classList.remove("droptarget");
    if (over) document.querySelector(`[data-occ="${over}"]`)?.classList.add("droptarget");
  }
  panesIn(zone, x0, y0, x1, y1) {
    return this.visible().filter((o) => {
      const m = this.pv(o);
      return m.zone === zone && m.x < x1 && m.x + m.w > x0 && m.y < y1 && m.y + m.h > y0;
    });
  }
  paneUnder(e, not) {
    const els = document.elementsFromPoint(e.clientX, e.clientY);
    for (const el of els) {
      const p = el.closest?.(".pane");
      if (p && p.dataset.occ !== not) return p.dataset.occ;
    }
    return null;
  }
  onUp(e) {
    if (this.noteRz) {
      this.noteRz = null;
      this.noteGaugeMove("resize-note");
      this.touch();
      return;
    }
    if (this.noteDrag) {
      const moved = this.noteDrag.moved;
      this.noteDrag = null;
      if (moved) {
        this.noteGaugeMove("move-note");
        this.touch();
      }
      return;
    }
    if (this.portDrag) {
      const d2 = this.portDrag;
      this.portDrag = null;
      const host = document.getElementById("dotlayer");
      if (host) host.style.display = "none";
      document.getElementById("app").classList.remove("wiring");
      document.querySelectorAll(".pd.hot").forEach((x) => x.classList.remove("hot"));
      this.finishPortDrag(d2, e);
      return;
    }
    if (this.dotDrag) {
      const d2 = this.dotDrag;
      this.dotDrag = null;
      const host = document.getElementById("dotlayer");
      if (host) host.style.display = "none";
      document.querySelectorAll(".pane").forEach((p) => p.classList.remove("wall"));
      const t = e.target;
      const other = t.classList?.contains("sdot") ? t : null;
      if (other && other.dataset.in === d2.host && other.dataset.sub !== d2.sub && other.dataset.dir !== d2.dir) {
        const from = d2.dir === "out" ? [d2.sub, d2.port] : [other.dataset.sub, other.dataset.dot];
        const to = d2.dir === "out" ? [other.dataset.sub, other.dataset.dot] : [d2.sub, d2.port];
        this.wireInside(d2.host, from, to);
        return;
      }
      const pe = t.closest?.(".pane");
      if (pe && pe.dataset.occ === d2.host && !t.closest?.(".through")) {
        this.expose(d2.host, d2.sub, d2.port);
        return;
      }
      this.echo("drag a port onto another port, or out to the wall");
      return;
    }
    if (this.subDrag) {
      this.subDrag = null;
      this.render();
      this.echo("moved inside");
      return;
    }
    if (this.wcDrag || this.wcRz) {
      this.wcDrag = null;
      this.wcRz = null;
      this.saveUi();
      return;
    }
    if (this.hdrag) {
      this.hdrag = false;
      this.render();
      this.echo("horizon");
      return;
    }
    if (this.rz) {
      const m2 = this.pv(this.rz.occ);
      if (m2) m2.fixed = true;
      this.rz = null;
      this.render();
      this.echo("resize");
      return;
    }
    if (this.marq) {
      const z2 = this.zoneOf(e);
      this.el.marquee.style.display = "none";
      this.el.marquee.classList.remove("make");
      if (z2 && z2.zone === this.marq.zone) {
        const x0 = Math.min(this.marq.x, z2.x), x1 = Math.max(this.marq.x, z2.x);
        const y0 = Math.min(this.marq.y, z2.y), y1 = Math.max(this.marq.y, z2.y);
        const hit = this.panesIn(this.marq.zone, x0, y0, x1, y1);
        if (hit.length) {
          for (const o of hit) this.marked.add(o);
          this.echo(`${this.marked.size} marked \u2014 try wrap, grid, fold`);
        } else if (x1 - x0 > 54 && y1 - y0 > 38) {
          const zone = this.marq.zone;
          this.marq = null;
          this.render();
          const [sx, sy] = this.toScreen(zone, x0, y0);
          this.openQuickBox({
            at: { zone, x: x0, y: y0 },
            size: { w: Math.max(180, Math.round(x1 - x0)), h: Math.max(100, Math.round(y1 - y0)) },
            screenAt: [sx, sy]
          });
          return;
        }
      }
      this.marq = null;
      this.render();
      return;
    }
    const d = this.drag;
    this.drag = null;
    for (const p of Array.from(document.querySelectorAll(".pane"))) p.classList.remove("droptarget");
    if (!d) return;
    const el = document.querySelector(`[data-occ="${d.occ}"]`);
    el?.classList.remove("dragging");
    if (!d.moved) return;
    const onto = this.paneUnder(e, d.occ);
    if (onto) {
      this.render();
      const src = this.endpoint(d.occ, "out");
      if (!src) return this.say(`${this.nameOf(d.occ)} has no output`, "no");
      const ins = inPorts(this.unitOf(onto));
      if (!ins.length) return this.say(`${this.nameOf(onto)} takes no input`, "no");
      const free = this.freeIns(onto);
      if (free.length === 1) return void this.connect(src, [onto, free[0].name]);
      if (!free.length) return this.chainOrPick(src, onto);
      return this.pickPort(src, onto, { x: e.clientX + 4, y: e.clientY });
    }
    const z = this.zoneOf(e);
    const m = this.pv(d.occ);
    this.pushUndo();
    if (z) {
      let nx = z.x - d.dx, ny = z.y - d.dy;
      if (this.present.opts.snap) {
        nx = Math.round(nx / 30) * 30;
        ny = Math.round(ny / 26) * 26;
      }
      m.x = Math.max(0, Math.round(nx));
      m.y = Math.max(0, Math.round(ny));
      if (z.zone !== m.zone) {
        m.zone = z.zone;
        this.tick();
      }
    }
    this.render();
    this.echo(`move ${this.nameOf(d.occ)}`);
  }
  /** a wire let go: on a port (connect), on a pane (connect to a free input, or ask which), on nothing (offer to make the thing it should go to) */
  finishPortDrag(d, e) {
    if (!d.moved) {
      if (d.dir === "in") {
        const w = this.wireInto(d.occ, d.port);
        if (w && !this.literalOf(d.occ, d.port)) {
          this.focus = w.from[0];
          this.paintFocus();
          this.renderWires();
          return this.echo(`${this.nameOf(d.occ)}.${this.portName(d.occ, d.port)} is fed by ${this.nameOf(w.from[0])} \u2014 drag from its dot to rewire, or \u2715 it in the omnibar`);
        }
        this.openLiteral(d.occ, d.port, { x: e.clientX, y: e.clientY });
      } else {
        this.focus = d.occ;
        this.paintFocus();
        this.renderWires();
      }
      return;
    }
    const t = e.target;
    const hot = t.closest?.(".pd");
    const pe = t.closest?.(".pane");
    const as = (o, p, dir) => dir === "out" ? [o, p] : [o, p];
    if (hot && hot.dataset.pocc !== d.occ) {
      if (hot.dataset.pd === d.dir) return this.say(d.dir === "out" ? "an output goes into an input \u2014 drop it on an input dot" : "an input takes an output \u2014 drop it on an output dot", "no");
      const a = as(d.occ, d.port, d.dir), b = as(hot.dataset.pocc, hot.dataset.port, d.dir === "out" ? "in" : "out");
      this.connect(d.dir === "out" ? a : b, d.dir === "out" ? b : a);
      return;
    }
    if (pe && pe.dataset.occ !== d.occ) {
      const other = pe.dataset.occ;
      if (d.dir === "out") return this.dropOnto([d.occ, d.port], other, { x: e.clientX + 4, y: e.clientY });
      const src = this.endpoint(other, "out");
      if (!src) return this.say(`${this.nameOf(other)} has no output`, "no");
      this.connect(src, [d.occ, d.port]);
      return;
    }
    if (pe) return;
    const z = this.zoneOf(e);
    if (!z) return;
    if (d.dir === "out") this.openQuickBox({ at: z, wireFrom: [d.occ, d.port], screenAt: [e.clientX, e.clientY], initialMode: "formula" });
    else this.echo("drop an input on an output dot or a pane");
  }
  dropOnto(src, onto, at) {
    const ins = inPorts(this.unitOf(onto));
    if (!ins.length) return this.say(`${this.nameOf(onto)} takes no input`, "no");
    const free = this.freeIns(onto);
    if (free.length === 1) return void this.connect(src, [onto, free[0].name]);
    if (!free.length) return this.chainOrPick(src, onto);
    return this.pickPort(src, onto, at);
  }
  onPageClick(e) {
    const t = e.target;
    const lensB = t.closest?.("[data-pglens]");
    if (lensB) {
      const o = lensB.dataset.pocc;
      const m = this.pv(o);
      if (m) {
        m.lens = lensB.dataset.pglens;
        this.render();
      }
      return;
    }
    const rf = t.closest?.("[data-pgrefresh]");
    if (rf) {
      this.doors.refreshNow(`${this.pathOf(rf.dataset.pgrefresh)}/g`);
      this.echo("fetching again");
      return;
    }
  }
  onDbl(e) {
    if (e.target.closest("input,textarea,select,button,[contenteditable],#author,#lib,#options,#quickbox")) return;
    const noteEl = e.target.closest?.(".note[data-note-idx]");
    if (noteEl && !e.target.closest(".pane")) {
      const idx = Number(noteEl.dataset.noteIdx);
      const nObj = this.view.notes?.[idx];
      if (nObj) {
        this.editingNote = nObj;
        this.render();
        setTimeout(() => (document.querySelector(".note-ed-b") as HTMLTextAreaElement | null)?.focus(), 20);
      }
      return;
    }
    const stag = e.target.closest?.(".stag[data-ecfg]");
    if (stag) {
      this.openInner("config", stag.dataset.in, stag.dataset.ecfg, e.clientX, e.clientY);
      return;
    }
    if (e.target.closest(".ed, .editable, .wgt")) return;
    const pe = e.target.closest(".pane");
    if (pe) {
      const occ = pe.dataset.occ;
      if (extractFormulaSource(this.unitOf(occ)) !== null) {
        this.openQuickBox({ editOcc: occ, screenAt: [e.clientX, e.clientY] });
        return;
      }
      if (this.unitOf(occ).cls !== "container") this.openAuthor(occ);
      else this.descend(this.nameOf(occ));
      return;
    }
    const z = this.zoneOf(e);
    if (!z) return;
    if (e.altKey) {
      this.spawnInteractiveBgNote(z);
      return;
    }
    this.openQuickBox({ at: z, screenAt: [e.clientX, e.clientY] });
  }
  onContext(e) {
    e.preventDefault();
    this.closeQuickBox();
    const wh = e.target.closest?.(".wire-hit");
    if (wh) {
      this.openWireMenu(e.clientX, e.clientY, wh.dataset.wf.split("."), wh.dataset.wt.split("."));
      return;
    }
    const pe = e.target.closest(".pane");
    if (pe) {
      const occ = pe.dataset.occ;
      if (!this.marked.has(occ)) {
        this.marked.clear();
      }
      this.focus = occ;
      this.render();
      this.openPaneMenu(e.clientX, e.clientY, occ);
    } else {
      const z = this.zoneOf(e);
      if (z) this.openAddMenu(e.clientX, e.clientY, z);
    }
  }
  onPaste(e) {
    const ae = document.activeElement;
    const inOtherField = e.composedPath().some((n) => n instanceof HTMLElement && n !== this.el.omni && (n.matches("input,textarea,select") || n.isContentEditable));
    if (inOtherField) return;
    if (ae === this.el.omni && this.el.omni.value !== "") return;
    const txt = e.clipboardData?.getData("text")?.trim() ?? "";
    const files = Array.from(e.clipboardData?.files ?? []);
    if (!txt && !files.length) return;
    e.preventDefault();
    void this.pasteAnything({ text: txt, files, at: this.lastPtr ?? void 0 });
  }
  onDrop(e) {
    if (e.composedPath().some((n) => n instanceof HTMLElement && (n.matches("input,textarea,select") || n.isContentEditable))) return;
    const files = Array.from(e.dataTransfer?.files ?? []);
    const txt = e.dataTransfer?.getData("text/uri-list")?.split("\n").find((l) => l && !l.startsWith("#"))?.trim() || e.dataTransfer?.getData("text/plain")?.trim() || "";
    if (!files.length && !txt) return;
    e.preventDefault();
    const z = this.zoneOf(e);
    void this.pasteAnything({ text: txt, files, at: z ? { x: z.x, y: z.y, zone: z.zone } : void 0 });
  }
  placeImageValue(imgVal, at) {
    const occ2 = this.constant(imgVal, at);
    if (occ2) {
      this.present.label[this.pathOf(occ2)] = String(imgVal.name || "image");
      this.setLens(occ2, "image");
      const m = this.pv(occ2);
      if (m) {
        m.w = 300;
        m.h = 240;
        m.fixed = true;
      }
      this.render();
      this.touch();
    }
    return occ2;
  }
  /**
   * Paste anything. What arrives is read for what it IS and becomes the pane that suits it — and
   * every one of them is ordinary content (a const, a note, a page chip), never a special "pasted"
   * kind: a url → a page (a `get` door and a reader, framed); json → a value; rows of cells → a
   * grid; rss/atom xml → its items; an image → a value the image lens draws; Excel .xlsx/CSV/JSON
   * files → Smart Import Plan Modal; numbers and words → a number and a note.
   */
  async pasteAnything(d) {
    const at = d.at;
    const f = d.files?.[0];
    if (f) {
      const lowName = (f.name || "").toLowerCase();
      if (f.type.startsWith("image/") || /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(lowName)) {
        if (f.size > 8e6) {
          this.say(`that image is ${(f.size / 1e6).toFixed(1)} MB \u2014 open ⇪ Vibepress to compress it first`, "no");
          return "too big";
        }
        const imgVal = await readImageFileToValue(f);
        this.placeImageValue(imgVal, at);
        this.say(`loaded image ${f.name} (${imgVal.width || "?"}×${imgVal.height || "?"})`, "ok");
        return "image";
      }
      if (/\.(xlsx|csv|tsv|json)$/i.test(lowName) && f.size <= 12e6) {
        try {
          const ds = await parseSpreadsheetOrDataFile(f);
          if (ds && ds.sheets.length && ds.sheets[0].columns.length) {
            const ci = this.curInst();
            const instLabel = `${ci}·${this.instMap()[String(ci)] || "Main"}`;
            showImportPlanModal(ds, instLabel, (choice) => {
              this.executeImportPlan(ds, choice);
            });
            return "import-plan";
          }
        } catch (err) {
          this.say(`could not parse ${f.name}: ${err?.message || err}`, "no");
        }
      }
      if (f.size > 4e6) {
        this.say("that file is over 4 MB", "no");
        return "too big";
      }
      const text = await f.text();
      if (/\.html?$/i.test(lowName)) {
        const bazaarPkg = extractBazaarChipFromHtml(text);
        if (bazaarPkg) {
          this.openImportChip(JSON.stringify(bazaarPkg, null, 2));
          this.say(`opened Bazaar recipe ${f.name} — verify seam before installing`, "ok");
          return "bazaar-recipe";
        }
      }
      const what = await this.pasteAnything({ text: text.trim(), at });
      const occ = this.focus;
      if (occ && this.graph.panes[occ]) {
        this.present.label[this.pathOf(occ)] = f.name;
        this.render();
      }
      return what;
    }
    const txt = (d.text ?? "").trim();
    if (!txt) return "nothing";
    if (txt.includes("eidola-chip-payload") || txt.includes("application/vnd.eidola-chip+json")) {
      const bazaarPkg = extractBazaarChipFromHtml(txt);
      if (bazaarPkg) {
        this.openImportChip(JSON.stringify(bazaarPkg, null, 2));
        this.say("opened Bazaar recipe — verify seam before installing", "ok");
        return "bazaar-recipe";
      }
    }
    if (/^https?:\/\/\S+$/i.test(txt) || /^data:image\//.test(txt)) {
      if (/^data:image\/|\.(png|jpe?g|gif|webp|svg|avif)(\?\S*)?$/i.test(txt)) {
        const dims = await probeImageDimensions(txt);
        this.placeImageValue({ "@": "image", src: txt, name: "image", width: dims.width, height: dims.height }, at);
        return "image";
      }
      this.makePage(txt, at);
      return "page";
    }
    if (/^[\[{]/.test(txt)) {
      try {
        const v = JSON.parse(txt);
        if (v && typeof v === "object" && !Array.isArray(v) && v["@"] === "eidola-chip/1" && v.workspace) {
          this.openImportChip(txt);
          return "chip";
        }
        const occ = this.constant(v, at);
        if (occ) {
          this.present.label[this.pathOf(occ)] = "json";
          this.setLens(occ, Array.isArray(v) && v.every((x) => x && typeof x === "object" && !Array.isArray(x)) ? "rows" : "json");
        }
        return "json";
      } catch {
      }
    }
    if (/^<(\?xml|rss|feed|rdf:RDF)[\s>?]/i.test(txt) && /<(rss|feed|rdf:RDF)[\s>]/i.test(txt.slice(0, 2e3))) {
      const occ = this.constant(txt, at);
      if (occ) {
        this.present.label[this.pathOf(occ)] = "feed xml";
        this.op("feedparse", [occ]);
        this.say("a feed \u2014 its items are one wire away", "ok");
      }
      return "feed";
    }
    const lines = txt.split(/\r?\n/);
    if (lines.length >= 2) {
      const sep = lines.every((l) => l.includes("	")) ? "	" : lines.every((l) => l.includes(",")) ? "," : null;
      if (sep) {
        const rows = lines.map((l) => l.split(sep).map((c) => c.trim().replace(/^"|"$/g, "")).map((c) => c !== "" && Number.isFinite(Number(c)) ? Number(c) : c));
        if (rows.every((r) => r.length === rows[0].length && r.length > 1)) {
          const occ = this.constant(rows, at);
          if (occ) {
            this.present.label[this.pathOf(occ)] = sep === "	" ? "tsv" : "csv";
            this.setLens(occ, "grid");
          }
          return "grid";
        }
      }
    }
    if (Number.isFinite(Number(txt))) {
      this.source("number", Number(txt), at);
      this.say(`pasted number ${txt}`, "ok");
      return "number";
    }
    if (!txt.includes("\n") && txt.length <= 160) {
      const pf = parseInformalFormula(txt);
      if (pf.hasOp && !pf.err) {
        try {
          const fo = this.makeFormulaPane(pf.raw, pf.vars, { at });
          if (fo) {
            this.say(`pasted formula (${pf.vars.join(", ") || "const"}) — click to edit ports or + inputs`, "ok");
            return "formula";
          }
        } catch {
        }
      }
    }
    this.source("note", txt, at);
    this.say("pasted note onto field", "ok");
    return "note";
  }
  /** a url as a pane: the `get` door and a reader, wired — shown framed, or as its words */
  makePage(url, at) {
    const full = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    const base = STARTER.find((x) => x.id === "page");
    const a = { ...base, inside: { ...base.inside, panes: { ...base.inside.panes, g: { lib: "get", config: { url: full, every: 0 } } } } };
    const uid = putLib(this.store, a);
    this.present.unitLabel[uid] = "page";
    this.pendingSize = { w: 440, h: 320 };
    const occ = this.addPane(uid, "page", at);
    if (!occ) return null;
    const m = this.pv(occ);
    m.lens = "page";
    m.fixed = true;
    this.present.label[this.pathOf(occ)] = (() => {
      try {
        return new URL(full).hostname.replace(/^www\./, "");
      } catch {
        return "page";
      }
    })();
    this.safeTick();
    this.render();
    this.say(`${this.nameOf(occ)} \u2014 ${full}. Framed if the site allows it; reader shows its words (fetched through the get door).`, "ok");
    void this.doors.poll();
    return occ;
  }
  /** the face of a page chip: the live site in a frame (a window, not content), or its words (content) */
  pageFace(occ, u, m) {
    const g = u.graph?.panes.g;
    const cfg = g?.config;
    const url = cfg && typeof cfg === "object" && typeof cfg.url === "string" ? cfg.url : "";
    if (!url) return null;
    const bar = `<div class="pgbar"><span class="pgu" title="${esc5(url)}">${esc5(url.replace(/^https?:\/\//, ""))}</span>
    <button data-pglens="${m.lens === "page" ? "reader" : "page"}" data-pocc="${esc5(occ)}">${m.lens === "page" ? "reader" : "frame"}</button>
    <button data-pgrefresh="${esc5(occ)}" title="fetch again">\u21BB</button>
    <a href="${esc5(url)}" target="_blank" rel="noopener noreferrer" title="open in a tab">\u2197</a></div>`;
    if (m.lens === "page")
      return `<div class="pg">${bar}<iframe class="pgframe" sandbox="allow-scripts allow-forms allow-popups" referrerpolicy="no-referrer" loading="lazy" src="${esc5(url)}"></iframe>
      <div class="pgnote">a live window onto the site \u2014 not part of the graph, not journalled. Blank means the site refuses frames: use <b>reader</b>.</div></div>`;
    const text = this.outValue(occ, "text"), title = this.outValue(occ, "title"), err = this.outValue(occ, "err");
    const body = typeof text === "string" ? `<div class="pgread"><b>${esc5(typeof title === "string" ? title : "")}</b>${esc5(clip(text, 1800))}</div>` : `<div class="val-muted">${typeof err === "string" ? esc5(err) : this.fetchStatus[`${this.pathOf(occ)}/g`] === "wait" ? "fetching\u2026" : "\u2014"}</div>`;
    return `<div class="pg">${bar}${body}</div>`;
  }
  // ------------------------------------------------------------ _ag: inline Quick Box & spatial fluid helpers
  closeQuickBox() {
    document.getElementById("quickbox")?.remove();
  }
  /** Create or update a formula pane from an informal expression and selected variable ports. */
  makeFormulaPane(raw, vars, opts = {}) {
    const unit = compileFormulaUnit(raw, vars);
    const uid = this.store.putUnit(unit);
    this.present.unitLabel[uid] = "formula";
    if (opts.editOcc && this.graph.panes[opts.editOcc]) {
      const occ = opts.editOcc;
      const newIns = new Set(inPorts(unit).map((p) => p.name));
      const ok = this.edit((g) => {
        const wires = g.wires.filter((w) => w.to[0] !== occ || newIns.has(w.to[1]));
        return graph({ ...g.panes, [occ]: { ...g.panes[occ], unit: uid } }, wires);
      }, `edit formula ${this.nameOf(occ)}`);
      if (ok) {
        const m = this.pv(occ);
        if (m) m.h = Math.max(m.h, 96, 48 + inPorts(unit).length * 18);
        this.focus = occ;
        this.safeTick();
        this.render();
        this.touch();
        this.say(`updated ${this.nameOf(occ)} (${inPorts(unit).map((p) => p.name).join(", ") || "no"} ports)`, "ok");
      }
      return ok ? occ : null;
    }
    const at = opts.at ?? this.freeSpot(230, Math.max(106, 52 + vars.length * 18));
    const sz = opts.size ?? { w: 230, h: Math.max(108, 54 + vars.length * 18) };
    let occ = null;
    this.batch(() => {
      this.pendingSize = sz;
      occ = this.addPane(uid, "formula", at);
      if (!occ) return;
      if (opts.label) this.present.label[this.pathOf(occ)] = opts.label;
      const m = this.pv(occ);
      if (m) m.h = Math.max(m.h, 102, 54 + vars.length * 18);
      const ins = inPorts(unit);
      if (opts.insertWire) {
        const { from, to } = opts.insertWire;
        if (ins.length) this.connect(from, [occ, ins[0].name]);
        this.connect([occ, "out"], to);
      } else if (opts.wireFrom && ins.length) {
        const fromNm = this.nameOf(opts.wireFrom[0]).toLowerCase();
        const match = ins.find((p) => p.name.toLowerCase() === fromNm) ?? ins[0];
        this.connect(opts.wireFrom, [occ, match.name]);
      }
      if (opts.spawnInputs) this.spawnInputs_(occ);
    });
    if (occ) {
      this.focus = occ;
      this.safeTick();
      this.render();
      this.touch();
      this.say(`formula ${this.nameOf(occ)} — ports: ${vars.length ? vars.join(", ") : "none"} → out`, "ok");
    }
    return occ;
  }
  /** Internal helper (runs inside an active batch) to create & wire editable number panes for every free input port. */
  spawnInputs_(occ) {
    const free = this.freeIns(occ);
    if (!free.length) return 0;
    const m = this.pv(occ);
    if (m && m.x < 224) m.x = 224;
    const baseX = Math.max(16, (m?.x ?? 260) - 208);
    const startY = Math.max(18, (m?.y ?? 100) - Math.max(0, (free.length - 1) * 46));
    let n = 0;
    free.forEach((p, idx) => {
      const at = { x: baseX, y: startY + idx * 96, zone: m?.zone ?? "ground" };
      this.pendingSize = { w: 156, h: 82 };
      const src = this.source("number", idx + 2, at);
      if (!src) return;
      this.present.label[this.pathOf(src)] = p.name;
      this.connect([src, "out"], [occ, p.name]);
      n++;
    });
    return n;
  }
  spawnInputs(occ) {
    let n = 0;
    this.batch(() => {
      n = this.spawnInputs_(occ);
    });
    if (n) {
      this.focus = occ;
      this.safeTick();
      this.render();
      this.touch();
      this.say(`spawned ${n} input box${n === 1 ? "" : "es"} wired into ${this.nameOf(occ)}`, "ok");
    } else this.say(`${this.nameOf(occ)} has no free input ports`, "no");
  }
  duplicatePane(occ) {
    const p = this.graph.panes[occ];
    if (!p) return null;
    const m = this.pv(occ);
    const at = { x: (m?.x ?? 60) + 34, y: (m?.y ?? 60) + 34, zone: m?.zone ?? "ground" };
    const u = this.store.unit(p.unit);
    this.pendingSize = m ? { w: m.w, h: m.h } : null;
    const nu = this.addPane(p.unit, this.kindOf(occ), at, p.config);
    if (!nu) return null;
    const oldPath = this.pathOf(occ), newPath = this.pathOf(nu);
    if (oldPath in this.srcValues) this.srcValues[newPath] = this.srcValues[oldPath];
    if (m && this.pv(nu)) this.pv(nu).lens = m.lens;
    const oldLbl = this.present.label[oldPath];
    if (oldLbl) this.present.label[newPath] = `${oldLbl} copy`;
    if (u.cls === "source" && this.present.kind[oldPath]) this.present.kind[newPath] = this.present.kind[oldPath];
    this.focus = nu;
    this.safeTick();
    this.render();
    this.touch();
    this.say(`duplicated ${this.nameOf(occ)} → ${this.nameOf(nu)}`, "ok");
    return nu;
  }
  disconnectAll(occ) {
    const count = this.graph.wires.filter((w) => w.from[0] === occ || w.to[0] === occ).length;
    if (!count) return this.say(`${this.nameOf(occ)} has no wires`, "no");
    this.edit((g) => graph(g.panes, g.wires.filter((w) => w.from[0] !== occ && w.to[0] !== occ)), `disconnect ${this.nameOf(occ)}`);
    this.safeTick();
    this.render();
    this.touch();
    this.say(`disconnected ${count} wire${count === 1 ? "" : "s"} from ${this.nameOf(occ)}`, "ok");
  }
  /** Open the inline Smart Box right on the Free Field: type a number, words, informal formula (`a + x times y`), or block! */
  openQuickBox(opts = {}) {
    this.closeMenu();
    this.closeQuickBox();
    if (this.view.suite) this.switchView(this.present.views.free ? "free" : this.present.home);
    const editOcc = opts.editOcc ?? null;
    const editPane = editOcc ? this.graph.panes[editOcc] : null;
    const editUnit = editPane ? this.unitOf(editOcc) : null;
    const editFx = editUnit ? extractFormulaSource(editUnit) : null;
    const at = opts.at ?? (editOcc && this.pv(editOcc) ? { x: this.pv(editOcc).x, y: this.pv(editOcc).y, zone: this.pv(editOcc).zone } : this.freeSpot(230, 120));
    const [sx0, sy0] = opts.screenAt ?? this.toScreen(at.zone, at.x, at.y);
    const el = document.createElement("div");
    el.id = "quickbox";
    const fromLabel = opts.insertWire
      ? `${this.nameOf(opts.insertWire.from[0])}.${opts.insertWire.from[1]} → ƒx → ${this.nameOf(opts.insertWire.to[0])}.${opts.insertWire.to[1]}`
      : opts.wireFrom ? `${this.nameOf(opts.wireFrom[0])}.${opts.wireFrom[1]} →` : "";
    const suggestedVar = opts.wireFrom ? this.nameOf(opts.wireFrom[0]).replace(/[^A-Za-z0-9_]/g, "") || "v" : opts.insertWire ? this.nameOf(opts.insertWire.from[0]).replace(/[^A-Za-z0-9_]/g, "") || "v" : "";
    const initText = opts.initialText ?? editFx ?? (opts.wireFrom || opts.insertWire ? `${suggestedVar} * 2` : "");
    let pinnedMode = opts.initialMode && opts.initialMode !== "auto" ? opts.initialMode : editFx !== null ? "formula" : null;
    let selectedVars = new Set(editUnit && editFx !== null ? inPorts(editUnit).map((p) => p.name) : []);
    let userToggledVars = editFx !== null;
    let wasHasOp = parseInformalFormula(initText).hasOp;
    el.innerHTML = `<div class="qbh"><span>${editOcc ? `✎ edit ${esc5(this.nameOf(editOcc))}` : "✦ quick box"}</span>${fromLabel ? `<span class="qb-wire">${esc5(fromLabel)}</span>` : ""}<button data-qb-x="1" title="Esc">✕</button></div>
      <input id="qb-in" type="text" autocomplete="off" spellcheck="false" value="${esc5(initText)}" placeholder="Type anything: a number (42), words (hello), or a formula (a + x times y)…"/>
      <div id="qb-vars" class="qb-vars" style="display:none"></div>
      <div id="qb-prev" class="qb-prev"></div>
      <div class="qb-modes">
        <button data-qmode="draft">✎ draft</button>
        <button data-qmode="number">◇ num</button>
        <button data-qmode="text">text</button>
        <button data-qmode="formula">ƒx formula</button>
        <button data-qformal="1" style="margin-left:auto">⌘ formal…</button>
      </div>
      <div class="qb-acts">
        <button id="qb-go" class="pri">create (Enter)</button>
        <button id="qb-mkvars" class="sec" style="display:none">✦ make variables</button>
        <label id="qb-spwrap" style="display:none"><input id="qb-spawn" type="checkbox"/>+ input boxes</label>
      </div>`;
    document.getElementById("app").appendChild(el);
    const bx = Math.max(10, Math.min(sx0, window.innerWidth - 344));
    const by = Math.max(46, Math.min(sy0, window.innerHeight - 300));
    el.style.left = `${bx}px`;
    el.style.top = `${by}px`;
    for (const ev of ["keydown", "keyup", "keypress", "paste", "mousedown"]) el.addEventListener(ev, (e) => e.stopPropagation());
    const inp = el.querySelector("#qb-in");
    const varsEl = el.querySelector("#qb-vars");
    const prevEl = el.querySelector("#qb-prev");
    const goBtn = el.querySelector("#qb-go");
    const mkBtn = el.querySelector("#qb-mkvars");
    const spWrap = el.querySelector("#qb-spwrap");
    const spChk = el.querySelector("#qb-spawn");
    const inferMode = (parsed) => {
      if (pinnedMode) return pinnedMode;
      if (!parsed.raw) return "draft";
      if (parsed.isNum) return "number";
      if (parsed.hasOp) return "formula";
      return "text";
    };
    const sync = () => {
      const parsed = parseInformalFormula(inp.value);
      if (!inp.value.trim() || (!wasHasOp && parsed.hasOp)) userToggledVars = false;
      wasHasOp = parsed.hasOp;
      if (!userToggledVars) selectedVars = new Set(parsed.hasOp ? parsed.vars : []);
      else {
        for (const v of [...selectedVars]) if (!parsed.vars.includes(v)) selectedVars.delete(v);
      }
      const mode = inferMode(parsed);
      for (const b of el.querySelectorAll("[data-qmode]")) b.classList.toggle("on", b.dataset.qmode === mode);
      if (parsed.vars.length > 0 && mode !== "number") {
        varsEl.style.display = "flex";
        const activeList = parsed.vars.filter((v) => selectedVars.has(v));
        varsEl.innerHTML = `<div class="ql">click variables to turn into live input ports (${activeList.length} selected):</div>` +
          parsed.vars.map((v) => `<button type="button" class="qb-chip${selectedVars.has(v) ? " on" : ""}" data-qvar="${esc5(v)}">${esc5(v)}${selectedVars.has(v) ? " ✓" : ""}</button>`).join("");
        mkBtn.style.display = "";
        mkBtn.textContent = `✦ make variables (${activeList.length} port${activeList.length === 1 ? "" : "s"})`;
        mkBtn.disabled = activeList.length === 0;
        spWrap.style.display = editOcc ? "none" : "inline-flex";
      } else {
        varsEl.style.display = "none";
        mkBtn.style.display = "none";
        spWrap.style.display = "none";
      }
      if (mode === "formula") {
        const activeList = parsed.vars.filter((v) => selectedVars.has(v));
        prevEl.innerHTML = parsed.err
          ? `<span class="err">✗ ${esc5(parsed.err)}</span>`
          : `ƒx <b>${esc5(parsed.hasOp ? parsed.jsExpr : activeList.length ? `template(${activeList.join(", ")})` : parsed.raw || "empty")}</b> · ports: ${esc5(activeList.join(", ") || "none")} → out`;
        goBtn.textContent = editOcc ? "update formula (Enter)" : `create formula (${activeList.length} port${activeList.length === 1 ? "" : "s"})`;
      } else if (mode === "number") {
        prevEl.innerHTML = `◇ live number source: <b>${esc5(parsed.isNum ? String(parsed.numVal) : "0")}</b>`;
        goBtn.textContent = "create number (Enter)";
      } else if (mode === "draft" || mode === "block") {
        prevEl.innerHTML = `✎ undeclared writable draft — write anything freely; declare when ready`;
        goBtn.textContent = "create draft (Enter)";
      } else {
        prevEl.innerHTML = `✎ text box — or click variable chips above &amp; press <b>make variables</b>`;
        goBtn.textContent = "create text (Enter)";
      }
    };
    const commit = (forceMode) => {
      const parsed = parseInformalFormula(inp.value);
      const mode = forceMode ?? inferMode(parsed);
      const activeVars = parsed.vars.filter((v) => selectedVars.has(v));
      if (mode === "formula") {
        if (!parsed.raw) return this.say("type a formula first, e.g. a + x times y", "no");
        try {
          const occ = this.makeFormulaPane(parsed.raw, activeVars, {
            at,
            size: opts.size,
            wireFrom: opts.wireFrom,
            insertWire: opts.insertWire,
            editOcc,
            spawnInputs: !!spChk.checked
          });
          if (occ) this.closeQuickBox();
        } catch (err) {
          prevEl.innerHTML = `<span class="err">✗ ${esc5(err?.message ?? String(err))}</span>`;
        }
        return;
      }
      this.closeQuickBox();
      if (mode === "number") {
        this.pendingSize = opts.size ?? { w: 164, h: 84 };
        const o = this.source("number", parsed.isNum ? parsed.numVal : 0, at);
        if (o) this.focus = o;
        return;
      }
      if (mode === "draft" || mode === "block") {
        this.pendingSize = opts.size ?? { w: 256, h: 156 };
        const o = this.empty(at, parsed.raw);
        if (o) {
          this.focus = o;
          this.render();
          setTimeout(() => document.querySelector(`[data-scratch="${o}"]`)?.focus(), 20);
        }
        return;
      }
      this.pendingSize = opts.size ?? { w: 220, h: 108 };
      const o = this.source("text", parsed.raw, at);
      if (o && opts.wireFrom) {
        this.say("text boxes are sources; use formula mode to pipe an input", "wait");
      }
    };
    inp.addEventListener("input", sync);
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        return this.closeQuickBox();
      }
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        commit();
      }
    });
    el.addEventListener("click", (e) => {
      const t = e.target;
      if (t.closest("[data-qb-x]")) return this.closeQuickBox();
      const chip = t.closest("[data-qvar]");
      if (chip) {
        userToggledVars = true;
        const v = chip.dataset.qvar;
        if (selectedVars.has(v)) selectedVars.delete(v);
        else selectedVars.add(v);
        sync();
        inp.focus();
        return;
      }
      const mb = t.closest("[data-qmode]");
      if (mb) {
        pinnedMode = mb.dataset.qmode;
        sync();
        inp.focus();
        return;
      }
      if (t.closest("[data-qformal]")) {
        this.closeQuickBox();
        const o = editOcc ?? this.empty(at);
        if (o) this.openAuthor(o);
        return;
      }
      if (t.id === "qb-mkvars") return commit("formula");
      if (t.id === "qb-go") return commit();
    });
    sync();
    inp.focus();
    if (!editOcc && initText) inp.select();
  }
  /** Click or right-click any wire on the Free Field: inspect live value, insert a formula box, or snip it. */
  openWireMenu(x, y, fromEp, toEp) {
    this.closeMenu();
    const [fOcc, fPort] = fromEp, [tOcc, tPort] = toEp;
    const liveV = this.outValue(fOcc, fPort);
    const el = document.createElement("div");
    el.className = "menu";
    el.innerHTML = `<div class="mh">wire · ${esc5(this.nameOf(fOcc))}.${esc5(fPort)} → ${esc5(this.nameOf(tOcc))}.${esc5(tPort)}</div>
      <div class="val-pill">live value: ${esc5(liveV === void 0 ? "—" : short(liveV, 2))}</div>
      <button class="pri" data-wa="insert"><span class="g">ƒx</span>insert formula on wire…</button>
      <button data-wa="src"><span class="g">◎</span>focus ${esc5(this.nameOf(fOcc))}</button>
      <button data-wa="dst"><span class="g">◎</span>focus ${esc5(this.nameOf(tOcc))}</button>
      <div class="sep"></div>
      <button class="bad" data-wa="snip"><span class="g">✂</span>disconnect wire</button>`;
    el.addEventListener("click", (ev) => {
      const b = ev.target.closest("button");
      if (!b) return;
      this.closeMenu();
      const a = b.dataset.wa;
      if (a === "snip") {
        this.edit((g) => graph(g.panes, g.wires.filter((w) => !(w.from[0] === fOcc && w.from[1] === fPort && w.to[0] === tOcc && w.to[1] === tPort))), `unwire ${this.nameOf(fOcc)} → ${this.nameOf(tOcc)}`);
        this.safeTick();
        this.render();
        this.touch();
        return;
      }
      if (a === "src" || a === "dst") {
        this.focus = a === "src" ? fOcc : tOcc;
        this.render();
        this.reveal();
        return;
      }
      if (a === "insert") {
        const fm = this.pv(fOcc), tm = this.pv(tOcc);
        const mid = { x: Math.round(((fm?.x ?? 100) + (tm?.x ?? 340)) / 2), y: Math.round(((fm?.y ?? 100) + (tm?.y ?? 100)) / 2), zone: "ground" };
        this.openQuickBox({ at: mid, insertWire: { from: fromEp, to: toEp }, screenAt: [x, y], initialMode: "formula" });
      }
    });
    this.placeMenu(el, x, y);
  }
  // ------------------------------------------------------------ menus
  closeMenu() {
    this.menuEl?.remove();
    this.menuEl = null;
  }
  placeMenu(el, x, y) {
    document.getElementById("app").appendChild(el);
    el.style.left = `${Math.max(8, Math.min(x, window.innerWidth - el.offsetWidth - 8))}px`;
    el.style.top = `${Math.max(40, Math.min(y, window.innerHeight - el.offsetHeight - 8))}px`;
    this.menuEl = el;
  }
  openAddMenu(x, y, z, size, wireFrom) {
    this.closeMenu();
    this.pendingSize = size ?? null;
    const el = document.createElement("div");
    el.className = "menu";
    el.innerHTML = `
    <div class="mh">${wireFrom ? `${esc5(this.nameOf(wireFrom[0]))}.${esc5(wireFrom[1])} \u2192 a new\u2026` : size ? `${size.w}\xD7${size.h}` : `free field (${z.zone} · inst ${this.curInst()})`}</div>
    <button class="pri" data-add="quick"><span class="g">✦</span>smart box (type anything)<span class="k">dbl-click</span></button>
    <button data-add="bgnote"><span class="g">✎</span>write directly on background<span class="k">Alt+dbl</span></button>
    <button data-add="draft"><span class="g">✎</span>undeclared scratch box<span class="k">freeform</span></button>
    <button data-add="formula"><span class="g">ƒx</span>formula box<span class="k">a + x times y</span></button>
    <button data-add="load-image"><span class="g">🖼</span>load image pane…</button>
    <button data-add="import-sheet"><span class="g">📊</span>import Excel .xlsx / CSV / JSON…</button>
    <button data-add="paste"><span class="g">⎘</span>paste from clipboard<span class="k">⌘V</span></button>
    <button data-add="author"><span class="g">\u2318</span>formal script / unit…</button>
    <div class="sep"></div>
    <div class="mh">quick inputs</div>
    <div class="grid">${[["number", "number"], ["slider", "slider"], ["text", "text"], ["toggle", "toggle"], ["button", "button"], ["clock", "clock"]].map(([id2, lbl]) => `<button data-add="${id2}">${lbl}</button>`).join("")}</div>
    <div class="mh">pipes, codec &amp; bag</div>
    <div class="grid">${["add", "sub", "mul", "div", "gt", "pick", "encode", "decode", "bagfind", "bagput", "show", "bar", "spark", "color", "jget"].map((o) => `<button data-op="${o}">${o}</button>`).join("")}</div>
    <div class="sep"></div>
    <div class="mh">suites &amp; visual labs</div>
    <button data-suite="explain"><span class="g">✦</span>Visual Concept Explainer (AI / Labs)</button>
    <button data-suite="bag"><span class="g">◈</span>Hermione · NTDB Bag &amp; Vault</button>
    <button data-suite="vibepress"><span class="g">⇪</span>Vibepress &amp; Universal Codec</button>
    <button data-suite="vibemath"><span class="g">∑</span>VibeMath (symbols &amp; piping)</button>
    <button data-suite="coremap"><span class="g">◈</span>Core &amp; Harness Explorer</button>
    <button data-demo="formula"><span class="g">★</span>Formula Playground (a + x × y)</button>
    <button data-demo="pricing"><span class="g">★</span>Pricing &amp; Margin Simulator</button>
    <div class="sep"></div>
    <div class="grid"><button data-act="press">⇪ press</button><button data-act="newinst">+ instance</button><button data-act="zoom">⊡ 1x</button></div>
    <div class="grid"><button data-act="run">${this.running ? "⏸ pause" : "▶ run"}</button><button data-add="library">▦ units</button><button data-act="options">⚙ opts</button></div>`;
    el.addEventListener("click", (ev) => {
      const b = ev.target.closest("button");
      if (!b) return;
      this.closeMenu();
      const at = { x: z.x, y: z.y, zone: z.zone };
      if (b.dataset.suite) return this.openSuite(b.dataset.suite);
      if (b.dataset.demo) return b.dataset.demo === "scene" ? this.spawnSceneDemo() : this.openVisualDemo(b.dataset.demo);
      if (b.dataset.act === "tidy") return this.tidyDag([]);
      if (b.dataset.act === "press") return this.pressFieldLayout();
      if (b.dataset.act === "newinst") return void this.newInstance();
      if (b.dataset.act === "grid") return this.grid([]);
      if (b.dataset.act === "zoom") return this.setZoom(1);
      if (b.dataset.act === "run") return this.toggleRun();
      if (b.dataset.act === "options") return this.toggleOptions(true);
      const add = b.dataset.add;
      if (add === "quick") return this.openQuickBox({ at, size, wireFrom, screenAt: [x, y] });
      if (add === "bgnote") return this.spawnInteractiveBgNote(at);
      if (add === "load-image") {
        this.lastPtr = at;
        return document.getElementById("eidola-img-picker")?.click();
      }
      if (add === "import-sheet") {
        this.lastPtr = at;
        return document.getElementById("eidola-sheet-picker")?.click();
      }
      if (add === "draft" || add === "block") {
        const o = this.empty(at);
        if (o) setTimeout(() => document.querySelector(`[data-scratch="${o}"]`)?.focus(), 20);
        return;
      }
      if (add === "paste") {
        if (navigator.clipboard?.readText) {
          navigator.clipboard.readText().then((t) => {
            if (t?.trim()) void this.pasteAnything({ text: t, at });
            else this.say("clipboard is empty — press Ctrl/Cmd+V anywhere on the field", "wait");
          }).catch(() => this.say("clipboard permission denied — press Ctrl/Cmd+V directly on the field", "wait"));
        } else this.say("press Ctrl/Cmd+V directly on the field to paste", "wait");
        return;
      }
      if (add === "formula") return this.openQuickBox({ at, size, wireFrom, screenAt: [x, y], initialMode: "formula" });
      const before = new Set(Object.keys(this.graph.panes));
      setTimeout(() => {
        if (!wireFrom) return;
        const nu = Object.keys(this.graph.panes).find((o) => !before.has(o));
        if (!nu) return;
        const free = this.freeIns(nu);
        if (free.length) this.connect(wireFrom, [nu, free[0].name]);
        else this.say(`${this.nameOf(nu)} takes no input`, "no");
      }, 0);
      if (add === "author") {
        const o = this.empty(at);
        if (o) this.openAuthor(o);
      } else if (add === "library") this.toggleLib(true);
      else if (add === "number") {
        const o = this.source("number", 0, at);
        if (o) this.startEdit(o);
      } else if (add === "text") {
        const o = this.source("text", "", at);
        if (o) this.startEdit(o);
      } else if (add === "clock") this.source("clock", 0, at);
      else if (add === "slider" || add === "toggle" || add === "button") {
        const a = STARTER.find((s) => s.id === add);
        if (a) this.fromLibrary(a, at, add === "toggle" ? false : add === "slider" ? 50 : void 0);
      } else if (b.dataset.op) {
        const opName = b.dataset.op;
        if (opName === "bar" || opName === "spark" || opName === "color") {
          const before2 = new Set(Object.keys(this.graph.panes));
          this.op("show", [], at);
          const nu = Object.keys(this.graph.panes).find((o) => !before2.has(o));
          if (nu) this.setLens(nu, opName);
        } else this.op(opName, [], at);
      }
    });
    this.placeMenu(el, x, y);
  }
  openPaneMenu(x, y, occ) {
    this.closeMenu();
    const u = this.unitOf(occ), m = this.pv(occ);
    const many = this.marked.size > 1;
    const isFx = extractFormulaSource(u) !== null;
    const hasOut = outPorts(u).length > 0;
    const freeInCount = this.freeIns(occ).length;
    const wireCount = this.graph.wires.filter((w) => w.from[0] === occ || w.to[0] === occ).length;
    const el = document.createElement("div");
    el.className = "menu";
    const b = (a, g, t, cls = "") => `<button class="${cls}" data-act="${a}"><span class="g">${g}</span>${t}</button>`;
    el.innerHTML = `
    <div class="mh">${many ? `${this.marked.size} marked` : esc5(this.nameOf(occ))}</div>
    ${!many && isFx ? b("editfx", "ƒx", "edit formula & variables…", "pri") : ""}
    ${!many && this.typedAs(occ) ? b("edit", "\u270E", "edit value", "pri") : ""}
    ${!many && freeInCount > 0 ? b("spawn", "＋", `spawn ${freeInCount} input box${freeInCount === 1 ? "" : "es"}`, "pri") : ""}
    ${!many ? b("savemylib", "★", "save to my library…", "pri") : ""}
    ${!many && hasOut ? b("pipefx", "→", "pipe into formula…") : ""}
    ${!many && hasOut ? b("pipebag", "◈", "pipe into Hermione Bag") : ""}
    ${!many && hasOut ? b("pipebar", "▬", "pipe into bar / gauge") : ""}
    ${!many && hasOut ? b("pipespark", "∿", "pipe into history sparkline") : ""}
    ${!many ? b("dup", "⧉", "duplicate box") : ""}
    ${!many ? b("moveinst", "↗", "move to another instance…") : ""}
    ${!many && wireCount > 0 ? b("unwire", "✂", `disconnect ${wireCount} wire${wireCount === 1 ? "" : "s"}`) : ""}
    <div class="sep"></div>
    ${!many ? b("author", "\u2318", "formal code & ports (author)…") : ""}
    ${!many ? b("focusmode", "\u2922", "focus mode — read / write large") : ""}
    ${!many ? b("inspect", "\u25EB", "inspect manifest & seam") : ""}
    ${!many && this.levels.length === 1 ? b("share", "\u2912", "share chip (.json, zero secrets)") : ""}
    ${!many ? b("route", "\u2192", "route wire to…") : ""}
    ${this.isDraftPane(occ) ? b("declare", "\u25C8", many ? "declare them" : "declare — seal into chip") : ""}
    ${!many && u.cls === "container" && (u.graph ? Object.keys(u.graph.panes).length : 0) ? b("look", "\u25F1", m.open ? "stop looking through" : "look through chip") : ""}
    ${!many && u.cls === "container" ? b("descend", "\u25A3", "go inside block") : ""}
    ${b("wrap", "\u25A3", many ? "wrap into chip" : "wrap into block")}
    ${many ? b("grid", "\u229E", "tidy into a grid") : ""}
    ${b("fold", "\u2013", m.folded ? "unfold" : "fold away")}
    ${b("pin", "\u25C8", this.graph.panes[occ].pinned ? "unpin" : "pin alive")}
    ${b(m.zone === "sky" ? "toground" : "tosky", "\u2195", m.zone === "sky" ? "send to ground" : "send to sky")}
    <div class="sep"></div><div class="mh">visual lens</div>
    <div class="grid">${["auto", "big", "num", "text", "bool", "bar", "spark", "color", "image", "scene", "json"].map((L2) => `<button data-lens="${L2}">${L2}</button>`).join("")}</div>
    <div class="sep"></div>${b("rename", "\u270E", "rename…")}${b("del", "\u232B", many ? "delete marked" : "delete", "bad")}`;
    el.addEventListener("click", (ev) => {
      const btn = ev.target.closest("button");
      if (!btn) return;
      this.closeMenu();
      const nm = this.nameOf(occ);
      if (btn.dataset.lens) return this.setLens(many ? "" : nm, btn.dataset.lens);
      switch (btn.dataset.act) {
        case "editfx":
          return this.openQuickBox({ editOcc: occ, screenAt: [x, y] });
        case "edit":
          return this.startEdit(occ);
        case "spawn":
          return this.spawnInputs(occ);
        case "savemylib":
          return this.openSaveToMyLibModal(occ);
        case "moveinst": {
          const map = this.instMap();
          const choices = Object.entries(map).map(([k, v2]) => `${k}:${v2}`).join(", ");
          const ans = prompt(`Move '${nm}' to Instance number (existing: ${choices}; or type a new number like ${Object.keys(map).length + 1}):`, String(Object.keys(map).length + 1));
          if (ans && Number(ans) >= 1) this.movePaneToInstance(occ, Number(ans));
          return;
        }
        case "pipebag": {
          const at = { x: (m?.x ?? 100) + (m?.w ?? 200) + 64, y: m?.y ?? 100, zone: m?.zone ?? "ground" };
          const bp = STARTER.find((s) => s.id === "bagput");
          this.batch(() => {
            const nu = this.fromLibrary(bp, at, void 0, `${nm}.txt`);
            if (nu) this.connect([occ, outPorts(u)[0].name], [nu, "data"]);
          });
          return;
        }
        case "pipefx": {
          const at = { x: (m?.x ?? 100) + (m?.w ?? 200) + 64, y: m?.y ?? 100, zone: m?.zone ?? "ground" };
          const [sx, sy] = this.toScreen(at.zone, at.x, at.y);
          return this.openQuickBox({ at, wireFrom: [occ, outPorts(u)[0].name], screenAt: [sx, sy], initialMode: "formula" });
        }
        case "pipebar": {
          const at = { x: (m?.x ?? 100) + (m?.w ?? 200) + 64, y: m?.y ?? 100, zone: m?.zone ?? "ground" };
          const sh = STARTER.find((s) => s.id === "show");
          this.batch(() => {
            const nu = this.fromLibrary(sh, at);
            if (nu) {
              this.connect([occ, outPorts(u)[0].name], [nu, "x"]);
              this.setLens(nu, "bar");
            }
          });
          return;
        }
        case "pipespark": {
          const at = { x: (m?.x ?? 100) + (m?.w ?? 200) + 64, y: m?.y ?? 100, zone: m?.zone ?? "ground" };
          const hi = STARTER.find((s) => s.id === "history");
          this.batch(() => {
            const nu = this.fromLibrary(hi, at);
            if (nu) {
              this.connect([occ, outPorts(u)[0].name], [nu, "x"]);
              this.setLens(nu, "spark");
              this.present.label[this.pathOf(nu)] = `${nm} trend`;
            }
          });
          return;
        }
        case "dup":
          return this.duplicatePane(occ);
        case "unwire":
          return this.disconnectAll(occ);
        case "inspect":
          return this.toggleInsp(true);
        case "share":
          return this.shareChip(occ);
        case "focusmode":
          return this.openFocusMode(occ);
        case "author":
          return this.openAuthor(occ);
        case "declare":
          return this.declareChip([]);
        case "look":
          return this.look([occ]);
        case "route":
          this.routeFrom = occ;
          this.render();
          return this.echo(`click a target for ${nm}`);
        case "descend":
          return this.descend(nm);
        case "wrap":
          return this.wrap([]);
        case "grid":
          return this.grid([]);
        case "fold":
          return this.fold([]);
        case "pin":
          return this.pin([]);
        case "tosky":
          return this.toZone([], "sky");
        case "toground":
          return this.toZone([], "ground");
        case "rename":
          this.el.omni.focus();
          this.el.omni.value = `name ${occ} `;
          this.suggest();
          return;
        case "del":
          return this.del([]);
      }
    });
    this.placeMenu(el, x, y);
  }
  // ------------------------------------------------------------ _ag: single-chip Merkle export & import
  /** Export a single pane/chip as a self-contained, content-addressed eidola-chip/1 bundle (zero secrets). */
  exportChip(occ) {
    if (this.levels.length !== 1) {
      this.say("return to the root room first to share a chip", "no");
      return null;
    }
    const root = this.rootGraph();
    const p = root.panes[occ];
    if (!p) {
      this.say(`no pane \u201C${occ}\u201D to share`, "no");
      return null;
    }
    try {
      const uid = this.store.resolve(p.unit);
      const seam = derivedSeam(this.store, uid);
      const badge = seamBadge(this.store, uid);
      const workspace = dumpWorkspace(this.store, graph({ chip: p }, []));
      return {
        "@": "eidola-chip/1",
        label: this.nameOf(occ),
        kind: this.kindOf(occ),
        unitId: uid,
        seam,
        badge,
        workspace
      };
    } catch (e) {
      this.say(`cannot share \u201C${this.nameOf(occ)}\u201D: ${e?.message ?? e}`, "no");
      return null;
    }
  }
  exportBazaarHtml(occ) {
    const pkg = this.exportChip(occ);
    if (!pkg) return null;
    const presetValues = {};
    const u = this.unitOf(occ);
    for (const p of inPorts(u)) {
      const lit = this.literalOf(occ, p.name);
      if (lit && lit.value !== void 0) {
        presetValues[p.name] = lit.value;
        continue;
      }
      const w = this.wireInto(occ, p.name);
      if (w) {
        const v = this.outValue(w.from[0], w.from[1]);
        if (v !== void 0) presetValues[p.name] = v;
      }
    }
    const html = buildBazaarRecipeHtml({ ...pkg, presetValues });
    const slug = (pkg.label || "chip").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "chip";
    return { html, filename: `${slug}.eidola-recipe.html`, pkg };
  }
  /** Open the single-chip Share dialog with live hash/seam summary, clipboard copy, .json & Bazaar .html download. */
  shareChip(occ) {
    const pkg = this.exportChip(occ);
    if (!pkg) return null;
    const txt = JSON.stringify(pkg, null, 2);
    const slug = (pkg.label || "chip").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "chip";
    const shortId = pkg.unitId.startsWith("sha256:") ? pkg.unitId.slice(7, 19) : pkg.unitId.slice(0, 12);
    try {
      void navigator.clipboard?.writeText(txt);
    } catch {
    }
    document.getElementById("keyspanel")?.remove();
    const el = document.createElement("div");
    el.id = "keyspanel";
    el.className = "kp-bg";
    el.innerHTML = `<div class="kp"><div class="kp-h"><b>\u2912 share chip \xB7 ${esc5(pkg.label)}</b><span class="kp-sp"></span><button data-bazaar="1" class="kp-pri" title="Export a self-booting offline HTML recipe widget that runs in any browser AND drags back into Eidola">⬡ export Bazaar .html</button><button data-cp="1">copy JSON</button><button data-dl="1">download .json</button><button data-close="1">close</button></div>
      <p class="kp-p">Content-addressed single-chip bundle (<code>eidola-chip/1</code> \xB7 unit <code>${esc5(shortId)}</code> \xB7 seam: <b>${esc5(pkg.badge.label)}</b>). Contains only this chip's Merkle closure \u2014 zero API keys, bridge tokens, or other room data. Export as a <b>Bazaar <code>.html</code> recipe</b> so anyone can run it live offline or drag it onto Eidola Base / Home!</p>
      <div class="kp-row" style="margin-bottom:8px"><b>seam</b><span>${esc5(pkg.badge.detail)}</span></div>
      <textarea readonly class="kp-guide">${esc5(txt)}</textarea></div>`;
    document.body.appendChild(el);
    for (const ev of ["keydown", "keyup", "keypress", "paste"]) el.addEventListener(ev, (e) => e.stopPropagation());
    el.addEventListener("click", (e) => {
      const t = e.target;
      if (t === el || t.closest("[data-close]")) return el.remove();
      if (t.closest("[data-bazaar]")) {
        const out = this.exportBazaarHtml(occ);
        if (out) {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(new Blob([out.html], { type: "text/html;charset=utf-8" }));
          a.download = out.filename;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 2e3);
          this.say(`exported Bazaar recipe ${out.filename} — runs offline & drags back into Eidola`, "ok");
        }
        return;
      }
      if (t.closest("[data-cp]")) {
        try {
          void navigator.clipboard.writeText(txt);
          t.textContent = "copied!";
        } catch {
          t.textContent = "select & copy";
        }
      }
      if (t.closest("[data-dl]")) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([txt], { type: "application/json" }));
        a.download = `${slug}.eidola-chip.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2e3);
      }
    });
    this.echo(`shared chip \u201C${pkg.label}\u201D (${shortId}) \u2014 zero secrets`);
    return pkg;
  }
  /** Validate and install an eidola-chip/1 package as one undoable step. */
  importChipSpec(pkg) {
    if (this.levels.length !== 1) {
      this.say("return to the root room first to import a chip", "no");
      return null;
    }
    if (!pkg || typeof pkg !== "object" || pkg["@"] !== "eidola-chip/1" || !pkg.workspace || pkg.workspace["@"] !== "workspace/1") {
      this.say("not a valid eidola-chip/1 bundle", "no");
      return null;
    }
    // Verify in an isolated scratch store first before touching the live store
    const scratch = new Store(new MemoryPersistence());
    const check = loadWorkspace(pkg.workspace, scratch);
    const firstKey = check.root.panes.chip ? "chip" : Object.keys(check.root.panes)[0];
    if (!firstKey) {
      this.say("chip bundle contains no pane", "no");
      return null;
    }
    const loaded = loadWorkspace(pkg.workspace, this.store);
    const chipPane = loaded.root.panes[firstKey];
    const baseSlug = String(pkg.label || "chip").toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 14) || "chip";
    const label = String(pkg.label || "imported chip");
    const names = this.installAssembly({
      panes: { [baseSlug]: { pane: chipPane, kind: pkg.kind || "chip", label, w: 280, h: 180 } },
      wires: []
    }, `import chip: ${label}`);
    if (!names) return null;
    this.safeTick();
    this.doors.refreshNow();
    this.render();
    this.touch();
    const occ = names[baseSlug];
    this.say(`imported \u201C${label}\u201D as ${occ} \u2014 one undoable step`, "ok");
    return occ;
  }
  /** Open the Import Chip modal with live host-computed cryptographic seam inspection. */
  openImportChip(prefill) {
    document.getElementById("keyspanel")?.remove();
    const el = document.createElement("div");
    el.id = "keyspanel";
    el.className = "kp-bg";
    el.innerHTML = `<div class="kp"><div class="kp-h"><b>\u2913 import chip / Bazaar recipe</b><span class="kp-sp"></span><label style="border:1px solid var(--edge);border-radius:6px;padding:4px 10px;font-size:11.5px;color:var(--ink2);cursor:pointer">load .json / .html file<input id="ic-file" type="file" accept=".json,.html,.htm,application/json,text/html" style="display:none"/></label><button data-close="1">close</button></div>
      <p class="kp-p">Paste a shared <code>eidola-chip/1</code> bundle or load a <code>.eidola-recipe.html</code> Bazaar recipe or <code>.eidola-chip.json</code> file. Eidola inspects the actual Merkle closure in an isolated store to compute its true seam (powers, doors, runtimes) before anything enters your room.</p>
      <textarea id="ic-txt" style="width:100%;min-height:150px;background:var(--bg0);border:1px solid var(--edge);border-radius:7px;padding:8px 10px;color:var(--ink);font:11.5px/1.45 var(--mono)" placeholder='Paste eidola-chip/1 JSON or Bazaar .html here\u2026' spellcheck="false">${esc5(prefill ?? "")}</textarea>
      <div id="ic-prev" style="margin-top:10px"></div>
      <div class="kp-acts"><button id="ic-go" class="kp-pri" disabled>install chip (1 undo step)</button><span class="kp-sp"></span><span class="kp-msg" id="ic-msg"></span></div></div>`;
    document.body.appendChild(el);
    for (const ev of ["keydown", "keyup", "keypress", "paste"]) el.addEventListener(ev, (e) => e.stopPropagation());
    const $ = (s) => el.querySelector(s);
    let validPkg = null;
    const inspect = () => {
      validPkg = null;
      const raw = $("#ic-txt").value.trim();
      const prev = $("#ic-prev");
      const go = $("#ic-go");
      const msg = $("#ic-msg");
      if (!raw) {
        prev.innerHTML = `<div class="kp-p" style="margin:0">Waiting for chip JSON or Bazaar .html\u2026</div>`;
        go.disabled = true;
        msg.textContent = "";
        return;
      }
      try {
        const pkg = raw.startsWith("<") || raw.includes("eidola-chip-payload") ? extractBazaarChipFromHtml(raw) : JSON.parse(raw);
        if (!pkg || pkg["@"] !== "eidola-chip/1" || !pkg.workspace || pkg.workspace["@"] !== "workspace/1") {
          throw new Error('Expected JSON with "@": "eidola-chip/1" and a workspace/1 closure (or a Bazaar .html recipe)');
        }
        const scratch = new Store(new MemoryPersistence());
        const { root } = loadWorkspace(pkg.workspace, scratch);
        const p = root.panes.chip ?? Object.values(root.panes)[0];
        if (!p) throw new Error("Workspace closure contains no root pane");
        const uid = scratch.resolve(p.unit);
        const seam = derivedSeam(scratch, uid);
        const badge = seamBadge(scratch, uid);
        const shortId = uid.startsWith("sha256:") ? uid.slice(7, 19) : uid.slice(0, 12);
        validPkg = pkg;
        go.disabled = false;
        msg.textContent = "verified in isolated store";
        prev.innerHTML = `<div class="kp-row" style="flex-wrap:wrap;gap:6px 12px">
          <b>${esc5(pkg.label || "chip")}</b>
          <code>${esc5(shortId)}</code>
          <span style="padding:1px 8px;border-radius:999px;border:1px solid rgba(251,191,36,.45);color:var(--amber);font:11px var(--mono)">${esc5(badge.label)}</span>
          <span style="color:var(--ink3);font-size:11.5px">${seam.leaves} leaf${seam.leaves === 1 ? "" : "s"} \xB7 powers: ${esc5(seam.powers.length ? seam.powers.join(", ") : "none")} \xB7 doors: ${esc5(seam.doors.length ? seam.doors.join(", ") : "none")} \xB7 runtimes: ${esc5(seam.runtimes.length ? seam.runtimes.join(", ") : "core")}</span>
        </div><p class="kp-p" style="margin:6px 0 0">${esc5(badge.detail)}</p>`;
      } catch (e) {
        go.disabled = true;
        msg.textContent = "";
        prev.innerHTML = `<div class="kp-row" style="border-color:rgba(251,113,133,.5);color:var(--no)">${esc5(e?.message ?? String(e))}</div>`;
      }
    };
    $("#ic-txt").addEventListener("input", inspect);
    $("#ic-file").addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      $("#ic-txt").value = await f.text();
      inspect();
    });
    el.addEventListener("click", (e) => {
      const t = e.target;
      if (t === el || t.closest("[data-close]")) return el.remove();
      if (t.id === "ic-go" && validPkg) {
        const occ = this.importChipSpec(validPkg);
        if (occ) el.remove();
      }
    });
    inspect();
  }
  // ------------------------------------------------------------ v4: the omnibar
  // One line, three readers: (1) the room's own commands, exactly as before; (2) plain words,
  // read OFFLINE by a small rule set into the same acts (go, make, add, press, rename, remove,
  // focus, explain); (3) only if you ask, a model, whose reply is omnibar lines, vetted sandboxed
  // units, chips, or wires you approve. Every act is an ordinary edit, door event or presentation change.
  palette = false;
  holdT = 0;
  holdKey = null;
  holdFired = false;
  recording = null;
  omniPlaces() {
    const P = [
      ["home", "⌂", "Home", "your cards (unified Home + Board)", () => this.openSuite("home")],
      ["field", "◇", "the field", "every box, wired", () => this.switchView(this.present.views[this.present.home] && !this.present.views[this.present.home].suite ? this.present.home : "free")],
      ["workbench", "≣", "the workbench", "ids, ports, memory, the tape", () => { this.ensureBench(); this.switchView("systems"); }],
      ["bridge", "⚡", "Bridge & MCP", "connect local runtimes, MCP servers & authenticated APIs", () => this.openSuite("bridge")],
      ["council", "◍", "Council", "three agents on a shared log", () => this.openSuite("council")],
      ["feed", "☰", "Feed", "your sources, filters and ranking", () => this.openSuite("feed")],
      ["board", "▦", "Board", "classic chip board", () => this.openSuite("board")],
      ["make", "✎", "Make", "ask an author for a sandboxed unit or chip", () => this.openSuite("make")],
      ["import", "⤓", "Import chip", "paste or load an eidola-chip/1 bundle with seam preview", () => this.openImportChip()],
      ["library", "▦", "the library", "every unit, and the guide", () => this.toggleLib(true)],
      ["keys", "⌨", "keys & macros", "your shortcuts, hold-keys and macros", () => this.openKeys()],
      ["models", "✦", "model settings", "connect models & per-agent slots (omnibar, make, council)", () => this.openModelSettings()],
      ["ai file", "✦", "the AI guide", "what a model must know to build & drive this room (v2)", () => this.openAiGuide()],
      ["options", "⚙", "options", "settings", () => this.toggleOptions()],
      ["chrome", "◧", "Chrome extension builder", "files, manifest, check, export", () => this.openCreator("chrome")],
      ["help", "?", "help", "everything", () => this.el.help.classList.add("on")]
    ];
    return P.map(([id2, g, name, d, act]) => ({ id: id2, g, name, d, act }));
  }
  omniWords = { "free": "field", "room": "field", "bench": "workbench", "systems": "workbench", "settings": "options", "shortcuts": "keys", "macros": "keys", "bindings": "keys", "lib": "library", "units": "library", "builder": "chrome", "extension": "chrome", "model": "models", "ai": "models", "ai guide": "ai file", "for ai": "ai file", "agents": "council", "mcp": "bridge", "connect": "bridge", "api": "bridge", "runtime": "bridge", "external": "bridge", "import chip": "import" };
  /** how well does `q` name `s`? 0 = not at all */
  fuzzy(q, s) {
    q = q.toLowerCase().trim();
    s = String(s).toLowerCase();
    if (!q) return 0;
    if (s === q) return 100;
    if (s.startsWith(q)) return 85;
    if (s.split(/[\s·._-]+/).some((w) => w.startsWith(q))) return 72;
    if (s.includes(q)) return 60;
    const qa = q.split(/\s+/).filter(Boolean);
    if (qa.length > 1 && qa.every((w) => s.includes(w))) return 55;
    let i = 0;
    for (const c of s) if (c === q[i]) i++;
    return i === q.length && q.length >= 3 ? 30 : 0;
  }
  /** the room's cards, with their controls (read off Home's own finder when it is attached) */
  omniCards() {
    if (this.levels.length !== 1) return Object.keys(this.graph.panes).map((occ) => ({ occ, name: this.nameOf(occ), ctl: [], kind: "box" }));
    this.syncSuites();
    const hs = this.suites.get("home");
    const seen = new Set(), out = [];
    if (hs) for (const c of hs.cards()) {
      seen.add(c.occ);
      out.push({ occ: c.occ, name: hs.cardName(c.occ), ctl: c.ctl, kind: c.kind, suite: c.suite });
    }
    for (const occ of Object.keys(this.graph.panes)) if (!seen.has(occ)) out.push({ occ, name: this.nameOf(occ), ctl: [], kind: "box" });
    return out;
  }
  bestCard(q, need) {
    let best = null, bs = 0;
    for (const c of this.omniCards()) {
      if (need && !c.ctl.some((x) => x.door === need)) continue;
      const s = Math.max(this.fuzzy(q, c.name), this.fuzzy(q, c.occ));
      if (s > bs) {
        bs = s;
        best = c;
      }
    }
    return bs >= 55 ? { c: best, s: bs } : null;
  }
  bestPlace(q) {
    const t = this.omniWords[q.toLowerCase().trim()] ?? q;
    let best = null, bs = 0;
    for (const p of this.omniPlaces()) {
      const s = Math.max(this.fuzzy(t, p.id), this.fuzzy(t, p.name));
      if (s > bs) {
        bs = s;
        best = p;
      }
    }
    return bs >= 72 ? { p: best, s: bs } : null;
  }
  /** a card's door: fire an event into its own source (press, send) — Law 5 history, not an edit */
  omniFire(c, door, v) {
    const x = c.ctl.find((k) => k.door === door);
    if (!x) return this.say(`${c.name} has no ${door === "press" ? "button" : "entry"}`, "no");
    this.fireAt(`${this.pathOf(c.occ)}/${x.inner}`, v);
    if (!this.running) this.safeTick();
    this.render();
    this.say(door === "press" ? `+1 ${c.name}` : `added ${JSON.stringify(v)} to ${c.name}`, "ok");
  }
  omniOpenCard(c, depth = 1) {
    if (c.kind === "box") {
      this.switchView(this.present.views.free ? "free" : this.present.home);
      this.focus = c.occ;
      this.marked.clear();
      this.render();
      this.reveal();
      return;
    }
    this.openSuite("home");
    const hs = this.suites.get("home");
    hs?.reopen(c.occ);
    if (hs) hs.depth = depth;
    this.render();
  }
  isCommandLine(line) {
    const [h] = line.trim().split(/\s+/), cmd = (h ?? "").toLowerCase();
    if (!cmd) return false;
    if (/^(\S+)\s*(->|>|→)\s*(\S+)$/.test(line.trim())) return true;
    if (OMNI_CMDS.has(cmd) || ALIAS[cmd] || STARTER.some((a) => a.id === cmd)) return true;
    return false;
  }
  /** read one line into ranked things to do. Offline, deterministic, explainable. */
  omniItems(raw) {
    const line = raw.trim(), t = line.toLowerCase(), items = [];
    const add = (score, g, k, d, act, extra = {}) => items.push({ score, g, k, d, act, ...extra });
    if (!line) {
      for (const r of this.omniRecent().slice(0, 5)) add(50, "↺", r, "again", () => this.exec(r), { fill: r });
      for (const p of this.omniPlaces().slice(0, 8)) add(40, p.g, `go ${p.id}`, p.d, p.act);
      return items;
    }
    if (line.startsWith(":")) {
      if (line === ":palette") add(100, "⌘", "palette", "everything you can do", () => this.openPalette());
      if (line === ":keys") add(100, "⌨", "keys & macros", "", () => this.openKeys());
      return items;
    }
    const cmd = t.split(/\s+/)[0], rest = line.slice(cmd.length).trim();
    // (1) the room's own command, exactly as typed
    if (this.isCommandLine(line)) {
      const argCmd = ["go", "focus", "name", "rename", "del", "rm", "delete", "fm", "focusmode", "zen", "expand", "open"].includes(cmd);
      const ok = !argCmd || !rest || this.resolve(rest.split(/\s+/)[0]) || cmd === "open" && /\./.test(rest);
      const v = VERBS.find(([x]) => x === cmd);
      add(ok ? 90 : 45, "›", line, v ? v[1] : "a command", () => this.run(line), { cmd: true });
    }
    // (2) plain words
    let m;
    const card = (q, need) => this.bestCard(q, need);
    if (m = t.match(/^(?:go(?: to)?|open|show(?: me)?|switch(?: to)?|view|take me to|back to|visit)\s+(?:the\s+|my\s+)?(.+)$/)) {
      const pl = this.bestPlace(m[1]), cd = card(m[1]);
      if (pl) add(pl.s === 100 ? 94 : 70 + pl.s / 10, pl.p.g, `go to ${pl.p.name}`, pl.p.d, pl.p.act);
      if (cd) add(66 + cd.s / 10, "⌂", `open ${cd.c.name}`, cd.c.kind === "box" ? "focus it on the field" : "in Home, in plain words", () => this.omniOpenCard(cd.c));
    } else {
      const pl = this.bestPlace(t);
      if (pl && pl.s >= 85) add(pl.s === 100 || this.omniWords[t] ? 96 : 78 + pl.s / 10, pl.p.g, `go to ${pl.p.name}`, pl.p.d, pl.p.act);
    }
    if (/^(undo|oops|take (that|it) back|undo that)$/.test(t)) add(95, "↶", "undo", "take back the last change", () => this.undo());
    if (/^(redo|put (that|it) back|redo that)$/.test(t)) add(95, "↷", "redo", "put it back", () => this.redo());
    if (m = line.match(/^(?:rename|call|name)\s+(.+?)\s+(?:to|as|→)\s+(.+)$/i)) {
      const cd = card(m[1]);
      const nn = m[2].trim();
      if (cd) add(92, "✎", `rename ${cd.c.name} → ${nn}`, "a label only; undo takes it back", () => this.rename(cd.c.occ, nn));
    }
    if (m = t.match(/^(?:delete|remove|drop|get rid of|trash)\s+(?:the\s+|my\s+)?(.+)$/)) {
      const cd = card(m[1]);
      if (cd) add(88, "✕", `remove ${cd.c.name}`, "one step; undo brings it back", () => this.del([cd.c.occ]));
    }
    if (m = line.match(/^(?:add|log|record|put|enter|send|write)\s+(.+?)\s+(?:to|in|into|on|onto)\s+(?:the\s+|my\s+)?(.+)$/i)) {
      const cd = card(m[2], "send");
      if (cd) {
        const n = Number(m[1].replace(/[a-z]+$/i, "").trim());
        const v = cd.c.ctl.some((x) => x.door === "send") && Number.isFinite(n) && /^[\d.\s]+[a-z]*$/i.test(m[1]) ? String(n) : m[1];
        add(93, "＋", `add ${v} to ${cd.c.name}`, "through its own entry door", () => this.omniFire(cd.c, "send", v));
      }
    }
    if (m = t.match(/^([\d.]+)\s*([a-z]+)?\s+(?:to|on|for|in)\s+(?:the\s+|my\s+)?(.+)$/)) {
      const cd = card(m[3], "send");
      const val = m[1];
      if (cd) add(91, "＋", `add ${val} to ${cd.c.name}`, "through its own entry door", () => this.omniFire(cd.c, "send", val));
    }
    if (m = t.match(/^(?:press|tap|click|bump|increment|\+1|\+\+|one more|another|count)\s+(?:the\s+|a\s+|my\s+)?(.+)$/)) {
      const cd = card(m[1], "press");
      if (cd) add(92, "＋", `+1 ${cd.c.name}`, "press its button", () => this.omniFire(cd.c, "press", 1));
    }
    if (m = t.match(/^(?:focus(?: on)?|zoom (?:in )?(?:on|into)|zen|fm|edit)\s+(?:the\s+|my\s+)?(.+)$/)) {
      const cd = card(m[1]);
      if (cd) add(89, "⤢", `focus mode: ${cd.c.name}`, "one box, full screen", () => this.openFocusMode(cd.c.occ));
    }
    if (m = t.match(/^(?:what(?:'s| is)|explain|how does|how do(?:es)?|describe|inspect|look at|open up)\s+(?:the\s+|my\s+)?(.+?)(?:\s+work)?\??$/)) {
      const cd = card(m[1]);
      if (cd) add(87, "①", `explain ${cd.c.name}`, "what it is, in plain words, then its parts", () => this.omniOpenCard(cd.c, 1));
    }
    if (/^(record( a)? macro|start recording)$/.test(t)) add(96, "●", "record a macro", "every line you run until you say stop", () => this.recordMacro(true));
    if (/^(stop( recording)?|end macro|stop macro)$/.test(t) && this.recording) add(97, "■", "stop recording", `${this.recording.length} lines so far`, () => this.recordMacro(false));
    // a card named on its own: offer what it can do
    if (!items.some((x) => x.score >= 85)) {
      const cd = card(t);
      if (cd) {
        const c = cd.c, sc = 60 + cd.s / 5;
        add(sc, "⌂", `open ${c.name}`, c.kind === "box" ? "focus it on the field" : "in Home: what it is, its parts", () => this.omniOpenCard(c));
        if (c.ctl.some((x) => x.door === "press")) add(sc - 1, "＋", `+1 ${c.name}`, "press its button", () => this.omniFire(c, "press", 1));
        if (c.ctl.some((x) => x.door === "send")) add(sc - 2, "＋", `add … to ${c.name}`, "type a value after “add”", null, { fill: `add  to ${c.name}`, caret: 4 });
        add(sc - 3, "⤢", `focus mode: ${c.name}`, "one box, full screen", () => this.openFocusMode(c.occ));
      }
    }
    // (2b) make something: Home's own offline matcher
    try {
      const r = matchIntent(line.replace(/^(?:make|create|new|build|i want|give me|start)\s+(?:me\s+)?/i, ""));
      if (r.best && !items.some((x) => x.score >= 90)) {
        const p = r.best, lead = /^(make|create|new|build|i want|give me|start|track|count|a |an |my |remember|note|log|show|keep)/i.test(line);
        const st = p.status === "offline" ? "works offline" : p.status === "network" ? "needs the network" : "opens its own view";
        add(lead ? 84 : 52, templateById(p.template).glyph, `make ${p.title}`, `${templateById(p.template).name.toLowerCase()} · ${st} · one undoable step`, () => this.omniMake(line));
      }
    } catch {
    }
    // user shortcuts and macros by name
    for (const b of this.keyBindings()) if (b.name && this.fuzzy(t, b.name) >= 72) add(80, "⌨", b.name, `macro: ${b.run.split(/\s*;\s*|\n/).length} line(s)`, () => this.exec(b.run));
    // recent lines
    for (const r of this.omniRecent()) if (r.toLowerCase() !== t && this.fuzzy(t, r) >= 60) add(35, "↺", r, "again", () => this.exec(r), { fill: r });
    // (1b) verb completion while typing the first word
    if (!/\s/.test(line)) for (const [v, d] of VERBS) if (v.startsWith(cmd) && v !== cmd) add(v.length - cmd.length <= 3 ? 48 : 40, "›", v, d, null, { fill: v + " " });
    // (3) the model (or vetted offline author fallback), when you ask
    if (line.split(/\s+/).length >= 2 || /^ask\b|\?$/.test(t)) {
      const live = this.settings.describeFor("omnibar");
      const qText = line.replace(/^ask\s+|^\?\s*/i, "");
      const explicit = /^ask\b|^\?/.test(t);
      add(
        explicit ? 99 : 10,
        "✦",
        live.mode === "live" ? `ask ${live.label}: “${qText}”` : `ask AI (offline author / connect model): “${qText}”`,
        live.mode === "live" ? "proposes commands, vetted sandboxed units, chips & wires — you approve" : "tries the vetted offline author, or opens Model Settings to connect a live model",
        () => this.aiAsk(qText),
        { auto: explicit }
      );
    }
    items.sort((a, b) => b.score - a.score);
    const seen = new Set();
    return items.filter((x) => !seen.has(x.k) && seen.add(x.k)).slice(0, 9);
  }
  omniMake(line) {
    this.openSuite("home");
    const hs = this.suites.get("home");
    if (!hs || !hs.sh) return this.say("Home is not ready", "no");
    const q = line.replace(/^(?:make|create|new|build|i want|give me|start)\s+(?:me\s+)?/i, "");
    hs.$("#q").value = q;
    hs.propose(q);
    hs.make();
  }
  /** run a line the way Enter would: the best offline reading, else the room's own command */
  exec(text) {
    const lines = String(text).split(/\s*;\s*|\n/).map((x) => x.trim()).filter(Boolean);
    for (const l of lines) {
      if (l.startsWith(":")) {
        const it = this.omniItems(l)[0];
        it?.act?.();
        continue;
      }
      const top = this.omniItems(l)[0];
      if (top && top.act && top.auto !== false && top.score >= 60) top.act();
      else this.run(l);
    }
  }
  omniDo(v, it) {
    const line = v.trim();
    if (!line && !it) return;
    if (line) this.omniRemember(line);
    if (this.recording && line && !/^(stop|end macro|stop macro|stop recording)$/i.test(line)) this.recording.push(line);
    if (it && it.act) return it.act();
    this.exec(line);
  }
  omniStore(k, v) {
    try {
      if (v === void 0) return JSON.parse(localStorage.getItem(k) ?? "null");
      localStorage.setItem(k, JSON.stringify(v));
    } catch {
      this._mem ??= {};
      if (v === void 0) return this._mem[k] ?? null;
      this._mem[k] = v;
    }
  }
  omniRecent() {
    return this.omniStore("eidola.omni.recent") ?? [];
  }
  omniRemember(line) {
    const r = this.omniRecent().filter((x) => x !== line);
    r.unshift(line);
    this.omniStore("eidola.omni.recent", r.slice(0, 30));
  }
  openPalette() {
    this.palette = true;
    this.el.omni.focus();
    this.suggest();
  }
  suggest() {
    if (!this.present.opts.suggest) return this.hideSugg();
    const raw = this.el.omni.value;
    if (!raw.trim() && !this.palette) return this.hideSugg();
    const items = this.omniItems(raw);
    if (!items.length) return this.hideSugg();
    this.suggItems = items;
    this.suggIdx = Math.min(this.suggIdx, items.length - 1);
    this.el.sugg.innerHTML = items.map((x, i) => `<div class="sg${i === this.suggIdx ? " sel" : ""}" data-i="${i}"><span class="g">${esc5(x.g)}</span><span class="k">${esc5(x.k)}</span><span class="d">${esc5(x.d ?? "")}</span></div>`).join("") + `<div class="sgfoot"><kbd>↵</kbd> do it · <kbd>Tab</kbd> fill in · <kbd>↑↓</kbd> choose · <kbd>Esc</kbd> clear · <kbd>Ctrl K</kbd> everything · <kbd>ask …</kbd> a model${this.recording ? ` · <b style="color:var(--no)">● recording ${this.recording.length}</b>` : ""}</div>`;
    this.el.sugg.classList.add("on");
  }
  partialPick() {
    return null;
  }
  paintSugg() {
    Array.from(this.el.sugg.querySelectorAll(".sg")).forEach((c, i) => c.classList.toggle("sel", i === this.suggIdx));
    this.el.sugg.querySelector(".sg.sel")?.scrollIntoView({ block: "nearest" });
  }
  applySugg(it) {
    if (!it) return;
    const fill = it.fill ?? it.k;
    this.el.omni.value = fill;
    this.el.omni.focus();
    if (it.caret !== void 0) this.el.omni.setSelectionRange(it.caret, it.caret);
    this.suggIdx = 0;
    this.suggest();
  }
  hideSugg() {
    this.el.sugg.classList.remove("on");
    this.suggItems = [];
    this.suggIdx = 0;
    this.palette = false;
  }
  // ------------------------------------------------------------ v4: keys, hold-keys and macros
  keyDefaults() {
    return [
      { id: "k1", key: "k", mods: "ctrl", mode: "tap", run: ":palette", name: "palette" },
      { id: "k2", key: "f", mods: "", mode: "hold", run: "fm", name: "focus mode on the focused box" },
      { id: "k3", key: "h", mods: "", mode: "hold", run: "go home", name: "Home" },
      { id: "k4", key: "w", mods: "", mode: "hold", run: "go workbench", name: "the workbench" },
      { id: "k5", key: "u", mods: "alt", mode: "tap", run: "undo", name: "undo" },
      { id: "k6", key: "/", mods: "ctrl", mode: "tap", run: ":keys", name: "keys & macros" }
    ];
  }
  keyBindings() {
    return this.omniStore("eidola.keys.v1") ?? this.keyDefaults();
  }
  saveBindings(b) {
    this.omniStore("eidola.keys.v1", b);
  }
  comboOf(e) {
    const mods = [e.ctrlKey || e.metaKey ? "ctrl" : "", e.altKey ? "alt" : "", e.shiftKey && e.key.length > 1 ? "shift" : ""].filter(Boolean).join("+");
    return { key: e.key.length === 1 ? e.key.toLowerCase() : e.key, mods };
  }
  comboText(b) {
    return `${b.mode === "hold" ? "hold " : ""}${b.mods ? b.mods.split("+").map((m) => m[0].toUpperCase() + m.slice(1)).join(" ") + " " : ""}${b.key.length === 1 ? b.key.toUpperCase() : b.key}`;
  }
  /** first look at every key: a tap binding with a modifier, or the start of a hold */
  keysOnDown(e) {
    if (this.fm || document.querySelector(".stbg")) return false;
    const ae = document.activeElement, omni = this.el.omni;
    const inField = ae && ae !== omni && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA" || ae.tagName === "SELECT" || ae.isContentEditable);
    const c = this.comboOf(e);
    if (this.holdKey) {
      if (e.key.toLowerCase() === this.holdKey) {
        e.preventDefault();
        return true;
      }
      return false;
    }
    if (c.mods) {
      const b = this.keyBindings().find((x) => x.mode === "tap" && x.key === c.key && x.mods === c.mods);
      if (b) {
        e.preventDefault();
        this.exec(b.run);
        return true;
      }
      return false;
    }
    if (inField || e.repeat) return false;
    if (ae === omni && omni.value !== "") return false;
    const hb = this.keyBindings().find((x) => x.mode === "hold" && !x.mods && x.key === c.key);
    if (!hb) return false;
    e.preventDefault();
    this.holdKey = c.key;
    this.holdFired = false;
    clearTimeout(this.holdT);
    this.el.app.classList.add("holding");
    this.holdT = setTimeout(() => {
      this.holdFired = true;
      this.el.app.classList.remove("holding");
      this.say(`held ${c.key.toUpperCase()} → ${hb.name || hb.run}`, "ok");
      this.exec(hb.run);
    }, 380);
    return true;
  }
  keysOnUp(e) {
    if (!this.holdKey || e.key.toLowerCase() !== this.holdKey) return;
    clearTimeout(this.holdT);
    this.el.app.classList.remove("holding");
    const k = this.holdKey, fired = this.holdFired;
    this.holdKey = null;
    if (fired) return;
    // a short press: it was just typing
    const omni = this.el.omni;
    omni.focus();
    omni.value += e.key.length === 1 ? e.key : k;
    this.suggest();
  }
  recordMacro(on) {
    if (on) {
      this.recording = [];
      this.say("● recording — every line you run from now on; type “stop” to finish", "wait");
      this.el.app.classList.add("rec");
      return;
    }
    const lines = this.recording ?? [];
    this.recording = null;
    this.el.app.classList.remove("rec");
    this.openKeys(lines.join("\n"));
    this.say(`recorded ${lines.length} line(s) — bind them to a key below`, "ok");
  }
  openKeys(draft) {
    document.getElementById("keyspanel")?.remove();
    const el = document.createElement("div");
    el.id = "keyspanel";
    el.className = "kp-bg";
    const B = this.keyBindings();
    const row = (b) => `<div class="kp-row"><kbd>${esc5(this.comboText(b))}</kbd><span class="kp-name">${esc5(b.name || "")}</span><code>${esc5(b.run.replace(/\n/g, " ; "))}</code><button data-try="${esc5(b.id)}" title="run it now">▶</button><button data-del="${esc5(b.id)}" title="remove">✕</button></div>`;
    el.innerHTML = `<div class="kp"><div class="kp-h"><b>⌨ keys &amp; macros</b><span class="kp-sp"></span><button data-close="1">close</button></div>
      <p class="kp-p">A binding runs omnibar lines — the same ones you could type, plain words included. Several lines (one per line, or split by “;”) make a macro. <b>Hold</b> works on a plain letter: a short tap still types it. <b>Tap</b> needs Ctrl or Alt, so typing stays typing. Kept in this browser only; never in the room, a hash or a dump.</p>
      <h4>yours</h4><div class="kp-list">${B.map(row).join("") || `<div class="kp-p">none yet</div>`}</div>
      <h4>add one</h4>
      <div class="kp-add"><input id="kp-key" placeholder="click, then press the key" readonly/><select id="kp-mode"><option value="hold">hold</option><option value="tap">tap</option></select><input id="kp-name" placeholder="name (optional — also typeable in the omnibar)"/></div>
      <textarea id="kp-run" placeholder="what it runs — e.g.  go home   ·   add 5 to runs   ·   +1 coffee ; go workbench">${esc5(draft ?? "")}</textarea>
      <div class="kp-acts"><button id="kp-save" class="kp-pri">save</button><button id="kp-rec">${this.recording ? "■ stop recording" : "● record a macro"}</button><button id="kp-reset">restore defaults</button><span class="kp-sp"></span><span class="kp-msg" id="kp-msg"></span></div>
      <h4>built in</h4><div class="kp-grid">
        <span><kbd>Ctrl Z</kbd> / <kbd>Ctrl Shift Z</kbd></span><span>undo / redo, anywhere — names what it took back</span>
        <span><kbd>any letter</kbd></span><span>starts typing in the omnibar</span>
        <span><kbd>↑ ↓ ← →</kbd></span><span>move focus between boxes (omnibar empty)</span>
        <span><kbd>Tab</kbd></span><span>descend into the focused chip · fill in a suggestion</span>
        <span><kbd>Backspace</kbd></span><span>remove the focused or marked boxes</span>
        <span><kbd>Esc</kbd></span><span>clear the omnibar · close · go up</span>
        <span><kbd>?</kbd></span><span>help</span>
        <span><kbd>/</kbd> (in Home)</span><span>back to Home's sentence box</span>
        <span><kbd>dbl-click</kbd> · <kbd>drag</kbd> · <kbd>port → port</kbd></span><span>add · move · wire, on the field</span>
      </div></div>`;
    document.body.appendChild(el);
    for (const ev of ["keydown", "keyup", "keypress", "paste"]) el.addEventListener(ev, (e) => e.stopPropagation());
    const $ = (s) => el.querySelector(s);
    let combo = null;
    $("#kp-key").addEventListener("keydown", (e) => {
      e.preventDefault();
      if (["Control", "Alt", "Shift", "Meta"].includes(e.key)) return;
      combo = this.comboOf(e);
      if (combo.mods) $("#kp-mode").value = "tap";
      $("#kp-key").value = this.comboText({ ...combo, mode: $("#kp-mode").value });
    });
    const msg = (m) => $("#kp-msg").textContent = m;
    el.addEventListener("click", (e) => {
      const t = e.target;
      if (t === el || t.closest("[data-close]")) return el.remove();
      const d = t.closest("[data-del]");
      if (d) {
        this.saveBindings(this.keyBindings().filter((b) => b.id !== d.dataset.del));
        return this.openKeys($("#kp-run").value);
      }
      const tr = t.closest("[data-try]");
      if (tr) {
        const b = this.keyBindings().find((x) => x.id === tr.dataset.try);
        el.remove();
        if (b) this.exec(b.run);
        return;
      }
      if (t.id === "kp-reset") {
        this.saveBindings(this.keyDefaults());
        return this.openKeys();
      }
      if (t.id === "kp-rec") {
        el.remove();
        return this.recordMacro(!this.recording);
      }
      if (t.id === "kp-save") {
        const run = $("#kp-run").value.trim(), mode = $("#kp-mode").value;
        if (!combo) return msg("press a key first");
        if (!run) return msg("say what it runs");
        if (mode === "tap" && !combo.mods) return msg("a tap needs Ctrl or Alt — or choose hold");
        if (mode === "hold" && combo.mods) return msg("hold works on a plain key");
        const b = this.keyBindings().filter((x) => !(x.key === combo.key && x.mods === combo.mods && x.mode === mode));
        b.push({ id: "k" + Date.now().toString(36), key: combo.key, mods: combo.mods, mode, run, name: $("#kp-name").value.trim() });
        this.saveBindings(b);
        this.openKeys();
      }
    });
  }
  // ------------------------------------------------------------ v4: a model, only when asked
  /** what a model must know to build & drive this room — the same text the AI-guide file holds */
  aiGuide(withRoom = true) {
    const L = [];
    L.push("# Eidola — guide for a model building & driving this room (eidola-ai-guide/2)", "");
    L.push("Eidola is a local-first, content-addressed personal computing room where immutable units (boxes) wire into chips. Home unifies friendly cards with power-user tools (Field, Workbench, Make, Bridge & MCP, Council). You NEVER mutate the room silently: you reply with ONE JSON proposal containing omnibar commands, vetted pure units, chips of library units, and/or wires. The host vets every unit, runs it on a sample in a sealed Web Worker, and asks the person to approve before anything lands (as one undoable step).", "");
    L.push("## Reply contract", "Reply with ONE JSON object and nothing else (all four arrays are optional — include only what you need):", '{"say": "one short sentence for the person", "commands": ["omnibar line"], "units": [{"name": "bmi", "lang": "js", "ins": [["kg","num"],["m","num"]], "outs": [["bmi","num"]], "body": "if (typeof i.kg !== \'number\' || typeof i.m !== \'number\' || !i.m) return {}; return { bmi: Math.round(i.kg / (i.m * i.m) * 10) / 10 };", "sample": {"kg": 70, "m": 1.75}}], "chips": [{"name": "counter", "ports": [["count","out","num"]], "panes": {"b": "button", "t": "total"}, "wires": [["b.out", "t.x"], ["t.out", "@out.count"]]}], "connect": [["paneA.out", "paneB.in"]]}', "- Limits: at most 8 commands, 4 units, 4 chips, 8 wires. If nothing fits, return empty arrays and explain what is missing.", "- Units: `lang` is `\"js\"` (sealed zero-CDN `js/sandbox-1` worker — body of `(i) => { ... }` returning an object keyed by `outs`), `\"python\"` (Pyodide worker — `def main(i): return {...}`), or `\"ruby\"` (ruby.wasm worker — hash using `i`). Always provide a realistic `sample` object matching `ins`.", "- Chips: container chips composed ONLY of library unit ids below; ports are `[name, \"in\"|\"out\", shape]` (`num|str|bool|list|map|any`); wires use `@in.<p>`, `<pane>.<p>`, `@out.<p>` and must be acyclic.", "- Never invent card or bridge names: use only the names in the room inventory. Never ask for or output API keys or bridge tokens.", "");
    L.push("## Core laws & honest seams (constraints you must respect)", "1. Content is immutable and content-addressed (Merkle DAG); every structural change is undoable. Presentation (layout, labels, lenses, sparklines, views) is gauge and never changes the graph hash.", "2. Presses and entries (door events) are append-only history, not edits: undo does not un-press.", "3. Home holds no private state: cards are discovered from the graph by shape. Every card shows its honest seam (`core · pure`, `core + log`, `core + net`, `core + local db`, `worker · js-safe`, or `external bridge`).", "4. Dimensional frames (`temp.c/f/k`, `dist.km/mi/m`, `mass.kg/lb`, `time.s/min/hr`) are loop-coherent in the core Engine and convert automatically across frame-typed wires with zero JS math.", "5. Pure JS units from AI/Make run inside a sealed `js/sandbox-1` Web Worker (zero access to `window`, `fetch`, `localStorage`, `Date`, `Math.random`, `eval`, or keys). Network comes only through doors (`get`, `fetch`, `bridgecall`, `bridgepush`). Python and Ruby download WebAssembly runtimes once on first use.", "6. External codebases, design systems, local dev runtimes, MCP HTTP servers, and authenticated REST APIs connect via the Bridge suite (`bridgecall` / `bridgepush`). Bridge secrets stay browser-only and never enter hashes, workspace dumps, or shared chips.", "7. Single-chip sharing (`share <pane>` / `import`) exports and imports `eidola-chip/1` Merkle closures (zero secrets) with host-computed cryptographic seam inspection before installation.", "");
    L.push("## Plain-word commands (understood offline)", "- go to <place>   places: " + this.omniPlaces().map((p) => p.id).join(", "), "- open <card> · explain <card> · focus on <card>", "- make <sentence>   → Home's matcher, e.g. make convert km to miles · make track my runs in km", "- add <value> to <card>   (cards with an entry) · <number> to <card>", "- press <card> · +1 <card>   (cards with a button)", "- rename <card> to <new name> · remove <card>", "- share <card> · import · bridge", "- undo · redo · record a macro · stop", "");
    L.push("## Home templates (what `make …` can build offline)");
    for (const t of TEMPLATES_HOME) {
      let st = "";
      try {
        st = t.plan(t.example).status;
      } catch {
      }
      L.push(`- ${t.name}: “${t.example}” — ${t.blurb} [${st === "offline" ? "works offline" : st === "network" ? "needs the network" : "opens its own view"}]`);
    }
    L.push("", "## Dimensional frames (core Engine automatic wire conversion)", "- temperature: `temp.c`, `temp.f`, `temp.k`", "- distance: `dist.km`, `dist.mi`, `dist.m`", "- mass: `mass.kg`, `mass.lb`", "- time: `time.s`, `time.min`, `time.hr`", "");
    L.push("## Room commands (exact verbs)");
    for (const [v, d] of [...HEAD_VERBS, ...TAIL_VERBS]) L.push(`- ${v} — ${d}`);
    L.push("- <pane>.<port> > <pane>.<port> — wire two boxes · <pane> x <pane> — unwire", "- <library unit id> [args] — place a library unit, e.g. " + STARTER.slice(0, 6).map((a) => a.id).join(", "), "");
    L.push("## Library units (ids you may place or compose inside chips)", STARTER.filter((a) => !a.id.startsWith("legacy")).map((a) => `${a.id}`).join(", "), "");
    L.push("## External runtime, MCP & Head Automation API", "- Bridge endpoints connect to local runtimes (`/eidola/units`, `/eidola/eval`), MCP Streamable HTTP servers (`tools/list`, `tools/call`, `resources/read`), or authenticated REST APIs.", "- Browser scripts or extensions can inspect and drive this head via `window.eidolaBridge` (`version`, `graphHash()`, `inventory()`, `run(line)`, `exportChip(occ)`, `importChip(pkg)`, `aiGuide()`, `subscribe(fn)`).", "");
    L.push("## Not viable yet (say so instead of trying)", "- agents running while the browser tab is closed, OS notifications, scheduled cron jobs", "- real-time multi-user sync / shared accounts (single-chip file/JSON sharing IS supported via `share` & `import`)", "- arbitrary main-thread JavaScript with ambient powers (use `js/sandbox-1` pure units or connect a local Bridge server)", "");
    if (withRoom) {
      L.push("## Room inventory (now)", `- view: ${this.present.active} · views: ${this.present.order.join(", ")}`);
      for (const c of this.omniCards()) {
        const p = this.rootGraph().panes[c.occ];
        const seam = p ? seamBadge(this.store, p.unit).label : "core";
        L.push(`- card “${c.name}” [occ: ${c.occ}] (${c.kind}${c.suite ? " " + c.suite : ""} · seam: ${seam})${c.ctl.length ? " controls: " + c.ctl.map((x) => x.door).join(", ") : ""}`);
      }
      if (BRIDGES.conns.length) {
        L.push("- connected bridges (tokens omitted):");
        for (const b of BRIDGES.conns) L.push(`  - “${b.name}” [id: ${b.id}] (${b.kind}) → ${b.url}`);
      }
    }
    return L.join("\n");
  }
  openAiGuide() {
    document.getElementById("keyspanel")?.remove();
    const el = document.createElement("div");
    el.id = "keyspanel";
    el.className = "kp-bg";
    const txt = this.aiGuide(true);
    el.innerHTML = `<div class="kp"><div class="kp-h"><b>✦ the AI guide (v2)</b><span class="kp-sp"></span><button data-dl="1">download .md</button><button data-cp="1">copy</button><button data-close="1">close</button></div><p class="kp-p">What a model is told before it builds or drives this room: the v2 reply contract (commands, vetted sandboxed units, chips, wires), core laws, honest seams, dimensional frames, Bridge/MCP endpoints, and current room inventory. Contains zero API keys, zero bridge tokens, and zero private card values.</p><textarea readonly class="kp-guide">${esc5(txt)}</textarea></div>`;
    document.body.appendChild(el);
    for (const ev of ["keydown", "keyup", "keypress", "paste"]) el.addEventListener(ev, (e) => e.stopPropagation());
    el.addEventListener("click", (e) => {
      const t = e.target;
      if (t === el || t.closest("[data-close]")) return el.remove();
      if (t.closest("[data-cp]")) {
        try {
          void navigator.clipboard.writeText(txt);
          t.textContent = "copied";
        } catch {
          t.textContent = "select and copy";
        }
      }
      if (t.closest("[data-dl]")) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([txt], { type: "text/markdown" }));
        a.download = "eidola-ai-guide_ag.md";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2e3);
      }
    });
  }
  aiAsk(text) {
    const desc = this.settings.describeFor("omnibar");
    if (desc.mode !== "live") {
      // Offline / mock fallback: check if offlineAuthor can craft a vetted unit or chip directly
      try {
        const off = JSON.parse(offlineAuthor(text));
        if (off && !off.error) {
          const payload = off.kind === "unit"
            ? { say: `offline author built “${off.name}” (connect a live model in Model Settings for arbitrary requests)`, units: [off] }
            : { say: `offline author built chip “${off.name}” (connect a live model in Model Settings for arbitrary requests)`, chips: [off] };
          void this.aiProcessProposal(payload, text, "offline author");
          return;
        }
      } catch {
      }
      this.aiShow({
        err: `No live model is configured for the omnibar (${desc.label}). Connect Anthropic, OpenAI, Gemini, OpenRouter, Ollama, or LM Studio in Model Settings — or open Make to use the offline author.`,
        needModel: true,
        text
      });
      return;
    }
    const be = this.settings.backendFor("omnibar");
    const prompt = `${this.aiGuide(true)}\n\n## The person says\n${text}\n\nReply with ONE valid JSON object matching the v2 contract and nothing else.`;
    let out = "";
    this.aiShow({ wait: true, text, via: desc.label });
    be.ask({ prompt }, {
      piece: (p) => {
        if (p && p.k !== "think") out += p.text ?? "";
      },
      done: (err) => {
        if (err) return this.aiShow({ err: String(err), text });
        const clean = out.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "");
        const m = clean.match(/\{[\s\S]*\}/);
        let j = null;
        try {
          j = m ? JSON.parse(m[0]) : null;
        } catch {
        }
        if (!j || typeof j !== "object" || (!Array.isArray(j.commands) && !Array.isArray(j.units) && !Array.isArray(j.chips) && !Array.isArray(j.connect))) {
          return this.aiShow({ err: "the model did not answer in the eidola-ai-guide/2 JSON shape", raw: out.slice(0, 320), text });
        }
        void this.aiProcessProposal(j, text, desc.label);
      }
    });
  }
  /** Validate, vet, and sandbox-test a structured v2 AI proposal before presenting it for user approval. */
  async aiProcessProposal(j, text, via = "") {
    this.aiShow({ wait: true, text, via: via ? `${via} · vetting & sandbox-testing` : "vetting & sandbox-testing" });
    const cmds = Array.isArray(j.commands) ? j.commands.map(String).map((s) => s.trim()).filter(Boolean).slice(0, 8) : [];
    const rawUnits = Array.isArray(j.units) ? j.units.slice(0, 4) : [];
    const rawChips = Array.isArray(j.chips) ? j.chips.slice(0, 4) : [];
    const wires = Array.isArray(j.connect) ? j.connect.filter((w) => Array.isArray(w) && w.length === 2).map(([a, b]) => [String(a).trim(), String(b).trim()]).filter(([a, b]) => a.includes(".") && b.includes(".")).slice(0, 8) : [];
    const units = [];
    for (const u of rawUnits) {
      if (!u || typeof u !== "object") continue;
      const lang = String(u.lang || "js").toLowerCase();
      const name = String(u.name || "unit").trim().slice(0, 36);
      const body = String(u.body ?? u.src ?? "");
      const ins = Array.isArray(u.ins) ? u.ins.filter((p) => Array.isArray(p) && p.length >= 2).map(([n, s]) => [String(n), String(s)]) : [];
      const outs = Array.isArray(u.outs) ? u.outs.filter((p) => Array.isArray(p) && p.length >= 2).map(([n, s]) => [String(n), String(s)]) : [];
      const sample = u.sample && typeof u.sample === "object" && !Array.isArray(u.sample) ? u.sample : {};
      if (lang === "python" || lang === "ruby") {
        const ok = !!body.trim() && outs.length > 0;
        units.push({ lang, spec: { name, ins, outs, src: body }, sample, ok, run: ok ? { ok: true, note: `pure ${lang} worker (runs on first tick)` } : { ok: false, error: "missing body or output ports" } });
      } else {
        const r = readProposal(JSON.stringify({ kind: "unit", name, ins, outs, body, sample }));
        if (!r.ok) {
          units.push({ lang: "js", spec: { name, ins, outs, src: body }, sample, ok: false, run: { ok: false, error: r.why } });
          continue;
        }
        const issues = vetSource(r.p.spec.src, 1e3);
        if (issues.length) {
          units.push({ lang: "js", spec: r.p.spec, sample: r.p.sample, ok: false, run: { ok: false, error: "refused by host vet: " + issues.join("; ") } });
          continue;
        }
        const res = await (typeof Worker !== "undefined" ? workerRunner : inlineRunner)(r.p.spec, r.p.sample, 1500);
        units.push({ lang: "js", spec: r.p.spec, sample: r.p.sample, ok: !!res.ok, run: res });
      }
    }
    const chips = [];
    for (const c of rawChips) {
      if (!c || typeof c !== "object") continue;
      const r = readProposal(JSON.stringify({ kind: "chip", name: c.name, ports: c.ports, panes: c.panes, wires: c.wires }));
      if (r.ok) chips.push({ ok: true, p: r.p });
      else chips.push({ ok: false, name: String(c.name || "chip"), error: r.why });
    }
    this.aiShow({ say: String(j.say ?? ""), via, cmds, units, chips, wires, text });
  }
  /** Apply all approved items from the current AI proposal in a single undoable batch. */
  applyAiProposal() {
    const prop = this.aiProp;
    if (!prop) return;
    const okUnits = (prop.units ?? []).filter((u) => u.ok);
    const okChips = (prop.chips ?? []).filter((c) => c.ok);
    const wires = prop.wires ?? [];
    const cmds = prop.cmds ?? [];
    const createdByName = /* @__PURE__ */ new Map();
    const prevView = this.present.active;
    const act = () => {
      for (const u of okUnits) {
        const unitObj = u.lang === "python" || u.lang === "ruby"
          ? leaf("pure", { "@": "host/1", lang: LANGS[u.lang].lang, src: u.spec.src }, [...u.spec.ins.map(([n, s]) => port(n, "in", s)), ...u.spec.outs.map(([n, s]) => port(n, "out", s))], [])
          : safeDraftUnit(u.spec);
        const uid = this.store.putUnit(unitObj);
        const occ = this.addPane(uid, u.lang === "js" ? "authored" : u.lang);
        if (occ) {
          this.present.label[this.pathOf(occ)] = u.spec.name;
          createdByName.set(u.spec.name.toLowerCase(), occ);
          createdByName.set(occ.toLowerCase(), occ);
        }
      }
      for (const c of okChips) {
        const uid = this.store.putUnit(chipUnit(this.store, c.p));
        const occ = this.addPane(uid, "chip");
        if (occ) {
          this.present.label[this.pathOf(occ)] = c.p.name;
          createdByName.set(c.p.name.toLowerCase(), occ);
          createdByName.set(occ.toLowerCase(), occ);
        }
      }
      for (const [fStr, tStr] of wires) {
        const [fn, fp] = fStr.split("."), [tn, tp] = tStr.split(".");
        const fo = createdByName.get(fn.toLowerCase()) ?? this.resolve(fn);
        const to = createdByName.get(tn.toLowerCase()) ?? this.resolve(tn);
        if (fo && to && fp && tp) this.connect([fo, fp], [to, tp]);
      }
    };
    if (okUnits.length || okChips.length || wires.length) {
      if (this.present.views[prevView]?.suite && this.present.views.free) this.present.active = "free";
      this.batch(act);
      if (this.present.views[prevView]) this.present.active = prevView;
    }
    for (const c of cmds) {
      this.omniRemember(c);
      this.exec(c);
    }
    this.safeTick();
    this.render();
    this.touch();
    const parts = [];
    if (okUnits.length) parts.push(`${okUnits.length} unit${okUnits.length === 1 ? "" : "s"}`);
    if (okChips.length) parts.push(`${okChips.length} chip${okChips.length === 1 ? "" : "s"}`);
    if (wires.length) parts.push(`${wires.length} wire${wires.length === 1 ? "" : "s"}`);
    if (cmds.length) parts.push(`${cmds.length} command${cmds.length === 1 ? "" : "s"}`);
    this.say(`applied ${parts.join(", ") || "proposal"} \u2014 undoable`, "ok");
  }
  aiShow(st) {
    let el = document.getElementById("aiprop");
    if (!el) {
      el = document.createElement("div");
      el.id = "aiprop";
      this.el.sugg.parentElement.insertBefore(el, this.el.sugg);
      el.addEventListener("click", (e) => {
        const t = e.target;
        if (t.closest("[data-x]")) return el.remove();
        if (t.closest("[data-open-models]")) {
          el.remove();
          return this.openModelSettings();
        }
        if (t.closest("[data-open-make]")) {
          el.remove();
          return this.openSuite("make");
        }
        const one = t.closest("[data-one]");
        if (one) {
          const c = this.aiCmds[Number(one.dataset.one)];
          this.omniRemember(c);
          this.exec(c);
          one.closest(".ai-c").classList.add("done");
          return;
        }
        if (t.closest("[data-all]")) {
          this.applyAiProposal();
          el.remove();
          return;
        }
        if (t.closest("[data-edit]")) {
          this.el.omni.value = this.aiCmds.join(" ; ");
          this.el.omni.focus();
          el.remove();
        }
      });
    }
    this.aiProp = st;
    this.aiCmds = st.cmds ?? [];
    if (st.wait) {
      el.innerHTML = `<div class="ai-h">✦ ${esc5(st.via || "asking the model")} about “${esc5(st.text)}”…</div>`;
      return;
    }
    if (st.err) {
      el.innerHTML = `<div class="ai-h err">✦ ${esc5(st.err)}</div>${st.raw ? `<pre>${esc5(st.raw)}</pre>` : ""}<div class="ai-acts">${st.needModel ? `<button data-open-models="1" class="pri">open Model Settings</button><button data-open-make="1">open Make</button>` : ""}<button data-x="1">close</button></div>`;
      return;
    }
    const units = st.units ?? [], chips = st.chips ?? [], wires = st.wires ?? [], cmds = st.cmds ?? [];
    const uHtml = units.map((u) => {
      const seam = u.lang === "js" ? "worker · js-safe" : `worker · ${u.lang}`;
      const runMsg = u.run?.ok ? (u.run.note ? `✓ ${u.run.note}` : `✓ sample → ${JSON.stringify(u.run.value)}`) : `✗ ${u.run?.error || "failed"}`;
      return `<div class="ai-box"><div class="ah"><b>${esc5(u.spec.name)}</b><span class="ai-pill">${esc5(seam)}</span><span style="margin-left:auto;font-size:11px;color:${u.ok ? "var(--ok)" : "var(--no)"}">${esc5(runMsg)}</span></div>
        <div style="font:11px var(--mono);color:var(--ink3);margin-bottom:4px">in: ${esc5(u.spec.ins.map(([n, s]) => `${n}:${s}`).join(", ") || "—")} · out: ${esc5(u.spec.outs.map(([n, s]) => `${n}:${s}`).join(", ") || "—")}</div>
        <pre>${esc5(u.spec.src)}</pre></div>`;
    }).join("");
    const cHtml = chips.map((c) => c.ok
      ? `<div class="ai-box"><div class="ah"><b>${esc5(c.p.name)}</b><span class="ai-pill">core · chip</span><span style="margin-left:auto;font-size:11px;color:var(--ok)">✓ library units only</span></div>
          <pre>${esc5(Object.entries(c.p.panes).map(([k, v]) => `${k}: ${v}`).join(" · ") + "\n" + c.p.wires.map(([a, b]) => `${a} → ${b}`).join("\n"))}</pre></div>`
      : `<div class="ai-box" style="border-color:rgba(251,113,133,.5)"><div class="ah"><b>${esc5(c.name)}</b><span style="color:var(--no);font-size:11px">✗ ${esc5(c.error)}</span></div></div>`).join("");
    const wHtml = wires.length ? `<div class="ai-box"><div class="ah"><b>wires (${wires.length})</b><span class="ai-pill">core · graph</span></div><div style="font:11.5px var(--mono);color:var(--ink2)">${wires.map(([a, b]) => `${esc5(a)} → ${esc5(b)}`).join("  ·  ")}</div></div>` : "";
    const cmdHtml = cmds.map((c, i) => `<div class="ai-c"><code>${esc5(c)}</code><span class="d">${esc5(this.omniItems(c)[0]?.k ?? "")}</span><button data-one="${i}">run</button></div>`).join("");
    const actionable = units.some((u) => u.ok) || chips.some((c) => c.ok) || wires.length > 0 || cmds.length > 0;
    el.innerHTML = `<div class="ai-h">✦ ${esc5(st.say || "proposed:")}${st.via ? ` <span class="d">(${esc5(st.via)})</span>` : ""}</div>
      ${uHtml}${cHtml}${wHtml}${cmdHtml || (!units.length && !chips.length && !wires.length ? `<div class="d">nothing to run</div>` : "")}
      <div class="ai-acts">${actionable ? `<button data-all="1" class="pri">Approve &amp; apply (1 undo step)</button>` : ""}${cmds.length ? `<button data-edit="1">edit commands</button>` : ""}<button data-x="1">dismiss</button><span class="d">nothing changes until you approve · pure JS lands in sealed js-safe workers</span></div>`;
  }
  aiProp = null;
  aiCmds = [];
  // ------------------------------------------------------------ inline edit
  startEdit(occ) {
    this.editing = this.pathOf(occ);
    this.focus = occ;
    this.render();
  }
  attachEditor(el) {
    const w = el;
    if (w._w) return;
    w._w = true;
    const path = el.dataset.edit, node = el;
    const commit = () => {
      if (this.editing !== path) return;
      this.commitEdit(path, el.value);
    };
    node.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter" && !(el.tagName === "TEXTAREA" && e.shiftKey)) {
        e.preventDefault();
        commit();
      } else if (e.key === "Escape") {
        e.preventDefault();
        this.editing = null;
        this.render();
        this.el.omni.focus();
      } else if (e.key === "Tab") {
        e.preventDefault();
        commit();
      }
    });
    node.addEventListener("blur", commit);
  }
  commitEdit(path, val) {
    const kind2 = this.typedAs(path.split("/").pop());
    this.editing = null;
    if (kind2 === "text") this.srcValues[path] = val;
    else {
      const n = Number(val.trim());
      if (val.trim() === "" || !Number.isFinite(n)) {
        this.render();
        this.el.omni.focus();
        return this.say(`\u201C${val}\u201D is not a number \u2014 kept ${short(this.srcValues[path])}`, "no");
      }
      this.srcValues[path] = n;
    }
    this.safeTick();
    this.render();
    this.el.omni.focus();
    this.touch();
  }
  // ------------------------------------------------------------ focus movement
  moveFocus(dir) {
    const vis = this.visible();
    if (!vis.length) return;
    if (!this.focus) {
      this.focus = vis[0];
      this.paintFocus();
      return this.reveal();
    }
    const a = this.pv(this.focus);
    const ac = [a.x + a.w / 2, a.y + a.h / 2 + (a.zone === "sky" ? -4e3 : 0)];
    let best = null, score = Infinity;
    for (const o of vis) {
      if (o === this.focus) continue;
      const m = this.pv(o);
      const c = [m.x + m.w / 2, m.y + m.h / 2 + (m.zone === "sky" ? -4e3 : 0)];
      const dx = c[0] - ac[0], dy = c[1] - ac[1];
      let ok = false, s = 0;
      if (dir === "right") {
        ok = dx > 8;
        s = dx + Math.abs(dy) * 2;
      }
      if (dir === "left") {
        ok = dx < -8;
        s = -dx + Math.abs(dy) * 2;
      }
      if (dir === "down") {
        ok = dy > 8;
        s = dy + Math.abs(dx) * 2;
      }
      if (dir === "up") {
        ok = dy < -8;
        s = -dy + Math.abs(dx) * 2;
      }
      if (ok && s < score) {
        score = s;
        best = o;
      }
    }
    if (best) {
      this.focus = best;
      this.marked.clear();
      this.paintFocus();
      this.reveal();
    }
  }
  reveal() {
    if (!this.focus) return;
    document.querySelector(`[data-occ="${this.focus}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
  }
  /**
   * The assembly, in one gesture: something to type in, an ask that leaves the graph, a reply
   * where the answer lands, and a context source you can point at whatever it should see.
   * Nothing is special about any of them — they are four library units and three wires.
   */
  makeAI(target, at) {
    const was = this.assembling;
    this.assembling = true;
    try {
      this.batch(() => this.makeAI_(target, at));
    } finally {
      this.assembling = was;
    }
  }
  makeAI_(target, at) {
    const get = (id2) => STARTER.find((a) => a.id === id2);
    const spot = at ?? this.freeSpot(260, 150);
    const P4 = (dx, dy) => ({ x: spot.x + dx, y: spot.y + dy, zone: spot.zone });
    const you = this.fromLibrary(get("text"), P4(0, 0), "");
    const ctx = this.fromLibrary(get("context"), P4(0, 172));
    const join = this.fromLibrary(get("join"), P4(286, 86));
    const ask = this.fromLibrary(get("ask"), P4(500, 86));
    const rep = this.fromLibrary(get("reply"), P4(500, 210), "");
    const out = this.fromLibrary(get("show"), P4(720, 86));
    if (!you || !ctx || !join || !ask || !rep || !out) return;
    for (const [o, w, h] of [[you, 260, 150], [out, 300, 220], [ctx, 240, 130]]) {
      const m = this.pv(o);
      if (m) {
        m.w = w;
        m.h = h;
      }
    }
    this.present.label[this.pathOf(you)] = "you";
    this.present.label[this.pathOf(out)] = "it says";
    const om = this.pv(out);
    if (om) om.lens = "text";
    this.connect([ctx, "out"], [join, "a"]);
    this.connect([you, "out"], [join, "b"]);
    this.connect([join, "out"], [ask, "prompt"]);
    this.edit((g) => graph({ ...g.panes, [ask]: { ...g.panes[ask], config: rep } }, g.wires), "");
    this.connect([rep, "out"], [out, "x"]);
    if (target) {
      const t = this.resolve(target);
      if (t) this.edit((g) => graph({ ...g.panes, [ctx]: { ...g.panes[ctx], config: t } }, g.wires), "");
    }
    this.present.kind[this.pathOf(ctx)] = "context";
    this.focus = you;
    this.marked.clear();
    this.safeTick();
    this.render();
    this.say(target ? `talking, scoped to ${this.nameOf(this.resolve(target))} \u2014 type in \u201Cyou\u201D, then run` : `talking, scoped to this view \u2014 type in \u201Cyou\u201D, then run. Point ${this.nameOf(ctx)} at a container to narrow it.`, "ok");
  }
  /** A normal assembly in the root room, never a special display-only demo. */
  polyglotDemo() {
    this.syncSuites();
    if (this.level.kind !== "root") return this.say("return to the root field first", "no");
    this.switchView("free");
    const py = leaf("pure", { "@": "host/1", lang: LANGS.python.lang, src: 'def main(i):\n    n = int(i.get("a", 5))\n    return {"out": [x * x for x in range(1, n + 1)]}' }, [port("a", "in", "num"), port("out", "out", "list")], []);
    const rb = leaf("pure", { "@": "host/1", lang: LANGS.ruby.lang, src: '{"out" => "Doubled squares: " + (i["a"] || []).map { |x| x * 2 }.join(", ")}' }, [port("a", "in", "list"), port("out", "out", "str")], []);
    const a = this.addPane(this.store.putUnit(py), "python", { x: 35, y: 70, zone: "ground" });
    const b = this.addPane(this.store.putUnit(rb), "ruby", { x: 320, y: 70, zone: "ground" });
    const sh = STARTER.find((x) => x.id === "show");
    const c = this.addPane(putLib(this.store, sh), "show", { x: 610, y: 70, zone: "ground" });
    if (!a || !b || !c) return;
    this.present.label[this.pathOf(a)] = "Python \xB7 squares";
    this.present.label[this.pathOf(b)] = "Ruby \xB7 double";
    this.present.label[this.pathOf(c)] = "Display";
    for (const [o, w, h] of [[a, 250, 145], [b, 250, 145], [c, 340, 145]]) Object.assign(this.pv(o), { w, h, h0: h, fixed: true });
    this.connect([a, "out"], [b, "a"]);
    this.connect([b, "out"], [c, "x"]);
    this.focus = b;
    this.safeTick();
    this.render();
    this.touch();
    this.say("Python \u2192 Ruby \u2192 display. First use downloads runtimes; double-click a box's header to open its script.", "ok");
  }
  /** Build one of three progressive visual pane-and-wire systems in its own clean view (1 undoable step). */
  openVisualDemo(which = "formula") {
    if (this.levels.length !== 1) return this.say("return to the root room first", "no");
    const meta = {
      formula: { id: "demo-formula", name: "formula demo" },
      pricing: { id: "demo-pricing", name: "pricing sim" },
      thermostat: { id: "demo-thermostat", name: "thermostat loop" }
    }[which] ?? { id: "demo-formula", name: "formula demo" };
    if (this.present.views[meta.id]) {
      this.toggleLib(false);
      return this.switchView(meta.id);
    }
    this.present.views[meta.id] = { id: meta.id, name: meta.name, members: {}, showsAll: false, horizon: 0.02, rich: false, zoom: 1, lines: { all: true } };
    if (!this.present.order.includes(meta.id)) this.present.order.push(meta.id);
    this.toggleLib(false);
    this.present.active = meta.id;
    this.marked.clear();
    this.focus = null;
    this.layout();
    const at = (x, y) => ({ x, y, zone: "ground" });
    const size = (occ, w, h) => {
      const m = this.pv(occ);
      if (m) Object.assign(m, { w, h, fixed: true });
    };
    const lbl = (occ, name) => {
      if (occ) this.present.label[this.pathOf(occ)] = name;
    };
    const putFx = (raw, vars, x, y, w, h, name, lens) => {
      const uid = this.store.putUnit(compileFormulaUnit(raw, vars));
      this.present.unitLabel[uid] = "formula";
      this.pendingSize = { w, h };
      const occ = this.addPane(uid, "formula", at(x, y));
      if (occ) {
        size(occ, w, h);
        lbl(occ, name);
        if (lens) this.pv(occ).lens = lens;
      }
      return occ;
    };
    const putNum = (val, x, y, name, w = 164, h = 84) => {
      this.pendingSize = { w, h };
      const occ = this.source("number", val, at(x, y));
      if (occ) {
        size(occ, w, h);
        lbl(occ, name);
      }
      return occ;
    };
    const putSlider = (val, min, max, step, x, y, name, w = 192, h = 84) => {
      const a = STARTER.find((s) => s.id === "slider");
      this.pendingSize = { w, h };
      const occ = this.fromLibrary(a, at(x, y), val, { min, max, step });
      if (occ) {
        size(occ, w, h);
        lbl(occ, name);
      }
      return occ;
    };
    const was = this.assembling;
    this.assembling = true;
    try {
      this.batch(() => {
        const v = this.view;
        if (which === "formula") {
          const pa = putNum(5, 36, 98, "a");
          const px = putNum(3, 36, 202, "x");
          const py = putNum(6, 36, 306, "y");
          const fx1 = putFx("a + x times y", ["a", "x", "y"], 282, 162, 262, 144, "compute");
          const fx2 = putFx("result * 2 - 4", ["result"], 622, 170, 244, 128, "scale");
          const sh = STARTER.find((s) => s.id === "show");
          this.pendingSize = { w: 218, h: 112 };
          const bar = this.fromLibrary(sh, at(940, 178));
          if (bar) {
            size(bar, 218, 112);
            lbl(bar, "gauge");
            this.pv(bar).lens = "bar";
          }
          this.connect([pa, "out"], [fx1, "a"]);
          this.connect([px, "out"], [fx1, "x"]);
          this.connect([py, "out"], [fx1, "y"]);
          this.connect([fx1, "out"], [fx2, "result"]);
          this.connect([fx2, "out"], [bar, "x"]);
          v.notes = [
            { x: 36, y: 16, w: 840, title: "Informal Formula Playground — drag any empty space to draw your own box", text: "Click − / + or a number to edit live. Click `ƒx a + x × y` to change the formula or toggle variable ports. Click any wire to insert a formula or snip it." }
          ];
          this.focus = fx1;
        } else if (which === "pricing") {
          const pPrice = putSlider(49, 10, 200, 1, 24, 74, "price ($)", 196, 84);
          const pDisc = putSlider(10, 0, 60, 1, 24, 168, "discount %", 196, 84);
          const pCost = putNum(18, 24, 262, "unit cost", 196, 78);
          const pUnits = putSlider(120, 10, 500, 10, 24, 350, "units / mo", 196, 84);
          const pOver = putNum(2500, 24, 444, "overhead", 196, 78);
          // Sealed reusable chip opened in look-through mode
          const uNet = compileFormulaUnit("price * (1 - discount / 100)", ["price", "discount"]);
          const uProf = compileFormulaUnit("net - cost", ["net", "cost"]);
          const chip = container(
            [port("price", "in", "any"), port("discount", "in", "any"), port("cost", "in", "any"), port("net", "out", "any"), port("profit", "out", "any")],
            graph(
              { net: pane(this.store.putUnit(uNet)), profit: pane(this.store.putUnit(uProf)) },
              [
                wire(["@in", "price"], ["net", "price"]),
                wire(["@in", "discount"], ["net", "discount"]),
                wire(["net", "out"], ["profit", "net"]),
                wire(["@in", "cost"], ["profit", "cost"]),
                wire(["net", "out"], ["@out", "net"]),
                wire(["profit", "out"], ["@out", "profit"])
              ]
            )
          );
          this.pendingSize = { w: 306, h: 222 };
          const ue = this.addPane(this.store.putUnit(chip), "chip", at(274, 74));
          if (ue) {
            const m = this.pv(ue);
            Object.assign(m, { w: 306, h: 222, open: true, fixed: true });
            lbl(ue, "unit economics");
            this.present.inner[`${this.pathOf(ue)}/net`] = [66, 36];
            this.present.inner[`${this.pathOf(ue)}/profit`] = [170, 118];
          }
          const fxMargin = putFx("round(profit / net * 100)", ["profit", "net"], 642, 74, 256, 132, "gross margin %", "bar");
          const fxRev = putFx("round(net * units)", ["net", "units"], 642, 222, 256, 122, "monthly rev");
          const fxNet = putFx("round(profit * units - overhead)", ["profit", "units", "overhead"], 642, 360, 256, 134, "monthly net");
          const fxCol = putFx('if margin >= 50 then "#34d399" else if margin >= 25 then "#fbbf24" else "#fb7185"', ["margin"], 960, 74, 246, 136, "margin health", "color");
          const fxOk = putFx("monthly > 0", ["monthly"], 960, 360, 246, 120, "profitable?", "bool");
          this.connect([pPrice, "out"], [ue, "price"]);
          this.connect([pDisc, "out"], [ue, "discount"]);
          this.connect([pCost, "out"], [ue, "cost"]);
          this.connect([ue, "profit"], [fxMargin, "profit"]);
          this.connect([ue, "net"], [fxMargin, "net"]);
          this.connect([ue, "net"], [fxRev, "net"]);
          this.connect([pUnits, "out"], [fxRev, "units"]);
          this.connect([ue, "profit"], [fxNet, "profit"]);
          this.connect([pUnits, "out"], [fxNet, "units"]);
          this.connect([pOver, "out"], [fxNet, "overhead"]);
          this.connect([fxMargin, "out"], [fxCol, "margin"]);
          this.connect([fxNet, "out"], [fxOk, "monthly"]);
          v.notes = [
            { x: 24, y: 12, w: 980, title: "Live Unit-Economics Simulator — sliders, informal formulas, look-through chip & visual lenses", text: "Drag `price`, `discount`, or `units` to watch the sealed `unit economics` chip, gross margin bar, health swatch, and profit check update live." }
          ];
          this.focus = ue;
        } else {
          // Stress test: Real-time Feedback Loop via Core `delay` (`last`) + Dimensional Frame wire + Live Sparkline
          const pTarget = putSlider(22, 10, 35, 1, 24, 76, "target °C", 192, 88);
          const pAmb = putNum(12, 24, 180, "ambient °C", 192, 82);
          const pPow = putNum(3.5, 24, 278, "heater kW", 192, 82);
          const lastA = STARTER.find((s) => s.id === "last");
          this.pendingSize = { w: 180, h: 94 };
          const prev = this.fromLibrary(lastA, at(268, 76), void 0, 14);
          if (prev) {
            size(prev, 180, 94);
            lbl(prev, "state °C");
          }
          const ctrl = putFx(
            "clamp(prev + (if prev < target then power else 0) * 0.25 - (prev - ambient) * 0.08, -10, 45)",
            ["prev", "target", "power", "ambient"],
            506,
            76,
            300,
            196,
            "thermostat physics"
          );
          const histA = STARTER.find((s) => s.id === "history");
          this.pendingSize = { w: 280, h: 144 };
          const curve = this.fromLibrary(histA, at(874, 76));
          if (curve) {
            size(curve, 280, 144);
            lbl(curve, "temp curve °C");
            this.pv(curve).lens = "spark";
          }
          // Core FrameRegistry dimensional converter chip (temp.c -> temp.f, zero JS formula!)
          const tagC = leaf("pure", { "@": "host/1", lang: "js", src: "return (i) => i.x === undefined ? {} : { out: i.x }" }, [port("x", "in", "any"), port("out", "out", "num", "temp.c")], []);
          const asF = leaf("pure", { "@": "host/1", lang: "js", src: "return (i) => i.x === undefined ? {} : { out: Math.round(i.x * 10) / 10 }" }, [port("x", "in", "num", "temp.f"), port("out", "out", "num", "temp.f")], []);
          const c2f = container(
            [port("c", "in", "any"), port("f", "out", "num", "temp.f")],
            graph({ tag: pane(this.store.putUnit(tagC)), f: pane(this.store.putUnit(asF)) }, [wire(["@in", "c"], ["tag", "x"]), wire(["tag", "out"], ["f", "x"]), wire(["f", "out"], ["@out", "f"])])
          );
          this.pendingSize = { w: 280, h: 108 };
          const roomF = this.addPane(this.store.putUnit(c2f), "chip", at(874, 236));
          if (roomF) {
            size(roomF, 280, 108);
            lbl(roomF, "room °F (frame)");
          }
          const heatOn = putFx("prev < target", ["prev", "target"], 506, 312, 220, 114, "heater on?", "bool");
          const tempCol = putFx('if c >= 23 then "#fb7185" else if c >= 19 then "#34d399" else "#60a5fa"', ["c"], 874, 360, 280, 132, "temp zone", "color");
          this.connect([prev, "out"], [ctrl, "prev"]);
          this.connect([pTarget, "out"], [ctrl, "target"]);
          this.connect([pPow, "out"], [ctrl, "power"]);
          this.connect([pAmb, "out"], [ctrl, "ambient"]);
          // Feedback loop: controller output feeds back into delay (`last`)!
          this.connect([ctrl, "out"], [prev, "x"]);
          this.connect([ctrl, "out"], [curve, "x"]);
          this.connect([ctrl, "out"], [roomF, "c"]);
          this.connect([prev, "out"], [heatOn, "prev"]);
          this.connect([pTarget, "out"], [heatOn, "target"]);
          this.connect([ctrl, "out"], [tempCol, "c"]);
          v.notes = [
            { x: 24, y: 12, w: 1080, title: "Stress Test: Real-Time Thermostat Feedback Loop (delay cycle + sparkline + Core °C→°F frame)", text: "Press `▶ run` (or `step` repeatedly) to watch the dashed blue feedback loop (`thermostat physics → state °C`) converge to `target °C`, plot live in `temp curve °C`, and convert °C→°F via Core FrameRegistry." }
          ];
          this.focus = ctrl;
        }
      });
    } finally {
      this.assembling = was;
    }
    this.safeTick();
    this.render();
    this.touch();
    this.say(`loaded ${meta.name} — every box is real content (undo takes it back)`, "ok");
  }
  /** Spawn a live non-gauge `scene/1` Core visual demo: sliders feed a pure JS unit producing SVG scene JSON (moving sigmaHash). */
  spawnSceneDemo() {
    if (this.levels.length !== 1) return this.say("return to the root room first", "no");
    if (this.view.suite) this.switchView("free");
    const vis = this.visible().map((o) => this.pv(o)).filter(Boolean);
    const baseY = vis.length ? Math.max(...vis.map((m) => m.y + m.h)) + 36 : 36;
    const baseX = 36;
    const rad = this.fromLibrary(STARTER.find((s) => s.id === "slider"), { x: baseX, y: baseY + 12, zone: "ground" }, 34, { min: 10, max: 52, step: 1 });
    const hue = this.fromLibrary(STARTER.find((s) => s.id === "slider"), { x: baseX, y: baseY + 146, zone: "ground" }, 38, { min: 0, max: 360, step: 5 });
    const src = `return (i) => {\n  const r = Number(i.r ?? 30);\n  const h = Number(i.hue ?? 38);\n  const c = "hsl(" + h + " 90% 62%)";\n  const c2 = "hsl(" + ((h + 150) % 360) + " 75% 58%)";\n  return {\n    out: {\n      "@": "scene/1", w: 260, h: 130, bg: "#14110f",\n      shapes: [\n        { t: "rect", x: 12, y: 12, w: 236, h: 106, rx: 10, fill: "none", stroke: "#46403b", strokeWidth: 1.5 },\n        { t: "circle", cx: 90, cy: 65, r: r, fill: c, opacity: 0.85 },\n        { t: "rect", x: 150, y: 65 - r * 0.6, w: r * 1.4, h: r * 1.2, rx: 8, fill: c2, opacity: 0.78 },\n        { t: "text", x: 130, y: 110, size: 10, anchor: "middle", fill: "#efedeb", text: "r=" + r + " · hue=" + h + "°" }\n      ]\n    }\n  };\n}`;
    const sceneUnit = leaf("pure", { "@": "host/1", lang: "js/sandbox-1", src }, [port("r", "in", "num"), port("hue", "in", "num"), port("out", "out", "any")], []);
    const uid = this.store.putUnit(sceneUnit);
    this.present.unitLabel[uid] = "scene";
    this.pendingSize = { w: 310, h: 210 };
    const sc = this.addPane(uid, "scene", { x: baseX + 270, y: baseY, zone: "ground" });
    if (rad) this.present.label[this.pathOf(rad)] = "radius";
    if (hue) this.present.label[this.pathOf(hue)] = "hue °";
    if (sc) {
      this.present.label[this.pathOf(sc)] = "scene/1 (content)";
      this.pv(sc).lens = "scene";
      this.pv(sc).fixed = true;
      if (rad) this.connect([rad, "out"], [sc, "r"]);
      if (hue) this.connect([hue, "out"], [sc, "hue"]);
      this.focus = sc;
    }
    this.safeTick();
    this.render();
    this.reveal();
    this.touch();
    this.say("spawned non-gauge scene/1 visual — dragging sliders changes Core sigmaHash; dragging the box does NOT", "ok");
  }
  baseAction(action) {
    if (action === "draft") {
      const o = this.empty();
      if (o) {
        this.focus = o;
        this.render();
        setTimeout(() => document.querySelector(`[data-scratch="${o}"]`)?.focus(), 20);
      }
    } else if (action === "pin-dock") {
      this.setDockPinned(!this.ui.dockPinned); this.noteGaugeMove("dock");
    } else if (action === "bgnote") {
      this.spawnInteractiveBgNote();
    } else if (action === "load-image") {
      document.getElementById("eidola-img-picker")?.click();
    } else if (action === "import-sheet") {
      document.getElementById("eidola-sheet-picker")?.click();
    } else if (action === "import-chip") {
      this.openImportChip();
    } else if (action === "connect") {
      this.openSuite("bridge");
    } else if (action === "press-layout") {
      this.pressFieldLayout();
    } else if (action === "vibemath") {
      this.openSuite("vibemath");
    } else if (action === "coremap") {
      this.openSuite("coremap");
    } else if (action === "formula") {
      this.openQuickBox({ initialMode: "formula" });
    } else if (action === "demos") {
      const btn = document.querySelector('#basebar [data-base="demos"]');
      const r = btn?.getBoundingClientRect();
      this.closeMenu();
      const el = document.createElement("div");
      el.className = "menu";
      el.innerHTML = `<div class="mh">visual pane systems &amp; labs</div>
        <button class="pri" data-d="explain"><span class="g">✦</span>Visual Concept Explainer (Waves · Bayes · Introns)</button>
        <button data-d="bag"><span class="g">◈</span>Hermione · NTDB Bag &amp; Vault</button>
        <button data-d="vibepress"><span class="g">⇪</span>Vibepress &amp; Universal Codec</button>
        <div class="sep"></div>
        <button data-d="formula"><span class="g">★</span>1. Formula Playground (a + x × y)</button>
        <button data-d="pricing"><span class="g">★</span>2. Pricing &amp; Margin Simulator</button>
        <button data-d="thermostat"><span class="g">★</span>3. Thermostat Loop (stress test)</button>
        <button data-d="scene"><span class="g">◐</span>4. Non-Gauge scene/1 Graphic</button>
        <div class="sep"></div>
        <button data-d="vibemath"><span class="g">∑</span>Open VibeMath Suite</button>
        <button data-d="coremap"><span class="g">◈</span>Open Core &amp; Harness Explorer</button>
        <div class="sep"></div>
        <button data-d="tour"><span class="g">◇</span>Classic Eidola Tour</button>
        <button data-d="chrome"><span class="g">◧</span>Chrome Extension Creator</button>`;
      el.addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b) return;
        this.closeMenu();
        if (b.dataset.d === "tour") this.tour();
        else if (b.dataset.d === "chrome") this.openCreator("chrome");
        else if (b.dataset.d === "scene") this.spawnSceneDemo();
        else if (["vibemath", "coremap", "explain", "bag", "vibepress"].includes(b.dataset.d)) this.openSuite(b.dataset.d);
        else this.openVisualDemo(b.dataset.d);
      });
      this.placeMenu(el, r ? r.left : 320, r ? r.top - 330 : 240);
    } else if (action === "demo-formula") this.openVisualDemo("formula");
    else if (action === "demo-pricing") this.openVisualDemo("pricing");
    else if (action === "demo-thermostat") this.openVisualDemo("thermostat");
    else if (action === "demo-scene") this.spawnSceneDemo();
    else if (action === "script") {
      const o = this.empty();
      if (o) this.openAuthor(o);
    } else if (action === "note") {
      const a = STARTER.find((x) => x.id === "note");
      const o = this.fromLibrary(a);
      if (o) this.startEdit(o);
    } else if (action === "library") this.toggleLib(true);
    else if (action === "kit") this.openKit();
    else if (action === "run") this.toggleRun();
    else if (action === "step") this.step();
    else if (action === "dump") this.dumpBox();
    else if (action === "polyglot") this.polyglotDemo();
    else if (action === "chrome") this.openCreator("chrome");
    else if (action === "home") this.openSuite("home");
    else if (action === "bench") {
      this.ensureBench();
      this.switchView("systems");
    } else if (action === "retry") {
      this.polyTicket = null;
      POLYGLOT.clear();
      this.safeTick();
      this.refresh();
    }
  }
  // ------------------------------------------------------------ authoring a leaf
  // The base gesture the whole thing exists for: a boundary you declare, powers you ask for,
  // and a body you write. Nothing consults a table.
  openAuthor(occ) {
    const target = occ ?? this.focus;
    if (!target) {
      this.say("focus a pane to give it a body", "no");
      return;
    }
    if (!this.el.author.classList.contains("on")) this.authorReturn = { view: this.view, horizon: this.view.horizon };
    this.authoring = target;
    const u = this.unitOf(target);
    const isLeaf = !!(u.body && u.body["@"] === "host/1");
    this.draft = {
      cls: isLeaf ? u.cls : "pure",
      ports: u.ports.length ? u.ports.map((p) => [p.name, p.dir, p.shape]) : [["a", "in", "num"], ["out", "out", "num"]],
      language: languageOf(u.body) ?? "js",
      powers: [...u.powers],
      src: isLeaf && u.body && u.body["@"] === "host/1" ? u.body.src : "return (i, ctx) => ({ out: (i.a || 0) })"
    };
    this.el.author.classList.add("on");
    if (this.view.horizon < 0.5) {
      this.view.horizon = 0.62;
      this.layout();
    }
    this.renderAuthor();
  }
  closeAuthor() {
    this.el.author.classList.remove("on");
    this.authoring = null;
    if (this.authorReturn?.view === this.view && this.authorReturn.horizon < 0.5 && this.view.horizon === 0.62) {
      this.view.horizon = this.authorReturn.horizon;
      this.layout();
    }
    this.authorReturn = null;
    this.el.omni.focus();
  }
  renderAuthor() {
    const d = this.draft;
    if (!d || !this.authoring) return;
    const occ = this.authoring;
    const POWERS = ["mem:r", "mem:w", "emit", "world"];
    const CLASSES = [
      ["pure", "computes from its inputs"],
      ["source", "where novelty enters"],
      ["delay", "remembers across ticks"],
      ["effect", "touches the world"]
    ];
    const SHAPES2 = ["num", "str", "bool", "list", "any"];
    this.el.authorBody.innerHTML = `
    <div class="ah"><span>give <b>${esc5(this.nameOf(occ))}</b> a body</span>
      <span><button data-run="1">declare \u2318\u23CE</button><button data-close="1">close \u238B</button></span></div>
    <div class="acols">
      <div class="acol">
        <h4>start from <em>a template \u2014 nothing changes until you declare</em></h4>
        <div class="chips tpls">${TEMPLATES.map((t) => `<button data-tpl="${t.id}" title="${esc5(t.why)}">${esc5(t.label)}</button>`).join("")}</div>
        <h4>class <em>the one thing the core cares about</em></h4>
        <div class="seg vert">${CLASSES.map(([c, why]) => `<button data-cls="${c}" class="${d.cls === c ? "on" : ""}">${c}<small>${why}</small></button>`).join("")}</div>
        <h4>powers <em>asked for, never assumed</em></h4>
        <div class="chips">${POWERS.map((p) => `<button data-pow="${p}" class="${d.powers.includes(p) ? "on" : ""}">${p}</button>`).join("")}</div>
        <div class="anote">A body receives only what is declared here. Ask for nothing and <code>ctx</code> has nothing on it.</div>
        <h4>boundary <em>any number, in or out</em></h4>
        <div class="ports">${d.ports.map((p, i) => `
          <div class="pedit">
            <input data-pi="${i}" data-f="name" value="${esc5(p[0])}"/>
            <select data-pi="${i}" data-f="dir">
              <option value="in"${p[1] === "in" ? " selected" : ""}>in</option>
              <option value="out"${p[1] === "out" ? " selected" : ""}>out</option>
            </select>
            <select data-pi="${i}" data-f="shape">
              ${SHAPES2.map((sh) => `<option${p[2] === sh ? " selected" : ""}>${sh}</option>`).join("")}
            </select>
            <button data-rm="${i}">\u2715</button>
          </div>`).join("")}</div>
        <button class="addport" data-addport="1">+ a port</button>
      </div>
      <div class="acol">
        <h4>language <em>runtime + source are content, not a display setting</em></h4>
        <select id="a-lang" aria-label="Script language">${Object.keys(LANGS).map((k) => `<option value="${k}"${d.language === k ? " selected" : ""}>${esc5(LANGS[k].label)}</option>`).join("")}</select>
        <h4>body <em>${esc5(d.language)} \u2014 its source is its identity</em></h4>
        <textarea id="a-src" spellcheck="false">${esc5(d.src)}</textarea>
        <div class="anote">${d.language === "js" ? `Return a function <code>(in, ctx) =&gt; ({ out: \u2026 })</code>, or an object <code>{ cook, read, write, act }</code>. A delay needs read/write; an effect needs act.` : d.language === "python" ? `Define <code>main(i)</code>; return a dictionary keyed by output port. Input values: <code>i.get("a", 0)</code>.` : `Return a hash keyed by output port: <code>{"out" =&gt; i["a"]}</code>. Inputs live in <code>i</code>.`}</div>
        ${d.language !== "js" ? `<div class="anote">Pinned WASM runtime, downloaded on first use. Pure JSON in/out; no imports, clock, network or files. No powers. Restricted, reviewed code only \u2014 not a hostile-code sandbox. Root field execution only.</div>` : ""}
        <div class="aerr" id="a-err"></div>
      </div>
    </div>`;
    this.el.authorBody.onclick = (ev) => {
      const b = ev.target.closest("button");
      if (!b) return;
      if (b.dataset.close) return this.closeAuthor();
      if (b.dataset.run) return this.applyAuthor();
      if (b.dataset.tpl) {
        const t = TEMPLATES.find((x) => x.id === b.dataset.tpl);
        if (!t) return;
        d.language = "js";
        d.cls = t.cls;
        d.powers = [...t.powers];
        d.ports = t.ports.map((p) => [...p]);
        d.src = t.src;
        return this.renderAuthor();
      }
      if (b.dataset.cls) {
        d.cls = b.dataset.cls;
        return this.renderAuthor();
      }
      if (b.dataset.pow) {
        const p = b.dataset.pow;
        d.powers = d.powers.includes(p) ? d.powers.filter((x) => x !== p) : [...d.powers, p];
        return this.renderAuthor();
      }
      if (b.dataset.addport) {
        d.ports.push([`p${d.ports.length + 1}`, "in", "any"]);
        return this.renderAuthor();
      }
      if (b.dataset.rm) {
        d.ports.splice(Number(b.dataset.rm), 1);
        return this.renderAuthor();
      }
    };
    const sync = (e) => {
      const t = e.target;
      const i = Number(t.dataset.pi);
      if (Number.isNaN(i) || !d.ports[i]) return;
      const f = t.dataset.f;
      if (f === "name") d.ports[i][0] = t.value.replace(/[^A-Za-z0-9_.-]/g, "") || `p${i + 1}`;
      if (f === "dir") d.ports[i][1] = t.value;
      if (f === "shape") d.ports[i][2] = t.value;
    };
    this.el.authorBody.oninput = sync;
    this.el.authorBody.onchange = (e) => {
      const t = e.target;
      if (t.id === "a-lang") {
        const next = t.value;
        if (d.src !== LANGS[d.language].sample && !window.confirm("Changing language replaces this editor with a starter script. Continue?")) {
          t.value = d.language;
          return;
        }
        d.language = next;
        d.src = LANGS[next].sample;
        if (next !== "js") {
          d.cls = "pure";
          d.powers = [];
        }
        this.renderAuthor();
        return;
      }
      sync(e);
    };
    const src = this.el.authorBody.querySelector("#a-src");
    src.addEventListener("input", () => {
      d.src = src.value;
    });
    src.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        this.applyAuthor();
      } else if (e.key === "Escape") {
        e.preventDefault();
        this.closeAuthor();
      } else if (e.key === "Tab") {
        e.preventDefault();
        const a = src.selectionStart;
        src.value = src.value.slice(0, a) + "  " + src.value.slice(src.selectionEnd);
        src.selectionStart = src.selectionEnd = a + 2;
        d.src = src.value;
      }
    });
  }
  /** freeze it: a new unit, hashed over exactly what you wrote */
  applyAuthor() {
    const d = this.draft, occ = this.authoring;
    if (!d || !occ) return;
    const err = this.el.authorBody.querySelector("#a-err");
    const fail = (m) => {
      if (err) err.textContent = m;
      this.say(m, "no");
    };
    const names = d.ports.map((p) => p[0]);
    if (!d.ports.length) return fail("declare at least one port");
    if (new Set(names).size !== names.length) return fail("two ports share a name");
    if (d.cls !== "effect" && !d.ports.some((p) => p[1] === "out"))
      return fail(`a ${d.cls} node needs at least one out port`);
    if (d.language !== "js" && this.level.kind !== "root") return fail("declare language boxes in the root field for now");
    const u = leaf(
      d.cls,
      { "@": "host/1", lang: LANGS[d.language].lang, src: d.src },
      d.ports.map(([nm, dir, sh]) => port(nm, dir, sh)),
      d.powers
    );
    try {
      this.levels[0].engine.host.resolve(u.body, u);
    } catch (e) {
      return fail(e.message);
    }
    const id2 = this.store.putUnit(u);
    const needsMem = d.powers.some((p) => p.startsWith("mem:"));
    const ok = this.edit((g) => graph({
      ...g.panes,
      [occ]: { ...g.panes[occ], unit: id2, mem: needsMem ? g.panes[occ].mem ?? this.memFor(occ) : g.panes[occ].mem }
    }, g.wires), `${this.nameOf(occ)} declared \xB7 ${d.cls} \xB7 ${d.ports.length} ports`);
    if (!ok) return;
    this.present.kind[this.pathOf(occ)] = d.cls === "source" ? "number" : "authored";
    this.present.mine[id2] = { name: this.nameOf(occ), note: `${d.cls} \xB7 ${names.join(" ")}` };
    this.present.unitLabel[id2] = this.present.label[this.pathOf(occ)] ?? this.kindOf(occ);
    if (err) err.textContent = "";
    this.closeAuthor();
    this.safeTick();
    this.render();
    this.touch();
  }
  // ------------------------------------------------------------ library (calm full-height overlay)
  toggleLib(force) {
    const on = force ?? !this.el.lib.classList.contains("on");
    this.el.lib.classList.toggle("on", on);
    this.el.libBtn.classList.toggle("on", on);
    if (on) this.renderLib();
    else this.el.omni.focus();
  }
  renderLib() {
    const tab = this.libTab === "cx" ? "cx-chrome" : this.libTab;
    const wings = [...WINGS.slice(0, WINGS.length - 3), { id: "cx-chrome", name: "chrome ext", glyph: "\u25E7", note: "the Chrome extension builder's basics: files, manifest, check, bundle, export", kind: "creator" }, ...WINGS.slice(WINGS.length - 3)];
    const wing = wings.find((w) => w.id === tab) ?? wings[0];
    const q = this.libQ.trim();
    const card = (a) => {
      const ins = a.ports.filter((p) => p[1] === "in").length, outs = a.ports.length - ins;
      return {
        id: a.id,
        name: a.name,
        group: a.group,
        cls: a.cls,
        note: a.note,
        ins,
        outs,
        chip: !!a.inside,
        text: `${a.id} ${a.name} ${a.group} ${a.cls} ${a.note} ${a.ports.map((p) => p[0]).join(" ")}`.toLowerCase()
      };
    };
    const wingOf = (g) => wings.find((w) => w.groups?.includes(g));
    const cards = STARTER.map(card);
    const sortCards = (cs) => this.libSort === "az" ? [...cs].sort((a, b) => a.name.localeCompare(b.name)) : this.libSort === "class" ? [...cs].sort((a, b) => a.cls.localeCompare(b.cls) || a.name.localeCompare(b.name)) : cs;
    const cardHtml = (c) => `<button class="lcard sm" data-add="${esc5(c.id)}" title="${esc5(c.note)}"><span class="lg">${esc5(c.chip ? "\u25A3" : CLS_GLYPH[c.cls] ?? "\xB7")}</span><b>${esc5(c.name)}</b><small>${esc5(c.chip ? "chip" : c.cls)} \xB7 ${c.ins} in \xB7 ${c.outs} out</small><span class="li" data-info="${esc5(c.id)}" title="open the card">\u24D8</span></button>`;
    const unitsBody = (cs, grouped) => {
      if (!cs.length) return `<div class="anote">Nothing matches \u201C${esc5(q)}\u201D.</div>`;
      if (!grouped || this.libSort !== "wing") return `<div class="lgrid sm">${sortCards(cs).map(cardHtml).join("")}</div>`;
      const byWing = /* @__PURE__ */ new Map();
      for (const c of cs) {
        const w = wingOf(c.group)?.name ?? c.group;
        byWing.set(w, [...byWing.get(w) ?? [], c]);
      }
      return [...byWing.entries()].map(([w, list2]) => `<h4>${esc5(w)} <em>${list2.length}</em></h4><div class="lgrid sm">${list2.map(cardHtml).join("")}</div>`).join("");
    };
    const info = this.libInfo ? STARTER.find((a) => a.id === this.libInfo) : null;
    const infoHtml = info ? `<div class="linfo"><div class="lih"><b>${esc5(info.name)}</b><code>${esc5(info.id)}</code><span>${esc5(info.inside ? "chip" : info.cls)}</span>${info.powers.length ? `<span>powers ${esc5(info.powers.join(" "))}</span>` : ""}<span class="sp"></span><button data-add="${esc5(info.id)}" class="pri">place it</button><button data-info-close="1">close</button></div>
    <p>${esc5(info.note)}</p><div class="lports">${info.ports.map((p) => `<span class="${p[1]}">${esc5(p[0])}<i>${esc5(p[2])}</i></span>`).join("")}</div>
    ${info.src ? `<pre>${esc5(info.src.split("\n").slice(0, 14).join("\n"))}${info.src.split("\n").length > 14 ? "\n\u2026" : ""}</pre>` : `<div class="anote">a chip of library units \u2014 place it and look through it</div>`}</div>` : "";
    const mine = Object.entries(this.present.mine);
    const savedLib = listMyLib();
    let body = "";
    if (q) {
      const hits = cards.filter((c) => matches(c, q));
      const cxHits = CX_WING.filter((c) => `${c.id} ${c.name} ${c.note}`.toLowerCase().includes(q.toLowerCase()));
      const myHits = savedLib.filter((it) => `${it.name} ${it.shelf} ${it.note} ${it.cls}`.toLowerCase().includes(q.toLowerCase()));
      body = unitsBody(hits, true) +
        (myHits.length ? `<h4>★ my library <em>${myHits.length}</em></h4><div class="lgrid sm">${myHits.map((it) => `<button class="lcard sm" data-mylib-place="${esc5(it.id)}" title="${esc5(it.note || it.shelf)}"><span class="lg">★</span><b>${esc5(it.name)}</b><small>${esc5(it.shelf)} · ${esc5(it.cls)}</small></button>`).join("")}</div>` : "") +
        (cxHits.length ? `<h4>chrome ext <em>${cxHits.length}</em></h4><div class="lgrid sm">${cxHits.map((c) => `<button class="lcard sm" data-cxadd="${esc5(c.id)}" title="${esc5(c.note)}"><span class="lg">${esc5(CLS_GLYPH[c.cls] ?? "\xB7")}</span><b>${esc5(c.name)}</b><small>${esc5(c.cls)}</small></button>`).join("")}</div>` : "");
    } else if (wing.kind === "all") body = unitsBody(cards, true);
    else if (wing.groups) body = unitsBody(cards.filter((c) => wing.groups.includes(c.group)), false);
    else if (wing.kind === "lang") body = `<div class="lgrid">${Object.keys(LANGS).map((k) => `<button class="lcard" data-lang="${k}"><b>${k === "js" ? "JavaScript" : k === "python" ? "Python" : "Ruby"} box</b><small>${esc5(LANGS[k].label)}</small><span class="lnote">${k === "js" ? "runs in the page; any class" : "pure only \xB7 JSON in, JSON out \xB7 its own worker, loaded on first use"}</span></button>`).join("")}
      <button class="lcard" data-base-act="polyglot"><b>Python \u2192 Ruby \u2192 display</b><small>an example, built as ordinary boxes</small><span class="lnote">three boxes on the field, wired</span></button></div>`;
    else if (wing.kind === "creator") body = `<div class="anote" style="margin-top:0">The Chrome extension builder's own shelf. <button class="tourlink" data-creator="chrome">${this.present.views["cx-chrome"] ? "open the builder" : "build one \u2014 a starting extension"}</button></div>
      <div class="lgrid sm">${CX_WING.map((c) => `<button class="lcard sm" data-cxadd="${esc5(c.id)}" title="${esc5(c.note)}"><span class="lg">${esc5(c.chip ? "\u25A3" : CLS_GLYPH[c.cls] ?? "\xB7")}</span><b>${esc5(c.name)}</b><small>${esc5(c.chip ? "chip" : c.cls)}</small></button>`).join("")}</div>`;
    else if (wing.kind === "mine") {
      const byShelf = new Map();
      for (const it of savedLib) {
        const sh = it.shelf || "Favorites";
        byShelf.set(sh, [...(byShelf.get(sh) || []), it]);
      }
      const toolsBar = `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px">
        ${this.focus && this.graph.panes[this.focus] ? `<button class="tourlink" data-mylib-savefocus="1" style="border:1px solid var(--edge-lit);padding:3px 10px;border-radius:6px;color:var(--amber)">★ Save focused '${esc5(this.nameOf(this.focus))}' to My Library…</button>` : ""}
        <button data-mylib-export="1" style="border:1px solid var(--edge);padding:3px 10px;border-radius:6px;color:var(--ink2)">⇩ Export My Library (.json)</button>
        <button data-mylib-import="1" style="border:1px solid var(--edge);padding:3px 10px;border-radius:6px;color:var(--ink2)">⇧ Import (.json)</button>
      </div>`;
      const savedHtml = [...byShelf.entries()].map(([sh, list2]) =>
        `<h4>★ ${esc5(sh)} <em>${list2.length}</em></h4><div class="lgrid">${list2.map((it) =>
          `<div class="lcard suitecard"><b>★ ${esc5(it.name)}</b><small>${esc5(it.cls)} · ${(it.ports || []).filter((p) => p.dir === "in").length} in · ${(it.ports || []).filter((p) => p.dir === "out").length} out${it.presetValue !== void 0 || it.presetConfig !== void 0 ? " · preset saved" : ""}</small><span class="lnote">${esc5(it.note || "Self-contained Merkle closure — survives reset")}</span>
            <span class="srow"><button data-mylib-place="${esc5(it.id)}">+ place here</button><button data-mylib-newinst="${esc5(it.id)}">+ new instance</button><button data-mylib-bazaar="${esc5(it.id)}" title="Export self-booting offline Bazaar .html recipe">⬡ .html</button><button data-mylib-del="${esc5(it.id)}" style="color:var(--no)">✕</button></span></div>`
        ).join("")}</div>`
      ).join("");
      const sessionMineHtml = mine.length
        ? `<h4>declared in this room <em>${mine.length}</em></h4><div class="lgrid sm">${mine.map(([id2, m]) => `<button class="lcard sm" data-mine="${esc5(id2)}"><b>${esc5(m.name)}</b><small>${esc5(m.note)}</small></button>`).join("")}</div>`
        : "";
      body = toolsBar + (savedHtml || sessionMineHtml ? savedHtml + sessionMineHtml : `<div class="anote">Nothing saved yet. Right-click any pane, formula, image, or wrapped chip on the field and choose <b>★ save to my library…</b> (or declare a box in <b>author</b>). Items saved to ★ My Library keep their full Merkle closure across resets!</div>`);
    }
    else if (wing.kind === "guide") body = `<div class="gguide">${GUIDE.map(([h, t]) => `<div class="gitem"><h5>${esc5(h)}</h5><p>${esc5(t)}</p></div>`).join("")}</div>`;
    else if (wing.kind === "suites") body = `<div class="anote" style="margin-top:0">A suite is an app that lives <i>in</i> this room: its parts are ordinary panes, units and wires you can open, rewrite and re-wire on the field \u2014 so it is content, not a separate page. A creator view is a field laid out for making one kind of thing.</div>
         <div class="lgrid"><div class="lcard suitecard"><b>\u25E7 Chrome extension builder</b><small>a creator view</small><span class="lnote">Background worker, content script, popup and options as boxes; the manifest as content; a check that flags undeclared permissions and missing files; export to a folder you can load unpacked.</span><span class="srow"><button data-creator="chrome">${this.present.views["cx-chrome"] ? "open" : "build one"}</button></span></div>
         <div class="lcard suitecard"><b>\u25C7 ${esc5(KIT.name)}</b><small>${this.kitOn ? "on \u2014 its frame is showing" : "a starting package over this room"}</small><span class="lnote">An open field with a row of primes, and tabs for a feed, a board and a place to make things. It is a frame and a few suites over the room you already have \u2014 turn it off with <code>kit off</code>; whatever it made stays.</span>
             <span class="srow"><button data-kit="1">${this.kitOn ? "show" : "turn on"}</button>${this.kitOn ? `<button data-kit-off="1">turn off</button>` : ""}</span></div>${SUITES.map((s) => {
      const path = s.chipPath(this.rootGraph(), this.store);
      const inst = s.installed(this.rootGraph(), this.store);
      return `<div class="lcard suitecard"><b>${esc5(s.glyph)} ${esc5(s.name)}</b><small>${path ? `in this workspace \xB7 ${esc5(path)}` : inst ? "a place to work \u2014 it adds nothing until you use it" : "not in this workspace yet"}</small><span class="lnote">${esc5(s.blurb)}</span>
             <span class="srow"><button data-suite-open="${esc5(s.id)}">${path || inst ? "open" : "install &amp; open"}</button>${path ? `<button data-suite-workshop="${esc5(s.id)}">open the chip</button>` : ""}</span></div>`;
    }).join("")}</div>`;
    const count = (w) => w.kind === "all" ? STARTER.length : w.groups ? STARTER.filter((a) => w.groups.includes(a.group)).length : w.kind === "creator" ? CX_WING.length : w.kind === "mine" ? (savedLib.length + mine.length) : w.kind === "lang" ? 3 : w.kind === "suites" ? SUITES.length + 2 : "";
    this.el.libBody.innerHTML = `
    <div class="ah"><span>LIBRARY</span>
      <span class="lib-tools"><input id="lib-q" placeholder="\u2315 search every shelf \u2014 name, port, what it does" value="${esc5(this.libQ)}" spellcheck="false" autocomplete="off"/>
        <select id="lib-sort" title="sort"><option value="wing"${this.libSort === "wing" ? " selected" : ""}>by wing</option><option value="az"${this.libSort === "az" ? " selected" : ""}>a\u2013z</option><option value="class"${this.libSort === "class" ? " selected" : ""}>by class</option></select>
        <button data-close="1">close \u238B</button></span></div>
    <div class="lib-split"><nav class="lib-wings">${wings.map((w) => `<button data-tab="${esc5(w.id)}" class="${w.id === wing.id && !q ? "on" : ""}" title="${esc5(w.note)}"><span class="wg">${esc5(w.glyph)}</span>${esc5(w.name)}<em>${count(w)}</em></button>`).join("")}</nav>
    <div class="lib-main">${q ? `<div class="anote" style="margin-top:0">results for \u201C${esc5(q)}\u201D across every shelf</div>` : `<div class="anote" style="margin-top:0">${esc5(wing.note)}${wing.kind === "all" || wing.groups ? " \xB7 click a card to place it, \u24D8 to open it" : ""}</div>`}${infoHtml}${body}</div></div>`;
    const qi = this.el.libBody.querySelector("#lib-q");
    qi.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Escape") {
        if (qi.value) {
          qi.value = "";
          this.libQ = "";
          this.renderLib();
        } else this.toggleLib(false);
      }
    });
    qi.addEventListener("input", () => {
      this.libQ = qi.value;
      const pos = qi.selectionStart;
      this.renderLib();
      const n = this.el.libBody.querySelector("#lib-q");
      n.focus();
      n.setSelectionRange(pos, pos);
    });
    this.el.libBody.querySelector("#lib-sort").addEventListener("change", (e) => {
      this.libSort = e.target.value;
      this.renderLib();
    });
    this.el.libBody.onclick = (ev) => {
      const tgt = ev.target;
      const inf = tgt.closest("[data-info]");
      if (inf) {
        ev.stopPropagation();
        this.libInfo = inf.dataset.info;
        this.renderLib();
        this.el.libBody.querySelector(".linfo")?.scrollIntoView({ block: "nearest" });
        return;
      }
      const b = tgt.closest("button");
      if (!b) return;
      if (b.dataset.close) return this.toggleLib(false);
      if (b.dataset.infoClose) {
        this.libInfo = null;
        return this.renderLib();
      }
      if (b.dataset.tab) {
        this.libTab = b.dataset.tab;
        this.libQ = "";
        this.libInfo = null;
        return this.renderLib();
      }
      if (b.dataset.mylibSavefocus && this.focus) {
        this.toggleLib(false);
        return this.openSaveToMyLibModal(this.focus);
      }
      if (b.dataset.mylibPlace) {
        this.toggleLib(false);
        return this.placeMyLibItem(b.dataset.mylibPlace, false);
      }
      if (b.dataset.mylibNewinst) {
        this.toggleLib(false);
        return this.placeMyLibItem(b.dataset.mylibNewinst, true);
      }
      if (b.dataset.mylibBazaar) {
        const it = listMyLib().find((x) => x.id === b.dataset.mylibBazaar);
        if (it?.closure?.root && it?.closure?.units) {
          const scratch = new Store(new MemoryPersistence());
          const rootId = installClosureIntoStore(scratch, it.closure);
          const seam = derivedSeam(scratch, rootId);
          const badge = seamBadge(scratch, rootId);
          const p = pane(rootId, { ...(it.presetConfig !== void 0 ? { config: it.presetConfig } : {}) });
          const workspace = dumpWorkspace(scratch, graph({ chip: p }, []));
          const presetValues = it.presetValue !== void 0 && (it.ports || []).some((pr) => pr.dir === "in") ? { [(it.ports || []).find((pr) => pr.dir === "in").name]: it.presetValue } : void 0;
          const html = buildBazaarRecipeHtml({ "@": "eidola-chip/1", label: it.name, kind: it.kindHint, unitId: rootId, seam, badge, workspace, presetValues });
          const slug = (it.name || "chip").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "chip";
          const a = document.createElement("a");
          a.href = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
          a.download = `${slug}.eidola-recipe.html`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 2e3);
          this.say(`exported Bazaar recipe ${slug}.eidola-recipe.html`, "ok");
        }
        return;
      }
      if (b.dataset.mylibDel) {
        removeMyLibItem(b.dataset.mylibDel);
        return this.renderLib();
      }
      if (b.dataset.mylibExport) {
        const blob = new Blob([exportMyLibJson()], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "eidola-my-library.json";
        a.click();
        return;
      }
      if (b.dataset.mylibImport) {
        const inp = document.createElement("input");
        inp.type = "file";
        inp.accept = ".json";
        inp.onchange = async () => {
          const f = inp.files?.[0];
          if (!f) return;
          try {
            const { added } = importMyLibJson(await f.text());
            this.say(`imported ${added} item${added === 1 ? "" : "s"} into ★ My Library`, "ok");
            this.renderLib();
          } catch (e) {
            this.say(`import failed: ${e?.message || e}`, "no");
          }
        };
        inp.click();
        return;
      }
      if (b.dataset.creator) return this.openCreator(b.dataset.creator);
      if (b.dataset.baseAct === "polyglot") {
        this.toggleLib(false);
        return this.polyglotDemo();
      }
      if (b.dataset.lang) {
        this.toggleLib(false);
        const o = this.empty();
        if (!o) return;
        this.openAuthor(o);
        const lang = b.dataset.lang;
        if (this.draft && lang !== "js") {
          this.draft.language = lang;
          this.draft.src = LANGS[lang].sample;
          this.draft.cls = "pure";
          this.draft.powers = [];
          this.renderAuthor();
        }
        return;
      }
      if (b.dataset.cxadd) {
        const it = CX_WING.find((c) => c.id === b.dataset.cxadd);
        if (!it) return;
        this.toggleLib(false);
        if (it.chip === "popup") {
          const o2 = this.addPane(popupChip(this.store), "chip");
          if (o2) {
            this.present.label[this.pathOf(o2)] = "popup";
            this.safeTick();
            this.render();
          }
          return;
        }
        const o = this.fromLibrary(cxUnit(it.lib), void 0, void 0, it.config);
        if (o && it.config && isMap(it.config)) this.present.label[this.pathOf(o)] = String(it.config.path ?? it.name);
        if (o && this.view.branch) this.view.branch[this.pathOf(o)] = it.lib === "cxfile" || it.chip ? "files" : "manifest";
        this.render();
        return;
      }
      if (b.dataset.suiteOpen) return this.openSuite(b.dataset.suiteOpen);
      if (b.dataset.kit) return this.openKit();
      if (b.dataset.kitOff) return this.closeKit();
      if (b.dataset.suiteWorkshop) {
        this.toggleLib(false);
        this.run(`workshop ${b.dataset.suiteWorkshop}`);
        return;
      }
      if (b.dataset.add) {
        const a = STARTER.find((x) => x.id === b.dataset.add);
        if (!a) return;
        this.toggleLib(false);
        const o = this.fromLibrary(a);
        if (o && (a.id === "number" || a.id === "text")) this.startEdit(o);
        return;
      }
      if (b.dataset.mine) {
        this.toggleLib(false);
        const o = this.addPane(b.dataset.mine, "authored");
        if (o) {
          this.safeTick();
          this.render();
        }
      }
    };
  }
  // ------------------------------------------------------------ inspector — the manifest
  // Three groups, and the grouping is the lesson: what cannot change (identity is content),
  // what moves the hash, and what is only a way of looking. A prim's ports are fixed because
  // its boundary *is* its op; a prior's ports are whatever crosses it, so you change them by
  // going inside.
  toggleInsp(force) {
    const on = force ?? !this.el.insp.classList.contains("on");
    this.el.insp.classList.toggle("on", on);
    this.el.inspBtn.classList.toggle("on", on);
    if (on) this.renderInsp();
    else this.el.omni.focus();
  }
  renderInsp() {
    if (!this.el.insp.classList.contains("on")) return;
    const occ = this.focus;
    if (!occ || !this.graph.panes[occ]) {
      this.el.inspBody.innerHTML = `<div class="ih"><div class="t"><b>Inspector</b></div>
      <button type="button" data-close="1">close ⎋</button></div>
      <div class="insp-card"><div class="note">Click any pane on the field (or use arrow keys) to inspect its seam, live output, lenses, ports, immutable hash, and gauge layout.</div></div>`;
      this.bindInsp();
      return;
    }
    const u = this.unitOf(occ), p = this.graph.panes[occ], m = this.pv(occ);
    const path = this.pathOf(occ), kind2 = this.kindOf(occ);
    const [th, ts] = toneOf(p.unit);
    const isPrim = !!(u.body && u.body["@"] === "host/1");
    const isFx = extractFormulaSource(u) !== null;
    const isDraft = this.isDraftPane(occ);
    const isScratch = this.isScratchDraft(occ);
    const inside = u.graph ? Object.keys(u.graph.panes).length : 0;
    const badge = isDraft ? { label: isScratch ? "draft · undeclared writable" : "draft · provisional", tier: "draft" } : seamBadge(this.store, p.unit);
    const pillCls = isDraft ? "draft" : /bridge|ext|net/i.test(badge.label) ? "ext" : /worker|safe|py|rb/i.test(badge.label) ? "worker" : "core";
    const outV = this.outValue(occ);
    const curLens = m?.lens ?? "auto";
    const lenses = ["auto", "big", "num", "bar", "spark", "color", "bool", "rows", "grid", "image", "scene", "json"];
    const portRow = (pr) => {
      const frameTag = pr.frame ? `<span class="pf">${esc5(pr.frame)}</span>` : "";
      if (pr.dir === "out") {
        const outs = this.graph.wires.filter((w2) => w2.from[0] === occ && w2.from[1] === pr.name);
        const lv = this.outValue(occ, pr.name);
        return `<div class="insp-port-row out" data-from="${esc5(pr.name)}"><span class="pn">${esc5(pr.name)}</span>
        <span class="ps">${esc5(pr.shape)}</span>${frameTag}
        ${lv !== void 0 ? `<span class="pv" title="${esc5(short(lv))}">${esc5(short(lv, 0))}</span>` : ""}
        <span class="pw ${outs.length ? "on" : "off"}">${outs.length ? "→ " + esc5(outs.map((w2) => this.nameOf(w2.to[0])).join(", ")) : "—"}</span></div>`;
      }
      const w = this.wireInto(occ, pr.name);
      return `<div class="insp-port-row" data-to="${esc5(pr.name)}" title="click to route something in"><span class="pn">${esc5(pr.name)}</span>
      <span class="ps">${esc5(pr.shape)}</span>${frameTag}
      <span class="pw ${w ? "on" : "off"}">${w ? `${esc5(this.nameOf(w.from[0]))} → <button type="button" class="px" data-unwire="${esc5(pr.name)}" title="disconnect wire">✕</button>` : "absent"}</span></div>`;
    };
    const memCount = p.mem ? this.store.persist.readMem(this.levels[0].engine.memAddress(path, p.mem) ?? "").length : 0;
    this.el.inspBody.innerHTML = `
    <div class="ih" style="--tone:${th};--tone-s:${ts}%">
      <div class="t"><span class="tag">${esc5(occ)}</span><b>${esc5(this.present.label[path] ?? kind2)}</b></div>
      <button type="button" data-close="1">close ⎋</button>
    </div>
    <div class="insp-seam">
      <span class="insp-pill ${pillCls}">${esc5(badge.label)}</span>
      <span class="insp-pill">${esc5(u.cls)}</span>
      ${u.powers.length ? `<span class="insp-pill">${esc5(u.powers.join(" · "))}</span>` : ""}
    </div>
    ${outV !== void 0 ? `<div class="insp-val">${renderLens(curLens, outV)}</div>` : ""}
    <div class="insp-lenses">${lenses.map((L2) => `<button type="button" data-ilens="${L2}" class="${curLens === L2 ? "on" : ""}">${L2}</button>`).join("")}</div>

    <div class="insp-card id"><h4>ports &amp; wires <em>${isPrim ? "declared boundary" : "crosses the wall"}</em></h4>
      ${inPorts(u).map(portRow).join("") || `<div class="note">no input ports</div>`}
      ${outPorts(u).map(portRow).join("") || `<div class="note">no output ports</div>`}
      <div class="note">${isScratch ? "Write anything freely inside this draft pane — Core validates only when you Declare." : isPrim ? "Click an input row to wire a source into it, or ✕ to snip a wire." : inside ? "Composite chip. Look through or go inside to edit its boundary." : "Empty container. Write inside or give it a body."}</div>
    </div>

    <div class="insp-card id"><h4>identity <em>fixed · content hash</em></h4>
      <div class="kv"><span>${isDraft ? "ticket" : "unit id"}</span><code${isDraft ? ' style="color:#a5b4fc"' : ` data-copy="${esc5(p.unit)}" title="click to copy full unit id"`}>${isDraft ? esc5(p.unit) : esc5(p.unit.slice(5, 19)) + "…"}</code></div>
      <div class="kv"><span>body</span><code>${isFx ? "formula · js-safe" : isPrim ? `${esc5(u.body.lang || "js")} · ${u.body.src.length} chars` : u.graph ? `graph · ${inside} inside` : u.body?.op ? esc5(u.body.op) : "empty"}</code></div>
      <div class="kv"><span>powers</span><code>${u.powers.join(" ") || "none (pure)"}</code></div>
    </div>

    <div class="insp-card content"><h4>content <em>moves the hash</em></h4>
      ${this.typedAs(occ) ? `<div class="kv"><span>journalled</span><code>${esc5(short(this.srcValues[path]))}</code></div>` : ""}
      <label class="kv" style="display:block;border:none"><span>config (JSON)</span>
        <input class="f" id="i-cfg" value="${esc5(JSON.stringify(p.config ?? null))}"/></label>
      <div class="kv"><span>pinned <em>alive unwatched</em></span>
        <div class="sw${p.pinned ? " on" : ""}" data-pin="1"></div></div>
      ${p.mem ? `<div class="kv"><span>memory log</span><code>${esc5(p.mem)} (${memCount} entries)</code></div>` : ""}
    </div>

    <div class="insp-card gauge"><h4>presentation <em>gauge · zero hash impact</em></h4>
      <label class="kv" style="display:block;border:none"><span>label</span>
        <input class="f" id="i-name" value="${esc5(this.present.label[path] ?? "")}" placeholder="${esc5(occ)}"/></label>
      <div class="kv"><span>instance / pos</span><code>inst ${m?.inst || 1} · ${m ? `${Math.round(m.x)}, ${Math.round(m.y)} · ${Math.round(m.w)}×${Math.round(m.h)}` : "—"}</code></div>
      <div class="kv"><span>zone / lens</span><code>${m?.zone ?? "—"} · ${esc5(curLens)}</code></div>
    </div>

    <div class="insp-acts">
      <button type="button" class="pri" data-act="savemylib">★ save to library</button>
      ${isDraft ? `<button type="button" class="pri" data-act="declare">${isScratch ? "declare &amp; check" : "declare chip"}</button>` : ""}
      ${isScratch ? `<button type="button" data-act="force">⚡ force declare</button>` : ""}
      ${isFx ? `<button type="button" class="pri" data-act="editfx">ƒx edit formula</button>` : ""}
      <button type="button" data-act="author">${isPrim ? "⌘ edit code" : "⌘ give body"}</button>
      <button type="button" data-act="focusmode">⤢ focus mode</button>
      <button type="button" data-act="dup">⧉ duplicate</button>
      ${this.levels.length === 1 ? `<button type="button" data-act="share">⤒ share chip</button>` : ""}
      ${u.cls === "container" && inside ? `<button type="button" data-act="look">◱ look through</button>` : ""}
      ${u.cls === "container" && !isScratch ? `<button type="button" data-act="descend">▣ go inside</button>` : ""}
      <button type="button" data-act="wrap">▣ wrap</button>
      <button type="button" data-act="fold">${m?.folded ? "unfold" : "fold"}</button>
      <button type="button" class="bad" data-act="del">⌫ delete</button>
    </div>`;
    this.bindInsp();
  }
  bindInsp() {
    const body = this.el.inspBody;
    body.onclick = (ev) => {
      const t = ev.target;
      if (t.closest("[data-close]")) return this.toggleInsp(false);
      const cp = t.closest("[data-copy]");
      if (cp) {
        try {
          void navigator.clipboard.writeText(cp.dataset.copy);
          this.echo("copied full unit id");
        } catch {
          this.echo(cp.dataset.copy);
        }
        return;
      }
      const occ = this.focus;
      if (!occ) return;
      const nm2 = this.nameOf(occ);
      const uw = t.closest("[data-unwire]");
      if (uw) {
        ev.stopPropagation();
        const pt = uw.dataset.unwire;
        this.edit((g) => graph(g.panes, g.wires.filter((w) => !(w.to[0] === occ && w.to[1] === pt))), `unwire ${nm2}.${pt}`);
        this.safeTick();
        this.render();
        return;
      }
      const il = t.closest("[data-ilens]");
      if (il) return this.setLens(nm2, il.dataset.ilens);
      if (t.closest("[data-pin]")) return this.pin([nm2]);
      const to = t.closest("[data-to]")?.dataset.to;
      if (to) {
        if (this.marked.size === 1 && !this.marked.has(occ)) {
          const src = this.endpoint([...this.marked][0], "out");
          if (src) return void this.connect(src, [occ, to]);
        }
        this.el.omni.focus();
        this.el.omni.value = ` > ${nm2}.${to}`;
        this.el.omni.setSelectionRange(0, 0);
        return this.say(`name a source, then enter — “… > ${nm2}.${to}”`, "wait");
      }
      const act = t.closest("[data-act]")?.dataset.act;
      switch (act) {
        case "savemylib":
          return this.openSaveToMyLibModal(occ);
        case "author":
          return this.openAuthor(occ);
        case "editfx":
          return this.openQuickBox({ editOcc: occ });
        case "declare":
          return this.declareChip([nm2]);
        case "force":
          return this.declareScratch(occ, true);
        case "focusmode":
          return this.openFocusMode(occ);
        case "dup":
          return this.duplicatePane(occ);
        case "share":
          return this.shareChip(occ);
        case "look":
          return this.look([nm2]);
        case "descend":
          return this.descend(nm2);
        case "wrap":
          return this.wrap([nm2]);
        case "fold":
          return this.fold([nm2]);
        case "del":
          return this.del([nm2]);
      }
    };
    const cfg = body.querySelector("#i-cfg");
    cfg?.addEventListener("change", () => {
      const occ = this.focus;
      if (!occ) return;
      let v;
      try {
        v = JSON.parse(cfg.value);
      } catch {
        return this.say("config must be JSON", "no");
      }
      this.edit((g) => graph({ ...g.panes, [occ]: { ...g.panes[occ], config: v } }, g.wires), `${this.nameOf(occ)} config`);
    });
    const nm = body.querySelector("#i-name");
    nm?.addEventListener("change", () => {
      const occ = this.focus;
      if (!occ) return;
      if (nm.value.trim()) this.rename(occ, nm.value.trim());
      else {
        delete this.present.label[this.pathOf(occ)];
        this.render();
      }
    });
    for (const el of [cfg, nm]) el?.addEventListener("keydown", (e) => e.stopPropagation());
  }
  // ------------------------------------------------------------ options — revamped full-overlay tabbed modal
  toggleOptions(force) {
    const on = force ?? !this.el.options.classList.contains("on");
    this.el.options.classList.toggle("on", on);
    this.el.gear.classList.toggle("on", on);
    if (on) this.renderOptions();
    else this.el.omni.focus();
  }
  renderOptions() {
    const o = this.present.opts;
    const tab = this.optTab || "surface";
    const sw = (k, on) => `<div class="sw${on ? " on" : ""}" data-opt="${k}"></div>`;
    const seg = (k, cur, vals, lbls = {}) => `<div class="seg">${vals.map((v) => `<button type="button" data-seg="${k}" data-v="${v}" class="${v === cur ? "on" : ""}">${esc5(lbls[v] ?? v)}</button>`).join("")}</div>`;
    const nav = [
      ["surface", "◐", "Surface & Dock"],
      ["editing", "✎", "Editing & Paste"],
      ["core", "◈", "Core & Engine"],
      ["models", "✦", "AI Models & Keys"],
      ["views", "▦", "Views & Suites"],
      ["workspace", "⇪", "Workspace"]
    ];
    const bgGrad = (b) => {
      const stops = (b.sky ?? []).map(([p, c]) => `${c} ${Math.round(p * 100)}%`).join(", ");
      return `linear-gradient(180deg, ${stops || "#24201e, #332e2b"})`;
    };
    const aiDesc = this.settings.describeFor("omnibar");
    let main = "";
    if (tab === "surface") {
      const wState = this.ui.welcome?.state ?? "open";
      const wireMode = this.view.lines?.none ? "off" : this.view.lines?.all ? "all" : "focus";
      main = `
        <div class="grp"><h3>Dock &amp; Welcome Card</h3>
          <div class="opt"><div>Lower dock bar<small>auto-folds to a slim pill at the bottom edge unless pinned open (saves ~74px of canvas height)</small></div>${seg("dock", this.ui.dockPinned ? "pinned" : "auto", ["auto", "pinned"], { auto: "auto-fold", pinned: "📌 pinned" })}</div>
          <div class="opt"><div>Welcome card<small>movable, resizable, minimizable, and dismissible on empty rooms</small></div>${seg("welcome", wState, ["open", "min", "closed"], { open: "show", min: "minimized", closed: "hidden" })}</div>
          <div class="opt"><div>Sky strip<small>open keeps the horizon split; folded gives maximum ground space</small></div>${seg("sky", this.ui.sky, ["open", "up", "down"], { open: "open", up: "fold up", down: "hidden" })}</div>
        </div>
        <div class="grp"><h3>Environment &amp; Canvas</h3>
          <div class="opt" style="flex-direction:column;align-items:stretch"><div>Background palette<small>procedurally painted gradient bands — zero image downloads</small></div><div class="bg-swatches" style="margin-top:6px">${BGS.map((b) => `<button type="button" class="bg-sw${o.bg === b.id ? " on" : ""}" data-seg="bg" data-v="${b.id}" style="background:${bgGrad(b)}">${esc5(b.name)}</button>`).join("")}</div></div>
          <div class="opt"><div>Default wires in this view<small>gauge only — never changes the graph hash</small></div>${seg("lines", wireMode, ["all", "focus", "off"])}</div>
          <div class="opt"><div>Snap while dragging<small>free placement is the default</small></div>${sw("snap", o.snap)}</div>
          <div class="opt"><div>Let idle panes recede<small>visual weight follows liveness — position stays still</small></div>${sw("recede", o.recede)}</div>
          <div class="opt"><div>Compute pulse motion<small>subtle pulse when a pane recomputes</small></div>${sw("motion", o.motion)}</div>
        </div>`;
    } else if (tab === "editing") {
      main = `
        <div class="grp"><h3>Omnibar &amp; Quick Box</h3>
          <div class="opt"><div>Suggest as I type<small>live completions for verbs, commands, and pane names</small></div>${sw("suggest", o.suggest)}</div>
          <div class="opt"><div>Smart Paste Anywhere<small>Paste a URL, JSON, CSV/TSV, image, number, informal formula (<code>a + x * y</code>), or note straight onto the field — even when the omnibar is focused &amp; empty.</small></div><span class="insp-pill core">active</span></div>
          <div class="opt"><div>Undeclared Writable Panes<small>New draft boxes let you write anything freely with zero errors while typing. Core checks only when you press <b>Declare</b>, and you can still <b>Force Declare</b> as raw sealed content.</small></div><button type="button" class="btn pri" data-act="new-draft">+ new draft box</button></div>
          <div class="opt"><div>Keyboard &amp; Hold-Keys<small>Customize tap shortcuts, hold-letter actions, and macros</small></div><button type="button" class="btn" data-act="keys">open keys…</button></div>
        </div>`;
    } else if (tab === "core") {
      const P = this.store.persist;
      main = `
        <div class="grp"><h3>Live Core Telemetry</h3>
          <div class="opt-stats">
            <div class="opt-stat"><b>${P.unitIds().length}</b><span>units</span></div>
            <div class="opt-stat"><b>${P.blobIds().length}</b><span>blobs</span></div>
            <div class="opt-stat"><b>${this.store.draftIds().length}</b><span>drafts</span></div>
            <div class="opt-stat"><b>${P.memAddrs().length}</b><span>mem logs</span></div>
          </div>
          <div class="opt"><div>Show the graph hash<small>the Law 8 observable that stays identical when you rearrange panes or fold panels</small></div>${seg("hash", o.hash, ["never", "systems", "always"], { systems: "workbench" })}</div>
          <div class="opt"><div>Tick rate (ms)<small>interval between ticks while running</small></div>${seg("rate", String(o.rate), ["80", "200", "500", "1000"])}</div>
          <div class="opt"><div>Core &amp; Harness Explorer<small>interactive architecture map, live tick pipeline, CVE-1 hasher, FrameRegistry tester, all 24 raw Core primitives &amp; non-gauge visual demo</small></div><button type="button" class="btn pri" data-act="open-coremap">◈ open explorer</button></div>
        </div>`;
    } else if (tab === "models") {
      main = `
        <div class="grp"><h3>Models, Keys &amp; Profiles</h3>
          <div class="opt"><div>Active omnibar model<small>${esc5(aiDesc.label)} (${esc5(aiDesc.mode)}) — keys stay strictly in this browser, never in a unit, config, hash, or chip export</small></div>
            <span style="display:flex;gap:6px"><button type="button" class="btn pri" data-act="models" id="o-models">Model Settings…</button><button type="button" class="btn bad" data-act="forget" id="o-forget">forget keys</button></span></div>
          <div class="opt"><div>AI Builder Guide (eidola-ai-guide/2)<small>inspect, copy, or download the exact contract models use to propose chips &amp; units</small></div><button type="button" class="btn" data-act="aiguide">view guide…</button></div>
          <div class="opt"><div>External Bridges &amp; MCP<small>connect local dev servers (/eidola/*), MCP Streamable HTTP tools, or authenticated REST APIs</small></div><button type="button" class="btn" data-act="open-bridge">⚡ open bridge</button></div>
        </div>`;
    } else if (tab === "views") {
      main = `
        <div class="grp"><h3>Views &amp; Suites</h3>
          <div class="opt"><div>Opens by default<small>which view you land in on reload</small></div>${seg("home", this.present.home, this.present.order.filter((x) => !PARKED_VIEWS.has(x)))}</div>
          <div class="opt"><div>This view shows every pane<small>like the workbench — nothing hidden</small></div>${sw("showsAll", this.view.showsAll)}</div>
          <div class="opt"><div>Quick jump to suites<small>every suite is a surface over the same Core room</small></div>
            <span style="display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end">
              <button type="button" class="btn" data-act="jump-home">⌂ Home</button>
              <button type="button" class="btn" data-act="open-vibemath">∑ VibeMath</button>
              <button type="button" class="btn" data-act="open-coremap">◈ Core</button>
              <button type="button" class="btn" data-act="open-bridge">⚡ Bridge</button>
              <button type="button" class="btn" data-act="open-bench">◫ Workbench</button>
            </span></div>
        </div>`;
    } else {
      main = `
        <div class="grp"><h3>Workspace &amp; Persistence</h3>
          <div class="opt"><div>Save / Load Workspace Dump<small>export the entire room (content + layout, zero API keys) or load a saved JSON dump</small></div><button type="button" class="btn pri" data-act="dump">save / load…</button></div>
          <div class="opt"><div>Import Shared Chip (.json)<small>inspect cryptographic seam badges in an isolated store before installing</small></div><button type="button" class="btn" data-act="import">import chip…</button></div>
          <div class="opt"><div>Reset Welcome Card<small>center and re-open the floating welcome window</small></div><button type="button" class="btn" data-act="reset-welcome">center &amp; show</button></div>
          <div class="opt"><div>Reset Room<small>discard all panes, wires, and memory logs to start completely empty</small></div><button type="button" class="btn bad" data-act="reset-room">reset room…</button></div>
        </div>`;
    }
    this.el.optionsBody.innerHTML = `
      <div class="opt-hd"><h2>⚙ OPTIONS &amp; SETTINGS</h2><button type="button" data-close="1">close ⎋</button></div>
      <div class="opt-body">
        <nav class="opt-nav">${nav.map(([id2, g, lbl]) => `<button type="button" data-otab="${id2}" class="${tab === id2 ? "on" : ""}"><span>${g}</span><span>${esc5(lbl)}</span></button>`).join("")}</nav>
        <div class="opt-main">${main}</div>
      </div>`;
    this.el.optionsBody.onclick = (ev) => {
      const t = ev.target;
      if (t.dataset.close) return this.toggleOptions(false);
      const ot = t.closest("[data-otab]");
      if (ot) {
        this.optTab = ot.dataset.otab;
        return this.renderOptions();
      }
      const act = t.closest("[data-act]")?.dataset.act;
      if (act === "models") return this.openModelSettings();
      if (act === "aiguide") {
        this.toggleOptions(false);
        return this.openAiGuide();
      }
      if (act === "keys") {
        this.toggleOptions(false);
        return this.openKeys();
      }
      if (act === "forget") {
        this.forgetKeys();
        return this.renderOptions();
      }
      if (act === "new-draft") {
        this.toggleOptions(false);
        return this.empty();
      }
      if (act === "open-coremap") {
        this.toggleOptions(false);
        return this.openSuite("coremap");
      }
      if (act === "open-vibemath") {
        this.toggleOptions(false);
        return this.openSuite("vibemath");
      }
      if (act === "open-bridge") {
        this.toggleOptions(false);
        return this.openSuite("bridge");
      }
      if (act === "jump-home") {
        this.toggleOptions(false);
        return this.openSuite("home");
      }
      if (act === "open-bench") {
        this.toggleOptions(false);
        this.ensureBench();
        return this.switchView("systems");
      }
      if (act === "dump") {
        this.toggleOptions(false);
        return this.dumpBox();
      }
      if (act === "import") {
        this.toggleOptions(false);
        return this.openImportChip();
      }
      if (act === "reset-welcome") {
        this.ui.welcome = { state: "open", x: null, y: null, w: 660, h: null };
        this.saveUi();
        this.toggleOptions(false);
        return this.applyWelcome(true);
      }
      if (act === "reset-room") {
        if (window.confirm("Discard everything in this room and start fresh?")) {
          this.toggleOptions(false);
          this.reset();
          this.say("an empty room", "ok");
        }
        return;
      }
      const s = t.closest("[data-opt]");
      if (s) {
        const k = s.dataset.opt;
        if (k === "showsAll") this.view.showsAll = !this.view.showsAll;
        else if (k === "rich") this.view.rich = !this.view.rich;
        else o[k] = !o[k];
        this.tick();
        this.renderOptions();
        this.render();
        this.touch();
        return;
      }
      const g = t.closest("[data-seg]");
      if (g) {
        const k = g.dataset.seg, v = g.dataset.v;
        if (k === "hash") o.hash = v;
        else if (k === "rate") o.rate = Number(v);
        else if (k === "home") this.present.home = v;
        else if (k === "dock") this.setDockPinned(v === "pinned");
        else if (k === "welcome") this.setWelcomeState(v);
        else if (k === "sky") this.setSky(v);
        else if (k === "lines") {
          this.view.lines = v === "all" ? { all: true } : v === "off" ? { none: true } : {};
        } else if (k === "bg") {
          o.bg = v;
          this.bgKey = "";
          this.paintBg();
        }
        this.renderOptions();
        this.render();
        this.touch();
      }
    };
  }
  // ------------------------------------------------------------ chrome
  startClock() {
    const t = () => {
      this.el.clock.textContent = (/* @__PURE__ */ new Date()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      setTimeout(t, 1e3);
    };
    t();
  }
  /** Repaint the environment. With the sky folded away it paints a WALL — no horizon at all,
   *  which is the point: folding the sky should remove the feeling, not just the line. */
  bgKey = "";
  paintBg() {
    const wall = this.effHorizon() <= 0.02;
    const key = `${this.present.opts.bg}|${wall}|${window.innerWidth}x${window.innerHeight}`;
    if (key === this.bgKey) return;
    this.bgKey = key;
    const url = paint(bgById(this.present.opts.bg), window.innerWidth, window.innerHeight, wall);
    document.getElementById("bg").style.backgroundImage = `url(${url})`;
    this.el.horizon.classList.toggle("gone", wall);
  }
  buildHelp() {
    this.el.helpCard.innerHTML = `
    <h2>EIDOLA</h2>
    <div style="color:var(--ink3);line-height:1.6;margin-bottom:4px">One graph, many views. Panes are named from what they are \u2014 <code style="color:var(--amber)">num1</code>, <code style="color:var(--amber)">clock1</code> \u2014 and you can rename them. Moving, folding, renaming and switching views change nothing real: the hash stays still. A coloured message means the world changed; grey means only the description did.</div>
    <h3>by hand</h3>
    <div class="row"><code>double-click</code>add something right there</div>
    <div class="row"><code>drag a pane</code>move it \u2014 free placement, nothing snaps</div>
    <div class="row"><code>drop onto a pane</code>connect them</div>
    <div class="row"><code>drag on empty space</code>box-select \u2014 or, over nothing, a box <em>is a size</em>: pick what fills it</div>
    <div class="row"><code>\u2318/ctrl + wheel</code>zoom \xB7 <code style="color:var(--amber)">shift + wheel</code> sideways \xB7 the ground never ends</div>
    <div class="row"><code>right-click</code>everything you can do to what's marked</div>
    <div class="row"><code>click a value</code>edit a number or text in place</div>
    <div class="row"><code>drag the horizon</code>resize the sky \xB7 fold it away</div>
    <div class="row"><code>paste</code>url \u2192 fetch \xB7 number \u2192 num \xB7 else text</div>
    <h3>by typing</h3>
    <div class="row"><code>num 42 \xB7 text hi \xB7 clock</code>bring something in</div>
    <div class="row"><code>fetch example.com</code>fetch a url</div>
    <div class="row"><code>add num1 num2</code>an op, already wired</div>
    <div class="row"><code>add</code>\u2026or wired from whatever is marked</div>
    <div class="row"><code>num1 &gt; add1</code>route into the first free port</div>
    <div class="row"><code>num1 &gt; add1.b</code>route into a named port \u2014 replaces what was there</div>
    <div class="row"><code>num1 x add1</code>break it</div>
    <div class="row"><code>ports add1</code>what it takes and gives</div>
    <div class="row"><code>inspect</code>the manifest: identity \xB7 content \xB7 presentation</div>
    <div class="row"><code>wrap</code>make the marked panes one prior</div>
    <div class="row"><code>name num1 revenue</code>rename \u2014 then use the name anywhere</div>
    <div class="row"><code>grid \xB7 sky \xB7 ground \xB7 fold \xB7 pin</code>on what's marked</div>
    <div class="row"><code>view workbench \xB7 view new notes</code>switch or make a view \u2014 the workbench is the explicit one</div>
    <div class="row"><code>view home</code>make this the view that opens</div>
    <div class="row"><code>tour</code>a view that shows what this can do \u2014 <code style="color:var(--amber)">undo</code> takes it away</div>
    <div class="row"><code>note some words</code>a caption in this view \u2014 gauge, never in the graph \xB7 <code style="color:var(--amber)">note clear</code></div>
    <h3>keys</h3>
    <div class="row"><code>\u2191 \u2193 \u2190 \u2192</code>move focus \xB7 <code>Tab</code> descend \xB7 <code>Esc</code> back out</div>
    <div class="row"><code>\u2318Z / \u2318\u21E7Z</code>undo \xB7 redo</div>
    <div class="row"><code>just start typing</code>the omnibar takes it</div>
    <div style="color:var(--ink4);margin-top:18px;font-size:11px">click anywhere to close</div>`;
  }
  // ------------------------------------------------------------ persistence
  // The two halves stay separate (Law 8): content is a WORKSPACE/1 dump, presentation is its
  // own block. Throw the second away and you lose an arrangement, never a fact.
  /**
   * The root as it would be if every level you are inside came up now — drafts staying drafts.
   * Saving (and dumping) uses this, so a reload while you are inside a draft keeps what you
   * did there instead of the version from before you went in. A level you entered and did
   * not change saves as what it was.
   */
  saveTickets = [];
  rootForSave() {
    const root = this.levels[0].engine.root;
    let child = null;
    for (let i = this.levels.length - 1; i >= 1; i--) {
      const l = this.levels[i];
      let g = l.lim.graph;
      if (child) g = graph({ ...g.panes, [child.occ]: { ...g.panes[child.occ], unit: child.unit } }, g.wires);
      const u = container(l.lim.ports, g);
      const was = l.lim.meltedFrom;
      let id2;
      if (was && unitId(u) === unitId(this.store.unit(was))) id2 = was;
      else {
        const t = this.saveTickets[i];
        if (t && this.store.draftIds().includes(t)) {
          this.store.setDraft(t, u);
          id2 = t;
        } else id2 = this.saveTickets[i] = this.store.putDraft(u);
      }
      child = { occ: l.occ, unit: id2 };
    }
    if (!child) return root;
    const c = child;
    return graph({ ...root.panes, [c.occ]: { ...root.panes[c.occ], unit: c.unit } }, root.wires);
  }
  session() {
    const l = this.levels[0];
    return {
      "@": "eidola/1",
      workspace: dumpWorkspace(this.store, this.rootForSave()),
      // the key is host state: it is stripped from anything that can leave this browser
      present: { ...this.present, opts: { ...this.present.opts, apiKey: "" } },
      secrets: { apiKey: this.present.opts.apiKey },
      inputs: Object.fromEntries(Object.entries(this.srcValues).map(([k, v]) => [k, toSpec(v)])),
      lineage: Object.fromEntries(this.store.lineage),
      // memory is history, not content — but without it a reload is not a replay: a running
      // total of 6 came back as 1. The logs travel beside the workspace, as the journal does.
      memory: Object.fromEntries(this.store.persist.memAddrs().map((a) => [a, this.store.persist.readMem(a).map((id2) => toSpec(this.store.blob(id2)))])),
      clock: this.clockT,
      ms: this.msT,
      // events journal once, one per tick; the ones still queued are novelty that has arrived but
      // not yet entered, so a reload that forgot them would not be a replay (v0.3 — the Law 5 gap)
      pending: this.pendingSpec(),
      tick: l.engine.tickIndex
    };
  }
  pendingSpec() {
    return Object.fromEntries(Object.entries(this.pending).filter(([, q]) => q.length).map(([k, q]) => [k, q.map((v) => toSpec(v))]));
  }
  save() {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(this.session()));
    } catch {
    }
  }
  /** debounced — every edit saves, without writing on every keystroke */
  saveT = 0;
  touch() {
    clearTimeout(this.saveT);
    this.saveT = setTimeout(() => this.save(), 400);
  }
  restore(s) {
    this.polyTicket = null;
    this.tape = [];
    const store = new Store(new MemoryPersistence());
    const { root, unitIds } = loadWorkspace(s.workspace, store);
    for (const [c, p] of Object.entries(s.lineage ?? {})) store.lineage.set(c, p);
    this.store = store;
    this.levels = [{ kind: "root", engine: new Engine(store, root, ROOM_FRAMES, ROOM_HOST) }];
    const base = emptyPresent();
    this.present = { ...base, ...s.present, opts: { ...base.opts, ...s.present?.opts ?? {} } };
    const rekey = (rec) => {
      const outR = {};
      for (const [k, v] of Object.entries(rec ?? {})) {
        if (!Store.isDraft(k)) outR[k] = v;
        else if (unitIds[k]) outR[unitIds[k]] = v;
      }
      return outR;
    };
    this.present.portLabel ??= {};
    this.present.unitLabel = rekey(this.present.unitLabel);
    this.present.mine = rekey(this.present.mine);
    for (const v of Object.values(this.present.views)) {
      if (typeof v.zoom !== "number" || !Number.isFinite(v.zoom)) v.zoom = 1;
      if (typeof v.horizon !== "number") v.horizon = 0.34;
    }
    this.srcValues = Object.fromEntries(
      Object.entries(s.inputs ?? {}).map(([k, v]) => [k, fromSpec(v)])
    );
    const sec = s.secrets;
    if (sec?.apiKey) this.present.opts.apiKey = sec.apiKey;
    const more = s;
    for (const [addr, vs] of Object.entries(more.memory ?? {}))
      for (const v of vs) store.persist.appendMem(addr, store.putBlob(fromSpec(v)));
    this.clockT = typeof more.clock === "number" ? more.clock : 0;
    this.msT = typeof more.ms === "number" ? more.ms : this.clockT * this.present.opts.rate;
    this.pending = Object.fromEntries(Object.entries(more.pending ?? {}).map(([k, q]) => [k, q.map((v) => fromSpec(v))]));
    if (typeof more.tick === "number") this.levels[0].engine.tickIndex = more.tick;
    this.focus = null;
    this.marked.clear();
  }
  load() {
    let raw = null;
    try {
      raw = localStorage.getItem(SESSION_KEY);
    } catch {
    }
    if (raw) {
      try {
        const s = JSON.parse(raw);
        if (s && s["@"] === "eidola/1") {
          this.restore(s);
          this.assembling = true;
          try {
            this.tick();
          } catch (e) {
            setTimeout(() => this.say(`a stored body threw: ${e.message}`, "no"), 60);
          } finally {
            this.assembling = false;
          }
          if (!this.present.views[this.present.active]) this.present.active = this.present.home;
          if (!this.present.views[this.present.active]) this.present.active = "free";
          return true;
        }
        try {
          localStorage.setItem(SESSION_KEY + ".other", raw);
        } catch {
        }
        if (s && s.workspace && s.workspace["@"] === "workspace/1") {
          this.restore({ workspace: s.workspace, present: emptyPresent(), inputs: s.inputs, lineage: s.lineage });
          this.present.active = "systems";
          try {
            this.tick();
          } catch {
          }
          setTimeout(() => this.say("opened a workspace saved by another head \u2014 its layout stayed with it (copy kept as " + SESSION_KEY + ".other)", "ok"), 60);
          return true;
        }
      } catch {
      }
    }
    this.seed();
    return false;
  }
  reset() {
    this.running = false;
    this.el.ambient.textContent = "a quiet space";
    const run = document.getElementById("base-run");
    if (run) run.textContent = "\u25B6 run";
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
    }
    this.polyTicket = null;
    this.store = new Store(new MemoryPersistence());
    this.present = emptyPresent();
    this.srcValues = {};
    this.fetchStatus = {};
    this.doors.reset();
    this.autoTried.clear();
    this.focus = null;
    this.marked.clear();
    this.undoStack = [];
    this.redoStack = [];
    this.undoBase = null;
    this.graveyard.clear();
    this.clockT = 0;
    this.msT = 0;
    this.pending = {};
    this.presses = {};
    this.tape = [];
    this.levels = [{ kind: "root", engine: new Engine(this.store, graph({}, []), ROOM_FRAMES, ROOM_HOST) }];
    this.seed();
    this.tick();
    this.paintBg();
    this.layout();
    this.render();
  }
  /** open empty. The base state of this thing is an empty room, not a demo. */
  seed() {
    this.levels = [{ kind: "root", engine: new Engine(this.store, graph({}, []), ROOM_FRAMES, ROOM_HOST) }];
  }

  // ===================== _ag: Personal Library Modal, Smart Importer Plans, Vibepress & Visual Explainer =====================
  openSaveToMyLibModal(occ) {
    if (!occ || !this.graph.panes[occ]) return this.say("Focus a box first", "no");
    if (this.isScratchDraft(occ)) {
      this.declareScratch(occ, true);
    } else if (this.isDraftPane(occ)) {
      this.declareChip([this.nameOf(occ)]);
    }
    const p = this.graph.panes[occ];
    if (!p || Store.isDraft(p.unit)) return this.say("Declare the draft box first so it has a permanent content hash", "no");
    const path = this.pathOf(occ), m = this.pv(occ), u = this.unitOf(occ);
    const defName = this.present.label[path] || this.kindOf(occ) || occ;
    const shelves = shelvesOfMyLib();
    const hasVal = this.srcValues[path] !== void 0;
    const hasCfg = p.config !== void 0 && p.config !== null;

    document.getElementById("eidola-mylib-modal")?.remove();
    const wrap = document.createElement("div");
    wrap.id = "eidola-mylib-modal";
    wrap.style.cssText =
      "position:fixed;inset:0;z-index:215;background:rgba(14,12,10,.8);backdrop-filter:blur(7px);display:flex;align-items:center;justify-content:center;padding:20px;font-family:var(--sans)";
    wrap.innerHTML = `<div style="width:min(480px,95vw);background:#25211e;border:1px solid var(--edge-lit);border-radius:14px;padding:18px 20px;color:var(--ink);box-shadow:0 30px 70px rgba(0,0,0,.75)">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
        <b style="font:600 14px var(--mono);color:var(--amber)">★ Save to My Library</b>
        <button id="ml-x" style="font:13px var(--mono);color:var(--ink3);border:1px solid var(--edge);border-radius:6px;padding:1px 7px">✕</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:10px;font:12px var(--mono);color:var(--ink2)">
        <label>Name
          <input id="ml-name" value="${esc5(defName)}" style="width:100%;margin-top:4px;background:#161311;border:1px solid var(--edge);border-radius:7px;color:var(--ink);padding:7px 9px;font:13px var(--sans)"/>
        </label>
        <label>Shelf / Category
          <div style="display:flex;gap:6px;margin-top:4px">
            <select id="ml-shelf-sel" style="flex:1;background:#161311;border:1px solid var(--edge);border-radius:7px;color:var(--ink);padding:6px 8px;font:12px var(--mono)">
              ${shelves.map((s) => `<option value="${esc5(s)}">${esc5(s)}</option>`).join("")}
              <option value="__custom">+ Custom shelf…</option>
            </select>
            <input id="ml-shelf-new" placeholder="Shelf name…" style="display:none;flex:1;background:#161311;border:1px solid var(--edge);border-radius:7px;color:var(--ink);padding:6px 8px;font:12px var(--mono)"/>
          </div>
        </label>
        <label>Description / Notes
          <textarea id="ml-note" placeholder="What this box/chip does, expected inputs, or preset context…" style="width:100%;min-height:64px;margin-top:4px;background:#161311;border:1px solid var(--edge);border-radius:7px;color:var(--ink);padding:7px 9px;font:12.5px/1.45 var(--sans)"></textarea>
        </label>
        ${hasVal || hasCfg ? `<label style="display:flex;align-items:center;gap:8px;color:var(--ink)"><input type="checkbox" id="ml-preset" checked/> Save current preset ${hasVal ? "value" : ""}${hasVal && hasCfg ? " &amp; " : ""}${hasCfg ? "config" : ""} with item</label>` : ""}
        <div style="font:11px var(--mono);color:var(--ink4)">Unit <code>${esc5(p.unit.slice(0, 18))}…</code> (${esc5(u.cls)} · ${u.ports.length} ports) — persisted in browser My Library across resets.</div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px">
        <button id="ml-cancel" style="font:12px var(--mono);border:1px solid var(--edge);border-radius:7px;padding:6px 12px;color:var(--ink3)">Cancel</button>
        <button id="ml-save" style="font:600 12px var(--mono);background:var(--amber);color:#181410;border-radius:7px;padding:6px 14px">★ Save Item</button>
      </div>
    </div>`;

    const sel = wrap.querySelector("#ml-shelf-sel") as HTMLSelectElement;
    const cust = wrap.querySelector("#ml-shelf-new") as HTMLInputElement;
    sel.onchange = () => {
      cust.style.display = sel.value === "__custom" ? "block" : "none";
      if (sel.value === "__custom") cust.focus();
    };
    wrap.querySelector("#ml-x")?.addEventListener("click", () => wrap.remove());
    wrap.querySelector("#ml-cancel")?.addEventListener("click", () => wrap.remove());
    wrap.addEventListener("click", (e) => { if (e.target === wrap) wrap.remove(); });
    wrap.querySelector("#ml-save")?.addEventListener("click", () => {
      const name = (wrap.querySelector("#ml-name") as HTMLInputElement).value.trim() || defName;
      const shelf = sel.value === "__custom" ? (cust.value.trim() || "Favorites") : sel.value;
      const note = (wrap.querySelector("#ml-note") as HTMLTextAreaElement).value.trim();
      const keepPreset = (wrap.querySelector("#ml-preset") as HTMLInputElement | null)?.checked ?? true;
      const item = saveToMyLib({
        store: this.store,
        unitId: p.unit,
        name,
        shelf,
        note,
        kindHint: this.kindOf(occ),
        presetConfig: keepPreset && hasCfg ? p.config : void 0,
        presetValue: keepPreset && hasVal ? this.srcValues[path] : void 0,
        presetLens: m?.lens && m.lens !== "auto" ? m.lens : void 0,
        presetSize: m ? { w: m.w, h: m.h } : void 0,
      });
      wrap.remove();
      this.say(`saved '${item.name}' under ★ My Library → ${item.shelf}`, "ok");
    });
    document.body.appendChild(wrap);
    (wrap.querySelector("#ml-name") as HTMLInputElement).focus();
  }

  placeMyLibItem(itemId, inNewInst = false) {
    const it = listMyLib().find((x) => x.id === itemId);
    if (!it) return this.say("Library item not found", "no");
    if (this.view.suite) this.switchView(this.present.views.free ? "free" : this.present.home);
    if (inNewInst) this.newInstance(it.name.slice(0, 18));
    const uid = installClosureIntoStore(this.store, it.closure);
    if (it.presetSize) this.pendingSize = { w: it.presetSize.w, h: it.presetSize.h };
    const occ = this.addPane(uid, it.kindHint || "authored", void 0, it.presetConfig);
    if (occ) {
      const path = this.pathOf(occ);
      this.present.label[path] = it.name;
      if (it.presetValue !== void 0) this.srcValues[path] = it.presetValue;
      if (it.presetLens && this.pv(occ)) this.pv(occ).lens = it.presetLens;
      if (it.presetSize && this.pv(occ)) this.pv(occ).fixed = true;
      this.safeTick();
      this.render();
      this.touch();
      this.say(`placed ★ '${it.name}'`, "ok");
    }
  }

  executeImportPlan(ds, choice) {
    if (this.view.suite) this.switchView(this.present.views.free ? "free" : this.present.home);
    const sh = choice.sheet;
    if (choice.dest === "new-instance") {
      this.newInstance((sh.name || ds.fileName).slice(0, 20));
    }
    if (choice.plan === "bag") {
      const csvText = [sh.columns.join(","), ...sh.rows.map((r) => sh.columns.map((c) => JSON.stringify(r[c] ?? "")).join(","))].join("\n");
      void BAG.ingest({ text: csvText, name: `${sh.name || ds.fileName}.csv` }).then(() => {
        const bf = STARTER.find((s) => s.id === "bagfind");
        const firstSample = String(sh.rows[0]?.[choice.labelCol] || sh.columns[0] || "row");
        this.pendingSize = { w: 420, h: 260 };
        const occ = this.fromLibrary(bf, { x: 40, y: 110, zone: "ground" }, void 0, firstSample);
        if (occ) this.present.label[this.pathOf(occ)] = `bag search: ${ds.fileName}`;
        this.addNote(`Ingested ${sh.rows.length} rows (${sh.columns.join(", ")}) from ${ds.fileName} into Hermione + NTDB Bag.`, { x: 40, y: 24, zone: "ground" }, `◈ Imported ${ds.fileName}`);
        this.doors.refreshNow();
        this.render();
        this.say(`ingested ${sh.rows.length} rows from ${ds.fileName} into Hermione Bag`, "ok");
      });
      return;
    }

    this.batch(() => {
      this.addNote(
        `Source: ${ds.fileName} (${sh.name}) · ${sh.rows.length} rows · columns: ${sh.columns.join(", ")}`,
        { x: 28, y: 20, zone: "ground" },
        `📊 ${choice.plan.toUpperCase()} PLAN · ${sh.name}`,
      );
      this.pendingSize = { w: 340, h: 260 };
      const tblOcc = this.constant(sh.rows, { x: 28, y: 98, zone: "ground" });
      if (!tblOcc) return;
      this.present.label[this.pathOf(tblOcc)] = `${sh.name} (${sh.rows.length})`;
      this.pv(tblOcc).lens = "rows";
      this.pv(tblOcc).fixed = true;

      if (choice.plan === "stats") {
        const statUnit = leaf(
          "pure",
          {
            "@": "host/1",
            lang: "js",
            src: `return (i) => {
  const rows = Array.isArray(i.rows) ? i.rows : [];
  const gCol = ${JSON.stringify(choice.labelCol)}, mCol = ${JSON.stringify(choice.numCol)};
  let n = 0, sum = 0, min = Infinity, max = -Infinity;
  const byGroup = {};
  for (const r of rows) {
    if (!r || typeof r !== "object") continue;
    const v = Number(r[mCol]);
    const g = String(r[gCol] ?? "(other)");
    if (Number.isFinite(v)) {
      n++; sum += v;
      if (v < min) min = v;
      if (v > max) max = v;
      byGroup[g] = +((byGroup[g] || 0) + v).toFixed(2);
    }
  }
  return {
    summary: { metric: mCol, count: n, sum: +sum.toFixed(2), mean: n ? +(sum / n).toFixed(2) : 0, min: n ? min : 0, max: n ? max : 0 },
    by_group: byGroup
  };
}`,
          },
          [port("rows", "in", "list"), port("summary", "out", "map"), port("by_group", "out", "map")],
          [],
        );
        const uid = this.store.putUnit(statUnit);
        this.pendingSize = { w: 340, h: 240 };
        const stOcc = this.addPane(uid, "stats", { x: 410, y: 98, zone: "ground" });
        if (stOcc) {
          this.present.label[this.pathOf(stOcc)] = `${choice.numCol} by ${choice.labelCol}`;
          this.pv(stOcc).fixed = true;
          this.connect([tblOcc, "out"], [stOcc, "rows"]);
        }
      } else if (choice.plan === "chart") {
        const sl = STARTER.find((s) => s.id === "slider");
        this.pendingSize = { w: 220, h: 96 };
        const topN = this.fromLibrary(sl, { x: 28, y: 378, zone: "ground" }, Math.min(10, Math.max(3, sh.rows.length)), { min: 2, max: 20, step: 1 });
        if (topN) this.present.label[this.pathOf(topN)] = "top N bars";
        const chartUnit = leaf(
          "pure",
          {
            "@": "host/1",
            lang: "js",
            src: `return (i) => {
  const rows = Array.isArray(i.rows) ? i.rows : [];
  const take = Math.max(1, Number(i.n ?? 8));
  const lCol = ${JSON.stringify(choice.labelCol)}, nCol = ${JSON.stringify(choice.numCol)};
  const agg = new Map();
  for (const r of rows) {
    if (!r || typeof r !== "object") continue;
    const k = String(r[lCol] ?? "—");
    const v = Number(r[nCol]);
    if (Number.isFinite(v)) agg.set(k, (agg.get(k) || 0) + v);
  }
  const top = [...agg.entries()].sort((a, b) => b[1] - a[1]).slice(0, take);
  const maxV = Math.max(1, ...top.map((x) => Math.abs(x[1])));
  const W = 460, H = Math.max(210, 48 + top.length * 28);
  const items = [{ k: "text", x: 16, y: 22, text: nCol + " by " + lCol, fill: "#fbbf24", size: 12.5 }];
  top.forEach(([k, v], idx) => {
    const y = 38 + idx * 26;
    const bw = Math.max(4, Math.round((Math.abs(v) / maxV) * 235));
    items.push({ k: "text", x: 16, y: y + 14, text: k.slice(0, 18), fill: "#d6d3d1", size: 11 });
    items.push({ k: "rect", x: 148, y, w: bw, h: 18, rx: 4, fill: "#fbbf24" });
    items.push({ k: "text", x: 155 + bw, y: y + 14, text: String(+v.toFixed(2)), fill: "#6ee7b7", size: 10.5 });
  });
  return { out: { "@": "scene/1", w: W, h: H, bg: "#171412", items } };
}`,
          },
          [port("rows", "in", "list"), port("n", "in", "num"), port("out", "out", "map")],
          [],
        );
        const uid = this.store.putUnit(chartUnit);
        this.pendingSize = { w: 485, h: 310 };
        const chOcc = this.addPane(uid, "chart", { x: 405, y: 98, zone: "ground" });
        if (chOcc) {
          this.present.label[this.pathOf(chOcc)] = `${choice.numCol} chart`;
          this.pv(chOcc).lens = "scene";
          this.pv(chOcc).fixed = true;
          this.connect([tblOcc, "out"], [chOcc, "rows"]);
          if (topN) this.connect([topN, "out"], [chOcc, "n"]);
        }
      } else if (choice.plan === "filter") {
        this.pendingSize = { w: 220, h: 96 };
        const qBox = this.source("text", choice.filterVal || "", { x: 28, y: 378, zone: "ground" });
        if (qBox) this.present.label[this.pathOf(qBox)] = `filter ${choice.filterCol}`;
        const filtUnit = leaf(
          "pure",
          {
            "@": "host/1",
            lang: "js",
            src: `return (i) => {
  const rows = Array.isArray(i.rows) ? i.rows : [];
  const q = String(i.q ?? "").trim().toLowerCase();
  const hit = !q ? rows : rows.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
  return { matches: hit, count: hit.length, values: hit.map((r) => r?.[${JSON.stringify(choice.numCol)}]) };
}`,
          },
          [port("rows", "in", "list"), port("q", "in", "str"), port("matches", "out", "list"), port("count", "out", "num"), port("values", "out", "list")],
          [],
        );
        const uid = this.store.putUnit(filtUnit);
        this.pendingSize = { w: 380, h: 270 };
        const fOcc = this.addPane(uid, "filter", { x: 405, y: 98, zone: "ground" });
        if (fOcc) {
          this.present.label[this.pathOf(fOcc)] = "filtered rows";
          this.pv(fOcc).fixed = true;
          this.connect([tblOcc, "out"], [fOcc, "rows"]);
          if (qBox) this.connect([qBox, "out"], [fOcc, "q"]);
        }
      }
    });
    this.safeTick();
    this.render();
    this.touch();
    this.say(`built ${choice.plan} pipeline for ${ds.fileName} (${sh.rows.length} rows)`, "ok");
  }

  materializeExplanation(bp, dest = "new-instance") {
    if (this.view.suite) this.switchView(this.present.views.free ? "free" : this.present.home);
    if (dest === "new-instance" && (this.visible().length > 0 || this.notesHere().length > 0)) {
      this.newInstance(bp.instanceName || bp.title?.slice(0, 18) || "Explain");
    } else if (dest === "new-instance" && this.curInst() === 1 && this.instMap()["1"] === "Main") {
      this.renameInstance(1, bp.instanceName || bp.title?.slice(0, 18) || "Main");
    }
    const occByKey = {};
    this.batch(() => {
      for (const n of bp.notes || []) {
        this.addNote(n.text || "", { x: n.x ?? 24, y: n.y ?? 20, zone: "ground" }, n.title || "");
        const last = this.view.notes?.[this.view.notes.length - 1];
        if (last && n.w) last.w = n.w;
      }
      for (const b of bp.boxes || []) {
        const at = { x: b.x ?? 40, y: b.y ?? 120, zone: "ground" };
        let occ = null;
        if (b.kind === "slider") {
          const sl = STARTER.find((s) => s.id === "slider");
          this.pendingSize = { w: b.w ?? 220, h: b.h ?? 100 };
          occ = this.fromLibrary(sl, at, b.value ?? 1, { min: b.min ?? 0, max: b.max ?? 10, step: b.step ?? 0.1 });
        } else if (b.kind === "text") {
          this.pendingSize = { w: b.w ?? 230, h: b.h ?? 105 };
          occ = this.source("text", b.value ?? "", at);
        } else if (b.kind === "image") {
          const src = b.dataUri || ("data:image/svg+xml;charset=utf-8," + encodeURIComponent(b.svg || ""));
          occ = this.placeImageValue({ "@": "image", src, name: b.label || "diagram.svg", mime: "image/svg+xml", width: b.width || 300, height: b.height || 150 }, at);
        } else if (b.kind === "pure") {
          const u = leaf(
            "pure",
            { "@": "host/1", lang: "js", src: b.src },
            [...(b.ins || []).map(([nm, sh]) => port(nm, "in", sh || "any")), ...(b.outs || [["out", "any"]]).map(([nm, sh]) => port(nm, "out", sh || "any"))],
            [],
          );
          const uid = this.store.putUnit(u);
          this.pendingSize = { w: b.w ?? 260, h: b.h ?? 180 };
          occ = this.addPane(uid, "explain", at);
        }
        if (occ) {
          occByKey[b.key] = occ;
          this.present.label[this.pathOf(occ)] = b.label || b.key;
          const m = this.pv(occ);
          if (m) {
            m.w = b.w ?? m.w;
            m.h = b.h ?? m.h;
            m.fixed = true;
            if (b.lens) m.lens = b.lens;
          }
        }
      }
      for (const [f, t] of bp.wires || []) {
        const fo = occByKey[f[0]], to = occByKey[t[0]];
        if (fo && to) this.connect([fo, f[1]], [to, t[1]]);
      }
    });
    this.safeTick();
    this.render();
    this.touch();
    this.say(`spawned visual explanation '${bp.title}' (${Object.keys(occByKey).length} live boxes)`, "ok");
  }

  /** Pure-Gauge Visual Field Press: topological left-to-right column compaction (graphHash ◇ still!) */
  pressFieldLayout() {
    const vis = this.visible();
    if (!vis.length) {
      this.echo("no boxes in this instance to press");
      return { moved: 0 };
    }
    this.pushUndo();
    const visSet = new Set(vis);
    const depth = new Map();
    vis.forEach((o) => depth.set(o, 0));
    for (let pass = 0; pass < vis.length; pass++) {
      for (const w of this.graph.wires) {
        if (visSet.has(w.from[0]) && visSet.has(w.to[0]) && w.from[0] !== w.to[0]) {
          const nd = Math.min(vis.length, (depth.get(w.from[0]) || 0) + 1);
          if (nd > (depth.get(w.to[0]) || 0)) depth.set(w.to[0], nd);
        }
      }
    }
    const cols = new Map();
    for (const o of vis) {
      const d = depth.get(o) || 0;
      cols.set(d, [...(cols.get(d) || []), o]);
    }
    const notesH = this.notesHere().reduce((mx, n) => Math.max(mx, n.y + noteHeight(n) + 18), 54);
    const startY = Math.min(130, notesH);
    let curX = 24;
    for (const d of [...cols.keys()].sort((a, b) => a - b)) {
      const colOccs = cols.get(d)!.sort((a, b) => (this.pv(a)?.y ?? 0) - (this.pv(b)?.y ?? 0));
      let curY = startY;
      let maxW = 180;
      let inCol = 0;
      for (const o of colOccs) {
        const m = this.pv(o);
        if (!m || m.zone !== "ground") continue;
        if (inCol >= 3 || (inCol > 0 && curY + m.h > 480)) {
          curX += maxW + 32;
          curY = startY;
          maxW = 180;
          inCol = 0;
        }
        m.x = curX;
        m.y = curY;
        curY += m.h + 16;
        if (m.w > maxW) maxW = m.w;
        inCol++;
      }
      curX += maxW + 44;
    }
    this.noteGaugeMove("vibepress-layout");
    this.render();
    this.touch();
    this.say(`pressed ${vis.length} boxes into a compact flow — graphHash stayed ◇ still`, "ok");
    return { moved: vis.length };
  }

  /** Detect pure arithmetic / formula chains in the current Instance that can fold into a single 1-box formula leaf */
  previewGraphPress() {
    const candidates = (this.marked.size >= 2 ? [...this.marked] : this.visible()).filter((o) => {
      const u = this.unitOf(o);
      return u.cls === "pure" && u.powers.length === 0 && outPorts(u).length >= 1;
    });
    if (candidates.length < 2) return { canFold: false };
    const candSet = new Set(candidates);
    const exprOfPane = (occ, stack = new Set()): { expr: string; vars: string[] } | null => {
      if (stack.has(occ)) return null;
      stack.add(occ);
      const u = this.unitOf(occ);
      const fx = extractFormulaSource(u);
      const src = u.body?.["@"] === "host/1" ? String(u.body.src || "") : "";
      let template = fx ? parseInformalFormula(fx).jsExpr : null;
      if (!template) {
        if (/\(i\.a \|\| 0\) \+ \(i\.b \|\| 0\)/.test(src)) template = "(a + b)";
        else if (/\(i\.a \|\| 0\) - \(i\.b \|\| 0\)/.test(src)) template = "(a - b)";
        else if (/\(i\.a \|\| 0\) \* \(i\.b \|\| 0\)/.test(src)) template = "(a * b)";
        else if (/i\.a.*\/.*i\.b/.test(src)) template = "(a / b)";
        else if (/Math\.round/.test(src) && inPorts(u).length === 1) template = `Math.round(${inPorts(u)[0].name})`;
      }
      if (!template) return null;
      const vars = new Set<string>();
      for (const ip of inPorts(u)) {
        const w = this.wireInto(occ, ip.name);
        let rep = ip.name;
        if (w && candSet.has(w.from[0])) {
          const sub = exprOfPane(w.from[0], new Set(stack));
          if (sub) {
            rep = `(${sub.expr})`;
            sub.vars.forEach((v) => vars.add(v));
          } else vars.add(ip.name);
        } else {
          const extName = w ? this.nameOf(w.from[0]).replace(/[^A-Za-z0-9_]/g, "_") : ip.name;
          rep = /^[A-Za-z_]/.test(extName) ? extName : `v_${extName}`;
          vars.add(rep);
        }
        template = template.replace(new RegExp(`\\b${ip.name}\\b`, "g"), rep);
      }
      return { expr: template, vars: [...vars] };
    };
    // Pick sink among candidates
    const sinks = candidates.filter((o) => !this.graph.wires.some((w) => w.from[0] === o && candSet.has(w.to[0])));
    for (const sk of sinks) {
      const folded = exprOfPane(sk);
      if (folded && folded.vars.length >= 1) {
        return {
          canFold: true,
          paneCount: candidates.length,
          names: candidates.map((o) => this.nameOf(o)),
          inputs: folded.vars,
          expr: folded.expr,
          sink: sk,
        };
      }
    }
    return { canFold: false };
  }

  executeGraphPress() {
    const info = this.previewGraphPress();
    if (!info.canFold) return this.say("No multi-box pure arithmetic/formula chain found to fold", "no");
    const uid = this.store.putUnit(compileFormulaUnit(info.expr, info.inputs));
    this.present.unitLabel[uid] = "formula";
    this.pendingSize = { w: 300, h: 145 };
    const occ = this.addPane(uid, "formula");
    if (occ) {
      this.present.label[this.pathOf(occ)] = `pressed (${info.paneCount}→1)`;
      this.safeTick();
      this.render();
      this.touch();
      this.say(`folded ${info.paneCount} pure boxes into 1 formula leaf: ${info.expr}`, "ok");
    }
  }

  placeCodecRig(dir = "encode", fmt = "base64", sample = "Hello Eidola") {
    if (this.view.suite) this.switchView(this.present.views.free ? "free" : this.present.home);
    const libId = dir === "decode" ? "decode" : "encode";
    const unitDef = STARTER.find((s) => s.id === libId);
    if (!unitDef) return;
    this.batch(() => {
      this.pendingSize = { w: 260, h: 130 };
      const srcOcc = this.source("text", sample);
      if (srcOcc) this.present.label[this.pathOf(srcOcc)] = `${dir} input`;
      this.pendingSize = { w: 310, h: 150 };
      const cdOcc = this.fromLibrary(unitDef, void 0, void 0, fmt);
      if (cdOcc) {
        this.present.label[this.pathOf(cdOcc)] = `${dir} (${fmt})`;
        if (srcOcc) this.connect([srcOcc, "out"], [cdOcc, dir === "decode" ? "s" : "x"]);
      }
    });
    this.safeTick();
    this.render();
    this.touch();
    this.say(`placed live ${dir} (${fmt}) codec pipeline`, "ok");
  }

  installBagRig() {
    if (this.view.suite) this.switchView(this.present.views.free ? "free" : this.present.home);
    if (this.visible().length > 0) this.newInstance("Hermione Rig");
    this.batch(() => {
      this.addNote("Type a note on the left to drop it into the Hermione Ledger + Intron Cortex. Type a query below to race Clerk + Cortex live!", { x: 26, y: 20, zone: "ground" }, "◈ Hermione + NTDB Live Field Rig");
      const sendDef = STARTER.find((s) => s.id === "send");
      const putDef = STARTER.find((s) => s.id === "bagput");
      const qDef = STARTER.find((s) => s.id === "bagquery");
      const findDef = STARTER.find((s) => s.id === "bagfind");
      const stDef = STARTER.find((s) => s.id === "bagstatus");

      this.pendingSize = { w: 250, h: 98 };
      const sNote = this.fromLibrary(sendDef, { x: 26, y: 108, zone: "ground" });
      if (sNote) this.present.label[this.pathOf(sNote)] = "write note (Enter)";

      this.pendingSize = { w: 210, h: 104 };
      const bPut = this.fromLibrary(putDef, { x: 315, y: 108, zone: "ground" }, void 0, "field-note.md");
      if (sNote && bPut) this.connect([sNote, "out"], [bPut, "data"]);

      this.pendingSize = { w: 390, h: 245 };
      const bFind = this.fromLibrary(findDef, { x: 565, y: 108, zone: "ground" }, void 0, "bergen");
      if (bFind) this.present.label[this.pathOf(bFind)] = "hermione race results";

      this.pendingSize = { w: 250, h: 98 };
      const sQuery = this.fromLibrary(sendDef, { x: 26, y: 234, zone: "ground" });
      if (sQuery) this.present.label[this.pathOf(sQuery)] = "search bag (Enter)";

      this.pendingSize = { w: 210, h: 104 };
      const bQuery = this.fromLibrary(qDef, { x: 315, y: 234, zone: "ground" }, void 0, bFind || "");
      if (sQuery && bQuery) this.connect([sQuery, "out"], [bQuery, "query"]);

      this.pendingSize = { w: 495, h: 190 };
      const bStat = this.fromLibrary(stDef, { x: 26, y: 362, zone: "ground" }, void 0, "what did I add this week");
      if (bStat) this.present.label[this.pathOf(bStat)] = "bag status, towers & voice";
    });
    this.doors.refreshNow();
    this.safeTick();
    this.render();
    this.touch();
    this.say("installed live Hermione + NTDB Bag rig on the Field", "ok");
  }
};
function noteHeight(n) {
  const chars = (n.title ? n.title.length + 2 : 0) + (n.text || "").length;
  return 18 + Math.ceil(Math.max(12, chars) * 6.6 / Math.max(120, n.w)) * 18;
}
function checkLens(v) {
  const probs = v.problems ?? [];
  const head2 = v.ok ? `<div class="ck-ok">\u2713 ready to load \xB7 ${esc5(v.files)} files</div>` : `<div class="ck-bad">\u2717 ${probs.filter((x) => x.level === "error").length} problem(s)</div>`;
  return head2 + probs.map((x) => `<div class="ck-row ${x.level === "error" ? "e" : "w"}"><b>${esc5(x.what)}</b> ${esc5(x.msg)}</div>`).join("");
}
function bundleLens(v) {
  const files = isMap(v.files) ? Object.entries(v.files) : [];
  return `<div class="val-muted" style="margin-bottom:4px">${esc5(v.name)}/ \u2014 ${files.length} files</div>` + files.map(([k, t]) => `<div class="bd-file"><code>${esc5(k)}</code><span>${String(t).length} B</span></div>`).join("");
}
var isFileV = (v) => isMap(v) && typeof v.path === "string" && typeof v.text === "string";
function fileLens(v, lines = 9) {
  const t = String(v.text), ls = t.split("\n");
  return `<div class="fl"><code>${esc5(v.path)}</code><span>${esc5(v.role)}</span><span>${t.length} B</span></div><pre class="fl-pre">${esc5(ls.slice(0, lines).join("\n"))}${ls.length > lines ? "\n\u2026" : ""}</pre>`;
}
function renderLens(id2, v) {
  if ((id2 === "auto" || id2 === "cell" || id2 === "scene") && isSceneV(v)) return renderSceneSvg(v);
  if ((id2 === "auto" || id2 === "cell") && isFileV(v)) return id2 === "cell" ? `<code class="fl-c">${esc5(v.path)}</code>` : fileLens(v);
  if ((id2 === "auto" || id2 === "cell") && Array.isArray(v) && v.length && v.every(isFileV))
    return `<div class="fl-list">${v.map((f) => `<code class="fl-c">${esc5(f.path)}</code>`).join(" ")}</div>`;
  if ((id2 === "auto" || id2 === "cell") && isMap(v) && v.manifest_version !== void 0)
    return `<pre class="mf-pre">${esc5(JSON.stringify(v, null, 2))}</pre>`;
  if (isMap(v) && v["@"] === "check/1" && (id2 === "auto" || id2 === "cell")) return checkLens(v);
  if (isMap(v) && v["@"] === "bundle/1" && (id2 === "auto" || id2 === "cell")) return bundleLens(v);
  if (isImage(v) && (id2 === "auto" || id2 === "cell")) id2 = "image";
  if (id2 === "auto" || id2 === "rows" || id2 === "grid" || id2 === "cell") {
    const asRows = Array.isArray(v) && v.length > 0 && !v.some((x) => Array.isArray(x));
    const asGrid = Array.isArray(v) && v.length > 0 && v.every((x) => Array.isArray(x));
    const multi = typeof v === "string" && v.includes("\n");
    if (id2 === "grid" && (asGrid || multi || Array.isArray(v))) return gridLens(v);
    if (id2 === "rows" && (Array.isArray(v) || multi || isMap(v))) return rowsLens(v);
    if (id2 === "auto" && asGrid) return gridLens(v);
    if (id2 === "auto" && (asRows || multi)) return multi ? gridLens(v) : rowsLens(v);
    if (id2 === "cell" && (asRows || asGrid || multi)) return asGrid || multi ? gridLens(v) : rowsLens(v);
    if (id2 === "rows" || id2 === "grid") return renderLens("auto-plain", v);
    id2 = "auto-plain";
  }
  if (id2 === "big") return `<div class="val-big">${esc5(typeof v === "string" ? v : short(v))}</div>`;
  if (id2 === "num" && typeof v === "number") return `<div class="val-num">${esc5(short(v))}</div>`;
  if (id2 === "bool") return `<div class="val-bool ${v === true ? "t" : "f"}">${v === true ? "\u25CF true" : "\u25CB false"}</div>`;
  if (id2 === "text") return `<div class="val-str">${esc5(typeof v === "string" ? clip(v) : short(v))}</div>`;
  if (id2 === "json") return `<div class="val-str">${esc5(jsonish(v))}</div>`;
  if (isImage(v) || id2 === "image") {
    const src = isImage(v) ? (typeof v === "string" ? v : v.src) : typeof v === "string" ? v : "";
    if (/^(data:image\/|https?:\/\/|blob:)/i.test(src)) {
      const metaParts = [];
      if (isMap(v)) {
        if (v.width && v.height) metaParts.push(`${v.width}×${v.height}`);
        if (v.bytes) metaParts.push(`${(Number(v.bytes) / 1024).toFixed(1)} KB`);
        else if (v.mime) metaParts.push(String(v.mime));
      }
      return `<div class="img-pane-wrap"><img class="val-img" referrerpolicy="no-referrer" alt="${esc5(isMap(v) ? (v.name ?? "") : "")}" src="${esc5(src)}"/>${metaParts.length ? `<div class="img-pane-meta">${esc5(metaParts.join(" · "))}</div>` : ""}</div>`;
    }
  }
  if (id2 === "bar" && typeof v === "number") {
    const p = Math.max(0, Math.min(100, v));
    return `<div class="val-num">${esc5(short(v))}</div><div class="bar"><span style="width:${p}%"></span></div>`;
  }
  if (id2 === "spark") {
    const xs = (Array.isArray(v) ? v : typeof v === "number" ? [v] : []).filter((x) => typeof x === "number" && Number.isFinite(x));
    if (!xs.length) return `<div class="val-muted">\u2205 waiting for numbers</div>`;
    const tail = xs.slice(-36), last = tail[tail.length - 1];
    const min = Math.min(...tail), max = Math.max(...tail), span = max - min || 1;
    const W = 220, H = 46, pad = 4;
    const pts = tail.map((val, i) => [Math.round((pad + (i / Math.max(1, tail.length - 1)) * (W - pad * 2)) * 10) / 10, Math.round((H - pad - ((val - min) / span) * (H - pad * 2)) * 10) / 10]);
    const d = pts.length === 1 ? `M${pad},${H / 2} L${W - pad},${H / 2}` : pts.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ");
    const lp = pts[pts.length - 1];
    return `<div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px"><span class="val-num" style="font-size:22px">${esc5(short(last))}</span><span class="val-muted">${tail.length} pts \xB7 ${esc5(short(min))}..${esc5(short(max))}</span></div><svg class="val-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${d}"/><circle cx="${lp[0]}" cy="${lp[1]}" r="3"/></svg>`;
  }
  if (id2 === "color") {
    const raw = String(v ?? "").trim();
    const safe = /^(#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([\d.,%\s]+\)|[a-z]{3,20})$/i.test(raw) ? raw : "#78716c";
    return `<div class="val-color"><i style="background:${esc5(safe)}"></i><code>${esc5(raw || "—")}</code></div>`;
  }
  if (typeof v === "number") return `<div class="val-num">${esc5(short(v))}</div>`;
  if (typeof v === "boolean") return `<div class="val-bool ${v ? "t" : "f"}">${v ? "\u25CF true" : "\u25CB false"}</div>`;
  if (typeof v === "string") return `<div class="val-str">${esc5(clip(v))}</div>`;
  return `<div class="val-str">${esc5(short(v))}</div>`;
}
function clip(s, n = 700) {
  return s.length > n ? `${s.slice(0, n)}\u2026 (${s.length} chars)` : s;
}
function isImage(v) {
  if (typeof v === "string" && /^data:image\//i.test(v)) return true;
  return !!v && typeof v === "object" && !Array.isArray(v) && (v["@"] === "image" || v["@"] === "image/1") && typeof v.src === "string";
}
function rowsLens(v) {
  const items = Array.isArray(v) ? v.map((x, i) => [String(i), x]) : typeof v === "string" ? v.split("\n").map((x, i) => [String(i), x]) : Object.entries(v);
  if (!items.length) return `<div class="val-muted">\u2205 nothing in it</div>`;
  return `<div class="rows">${items.map(([k, x]) => `<div class="row"><i>${esc5(k)}</i><span>${esc5(typeof x === "string" ? x : short(x, 1))}</span></div>`).join("")}</div>`;
}
function gridLens(v) {
  if (typeof v === "string") return `<pre class="grid">${esc5(v)}</pre>`;
  const rows = v.map((r) => Array.isArray(r) ? r : [r]);
  const cell = (x) => typeof x === "string" ? x : typeof x === "number" || typeof x === "boolean" ? short(x) : short(x, 1);
  return `<pre class="grid">${esc5(rows.map((r) => r.map(cell).join(" ")).join("\n"))}</pre>`;
}
function jsonish(v) {
  try {
    return JSON.stringify(v, (_k, x) => x instanceof Uint8Array ? `0x${[...x].map((b) => b.toString(16)).join("")}` : x, 2);
  } catch {
    return short(v);
  }
}
function esc5(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
bootStudioGaugeAndInspector();
window.eidola = new Eidola();
window.eidola.doors.start();
POLYGLOT.changed = () => {
  const s = document.getElementById("runtime-state");
  if (s) s.textContent = POLYGLOT.status();
  const busyOrErr = [...POLYGLOT.states.values()].some((v) => !/:\s*ready$/i.test(v));
  document.getElementById("runtime-banner")?.classList.toggle("active", busyOrErr);
};
window.eidolaRuntimes = POLYGLOT;
window.eidolaVersion = BASE_VERSION;
window.eidolaBridge = {
  version: BASE_VERSION,
  edition: EDITION,
  graphHash: () => window.eidola.graphHashNow(),
  inventory: () => ({
    view: window.eidola.present.active,
    instance: window.eidola.curInst(),
    instances: window.eidola.instMap(),
    views: [...window.eidola.present.order],
    hash: window.eidola.graphHashNow(),
    cards: window.eidola.omniCards(),
    bridges: BRIDGES.conns.map((c) => ({ id: c.id, name: c.name, kind: c.kind, url: c.url, hasToken: BRIDGES.hasToken(c.id) })),
    frames: ["temp.c", "temp.f", "temp.k", "dist.km", "dist.mi", "dist.m", "mass.kg", "mass.lb", "time.s", "time.min", "time.hr"]
  }),
  run: (line) => window.eidola.exec(String(line)),
  exportChip: (occ) => window.eidola.exportChip(occ),
  exportBazaarHtml: (occ) => window.eidola.exportBazaarHtml(occ),
  importChip: (pkg) => window.eidola.importChipSpec(typeof pkg === "string" ? JSON.parse(pkg) : pkg),
  aiGuide: (withRoom = true) => window.eidola.aiGuide(withRoom),
  bridges: BRIDGES,
  bag: BAG,
  pressFieldLayout: () => window.eidola.pressFieldLayout(),
  previewGraphPress: () => window.eidola.previewGraphPress(),
  executeGraphPress: () => window.eidola.executeGraphPress(),
  placeCodecRig: (dir, fmt, sample) => window.eidola.placeCodecRig(dir, fmt, sample),
  placeImageValue: (imgVal, at) => window.eidola.placeImageValue(imgVal, at),
  firstFieldImage: () => {
    for (const o of Object.keys(window.eidola.graph.panes)) {
      const v = window.eidola.outValue(o);
      if (isImage(v)) return typeof v === "string" ? { "@": "image", src: v } : v;
    }
    return null;
  },
  dumpWorkspaceJson: () => JSON.stringify(dumpWorkspace(window.eidola.store, window.eidola.rootForSave()), null, 2),
  focusedPaneSource: () => {
    const o = window.eidola.focus;
    if (!o || !window.eidola.graph.panes[o]) return "";
    const u = window.eidola.unitOf(o);
    return u.body?.["@"] === "host/1" ? String(u.body.src || "") : "";
  },
  materializeExplanation: (bp, dest) => window.eidola.materializeExplanation(bp, dest),
  installBagRig: () => window.eidola.installBagRig(),
  subscribe: (fn) => {
    window.eidola._bridgeSubs ??= /* @__PURE__ */ new Set();
    window.eidola._bridgeSubs.add(fn);
    return () => window.eidola._bridgeSubs.delete(fn);
  }
};
