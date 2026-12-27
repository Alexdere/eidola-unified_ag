// @ts-nocheck
import { container, graph, pane, port, wire } from "../../core/src/index.js";
import { STARTER, putLib } from "./library.js";
import { Surface, esc as esc4 } from "./kit-lib.js";
import { BRIDGES, invokeBridge } from "./bridge-store.js";

export const BRIDGE_STARTER_CODE = `// eidola-bridge-server_ag.mjs — zero-dependency Node 22 starter serving:
//   1. Eidola Head on http://localhost:4100/ (zero-CORS same-origin dev!)
//   2. External Runtime API (/eidola/units, /eidola/eval)
//   3. MCP Streamable HTTP (/mcp — tools/list, tools/call, resources/list, resources/read)
// Run: node eidola-bridge-server_ag.mjs
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const PORT = Number(process.env.PORT || 4100);
const DIR = process.cwd();
const UNITS = {
echo:   { desc: "Echoes your input with a server timestamp", fn: (i) => ({ echo: i, at: new Date().toISOString() }) },
tokens: { desc: "Example design-system tokens served from your repo", fn: () => ({ brand: "#fbbf24", surface: "#24201e", radius: 12 }) },
};

const cors = (req) => ({
"access-control-allow-origin": req.headers.origin || "*",
"access-control-allow-headers": req.headers["access-control-request-headers"] || "content-type,authorization,accept",
"access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS",
"access-control-allow-private-network": "true",
});
const json = (req, res, code, body) => {
res.writeHead(code, { "content-type": "application/json", ...cors(req) });
res.end(JSON.stringify(body));
};
const readBody = (req) => new Promise((r) => { let d = ""; req.on("data", (c) => d += c); req.on("end", () => { try { r(JSON.parse(d || "{}")); } catch { r({}); } }); });

http.createServer(async (req, res) => {
if (req.method === "OPTIONS") { res.writeHead(204, cors(req)); return res.end(); }
if (req.url === "/eidola/units") return json(req, res, 200, { units: Object.entries(UNITS).map(([name, u]) => ({ name, description: u.desc })) });
if (req.url === "/eidola/eval" && req.method === "POST") {
  const { unit, inputs } = await readBody(req);
  const u = UNITS[unit];
  return u ? json(req, res, 200, await u.fn(inputs || {})) : json(req, res, 404, { error: "unknown unit: " + unit });
}
if (req.url === "/mcp" && req.method === "POST") {
  const { id, method, params } = await readBody(req);
  if (method === "tools/list") return json(req, res, 200, { jsonrpc: "2.0", id, result: { tools: Object.entries(UNITS).map(([name, u]) => ({ name, description: u.desc, inputSchema: { type: "object" } })) } });
  if (method === "tools/call") {
    const u = UNITS[params?.name];
    if (!u) return json(req, res, 200, { jsonrpc: "2.0", id, error: { code: -32601, message: "unknown tool" } });
    return json(req, res, 200, { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(await u.fn(params?.arguments || {})) }] } });
  }
  return json(req, res, 200, { jsonrpc: "2.0", id, result: {} });
}
if (req.method === "GET") {
  const rel = (req.url || "/").split("?")[0];
  const name = rel === "/" ? "eidola-home-v4_ag.html" : path.basename(rel);
  const fp = path.join(DIR, name);
  if (/\\.(html|md|json|mjs|js|css)$/.test(name) && fs.existsSync(fp) && fs.statSync(fp).isFile()) {
    const ct = name.endsWith(".html") ? "text/html; charset=utf-8" : name.endsWith(".json") ? "application/json" : "text/plain; charset=utf-8";
    res.writeHead(200, { "content-type": ct, ...cors(req) });
    return fs.createReadStream(fp).pipe(res);
  }
}
json(req, res, 404, { error: "not found" });
}).listen(PORT, () => console.log("Eidola head + bridge listening on http://localhost:" + PORT + " (and /mcp)"));`;

