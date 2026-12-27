// The Board tab: widgets — the chips in your field, laid out as cards you can use, and open to change while they run.
// A widget is not a separate kind of thing. A card is a view of a chip: its controls are the chip's own source panes
// (press, send, toggle, slide, typed) driven through the same doors the field uses, its readouts are its output ports,
// and "dive" shows its interior, where a config or a body can be rewritten live. The edit is an ordinary content edit.
import { Graph, Store, Value, outPorts, unitId, pane } from "../../core/src/index.js";
import { STARTER, doorOf, putLib, unitOf } from "./library.js";
import { Suite, SuiteHost } from "./suite.js";
import { Surface, cfgOf, editChip, esc, withBody, withConfig } from "./kit-lib.js";
import { locateFeed } from "./kit-feed.js";
import { locateCouncil } from "./council-core.js";
import * as db from "./db.js";

const short = (v: unknown, n = 90): string => {
  if (v === undefined) return "—";
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
};
let libNames: Map<string, string> | null = null;
const libName = (id: string): string => {
  if (!libNames) libNames = new Map(STARTER.map((a) => [unitId(unitOf(a)), a.name]));
  return libNames.get(id) ?? "";
};

interface Ctl { inner: string; door: string; cfg: Value | null }

const BOARD_CSS = `
.col{padding:16px 20px}
.dive{grid-column:1/-1;border-color:rgba(125,211,192,.45)}
table{border-collapse:collapse;width:100%;font:11.5px var(--mono)}
td,th{padding:3px 6px;border-bottom:1px solid rgba(120,113,108,.14);text-align:left;vertical-align:top;color:var(--ink2)}
th{color:var(--ink3);font-weight:400}
td input{font-size:11px;padding:2px 5px}
td .live{color:var(--amber);word-break:break-word}
.tog{width:auto}
.drow{margin-top:8px}
.data{margin-top:22px;border-top:1px solid var(--edge);padding-top:14px}
.two{display:grid;gap:18px;grid-template-columns:1fr 1fr}
@media(max-width:900px){.two{grid-template-columns:1fr}}
`;

class BoardSurface extends Surface {
  readonly suiteId = "board";
  protected css = BOARD_CSS;
  private diving: string | null = null;
  private sig = "";
  private table = "saved";
  private rows: db.Row[] = [];
  private dbKind = "";
  private dbNote = "";
  private rowsAt = 0;
  status() { return { ok: true, why: "" }; }

  protected build(root: HTMLElement): void {
    root.innerHTML = `<div class="top"><h2>Board</h2><span class="stat" id="stat"></span><span class="sp"></span>
      <button id="b-field" title="back to the open field">field</button></div>
      <div class="main"><div class="col"><div class="grid" id="grid"></div>
      <div class="data" id="data"></div></div></div>`;
    this.$("#b-field").onclick = () => this.host.nav.home();
    const grid = this.$("#grid");
    grid.addEventListener("click", (e) => {
      const t = (e.target as HTMLElement).closest("[data-act]") as HTMLElement | null; if (!t) return;
      const occ = t.dataset.occ!, a = t.dataset.act;
      if (a === "press") { this.host.fire(`${this.host.pathOf(occ)}/${t.dataset.inner}`, 1); this.settle(); }
      if (a === "dive") { this.diving = this.diving === occ ? null : occ; this.sig = ""; this.update(); }
      if (a === "ws") this.host.nav.workshop(this.host.pathOf(occ));
      if (a === "send") { const i = t.parentElement!.querySelector("input") as HTMLInputElement; if (i.value) { this.host.fire(`${this.host.pathOf(occ)}/${t.dataset.inner}`, i.value); i.value = ""; this.settle(); } }
      if (a === "cfg") this.applyConfig(occ, t.dataset.pane!, (t.parentElement!.querySelector("input") as HTMLInputElement).value);
      if (a === "body") this.applyBody(occ, t.dataset.pane!, (t.closest("details")!.querySelector("textarea") as HTMLTextAreaElement).value, t.parentElement!.querySelector(".bn") as HTMLElement);
    });
    grid.addEventListener("keydown", (e) => {
      const k = e as KeyboardEvent, t = k.target as HTMLElement;
      if (k.key !== "Enter") return;
      if (t.dataset.act === "typein" || t.dataset.send) { (t.parentElement!.querySelector("[data-act=send]") as HTMLElement | null)?.click(); }
      if (t.dataset.cfgin) (t.parentElement!.querySelector("[data-act=cfg]") as HTMLElement).click();
      if (t.dataset.typed) this.host.setLevel(`${this.host.pathOf(t.dataset.occ!)}/${t.dataset.inner}`, (t as HTMLInputElement).type === "number" ? Number((t as HTMLInputElement).value) : (t as HTMLInputElement).value);
    });
    grid.addEventListener("input", (e) => {
      const t = e.target as HTMLInputElement;
      if (t.dataset.slide) { this.host.setLevel(`${this.host.pathOf(t.dataset.occ!)}/${t.dataset.inner}`, Number(t.value)); }
    });
    grid.addEventListener("change", (e) => {
      const t = e.target as HTMLInputElement;
      if (t.dataset.toggle) this.host.setLevel(`${this.host.pathOf(t.dataset.occ!)}/${t.dataset.inner}`, t.checked);
      if (t.dataset.typed) this.host.setLevel(`${this.host.pathOf(t.dataset.occ!)}/${t.dataset.inner}`, t.type === "number" ? Number(t.value) : t.value);
    });
    const data = this.$("#data");
    data.addEventListener("click", (e) => { const t = (e.target as HTMLElement).closest("[data-d]") as HTMLElement | null; if (t) void this.dataAct(t.dataset.d!); });
    data.addEventListener("change", (e) => { const t = e.target as HTMLElement; if (t.id === "d-table") { this.table = (t as HTMLSelectElement).value; void this.loadRows(); } });
  }

