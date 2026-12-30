// Bazaar Recipes (`bazaar-recipe.ts`) — Self-Booting Single-File HTML Chips (_ag v0.6)
//
// Exports any Eidola pane, `council-expr/1` formula, pure JS leaf, or container chip as a sleek
// standalone `.eidola-recipe.html` web widget that:
//   1. Runs live offline in any browser with zero server and zero CDN dependencies.
//   2. Displays its cryptographic `unit:...` identity and host-computed seam badge.
//   3. Embeds the exact Merkle `eidola-chip/1` closure in `<script type="application/vnd.eidola-chip+json" id="eidola-chip-payload">`,
//      so dragging the `.html` file back onto any Eidola Base or Home canvas imports it losslessly!

export const BAZAAR_PAYLOAD_ID = "eidola-chip-payload";

export interface BazaarPackage {
  "@": "eidola-chip/1";
  label: string;
  kind?: string;
  unitId: string;
  seam: {
    cls?: string;
    powers?: string[];
    doors?: string[];
    pure?: boolean;
    leaves?: number;
    runtimes?: string[];
    keepsAlive?: string[];
    ports?: Array<{ name: string; dir: string; shape: string }>;
  };
  badge: {
    tone: string;
    label: string;
    detail: string;
  };
  workspace: Record<string, any>;
  presetValues?: Record<string, any>;
}

function escHtml(s: unknown): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]!));
}

