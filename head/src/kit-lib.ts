// Shared parts of the field kit's tabs: a shadow-root surface, graph edits on a chip, small formatters.
// Nothing here is core and nothing here knows a unit by name except by SHAPE (ports and occurrence names).
import { Graph, Store, Unit, Value, container, graph, leaf, outPorts, inPorts, unitId } from "../../core/src/index.js";
import { Suite, SuiteHost, SuiteInstance } from "./suite.js";

export const esc = (s: unknown): string =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export function ago(ms: number | null | undefined, now = Date.now()): string {
  if (typeof ms !== "number") return "";
  const s = Math.max(0, (now - ms) / 1000);
  if (s < 90) return "now";
  if (s < 5400) return `${Math.round(s / 60)} min ago`;
  if (s < 129600) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}
export const host_of = (u: string): string => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };

/** rewrite a chip at the root: apply `fn` to its interior (and optionally its boundary), keep the pane — the chip becomes a new unit */
export function editChip(store: Store, root: Graph, occ: string, fn: (g: Graph, u: Unit) => Graph, ports?: Unit["ports"]): Graph {
  const p = root.panes[occ];
  const u = store.unit(p.unit);
  if (!u.graph) throw new Error("that pane has no interior");
  const id = store.putUnit(container(ports ?? u.ports, fn(u.graph, u)));
  return graph({ ...root.panes, [occ]: { ...p, unit: id } }, root.wires);
}
/** set (or clear) the config of one pane inside a chip's interior */
export function withConfig(gi: Graph, child: string, config: Value | undefined): Graph {
  const p = { ...gi.panes[child] } as typeof gi.panes[string];
  if (config === undefined) delete (p as { config?: Value }).config; else p.config = config;
  return graph({ ...gi.panes, [child]: p }, gi.wires);
}
/** replace the body of one leaf inside a chip: a NEW unit (same class, ports and powers), because a body is identity */
export function withBody(store: Store, gi: Graph, child: string, src: string): Graph {
  const old = store.unit(gi.panes[child].unit);
  const nu = leaf(old.cls as never, { ...(old.body as object), "@": "host/1", lang: "js", src } as never, old.ports, old.powers);
  const id = store.putUnit(nu);
  return graph({ ...gi.panes, [child]: { ...gi.panes[child], unit: id } }, gi.wires);
}
export const cfgOf = (gi: Graph, child: string): Record<string, Value> => {
  const c = gi.panes[child]?.config;
  return c && typeof c === "object" && !Array.isArray(c) ? (c as Record<string, Value>) : {};
};
export const hasPorts = (store: Store, gi: Graph, child: string, ins: string[], outs: string[]): boolean => {
  const p = gi.panes[child]; if (!p) return false;
  const u = store.unit(p.unit);
  return ins.every((n) => inPorts(u).some((x) => x.name === n)) && outs.every((n) => outPorts(u).some((x) => x.name === n));
};
/** the chip at the root with this outline: a container, an out port per name, and interior panes with these names and ports */
export function findChip(store: Store, root: Graph, outs: string[], inner: Record<string, { ins: string[]; outs: string[] }>): string | null {
  for (const occ of Object.keys(root.panes)) {
    const u = store.unit(root.panes[occ].unit);
    if (u.cls !== "container" || !u.graph) continue;
    if (!outs.every((n) => outPorts(u).some((p) => p.name === n))) continue;
    if (Object.entries(inner).every(([k, s]) => hasPorts(store, u.graph!, k, s.ins, s.outs))) return occ;
  }
  return null;
}
export const idOf = (store: Store, root: Graph, occ: string): string => unitId(store.unit(root.panes[occ].unit)).slice(0, 18);

