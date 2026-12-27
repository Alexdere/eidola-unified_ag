// @ts-nocheck
import { MAX_BODY } from "./doors.js";

export const BRIDGE_KEY = "eidola/bridges/1";
export const BRIDGE_SEC_KEY = "eidola/bridge-keys/1";
export class BridgeStore {
  conns = [];
  tokens = {};
  listeners = /* @__PURE__ */ new Set();
  constructor() {
    this.load();
  }
  load() {
    try {
      const raw = JSON.parse(localStorage.getItem(BRIDGE_KEY) ?? "null");
      if (Array.isArray(raw)) this.conns = raw;
    } catch {
    }
    try {
      const sec = JSON.parse(localStorage.getItem(BRIDGE_SEC_KEY) ?? "null");
      if (sec && typeof sec === "object") this.tokens = sec;
    } catch {
    }
    if (!this.conns.length) {
      this.conns = [
        { id: "local-dev", name: "Local Dev / Core Runtime", kind: "runtime", url: "http://localhost:4100", headerName: "Authorization" },
        { id: "local-mcp", name: "Local MCP Server (HTTP)", kind: "mcp", url: "http://localhost:4100/mcp", headerName: "Authorization" }
      ];
    }
  }
  save() {
    try {
      localStorage.setItem(BRIDGE_KEY, JSON.stringify(this.conns));
      if (Object.keys(this.tokens).length) localStorage.setItem(BRIDGE_SEC_KEY, JSON.stringify(this.tokens));
      else localStorage.removeItem(BRIDGE_SEC_KEY);
    } catch {
    }
    for (const f of this.listeners) f();
  }
  onChange(f) {
    this.listeners.add(f);
    return () => this.listeners.delete(f);
  }
  get(idOrName) {
    return this.conns.find((c) => c.id === idOrName || c.name.toLowerCase() === String(idOrName).toLowerCase()) ?? null;
  }
  tokenOf(id2) {
    return this.tokens[id2] ?? "";
  }
  hasToken(id2) {
    return !!this.tokens[id2];
  }
  add(c, token = "") {
    const id2 = (c.id || c.name || "bridge").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "") || "bridge";
    let uniq = id2, n = 2;
    while (this.conns.some((x) => x.id === uniq)) uniq = `${id2}-${n++}`;
    this.conns.push({ id: uniq, name: String(c.name || uniq).trim(), kind: ["mcp", "runtime", "rest"].includes(c.kind) ? c.kind : "rest", url: String(c.url || "").trim(), headerName: String(c.headerName || "Authorization").trim() });
    if (token.trim()) this.tokens[uniq] = token.trim();
    this.save();
    return uniq;
  }
  update(id2, patch, token) {
    const c = this.get(id2);
    if (!c) return;
    Object.assign(c, patch, { id: c.id });
    if (token !== void 0) {
      if (token.trim()) this.tokens[c.id] = token.trim();
      else delete this.tokens[c.id];
    }
    this.save();
  }
  remove(id2) {
    this.conns = this.conns.filter((c) => c.id !== id2);
    delete this.tokens[id2];
    this.save();
  }
  forgetTokens() {
    this.tokens = {};
    this.save();
  }
};
export const BRIDGES = new BridgeStore();
var _rpcId = 1;
export async function invokeBridge(connId, req = {}, fetchFn = (...a) => fetch(...a)) {
  const conn = BRIDGES.get(connId);
  if (!conn) return { ok: false, status: 0, error: `no bridge connection “${connId}” — open Bridge (⚡) to configure it` };
  if (!/^https?:\/\//i.test(conn.url)) return { ok: false, status: 0, error: `bridge “${conn.name}” has an invalid URL` };
  const baseHeaders = { accept: "application/json, text/event-stream" };
  const tok = BRIDGES.tokenOf(conn.id);
  if (tok) {
    const hn = conn.headerName || "Authorization";
    baseHeaders[hn] = hn.toLowerCase() === "authorization" && !/^(Bearer|Basic|Token)\s/i.test(tok) ? `Bearer ${tok}` : tok;
  }
  const postHeaders = { ...baseHeaders, "content-type": "application/json" };
  const mode = req.mode || conn.kind;
  const ac = typeof AbortController !== "undefined" ? new AbortController() : null;
  const to = ac ? setTimeout(() => ac.abort(), 15e3) : 0;
  try {
    let url = conn.url.replace(/\/+$/, "");
    let opts = { headers: baseHeaders, signal: ac?.signal };
    if (mode === "mcp" || mode === "mcp-list" || mode === "mcp-resource") {
      const method = mode === "mcp-list" ? (req.target || "tools/list") : mode === "mcp-resource" ? "resources/read" : "tools/call";
      const params = mode === "mcp-list" ? {} : mode === "mcp-resource" ? { uri: String(req.target || "") } : { name: String(req.target || ""), arguments: req.args ?? {} };
      opts = { method: "POST", headers: postHeaders, body: JSON.stringify({ jsonrpc: "2.0", id: _rpcId++, method, params }), signal: ac?.signal };
    } else if (mode === "runtime-list") {
      url = url + "/eidola/units";
      opts = { method: "GET", headers: baseHeaders, signal: ac?.signal };
    } else if (mode === "runtime") {
      url = url + "/eidola/eval";
      opts = { method: "POST", headers: postHeaders, body: JSON.stringify({ unit: String(req.target || ""), inputs: req.args ?? {} }), signal: ac?.signal };
    } else {
      const sub = String(req.target || "");
      if (sub) url = /^https?:\/\//i.test(sub) ? sub : `${url}/${sub.replace(/^\/+/, "")}`;
      const m = String(req.method || (req.args && Object.keys(req.args).length ? "POST" : "GET")).toUpperCase();
      opts = m === "GET" ? { method: "GET", headers: baseHeaders, signal: ac?.signal } : { method: m, headers: postHeaders, body: JSON.stringify(req.args ?? {}), signal: ac?.signal };
    }
    const r = await fetchFn(url, opts);
    const raw = (await r.text()).slice(0, MAX_BODY);
    let parsed = raw;
    try {
      parsed = JSON.parse(raw);
    } catch {
    }
    if (!r.ok) return { ok: false, status: r.status, error: `HTTP ${r.status}: ${typeof parsed === "string" ? parsed.slice(0, 140) : JSON.stringify(parsed).slice(0, 140)}` };
    if ((mode === "mcp" || mode === "mcp-list" || mode === "mcp-resource") && parsed && typeof parsed === "object") {
      if (parsed.error) return { ok: false, status: r.status, error: `MCP error ${parsed.error.code ?? ""}: ${parsed.error.message ?? JSON.stringify(parsed.error)}` };
      return { ok: true, status: r.status, data: parsed.result ?? parsed };
    }
    return { ok: true, status: r.status, data: parsed };
  } catch (e) {
    const msg = e?.name === "AbortError" ? "bridge timed out (15 s)" : `cannot reach ${conn.url} — ensure the server is running and allows CORS`;
    return { ok: false, status: 0, error: msg };
  } finally {
    if (to) clearTimeout(to);
  }
}