var BRIDGE_CSS = `
.main{flex-direction:row}
.left{width:370px;flex:0 0 auto;padding:14px 16px;border-right:1px solid var(--edge);background:var(--bg1);overflow:auto}
.mid{flex:1;min-width:0;padding:16px 20px;overflow:auto}
.conn{border:1px solid var(--edge);border-radius:10px;padding:10px 12px;margin-bottom:10px;background:rgba(30,27,24,.7)}
.conn.sel{border-color:var(--amber)}
.conn .ch{display:flex;align-items:center;gap:6px;margin-bottom:6px}
.conn .ch b{color:var(--ink);font-size:13px}
.badge{font:10px var(--mono);padding:1px 7px;border-radius:999px;border:1px solid var(--edge);color:var(--ink3)}
.badge.mcp{color:#93c5fd;border-color:rgba(147,197,253,.45)}.badge.runtime{color:#c4b5fd;border-color:rgba(196,181,253,.45)}.badge.rest{color:#86efac;border-color:rgba(134,239,172,.45)}
.tool{display:flex;gap:10px;align-items:center;border:1px solid var(--edge);border-radius:9px;padding:8px 10px;margin:6px 0;background:rgba(40,36,33,.6)}
.tool b{color:var(--amber);font:600 12.5px var(--mono)}.tool .td{font-size:12px;color:var(--ink3);flex:1}
pre.code{background:#181513;border:1px solid var(--edge);border-radius:8px;padding:10px 12px;font:11px/1.5 var(--mono);color:var(--ink2);overflow:auto;max-height:260px;white-space:pre}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
`;
var BridgeSurface = class extends Surface {
  suiteId = "bridge";
  css = BRIDGE_CSS;
  selId = null;
  probes = /* @__PURE__ */ new Map();
  msg = "";
  busy = false;
  status() {
    return { ok: true, why: "" };
  }
  build(root) {
    root.innerHTML = `<div class="top"><h2>⚡ Bridge · MCP · External Runtimes &amp; APIs</h2><span class="stat" id="stat"></span><span class="sp"></span>
      <button id="b-home">⌂ Home</button><button id="b-field">◇ Field</button></div>
    <div class="main">
      <div class="left">
        <h4>Connected Endpoints <small>browser-only · secrets stay out of hashes</small></h4>
        <div id="list"></div>
        <div class="row" style="margin-top:8px">
          <button class="sm" data-add="runtime">+ Local Runtime</button>
          <button class="sm" data-add="mcp">+ MCP Server</button>
          <button class="sm" data-add="rest">+ REST API</button>
        </div>
        <div class="note" style="margin-top:10px">Write code in your own IDE (TypeScript, Python, Rust, Design Systems) or run any MCP HTTP server. Mount tools or endpoints here as live <code>bridge</code> chips — their seam always states honestly that execution happens outside the core.</div>
        <h4 style="margin-top:16px">Head Automation API</h4>
        <div class="note">External extensions, wrappers, or scripts can inspect &amp; drive this head via <code>window.eidolaBridge</code> (<code>inventory()</code>, <code>run(line)</code>, <code>exportChip(occ)</code>, <code>importChip(pkg)</code>, <code>aiGuide()</code>).</div>
      </div>
      <div class="mid" id="mid"></div>
    </div>`;
    this.$("#b-home").onclick = () => this.host.home.openSuite("home");
    this.$("#b-field").onclick = () => this.host.nav.home();
    root.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.add) {
        const kind = b.dataset.add;
        const defaults = {
          runtime: { name: "Dev Runtime", kind: "runtime", url: "http://localhost:4100" },
          mcp: { name: "MCP Server", kind: "mcp", url: "http://localhost:4100/mcp" },
          rest: { name: "JSON API", kind: "rest", url: "https://api.github.com" }
        }[kind];
        this.selId = BRIDGES.add(defaults);
        this.msg = `added ${defaults.name}`;
        this.update();
        return;
      }
      if (b.dataset.sel) {
        this.selId = b.dataset.sel;
        this.msg = "";
        this.update();
        return;
      }
      if (b.dataset.act === "discover") void this.discover(b.dataset.id);
      if (b.dataset.act === "save") this.saveForm(b.dataset.id);
      if (b.dataset.act === "del") {
        BRIDGES.remove(b.dataset.id);
        if (this.selId === b.dataset.id) this.selId = BRIDGES.conns[0]?.id ?? null;
        this.msg = "removed connection";
        this.update();
      }
      if (b.dataset.act === "droptok") {
        BRIDGES.update(b.dataset.id, {}, "");
        this.msg = "token cleared";
        this.update();
      }
      if (b.dataset.act === "spawn") this.spawnChip(b.dataset.id, b.dataset.mode, b.dataset.target, b.dataset.label);
      if (b.dataset.act === "spawncustom") {
        const target = (this.$("#bc-target")?.value ?? "").trim();
        const every = Math.max(0, Number(this.$("#bc-every")?.value) || 0);
        let args = {};
        try {
          const raw = (this.$("#bc-args")?.value ?? "").trim();
          if (raw) args = JSON.parse(raw);
        } catch {
          this.msg = "args must be valid JSON";
          return this.update();
        }
        const c = BRIDGES.get(b.dataset.id);
        this.spawnChip(b.dataset.id, c?.kind || "rest", target, `${c?.name || "bridge"} · ${target || "data"}`, args, every);
      }
      if (b.dataset.act === "copystarter") {
        try {
          void navigator.clipboard.writeText(BRIDGE_STARTER_CODE);
          this.msg = "copied eidola-bridge-server.mjs — run `node eidola-bridge-server.mjs` in your project!";
        } catch {
          this.msg = "select and copy the starter script below";
        }
        this.update();
      }
    });
  }
  saveForm(id2) {
    const name = (this.$("#bf-name")?.value ?? "").trim();
    const kind = this.$("#bf-kind")?.value ?? "rest";
    const url = (this.$("#bf-url")?.value ?? "").trim();
    const headerName = (this.$("#bf-hdr")?.value ?? "Authorization").trim();
    const tok = this.$("#bf-tok")?.value ?? "";
    BRIDGES.update(id2, { name: name || id2, kind, url, headerName }, tok ? tok : void 0);
    if (this.$("#bf-tok")) this.$("#bf-tok").value = "";
    this.msg = "saved (token stays in this browser only)";
    this.host.doors.refreshNow();
    this.update();
  }
  async discover(id2) {
    const c = BRIDGES.get(id2);
    if (!c) return;
    this.busy = true;
    this.msg = `probing ${c.url}…`;
    this.update();
    const t0 = performance.now();
    let res;
    if (c.kind === "mcp") res = await invokeBridge(c.id, { mode: "mcp-list", target: "tools/list" });
    else if (c.kind === "runtime") res = await invokeBridge(c.id, { mode: "runtime-list" });
    else res = await invokeBridge(c.id, { mode: "rest", target: "" });
    const ms = Math.round(performance.now() - t0);
    this.probes.set(c.id, { ...res, ms, at: Date.now() });
    this.busy = false;
    this.msg = res.ok ? `connected to ${c.name} in ${ms} ms` : res.error;
    this.update();
  }
  spawnChip(connId, mode, target, label, args = {}, every = 0) {
    const a = STARTER.find((x) => x.id === "bridgecall");
    if (!a) return;
    const uid = putLib(this.store, a);
    const chip = container([port("out", "out", "any"), port("err", "out", "str"), port("status", "out", "num")], graph(
      { b: pane(uid, { config: { connection: connId, mode, target, args, every } }) },
      [wire(["b", "out"], ["@out", "out"]), wire(["b", "err"], ["@out", "err"]), wire(["b", "status"], ["@out", "status"])]
    ));
    const names = this.host.install({ panes: { bridge: { pane: pane(this.store.putUnit(chip)), kind: "chip", label: label || target || connId, w: 280, h: 170 } }, wires: [] }, `bridge chip: ${label || target || connId}`);
    if (names) {
      this.host.doors.refreshNow();
      this.msg = `added “${label || target || connId}” as a live chip — check Home or Field!`;
      this.host.say(`bridge chip “${label || target || connId}” added`, "ok");
    }
    this.update();
  }
  update() {
    const conns = BRIDGES.conns;
    if (!this.selId || !BRIDGES.get(this.selId)) this.selId = conns[0]?.id ?? null;
    this.$("#stat").textContent = `${conns.length} endpoint${conns.length === 1 ? "" : "s"}`;
    const listEl = this.$("#list");
    listEl.innerHTML = conns.map((c) => {
      const pr = this.probes.get(c.id);
      return `<div class="conn${this.selId === c.id ? " sel" : ""}">
        <div class="ch"><b>${esc4(c.name)}</b><span class="badge ${esc4(c.kind)}">${esc4(c.kind)}</span><span class="sp"></span>
          ${pr ? `<span class="dim" style="color:${pr.ok ? "var(--ok)" : "var(--no)"}">${pr.ok ? `✓ ${pr.ms}ms` : "✗"}</span>` : ""}
          <button class="sm" data-sel="${esc4(c.id)}">edit</button></div>
        <div class="dim" style="word-break:break-all">${esc4(c.url)}</div>
      </div>`;
    }).join("") || `<div class="dim">No external endpoints configured yet.</div>`;
    const mid = this.$("#mid");
    const active = this.sh.activeElement;
    if (active && mid.contains(active) && /^(INPUT|SELECT|TEXTAREA)$/.test(active.tagName)) return;
    const c = this.selId ? BRIDGES.get(this.selId) : null;
    if (!c) {
      mid.innerHTML = `<div class="empty">Add a Local Runtime, MCP Server, or REST API on the left.</div>`;
      return;
    }
    const pr = this.probes.get(c.id);
    let disc = "";
    if (pr?.ok) {
      const items = c.kind === "mcp" ? (pr.data?.tools ?? []) : c.kind === "runtime" ? (pr.data?.units ?? []) : [];
      if (items.length) {
        disc = `<h4>Discovered ${c.kind === "mcp" ? "MCP Tools" : "External Units"} (${items.length})</h4>` + items.map((it) => `<div class="tool"><div><b>${esc4(it.name)}</b><div class="td">${esc4(it.description ?? "")}</div></div><button class="pri sm" data-act="spawn" data-id="${esc4(c.id)}" data-mode="${esc4(c.kind)}" data-target="${esc4(it.name)}" data-label="${esc4(it.name)}">+ add as chip</button></div>`).join("");
      } else {
        disc = `<h4>Live Response (${pr.ms} ms)</h4><pre class="code">${esc4(typeof pr.data === "string" ? pr.data.slice(0, 1200) : JSON.stringify(pr.data, null, 2).slice(0, 1200))}</pre>`;
      }
    } else if (pr && !pr.ok) {
      disc = `<div class="card" style="border-color:rgba(251,113,133,.5)"><div style="color:var(--no)">${esc4(pr.error)}</div><div class="note">Start a local bridge server (starter script below) or ensure the target endpoint enables CORS.</div></div>`;
    }
    mid.innerHTML = `<div class="card">
      <h4>Connection · <span class="badge ${esc4(c.kind)}">${esc4(c.kind)}</span> <span class="dim">id: ${esc4(c.id)}</span></h4>
      <div class="grid2">
        <div><label>name</label><input id="bf-name" value="${esc4(c.name)}"/></div>
        <div><label>protocol</label><select id="bf-kind"><option value="runtime" ${c.kind === "runtime" ? "selected" : ""}>External Dev / Core Runtime (/eidola/*)</option><option value="mcp" ${c.kind === "mcp" ? "selected" : ""}>MCP Streamable HTTP (JSON-RPC 2.0)</option><option value="rest" ${c.kind === "rest" ? "selected" : ""}>Authenticated REST / JSON API</option></select></div>
      </div>
      <label>endpoint URL</label><input id="bf-url" value="${esc4(c.url)}" spellcheck="false"/>
      <div class="grid2">
        <div><label>auth header name</label><input id="bf-hdr" value="${esc4(c.headerName || "Authorization")}"/></div>
        <div><label>token / secret ${BRIDGES.hasToken(c.id) ? '<span style="color:var(--ok)">· stored locally</span>' : '<span class="dim">· optional</span>'}</label><input id="bf-tok" type="password" placeholder="${BRIDGES.hasToken(c.id) ? "•••••••• (leave blank to keep)" : "paste token (stays in browser)"}"/></div>
      </div>
      <div class="row" style="margin-top:10px">
        <button class="pri" data-act="save" data-id="${esc4(c.id)}">save</button>
        <button data-act="discover" data-id="${esc4(c.id)}" ${this.busy ? "disabled" : ""}>${this.busy ? "probing…" : "⚡ discover / test"}</button>
        ${BRIDGES.hasToken(c.id) ? `<button data-act="droptok" data-id="${esc4(c.id)}">forget token</button>` : ""}
        <span class="sp"></span>
        <button data-act="del" data-id="${esc4(c.id)}" style="color:var(--no)">remove</button>
      </div>
      ${this.msg ? `<div class="note" style="color:var(--amber);margin-top:8px">${esc4(this.msg)}</div>` : ""}
    </div>
    ${disc}
    <div class="card" style="margin-top:12px">
      <h4>Mount as a live Eidola chip</h4>
      <div class="grid2">
        <div><label>${c.kind === "mcp" ? "tool name" : c.kind === "runtime" ? "external unit name" : "relative path (optional)"}</label><input id="bc-target" placeholder="${c.kind === "mcp" ? "e.g. tokens" : c.kind === "runtime" ? "e.g. echo" : "e.g. repos/owner/repo"}" spellcheck="false"/></div>
        <div><label>poll every (seconds, 0 = once)</label><input id="bc-every" type="number" min="0" value="0"/></div>
      </div>
      <label>arguments / JSON payload (optional)</label><input id="bc-args" placeholder='{"key":"value"}' spellcheck="false"/>
      <div class="row" style="margin-top:8px"><button class="pri" data-act="spawncustom" data-id="${esc4(c.id)}">+ mount as chip</button></div>
    </div>
    <div class="card" style="margin-top:12px">
      <div class="row" style="margin-top:0"><h4 style="margin:0">Local Node / MCP / Dev-Runtime Starter</h4><span class="sp"></span><button class="sm" data-act="copystarter">copy starter (.mjs)</button></div>
      <div class="note">Drop this 35-line file into any repo (design system, Python/Node/Rust project) to expose functions and tokens directly into Eidola as live chips via both <code>/eidola/*</code> and <code>/mcp</code>:</div>
      <pre class="code">${esc4(BRIDGE_STARTER_CODE)}</pre>
    </div>`;
  }
};
export const bridgeSuite = {
  id: "bridge",
  name: "Bridge",
  tab: "bridge",
  glyph: "⚡",
  blurb: "Connect Eidola to external code in your own IDE, local core runtimes, MCP HTTP servers, and authenticated APIs — keeping secrets out of content and marking external seams honestly.",
  installed: () => true,
  chipPath: () => null,
  install: () => [],
  attach: (host) => new BridgeSurface(host)
};

