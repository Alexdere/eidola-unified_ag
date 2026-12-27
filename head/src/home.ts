// @ts-nocheck
import { container, graph, inPorts, outPorts, pane, port, unitId, wire } from "../../core/src/index.js";
import { STARTER, doorOf, unitOf } from "./library.js";
import { Surface, esc as esc4 } from "./kit-lib.js";
import { locateCouncil } from "./council-core.js";
import { seamBadge } from "./seam.js";
import { TEMPLATES_HOME, matchIntent, templateById } from "./home-templates.js";

var LIBNAME = /* @__PURE__ */ new Map();
var libOf = (id2) => {
  if (!LIBNAME.size) for (const a of STARTER) {
    try {
      LIBNAME.set(unitId(unitOf(a)), { name: a.name, note: a.note ?? "", id: a.id });
    } catch {
    }
  }
  return LIBNAME.get(id2);
};
var firstSentence = (s) => {
  const m = s.replace(/`/g, "").match(/^[^.!?]*[.!?]/);
  return (m ? m[0] : s).slice(0, 160);
};
var short5 = (v, n = 90) => {
  if (v === void 0) return "\u2014";
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > n ? s.slice(0, n - 1) + "\u2026" : s;
};
var PLAIN = {
  send: "where what you type enters \u2014 one entry each time you press Enter",
  button: "the button \u2014 each press is one event",
  total: "a running total \u2014 it remembers, and adds each press",
  scan: "keeps the list: adds what comes in, takes it off if it comes in again",
  history: "remembers every entry, in order",
  stats: "counts the entries and adds them up",
  tonum: "turns what you typed into a number",
  get: "fetches a web address, now and again",
  feedparse: "reads a feed (RSS, Atom or JSON) into items",
  concatl: "puts several lists together",
  take: "keeps the newest few",
  readable: "takes the markup off a page, leaving its title and words",
  number: "a number you type",
  note: "the words you type",
  seconds: "the time, as it passes",
  round: "rounds a number"
};
var HOME_CSS = `
:host{--amber:#f5b544;--amber2:#fbd38d}
.root{background:radial-gradient(1200px 500px at 50% -10%,#3a332e 0%,var(--bg0) 60%)}
.top{background:transparent;border-bottom:1px solid var(--edge);gap:8px}
.top h2{color:var(--amber);font:600 12px var(--mono);letter-spacing:.2em}
.wrap{flex:1;overflow:auto;display:flex;min-height:0}
.hmain{flex:1;min-width:0;overflow:auto;padding:22px 28px 40px;display:block}
.ask{max-width:760px;margin:6px auto 18px}
.ask h1{font:500 22px/1.25 var(--sans);color:var(--ink);margin-bottom:10px;letter-spacing:-.01em}
.ask .row{display:flex;gap:8px}
.ask input{font:15px var(--sans);padding:11px 14px;border-radius:10px;background:#1b1816;border-color:rgba(245,181,68,.35)}
.ask input:focus{border-color:var(--amber)}
.ask button.pri{background:var(--amber);border-color:var(--amber);color:#1a1612;font-size:14px;padding:0 16px;border-radius:10px}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}
.chips button{border-radius:999px;font-size:11.5px;padding:3px 10px;background:transparent}
.prop{max-width:760px;margin:0 auto 18px;border:1px solid rgba(245,181,68,.45);border-radius:12px;padding:14px 16px;background:rgba(245,181,68,.06)}
.prop h3{font:600 14px var(--sans);margin-bottom:4px}.prop p{color:var(--ink2);font-size:13px}
.prop .bx{font:11px var(--mono);color:var(--ink3);margin:8px 0}.prop .bx b{color:var(--ink2);font-weight:500}
.prop .acts{display:flex;gap:8px;align-items:center}
.tag{font:10px var(--mono);border-radius:5px;padding:1px 6px;border:1px solid var(--edge);color:var(--ink3)}
.tag.offline{color:#86efac;border-color:rgba(134,239,172,.4)}.tag.network{color:#93c5fd;border-color:rgba(147,197,253,.4)}.tag.view{color:#fde68a;border-color:rgba(253,230,138,.4)}.tag.mock{color:#fda4af;border-color:rgba(253,164,175,.45)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px;max-width:1100px;margin:0 auto}
.card{border:1px solid var(--edge);border-radius:14px;background:rgba(58,52,47,.72);padding:13px 14px 12px;display:flex;flex-direction:column;gap:8px;min-height:150px;transition:border-color .15s}
.card:hover{border-color:rgba(245,181,68,.5)}.card.sel{border-color:var(--amber);box-shadow:0 0 0 1px var(--amber) inset}
.card .ch{display:flex;align-items:center;gap:8px}.card .gl{font-size:15px;color:var(--amber);width:18px;text-align:center}
.card .ti{font:600 14px var(--sans);color:var(--ink);flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.card .open{border-radius:999px;font-size:11px;padding:2px 9px}
.card .body{flex:1;font-size:13px;color:var(--ink2);min-height:0;overflow:hidden}
.big{font:600 34px/1 var(--sans);color:var(--ink)}.big small{font-size:12px;color:var(--ink3);font-weight:400;margin-left:6px}
.items{display:flex;flex-direction:column;gap:3px}.items a,.items div{color:var(--ink2);text-decoration:none;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.items a:hover{color:var(--amber)}
.ctl{display:flex;gap:6px}.ctl input{font:13px var(--sans);padding:6px 9px}
.note{width:100%;min-height:62px;font:13px/1.45 var(--sans);background:transparent;border:1px dashed var(--edge);border-radius:8px;padding:6px 8px;resize:vertical}
.err{color:#fda4af;font-size:12px}.dim{color:var(--ink3);font-size:12px}
.empty{max-width:760px;margin:30px auto;text-align:center;color:var(--ink3);font-size:13px;line-height:1.7}
.detail{width:440px;flex:0 0 auto;border-left:1px solid var(--edge);background:rgba(40,36,33,.96);overflow:auto;padding:16px 18px}
.detail[hidden]{display:none}
.ladder{display:flex;gap:0;margin:10px 0 14px;border:1px solid var(--edge);border-radius:10px;overflow:hidden}
.ladder button{flex:1;border:0;border-radius:0;background:transparent;font:11px var(--mono);padding:7px 4px;color:var(--ink3);border-right:1px solid var(--edge)}
.ladder button:last-child{border-right:0}.ladder button.on{background:rgba(245,181,68,.14);color:var(--amber)}
.ladder button em{font-style:normal;display:block;font-size:9.5px;opacity:.7}
.detail h3{font:600 16px var(--sans);margin-bottom:2px}.detail .id{font:10.5px var(--mono);color:var(--ink4)}
.detail p{font-size:13px;color:var(--ink2);margin:6px 0}
.parts{display:flex;flex-direction:column;gap:7px;margin:8px 0}
.part{border:1px solid var(--edge);border-radius:9px;padding:7px 9px}.part b{font:600 12px var(--sans);color:var(--ink)}.part span{display:block;font-size:12px;color:var(--ink2)}
.part code{font:10px var(--mono);color:var(--ink4)}
.wires{font:11px var(--mono);color:var(--ink3);line-height:1.7}
.deeper{width:100%;margin-top:12px;padding:9px;border-radius:10px;font-size:13px}
.hist{max-width:1100px;margin:22px auto 0;font:11px var(--mono);color:var(--ink4)}
.honest{max-width:1100px;margin:16px auto 0;border-top:1px solid var(--edge);padding-top:10px;font-size:11.5px;color:var(--ink3);line-height:1.6}
[hidden]{display:none!important}
.honest summary{cursor:pointer;color:var(--ink3);font:11px var(--mono);letter-spacing:.04em;list-style:none}
.honest summary::-webkit-details-marker{display:none}
.honest summary:hover{color:var(--amber)}
.honest[open] summary{margin-bottom:6px}
.ask .hint{font:11px var(--mono);color:var(--ink4);margin-top:7px;min-height:14px}
.ask .hint kbd{font:10px var(--mono);border:1px solid var(--edge);border-radius:4px;padding:0 4px;color:var(--ink3)}
.prop.live{border-style:dashed}
.prop .live-note{font:10.5px var(--mono);color:var(--ink4)}
.gallery{max-width:1100px;margin:8px auto 0}
.gallery h4{font:600 11px var(--mono);letter-spacing:.14em;color:var(--ink3);text-transform:uppercase;margin:0 0 10px}
.gallery .gg{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}
.gallery button{text-align:left;display:flex;flex-direction:column;gap:6px;padding:12px 14px;border-radius:12px;border:1px solid var(--edge);background:rgba(58,52,47,.45);color:var(--ink);cursor:pointer;min-height:118px}
.gallery button:hover{border-color:var(--amber);background:rgba(245,181,68,.07)}
.gallery .gh{display:flex;align-items:center;gap:8px;font:600 14px var(--sans)}
.gallery .gh .gl{color:var(--amber);width:18px;text-align:center}
.gallery .gb{font-size:12px;color:var(--ink2);line-height:1.45;flex:1}
.gallery .ge{font:11px var(--mono);color:var(--ink4)}
.miss-alts{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.miss-alts button{border-radius:9px;font-size:12px;padding:5px 10px;text-align:left}
.miss-alts button small{display:block;font:10px var(--mono);color:var(--ink4);margin-top:2px}
.card.fresh{animation:fresh 1.6s ease-out}
@keyframes fresh{0%{box-shadow:0 0 0 2px var(--amber),0 0 24px rgba(245,181,68,.45)}100%{box-shadow:0 0 0 0 transparent}}
.sub{font-size:12px;color:var(--ink3);margin-top:2px}
.scr{display:flex;align-items:center;gap:8px;font:13px var(--mono);color:var(--ink3)}
.scr input{width:90px}
.scr .res{font:600 26px/1 var(--sans);color:var(--ink)}
.notehint{font:10px var(--mono);color:var(--ink4);margin-top:4px}
.rename{display:flex;gap:6px;align-items:center;margin:2px 0 4px}
.rename input{flex:1;font:600 15px var(--sans);padding:4px 8px;background:transparent;border:1px solid transparent;border-radius:7px;color:var(--ink)}
.rename input:hover{border-color:var(--edge)}.rename input:focus{border-color:var(--amber);background:#1b1816}
.dz{margin-top:18px;padding-top:12px;border-top:1px solid var(--edge);display:flex;gap:8px;align-items:center}
.dz .rm{color:#fda4af;border-color:rgba(253,164,175,.35)}
.dz .rm:hover{border-color:#fda4af}
.top .sbtn{max-width:280px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.steps{position:absolute;right:16px;top:44px;z-index:8;width:340px;border:1px solid var(--edge);border-radius:12px;background:#28241f;box-shadow:0 12px 40px #0008;padding:10px}
.steps h4{font:600 10px var(--mono);letter-spacing:.14em;color:var(--ink3);text-transform:uppercase;margin:0 0 6px}
.steps button{display:block;width:100%;text-align:left;border:0;border-radius:7px;background:transparent;padding:5px 8px;font-size:12.5px;color:var(--ink2)}
.steps button:hover{background:rgba(245,181,68,.1);color:var(--ink)}
.steps button small{font:10px var(--mono);color:var(--ink4);margin-right:6px}
.steps .dim{padding:4px 8px}
.card.suitec{background:linear-gradient(160deg,rgba(245,181,68,.08),rgba(58,52,47,.72) 55%)}
.card .kindtag{font:9.5px var(--mono);color:var(--ink4);letter-spacing:.08em;text-transform:uppercase}
.shelf{max-width:1100px;margin:26px auto 0}
.shelf h4{font:600 11px var(--mono);letter-spacing:.14em;color:var(--ink3);text-transform:uppercase;margin:0 0 10px}
.shelf .sg{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px}
.shelf button{text-align:left;display:flex;gap:9px;align-items:flex-start;padding:9px 11px;border-radius:10px;border:1px solid var(--edge);background:transparent;color:var(--ink)}
.shelf button:hover{border-color:var(--amber)}
.shelf .gl{color:var(--amber);width:16px;text-align:center;flex:0 0 auto}
.shelf b{display:block;font:600 12.5px var(--sans)}.shelf small{display:block;font-size:11px;color:var(--ink3);margin-top:2px;line-height:1.35}
.shelf .add b::before{content:"+ ";color:var(--amber)}
.chg{margin-top:14px;border-top:1px solid var(--edge);padding-top:10px}
.chg h4{font:600 10px var(--mono);letter-spacing:.14em;color:var(--ink3);text-transform:uppercase;margin:0 0 6px}
.chg input{width:100%;box-sizing:border-box;font:13px var(--sans);padding:7px 10px}
.chg .prop{margin:8px 0 0;max-width:none}
.histl{font-size:12px;color:var(--ink3);margin-top:8px;line-height:1.6}
.histl b{color:var(--ink2);font-weight:500}
.wrap{position:relative}
.seam{display:inline-flex;align-items:center;gap:4px;font:10px var(--mono);padding:1px 7px;border-radius:999px;border:1px solid var(--edge);color:var(--ink3);white-space:nowrap}
.seam::before{content:"●";font-size:8px}
.seam.pure{color:#86efac;border-color:rgba(134,239,172,.35)}.seam.mem{color:#fbbf24;border-color:rgba(251,191,36,.35)}
.seam.door{color:#fde68a;border-color:rgba(253,230,138,.3)}.seam.net{color:#93c5fd;border-color:rgba(147,197,253,.4)}
.seam.db{color:#67e8f9;border-color:rgba(103,232,249,.4)}.seam.wrk{color:#c4b5fd;border-color:rgba(196,181,253,.45)}
.seam.ext{color:#f9a8d4;border-color:rgba(249,168,212,.5)}
.card .cf{display:flex;align-items:center;gap:6px;margin-top:auto;padding-top:4px;border-top:1px solid rgba(150,141,134,.14)}
.chk{display:flex;align-items:center;gap:6px;cursor:pointer;padding:2px 4px;border-radius:6px;font-size:12.5px;color:var(--ink2)}
.chk:hover{background:rgba(245,181,68,.1);color:var(--ink)}
.chk::before{content:"☐";color:var(--amber);font-size:13px;flex:0 0 auto}
.chk:hover::before{content:"☑"}
.spark{display:block;width:100%;height:32px;margin:4px 0 2px}
.spark path{fill:none;stroke:var(--amber);stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.spark circle{fill:var(--amber2)}
.fbar{max-width:1100px;margin:0 auto 12px;display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.fbar button{font:11px var(--mono);padding:3px 10px;border-radius:999px;border:1px solid var(--edge);background:transparent;color:var(--ink3);cursor:pointer}
.fbar button.on{color:var(--amber);border-color:rgba(245,181,68,.55);background:rgba(245,181,68,.1)}
.fbar input{width:200px;margin-left:auto;font:12px var(--sans);padding:4px 10px;border-radius:999px}
.seambox{border:1px solid var(--edge);border-radius:9px;padding:8px 10px;margin:8px 0;background:rgba(20,18,16,.45);font-size:12px;line-height:1.5;color:var(--ink2)}
.seambox b{color:var(--ink)}
.pcfg{display:flex;gap:5px;margin-top:5px}.pcfg input{font:11px var(--mono);padding:3px 6px;flex:1}
.wrow{display:flex;gap:6px;align-items:center;margin-top:8px}.wrow select{flex:1;font:12px var(--mono);padding:4px 7px}
.togrow{display:flex;align-items:center;gap:8px;font:12.5px var(--mono);color:var(--ink2);cursor:pointer}
.togrow input{width:auto;accent-color:var(--amber)}
.sliderow{display:flex;align-items:center;gap:8px}.sliderow input{flex:1;accent-color:var(--amber)}
@media(max-width:720px){.detail{position:absolute;inset:0;width:auto;z-index:5;background:#28241f}.hmain{padding:14px 14px 30px}.grid,.gallery .gg{grid-template-columns:1fr}.ask h1{font-size:18px}.ask .hint{display:none}}
`;
var HomeSurface = class extends Surface {
  suiteId = "home";
  css = HOME_CSS;
  plan = null;
  miss = "";
  sel = null;
  depth = 1;
  sig = "";
  log = [];
  filter = "all";
  filterQ = "";
  constructor(host) {
    super(host);
  }
  status() {
    return { ok: true, why: "" };
  }
  build(root) {
    root.innerHTML = `<div class="top"><h2>\u2302 Home</h2><span class="stat" id="stat"></span><span class="sp"></span>
    <button id="impchip" title="import a shared .eidola-chip.json with seam preview">⤓ import chip</button>
    <button id="undo" class="sbtn" title="the room's own undo — takes back the last change, wherever it was made">↶ undo</button><button id="redo" class="sbtn">↷ redo</button><button id="hbtn" title="the steps undo would take back, newest first">history</button>
    <button id="field" title="the open field: every box, wired">field</button><button id="bench" title="the workbench: ids, ports, ticks, replay">workbench</button></div>
    <div class="wrap"><div class="hmain" id="main">
      <div class="ask"><h1>What do you want to keep, track, convert, or connect?</h1>
        <div class="row"><input id="q" placeholder="e.g. track my runs in km \xB7 convert km to miles \xB7 a shopping list \xB7 connect an mcp server" spellcheck="false" autocomplete="off"/><button class="pri" id="go">Go</button></div>
        <div class="hint" id="askhint">Type a sentence; a proposal appears as you type. <kbd>Enter</kbd> makes it \xB7 <kbd>Esc</kbd> clears \xB7 <kbd>/</kbd> comes back here</div>
        <div class="chips" id="ex"></div></div>
      <div id="prop"></div>
      <div class="fbar" id="fbar" hidden></div>
      <div class="grid" id="grid"></div>
      <div class="gallery" id="gallery"></div>
      <div class="shelf" id="shelf"></div>
      <div class="hist" id="hist"></div>
      <details class="honest"><summary>\u24D8 how this works, honestly</summary><b>What is real here.</b> Every card is a real content-addressed chip in this room, discovered by shape (Home holds no data of its own). Each card's badge tells you honestly where it executes: <b>core · pure / core + log</b> runs 100% inside Eidola's deterministic core; <b>worker · js-safe / python / ruby</b> runs pure code in a sealed Web Worker; <b>core + net / local db</b> crosses explicit browser doors; <b>external bridge</b> calls your own IDE runtime, MCP server, or authenticated API. Offline sentences match twelve starters; unmatched sentences can escalate to your connected AI model (which proposes vetted sandboxed units, chips, or omnibar commands for your approval). Card layout, sparklines, order, labels, and this drawer are head presentation (gauge) only.</details>
    </div><aside class="detail" id="detail" hidden></aside><div class="steps" id="steps" hidden></div></div>`;
    this.$("#ex").innerHTML = TEMPLATES_HOME.slice(0, 9).map((t) => `<button data-ex="${esc4(t.example)}">${esc4(t.glyph)} ${esc4(t.example)}</button>`).join("");
    const q = this.$("#q");
    const go = () => {
      clearTimeout(this.liveT);
      if (this.plan && this.planFor === q.value.trim() && !this.live) return this.make();
      this.propose(q.value);
    };
    this.$("#go").addEventListener("click", go);
    q.addEventListener("input", () => {
      clearTimeout(this.liveT);
      this.liveT = setTimeout(() => this.propose(q.value, true), 220);
    });
    q.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        if (this.plan && this.live && this.planFor === q.value.trim()) {
          this.live = false;
          return this.make();
        }
        go();
      }
      if (e.key === "Escape") {
        q.value = "";
        this.plan = null;
        this.miss = "";
        this.renderProp();
      }
    });
    this.sh.host.addEventListener("keydown", (e) => {
      const ae = this.sh.activeElement;
      const inField = !!ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName);
      if (e.key === "/" && !inField) {
        e.preventDefault();
        q.focus();
        q.select();
      }
      if (e.key === "Escape" && this.sel && !inField) {
        this.sel = null;
        this.sig = "";
        this.update();
      }
    });
    this.$("#gallery").addEventListener("click", (e) => {
      const b = e.target.closest("[data-ex]");
      if (b) {
        q.value = b.dataset.ex;
        this.propose(q.value);
        q.focus();
      }
    });
    this.$("#ex").addEventListener("click", (e) => {
      const b = e.target.closest("[data-ex]");
      if (b) {
        q.value = b.dataset.ex;
        this.propose(q.value);
      }
    });
    this.$("#fbar").addEventListener("click", (e) => {
      const b = e.target.closest("[data-flt]");
      if (b) {
        this.filter = b.dataset.flt;
        this.sig = "";
        this.update();
      }
    });
    this.$("#fbar").addEventListener("input", (e) => {
      if (e.target.id === "fq") {
        this.filterQ = e.target.value;
        this.sig = "";
        this.update();
      }
    });
    this.$("#prop").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.make) this.make();
      if (b.dataset.cancel) {
        this.plan = null;
        this.miss = "";
        this.renderProp();
      }
      if (b.dataset.alt) {
        const t = templateById(b.dataset.alt);
        if (t) {
          this.plan = t.plan(q.value || t.example);
          this.planFor = q.value.trim();
          this.live = false;
          this.miss = "";
          this.renderProp();
        }
      }
      if (b.dataset.toai) {
        const t = this.miss;
        this.miss = "";
        this.renderProp();
        this.host.home.askAI(t);
        this.note(`asked AI about “${t}”`);
        return;
      }
      if (b.dataset.models) {
        this.host.openSettings();
        return;
      }
      if (b.dataset.tomake) {
        const t = this.miss;
        this.down(null);
        this.host.home.toMake(t);
        this.note(`asked Make's author for “${t}”`);
        return;
      }
      if (b.dataset.tofield) {
        this.down();
        this.host.nav.home();
      }
    });
    const h = this.host.home;
    this.$("#impchip").addEventListener("click", () => h.importChipDialog());
    const undoN = (n) => {
      const names = h.steps().undo.slice(0, n);
      for (let i = 0; i < n; i++) h.undo();
      this.note(`took back: ${names.join(", ")}`);
      this.host.say(`took back: ${names.join(", ")} — redo puts it back`, "ok");
      this.sig = "";
      this.$("#steps").hidden = true;
      this.update();
    };
    this.$("#undo").addEventListener("click", () => undoN(1));
    this.$("#redo").addEventListener("click", () => {
      const nm = h.steps().redo[0];
      h.redo();
      this.note(`put back: ${nm ?? "it"}`);
      this.sig = "";
      this.update();
    });
    this.$("#hbtn").addEventListener("click", () => {
      const el = this.$("#steps");
      el.hidden = !el.hidden;
      if (!el.hidden) this.renderSteps();
    });
    this.$("#steps").addEventListener("click", (e) => {
      const b = e.target.closest("[data-back]");
      if (b) undoN(Number(b.dataset.back));
    });
    this.$("#shelf").addEventListener("click", (e) => {
      const b = e.target.closest("[data-place]");
      if (!b) return;
      const p = b.dataset.place;
      this.down(null);
      if (p === "field") return this.host.nav.home();
      if (p === "bench") return h.bench("", "panes");
      if (p === "chrome") return h.creator("chrome");
      h.openSuite(p);
    });
    this.$("#field").addEventListener("click", () => {
      this.down();
      this.host.nav.home();
    });
    this.$("#bench").addEventListener("click", () => {
      this.down();
      h.bench(this.sel ?? "", "panes");
    });
    const grid = this.$("#grid");
    grid.addEventListener("click", (e) => {
      const t = e.target;
      const chk = t.closest("[data-chk]");
      if (chk) {
        const occ = chk.dataset.occ, inner = chk.dataset.inner, val = chk.dataset.chk;
        this.host.fire(inner ? `${this.host.pathOf(occ)}/${inner}` : this.host.pathOf(occ), val);
        this.note(`toggled “${val}” on ${this.host.labelOf(occ)}`);
        h.settle();
        return;
      }
      const b = t.closest("[data-act]");
      if (b) {
        const occ = b.dataset.occ, a = b.dataset.act;
        if (a === "open") {
          this.sel = occ;
          this.depth = 1;
          this.sig = "";
          return this.update();
        }
        if (a === "press") {
          this.host.fire(b.dataset.inner ? `${this.host.pathOf(occ)}/${b.dataset.inner}` : this.host.pathOf(occ), 1);
          h.settle();
          return;
        }
        if (a === "send") {
          const i = b.parentElement.querySelector("input");
          this.send(occ, b.dataset.inner, i);
          return;
        }
        if (a === "refresh") {
          this.host.doors.refreshNow();
          this.host.say("refreshing external doors…", "wait");
          return;
        }
        if (a === "suite") {
          this.down(occ);
          h.openSuite(b.dataset.suite);
          return;
        }
        if (a === "creator") {
          this.down();
          h.creator(b.dataset.kind);
          return;
        }
        return;
      }
      if (t.closest("a,input,textarea,button,label")) return;
      const c = t.closest("[data-card]");
      if (c) {
        this.sel = c.dataset.card;
        this.depth = 1;
        this.sig = "";
        this.update();
      }
    });
    grid.addEventListener("keydown", (e) => {
      const k = e, t = k.target;
      if (k.key === "Enter" && t.dataset.send) {
        k.preventDefault();
        this.send(t.dataset.occ, t.dataset.inner, t);
      }
      if (k.key === "Enter" && (k.ctrlKey || k.metaKey) && t.dataset.note) {
        k.preventDefault();
        t.blur();
      }
    });
    grid.addEventListener("input", (e) => {
      const t = e.target;
      if (t.dataset.slide) {
        this.host.setLevel(t.dataset.path, Number(t.value));
        const sv = grid.querySelector(`[data-sv="${CSS.escape(t.dataset.path)}"]`);
        if (sv) sv.textContent = String(t.value);
        h.settle();
      }
    });
    grid.addEventListener("change", (e) => {
      const t = e.target;
      if (t.dataset.note) {
        h.mark();
        this.host.setLevel(t.dataset.path, t.value);
        this.note(`changed the words of ${this.host.labelOf(t.dataset.occ)}`);
        this.sig = "";
        this.update();
      }
      if (t.dataset.toggle) {
        this.host.setLevel(t.dataset.path, t.checked);
        h.settle();
      }
      if (t.dataset.typed) {
        this.host.setLevel(t.dataset.path, t.type === "number" ? Number(t.value) : t.value);
        h.settle();
      }
    });
    this.$("#detail").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b || !this.sel) return;
      const occ = this.sel;
      if (b.dataset.close) {
        this.sel = null;
        this.sig = "";
        return this.update();
      }
      if (b.dataset.depth) return this.goDepth(Number(b.dataset.depth));
      if (b.dataset.deeper) return this.goDepth(this.depth + 1);
      if (b.dataset.share) {
        h.shareChip(occ);
        this.note(`shared chip ${this.cardName(occ)}`);
        return;
      }
      if (b.dataset.cfg) {
        const inp = b.parentElement.querySelector("input");
        if (inp) this.applyPartConfig(occ, b.dataset.cfg, inp.value);
        return;
      }
      if (b.dataset.wirebtn) {
        const sel = this.$("#d-wireto");
        if (sel && sel.value) {
          const [toOcc, toPort] = sel.value.split(".");
          const fromPort = b.dataset.fromport;
          if (h.wireCards(occ, fromPort, toOcc, toPort)) {
            this.note(`wired ${this.cardName(occ)} → ${this.cardName(toOcc)}`);
            this.sig = "";
            this.update();
          }
        }
        return;
      }
      if (b.dataset.replay) {
        this.down();
        h.bench(occ, "tape");
      }
      if (b.dataset.cx) {
        this.down();
        h.creator("chrome");
      }
      if (b.dataset.suiteopen) {
        this.down();
        h.openSuite(b.dataset.suiteopen);
        return;
      }
      if (b.dataset.applychg) return this.applyChange();
      if (b.dataset.dropchg) {
        this.chg = null;
        this.sig = "";
        return this.update();
      }
      if (b.dataset.remove) {
        const name = this.host.labelOf(occ);
        h.remove(occ);
        this.sel = null;
        this.sig = "";
        this.note(`removed ${name}`);
        this.host.say(`removed \u201C${name}\u201D \u2014 undo brings it back`, "ok");
        this.update();
      }
    });
    // v2: rename from Home (a label is presentation; one undo step)
    const commitName = (i) => {
      const occ = i.dataset.occ, v = i.value.trim();
      if (!occ || !v || v === this.host.labelOf(occ)) return;
      h.rename(occ, v);
      this.note(`renamed it ${v}`);
      this.sig = "";
      this.update();
    };
    this.$("#detail").addEventListener("keydown", (e) => {
      const i = e.target;
      if (i.dataset && i.dataset.pcfg && e.key === "Enter") {
        e.preventDefault();
        this.applyPartConfig(i.dataset.occ, i.dataset.pcfg, i.value);
        return;
      }
      if (i.dataset && i.dataset.change && e.key === "Enter") {
        e.preventDefault();
        const v = i.value.trim();
        if (!v) return;
        this.proposeChange(i.dataset.occ, v);
        i.blur();
        this.sig = "";
        this.update();
        return;
      }
      if (!i.dataset || !i.dataset.rename) return;
      if (e.key === "Enter") {
        e.preventDefault();
        i.blur();
      }
      if (e.key === "Escape") {
        i.value = this.host.labelOf(i.dataset.occ);
        i.blur();
      }
    });
    this.$("#detail").addEventListener("focusout", (e) => {
      const i = e.target;
      if (i.dataset && i.dataset.rename) commitName(i);
    });
  }
  send(occ, inner, i) {
    if (!i.value.trim()) return;
    this.host.fire(`${this.host.pathOf(occ)}/${inner}`, i.value.trim());
    this.note(`added \u201C${i.value.trim()}\u201D to ${this.host.labelOf(occ)}`);
    i.value = "";
    this.host.home.settle();
  }
  note(s) {
    this.log.unshift(s);
    this.log = this.log.slice(0, 6);
  }
  /** levels 1–2 are in this drawer; 3 is the field, 4 the workbench — the same room, a level down */
  goDepth(d) {
    const occ = this.sel;
    if (!occ) return;
    const h = this.host.home;
    const c = this.cards().find((x) => x.occ === occ);
    if (d >= 4) {
      this.down();
      return h.bench(c?.creator ? this.firstCx() ?? occ : occ, "panes");
    }
    if (d === 3) {
      this.down();
      if (c?.creator) return h.creator("chrome");
      return this.host.nav.workshop(this.host.pathOf(occ));
    }
    this.depth = d;
    this.sig = "";
    this.update();
  }
  firstCx() {
    return Object.keys(this.host.root().panes).find((o) => o.startsWith("cxcheck")) ?? null;
  }
  propose(text, live = false) {
    const r = matchIntent(text);
    if (live && !r.best) {
      // while typing, a miss stays quiet; it is said plainly only when you ask (Enter / Go)
      if (this.live || this.miss || !text.trim()) {
        this.plan = null;
        this.miss = "";
        this.renderProp();
      }
      return;
    }
    this.plan = r.best;
    this.live = live && !!r.best;
    this.planFor = text.trim();
    this.miss = r.best ? "" : text.trim();
    this.renderProp(r.also.map((t) => t.id));
  }
  chg = null;
  /** every way down from Home goes through here, so the trail can name the card you came from */
  down(occ) {
    const o = occ === void 0 ? this.sel : occ;
    this.host.home.cameFrom("home", o ? { occ: o, label: this.cardName(o) } : null);
  }
  reopen(occ) {
    this.sel = occ;
    this.depth = 1;
    this.sig = "";
  }
  cardName(occ) {
    const c = this.cards().find((x) => x.occ === occ);
    if (c?.kind === "suite") return SUITES.find((x) => x.id === c.suite)?.name ?? occ;
    if (c?.kind === "creator") return "Chrome extension";
    return this.host.labelOf(occ);
  }
  renderSteps() {
    const st = this.host.home.steps(), el = this.$("#steps");
    el.innerHTML = `<h4>undo would take back, newest first</h4>${st.undo.length ? st.undo.map((n, i) => `<button data-back="${i + 1}"><small>${i + 1}</small>${esc4(n)}</button>`).join("") : `<div class="dim">nothing yet</div>`}<div class="dim" style="margin-top:6px">Click a step to go back to just before it. Presses and entries are history on the workbench tape, not edits.</div>`;
  }
  /** v3: "change what this does" in plain words — a proposal on the drawer, applied as ONE undoable edit */
  proposeChange(occ, text) {
    const c = this.cards().find((x) => x.occ === occ);
    if (!c) return;
    const cur = this.guessTemplate(c);
    const r = matchIntent(text);
    let t = r.best && r.best.template !== "chrome" ? templateById(r.best.template) : cur;
    if (cur && r.best && r.best.template !== cur.id && !/\b(make it|turn it into|instead|as a)\b/i.test(text)) t = cur;
    if (!t || t.id === "chrome") {
      this.chg = { occ, miss: text };
      return;
    }
    let ctx = text;
    if (t.id === "feed" && cur?.id === "feed" && c.g) {
      const keep = /\b(only|just|instead)\b/i.test(text) ? [] : Object.values(c.g.panes).map((p) => p.config && p.config.url).filter(Boolean);
      ctx = `feed ${text} ${keep.join(" ")}`;
    }
    if (t.id === "script" && cur?.id === "script" && !/python|ruby|javascript|\bjs\b/i.test(text)) ctx = `${text} ${String(c.u.body?.lang ?? "")}`;
    const plan = t.plan(ctx);
    if (t.id === cur?.id && t.id !== "page") plan.title = this.host.labelOf(occ);
    this.chg = { occ, plan, loses: ["tracker", "list", "counter"].includes(cur?.id) };
  }
  applyChange() {
    const g = this.chg;
    if (!g || !g.plan) return;
    const p = g.plan, t = templateById(p.template), old = this.host.labelOf(g.occ);
    const a = t.build(this.store, p);
    if (!a) return;
    const names = this.host.home.replace(g.occ, a, `changed ${old}`);
    if (!names) return;
    const occ = Object.values(names)[0];
    if (p.template === "note" && p.params.text) this.host.setLevel(this.host.pathOf(occ), String(p.params.text));
    this.host.tick({});
    if (p.status === "network") this.host.doors.refreshNow();
    this.chg = null;
    this.sel = occ;
    this.fresh = occ;
    this.sig = "";
    this.note(`changed ${old}`);
    this.host.say(`changed “${old}” — one step; undo takes it back`, "ok");
    this.update();
  }
  chgHtml(c) {
    const t = this.guessTemplate(c);
    if (!t || c.kind === "suite" || c.kind === "creator" || c.kind === "note") return "";
    const ph = t.id === "feed" ? "e.g. also follow typescript releases \xB7 only example.org/feed" : t.id === "page" ? "e.g. show wikipedia.org instead" : t.id === "script" ? "e.g. make it python" : t.id === "tracker" ? "e.g. track it in miles" : "say how it should change";
    let prop = "";
    const g = this.chg && this.chg.occ === c.occ ? this.chg : null;
    if (g?.miss) prop = `<div class="prop"><p>I can't turn it into that yet — try saying it as one of the eight kinds, or change it on the field (③).</p><div class="acts"><button data-dropchg="1">ok</button></div></div>`;
    else if (g?.plan) {
      const p = g.plan;
      prop = `<div class="prop"><h3>${esc4(templateById(p.template).glyph)} ${esc4(p.title)} <span class="tag ${p.status}">${p.status === "offline" ? "works offline" : p.status === "network" ? "needs the network" : "own view"}</span></h3><p>${esc4(p.says)}</p><div class="bx">made of: ${p.boxes.map((b) => `<b>${esc4(b)}</b>`).join(" \xB7 ")}</div>${g.loses ? `<p class="err" style="font-size:12px">It starts fresh: what this card remembers now is not carried over (undo brings it back).</p>` : ""}<div class="acts"><button class="pri" data-applychg="1">Change it</button><button data-dropchg="1">not this</button><span class="sp"></span><span class="dim">one step</span></div></div>`;
    }
    return `<div class="chg"><h4>change what it does</h4><input data-change="1" data-occ="${esc4(c.occ)}" placeholder="${esc4(ph)}" spellcheck="false"/>${prop}</div>`;
  }
  planFor = "";
  live = false;
  liveT = 0;
  fresh = null;
  applyPartConfig(occ, child, text) {
    let v;
    const t = text.trim();
    if (t === "") v = void 0;
    else {
      try {
        v = JSON.parse(t);
      } catch {
        v = t;
      }
    }
    if (this.host.edit((g) => editChip(this.store, g, occ, (gi) => withConfig(gi, child, v)), `edit ${child} config`)) {
      this.note(`updated ${child} config on ${this.cardName(occ)}`);
      this.host.doors.refreshNow();
      this.sig = "";
      this.update();
    }
  }
  sparkHtml(nums) {
    const xs = (Array.isArray(nums) ? nums : []).filter((x) => typeof x === "number" && Number.isFinite(x));
    if (xs.length < 2) return "";
    const min = Math.min(...xs), max = Math.max(...xs), span = max - min || 1;
    const W = 210, H = 28, pad = 4;
    const pts = xs.slice(-24).map((v, i, arr) => {
      const x = pad + (i / Math.max(1, arr.length - 1)) * (W - pad * 2);
      const y = H - pad - ((v - min) / span) * (H - pad * 2);
      return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
    });
    const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ");
    const last = pts[pts.length - 1];
    return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/><circle cx="${last[0]}" cy="${last[1]}" r="2.6"/></svg>`;
  }
  renderProp(also = []) {
    const el = this.$("#prop");
    if (this.miss) {
      const liveAI = this.host.settings.describeFor("omnibar").mode === "live";
      const fits = TEMPLATES_HOME.filter((t2) => t2.id !== "chrome" && t2.id !== "bridge").map((t2) => {
        let ti = "";
        try {
          ti = t2.plan(this.miss).title;
        } catch {
        }
        return `<button data-alt="${t2.id}">${esc4(t2.glyph)} as ${esc4(t2.name.toLowerCase())}<small>${esc4(ti || t2.name)}</small></button>`;
      }).join("");
      el.innerHTML = `<div class="prop"><h3>No built-in template matched \u201C${esc4(short5(this.miss, 60))}\u201D</h3>
      <p>${liveAI ? `Your connected AI model can propose vetted sandboxed units, chips, or wiring for this — nothing lands until you approve it.` : `Home matches twelve starters offline. Ask AI (uses the vetted offline author or your connected model), pick a starter below, or open <b>Make</b>.`}</p>
      <div class="miss-alts">${fits}</div>
      <div class="acts" style="margin-top:10px;flex-wrap:wrap">
        <button class="pri" data-toai="1">✦ Ask AI to build this ›</button>
        <button data-tomake="1">open in Make ›</button>
        ${liveAI ? "" : `<button data-models="1">connect a model…</button>`}
        <button data-tofield="1">open the field ›</button><span class="sp"></span><button data-cancel="1">close</button>
      </div></div>`;
      return;
    }
    if (!this.plan) {
      el.innerHTML = "";
      return;
    }
    const p = this.plan, t = templateById(p.template);
    const st = p.status === "offline" ? "works offline" : p.status === "network" ? "needs the network" : "opens its own view";
    el.innerHTML = `<div class="prop${this.live ? " live" : ""}" data-plan="${esc4(p.template)}"><h3>${esc4(t.glyph)} ${esc4(p.title)} <span class="tag ${p.status}">${st}</span></h3><p>${esc4(p.says)}</p>
    <div class="bx">it will be made of: ${p.boxes.map((b) => `<b>${esc4(b)}</b>`).join(" \xB7 ")}</div>
    <div class="acts"><button class="pri" data-make="1">${p.status === "view" ? "Open it" : "Make it"}</button><button data-cancel="1">not this</button>
    ${also.length ? `<span class="dim">or:</span>${also.map((id2) => `<button class="sm" data-alt="${id2}">${esc4(templateById(id2).name)}</button>`).join("")}` : ""}
    <span class="sp"></span><span class="dim">${this.live ? "<kbd style='font:10px var(--mono);border:1px solid var(--edge);border-radius:4px;padding:0 4px'>Enter</kbd> to make \xB7 " : ""}one step \u2014 undo takes it back</span></div></div>`;
  }
  make() {
    const p = this.plan;
    if (!p) return;
    const t = templateById(p.template);
    const h = this.host.home;
    if (p.template === "chrome") {
      this.plan = null;
      this.renderProp();
      this.down();
      h.creator("chrome");
      this.note("opened the Chrome extension builder");
      return;
    }
    if (p.template === "bridge") {
      this.plan = null;
      this.renderProp();
      this.down();
      h.openSuite("bridge");
      this.note("opened Bridge · MCP & External Runtimes");
      return;
    }
    const a = t.build(this.store, p);
    if (!a) return;
    const names = this.host.install(a, `home: ${p.title}`);
    if (!names) return;
    const occ = Object.values(names)[0];
    if (p.template === "note" && p.params.text) this.host.setLevel(this.host.pathOf(occ), String(p.params.text));
    if (a.initLevel) {
      for (const [rel, val] of Object.entries(a.initLevel)) {
        const [k, ...rest] = rel.split("/");
        const mapped = names[k] ?? occ;
        this.host.setLevel([this.host.pathOf(mapped), ...rest].join("/"), val);
      }
    }
    this.host.tick({});
    if (p.status === "network") this.host.doors.refreshNow();
    this.plan = null;
    this.renderProp();
    this.$("#q").value = "";
    this.note(`made ${p.title}`);
    this.fresh = occ;
    this.live = false;
    this.planFor = "";
    this.sel = null;
    this.sig = "";
    this.host.say(`made \u201C${p.title}\u201D \u2014 one step; undo takes it back`, "ok");
    this.update();
  }
  /** the cards: found in the room by shape, every repaint — Home keeps no list of its own */
  cards() {
    const root = this.host.root(), out = [], h = this.host.home;
    const cl = locateCouncil(this.store, root);
    const skip = new Set(cl.ok ? [cl.loc.taskEp, cl.loc.verdictEp, cl.loc.toolEp].map((x) => x.split("#")[0]) : []);
    const suiteAt = /* @__PURE__ */ new Map();
    if (cl.ok) suiteAt.set(cl.loc.councilPath.split("/")[0], "council");
    let fo = null;
    try {
      fo = locateFeed(this.store, root);
    } catch {
    }
    if (typeof fo === "string") suiteAt.set(fo.split("/")[0], "feed");
    let cxDone = false;
    for (const occ of Object.keys(root.panes)) {
      if (skip.has(occ)) continue;
      let u;
      try {
        u = this.store.unit(root.panes[occ].unit);
      } catch {
        continue;
      }
      const uid = root.panes[occ].unit;
      if (suiteAt.has(occ)) {
        out.push({ occ, uid, kind: "suite", suite: suiteAt.get(occ), u, g: u.graph ?? null, ctl: [], outs: outPorts(u).map((p) => p.name), ins: inPorts(u).map((p) => p.name) });
        continue;
      }
      const cx = h.creatorOf(occ);
      if (cx) {
        if (!cxDone) {
          cxDone = true;
          out.push({ occ, uid, kind: "creator", u, g: null, ctl: [], outs: [], ins: [], creator: cx });
        }
        continue;
      }
      if (u.cls === "container" && u.graph) {
        const ctl = [];
        for (const [k, p] of Object.entries(u.graph.panes)) {
          const iu = this.store.unit(p.unit);
          const d = iu.cls === "source" ? doorOf(iu.powers) : null;
          if (d && ["press", "send", "toggle", "slide", "typed"].includes(d)) ctl.push({ inner: k, door: d, cfg: p.config });
        }
        out.push({ occ, uid, kind: "chip", u, g: u.graph, ctl, outs: outPorts(u).map((p) => p.name), ins: inPorts(u).map((p) => p.name) });
      } else if (u.cls === "source") {
        const d = doorOf(u.powers);
        if (d === "typed") out.push({ occ, uid, kind: "note", u, g: null, ctl: [], outs: ["out"], ins: [] });
        else if (d && ["press", "send", "toggle", "slide"].includes(d)) out.push({ occ, uid, kind: "chip", u, g: null, ctl: [{ inner: "", door: d, cfg: root.panes[occ].config }], outs: outPorts(u).map((p) => p.name), ins: [] });
        else if (d === "bridge" || d === "db") out.push({ occ, uid, kind: "chip", u, g: null, ctl: [], outs: outPorts(u).map((p) => p.name), ins: [] });
      } else if (u.cls === "pure" && u.body && u.body["@"] === "host/1" && !libOf(uid)) out.push({ occ, uid, kind: "script", u, g: null, ctl: [], outs: outPorts(u).map((p) => p.name), ins: inPorts(u).map((p) => p.name) });
    }
    return out;
  }
  glyphOf(c) {
    if (c.kind === "suite") return SUITES.find((x) => x.id === c.suite)?.glyph ?? "◍";
    if (c.kind === "creator") return "◧";
    if (c.kind === "note") return "\u270E";
    if (c.kind === "script") return "\u03BB";
    const sb = seamBadge(this.store, c.uid);
    if (sb.tone === "ext") return "\u26A1";
    if (sb.tone === "db") return "\u2637";
    const outs = c.outs.join(",");
    if (outs.includes("entries")) return "\u2197";
    if (outs === "count") return "\uFF0B";
    if (outs === "secs") return "\u23F1";
    if (c.u.ports.some((p) => p.frame)) return "\u21C4";
    if (outs === "items" && c.ctl.some((x) => x.door === "send")) return "\u2611";
    if (outs.startsWith("items")) return "\u224B";
    if (outs.includes("rows")) return "\u2637";
    if (outs.includes("title")) return "\u25AD";
    if (outs === "out") return "\u03BB";
    return "\u25A3";
  }
  bodyHtml(c) {
    const H = this.host;
    if (c.kind === "suite") {
      const su = SUITES.find((x) => x.id === c.suite);
      return `<div class="kindtag">a suite \xB7 its own view</div><div data-outs="${esc4(c.occ)}">${this.outsHtml(c)}</div><div style="margin-top:8px"><button class="sm pri" data-act="suite" data-suite="${esc4(c.suite)}" data-occ="${esc4(c.occ)}">open ${esc4(su?.name ?? c.suite)} ›</button></div>`;
    }
    if (c.kind === "creator") {
      const ck = Object.keys(H.root().panes).find((o) => o.startsWith("cxcheck"));
      const r = ck ? H.outValue(ck, "report") : void 0;
      const probs = r?.problems ?? [];
      const errs = probs.filter((p) => p.level === "error");
      return `${r ? r.ok ? `<div style="color:#86efac">\u2713 ready to load \xB7 ${esc4(r.files)} files</div>` : `<div class="err">\u2717 ${errs.length} problem${errs.length > 1 ? "s" : ""}: ${esc4(short5(errs[0]?.msg, 80))}</div>` : `<div class="dim">no check yet</div>`}
      <div class="dim" style="margin-top:6px">files, manifest, check and export live in their own view.</div><div style="margin-top:8px"><button class="sm" data-act="creator" data-kind="chrome" data-occ="${esc4(c.occ)}">open the builder</button></div>`;
    }
    if (c.kind === "note") {
      const path = H.pathOf(c.occ), v = H.srcValue(path);
      return `<textarea class="note" data-note="1" data-occ="${esc4(c.occ)}" data-path="${esc4(path)}" placeholder="write\u2026" spellcheck="true">${esc4(v === void 0 ? "" : String(v))}</textarea><div class="notehint">kept when you click away \xB7 Ctrl+Enter \xB7 undo takes it back</div>`;
    }
    const ctl = c.ctl.map((x) => {
      const base = `data-occ="${esc4(c.occ)}" data-inner="${esc4(x.inner)}"`;
      const path = x.inner ? `${H.pathOf(c.occ)}/${x.inner}` : H.pathOf(c.occ);
      const cur = H.srcValue(path);
      const cfg = x.cfg && typeof x.cfg === "object" && !Array.isArray(x.cfg) ? x.cfg : {};
      if (x.door === "press") return `<button class="pri" data-act="press" ${base}>\uFF0B one</button>`;
      if (x.door === "send") return `<div class="ctl"><input data-send="1" ${base} placeholder="${c.outs.includes("entries") ? "a number, Enter" : "type, Enter"}" spellcheck="false"/><button data-act="send" ${base}>add</button></div>`;
      if (x.door === "toggle") return `<label class="togrow"><input type="checkbox" data-toggle="1" ${base} data-path="${esc4(path)}" ${cur === true ? "checked" : ""}/><span>${cur === true ? "on" : "off"}</span></label>`;
      if (x.door === "slide") return `<div class="sliderow"><input type="range" data-slide="1" ${base} data-path="${esc4(path)}" min="${cfg.min ?? 0}" max="${cfg.max ?? 100}" step="${cfg.step ?? 1}" value="${typeof cur === "number" ? cur : cfg.min ?? 0}"/><span class="dim" data-sv="${esc4(path)}">${esc4(short5(cur ?? cfg.min ?? 0))}</span></div>`;
      return `<div class="ctl"><input data-typed="1" ${base} data-path="${esc4(path)}" type="number" value="${esc4(cur === void 0 ? "" : String(cur))}" placeholder="a number"/></div>`;
    }).join("");
    if (c.ctl.length === 1 && c.ctl[0].door === "typed" && c.outs.length === 1) {
      const outFrame = c.u.ports.find((p) => p.dir === "out")?.frame;
      const inFrame = c.g ? this.store.unit(c.g.panes[c.ctl[0].inner]?.unit)?.ports?.[0]?.frame : null;
      return `<div class="dim">${inFrame && outFrame ? `frame wire: <code>${esc4(inFrame)}</code> → <code>${esc4(outFrame)}</code>` : "type a number; the chip runs on it"}</div><div class="scr">${ctl.replace('class="ctl"', 'class="ctl" style="display:inline-flex"')}<span>\u2192</span><span class="res" data-outs="${esc4(c.occ)}">${this.outsHtml(c)}</span></div>`;
    }
    return `<div data-outs="${esc4(c.occ)}">${this.outsHtml(c)}</div>${ctl}`;
  }
  outsHtml(c) {
    const H = this.host, v = (p) => H.outValue(c.occ, p);
    if (c.kind === "suite" && c.suite === "council") {
      const bits = c.outs.map((o) => {
        const x = v(o);
        if (x === void 0 || x === null || x === "" || (typeof x === "object" && !Array.isArray(x))) return null;
        if (Array.isArray(x) && !x.length) return null;
        return Array.isArray(x) ? `<b>${esc4(x.length)}</b> <span class="dim">${esc4(o)}</span>` : `<span class="dim">${esc4(o)}</span> ${esc4(short5(x, 60))}`;
      }).filter(Boolean).slice(0, 3);
      return bits.length ? `<div class="items">${bits.map((b) => `<div>${b}</div>`).join("")}</div>` : `<div class="dim">idle — a planner, a worker and a critic, waiting for a task in their view</div>`;
    }
    const err = (c.outs.includes("err") ? v("err") : void 0) ?? (c.outs.includes("problem") ? v("problem") : void 0);
    if (c.outs.includes("entries")) {
      const e = v("entries") ?? [], tot = v("total"), n = v("count"), mean = v("mean");
      const un = (String(this.host.labelOf(c.occ)).match(/\b(km|miles|kg|lbs|hours|min(?:utes)?|steps|kr|nok|usd|eur)\b/i)?.[1] ?? "").toLowerCase();
      const r2 = (x) => Math.round(x * 100) / 100;
      return `<div class="big">${esc4(typeof tot === "number" ? r2(tot) : 0)}<small>${un ? esc4(un) + " " : ""}total</small></div><div class="sub">${esc4(n ?? 0)} entr${n === 1 ? "y" : "ies"}${typeof mean === "number" && n ? ` \xB7 average ${esc4(r2(mean))}${un ? " " + esc4(un) : ""}` : ""}</div>${this.sparkHtml(e)}<div class="dim">${e.length ? "last: " + e.slice(-5).map((x) => esc4(x)).join(", ") : "nothing yet \u2014 type a number below"}</div>`;
    }
    if (c.outs.length === 1 && typeof v(c.outs[0]) === "number") return c.ctl.length === 1 && c.ctl[0].door === "typed" ? esc4(v(c.outs[0])) : `<div class="big">${esc4(v(c.outs[0]))}</div>${c.outs[0] === "count" ? `<div class="sub">presses so far</div>` : c.outs[0] === "secs" ? `<div class="sub">elapsed seconds</div>` : ""}`;
    if (c.outs.includes("title") && c.outs.includes("text")) {
      return err ? `<div class="err">couldn't read it: ${esc4(short5(err, 90))}</div>` : `<div style="font-weight:600;color:var(--ink)">${esc4(short5(v("title") ?? "\u2026", 70))}</div><div class="dim">${esc4(short5(v("text") ?? "", 180))}</div>`;
    }
    const sendCtl = c.ctl.find((x) => x.door === "send");
    const items = c.outs.includes("items") ? v("items") : c.outs.includes("rows") ? v("rows") : c.outs.length === 1 ? v(c.outs[0]) : void 0;
    if (Array.isArray(items)) {
      if (!items.length) return err ? `<div class="err">couldn't read it: ${esc4(short5(err, 90))}</div>` : `<div class="dim">nothing yet</div>`;
      const isChecklist = !!sendCtl && c.outs.join(",") === "items" && seamBadge(this.store, c.uid).tone !== "db";
      return `<div class="items">${items.slice(0, 7).map((x) => {
        if (x && typeof x === "object" && !Array.isArray(x)) {
          const o = x;
          const t = String(o.title ?? o.name ?? (o.key !== void 0 && o.value !== void 0 ? `${typeof o.value === "string" ? o.value : short5(o.value, 50)}` : short5(o, 60)));
          return o.link || o.url ? `<a href="${esc4(o.link ?? o.url)}" target="_blank" rel="noopener">${esc4(t)}</a>` : `<div>\u2022 ${esc4(t)}</div>`;
        }
        if (isChecklist) return `<div class="chk" data-chk="${esc4(String(x))}" data-occ="${esc4(c.occ)}" data-inner="${esc4(sendCtl.inner)}" title="click to check off (fires through the send door)">${esc4(short5(x, 60))}</div>`;
        return `<div>\u2022 ${esc4(short5(x, 60))}</div>`;
      }).join("")}${items.length > 7 ? `<div class="dim">+ ${items.length - 7} more</div>` : ""}</div>`;
    }
    if (c.kind === "script") {
      const o = v(c.outs[0]);
      return o === void 0 ? `<div class="dim">no result yet${/python|ruby/.test(String(c.u.body.lang)) ? " \u2014 its runtime downloads on first use (needs the network)" : ""}</div>` : `<div style="font:13px var(--mono);color:var(--ink)">${esc4(short5(o, 140))}</div>`;
    }
    if (err) return `<div class="err">${esc4(short5(err, 110))}</div>`;
    return c.outs.filter((o) => o !== "err" && o !== "problem").map((o) => `<div><span class="dim">${esc4(o)}</span> ${esc4(short5(v(o), 85))}</div>`).join("");
  }
  cardHtml(c) {
    const sb = c.kind === "creator" ? { tone: "pure", label: "core · 9 boxes", detail: "Creator view of 9 content-addressed boxes." } : seamBadge(this.store, c.uid);
    const canRefresh = sb.tone === "net" || sb.tone === "ext";
    return `<div class="card${c.kind === "suite" ? " suitec" : ""}${this.sel === c.occ ? " sel" : ""}${this.fresh === c.occ ? " fresh" : ""}" data-card="${esc4(c.occ)}"><div class="ch"><span class="gl">${esc4(this.glyphOf(c))}</span><span class="ti" title="${esc4(this.host.labelOf(c.occ))}">${esc4(this.cardName(c.occ))}</span>
    <button class="open" data-act="open" data-occ="${esc4(c.occ)}" title="open it \u2014 what it is, in plain words; then the field, then the workbench">open \u203A</button></div>
    <div class="body">${this.bodyHtml(c)}</div>
    <div class="cf"><span class="seam ${esc4(sb.tone)}" title="${esc4(sb.detail)}">${esc4(sb.label)}</span><span class="sp" style="flex:1"></span>${canRefresh ? `<button class="sm" data-act="refresh" data-occ="${esc4(c.occ)}" title="refresh external door now">\u21BB</button>` : ""}</div></div>`;
  }
  /** the drawer: level 1 in plain words, level 2 the parts and their wires — words first, wires second */
  detailHtml(c) {
    const H = this.host, name = this.cardName(c.occ);
    const steps = [[1, "in plain words", "\u2460"], [2, "its parts", "\u2461"], [3, "on the field", "\u2462"], [4, "workbench", "\u2463"]];
    const ladder = `<div class="ladder">${steps.map(([d, l, g]) => `<button data-depth="${d}" class="${this.depth === d ? "on" : ""}">${g} ${l}<em>${d <= 2 ? "here" : "one level down"}</em></button>`).join("")}</div>`;
    const id2 = c.kind === "creator" ? "a view of 9 boxes" : `unit ${unitId(c.u).slice(0, 20)}\u2026`;
    const sb = c.kind === "creator" ? { tone: "pure", label: "core · 9 boxes", detail: "All 9 boxes live in the core; layout and line toggles are head presentation." } : seamBadge(this.store, c.uid);
    let body = "";
    const parts = c.g ? Object.entries(c.g.panes).map(([k, p]) => ({ k, p, u: this.store.unit(p.unit), lib: libOf(p.unit) })) : [];
    if (this.depth === 1) {
      const t = this.guessTemplate(c);
      const su = c.kind === "suite" ? SUITES.find((x) => x.id === c.suite) : null;
      body = `<div class="seambox"><span class="seam ${esc4(sb.tone)}">${esc4(sb.label)}</span><div style="margin-top:5px"><b>Core vs. Head:</b> ${esc4(sb.detail)}</div></div>`;
      body += `<p>${esc4(su ? su.blurb : t ? t.blurb : c.kind === "script" ? "A small program as a box. Its script is its identity: change it and it becomes a new box." : "A chip: boxes wired together, shown here as one card.")}</p>`;
      if (su) body += `<p><button class="pri" data-suiteopen="${esc4(c.suite)}">open ${esc4(su.name)}'s own view ›</button></p>`;
      if (c.kind === "chip" || c.kind === "suite") body += `<p class="dim">It is made of ${parts.length} box${parts.length === 1 ? "" : "es"}:</p><div class="parts">${parts.map((x) => `<div class="part"><b>${esc4(x.lib?.name ?? x.u.cls)}</b><span>${esc4(PLAIN[x.lib?.id ?? ""] ?? firstSentence(x.lib?.note ?? `a ${x.u.cls} box`))}</span></div>`).join("")}</div>`;
      else if (c.kind === "note") body += `<p class="dim">It is one box: a source whose value is what you type. Changing the words enters through its door, and undo takes it back.</p>`;
      else if (c.kind === "creator") body += `<p class="dim">The builder is its own view: each file is a box whose config is the file, a manifest box, a check, a bundle and an export. Open it on the field (\u2462) to change any of them.</p>`;
      else body += `<p class="dim">Language: ${esc4(String(c.u.body.lang ?? "js").split("/")[0])}. Open it on the field (\u2462) and double-click to edit the script, or use focus mode.</p>`;
      // Quick-connect: wire this card's first output into any pane/chip with an input port in the room
      if (c.outs.length && c.kind !== "creator") {
        const root = this.host.root();
        const targets = [];
        for (const occ2 of Object.keys(root.panes)) {
          if (occ2 === c.occ) continue;
          let u2;
          try {
            u2 = this.store.unit(root.panes[occ2].unit);
          } catch {
            continue;
          }
          for (const ip of inPorts(u2)) targets.push({ val: `${occ2}.${ip.name}`, label: `${this.cardName(occ2)}.${ip.name} (${ip.shape})` });
        }
        if (targets.length) {
          body += `<div class="chg"><h4>connect output <code>${esc4(c.outs[0])}</code> to another unit or card</h4><div class="wrow"><select id="d-wireto">${targets.map((x) => `<option value="${esc4(x.val)}">${esc4(x.label)}</option>`).join("")}</select><button class="sm pri" data-wirebtn="1" data-fromport="${esc4(c.outs[0])}">wire →</button></div></div>`;
        } else {
          body += `<div class="chg"><h4>connect output <code>${esc4(c.outs[0])}</code></h4><div class="dim">Add any unit or script with an input port (via Make, AI, or Field) to wire this output directly into it.</div></div>`;
        }
      }
      const hist = c.kind === "creator" ? [] : this.host.home.historyOf(c.occ);
      body += `<div class="histl">${hist.length ? `Recent changes, newest first: ${hist.map((x) => `<b>${esc4(x)}</b>`).join(" \xB7 ")}` : "No edits to it in this session's undo history."} <span class="dim">Presses and entries are on the tape (replay its ticks).</span></div>`;
      body += this.chgHtml(c);
    } else {
      const wires = c.g ? c.g.wires.map((w) => `${w.from[0] === "@in" ? "card" : esc4(w.from[0])}.${esc4(w.from[1])} \u2192 ${w.to[0] === "@out" ? "card" : esc4(w.to[0])}.${esc4(w.to[1])}`) : [];
      body = c.g ? `<div class="parts">${parts.map((x) => `<div class="part"><b>${esc4(x.k)}</b> <code>${esc4(x.lib?.name ?? x.u.cls)} \xB7 ${esc4(x.u.cls)}</code><span>${esc4(PLAIN[x.lib?.id ?? ""] ?? firstSentence(x.lib?.note ?? ""))}</span>${c.kind === "chip" ? `<div class="pcfg"><input data-pcfg="${esc4(x.k)}" data-occ="${esc4(c.occ)}" value="${esc4(x.p.config === null || x.p.config === void 0 ? "" : JSON.stringify(x.p.config))}" placeholder="config (JSON or text)" spellcheck="false"/><button class="sm" data-cfg="${esc4(x.k)}">set</button></div>` : ""}</div>`).join("")}</div>
      <h4 style="margin-top:12px">wires</h4><div class="wires">${wires.map((w) => `<div>${w}</div>`).join("")}</div>` : `<p class="dim">${c.kind === "note" ? "One box, no wires: a source with a typed door." : c.kind === "creator" ? "Files \u2192 manifest \u2192 check and bundle \u2192 export. The builder view draws these lines; toggle them there." : "One box, no wires inside: its script."}</p>`;
      body += `<p class="dim" style="margin-top:10px">Outputs: ${c.outs.map((o) => `<code>${esc4(o)}</code>`).join(" ") || "\u2014"}</p>`;
    }
    const head = c.kind === "creator" ? `<h3 style="flex:1">${esc4(this.glyphOf(c))} ${esc4(name)}</h3>` : `<div class="rename" style="flex:1"><span class="gl" style="color:var(--amber)">${esc4(this.glyphOf(c))}</span><input data-rename="1" data-occ="${esc4(c.occ)}" value="${esc4(name)}" title="rename it \u2014 a label only; Enter keeps it, undo takes it back" spellcheck="false"/></div>`;
    return `<div style="display:flex;align-items:center;gap:8px">${head}<button class="sm" data-close="1" title="Esc">close</button></div>
    <div class="id">${esc4(id2)} \xB7 a real chip in this room</div>${ladder}${body}
    <button class="pri deeper" data-deeper="1">${this.depth === 1 ? "\u2461 show its parts, configs & wires \u203A" : "\u2462 open it on the field \u203A"}</button>
    <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><button class="sm" data-depth="4">\u2463 workbench</button><button class="sm" data-replay="1" title="the workbench tape: recent ticks, \u03C3 diff, replay">replay its ticks</button>${c.kind === "creator" ? "" : `<button class="sm" data-share="1" title="export this single chip + its dependency closure as .eidola-chip.json (no secrets)">⤒ share chip</button>`}</div>
    ${c.kind === "creator" || c.kind === "suite" ? "" : `<div class="dz"><button class="sm rm" data-remove="1" title="takes it out of the room \u2014 one step, undo brings it back">remove this card</button><span class="dim">undo brings it back</span></div>`}`;
  }
  renderShelf() {
    const H = this.host.home, el = this.$("#shelf");
    const place = (id2, gl, name, what, add = false) => `<button data-place="${id2}" class="${add ? "add" : ""}"><span class="gl">${gl}</span><span><b>${esc4(name)}</b><small>${esc4(what)}</small></span></button>`;
    const sig = ["council", "feed"].map((x) => H.suiteInstalled(x) ? 1 : 0).join("");
    if (el.dataset.sig === sig) return;
    el.dataset.sig = sig;
    const cin = sig[0] === "1", fin = sig[1] === "1";
    el.innerHTML = `<h4>Other places in this room — the same content, other views</h4><div class="sg">
      ${place("field", "◇", "Field", "every box, wired; change anything while it runs")}
      ${place("bridge", "⚡", "Bridge & MCP", "connect your IDE runtime, MCP servers, design systems & APIs")}
      ${place("make", "✎", "Make", "ask an author for a sandboxed unit or chip, vetted before it lands")}
      ${place("council", "◍", "Council", cin ? "planner, worker and critic on a shared log" : "add three agents that share a log — one undoable step", !cin)}
      ${place("feed", "☰", fin ? "Feed" : "Feed reader", fin ? "your sources, filters and ranking" : "add an omnifeed with filters and ranking — one step", !fin)}
      ${place("board", "▦", "Board & Data", "widget grid + local IndexedDB table browser")}
      ${place("chrome", "◧", "Chrome extension", "a builder: files, manifest, check, export")}
      ${place("bench", "≣", "Workbench", "ids, ports, memory, the tick tape and replay")}
    </div>`;
  }
  guessTemplate(c) {
    if (c.kind === "suite") return void 0;
    const g = this.glyphOf(c);
    return TEMPLATES_HOME.find((t) => t.glyph === g);
  }
  matchesFilter(c) {
    if (this.filterQ.trim()) {
      const q = this.filterQ.trim().toLowerCase();
      if (!this.cardName(c.occ).toLowerCase().includes(q) && !c.occ.toLowerCase().includes(q)) return false;
    }
    if (this.filter === "all") return true;
    const sb = c.kind === "creator" ? { tone: "pure" } : seamBadge(this.store, c.uid);
    if (this.filter === "interactive") return c.ctl.length > 0 || c.kind === "note";
    if (this.filter === "data") return ["net", "db", "ext"].includes(sb.tone);
    if (this.filter === "suites") return c.kind === "suite" || c.kind === "creator";
    return true;
  }
  update() {
    const allCards = this.cards(), h = this.host.home;
    const cards = allCards.filter((c) => this.matchesFilter(c));
    const d = h.depth();
    this.$("#undo").disabled = !d.undo;
    this.$("#redo").disabled = !d.redo;
    const st = h.steps();
    this.$("#undo").textContent = st.undo[0] ? `↶ undo \xB7 ${st.undo[0]}` : "↶ undo";
    this.$("#undo").title = st.undo[0] ? `takes back: ${st.undo[0]} — the room's own undo, wherever the change was made` : "nothing to undo";
    this.$("#redo").textContent = st.redo[0] ? `↷ redo \xB7 ${st.redo[0]}` : "↷ redo";
    if (!this.$("#steps").hidden) this.renderSteps();
    this.renderShelf();
    this.$("#stat").textContent = `${allCards.length} card${allCards.length === 1 ? "" : "s"} \xB7 ${d.undo} step${d.undo === 1 ? "" : "s"} to undo`;
    if (this.sel && !allCards.some((c) => c.occ === this.sel)) this.sel = null;
    const fbar = this.$("#fbar");
    fbar.hidden = allCards.length < 2;
    if (!fbar.hidden && this.sh.activeElement?.id !== "fq") {
      fbar.innerHTML = [["all", `all (${allCards.length})`], ["interactive", "interactive"], ["data", "data & bridges"], ["suites", "suites"]].map(([k, l]) => `<button data-flt="${k}" class="${this.filter === k ? "on" : ""}">${esc4(l)}</button>`).join("") + `<input id="fq" placeholder="filter cards…" value="${esc4(this.filterQ)}" spellcheck="false"/>`;
    }
    const grid = this.$("#grid");
    const struct = JSON.stringify(cards.map((c) => [c.occ, c.kind, unitId(c.u), this.host.labelOf(c.occ)])) + "|" + this.sel + "|" + this.filter + "|" + this.filterQ;
    const ae = this.sh.activeElement;
    const typing = !!ae && grid.contains(ae) && /^(INPUT|TEXTAREA)$/.test(ae.tagName);
    if (struct !== this.sig && !typing) {
      this.sig = struct;
      grid.innerHTML = cards.map((c) => this.cardHtml(c)).join("") || (allCards.length ? `<div class="empty" style="grid-column:1/-1">No cards match that filter.</div>` : "");
      if (this.fresh) {
        const fe = grid.querySelector(`[data-card="${CSS.escape(this.fresh)}"]`);
        fe?.scrollIntoView({ block: "nearest", behavior: "smooth" });
        this.fresh = null;
      }
    } else {
      for (const c of cards) {
        if (c.kind === "note") continue;
        const el = grid.querySelector(`[data-card="${CSS.escape(c.occ)}"] .body`);
        if (!el) continue;
        if (c.kind === "creator") {
          el.innerHTML = this.bodyHtml(c);
          continue;
        }
        const o = el.querySelector(`[data-outs]`);
        if (o) o.innerHTML = this.outsHtml(c);
      }
    }
    const gal = this.$("#gallery");
    gal.hidden = allCards.length > 0;
    this.$("#ex").hidden = allCards.length === 0;
    if (!allCards.length && !gal.innerHTML) {
      const st2 = (s) => s === "offline" ? "works offline" : s === "network" ? "needs the network" : "opens its own view";
      gal.innerHTML = `<h4>Things Home can make \u2014 pick one, or say your own</h4><div class="gg">${TEMPLATES_HOME.map((t) => {
        let s = "offline";
        try {
          s = t.plan(t.example).status;
        } catch {
        }
        const lbl = t.id === "script" ? "JS offline \xB7 Python needs network" : st2(s);
        return `<button data-ex="${esc4(t.example)}"><span class="gh"><span class="gl">${esc4(t.glyph)}</span>${esc4(t.name)}<span class="sp" style="flex:1"></span><span class="tag ${t.id === "script" ? "offline" : s}">${lbl}</span></span><span class="gb">${esc4(t.blurb)}</span><span class="ge">\u201C${esc4(t.example)}\u201D</span></button>`;
      }).join("")}</div><p class="dim" style="margin-top:12px">Every card is a real chip in this room. Open one to see what runs in the core vs. the head, edit configs, wire cards together, or share a chip.</p>`;
    }
    const det = this.$("#detail"), sc = allCards.find((c) => c.occ === this.sel);
    const editingDrawer = !!this.sh.activeElement && det.contains(this.sh.activeElement) && /^(INPUT|SELECT|TEXTAREA)$/.test(this.sh.activeElement.tagName);
    if (sc && editingDrawer) {
    } else if (sc) {
      det.hidden = false;
      det.innerHTML = this.detailHtml(sc);
    } else {
      det.hidden = true;
      det.innerHTML = "";
    }
    this.$("#hist").textContent = this.log.length ? "recently: " + this.log.join(" \xB7 ") : "";
  }
};
export const homeSuite = {
  id: "home",
  name: "Home",
  tab: "home",
  glyph: "\u2302",
  blurb: "Start from what you want: say it, and Home makes real content-addressed chips. Every card shows honestly what runs in the core vs. the head, workers, or external bridges.",
  installed: () => true,
  chipPath: () => null,
  install: () => [],
  attach: (host) => new HomeSurface(host)
};

