// @ts-nocheck
import { FrameRegistry, PRIMS, Store, blobId, canon, canonHex, collapse, container, graph, graphHash, hash, primUnit } from "../../core/src/index.js";
import { Surface, esc as esc4 } from "./kit-lib.js";
import { renderSceneSvg } from "./lens.js";

const P = [...PRIMS.values()];

var CM_NODES = {
  canon: { title: "canon.ts + sha256.ts", layer: "Core Kernel", role: "Deterministic CVE-1 binary encoding and SHA-256 content addressing. Guarantees {b:1,a:2} and {a:2,b:1} produce identical hashes across every language.", laws: "Laws 1–3 · Identity is Content" },
  model: { title: "model.ts + store.ts", layer: "Core Kernel", role: "Immutable Unit, Pane, Wire, Graph records plus content-addressed Store (units, blobs, lineage) and provisional Draft tickets.", laws: "Law 1 · Merkle DAG · Drafts stay provisional until declared" },
  prims: { title: "prims.ts (24 Core Atoms)", layer: "Core Kernel", role: "The minimal shared ground across JS/Python cores: pure arithmetic/list/logic ops, source, delay/sum/hist, and effect print.", laws: "Law 4 · Zero hidden ambient state" },
  frames: { title: "frames.ts (FrameRegistry)", layer: "Core Kernel", role: "Loop-coherent dimensional conversions (temp.c/f/k, dist.km/mi/m, mass.kg/lb, time.s/min/hr) inserted directly along typed wires.", laws: "Coherence: checkLoops() verifies zero drift around cycles" },
  engine: { title: "flatten.ts + engine.ts + caps.ts", layer: "Core Kernel", role: "Flattens nested containers, rejects un-delayed cycles, enforces capability powers (mem:r/w, emit, world), and executes deterministic ticks.", laws: "Laws 5–7 · Memoizable · Replayable" },
  host: { title: "RoomHost + POLYGLOT_WORKER", layer: "Harness / Host", role: "Runs js/sandbox-1 pure units in a zero-CDN isolated Web Worker, plus Pyodide/Ruby WASM workers and Core PrimHost.", laws: "Zero window/fetch/localStorage/keys inside sandboxed workers" },
  doors: { title: "Doors + Bridge / MCP", layer: "Harness / Host", role: "All external novelty (typed input, sliders, buttons, clock, fetch, IndexedDB, MCP HTTP, REST APIs) enters strictly through journalled sources and leaves via effects.", laws: "Law 5 · Secrets stay browser-only outside content" },
  head: { title: "Eidola Head + Present (Gauge)", layer: "Head / Surface", role: "Free Field canvas, auto-folding dock, Welcome Card, Quick Box, Inspector, Options, Lenses, and Suites (Home, VibeMath, Core Explorer, Bridge, Council).", laws: "Law 8 · Moving, resizing, folding & renaming NEVER change graphHash" }
};
var CM_CSS = `
.main{flex-direction:column;overflow:auto;padding:14px 20px;gap:14px}
.cm-tabs{display:flex;gap:6px;flex-wrap:wrap;flex:0 0 auto;border-bottom:1px solid var(--edge);padding-bottom:10px}
.cm-tabs button{font:11.5px var(--mono);padding:6px 12px;border-radius:8px;border:1px solid var(--edge);color:var(--ink3);background:rgba(20,18,17,.5)}
.cm-tabs button.on{color:var(--amber);border-color:var(--amber);background:rgba(251,191,36,.12)}
.cm-svg{width:100%;max-width:1040px;height:auto;border:1px solid var(--edge);border-radius:12px;background:#171412;display:block}
.cm-node{cursor:pointer}.cm-node rect{transition:stroke .15s,fill .15s}.cm-node:hover rect,.cm-node.on rect{stroke:#fbbf24;stroke-width:2.2}
.cm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}
.cm-atom{border:1px solid var(--edge);border-radius:10px;padding:9px 11px;background:rgba(34,30,27,.8);display:flex;flex-direction:column;gap:5px;font:11.5px var(--mono)}
.cm-atom b{color:var(--amber)}.cm-cls{font-size:9.5px;padding:1px 6px;border-radius:999px;border:1px solid var(--edge);color:var(--ink3);align-self:flex-start}
.cm-cls.pure{color:#86efac;border-color:rgba(134,239,172,.35)}.cm-cls.delay{color:#93c5fd;border-color:rgba(147,197,253,.35)}
.cm-cls.source{color:#fde68a;border-color:rgba(251,191,36,.4)}.cm-cls.effect{color:#fda4af;border-color:rgba(251,113,133,.4)}
.cm-pipe{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;align-items:stretch}
.cm-stage{border:1px solid var(--edge);border-radius:10px;padding:10px;background:rgba(34,30,27,.8);font:11px/1.45 var(--sans);color:var(--ink2)}
.cm-stage b{display:block;font:600 11px var(--mono);color:var(--amber);margin-bottom:4px}
.cm-kpis{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}
.cm-kpi{border:1px solid var(--edge);border-radius:9px;padding:8px 10px;background:rgba(20,18,17,.7);font-family:var(--mono)}
.cm-kpi b{display:block;font-size:16px;color:var(--amber);font-weight:500}.cm-kpi span{font-size:9.5px;color:var(--ink4);text-transform:uppercase}
.cm-two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.cm-mat{width:100%;border-collapse:collapse;font:11.5px var(--sans)}
.cm-mat th,.cm-mat td{border-bottom:1px solid var(--edge);padding:7px 9px;text-align:left;vertical-align:top}
.cm-mat th{font:600 10px var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--ink4)}
@media(max-width:900px){.cm-pipe,.cm-kpis,.cm-two{grid-template-columns:1fr}}
`;
var CoreMapSurface = class extends Surface {
  suiteId = "coremap";
  css = CM_CSS;
  tab = "arch";
  selNode = "engine";
  probeJson = '{\n  "b": 1,\n  "a": 2\n}';
  frVal = 100;
  frFrom = "temp.c";
  frTo = "temp.f";
  scR = 34;
  scHue = 38;
  lawMsg = "";
  status() {
    return { ok: true, why: "" };
  }
  build(root) {
    root.innerHTML = `<div class="top"><h2>◈ Core &amp; Harness Explorer · Visual Guide</h2><span class="stat" id="cm-stat"></span><span class="sp"></span>
      <button id="cm-field">◇ Field</button><button id="cm-home">⌂ Home</button></div>
    <div class="main">
      <div class="cm-tabs" id="cm-tabs">
        <button data-t="arch">1. Architecture Map</button>
        <button data-t="tick">2. Live Tick Pipeline</button>
        <button data-t="probes">3. Core Probes (CVE-1 &amp; Frames)</button>
        <button data-t="atoms">4. Bare Core Atoms (24 Prims)</button>
        <button data-t="bootstrap">5. Bootstrapping &amp; Non-Gauge Visuals</button>
      </div>
      <div id="cm-body"></div>
    </div>`;
    this.$("#cm-home").onclick = () => this.host.home.openSuite("home");
    this.$("#cm-field").onclick = () => this.host.nav.home();
    this.$("#cm-tabs").onclick = (e) => {
      const b = e.target.closest("[data-t]");
      if (!b) return;
      this.tab = b.dataset.t;
      this.update();
    };
  }
  update() {
    if (!this.sh) return;
    const ed = window.eidola;
    const P4 = this.store.persist;
    const gh = this.host.home.graphHash();
    const tick = ed?.levels?.[0]?.engine?.tickIndex ?? 0;
    this.$("#cm-stat").textContent = `${P4.unitIds().length} units · ${P4.blobIds().length} blobs · ${this.store.draftIds().length} drafts · t${tick} · ${String(gh).slice(0, 12)}…`;
    for (const b of this.sh.querySelectorAll("#cm-tabs button")) b.classList.toggle("on", b.dataset.t === this.tab);
    const body = this.$("#cm-body");
    if (this.tab === "arch") this.renderArch(body, P4, gh, tick);
    else if (this.tab === "tick") this.renderTick(body, ed, gh, tick);
    else if (this.tab === "probes") this.renderProbes(body, gh);
    else if (this.tab === "atoms") this.renderAtoms(body);
    else this.renderBootstrap(body);
  }
  renderArch(body, P4, gh, tick) {
    const n = CM_NODES[this.selNode] ?? CM_NODES.engine;
    const nodeBox = (id, x, y, w, h, title, sub, fill, stroke) => `<g class="cm-node${this.selNode === id ? " on" : ""}" data-node="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/><text x="${x + w / 2}" y="${y + 23}" text-anchor="middle" fill="#efedeb" font-size="12" font-weight="600" font-family="ui-monospace,monospace">${title}</text><text x="${x + w / 2}" y="${y + 40}" text-anchor="middle" fill="#b9b3ad" font-size="10" font-family="ui-monospace,monospace">${sub}</text></g>`;
    body.innerHTML = `<svg class="cm-svg" viewBox="0 0 980 300">
      <defs>
        <marker id="arr-p" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,1 L9,5 L0,9 z" fill="#c4b5fd"/></marker>
        <marker id="arr-b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,1 L9,5 L0,9 z" fill="#93c5fd"/></marker>
        <marker id="arr-a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,1 L9,5 L0,9 z" fill="#fbbf24"/></marker>
      </defs>
      <rect x="16" y="16" width="300" height="268" rx="12" fill="rgba(52,211,153,0.05)" stroke="rgba(52,211,153,0.3)" stroke-dasharray="5 3"/>
      <text x="32" y="38" fill="#86efac" font-size="10" font-family="ui-monospace,monospace" letter-spacing="1.6">CORE KERNEL (PURE · DETERMINISTIC)</text>
      ${nodeBox("canon", 34, 52, 264, 52, "canon.ts + sha256.ts", "CVE-1 bytes · unit:/blob: hashes", "#202824", "#34d39966")}
      ${nodeBox("model", 34, 114, 264, 52, "model.ts + store.ts", "units · panes · wires · drafts", "#202824", "#34d39966")}
      ${nodeBox("prims", 34, 176, 128, 48, "prims.ts", "24 core.* atoms", "#202824", "#34d39966")}
      ${nodeBox("frames", 170, 176, 128, 48, "frames.ts", "°C/°F/K · km/mi", "#202824", "#34d39966")}
      ${nodeBox("engine", 34, 232, 264, 42, "flatten + engine + caps", "topo tick · powers · memo", "#202824", "#34d39988")}

      <rect x="348" y="16" width="286" height="268" rx="12" fill="rgba(139,92,246,0.05)" stroke="rgba(167,139,250,0.32)" stroke-dasharray="5 3"/>
      <text x="364" y="38" fill="#c4b5fd" font-size="10" font-family="ui-monospace,monospace" letter-spacing="1.6">HARNESS / HOST (ISOLATION &amp; I/O)</text>
      ${nodeBox("host", 366, 68, 250, 74, "RoomHost + Workers", "js/sandbox-1 · Pyodide · Ruby", "#262130", "#a78bfa66")}
      ${nodeBox("doors", 366, 168, 250, 82, "Doors + Bridge / MCP", "typed · clock · fetch · IDB · /mcp", "#212633", "#93c5fd66")}

      <rect x="666" y="16" width="298" height="268" rx="12" fill="rgba(251,191,36,0.05)" stroke="rgba(251,191,36,0.32)" stroke-dasharray="5 3"/>
      <text x="682" y="38" fill="#fde68a" font-size="10" font-family="ui-monospace,monospace" letter-spacing="1.6">HEAD / SURFACE (GAUGE · LAW 8)</text>
      ${nodeBox("head", 684, 68, 262, 182, "Eidola Head + Suites", "Field · Dock · VibeMath · Home", "#2b251f", "#fbbf2466")}
      <text x="815" y="140" text-anchor="middle" fill="#b9b3ad" font-size="10" font-family="ui-monospace,monospace">present: x/y/w/h · lenses · views</text>
      <text x="815" y="158" text-anchor="middle" fill="#b9b3ad" font-size="10" font-family="ui-monospace,monospace">ui: dockPinned · welcome card</text>
      <text x="815" y="182" text-anchor="middle" fill="#86efac" font-size="10" font-family="ui-monospace,monospace">ZERO effect on graphHash</text>
      <text x="815" y="218" text-anchor="middle" fill="#93c5fd" font-size="10" font-family="ui-monospace,monospace">window.eidolaBridge API</text>

      <path d="M316,105 L364,105" stroke="#c4b5fd" stroke-width="2" marker-end="url(#arr-p)"/>
      <path d="M364,210 L316,210" stroke="#93c5fd" stroke-width="2" marker-end="url(#arr-b)"/>
      <path d="M616,115 L682,115" stroke="#fbbf24" stroke-width="2" marker-end="url(#arr-a)"/>
      <path d="M682,205 L616,205" stroke="#fbbf24" stroke-width="1.6" stroke-dasharray="4 3" marker-end="url(#arr-a)"/>
      <text x="340" y="96" text-anchor="middle" fill="#c4b5fd" font-size="9" font-family="ui-monospace,monospace">eval</text>
      <text x="340" y="226" text-anchor="middle" fill="#93c5fd" font-size="9" font-family="ui-monospace,monospace">journal</text>
      <text x="649" y="106" text-anchor="middle" fill="#fbbf24" font-size="9" font-family="ui-monospace,monospace">sigma</text>
      <text x="649" y="222" text-anchor="middle" fill="#fbbf24" font-size="9" font-family="ui-monospace,monospace">edits</text>
    </svg>
    <div class="card" style="margin-top:12px">
      <div class="row" style="margin-top:0"><h4>${esc4(n.title)} · <span class="dim">${esc4(n.layer)}</span></h4><span class="sp"></span><span style="font:10px var(--mono);color:var(--amber)">${esc4(n.laws)}</span></div>
      <p style="font:12.5px/1.55 var(--sans);color:var(--ink2);margin:6px 0 10px">${esc4(n.role)}</p>
      <div class="cm-kpis">
        <div class="cm-kpi"><b>${P4.unitIds().length}</b><span>stored units</span></div>
        <div class="cm-kpi"><b>${P4.blobIds().length}</b><span>content blobs</span></div>
        <div class="cm-kpi"><b>${this.store.draftIds().length}</b><span>open drafts</span></div>
        <div class="cm-kpi"><b>${P4.memAddrs().length}</b><span>mem logs</span></div>
        <div class="cm-kpi"><b>t${tick}</b><span>${esc4(String(gh).slice(0, 8))}…</span></div>
      </div>
    </div>`;
    body.querySelectorAll("[data-node]").forEach((el) => {
      el.onclick = () => {
        this.selNode = el.dataset.node;
        this.update();
      };
    });
  }
  renderTick(body, ed, gh, tick) {
    const last = ed?.tape?.[ed.tape.length - 1];
    const obs = last?.observed?.length ?? 0;
    const ran = last?.ran ?? (ed?.ran?.length ?? 0);
    const sigN = last?.sigma ? Object.keys(last.sigma).length : Object.keys(ed?.sigma ?? {}).length;
    body.innerHTML = `<div class="card">
      <div class="row" style="margin-top:0"><h4 style="margin:0">Live 5-Stage Core Tick Pipeline</h4><span class="sp"></span><button class="pri" id="cm-step">▶ Step 1 Tick</button></div>
      <div class="cm-pipe" style="margin-top:12px">
        <div class="cm-stage"><b>1. Journal Novelty</b>Harness gathers changed source inputs (typed numbers, slider drags, button presses, fetch replies, clock) into <code>journal</code>.</div>
        <div class="cm-stage"><b>2. Read Delays</b>All <code>delay</code> units (<code>last</code>, <code>total</code>, <code>history</code>) fold their append-only logs to emit previous-tick state — breaking feedback cycles cleanly.</div>
        <div class="cm-stage"><b>3. Topo Pure Eval</b>Flatten runs pure nodes in topological order, applying <code>FrameRegistry</code> conversions (e.g. <code>temp.c → temp.f</code>) along frame-typed wires.</div>
        <div class="cm-stage"><b>4. Append Memory</b>New values arriving at <code>delay</code> inputs are queued and appended atomically to their scoped memory log after evaluation.</div>
        <div class="cm-stage"><b>5. Emit Effects</b>Effects (<code>ask/1</code>, <code>db/put/1</code>, <code>bridge/call/1</code>, <code>download/1</code>) leave the Core to the Harness Doors.</div>
      </div>
      <div class="cm-kpis" style="margin-top:12px">
        <div class="cm-kpi"><b>t${tick}</b><span>tick index</span></div>
        <div class="cm-kpi"><b>${obs}</b><span>observed</span></div>
        <div class="cm-kpi"><b>${ran}</b><span>sites ran</span></div>
        <div class="cm-kpi"><b>${sigN}</b><span>sigma entries</span></div>
        <div class="cm-kpi"><b>${esc4(String(gh).slice(0, 10))}</b><span>graphHash</span></div>
      </div>
      <div class="note" style="margin-top:8px">Last sigmaHash: <code>${esc4(last?.sigmaHash || "step to record")}</code> · Note: pure informal formula panes run asynchronously in the sealed <code>js/sandbox-1</code> Web Worker and refresh once the worker replies.</div>
    </div>`;
    this.$("#cm-step").onclick = () => {
      window.eidola?.step();
      this.update();
    };
  }
  renderProbes(body, gh) {
    let cHex = "", bHash = "", jErr = "";
    try {
      const parsed = JSON.parse(this.probeJson);
      cHex = canonHex(parsed);
      bHash = blobId(parsed);
    } catch (e) {
      jErr = e?.message || "invalid JSON";
    }
    const frames = ["temp.c", "temp.f", "temp.k", "dist.km", "dist.mi", "dist.m", "mass.kg", "mass.lb", "time.s", "time.min", "time.hr"];
    let fRoute = "—", fOut = "—", fLoops = "";
    try {
      const ok = ROOM_FRAMES.connectable(this.frFrom, this.frTo);
      if (ok) {
        const r = ROOM_FRAMES.canonicalRoute(this.frFrom, this.frTo);
        fRoute = r.length ? routeName(r) : "(identity)";
        let v = Number(this.frVal);
        for (const t of r) v = t.fn(v);
        fOut = String(Math.round(v * 1e6) / 1e6);
      } else {
        fRoute = "no route (incompatible dimensions)";
      }
      const bad = ROOM_FRAMES.checkLoops();
      fLoops = bad.length ? `⚠ ${bad.length} incoherent loops` : "✓ all frame loops coherent";
    } catch (e) {
      fRoute = e?.message || "error";
    }
    body.innerHTML = `<div class="cm-two">
      <div class="card">
        <h4>CVE-1 Canonical Encoder &amp; Hasher</h4>
        <textarea id="cm-j" style="width:100%;min-height:92px;background:#14110f;color:var(--ink);border:1px solid var(--edge);border-radius:7px;padding:8px;font:12px var(--mono)">${esc4(this.probeJson)}</textarea>
        <div class="row" style="margin-top:6px"><button class="sm" id="cm-swap">swap keys {a:2,b:1}</button><button class="sm" id="cm-orig">reset {b:1,a:2}</button></div>
        ${jErr ? `<div style="color:var(--no);font:11px var(--mono);margin-top:8px">✗ ${esc4(jErr)}</div>` : `<div class="note" style="margin-top:8px"><b>blobId:</b><br/><code>${esc4(bHash)}</code><br/><b>canonHex (${cHex.length / 2} bytes):</b><br/><code style="word-break:break-all">${esc4(cHex)}</code></div>`}
      </div>
      <div class="card">
        <h4>Live FrameRegistry Route Tester</h4>
        <div class="row"><input id="cm-fv" type="number" value="${this.frVal}" style="width:90px"/><select id="cm-ff">${frames.map((f) => `<option value="${f}"${f === this.frFrom ? " selected" : ""}>${f}</option>`).join("")}</select><span>→</span><select id="cm-ft">${frames.map((f) => `<option value="${f}"${f === this.frTo ? " selected" : ""}>${f}</option>`).join("")}</select></div>
        <div class="cm-kpi" style="margin-top:10px"><b>${esc4(fOut)} ${esc4(this.frTo)}</b><span>route: ${esc4(fRoute)}</span></div>
        <div class="note" style="margin-top:8px;color:var(--ok)">${esc4(fLoops)}</div>
      </div>
    </div>
    <div class="card" style="margin-top:12px">
      <h4>Law 8 Experiment: Gauge vs. Content</h4>
      <div class="row"><span class="note" style="margin:0">Current <code>graphHash</code>: <code style="color:var(--amber)">${esc4(gh)}</code></span><span class="sp"></span>
        <button class="sm" id="cm-gauge">Move / Gauge tweak</button><button class="sm pri" id="cm-content">+ Place Raw core.add</button></div>
      ${this.lawMsg ? `<div class="note" style="color:var(--amber);margin-top:6px">${esc4(this.lawMsg)}</div>` : ""}
    </div>`;
    this.$("#cm-j").oninput = (e) => {
      this.probeJson = e.target.value;
      this.update();
      const ta = this.$("#cm-j");
      if (ta) {
        ta.focus();
        ta.setSelectionRange(ta.value.length, ta.value.length);
      }
    };
    this.$("#cm-swap").onclick = () => { this.probeJson = '{\n  "a": 2,\n  "b": 1\n}'; this.update(); };
    this.$("#cm-orig").onclick = () => { this.probeJson = '{\n  "b": 1,\n  "a": 2\n}'; this.update(); };
    this.$("#cm-fv").oninput = (e) => { this.frVal = Number(e.target.value); this.update(); };
    this.$("#cm-ff").onchange = (e) => { this.frFrom = e.target.value; this.update(); };
    this.$("#cm-ft").onchange = (e) => { this.frTo = e.target.value; this.update(); };
    this.$("#cm-gauge").onclick = () => {
      const ed = window.eidola;
      if (!ed) return;
      const first = Object.keys(ed.rootGraph().panes)[0];
      if (first && ed.present.views.free?.members[first]) {
        ed.present.views.free.members[first].x += 12;
      } else {
        ed.ui.sky = ed.ui.sky === "open" ? "up" : "open";
        ed.saveUi();
        ed.layout();
      }
      const after = this.host.home.graphHash();
      this.lawMsg = `Gauge changed → graphHash ${after === gh ? "STAYED IDENTICAL ✓" : "changed?!"} (${String(after).slice(0, 14)}…)`;
      this.update();
    };
    this.$("#cm-content").onclick = () => {
      const ed = window.eidola;
      if (!ed) return;
      const uid = ed.store.putUnit(primUnit("core.add"));
      ed.present.unitLabel[uid] = "core.add";
      ed.switchView("free");
      ed.addPane(uid, "add");
      const after = this.host.home.graphHash();
      this.lawMsg = `Content changed (placed bare core.add) → graphHash MOVED (${String(gh).slice(0, 10)}… → ${String(after).slice(0, 10)}…)`;
      this.update();
    };
  }
  renderAtoms(body) {
    body.innerHTML = `<div class="note" style="margin:0 0 10px">All <b>${P.length} bare Core primitives</b> directly read from <code>PRIMS</code> (zero starter library wrappers). Click <b>+ place raw</b> to build graphs strictly out of Core atoms on the Free Field:</div>
    <div class="cm-grid">${P.map((d) => `<div class="cm-atom">
      <div class="row" style="margin:0"><b>${esc4(d.op)}</b><span class="sp"></span><span class="cm-cls ${esc4(d.cls)}">${esc4(d.cls)}</span></div>
      <div class="dim">in: ${esc4(d.ports.filter((p) => p.dir === "in").map((p) => `${p.name}:${p.shape}`).join(", ") || "—")}</div>
      <div class="dim">out: ${esc4(d.ports.filter((p) => p.dir === "out").map((p) => `${p.name}:${p.shape}`).join(", ") || "—")}</div>
      ${d.powers.length ? `<div style="color:#c4b5fd;font-size:10px">powers: ${esc4(d.powers.join(" · "))}</div>` : `<div style="color:#86efac;font-size:10px">pure · zero powers</div>`}
      <button class="sm" data-rawprim="${esc4(d.op)}" style="margin-top:4px">+ place raw</button>
    </div>`).join("")}</div>`;
    body.querySelectorAll("[data-rawprim]").forEach((b) => {
      b.onclick = () => {
        const ed = window.eidola;
        if (!ed) return;
        const op = b.dataset.rawprim;
        const uid = ed.store.putUnit(primUnit(op));
        ed.present.unitLabel[uid] = op.replace("core.", "");
        ed.switchView("free");
        ed.addPane(uid, op.replace("core.", ""));
        ed.safeTick();
        ed.render();
        ed.say(`placed bare Core atom ${op}`, "ok");
      };
    });
  }
  renderBootstrap(body) {
    const sceneVal = {
      "@": "scene/1", w: 260, h: 120, bg: "#14110f",
      shapes: [
        { t: "rect", x: 10, y: 10, w: 240, h: 100, rx: 10, fill: "none", stroke: "#46403b", strokeWidth: 1.5 },
        { t: "circle", cx: 88, cy: 60, r: this.scR, fill: `hsl(${this.scHue} 90% 62%)`, opacity: 0.88 },
        { t: "rect", x: 150, y: 60 - this.scR * 0.55, w: this.scR * 1.4, h: this.scR * 1.1, rx: 8, fill: `hsl(${(this.scHue + 150) % 360} 75% 58%)`, opacity: 0.8 },
        { t: "text", x: 130, y: 104, size: 10, anchor: "middle", fill: "#efedeb", text: `r=${this.scR} · hue=${this.scHue}°` }
      ]
    };
    const sb = blobId(sceneVal);
    body.innerHTML = `<div class="cm-two">
      <div class="card">
        <h4>Can Bare Eidola Basic Build the Whole Core Space?</h4>
        <p class="note" style="margin:6px 0;color:var(--ink2)"><b>Already possible with the 24 primitives + containers + drafts:</b></p>
        <ul style="font:12px/1.55 var(--sans);color:var(--ink2);padding-left:18px;margin:4px 0 10px">
          <li>Arbitrary combinational circuits (<code>add/sub/mul/neg/gt/lt/eq/and/or/not/if</code>)</li>
          <li>Stateful feedback loops &amp; integrators (<code>delay</code>, <code>sum</code>, <code>hist</code>)</li>
          <li>Immutable hierarchical chips &amp; Merkle sharing (<code>container</code> + <code>draft</code>)</li>
          <li>Frame-coherent physics/unit networks (<code>temp/dist/mass/time</code>)</li>
        </ul>
        <p class="note" style="margin:6px 0;color:#fda4af"><b>The 3 genuine expressivity boundaries today:</b></p>
        <ol style="font:12px/1.55 var(--sans);color:var(--ink2);padding-left:18px;margin:4px 0">
          <li><b>Dynamic list iteration (<code>map / fold / filter</code>)</b>: there is no pure Core graph primitive that applies a container chip to each element of a list without dropping into host code.</li>
          <li><b>Meta-Core reflection</b>: graphs cannot yet manipulate graphs-as-values (no <code>eval-graph</code> or <code>compile-chip</code> atom inside the 24 prims).</li>
          <li><b>Non-gauge visual semantics</b>: pixels, vector scenes, and design tokens need a content-addressed value shape (like <code>scene/1</code> below) rather than hiding inside DOM CSS.</li>
        </ol>
      </div>
      <div class="card">
        <h4>Live Non-Gauge Visual Demo (<code>scene/1</code>)</h4>
        ${renderSceneSvg(sceneVal)}
        <div class="row" style="margin-top:8px"><span class="dim" style="font:11px var(--mono);width:48px">radius</span><input id="cm-sr" type="range" min="12" max="46" value="${this.scR}" style="flex:1;accent-color:var(--amber)"/></div>
        <div class="row" style="margin-top:4px"><span class="dim" style="font:11px var(--mono);width:48px">hue °</span><input id="cm-sh" type="range" min="0" max="360" step="5" value="${this.scHue}" style="flex:1;accent-color:var(--amber)"/></div>
        <div class="note" style="margin-top:6px">Content hash (<code>sigma</code> blob): <code style="color:var(--amber)">${esc4(sb.slice(0, 26))}…</code><br/>Every visual tweak yields a distinct Merkle hash — replayable, diffable &amp; shareable!</div>
        <div class="row" style="margin-top:10px"><button class="pri" id="cm-spawn">+ Spawn scene/1 demo on Field</button></div>
      </div>
    </div>
    <div class="card" style="margin-top:12px">
      <h4>Gauge vs. Non-Gauge Visuals Matrix</h4>
      <table class="cm-mat">
        <tr><th>Visual Aspect</th><th>Layer</th><th>Moves Hash?</th><th>Why</th></tr>
        <tr><td>Pane <code>x/y/w/h</code>, fold, lens choice, dock auto-fold, welcome card, theme</td><td><b>Gauge</b> (<code>present</code> / <code>ui</code>)</td><td style="color:#86efac">NO (Law 8)</td><td>Personal way of looking; rearranging never invalidates computation or sharing.</td></tr>
        <tr><td><code>scene/1</code> vector graphics, charts as data, canvas art</td><td><b>Content</b> (<code>sigma</code>)</td><td style="color:var(--amber)">YES</td><td>A visual output is a value — memoizable, testable, and identical across heads.</td></tr>
        <tr><td>Design-system tokens (spacing, colors, radii, typography)</td><td><b>Content</b> (<code>const</code> / chip)</td><td style="color:var(--amber)">YES</td><td>Changing a token intentionally creates a new versioned chip &amp; cascades downstream.</td></tr>
        <tr><td>Declarative UI trees (buttons, forms, dashboards generated by chips)</td><td><b>Content</b> (future <code>ui/1</code>)</td><td style="color:var(--amber)">YES</td><td>Lets bare Eidola chips describe interactive apps across web/mobile/desktop heads.</td></tr>
      </table>
    </div>`;
    this.$("#cm-sr").oninput = (e) => { this.scR = Number(e.target.value); this.update(); };
    this.$("#cm-sh").oninput = (e) => { this.scHue = Number(e.target.value); this.update(); };
    this.$("#cm-spawn").onclick = () => window.eidola?.spawnSceneDemo();
  }
};
export const coreMapSuite = {
  id: "coremap",
  name: "Core & Harness",
  tab: "coremap",
  glyph: "◈",
  blurb: "Interactive visual guide to Eidola's Core kernel, Harness isolation, live 5-stage tick pipeline, CVE-1/FrameRegistry probes, all 24 raw Core primitives, and non-gauge scene/1 visuals.",
  installed: () => true,
  chipPath: () => null,
  install: () => [],
  attach: (host) => new CoreMapSurface(host)
};