export const KIT_CSS = `
:host{display:block;height:100%;
  --bg0:#221e1b;--bg1:#2a2623;--bg2:#35302c;--bg3:#413a35;--ink:#efedeb;--ink2:#b9b3ad;--ink3:#918a83;--ink4:#6f6862;
  --amber:#7dd3c0;--amber2:#5eead4;--edge:rgba(150,141,134,.30);--ok:#34d399;--no:#fb7185;--wait:#818cf8;--warm:#fbbf24;
  --mono:'SF Mono',ui-monospace,'JetBrains Mono',Menlo,Consolas,monospace;--sans:'Inter',ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;color-scheme:dark}
*{box-sizing:border-box;margin:0;padding:0}
.root{height:100%;background:var(--bg0);color:var(--ink);font:13px/1.45 var(--sans);display:flex;flex-direction:column;overflow:hidden}
.top{display:flex;align-items:center;gap:10px;padding:9px 16px;border-bottom:1px solid var(--edge);background:var(--bg1);flex:0 0 auto}
.top h2{font:600 12px var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--amber)}
.top .stat{font:11px var(--mono);color:var(--ink3)}
.sp{flex:1}
button,.btn{font:inherit;font-size:12px;color:var(--ink2);background:var(--bg2);border:1px solid var(--edge);border-radius:7px;padding:4px 10px;cursor:pointer}
button:hover{color:var(--amber);border-color:var(--amber)}
button.pri{color:var(--bg0);background:var(--amber);border-color:var(--amber)}button.pri:hover{color:var(--bg0);background:var(--amber2)}
button.sm{font-size:11px;padding:1px 7px}
button:disabled{opacity:.4;cursor:default}
input,textarea,select{font:12px var(--mono);color:var(--ink);background:var(--bg0);border:1px solid var(--edge);border-radius:6px;padding:5px 7px;outline:none;width:100%}
input:focus,textarea:focus,select:focus{border-color:var(--amber)}
textarea{resize:vertical;line-height:1.4}
label{display:block;font:10.5px var(--mono);color:var(--ink3);margin:7px 0 2px}
h4{font:600 10.5px var(--mono);letter-spacing:.13em;text-transform:uppercase;color:var(--ink3);margin:0 0 6px}
h4 small{font-weight:400;letter-spacing:0;text-transform:none;color:var(--ink4);margin-left:6px}
.main{flex:1;display:flex;min-height:0}
.side{width:300px;flex:0 0 auto;overflow:auto;padding:12px 14px;border-right:1px solid var(--edge);background:var(--bg1)}
.side section{margin-bottom:18px}
.col{flex:1;min-width:0;overflow:auto;padding:14px 18px}
.reader{width:420px;flex:0 0 auto;border-left:1px solid var(--edge);background:var(--bg1);display:flex;flex-direction:column;min-height:0}
.reader[hidden]{display:none}
.reader .rh{padding:10px 12px;border-bottom:1px solid var(--edge)}
.reader .rb{flex:1;overflow:auto;padding:10px 12px;font-size:13px;line-height:1.55;color:var(--ink2);white-space:pre-wrap}
.reader iframe{flex:1;border:0;background:#fff}
.card{border:1px solid var(--edge);background:var(--bg1);border-radius:10px;padding:10px 13px;margin-bottom:9px}
.card:hover{border-color:rgba(125,211,192,.4)}
.card .t{font-size:14px;color:var(--ink);cursor:pointer}.card .t:hover{color:var(--amber)}
.meta{font:10.5px var(--mono);color:var(--ink3);margin-top:3px;display:flex;gap:9px;flex-wrap:wrap;align-items:center}
.sum{color:var(--ink2);font-size:12px;margin-top:5px}
.why{font:10px var(--mono);color:var(--ink4);margin-top:4px}
.chip{display:inline-block;font:10.5px var(--mono);border:1px solid var(--edge);border-radius:999px;padding:0 7px;color:var(--ink2)}
.chip.ok{color:var(--ok);border-color:rgba(52,211,153,.4)}.chip.no{color:var(--no);border-color:rgba(251,113,133,.45)}.chip.wait{color:var(--wait);border-color:rgba(129,140,248,.45)}
.score{color:var(--amber)}
.row{display:flex;gap:6px;align-items:center}
.row>*{min-width:0}
.src{border:1px solid var(--edge);border-radius:8px;padding:6px 8px;margin-bottom:6px;font:11px var(--mono);color:var(--ink2)}
.src b{color:var(--ink)}.src .err{color:var(--no);margin-top:2px;word-break:break-word}
.dim{color:var(--ink4)}.note{font-size:11.5px;color:var(--ink3);line-height:1.5;margin-top:6px}
.empty{padding:34px 10px;color:var(--ink3);text-align:center;font-size:12.5px;line-height:1.6}
pre{font:11px var(--mono);white-space:pre-wrap;color:var(--ink2);background:var(--bg0);border:1px solid var(--edge);border-radius:6px;padding:7px 9px;max-height:200px;overflow:auto}
details{margin-top:8px}summary{cursor:pointer;font:11px var(--mono);color:var(--ink3)}summary:hover{color:var(--amber)}
.tabs2{display:flex;gap:4px;margin-bottom:10px}.tabs2 button.on{color:var(--amber);border-color:var(--amber)}
.grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(250px,1fr))}
.gc{border:1px solid var(--edge);border-radius:12px;background:var(--bg1);padding:11px 13px;display:flex;flex-direction:column;gap:7px}
.gc:hover{border-color:rgba(125,211,192,.4)}
.gc h5{font:600 11px var(--mono);letter-spacing:.06em;color:var(--amber);display:flex;align-items:center;gap:6px}
.gc h5 .sp{flex:1}
.big{font:600 30px var(--mono);color:var(--ink)}
.out{font:12px var(--mono);color:var(--ink2);word-break:break-word}
.out .k{color:var(--ink4);margin-right:6px}
.list{font:11.5px var(--mono);max-height:130px;overflow:auto;color:var(--ink2)}
.list div{padding:1px 0;border-bottom:1px solid rgba(120,113,108,.12)}
.ctl{display:flex;gap:6px;align-items:center}
.ctl input{flex:1}
`;

