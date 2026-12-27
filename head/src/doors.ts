// @ts-nocheck
import { put, del, list, clear } from "./db.js";
import { invokeBridge } from "./bridge-store.js";
import { BAG } from "./bag-store.js";

export const NET_KEY = "eidola/net/1";
export function netPrefs() {
  try {
    const o = JSON.parse(localStorage.getItem(NET_KEY) ?? "{}");
    return { proxy: typeof o.proxy === "string" ? o.proxy : "" };
  } catch {
    return { proxy: "" };
  }
}
export function setNetPrefs(p) {
  try {
    localStorage.setItem(NET_KEY, JSON.stringify({ ...netPrefs(), ...p }));
  } catch {
  }
}
export function getCfg(c) {
  if (typeof c === "string") return c ? { url: c, every: 0 } : null;
  if (c && typeof c === "object" && !Array.isArray(c) && typeof c.url === "string") {
    const o = c, e = Number(o.every);
    return { url: o.url, every: Number.isFinite(e) && e > 0 ? Math.max(15, e) : 0 };
  }
  return null;
}
export function viaProxy(url, proxy) {
  if (!proxy) return url;
  return proxy.includes("{url}") ? proxy.replace("{url}", encodeURIComponent(url)) : proxy + url;
}
export const MAX_BODY = 4e5;
export class Doors {
  constructor(h, fetchFn = (...a) => fetch(...a)) {
    this.h = h;
    this.fetchFn = fetchFn;
    BAG.onChange(() => {
      this.bagDirty = true;
      void this.poll();
    });
  }
  net = /* @__PURE__ */ new Map();
  dbSeen = /* @__PURE__ */ new Map();
  dbDirty = /* @__PURE__ */ new Set();
  bagSeen = /* @__PURE__ */ new Map();
  bagOverrides = /* @__PURE__ */ new Map();
  bagDirty = false;
  timer = 0;
  inflight = 0;
  start(ms = 1e3) {
    clearInterval(this.timer);
    this.timer = window.setInterval(() => void this.poll(), ms);
  }
  stop() {
    clearInterval(this.timer);
  }
  /** forget what was fetched (a new room) */
  reset() {
    this.net.clear();
    this.dbSeen.clear();
    this.dbDirty.clear();
    this.bagSeen.clear();
    this.bagOverrides.clear();
    this.bagDirty = false;
  }
  async poll() {
    const now = Date.now();
    let changed = false;
    const snapBagDirty = this.bagDirty;
    this.bagDirty = false;
    for (const s of this.h.sources()) {
      if (s.door !== "get" && s.door !== "now" && s.door !== "db" && s.door !== "bridge" && s.door !== "bag") continue;
      if (!this.h.observed(s.path)) continue;
      if (s.door === "now") {
        const m = Math.floor(now / 6e4) * 6e4;
        if (this.h.sv()[s.path] !== m) {
          this.h.sv()[s.path] = m;
          changed = true;
        }
      } else if (s.door === "get") {
        const cfg = getCfg(s.config);
        if (!cfg) continue;
        const st = this.net.get(s.path);
        const had = this.h.sv()[s.path] !== void 0;
        const due = !st ? !had || cfg.every > 0 : st.url !== cfg.url || st.force === true || cfg.every > 0 && now - st.at >= cfg.every * 1e3;
        if (due && !(st && st.busy) && this.inflight < 4) void this.fetchOne(s.path, cfg);
      } else if (s.door === "bridge") {
        const cfg = s.config && typeof s.config === "object" && !Array.isArray(s.config) ? s.config : null;
        if (!cfg || !cfg.connection) continue;
        const key = JSON.stringify([cfg.connection, cfg.mode, cfg.target, cfg.args ?? null]);
        const every = Number.isFinite(Number(cfg.every)) && Number(cfg.every) > 0 ? Math.max(5, Number(cfg.every)) : 0;
        const st = this.net.get(s.path);
        const had = this.h.sv()[s.path] !== void 0;
        const due = !st ? !had || every > 0 : st.url !== key || st.force === true || every > 0 && now - st.at >= every * 1e3;
        if (due && !(st && st.busy) && this.inflight < 4) void this.fetchBridge(s.path, cfg, key);
      } else if (s.door === "db") {
        const t = typeof s.config === "string" ? s.config : "";
        if (!t) continue;
        if (this.dbDirty.has(t) || !this.dbSeen.has(s.path)) {
          this.dbSeen.set(s.path, t);
          await this.readTable(s.path, t);
          changed = true;
        }
      } else if (s.door === "bag") {
        const overrideQ = this.bagOverrides.get(s.path);
        const key = JSON.stringify([s.libId ?? "", s.config ?? null, overrideQ ?? null]);
        if (snapBagDirty || this.bagSeen.get(s.path) !== key) {
          this.bagSeen.set(s.path, key);
          await this.readBag(s, overrideQ);
          changed = true;
        }
      }
    }
    this.dbDirty.clear();
    if (changed) this.h.arrived();
  }
  /** the host answers `db/put/1` (and a table may have changed under any source that listens) */
  async put(table, key, value) {
    const k = await put(table, key === null || key === void 0 ? null : String(key), value);
    this.dbDirty.add(table);
    void this.poll();
    return k;
  }
  async remove(table, key) {
    await del(table, key);
    this.dbDirty.add(table);
    void this.poll();
  }
  async readTable(path, table) {
    try {
      this.h.sv()[path] = { out: (await list(table)).map((r) => ({ key: r.key, value: r.value })) };
    } catch (e) {
      this.h.sv()[path] = { err: String(e.message ?? e) };
    }
  }
  async readBag(s, overrideQ) {
    try {
      const cfg = s.config;
      const isStatus = s.ports?.includes?.("towers") || (cfg && typeof cfg === "object" && cfg.mode === "status");
      if (isStatus) {
        const st = await BAG.status();
        const askQ = typeof cfg === "string" && cfg.trim() ? cfg.trim() : (cfg && typeof cfg === "object" && typeof cfg.ask === "string" ? cfg.ask : "");
        const ans = askQ ? await BAG.ask(askQ) : null;
        this.h.sv()[s.path] = {
          out: st,
          towers: st.towers ?? [],
          gaps: st.gaps ?? [],
          answer: ans ? ans.text : "",
          tier: st.tier ?? "browser-idb",
        };
        return;
      }
      const q = typeof overrideQ === "string" && overrideQ.trim()
        ? overrideQ.trim()
        : typeof cfg === "string"
          ? cfg.trim()
          : (cfg && typeof cfg === "object" && typeof cfg.query === "string" ? cfg.query.trim() : "");
      if (!q) {
        this.h.sv()[s.path] = { out: [], tier: BAG.remoteBase ? "hermione-disk" : "browser-idb" };
        return;
      }
      const limit = cfg && typeof cfg === "object" && Number(cfg.limit) > 0 ? Number(cfg.limit) : 10;
      const res = await BAG.find(q, limit, true);
      this.h.sv()[s.path] = {
        out: res.results ?? [],
        outcome: res.outcome ?? {},
        tier: res.tier ?? "browser-idb",
      };
    } catch (e) {
      this.h.sv()[s.path] = { err: String(e?.message ?? e) };
    }
  }
  async bagIngest(m) {
    const res = await BAG.ingest({
      data: m.data,
      text: typeof m.data === "string" ? m.data : void 0,
      name: String(m.name || "field-drop.txt"),
      vault_id: m.vault_id ? String(m.vault_id) : "",
    });
    this.bagDirty = true;
    void this.poll();
    return res;
  }
  async bagQuery(query, targetPath) {
    if (targetPath) {
      this.bagOverrides.set(targetPath, String(query || ""));
      this.bagSeen.delete(targetPath);
      void this.poll();
    }
  }
  /** fetch now, whatever the interval says (a "refresh" button) */
  async fetchOne(path, cfg) {
    const prev = this.h.sv()[path];
    const prevOut = prev && typeof prev === "object" && !Array.isArray(prev) ? prev.out : void 0;
    const st = { url: cfg.url, at: Date.now(), busy: true, force: false };
    this.net.set(path, st);
    this.h.fs()[path] = "wait";
    this.inflight++;
    let res;
    const ac = typeof AbortController !== "undefined" ? new AbortController() : null;
    const to = ac ? setTimeout(() => ac.abort(), 15e3) : 0;
    try {
      const r = await this.fetchFn(viaProxy(cfg.url, netPrefs().proxy), ac ? { signal: ac.signal } : void 0);
      const body = (await r.text()).slice(0, MAX_BODY);
      res = r.ok ? { out: body, status: r.status } : { ...prevOut !== void 0 ? { out: prevOut } : {}, err: `HTTP ${r.status}`, status: r.status };
    } catch (e) {
      const why = e?.name === "AbortError" ? "timed out after 15 s" : "not reached \u2014 offline, or the origin does not allow this page to read it (CORS); set a proxy in options to route it";
      res = { ...prevOut !== void 0 ? { out: prevOut } : {}, err: why, status: 0 };
    } finally {
      if (to) clearTimeout(to);
      this.inflight--;
    }
    st.busy = false;
    st.at = Date.now();
    this.h.sv()[path] = res;
    this.h.fs()[path] = res.err === void 0 ? "ok" : "no";
    this.h.arrived();
  }
  async fetchBridge(path, cfg, key) {
    const prev = this.h.sv()[path];
    const prevOut = prev && typeof prev === "object" && !Array.isArray(prev) ? prev.out : void 0;
    const st = { url: key, at: Date.now(), busy: true, force: false };
    this.net.set(path, st);
    this.h.fs()[path] = "wait";
    this.inflight++;
    let res;
    try {
      const r = await invokeBridge(cfg.connection, { mode: cfg.mode, target: cfg.target, args: cfg.args ?? {} }, this.fetchFn);
      res = r.ok ? { out: r.data, status: r.status ?? 200 } : { ...prevOut !== void 0 ? { out: prevOut } : {}, err: r.error, status: r.status ?? 0 };
    } catch (e) {
      res = { ...prevOut !== void 0 ? { out: prevOut } : {}, err: String(e?.message ?? e), status: 0 };
    } finally {
      this.inflight--;
    }
    st.busy = false;
    st.at = Date.now();
    this.h.sv()[path] = res;
    this.h.fs()[path] = res.err === void 0 ? "ok" : "no";
    this.h.arrived();
  }
  async callBridge(m) {
    const r = await invokeBridge(m.connection, { mode: m.mode, target: m.target, args: m.args ?? {} }, this.fetchFn);
    if (m.replyTo) {
      this.h.sv()[m.replyTo] = r.ok ? { out: r.data, status: r.status ?? 200 } : { err: r.error, status: r.status ?? 0 };
      this.h.arrived();
    }
    return r;
  }
  /** make the next poll fetch this source (or all) again */
  refreshNow(path) {
    for (const [p, n] of this.net) if (!path || p === path) n.force = true;
    this.bagDirty = true;
    void this.poll();
  }
};

