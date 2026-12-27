// The workbench (v0.5): the explicit view. It shows exactly what the engine sees and nothing it
// does not: every pane's unit id, class, ports and config, every wire (typed-port constants are
// shown as the const panes and wires they are), the doors and what is queued at them, the
// journal tape of recent ticks, and each chip's derived seam. It is chrome (Law 8): opening it,
// scrubbing the tape or diffing two ticks never edits content, so the graph hash cannot move.
//
// Groundwork for replay / step / analytics / debugging, kept small on purpose:
//  · a tape of the last ticks (observed set, journal, σ) — recorded by the head, never content
//  · a scrubber over it, and a σ diff between any two ticks
//  · replay of a segment (ticks with one graph hash) in a fresh engine copy, comparing σ hashes

import { Engine, Graph, Store, Value, MemoryPersistence, inPorts, outPorts } from "../../core/src/index.js";
import { derivedSeam } from "./seam.js";

export interface TapeEntry {
  tick: number; graphHash: string; sigmaHash: string;
  observed: string[]; journal: Record<string, Value>; sigma: Record<string, string>;
  ran: number; at: number;
  /** a copy of the engine just before this tick, kept only at a segment start while the bench is open */
  anchor?: Engine;
}

export interface BenchHost {
  graph: Graph; store: Store; levels: unknown[];
  srcValues: Record<string, Value>; pending: Record<string, Value[]>;
  present: { label: Record<string, string>; kind: Record<string, string> };
  tape: TapeEntry[];
  doorSources(): Array<{ path: string; door: string; config: Value }>;
  pathOf(occ: string): string;
  nameOf(occ: string): string;
  graphHashNow(): string;
  isDraftPane(occ: string): boolean;
  kindOf(occ: string): string;
  say(m: string, kind?: "ok" | "no" | "wait"): void;
  focusPane(occ: string): void;
}

export const TAPE_MAX = 240;

const esc = (s: unknown): string => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const short = (v: unknown, n = 80): string => {
  let t: string;
  try { t = typeof v === "string" ? JSON.stringify(v) : JSON.stringify(v); } catch { t = String(v); }
  if (t === undefined) t = "undefined";
  return t.length > n ? t.slice(0, n) + "…" : t;
};
const sid = (id: string, n = 14) => (id.startsWith("sha256:") ? id.slice(7, 7 + n) : id.slice(0, n + 6));

export type BenchTab = "panes" | "wires" | "doors" | "tape" | "seams";

/** σ diff: endpoints whose value id differs between two ticks (added/removed count as changed) */
export function sigmaDiff(a: Record<string, string>, b: Record<string, string>): Array<{ ep: string; from?: string; to?: string }> {
  const out: Array<{ ep: string; from?: string; to?: string }> = [];
  for (const ep of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort())
    if (a[ep] !== b[ep]) out.push({ ep, from: a[ep], to: b[ep] });
  return out;
}

/** replay the tape segment that ends at index i: from its anchor, in a fresh engine copy */
export function replaySegment(tape: TapeEntry[], i: number): { ok: boolean; ticks: number; mismatches: number[]; note: string } {
  let s = i;
  while (s > 0 && tape[s - 1].graphHash === tape[i].graphHash && !tape[s].anchor) s--;
  const start = tape[s];
  if (!start.anchor) return { ok: false, ticks: 0, mismatches: [], note: "no anchor for this segment — open the workbench before the ticks you want to replay" };
  let e: Engine;
  try { e = start.anchor.migrate(new Store(new MemoryPersistence())); } catch (x) { return { ok: false, ticks: 0, mismatches: [], note: `could not copy the anchor: ${(x as Error).message}` }; }
  const bad: number[] = []; let n = 0;
  for (let k = s; k <= i; k++) {
    const t = tape[k];
    if (t.graphHash !== start.graphHash) break;
    try {
      const r = e.tick({ observed: t.observed, journal: t.journal });
      if (r.sigmaHash !== t.sigmaHash) bad.push(t.tick);
      n++;
    } catch (x) {
      return { ok: false, ticks: n, mismatches: bad, note: `tick ${t.tick} could not be replayed here: ${(x as Error).message}` };
    }
  }
  return { ok: bad.length === 0, ticks: n, mismatches: bad,
    note: bad.length ? `σ differs at tick ${bad.join(", ")}` : `${n} tick${n === 1 ? "" : "s"} replayed in a fresh engine copy — every σ hash identical` };
}