  /** the cards: every chip in the room but the feed and the council, and every bare hand-source */
  private cards(): Array<{ occ: string; g: Graph | null; ctl: Ctl[]; outs: string[] }> {
    const root = this.host.root(), res: Array<{ occ: string; g: Graph | null; ctl: Ctl[]; outs: string[] }> = [];
    const feed = locateFeed(this.store, root);
    const cl = locateCouncil(this.store, root);
    const skip = new Set<string>([feed ?? "", ...(cl.ok ? [cl.loc.councilPath, cl.loc.taskEp, cl.loc.verdictEp, cl.loc.toolEp].map((x) => x.split("#")[0]) : [])]);
    for (const occ of Object.keys(root.panes)) {
      if (skip.has(occ)) continue;
      const u = this.store.unit(root.panes[occ].unit);
      if (u.cls === "container" && u.graph) {
        const ctl: Ctl[] = [];
        for (const [k, p] of Object.entries(u.graph.panes)) {
          const iu = this.store.unit(p.unit);
          const d = iu.cls === "source" ? doorOf(iu.powers) : null;
          if (d && ["press", "send", "toggle", "slide", "typed"].includes(d)) ctl.push({ inner: k, door: d, cfg: p.config });
        }
        res.push({ occ, g: u.graph, ctl, outs: outPorts(u).map((p) => p.name) });
      } else if (u.cls === "source") {
        const d = doorOf(u.powers);
        if (d && ["press", "send", "toggle", "slide", "typed"].includes(d)) res.push({ occ, g: null, ctl: [{ inner: "", door: d, cfg: root.panes[occ].config }], outs: [] });
      }
    }
    return res;
  }

  /** a press is one event in one tick; a delay-backed readout (a total) shows it one tick later. Let the room take that tick, so a stopped room does not look off by one. */
  private settle(): void { setTimeout(() => { this.host.tick({}); this.host.refresh(); }, 120); }
  private applyConfig(occ: string, child: string, text: string): void {
    let v: Value | undefined;
    const t = text.trim();
    if (t === "") v = undefined; else { try { v = JSON.parse(t) as Value; } catch { v = t; } }
    this.host.edit((g) => editChip(this.store, g, occ, (gi) => withConfig(gi, child, v)), `live edit: ${child} config`);
    this.sig = "";
  }
  private applyBody(occ: string, child: string, src: string, note: HTMLElement): void {
    try { const f = new Function(src)(); if (typeof f !== "function") throw new Error("a body must `return (i, ctx) => …`"); }
    catch (e) { note.textContent = String((e as Error).message ?? e); return; }
    note.textContent = "";
    this.host.edit((g) => editChip(this.store, g, occ, (gi) => withBody(this.store, gi, child, src)), `live edit: ${child} body`);
    this.sig = "";
  }

