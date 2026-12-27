// The Feed tab: a surface over the omnifeed chip. It is a VIEW — every control writes an ordinary
// edit to the chip's interior (a config, a body, a wire), so nothing the tab does is private to the tab.
// The ranking "algorithm" you see here is the body of the `feed rank` unit, shown as text and editable.
import { Graph, Store, Value, graph, pane, wire } from "../../core/src/index.js";
import { STARTER, putLib } from "./library.js";
import { Suite, SuiteHost } from "./suite.js";
import { Surface, cfgOf, editChip, esc, findChip, ago, host_of, withBody, withConfig } from "./kit-lib.js";
import { Doors, viaProxy, netPrefs, setNetPrefs } from "./doors.js";

export const FEED_SHAPE = {
  outs: ["items", "hidden"],
  inner: { f: { ins: ["xs", "now"], outs: ["out", "hidden"] }, r: { ins: ["xs", "now"], outs: ["out"] }, t: { ins: ["xs"], outs: ["out"] } },
};
export const locateFeed = (store: Store, g: Graph): string | null => findChip(store, g, FEED_SHAPE.outs, FEED_SHAPE.inner);
export const READING_SHAPE = { outs: ["items"], inner: { s: { ins: [], outs: ["out"] }, w: { ins: ["row", "key"], outs: [] }, t: { ins: [], outs: ["out"] } } };
export const locateReading = (store: Store, g: Graph): string | null => findChip(store, g, READING_SHAPE.outs, READING_SHAPE.inner);

interface Item { id: string; title: string; link: string; summary?: string; time?: number | null; source?: string; score?: number; why?: string }
interface Src { get: string; parse: string; name: string; url: string; every: number }

/** the sources of a feed chip, read off its interior by shape: a get-shaped pane whose out feeds a feed-parse-shaped pane */
export function sourcesOf(store: Store, gi: Graph): Src[] {
  const out: Src[] = [];
  for (const w of gi.wires) {
    const g = gi.panes[w.from[0]], p = gi.panes[w.to[0]];
    if (!g || !p || w.from[1] !== "out" || w.to[1] !== "s") continue;
    const gu = store.unit(g.unit), pu = store.unit(p.unit);
    if (!(gu.powers.includes("emit:get") && pu.ports.some((x) => x.name === "err" && x.dir === "out"))) continue;
    const gc = cfgOf(gi, w.from[0]), pc = cfgOf(gi, w.to[0]);
    out.push({ get: w.from[0], parse: w.to[0], name: String(pc.source ?? host_of(String(gc.url ?? "")) ?? w.to[0]), url: String(gc.url ?? ""), every: Number(gc.every ?? 0) });
  }
  return out;
}
const nextName = (gi: Graph, pre: string): string => { let n = 1; while (gi.panes[pre + n]) n++; return pre + n; };

const split = (s: string): string[] => s.split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
const parseKV = (s: string): Record<string, number> => {
  const o: Record<string, number> = {};
  for (const part of split(s)) { const m = part.match(/^(.*?)[:=]\s*([+-]?\d+(?:\.\d+)?)$/); if (m) o[m[1].trim()] = Number(m[2]); }
  return o;
};
const showKV = (o: unknown): string => o && typeof o === "object" ? Object.entries(o as Record<string, number>).map(([k, v]) => `${k}: ${v}`).join(", ") : "";

const FEED_CSS = `
.side{width:320px}
.reader iframe{min-height:200px}
.sel{display:flex;gap:6px}
`;

class FeedSurface extends Surface {
  readonly suiteId = "feed";
  protected css = FEED_CSS;
  private occ: string | null = null;
  private formFor = "";
  private sel: Item | null = null;
  private showSaved = false;
  private frame = false;
  private note = "";
  private readerSeq = 0;
  private saved = new Set<string>();
  constructor(host: SuiteHost, occ: string | null) { super(host); this.occ = occ; }
  status() { const o = locateFeed(this.store, this.host.root()); return o ? { ok: true, why: "" } : { ok: false, why: "the omnifeed chip changed shape (its filter, ranker or take pane is gone)" }; }