export interface SurfaceOpts { id: string; css?: string }

/** a suite's instance with the plumbing every kit tab shares: a shadow root, keys that stay in our fields,
 *  no doors of its own (the head answers get/now/db), and a repaint when the room moves */
export abstract class Surface implements SuiteInstance {
  abstract readonly suiteId: string;
  readonly store: Store;
  protected el: HTMLElement | null = null;
  protected sh: ShadowRoot | null = null;
  protected built = false;
  constructor(protected host: SuiteHost) { this.store = host.store; }
  claims(): Set<string> { return new Set(); }
  before(): Record<string, Value> { return {}; }
  after(): void { /* the room repaints the surface through refresh() */ }
  abstract status(): { ok: boolean; why: string };
  /** build the static layout once */
  protected abstract build(root: HTMLElement): void;
  /** repaint what moves */
  protected update(): void {}
  protected css = "";
  mount(parent: HTMLElement): void {
    if (this.el && this.el.parentElement === parent) { this.update(); return; }
    this.el?.remove();
    const el = document.createElement("div");
    el.style.cssText = "height:100%;width:100%"; el.dataset.suite = this.suiteId;
    const sh = el.attachShadow({ mode: "open" });
    sh.innerHTML = `<style>${KIT_CSS}${this.css}</style><div class="root"></div>`;
    parent.appendChild(el);
    for (const ev of ["keydown", "keyup", "keypress", "paste", "cut", "copy"]) el.addEventListener(ev, (e) => e.stopPropagation());
    this.el = el; this.sh = sh; this.built = false;
    this.build(sh.querySelector(".root") as HTMLElement);
    this.built = true;
    this.update();
  }
  refresh(): void { if (this.el && this.built) this.update(); }
  dispose(): void { this.el?.remove(); this.el = null; this.sh = null; }
  protected $<T extends HTMLElement = HTMLElement>(sel: string): T { return this.sh!.querySelector(sel) as T; }
}
export type { Suite, SuiteHost, SuiteInstance };