  private ctlHtml(occ: string, c: Ctl): string {
    const path = c.inner ? `${this.host.pathOf(occ)}/${c.inner}` : this.host.pathOf(occ);
    const base = `data-occ="${esc(occ)}" data-inner="${esc(c.inner)}"`;
    const cfg = c.cfg && typeof c.cfg === "object" && !Array.isArray(c.cfg) ? (c.cfg as Record<string, number>) : {};
    const cur = this.host.srcValue(path);
    if (c.door === "press") return `<button class="pri" data-act="press" ${base}>press</button>`;
    if (c.door === "send") return `<div class="ctl"><input data-send="1" ${base} placeholder="type, Enter to send" spellcheck="false"/><button data-act="send" ${base}>send</button></div>`;
    if (c.door === "toggle") return `<label style="display:flex;gap:6px;align-items:center;margin:0;font:12px var(--mono);color:var(--ink2)"><input type="checkbox" class="tog" data-toggle="1" ${base} ${cur === true ? "checked" : ""}/> on</label>`;
    if (c.door === "slide") return `<div class="ctl"><input type="range" data-slide="1" ${base} min="${cfg.min ?? 0}" max="${cfg.max ?? 100}" step="${cfg.step ?? 1}" value="${typeof cur === "number" ? cur : cfg.min ?? 0}"/><span class="dim" data-sv="${esc(path)}">${esc(short(cur ?? cfg.min ?? 0))}</span></div>`;
    return `<input data-typed="1" ${base} type="${typeof cur === "number" ? "number" : "text"}" value="${esc(cur === undefined ? "" : String(cur))}" spellcheck="false"/>`;
  }

  protected update(): void {
    const cards = this.cards();
    const dv = this.diving ? cards.find((c) => c.occ === this.diving) : undefined;
    const struct = JSON.stringify(cards.map((c) => [c.occ, c.ctl.map((x) => x.inner + x.door), c.outs]));
    const inner = dv?.g ? JSON.stringify(Object.entries(dv.g.panes).map(([k, p]) => [k, p.unit, p.config])) : "";
    this.$("#stat").textContent = `${cards.length} widget${cards.length === 1 ? "" : "s"} · ${this.dbKind || "…"}`;
    const grid = this.$("#grid");
    const sig = struct + "|" + (this.diving ?? "") + "|" + inner;
    const ae = this.sh!.activeElement as HTMLElement | null;
    const typing = !!ae && grid.contains(ae) && /^(INPUT|TEXTAREA)$/.test(ae.tagName);
    // rebuild only when the room's shape changed; never under a hand that is typing into a card, unless the dive itself changed
    if (sig !== this.sig && !(typing && this.sig.startsWith(struct + "|" + (this.diving ?? "") + "|"))) {
      this.sig = sig;
      grid.innerHTML = cards.map((c) => this.cardHtml(c)).join("") || `<div class="empty" style="grid-column:1/-1">No widgets yet.<br/>A widget is a chip in your field. Add a <b>counter</b>, <b>todo</b> or <b>stopwatch</b> from the kit bar, or group some panes into a chip — it shows up here with its controls.</div>`;
    }
    // readouts update in place so typing and dragging are not interrupted
    for (const c of cards) {
      const el = grid.querySelector(`[data-outs="${CSS.escape(c.occ)}"]`) as HTMLElement | null;
      if (el) el.innerHTML = this.outsHtml(c.occ, c.outs);
      grid.querySelectorAll(`[data-live^="${CSS.escape(c.occ)}/"]`).forEach((n) => { (n as HTMLElement).textContent = short(this.host.valueAt((n as HTMLElement).dataset.live!), 60); });
    }
    grid.querySelectorAll("[data-sv]").forEach((n) => { const v = this.host.srcValue((n as HTMLElement).dataset.sv!); (n as HTMLElement).textContent = short(v); });
    void this.dataUpdate();
  }
  private outsHtml(occ: string, outs: string[]): string {
    return outs.map((o) => {
      const v = this.host.outValue(occ, o);
      if (typeof v === "number" && outs.length <= 2) return `<div><span class="big">${esc(String(Math.round(v * 1000) / 1000))}</span><span class="out"><span class="k"> ${esc(o)}</span></span></div>`;
      if (Array.isArray(v)) return `<div class="out"><span class="k">${esc(o)}</span>${v.length} item${v.length === 1 ? "" : "s"}</div><div class="list">${v.slice(-8).map((x) => `<div>${esc(short(x, 70))}</div>`).join("")}</div>`;
      return `<div class="out"><span class="k">${esc(o)}</span>${esc(short(v, 100))}</div>`;
    }).join("");
  }
  private cardHtml(c: { occ: string; g: Graph | null; ctl: Ctl[]; outs: string[] }): string {
    const diving = this.diving === c.occ && c.g;
    const card = `<div class="gc" data-card="${esc(c.occ)}"><h5><span>${esc(this.host.labelOf(c.occ))}</span><span class="sp"></span>
      ${c.g ? `<button class="sm" data-act="dive" data-occ="${esc(c.occ)}" title="show what it is made of, and change it while it runs">${diving ? "close" : "dive"}</button>` : ""}
      <button class="sm" data-act="ws" data-occ="${esc(c.occ)}" title="open the chip on the field">↗</button></h5>
      ${c.ctl.map((x) => this.ctlHtml(c.occ, x)).join("")}<div data-outs="${esc(c.occ)}"></div></div>`;
    if (!diving) return card;
    const g = c.g!;
    const rows = Object.entries(g.panes).map(([k, p]) => {
      const u = this.store.unit(p.unit);
      const outsP = outPorts(u);
      const body = u.cls !== "container" && u.body && (u.body as { "@"?: string })["@"] === "host/1" ? (u.body as { src?: string }).src ?? "" : null;
      return `<tr><td><b>${esc(k)}</b></td><td>${esc(libName(p.unit) || (u.cls === "container" ? "chip" : u.cls))}</td>
        <td><span class="live" data-live="${esc(c.occ)}/${esc(k)}#${esc(outsP[0]?.name ?? "")}">…</span></td>
        <td><div class="row"><input data-cfgin="1" value="${esc(p.config === null ? "" : JSON.stringify(p.config))}" placeholder="config" spellcheck="false"/><button class="sm" data-act="cfg" data-occ="${esc(c.occ)}" data-pane="${esc(k)}">set</button></div>
        ${body !== null ? `<details><summary>body</summary><textarea rows="${Math.min(14, body.split("\n").length + 1)}" spellcheck="false">${esc(body)}</textarea><div class="row" style="margin-top:3px"><button class="sm" data-act="body" data-occ="${esc(c.occ)}" data-pane="${esc(k)}">replace body</button><span class="bn" style="color:var(--no);font-size:11px"></span></div></details>` : ""}</td></tr>`;
    }).join("");
    return card + `<div class="gc dive"><h5>inside ${esc(this.host.labelOf(c.occ))} <span class="dim">— what it is made of; change a config or a body and the chip changes now</span></h5>
      <table><tr><th>pane</th><th>unit</th><th>live</th><th>config / body</th></tr>${rows}</table>
      <div class="out">${g.wires.map((w) => `${esc(w.from.join("."))} → ${esc(w.to.join("."))}`).join("<br/>")}</div></div>`;
  }