  protected build(root: HTMLElement): void {
    root.innerHTML = `
    <div class="top"><h2>Omnifeed</h2><span class="stat" id="stat"></span><span class="sp"></span>
      <button id="b-refresh" title="fetch every source again now">↻ refresh</button>
      <button id="b-net" title="a proxy template for sources that block browsers (CORS)">network…</button>
      <button id="b-chip" title="open the chip on the field: every stage is a unit">open chip</button></div>
    <div class="main">
      <div class="side">
        <section><h4>Sources <small>get url → feed items</small></h4><div id="sources"></div>
          <label>add a source (rss, atom, json feed, json api)</label>
          <input id="a-url" placeholder="https://…" spellcheck="false"/>
          <div class="row" style="margin-top:4px"><input id="a-name" placeholder="name"/><input id="a-every" style="width:70px" placeholder="min" title="refresh every N minutes (0 = once)"/><button id="a-add" class="pri">add</button></div>
          <div class="note" id="a-note"></div></section>
        <section><h4>Filters <small>feed filter</small></h4>
          <label>only items mentioning any of (comma separated)</label><input id="f-inc"/>
          <label>never items mentioning</label><input id="f-exc"/>
          <label>hide sources</label><input id="f-hide"/>
          <label>older than (hours; 0 = no limit)</label><input id="f-age"/>
          <div class="row" style="margin-top:6px"><button id="f-apply" class="pri">apply</button><span class="note" id="f-note" style="margin:0"></span></div></section>
        <section><h4>Your algorithm <small>feed rank</small></h4>
          <label>recency weight</label><input id="r-rec"/>
          <label>recency halves every (hours)</label><input id="r-half"/>
          <label>boost words (word: +3, other: -2)</label><input id="r-boost"/>
          <label>source weights (HN: 1, Mastodon #opensource: -1)</label><input id="r-src"/>
          <div class="row" style="margin-top:6px"><button id="r-apply" class="pri">apply</button><span class="note" id="r-note" style="margin:0"></span></div>
          <details><summary>the ranking body itself — rewrite it</summary><textarea id="r-body" rows="12" spellcheck="false"></textarea>
            <div class="row" style="margin-top:4px"><button id="r-code">replace the unit</button><span class="note" id="c-note" style="margin:0"></span></div></details></section>
      </div>
      <div class="col"><div class="tabs2"><button id="t-feed" class="on">feed</button><button id="t-saved">saved</button></div><div id="items"></div></div>
      <div class="reader" id="reader" hidden></div>
    </div>`;
    const $ = <T extends HTMLElement>(s: string) => this.$<T>(s);
    $("#b-refresh").onclick = () => { this.host.doors.refreshNow(); this.host.say("fetching every source again", "wait"); };
    $("#b-chip").onclick = () => this.occ && this.host.nav.workshop(this.occ);
    $("#b-net").onclick = () => {
      const cur = netPrefs().proxy;
      const v = window.prompt("Proxy template for cross-origin reads. `{url}` is replaced by the encoded address.\nLeave empty for none. Example: https://corsproxy.example/?u={url}\n(kept in this browser only; never part of a hash or a dump)", cur);
      if (v === null) return;
      setNetPrefs({ proxy: v.trim() }); this.host.doors.refreshNow(); this.update();
    };
    $("#a-add").onclick = () => this.addSource();
    $("#a-url").addEventListener("keydown", (e) => { if ((e as KeyboardEvent).key === "Enter") this.addSource(); });
    $("#f-apply").onclick = () => this.applyFilter();
    $("#r-apply").onclick = () => this.applyRank();
    $("#r-code").onclick = () => this.applyCode();
    $("#t-feed").onclick = () => { this.showSaved = false; this.update(); };
    $("#t-saved").onclick = () => { this.showSaved = true; this.update(); };
    $("#sources").onclick = (e) => {
      const t = (e.target as HTMLElement).closest("[data-act]") as HTMLElement | null; if (!t) return;
      const g = t.dataset.g!;
      if (t.dataset.act === "rm") this.removeSource(g);
      if (t.dataset.act === "re") this.host.doors.refreshNow(`${this.host.pathOf(this.occ!)}/${g}`);
    };
    $("#items").onclick = (e) => {
      const t = (e.target as HTMLElement).closest("[data-act]") as HTMLElement | null; if (!t) return;
      const it = this.items()[Number(t.dataset.i)]; if (!it) return;
      const a = t.dataset.act;
      if (a === "open") this.openReader(it);
      if (a === "save") this.save(it);
      if (a === "hide" && it.source) this.hideSource(it.source);
      if (a === "pin") this.host.openPage(it.link);
    };
    $("#reader").onclick = (e) => {
      const t = (e.target as HTMLElement).closest("[data-act]") as HTMLElement | null; if (!t || !this.sel) return;
      const a = t.dataset.act;
      const s = this.sel;
      if (a === "close") { this.sel = null; this.update(); }
      if (a === "frame") { this.frame = !this.frame; this.update(); }
      if (a === "pin") this.host.openPage(s.link);
      if (a === "save") this.save(s);
    };
  }