export class Workbench {
  tab: BenchTab = "panes";
  sel = -1;          // selected tape index (-1 = latest)
  diffA = -1;        // pinned A for a σ diff
  lastReplay = "";
  constructor(readonly host: BenchHost, readonly el: HTMLElement) {
    el.addEventListener("click", (ev) => this.onClick(ev));
    el.addEventListener("input", (ev) => {
      const t = ev.target as HTMLInputElement;
      if (t.id === "wb-scrub") { this.sel = Number(t.value); this.render(); }
    });
    for (const k of ["keydown", "mousedown", "dblclick", "wheel", "paste"]) el.addEventListener(k, (ev) => ev.stopPropagation());
  }
  private onClick(ev: Event): void {
    const t = (ev.target as HTMLElement).closest("[data-wb]") as HTMLElement | null; if (!t) return;
    const a = t.dataset.wb!;
    if (a === "tab") { this.tab = t.dataset.v as BenchTab; this.render(); return; }
    if (a === "focus") { this.host.focusPane(t.dataset.v!); return; }
    if (a === "pinA") { this.diffA = this.idx(); this.render(); return; }
    if (a === "clearA") { this.diffA = -1; this.render(); return; }
    if (a === "latest") { this.sel = -1; this.render(); return; }
    if (a === "step") { const n = this.host.tape.length; const i = this.idx() + Number(t.dataset.v); this.sel = Math.max(0, Math.min(n - 1, i)); if (this.sel === n - 1) this.sel = -1; this.render(); return; }
    if (a === "replay") { const r = replaySegment(this.host.tape, this.idx()); this.lastReplay = (r.ok ? "✓ " : "✗ ") + r.note; this.render(); return; }
    if (a === "copy") { void navigator.clipboard?.writeText(t.dataset.v ?? "").catch(() => {}); this.host.say("copied", "ok"); }
  }
  idx(): number { return this.sel < 0 ? this.host.tape.length - 1 : Math.min(this.sel, this.host.tape.length - 1); }

  render(): void {
    const h = this.host, g = h.graph;
    const gh = h.graphHashNow();
    const last = h.tape[h.tape.length - 1];
    const units = new Set(Object.values(g.panes).map((p) => p.unit));
    const tabs: Array<[BenchTab, string, number | string]> = [
      ["panes", "panes", Object.keys(g.panes).length], ["wires", "wires", g.wires.length],
      ["doors", "doors", h.doorSources().length], ["tape", "tape", h.tape.length], ["seams", "seams", units.size]];
    let body = "";
    try { body = this.tab === "panes" ? this.panes() : this.tab === "wires" ? this.wires() : this.tab === "doors" ? this.doors() : this.tab === "tape" ? this.tapeView() : this.seams(); }
    catch (x) { body = `<div class="wb-note wb-bad">could not read: ${esc((x as Error).message)}</div>`; }
    this.el.innerHTML = `
      <div class="wb-head">
        <div class="wb-title">WORKBENCH <span>what the engine sees — nothing hidden, nothing added</span></div>
        <div class="wb-kv"><span>graph</span><code data-wb="copy" data-v="${esc(gh)}" title="click to copy — the content id of this room's graph">${esc(gh)}</code></div>
        <div class="wb-kv"><span>tick</span><code>${last ? last.tick : "—"}</code><span>σ</span><code title="${esc(last?.sigmaHash ?? "")}">${last ? esc(sid(last.sigmaHash, 16)) : "—"}</code></div>
        <div class="wb-kv"><span>units</span><code>${units.size}</code><span>panes</span><code>${Object.keys(g.panes).length}</code><span>wires</span><code>${g.wires.length}</code></div>
      </div>
      <div class="wb-tabs">${tabs.map(([k, l, n]) => `<button data-wb="tab" data-v="${k}" class="${this.tab === k ? "on" : ""}">${l} <em>${n}</em></button>`).join("")}</div>
      <div class="wb-body">${body}</div>`;
  }