  // ---- data: the local database, and the honest stub for a remote one
  private tables(): string[] {
    const names = new Set<string>(["saved"]);
    const walk = (g: Graph, d: number) => {
      for (const p of Object.values(g.panes)) {
        const u = this.store.unit(p.unit);
        if ((u.powers.includes("emit:db") || u.powers.includes("world")) && typeof p.config === "string" && p.config) names.add(p.config);
        if (u.graph && d < 3) walk(u.graph, d + 1);
      }
    };
    walk(this.host.root(), 0);
    return [...names];
  }
  private async loadRows(): Promise<void> {
    this.rows = await db.list(this.table); this.rowsAt = Date.now(); this.dbKind = await db.available();
    this.renderData();
  }
  private async dataUpdate(): Promise<void> {
    if (!this.rowsAt || Date.now() - this.rowsAt > 1500) { this.rowsAt = Date.now(); await this.loadRows(); }
    else if (!this.$("#data").innerHTML) this.renderData();
  }
  private renderData(): void {
    const el = this.$("#data");
    const focus = this.sh!.activeElement as HTMLElement | null;
    if (focus && el.contains(focus) && /^(INPUT|TEXTAREA)$/.test(focus.tagName)) { const c = el.querySelector("#d-count"); if (c) c.textContent = `${this.rows.length} row${this.rows.length === 1 ? "" : "s"}`; return; }
    const names = this.tables();
    if (!names.includes(this.table)) names.push(this.table);
    el.innerHTML = `<div class="two"><div><h4>Data · local tables <small>${esc(this.dbKind || "…")} — rows stay in this browser</small></h4>
      <div class="row"><select id="d-table">${names.map((n) => `<option ${n === this.table ? "selected" : ""}>${esc(n)}</option>`).join("")}</select><span class="dim" id="d-count">${this.rows.length} row${this.rows.length === 1 ? "" : "s"}</span></div>
      <div class="list" style="margin-top:6px;max-height:120px">${this.rows.slice(-6).map((r) => `<div>${esc(r.key)} <span class="dim">${esc(short(r.value, 60))}</span></div>`).join("") || `<div class="dim">empty</div>`}</div>
      <div class="row" style="margin-top:6px"><input id="d-key" placeholder="key"/><input id="d-val" placeholder='value (JSON or text)'/><button data-d="put" class="sm">put</button></div>
      <div class="row" style="margin-top:6px"><button class="sm" data-d="view" title="adds a table (db) source to the field, reading this table">+ table view</button><button class="sm" data-d="save" title="adds a send → save-to-table chip to the field">+ writer</button><button class="sm" data-d="clear">clear table</button></div>
      <div class="note">${esc(this.dbNote)}</div></div>
      <div><h4>Data · a remote database <small>read-only, through the fetch door</small></h4>
      <input id="d-url" placeholder="https://…/rest/v1/table?select=*   (PostgREST / Supabase REST, or any JSON list)" spellcheck="false"/>
      <div class="row" style="margin-top:6px"><button data-d="remote" class="sm">+ add as a table chip</button></div>
      <div class="note">STUB: this is a <code>get url</code> into <code>parse json</code>, so it reads whatever the server answers to a plain GET from the browser. No credentials are stored or sent: a key in a url would enter the room's content and every dump of it. Writing to a remote database, and drivers (Postgres, SQLite), need a host-side adapter — see ADR-0011.</div></div></div>`;
  }
  private async dataAct(a: string): Promise<void> {
    const v = (id: string) => (this.$<HTMLInputElement>(id)?.value ?? "").trim();
    if (a === "put") {
      const key = v("#d-key"), raw = v("#d-val"); if (!raw) { this.dbNote = "a value is needed"; this.renderData(); return; }
      let val: Value = raw; try { val = JSON.parse(raw) as Value; } catch { /* plain text */ }
      await db.put(this.table, key || null, val); this.dbNote = `put into ${this.table}`; await this.loadRows(); this.host.doors.refreshNow();
    } else if (a === "clear") { await db.clear(this.table); this.dbNote = `${this.table} cleared`; await this.loadRows(); this.host.doors.refreshNow(); }
    else if (a === "view") {
      this.host.install({ panes: { t: { pane: pane(putLib(this.store, STARTER.find((x) => x.id === "dbtable")!), { config: this.table }), kind: "db", label: `table ${this.table}`, w: 190, h: 110 } }, wires: [] }, "table view added");
      this.dbNote = "a table view is in the field";
    } else if (a === "save") {
      const o = this.host.install({ panes: { w: { pane: pane(putLib(this.store, STARTER.find((x) => x.id === "readinglist")!)), kind: "chip", label: "reading list", w: 220, h: 150 } }, wires: [] }, "writer added");
      this.dbNote = o ? "a send → save → table chip is in the field (it writes to the table “saved”)" : "";
    } else if (a === "remote") {
      const url = v("#d-url");
      if (!/^https?:\/\//i.test(url)) { this.dbNote = "needs an http(s) address"; this.renderData(); return; }
      const g = putLib(this.store, STARTER.find((x) => x.id === "get")!), j = putLib(this.store, STARTER.find((x) => x.id === "jparse")!);
      const { container, graph, wire, port } = await import("../../core/src/index.js");
      const chip = container([port("rows", "out", "any"), port("err", "out", "str")], graph(
        { g: pane(g, { config: { url, every: 60 } as Value }), j: pane(j) },
        [wire(["g", "out"], ["j", "s"]), wire(["j", "out"], ["@out", "rows"]), wire(["g", "err"], ["@out", "err"])]));
      this.host.install({ panes: { r: { pane: pane(this.store.putUnit(chip)), kind: "chip", label: "remote table", w: 200, h: 120 } }, wires: [] }, "remote table added");
      this.dbNote = "a remote table chip is in the field and on the board";
    }
    this.renderData();
  }
}

export const boardSuite: Suite = {
  id: "board", name: "Board", tab: "board", glyph: "▦",
  blurb: "Your chips as widgets: use their controls, read their outputs, dive into what they are made of and change it while it runs. A card is a view of a chip, not a different thing.",
  installed: () => true,
  chipPath: () => null,
  install: () => [],
  attach: (host) => new BoardSurface(host),
};
export type { SuiteHost, Store };