  private chip(): { occ: string; gi: Graph } | null {
    const root = this.host.root();
    const occ = this.occ && root.panes[this.occ] ? this.occ : locateFeed(this.store, root);
    if (!occ) return null; this.occ = occ;
    const gi = this.store.unit(root.panes[occ].unit).graph; return gi ? { occ, gi } : null;
  }
  private items(): Item[] {
    if (this.showSaved) {
      const rl = locateReading(this.store, this.host.root());
      const rows = rl ? this.host.outValue(rl, "items") : undefined;
      return Array.isArray(rows) ? (rows as Array<{ value?: Item }>).map((r) => r.value).filter((x): x is Item => !!x && typeof x === "object") : [];
    }
    const v = this.occ ? this.host.outValue(this.occ, "items") : undefined;
    return Array.isArray(v) ? (v as unknown as Item[]) : [];
  }
  private edit(fn: (gi: Graph) => Graph, what: string): boolean {
    const c = this.chip(); if (!c) return false;
    return this.host.edit((g) => editChip(this.store, g, c.occ, (gi) => fn(gi)), what);
  }

  // --- edits: each is an ordinary change to the chip
  private addSource(): void {
    const url = this.$<HTMLInputElement>("#a-url").value.trim(); if (!url) return;
    if (!/^https?:\/\//i.test(url)) { this.$("#a-note").textContent = "needs an http(s) address"; return; }
    const name = this.$<HTMLInputElement>("#a-name").value.trim() || host_of(url);
    const every = Math.max(0, Number(this.$<HTMLInputElement>("#a-every").value) || 10) * 60;
    const store = this.store;
    const ok = this.edit((gi) => {
      const lib = (id: string) => putLib(store, STARTER.find((a) => a.id === id)!);
      const gn = nextName(gi, "g"), pn = nextName(gi, "p");
      const panes = { ...gi.panes, [gn]: pane(lib("get"), { config: { url, every } as Value }), [pn]: pane(lib("feedparse"), { config: { source: name } as Value }) };
      let wires = [...gi.wires, wire([gn, "out"], [pn, "s"])];
      // join it into the list: a free slot on a join-lists pane that feeds the filter, else a new join in front of the filter
      const into = wires.find((w) => w.to[0] === "f" && w.to[1] === "xs");
      const tail = into ? into.from[0] : null;
      const slot = (cn: string) => ["a", "b", "c", "d"].find((p) => !wires.some((w) => w.to[0] === cn && w.to[1] === p));
      const free = tail && gi.panes[tail] && store.unit(gi.panes[tail].unit).ports.some((x) => x.name === "d") ? slot(tail) : undefined;
      if (tail && free) wires.push(wire([pn, "out"], [tail, free]));
      else {
        const cn = nextName(gi, "c"); panes[cn] = pane(lib("concatl"), { config: "link" });
        wires = wires.filter((w) => w !== into);
        if (tail) wires.push(wire([tail, "out"], [cn, "a"]));
        wires.push(wire([pn, "out"], [cn, "b"]), wire([cn, "out"], ["f", "xs"]));
      }
      return graph(panes, wires);
    }, `feed source: ${name}`);
    if (ok) { for (const id of ["#a-url", "#a-name", "#a-every"]) this.$<HTMLInputElement>(id).value = ""; this.$("#a-note").textContent = ""; this.host.doors.refreshNow(); }
  }
  private removeSource(g: string): void {
    const c = this.chip(); if (!c) return;
    const s = sourcesOf(this.store, c.gi).find((x) => x.get === g); if (!s) return;
    this.edit((gi) => {
      const panes = { ...gi.panes }; delete panes[s.get]; delete panes[s.parse];
      return graph(panes, gi.wires.filter((w) => ![s.get, s.parse].includes(w.from[0]) && ![s.get, s.parse].includes(w.to[0])));
    }, `feed source removed: ${s.name}`);
  }
  private hideSource(name: string): void {
    this.edit((gi) => {
      const c = cfgOf(gi, "f"); const hs = Array.isArray(c.hideSources) ? (c.hideSources as string[]) : [];
      if (hs.map((x) => x.toLowerCase()).includes(name.toLowerCase())) return gi;
      return withConfig(gi, "f", { ...c, hideSources: [...hs, name] } as Value);
    }, `hide source ${name}`);
  }
  private applyFilter(): void {
    const v = (id: string) => this.$<HTMLInputElement>(id).value;
    const age = Number(v("#f-age") || 0);
    if (!Number.isFinite(age) || age < 0) { this.$("#f-note").textContent = "age is a number of hours"; return; }
    this.edit((gi) => withConfig(gi, "f", { include: split(v("#f-inc")), exclude: split(v("#f-exc")), hideSources: split(v("#f-hide")), maxAgeHours: age } as Value), "feed filters");
    this.formFor = ""; this.$("#f-note").textContent = "";
  }
  private applyRank(): void {
    const v = (id: string) => this.$<HTMLInputElement>(id).value;
    const rec = Number(v("#r-rec")), half = Number(v("#r-half"));
    if (!Number.isFinite(rec) || !(half > 0)) { this.$("#r-note").textContent = "recency weight and half-life are numbers"; return; }
    this.edit((gi) => withConfig(gi, "r", { halfLifeHours: half, recency: rec, boost: parseKV(v("#r-boost")), sources: parseKV(v("#r-src")) } as Value), "feed algorithm");
    this.formFor = ""; this.$("#r-note").textContent = "";
  }
  private applyCode(): void {
    const src = this.$<HTMLTextAreaElement>("#r-body").value, note = this.$("#c-note");
    try {
      const f = new Function("ctx", src)(); if (typeof f !== "function") throw new Error("the body must `return (i, ctx) => ({ out: [...] })`");
      const r = f({ xs: [{ id: "a", title: "x", time: 1 }], now: 2 }, { config: { halfLifeHours: 1 } });
      if (!r || !Array.isArray(r.out)) throw new Error("it must return { out: [items…] }");
    } catch (e) { note.textContent = String((e as Error).message ?? e); return; }
    note.textContent = "";
    const store = this.store;
    this.edit((gi) => withBody(store, gi, "r", src), "feed algorithm rewritten");
    this.formFor = "";
  }
  private save(it: Item): void {
    let rl = locateReading(this.store, this.host.root());
    if (!rl) {
      const a = STARTER.find((x) => x.id === "readinglist")!;
      const o = this.host.install({ panes: { r: { pane: pane(putLib(this.store, a)), kind: "chip", label: "reading list", w: 220, h: 150 } }, wires: [] }, "reading list added");
      rl = o ? o.r : null;
    }
    if (!rl) return;
    this.host.fire(`${this.host.pathOf(rl)}/s`, { id: it.id, title: it.title, link: it.link, source: it.source ?? "", time: it.time ?? null, summary: it.summary ?? "", saved: Date.now() } as unknown as Value);
    this.saved.add(it.link); this.host.say("saved to the reading list (in this browser's database)", "ok");
    this.update();
  }
  private async openReader(it: Item): Promise<void> {
    this.sel = it; this.note = ""; const seq = ++this.readerSeq; this.update();
    if (this.frame) return;
    try {
      const r = await fetch(viaProxy(it.link, netPrefs().proxy), { cache: "no-store" });
      const html = await r.text();
      if (seq !== this.readerSeq) return;
      const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const body = html.replace(/<(script|style|noscript|svg|head)[\s\S]*?<\/\1>/gi, " ").replace(/<\/(p|div|h\d|li|br|tr)>/gi, "\n").replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
        .replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n\n").trim();
      this.note = (m ? m[1].trim() + "\n\n" : "") + body.slice(0, 6000);
    } catch (e) {
      this.note = `could not read the page from the browser: ${(e as Error).message ?? e}\n\nMost sites do not allow cross-origin reads. Try the framed view, “pin to field”, or set a proxy (network…).`;
    }
    if (seq === this.readerSeq) this.update();
  }

  protected update(): void {
    const c = this.chip();
    const stat = this.$("#stat");
    if (!c) { this.$("#items").innerHTML = `<div class="empty">The omnifeed chip is not in the room.<br/>It was removed or reshaped.</div>`; stat.textContent = ""; return; }
    const srcs = sourcesOf(this.store, c.gi);
    const base = this.host.pathOf(c.occ);
    // status line
    const items = this.items();
    const hidden = this.host.outValue(c.occ, "hidden");
    const sts = srcs.map((s) => this.host.doors.status(`${base}/${s.get}`));
    stat.textContent = this.showSaved ? `${items.length} saved` : `${items.length} shown${typeof hidden === "number" && hidden ? ` · ${hidden} filtered out` : ""} · ${sts.filter((x) => x === "ok").length}/${srcs.length} sources answered${sts.includes("wait") ? " · fetching…" : ""}`;
    // sources
    this.$("#sources").innerHTML = srcs.map((s) => {
      const st = this.host.doors.status(`${base}/${s.get}`);
      const err = this.host.valueAt(`${base}/${s.get}#err`);
      const perr = this.host.valueAt(`${base}/${s.parse}#err`);
      const e = typeof err === "string" && err ? err : typeof perr === "string" && perr ? perr : "";
      return `<div class="src"><div class="row"><b>${esc(s.name)}</b><span class="sp"></span><span class="chip ${st ?? ""}">${st === "ok" && !e ? "ok" : st === "wait" ? "…" : e ? "error" : "idle"}</span>
        <button class="sm" data-act="re" data-g="${esc(s.get)}" title="fetch this one now">↻</button><button class="sm" data-act="rm" data-g="${esc(s.get)}" title="remove this source">×</button></div>
        <div class="dim" style="word-break:break-all">${esc(s.url)}${s.every ? ` · every ${Math.round(s.every / 60)} min` : " · once"}</div>${e ? `<div class="err">${esc(e)}</div>` : ""}</div>`;
    }).join("") || `<div class="note">No sources. Add one below, or paste a feed address on the field.</div>`;
    this.$("#a-note").innerHTML = netPrefs().proxy ? `proxy on: <span class="dim">${esc(netPrefs().proxy)}</span>` : `Browsers only read sites that allow it (CORS). Many feeds do not; if a source errors, set a proxy under “network…”.`;
    // forms: repopulate when the chip is a different unit (an edit made elsewhere), never while typing here
    const key = JSON.stringify([cfgOf(c.gi, "f"), cfgOf(c.gi, "r")]);
    const active = (this.sh as ShadowRoot).activeElement;
    if (key !== this.formFor && !(active && /^(f|r)-/.test((active as HTMLElement).id))) {
      this.formFor = key;
      const f = cfgOf(c.gi, "f"), r = cfgOf(c.gi, "r");
      const set = (id: string, v: string) => { this.$<HTMLInputElement>(id).value = v; };
      set("#f-inc", ((f.include as string[]) ?? []).join(", ")); set("#f-exc", ((f.exclude as string[]) ?? []).join(", "));
      set("#f-hide", ((f.hideSources as string[]) ?? []).join(", ")); set("#f-age", String(f.maxAgeHours ?? 0));
      set("#r-rec", String(r.recency ?? 10)); set("#r-half", String(r.halfLifeHours ?? 12)); set("#r-boost", showKV(r.boost)); set("#r-src", showKV(r.sources));
      const body = (this.store.unit(c.gi.panes.r.unit).body as { src?: string } | null)?.src ?? "";
      if (this.sh!.activeElement?.id !== "r-body") this.$<HTMLTextAreaElement>("#r-body").value = body;
    }
    this.$("#t-feed").classList.toggle("on", !this.showSaved); this.$("#t-saved").classList.toggle("on", this.showSaved);
    // items
    const now = Date.now();
    const list = this.$("#items");
    if (!items.length) {
      list.innerHTML = this.showSaved ? `<div class="empty">Nothing saved yet. “save” on an item keeps it in this browser's own database.</div>`
        : `<div class="empty">${sts.includes("wait") ? "Fetching your sources…" : sts.some((x) => x === "ok") ? "Everything was filtered out." : srcs.length ? "No source has answered yet.<br/>Sources that refuse cross-origin reads show an error on the left — a proxy fixes that." : "Add a source on the left."}</div>`;
    } else {
      list.innerHTML = items.slice(0, 60).map((it, i) => `<div class="card">
        <div class="t" data-act="open" data-i="${i}">${esc(it.title)}</div>
        <div class="meta"><span>${esc(it.source ?? "")}</span><span>${esc(ago(it.time, now))}</span>${typeof it.score === "number" ? `<span class="score" title="${esc(it.why ?? "")}">★ ${it.score}</span>` : ""}
          <span class="sp"></span><button class="sm" data-act="save" data-i="${i}">${this.saved.has(it.link) || this.showSaved ? "saved ✓" : "save"}</button><button class="sm" data-act="pin" data-i="${i}" title="open as a page chip on the field">pin</button>${it.source && !this.showSaved ? `<button class="sm" data-act="hide" data-i="${i}" title="hide this source (a filter edit)">hide source</button>` : ""}</div>
        ${it.summary ? `<div class="sum">${esc(it.summary)}</div>` : ""}${it.why ? `<div class="why">why here: ${esc(it.why)}</div>` : ""}</div>`).join("");
    }
    // reader
    const rd = this.$("#reader");
    if (!this.sel) { rd.hidden = true; rd.innerHTML = ""; return; }
    rd.hidden = false;
    const s = this.sel;
    rd.innerHTML = `<div class="rh"><div class="row"><b style="flex:1">${esc(s.title)}</b><button class="sm" data-act="close">×</button></div>
      <div class="meta"><a href="${esc(s.link)}" target="_blank" rel="noopener noreferrer" style="color:var(--amber)">${esc(host_of(s.link) || s.link)} ↗</a>
      <button class="sm" data-act="frame">${this.frame ? "reader" : "framed page"}</button><button class="sm" data-act="pin">pin to field</button><button class="sm" data-act="save">save</button></div></div>`
      + (this.frame ? `<iframe sandbox="allow-scripts allow-forms allow-popups" referrerpolicy="no-referrer" src="${esc(s.link)}"></iframe>` : `<div class="rb">${esc(this.note || s.summary || "reading…")}</div>`);
  }
}

export const feedSuite: Suite = {
  id: "feed", name: "Feed", tab: "feed", glyph: "☰",
  blurb: "An omnifeed: sources you choose (RSS, Atom, JSON feeds, public APIs) read through the fetch door, one list, your filters, your ranking. Every stage is a unit and the surface is only a view over them.",
  installed: (g, store) => !!locateFeed(store, g),
  chipPath: (g, store) => locateFeed(store, g),
  install(host) {
    if (locateFeed(host.store, host.root())) return [];
    const a = STARTER.find((x) => x.id === "omnifeed")!;
    const names = host.install({ panes: { feed: { pane: pane(putLib(host.store, a)), kind: "chip", label: "omnifeed", w: 230, h: 170 } }, wires: [] }, "omnifeed installed");
    return names ? Object.values(names) : [];
  },
  attach(host) { const o = locateFeed(host.store, host.root()); return o ? new FeedSurface(host, o) : null; },
};
export type { Doors };
