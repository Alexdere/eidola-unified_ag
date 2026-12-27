// Lenses — a value goes UP to pixels. Nothing goes back down this way.
//
// A lens is a fold, not a door: rendering needs no `pinned` pairing precisely because it
// cannot act. Which is why the renderer registry is suite-level and the kernel has never
// heard of it.

import { Value, isMap } from "../../core/src/index.js";

export type Lens = (v: Value) => string;

const fmtNum = (n: number): string => {
  if (Number.isNaN(n)) return "NaN";
  if (n === Infinity) return "∞";
  if (n === -Infinity) return "−∞";
  if (Number.isInteger(n) && Math.abs(n) < 1e15) return String(n);
  return String(Number(n.toPrecision(8)));
};

export function short(v: Value | undefined, depth = 0): string {
  if (v === undefined) return "—";
  if (v === null) return "∅";
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "number") return fmtNum(v);
  if (typeof v === "string") return depth === 0 ? `“${v}”` : JSON.stringify(v);
  if (v instanceof Uint8Array)
    return `0x${[...v.slice(0, 6)].map((b) => b.toString(16).padStart(2, "0")).join("")}${v.length > 6 ? "…" : ""}`;
  if (Array.isArray(v)) {
    if (depth > 1) return `[${v.length}]`;
    const inner = v.slice(0, 4).map((x) => short(x, depth + 1)).join(", ");
    return `[${inner}${v.length > 4 ? ", …" : ""}]`;
  }
  if (isMap(v)) {
    const keys = Object.keys(v);
    if (depth > 1) return `{${keys.length}}`;
    return `{${keys.slice(0, 3).map((k) => `${k}: ${short(v[k], depth + 1)}`).join(", ")}${keys.length > 3 ? ", …" : ""}}`;
  }
  return "?";
}

/** shape -> a css class, so a port dot tells you what it carries before you drag it */
export const shapeClass: Record<string, string> = {
  num: "sh-num", bool: "sh-bool", str: "sh-str", list: "sh-list",
  any: "sh-any", trigger: "sh-trigger",
};

const escHtml = (s: unknown): string =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] || c));

export type SceneValue = { [k: string]: Value } & {
  "@": "scene/1";
  shapes?: Value[];
  items?: Value[];
};

export const isSceneV = (v: Value | undefined): v is SceneValue =>
  isMap(v) && v["@"] === "scene/1" && (Array.isArray(v.shapes) || Array.isArray(v.items));

export function safeSceneColor(c: unknown, fallback = "#fbbf24"): string {
  const s = String(c ?? "").trim();
  return /^(#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([\d.,%\s]+\)|[a-z]{3,20}|none)$/i.test(s) ? s : fallback;
}

export function sceneNum(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : fallback;
}

export function renderSceneSvg(v: SceneValue): string {
  const w = Math.max(40, Math.min(800, sceneNum(v.w, 240)));
  const h = Math.max(40, Math.min(600, sceneNum(v.h, 120)));
  const bg = safeSceneColor(v.bg, "#151210");
  const allow = new Set(["rect", "circle", "ellipse", "line", "polyline", "polygon", "path", "text"]);
  const list = Array.isArray(v.shapes) ? v.shapes : Array.isArray(v.items) ? v.items : [];
  const els = list.slice(0, 160).map((sh) => {
    if (!isMap(sh)) return "";
    const tag = String(sh.t || sh.type || sh.k || sh.kind || "").toLowerCase();
    if (!allow.has(tag)) return "";
    const fill = sh.fill !== undefined ? ` fill="${escHtml(safeSceneColor(sh.fill, "none"))}"` : "";
    const stroke = sh.stroke !== undefined ? ` stroke="${escHtml(safeSceneColor(sh.stroke, "#fbbf24"))}"` : "";
    const swRaw = sh.strokeWidth ?? sh.sw;
    const sw = swRaw !== undefined ? ` stroke-width="${sceneNum(swRaw, 1)}"` : "";
    const op = sh.opacity !== undefined ? ` opacity="${Math.max(0, Math.min(1, sceneNum(sh.opacity, 1)))}"` : "";
    if (tag === "rect") return `<rect x="${sceneNum(sh.x)}" y="${sceneNum(sh.y)}" width="${Math.max(0, sceneNum(sh.w ?? sh.width))}" height="${Math.max(0, sceneNum(sh.h ?? sh.height))}" rx="${Math.max(0, sceneNum(sh.rx))}"${fill}${stroke}${sw}${op}/>`;
    if (tag === "circle") return `<circle cx="${sceneNum(sh.cx)}" cy="${sceneNum(sh.cy)}" r="${Math.max(0, sceneNum(sh.r))}"${fill}${stroke}${sw}${op}/>`;
    if (tag === "ellipse") return `<ellipse cx="${sceneNum(sh.cx)}" cy="${sceneNum(sh.cy)}" rx="${Math.max(0, sceneNum(sh.rx))}" ry="${Math.max(0, sceneNum(sh.ry))}"${fill}${stroke}${sw}${op}/>`;
    if (tag === "line") return `<line x1="${sceneNum(sh.x1)}" y1="${sceneNum(sh.y1)}" x2="${sceneNum(sh.x2)}" y2="${sceneNum(sh.y2)}"${stroke || ' stroke="#fbbf24"'}${sw || ' stroke-width="1.5"'}${op}/>`;
    if (tag === "polyline" || tag === "polygon") {
      const pts = String(sh.points ?? "").replace(/[^0-9.,\s-]/g, "").trim();
      return pts ? `<${tag} points="${escHtml(pts)}"${fill}${stroke}${sw}${op}/>` : "";
    }
    if (tag === "path") {
      const d = String(sh.d ?? "").replace(/[^MLHVCSQTAZmlhvcsqtaz0-9.,\s-]/g, "").trim();
      return d ? `<path d="${escHtml(d)}"${fill}${stroke}${sw}${op}/>` : "";
    }
    if (tag === "text") {
      const anchor = ["start", "middle", "end"].includes(String(sh.anchor)) ? String(sh.anchor) : "start";
      const size = Math.max(6, Math.min(72, sceneNum(sh.size, 12)));
      return `<text x="${sceneNum(sh.x)}" y="${sceneNum(sh.y)}" font-size="${size}" font-family="ui-monospace,monospace" text-anchor="${anchor}"${fill || ' fill="#efedeb"'}${op}>${escHtml(String(sh.text ?? ""))}</text>`;
    }
    return "";
  }).join("");
  return `<div class="val-scene"><svg viewBox="0 0 ${w} ${h}" style="background:${escHtml(bg)}">${els}</svg><span class="sc-cap">scene/1 · ${list.length} shape${list.length === 1 ? "" : "s"} · content (moves sigmaHash)</span></div>`;
}