function safeScriptJson(v: unknown): string {
  return JSON.stringify(v, null, 2)
    .replace(/<\//g, "<\\/")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function buildBazaarRecipeHtml(pkg: BazaarPackage): string {
  const cleanPkg: BazaarPackage = {
    "@": "eidola-chip/1",
    label: String(pkg.label || "Eidola Recipe"),
    ...(pkg.kind ? { kind: String(pkg.kind) } : {}),
    unitId: String(pkg.unitId || ""),
    seam: pkg.seam || {},
    badge: pkg.badge || { tone: "pure", label: "core · pure", detail: "Content-addressed Eidola unit." },
    workspace: pkg.workspace,
    ...(pkg.presetValues && Object.keys(pkg.presetValues).length ? { presetValues: pkg.presetValues } : {}),
  };
  const title = cleanPkg.label;
  const shortId = cleanPkg.unitId.startsWith("sha256:")
    ? cleanPkg.unitId.slice(7, 19)
    : cleanPkg.unitId.startsWith("unit:")
      ? cleanPkg.unitId.slice(5, 17)
      : cleanPkg.unitId.slice(0, 12);
  const payload = safeScriptJson(cleanPkg);

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${escHtml(title)} · Eidola Bazaar Recipe</title>
<style>
:root{--bg:#1c1917;--card:#26221f;--well:#161311;--ink:#f5f5f4;--ink2:#d6d3d1;--ink3:#a8a29e;--ink4:#78716c;--amber:#fbbf24;--ok:#6ee7b7;--no:#fda4af;--edge:rgba(168,162,158,.24);--mono:ui-monospace,'SF Mono','JetBrains Mono',Menlo,Consolas,monospace;--sans:Inter,ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;background:radial-gradient(1200px 600px at 18% -10%,rgba(251,191,36,.09),transparent),var(--bg);color:var(--ink);font:14px/1.5 var(--sans);display:flex;align-items:center;justify-content:center;padding:24px}
.shell{width:min(680px,100%);background:var(--card);border:1px solid var(--edge);border-radius:16px;box-shadow:0 28px 80px rgba(0,0,0,.55);overflow:hidden}
.hd{padding:18px 22px 14px;border-bottom:1px solid var(--edge);background:rgba(20,17,15,.7);display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}
.eyebrow{font:600 10px var(--mono);letter-spacing:.16em;text-transform:uppercase;color:var(--amber)}
h1{margin:4px 0 6px;font-size:21px;font-weight:600;letter-spacing:-.01em}
.badges{display:flex;gap:6px;flex-wrap:wrap;align-items:center;font:10.5px var(--mono)}
.pill{padding:2px 8px;border-radius:999px;border:1px solid var(--edge);background:rgba(255,255,255,.04);color:var(--ink2)}
.pill.seam{color:var(--ok);border-color:rgba(110,231,183,.38);background:rgba(16,185,129,.1)}
.pill.warn{color:var(--amber);border-color:rgba(251,191,36,.38);background:rgba(251,191,36,.1)}
.body{padding:20px 22px;display:flex;flex-direction:column;gap:16px}
.sec-h{font:600 10px var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--ink4);margin-bottom:8px}
.ins{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}
.field{display:flex;flex-direction:column;gap:4px}
.field label{font:600 11px var(--mono);color:var(--ink2);display:flex;justify-content:space-between}
.field label span{color:var(--ink4);font-weight:400}
.field input,.field textarea{width:100%;padding:8px 10px;border-radius:8px;border:1px solid var(--edge);background:var(--well);color:var(--ink);font:13px var(--mono);outline:none}
.field input:focus,.field textarea:focus{border-color:var(--amber)}
.outs{display:flex;flex-direction:column;gap:10px}
.out-card{background:var(--well);border:1px solid rgba(251,191,36,.28);border-radius:11px;padding:14px 16px}
.out-lbl{font:600 10.5px var(--mono);color:var(--ink3);text-transform:uppercase;letter-spacing:.1em;margin-bottom:4px}
.out-num{font:600 32px/1.15 var(--mono);color:var(--amber);word-break:break-word}
.out-pre{margin:0;font:12px/1.5 var(--mono);color:var(--ink2);white-space:pre-wrap;word-break:break-word;max-height:260px;overflow:auto}
.out-img{max-width:100%;max-height:300px;border-radius:8px;display:block}
.val-scene svg{width:100%;height:auto;border-radius:8px;display:block}
.err{color:var(--no);font:12px var(--mono)}
.expr-line{font:11.5px var(--mono);color:var(--ink3);background:rgba(0,0,0,.25);padding:7px 10px;border-radius:8px;border:1px solid rgba(255,255,255,.06);overflow:auto}
.ft{padding:12px 22px;border-top:1px solid var(--edge);background:rgba(20,17,15,.55);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;font:11px var(--mono);color:var(--ink4)}
.acts{display:flex;gap:8px;flex-wrap:wrap}
button{font:600 11.5px var(--mono);padding:6px 12px;border-radius:8px;border:1px solid var(--edge);background:#302b27;color:var(--ink);cursor:pointer}
button:hover{border-color:var(--amber);color:var(--amber)}
button.pri{background:var(--amber);border-color:var(--amber);color:#181410}
button.pri:hover{background:#fcd34d;color:#181410}
</style>
</head>
<body>
<div class="shell">
  <header class="hd">
    <div>
      <div class="eyebrow">⬡ Eidola Bazaar Recipe · Offline Self-Booting Chip</div>
      <h1 id="r-title">${escHtml(title)}</h1>
      <div class="badges">
        <span class="pill seam" id="r-seam">${escHtml(cleanPkg.badge.label)}</span>
        <span class="pill" title="${escHtml(cleanPkg.unitId)}">unit ${escHtml(shortId)}</span>
        <span class="pill" id="r-lang">loading…</span>
      </div>
    </div>
    <div class="acts">
      <button id="b-copy" class="pri">Copy eidola-chip/1 JSON</button>
    </div>
  </header>
  <main class="body">
    <div id="r-expr" class="expr-line" style="display:none"></div>
    <div id="r-note" style="font-size:12px;color:var(--ink3)">${escHtml(cleanPkg.badge.detail)}</div>
    <section id="r-in-sec" style="display:none">
      <div class="sec-h">Inputs</div>
      <div class="ins" id="r-ins"></div>
    </section>
    <section>
      <div class="sec-h">Live Output</div>
      <div class="outs" id="r-outs"></div>
    </section>
  </main>
  <footer class="ft">
    <span>Runs offline anywhere · Drag this <code>.html</code> file onto any Eidola Base or Home canvas to import its exact Merkle closure.</span>
  </footer>
</div>
<script type="application/vnd.eidola-chip+json" id="${BAZAAR_PAYLOAD_ID}">${payload}</script>
<script>
(() => {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rawEl = document.getElementById(${JSON.stringify(BAZAAR_PAYLOAD_ID)});
  const rawJson = rawEl.textContent.trim();
  const pkg = JSON.parse(rawJson);
  const ws = pkg.workspace || {};
  const PRIM_PORTS = {
    "core.const": [["out", "out", "any"]],
    "core.source": [["out", "out", "any"]],
    "core.add": [["a", "in", "num"], ["b", "in", "num"], ["out", "out", "num"]],
    "core.sub": [["a", "in", "num"], ["b", "in", "num"], ["out", "out", "num"]],
    "core.mul": [["a", "in", "num"], ["b", "in", "num"], ["out", "out", "num"]],
    "core.neg": [["a", "in", "num"], ["out", "out", "num"]],
    "core.gt": [["a", "in", "num"], ["b", "in", "num"], ["out", "out", "bool"]],
    "core.lt": [["a", "in", "num"], ["b", "in", "num"], ["out", "out", "bool"]],
    "core.not": [["a", "in", "bool"], ["out", "out", "bool"]],
    "core.and": [["a", "in", "bool"], ["b", "in", "bool"], ["out", "out", "bool"]],
    "core.or": [["a", "in", "bool"], ["b", "in", "bool"], ["out", "out", "bool"]],
    "core.if": [["c", "in", "bool"], ["a", "in", "any"], ["b", "in", "any"], ["out", "out", "any"]],
    "core.eq": [["a", "in", "any"], ["b", "in", "any"], ["out", "out", "bool"]],
    "core.abs": [["a", "in", "num"], ["out", "out", "num"]],
    "core.min": [["a", "in", "num"], ["b", "in", "num"], ["out", "out", "num"]],
    "core.max": [["a", "in", "num"], ["b", "in", "num"], ["out", "out", "num"]],
    "core.floor": [["a", "in", "num"], ["out", "out", "num"]],
    "core.list2": [["a", "in", "any"], ["b", "in", "any"], ["out", "out", "list"]],
    "core.len": [["a", "in", "any"], ["out", "out", "num"]],
    "core.concat": [["a", "in", "str"], ["b", "in", "str"], ["out", "out", "str"]],
  };
  const normPort = (p) => Array.isArray(p)
    ? { name: p[0], dir: p[1], shape: p[2] || "any", frame: p[3] || null }
    : (p && typeof p === "object" ? { name: p.name, dir: p.dir, shape: p.shape || "any", frame: p.frame || null } : p);
  const normWire = (w) => Array.isArray(w) ? { from: w[0], to: w[1] } : w;
  const normGraph = (g) => g ? { panes: g.panes || {}, wires: (g.wires || []).map(normWire) } : null;
  const normUnit = (raw) => {
    if (!raw || typeof raw !== "object") return null;
    if (raw.body || raw.cls) {
      return {
        cls: raw.cls,
        ports: (raw.ports || []).map(normPort),
        powers: raw.powers || [],
        body: raw.body || null,
        graph: normGraph(raw.graph),
      };
    }
    if (raw.leaf || raw.host) {
      const h = raw.leaf || raw.host;
      return {
        cls: h.cls || "pure",
        ports: (h.ports || []).map(normPort),
        powers: h.powers || [],
        body: h.body || { "@": "host/1", lang: h.lang, src: h.src },
        graph: null,
      };
    }
    if (raw.prim) {
      const op = raw.prim;
      const cls = op === "core.source" ? "source" : (op === "core.delay" || op === "core.sum" || op === "core.hist") ? "delay" : op === "core.effect" ? "effect" : "pure";
      const ps = (PRIM_PORTS[op] || [["out", "out", "any"]]).map((p) => normPort(p));
      return { cls, ports: ps, powers: [], body: { "@": "prim/1", op }, graph: null };
    }
    if (raw.container || raw.draft) {
      const c = raw.container || raw.draft;
      return {
        cls: "container",
        ports: (c.ports || []).map(normPort),
        powers: [],
        body: null,
        graph: normGraph(c.graph),
      };
    }
    return raw;
  };
  const units = {};
  for (const [k, v] of Object.entries(ws.units || {})) units[k] = normUnit(v);
  const rootPane = (ws.root && ws.root.panes && (ws.root.panes.chip || Object.values(ws.root.panes)[0])) || null;
  const rootUnit = rootPane ? units[rootPane.unit] : null;
  const langEl = document.getElementById("r-lang");
  const exprEl = document.getElementById("r-expr");

  // Full 27-op zero-eval council-expr/1 interpreter (mirrors core/src/exprhost.ts)
  function sameVal(a, b) {
    if (Object.is(a, b)) return true;
    if (typeof a !== typeof b || a === null || b === null) return false;
    if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => sameVal(x, b[i]));
    if (typeof a === "object" && typeof b === "object") {
      const ka = Object.keys(a).sort(), kb = Object.keys(b).sort();
      return ka.length === kb.length && ka.every((k, i) => k === kb[i] && sameVal(a[k], b[k]));
    }
    return false;
  }
  function evalExpr(expr, data) {
    let steps = 2048;
    const num = (v) => { if (typeof v !== "number" || !Number.isFinite(v)) throw new Error("Expected number"); return v; };
    const seq = (v) => { if (!Array.isArray(v)) throw new Error("Expected list"); return v; };
    const txt = (v) => { if (typeof v !== "string") throw new Error("Expected text"); return v; };
    const go = (e, d, item, depth) => {
      if (--steps < 0) throw new Error("Step budget exceeded");
      if (depth > 4) throw new Error("Call depth exceeded");
      const sub = (x) => go(x, d, item, depth);
      const op = e.op;
      if (op === "input") return d;
      if (op === "item") return item;
      if (op === "literal") return e.value;
      if (op === "get") {
        let cur = sub(e.from);
        for (const k of e.path) {
          if (cur && typeof cur === "object" && Object.prototype.hasOwnProperty.call(cur, k)) cur = cur[k];
          else throw new Error("Missing field " + k);
        }
        return cur;
      }
      if (op === "map") return seq(sub(e.from)).map((x) => go(e.body, d, x, depth));
      if (op === "filter") return seq(sub(e.from)).filter((x) => go(e.body, d, x, depth) === true);
      if (op === "object") {
        const o = {};
        for (const [k, child] of Object.entries(e.fields)) o[k] = sub(child);
        return o;
      }
      if (op === "call") {
        const u = units[e.unit];
        if (!u || !u.body || u.body.lang !== "council-expr/1") throw new Error("Declared unit not bundled: " + e.unit);
        return go(JSON.parse(u.body.src), sub(e.input), undefined, depth + 1);
      }
      if (op === "if") return sub(sub(e.test) === true ? e.then : e.else);
      if (e.args) {
        const xs = e.args.map(sub);
        if (op === "add") return xs.reduce((a, x) => a + num(x), 0);
        if (op === "sub") return num(xs[0]) - num(xs[1]);
        if (op === "mul") return xs.reduce((a, x) => a * num(x), 1);
        if (op === "div") { const den = num(xs[1]); if (den === 0) throw new Error("Division by zero"); return num(xs[0]) / den; }
        if (op === "min") return Math.min(...xs.map(num));
        if (op === "max") return Math.max(...xs.map(num));
        if (op === "concat") return xs.map(txt).join("");
        if (op === "contains") {
          const [h, n] = xs;
          if (typeof h === "string") return h.includes(txt(n));
          if (Array.isArray(h)) return h.some((y) => sameVal(y, n));
          if (h && typeof h === "object") return typeof n === "string" && n in h;
          return false;
        }
        if (op === "eq") return sameVal(xs[0], xs[1]);
        if (op === "gt") return num(xs[0]) > num(xs[1]);
      }
      const x = sub(e.from);
      if (op === "sum") return seq(x).reduce((a, y) => a + num(y), 0);
      if (op === "len") return typeof x === "string" || Array.isArray(x) ? x.length : (x && typeof x === "object" ? Object.keys(x).length : 0);
      if (op === "lower") return txt(x).toLowerCase();
      if (op === "strip") return txt(x).trim();
      if (op === "lines") return txt(x).split(/\\r\\n|\\r|\\n/);
      if (op === "join") return seq(x).map(txt).join(e.separator);
      if (op === "unique") return [...new Map(seq(x).map((y) => [JSON.stringify(y), y])).values()];
      if (op === "sort") return [...seq(x)].sort((a, b) => JSON.stringify(a) < JSON.stringify(b) ? -1 : 1);
      throw new Error("Unsupported op: " + op);
    };
    return go(expr, data, undefined, 0);
  }

  function runPrim(op, inp, cfg) {
    const n = (v) => (typeof v === "number" ? v : NaN);
    if (op === "core.const") return { out: cfg };
    if (op === "core.add") return { out: n(inp.a) + n(inp.b) };
    if (op === "core.sub") return { out: n(inp.a) - n(inp.b) };
    if (op === "core.mul") return { out: n(inp.a) * n(inp.b) };
    if (op === "core.neg") return { out: -n(inp.a) };
    if (op === "core.gt") return { out: n(inp.a) > n(inp.b) };
    if (op === "core.lt") return { out: n(inp.a) < n(inp.b) };
    if (op === "core.not") return { out: !inp.a };
    if (op === "core.and") return { out: Boolean(inp.a) && Boolean(inp.b) };
    if (op === "core.or") return { out: Boolean(inp.a) || Boolean(inp.b) };
    if (op === "core.if") return { out: inp.c ? inp.a : inp.b };
    if (op === "core.eq") return { out: sameVal(inp.a, inp.b) };
    if (op === "core.abs") return { out: Math.abs(n(inp.a)) };
    if (op === "core.min") return { out: Math.min(n(inp.a), n(inp.b)) };
    if (op === "core.max") return { out: Math.max(n(inp.a), n(inp.b)) };
    if (op === "core.floor") return { out: Math.floor(n(inp.a)) };
    if (op === "core.list2") return { out: [inp.a, inp.b] };
    if (op === "core.len") return { out: Array.isArray(inp.a) ? inp.a.length : 0 };
    if (op === "core.concat") return { out: String(inp.a ?? "") + String(inp.b ?? "") };
    return {};
  }

  function runUnit(u, inp, cfg) {
    if (!u) return { _err: "Unit not found in closure" };
    const ins = (u.ports || []).filter((p) => p.dir === "in");
    const outs = (u.ports || []).filter((p) => p.dir === "out");
    if (u.cls === "container" && u.graph) {
      const vals = {};
      const panes = u.graph.panes || {};
      const wires = u.graph.wires || [];
      for (const w of wires) {
        if (w.from[0] === "@in" && Object.prototype.hasOwnProperty.call(inp, w.from[1])) {
          vals[w.to[0] + "." + w.to[1]] = inp[w.from[1]];
        }
      }
      const pending = new Set(Object.keys(panes));
      for (let pass = 0; pass < Object.keys(panes).length + 2 && pending.size; pass++) {
        for (const occ of [...pending]) {
          const p = panes[occ], cu = units[p.unit];
          if (!cu || cu.cls === "source" || cu.cls === "delay" || cu.cls === "effect") { pending.delete(occ); continue; }
          const ci = {};
          let ready = true;
          for (const pr of (cu.ports || []).filter((x) => x.dir === "in")) {
            const w = wires.find((x) => x.to[0] === occ && x.to[1] === pr.name);
            if (!w) continue;
            const k = w.from[0] === "@in" ? null : w.from[0] + "." + w.from[1];
            const srcVal = w.from[0] === "@in" ? inp[w.from[1]] : vals[k];
            if (srcVal === undefined) { ready = false; break; }
            ci[pr.name] = srcVal;
          }
          if (!ready && pass < Object.keys(panes).length) continue;
          const res = runUnit(cu, ci, p.config);
          for (const [ok, ov] of Object.entries(res)) vals[occ + "." + ok] = ov;
          pending.delete(occ);
        }
      }
      const out = {};
      for (const w of wires) {
        if (w.to[0] === "@out") out[w.to[1]] = vals[w.from[0] + "." + w.from[1]];
      }
      return out;
    }
    const b = u.body || {};
    if (b["@"] === "prim/1") return runPrim(b.op, inp, cfg);
    if (b["@"] === "host/1" && b.lang === "council-expr/1") {
      if (ins.length === 1 && !(ins[0].name in inp)) return {};
      if (ins.length > 1 && ins.some((p) => !(p.name in inp))) return {};
      const data = ins.length === 0 ? null : ins.length === 1 ? inp[ins[0].name] : inp;
      const val = evalExpr(JSON.parse(b.src), data);
      if (outs.length === 1) return { [outs[0].name]: val };
      return val && typeof val === "object" ? val : (outs.length ? { [outs[0].name]: val } : {});
    }
    if (b["@"] === "host/1" && (b.lang === "js" || b.lang === "js/sandbox-1")) {
      const fn = new Function(b.src)();
      return fn(inp, { config: cfg }) || {};
    }
    return { _info: "This unit relies on an external door/runtime. Drag this .html onto Eidola Base or Home to run it live." };
  }

  function renderScene(v) {
    const w = Math.max(40, Math.min(800, Number(v.w) || 240));
    const h = Math.max(40, Math.min(600, Number(v.h) || 120));
    const bg = String(v.bg || "#151210");
    const list = Array.isArray(v.shapes) ? v.shapes : Array.isArray(v.items) ? v.items : [];
    const els = list.slice(0, 160).map((sh) => {
      const t = String(sh.t || sh.type || sh.k || sh.kind || "").toLowerCase();
      const sw = sh.strokeWidth ?? sh.sw;
      const attrs = (sh.fill !== undefined ? ' fill="' + esc(sh.fill) + '"' : "")
        + (sh.stroke !== undefined ? ' stroke="' + esc(sh.stroke) + '"' : "")
        + (sw !== undefined ? ' stroke-width="' + esc(sw) + '"' : "");
      if (t === "rect") return '<rect x="' + (sh.x||0) + '" y="' + (sh.y||0) + '" width="' + (sh.w||0) + '" height="' + (sh.h||0) + '" rx="' + (sh.rx||0) + '"' + attrs + '/>';
      if (t === "circle") return '<circle cx="' + (sh.cx||0) + '" cy="' + (sh.cy||0) + '" r="' + (sh.r||0) + '"' + attrs + '/>';
      if (t === "line") return '<line x1="' + (sh.x1||0) + '" y1="' + (sh.y1||0) + '" x2="' + (sh.x2||0) + '" y2="' + (sh.y2||0) + '"' + attrs + '/>';
      if (t === "path") return '<path d="' + esc(sh.d||"") + '"' + attrs + '/>';
      if (t === "text") return '<text x="' + (sh.x||0) + '" y="' + (sh.y||0) + '" font-size="' + (sh.size||12) + '" font-family="ui-monospace,monospace"' + (sh.fill ? ' fill="' + esc(sh.fill) + '"' : ' fill="#efedeb"') + '>' + esc(sh.text||"") + '</text>';
      return "";
    }).join("");
    return '<div class="val-scene"><svg viewBox="0 0 ' + w + ' ' + h + '" style="background:' + esc(bg) + '">' + els + '</svg></div>';
  }

  function renderVal(v) {
    if (v === undefined) return '<div class="out-pre" style="color:var(--ink4)">— (waiting for input)</div>';
    if (v && typeof v === "object" && v["@"] === "scene/1") return renderScene(v);
    if (v && typeof v === "object" && (v["@"] === "image" || v["@"] === "image/1") && typeof v.src === "string") {
      return '<img class="out-img" alt="" src="' + esc(v.src) + '"/>';
    }
    if (typeof v === "number") return '<div class="out-num">' + esc(Number.isInteger(v) ? v : +v.toFixed(6)) + '</div>';
    if (typeof v === "boolean") return '<div class="out-num" style="color:' + (v ? "var(--ok)" : "var(--no)") + '">' + (v ? "● true" : "○ false") + '</div>';
    if (typeof v === "string") return '<pre class="out-pre">' + esc(v) + '</pre>';
    return '<pre class="out-pre">' + esc(JSON.stringify(v, null, 2)) + '</pre>';
  }

  function parseInput(raw) {
    const s = String(raw).trim();
    if (s === "") return undefined;
    if (s === "true") return true;
    if (s === "false") return false;
    if (s === "null") return null;
    if (/^[-+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:e[-+]?\\d+)?$/i.test(s)) return Number(s);
    if ((s.startsWith("[") || s.startsWith("{")) && s.length <= 16000) {
      try { return JSON.parse(s); } catch {}
    }
    return raw;
  }

  const b = (rootUnit && rootUnit.body) || {};
  langEl.textContent = b.lang ? b.lang : (b["@"] || (rootUnit && rootUnit.cls) || "unit");
  if (b["@"] === "host/1" && b.lang === "council-expr/1") {
    exprEl.style.display = "";
    exprEl.textContent = "council-expr/1 AST · zero eval · bit-identical in TS Core & Python Oracle";
  }

  const ins = ((rootUnit && rootUnit.ports) || []).filter((p) => p.dir === "in");
  const outs = ((rootUnit && rootUnit.ports) || []).filter((p) => p.dir === "out");
  const preset = pkg.presetValues || {};
  const inValues = {};
  const inHost = document.getElementById("r-ins");
  const outHost = document.getElementById("r-outs");

  if (ins.length) {
    document.getElementById("r-in-sec").style.display = "";
    ins.forEach((p, idx) => {
      const def = Object.prototype.hasOwnProperty.call(preset, p.name)
        ? preset[p.name]
        : (p.shape === "str" ? "hello" : p.shape === "bool" ? true : (idx + 2));
      inValues[p.name] = def;
      const div = document.createElement("div");
      div.className = "field";
      const valStr = typeof def === "object" ? JSON.stringify(def) : String(def);
      div.innerHTML = '<label>' + esc(p.name) + '<span>' + esc(p.shape || "any") + '</span></label><input data-in="' + esc(p.name) + '" value="' + esc(valStr) + '"/>';
      inHost.appendChild(div);
      div.querySelector("input").addEventListener("input", (e) => {
        const parsed = parseInput(e.target.value);
        if (parsed === undefined) delete inValues[p.name];
        else inValues[p.name] = parsed;
        evalAndPaint();
      });
    });
  }

  function evalAndPaint() {
    try {
      const res = runUnit(rootUnit, inValues, rootPane ? rootPane.config : undefined) || {};
      if (res._err || res._info) {
        outHost.innerHTML = '<div class="out-card"><div class="' + (res._err ? "err" : "out-pre") + '">' + esc(res._err || res._info) + '</div></div>';
        return;
      }
      const keys = outs.length ? outs.map((p) => p.name) : Object.keys(res);
      outHost.innerHTML = keys.map((k) =>
        '<div class="out-card"><div class="out-lbl">' + esc(k) + '</div>' + renderVal(res[k]) + '</div>'
      ).join("") || '<div class="out-card"><div class="out-pre">No outputs</div></div>';
    } catch (err) {
      outHost.innerHTML = '<div class="out-card"><div class="err">' + esc(err && err.message ? err.message : err) + '</div></div>';
    }
  }

  document.getElementById("b-copy").addEventListener("click", async (e) => {
    try {
      await navigator.clipboard.writeText(rawJson);
      e.target.textContent = "Copied eidola-chip/1!";
      setTimeout(() => { e.target.textContent = "Copy eidola-chip/1 JSON"; }, 1800);
    } catch {
      prompt("Copy eidola-chip/1 JSON:", rawJson);
    }
  });

  evalAndPaint();
})();
</script>
</body>
</html>
`;
}

export function extractBazaarChipFromHtml(html: string): BazaarPackage | null {
  const s = String(html ?? "");
  if (!s || (!s.includes(BAZAAR_PAYLOAD_ID) && !s.includes("application/vnd.eidola-chip+json"))) {
    return null;
  }
  const m =
    s.match(new RegExp(`<script[^>]*id=["']${BAZAAR_PAYLOAD_ID}["'][^>]*>([\\s\\S]*?)<\\/script>`, "i")) ||
    s.match(/<script[^>]*type=["']application\/vnd\.eidola-chip\+json["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!m) return null;
  try {
    const raw = m[1].replace(/<\\\//g, "</").trim();
    const pkg = JSON.parse(raw);
    if (pkg && typeof pkg === "object" && pkg["@"] === "eidola-chip/1" && pkg.workspace?.["@"] === "workspace/1") {
      return pkg as BazaarPackage;
    }
    return null;
  } catch {
    return null;
  }
}