  private panes(): string {
    const h = this.host, g = h.graph;
    const fedBy = (occ: string, port: string) => g.wires.find((w) => w.to[0] === occ && w.to[1] === port);
    const rows = Object.keys(g.panes).sort().map((occ) => {
      const p = g.panes[occ]; const u = h.store.unit(p.unit);
      const draft = h.isDraftPane(occ);
      const lang = u.body && (u.body as Record<string, Value>)["@"] === "host/1" ? String((u.body as Record<string, Value>).lang) : (u.graph ? "graph" : "—");
      const kind = h.kindOf(occ);
      const isConst = kind === "const";
      const ins = inPorts(u).map((x) => { const w = fedBy(occ, x.name); return `<span class="wb-port in${w ? "" : " open"}">${esc(x.name)}<i>${esc(x.shape)}</i>${w ? `<b>← ${esc(w.from[0])}.${esc(w.from[1])}</b>` : "<b>absent</b>"}</span>`; }).join("");
      const outs = outPorts(u).map((x) => `<span class="wb-port out">${esc(x.name)}<i>${esc(x.shape)}</i></span>`).join("");
      const label = h.present.label[h.pathOf(occ)];
      return `<div class="wb-pane">
        <div class="wb-pl"><button class="wb-occ" data-wb="focus" data-v="${esc(occ)}">${esc(occ)}</button>${label && label !== occ ? `<span class="wb-gauge" title="a name for reading (gauge) — not content">“${esc(label)}”</span>` : ""}<span class="wb-cls">${esc(u.cls)}</span><span class="wb-lang">${esc(lang)}</span>${p.pinned ? `<span class="wb-flag">pinned</span>` : ""}<span class="wb-kind">${esc(kind)}</span>${isConst ? `<span class="wb-flag" title="other views draw this value on the port it feeds; here it is the pane it is">typed on a port</span>` : ""}</div>
        <div class="wb-id">${draft ? `<span class="wb-draft">draft ${esc(p.unit)} — no identity yet</span>` : `<code data-wb="copy" data-v="${esc(p.unit)}" title="${esc(p.unit)}">${esc(sid(p.unit, 24))}</code>`}${u.powers.length ? ` · powers <code>${esc(u.powers.join(" "))}</code>` : ""}</div>
        <div class="wb-ports">${ins}${outs}</div>
        <div class="wb-cfg">config <code>${esc(short(p.config ?? null, 160))}</code>${p.mem ? ` · memory <code>${esc(p.mem)}</code>` : ""}</div>
      </div>`;
    }).join("");
    return rows || `<div class="wb-note">This layer is empty: the engine sees nothing. Add a box on the field and it appears here as the unit, ports and config it is.</div>`;
  }
  private wires(): string {
    const g = this.host.graph;
    if (!g.wires.length) return `<div class="wb-note">No wires. A wire is content: drawing one moves the graph hash.</div>`;
    return `<table class="wb-t"><tr><th>from</th><th></th><th>to</th></tr>${g.wires.map((w) =>
      `<tr><td><button data-wb="focus" data-v="${esc(w.from[0])}">${esc(w.from[0])}</button>.${esc(w.from[1])}</td><td>→</td><td><button data-wb="focus" data-v="${esc(w.to[0])}">${esc(w.to[0])}</button>.${esc(w.to[1])}</td></tr>`).join("")}</table>
      <div class="wb-note">Every relation the runtime follows is in this list. A value typed on a port is a const pane and a wire here — other views draw it on the port.</div>`;
  }
  private doors(): string {
    const h = this.host, ds = h.doorSources();
    if (!ds.length) return `<div class="wb-note">No doors. Novelty (a typed value, a press, a fetch, a clock) only enters through a door, and every door is journalled.</div>`;
    return `<table class="wb-t"><tr><th>path</th><th>door</th><th>config</th><th>held</th><th>queued</th></tr>${ds.map((d) =>
      `<tr><td>${esc(d.path)}</td><td><code>${esc(d.door)}</code></td><td><code>${esc(short(d.config ?? null, 50))}</code></td><td><code>${esc(short(h.srcValues[d.path], 40))}</code></td><td>${(h.pending[d.path] ?? []).length}</td></tr>`).join("")}</table>
      <div class="wb-note">“held” is the value the next tick will journal for that door; “queued” are events that arrived and enter one per tick.</div>`;
  }
  private seams(): string {
    const h = this.host, g = h.graph;
    const ids = [...new Set(Object.values(g.panes).map((p) => p.unit))];
    return ids.map((id) => {
      let s; try { s = derivedSeam(h.store, id); } catch { return ""; }
      const used = Object.keys(g.panes).filter((o) => g.panes[o].unit === id);
      return `<div class="wb-pane"><div class="wb-pl"><code>${esc(sid(id, 20))}</code><span class="wb-cls">${esc(s.cls)}</span><span class="wb-lang">${s.pure ? "pure" : "not pure"}</span>${used.length > 1 ? `<span class="wb-flag">${used.length} panes, one unit</span>` : ""}</div>
        <div class="wb-cfg">used by ${used.map((o) => `<button data-wb="focus" data-v="${esc(o)}">${esc(o)}</button>`).join(" ")}</div>
        <div class="wb-cfg">leaves <code>${s.leaves}</code> · powers <code>${esc(s.powers.join(" ") || "none")}</code> · doors <code>${esc(s.doors.join(" ") || "none")}</code>${s.runtimes.length ? ` · host-run <code>${esc(s.runtimes.join(" "))}</code>` : ""}${s.keepsAlive.length ? ` · keeps alive <code>${esc(s.keepsAlive.join(" "))}</code>` : ""}</div></div>`;
    }).join("") || `<div class="wb-note">No units.</div>`;
  }
  private tapeView(): string {
    const h = this.host, T = h.tape;
    if (!T.length) return `<div class="wb-note">No ticks recorded yet. Step or run: each tick's observed set, journal and σ land here (the last ${TAPE_MAX}).</div>`;
    const i = this.idx(), t = T[i];
    const jr = Object.entries(t.journal);
    const A = this.diffA >= 0 && this.diffA < T.length ? T[this.diffA] : null;
    const diff = A ? sigmaDiff(A.sigma, t.sigma) : [];
    const val = (id?: string) => { if (!id) return "—"; try { return short(h.store.blob(id), 40); } catch { return sid(id, 10); } };
    return `
      <div class="wb-scrub">
        <button data-wb="step" data-v="-1" title="previous tick">◂</button>
        <input id="wb-scrub" type="range" min="0" max="${T.length - 1}" value="${i}"/>
        <button data-wb="step" data-v="1" title="next tick">▸</button>
        <button data-wb="latest">latest</button>
      </div>
      <div class="wb-kv"><span>tick</span><code>${t.tick}</code><span>σ</span><code title="${esc(t.sigmaHash)}">${esc(sid(t.sigmaHash, 16))}</code><span>ran</span><code>${t.ran}</code><span>observed</span><code>${t.observed.length}</code></div>
      <div class="wb-kv"><span>graph</span><code title="${esc(t.graphHash)}">${esc(sid(t.graphHash, 16))}</code>${t.graphHash !== h.graphHashNow() ? `<em class="wb-bad">an earlier graph</em>` : ""}${t.anchor ? `<em>segment start</em>` : ""}</div>
      <h5>journal <em>what entered through doors at this tick</em></h5>
      ${jr.length ? `<table class="wb-t">${jr.map(([k, v]) => `<tr><td>${esc(k)}</td><td><code>${esc(short(v, 60))}</code></td></tr>`).join("")}</table>` : `<div class="wb-note">nothing entered — a pure re-evaluation</div>`}
      <h5>σ diff <em>${A ? `tick ${A.tick} → tick ${t.tick}` : "pin a tick as A, then move the scrubber"}</em></h5>
      <div class="wb-row">${A ? `<button data-wb="clearA">clear A</button>` : ""}<button data-wb="pinA">pin this tick as A</button></div>
      ${A ? (diff.length ? `<table class="wb-t">${diff.slice(0, 60).map((d) => `<tr><td>${esc(d.ep)}</td><td><code>${esc(val(d.from))}</code></td><td>→</td><td><code>${esc(val(d.to))}</code></td></tr>`).join("")}</table>${diff.length > 60 ? `<div class="wb-note">…and ${diff.length - 60} more</div>` : ""}` : `<div class="wb-note">σ is identical at both ticks.</div>`) : ""}
      <h5>replay <em>this segment in a fresh engine copy</em></h5>
      <div class="wb-row"><button data-wb="replay">replay to this tick</button></div>
      ${this.lastReplay ? `<div class="wb-note ${this.lastReplay.startsWith("✓") ? "wb-good" : "wb-bad"}" id="wb-replay">${esc(this.lastReplay)}</div>` : ""}
      <div class="wb-note">The tape is the head's record (presentation, kept in memory only): it is not content and it is not saved. Replay starts from a copy of the engine taken at the segment's first tick and feeds it the same observed sets and journals.</div>`;
  }
}

