// @ts-nocheck
import { outPorts, pane, port } from "../../core/src/index.js";
import { Surface, esc as esc4 } from "./kit-lib.js";
import { vetSource } from "./council-core.js";
import { compileFormulaUnit } from "./formula.js";

var VM_PRESETS = {
  projectile: {
    name: "Projectile & Energy",
    lines: [
      "mass = 70",
      "speed = 12",
      "height = 15",
      "g = 9.81",
      "kinetic = 0.5 * mass * speed^2",
      "potential = mass * g * height",
      "total = round(kinetic + potential)"
    ],
    defs: []
  },
  compound: {
    name: "Compound Growth",
    lines: [
      "principal = 10000",
      "rate = 7",
      "years = 10",
      "future = round(principal * (1 + rate / 100)^years)",
      "gain = future - principal",
      "roi = round(gain / principal * 100)"
    ],
    defs: []
  },
  pricing: {
    name: "Unit Economics",
    lines: [
      "price = 49",
      "discount = 10",
      "cost = 18",
      "units = 120",
      "net = price * (1 - discount / 100)",
      "margin = round((net - cost) / net * 100)",
      "monthly = round((net - cost) * units)"
    ],
    defs: []
  },
  symbols: {
    name: "Custom Symbols Demo",
    lines: [
      "base = 12",
      "raw = 2base + 4",
      "boosted = boost(raw)",
      "energy = boosted * π",
      "norm = round(clamp01(boosted / 60) * 100)"
    ],
    defs: [
      { name: "boost", params: ["x"], expr: "x * 1.5", note: "custom multiplier rule" },
      { name: "clamp01", params: ["v"], expr: "clamp(v, 0, 1)", note: "normalize to 0..1" }
    ]
  }
};
var VM_BUILTIN_NAMES = new Set(["sqrt", "abs", "round", "floor", "ceil", "min", "max", "sin", "cos", "tan", "log", "exp", "pow", "clamp", "lerp", "sum", "avg", "len", "PI", "E", "true", "false", "null", "Math", "Number", "String"]);
function vmNormExpr(raw) {
  let s = String(raw ?? "").trim();
  const strs = [];
  s = s.replace(/(["'])(?:\\.|(?!\1).)*\1/g, (m) => {
    const idx = strs.length;
    strs.push(m);
    return `__S${idx}__`;
  });
  s = s
    .replace(/π/g, " PI ").replace(/\bpi\b/gi, " PI ")
    .replace(/τ/g, " (2*PI) ").replace(/\btau\b/gi, " (2*PI) ")
    .replace(/φ/g, " 1.61803398875 ").replace(/\bphi\b/gi, " 1.61803398875 ")
    .replace(/√\s*\(/g, " sqrt(").replace(/√\s*([A-Za-z0-9_.]+)/g, " sqrt($1)")
    .replace(/²/g, "^2").replace(/³/g, "^3")
    .replace(/×/g, " * ").replace(/÷/g, " / ")
    .replace(/\bmultiplied\s+by\b/gi, " * ").replace(/\btimes\b/gi, " * ")
    .replace(/\bdivided\s+by\b/gi, " / ").replace(/\bover\b/gi, " / ")
    .replace(/\bpercent\s+of\b/gi, " * 0.01 * ").replace(/%\s*of\b/gi, " * 0.01 * ")
    .replace(/\bplus\b/gi, " + ").replace(/\bminus\b/gi, " - ")
    .replace(/\bsquared\b/gi, "^2").replace(/\bcubed\b/gi, "^3")
    .replace(/\bto\s+the\s+power\s+of\b/gi, "^")
    .replace(/\^/g, " ** ")
    .replace(/\bmod(?:ulo)?\b/gi, " % ")
    .replace(/\band\b/gi, " && ").replace(/\bor\b/gi, " || ").replace(/\bnot\b/gi, " !")
    .replace(/\bgreater\s+than\s+or\s+equal\s+to\b/gi, " >= ").replace(/\bat\s+least\b/gi, " >= ")
    .replace(/\bless\s+than\s+or\s+equal\s+to\b/gi, " <= ").replace(/\bat\s+most\b/gi, " <= ")
    .replace(/\bgreater\s+than\b/gi, " > ").replace(/\bless\s+than\b/gi, " < ")
    .replace(/\bequals\b/gi, " === ");
  for (let k = 0; k < 4; k++) {
    const next = s.replace(/\bif\s+([^?:()]+?(?:\([^()]*\)[^?:()]*)*?)\s+then\s+([^?:()]+?(?:\([^()]*\)[^?:()]*)*?)\s+else\s+([^),]+)/i, "(($1)?($2):($3))");
    if (next === s) break;
    s = next;
  }
  // Implicit multiplication without breaking scientific notation (1e-5) or identifiers with digits (clamp01(x))
  s = s.replace(/(?<![A-Za-z0-9_$])(\d+(?:\.\d+)?)(?!(?:e|E)[+-]?\d)([A-Za-z_(])/g, "$1 * $2");
  s = s.replace(/(\))\s*(\()/g, "$1 * $2");
  s = s.replace(/(\))\s*([A-Za-z0-9_])/g, "$1 * $2");
  return s.replace(/__S(\d+)__/g, (_, i) => strs[Number(i)]).replace(/\s+/g, " ").trim();
}
function vmSanitizeId(name) {
  const clean = String(name ?? "").trim();
  if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(clean)) return clean;
  let h = "";
  for (const ch of clean) h += ch.codePointAt(0).toString(16);
  return "_s" + (h || "x");
}
function vmExpandDefs(expr, defs, depth = 0) {
  if (depth > 4) return expr;
  let out = expr;
  for (const d of defs) {
    if (!d.name || !d.expr) continue;
    const escName = d.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (d.params && d.params.length) {
      const re = new RegExp(`(?<![\\w$])${escName}\\s*\\(([^()]*)\\)`, "g");
      out = out.replace(re, (_m, argStr) => {
        const args = argStr.split(",").map((a) => a.trim());
        let body = `(${vmNormExpr(d.expr)})`;
        d.params.forEach((p, idx) => {
          const pRe = new RegExp(`(?<![\\w$])${p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w$])`, "g");
          body = body.replace(pRe, `(${args[idx] ?? "0"})`);
        });
        return vmExpandDefs(body, defs, depth + 1);
      });
    } else {
      const re = new RegExp(`(?<![\\w$])${escName}(?![\\w$])`, "g");
      out = out.replace(re, `(${vmNormExpr(d.expr)})`);
    }
  }
  return out;
}
function evalVibeMathSheet(lines, defs, fieldValues) {
  const allDefs = defs.map((d) => ({ ...d }));
  const parsedLines = lines.map((raw, idx) => {
    const t = String(raw ?? "").trim();
    if (!t || t.startsWith("#") || t.startsWith("//")) return { idx, raw, kind: "empty" };
    const fnM = t.match(/^(?:def\s+|symbol\s+)?([^\s=()]+)\s*\(([^)]*)\)\s*:?=\s*(.+)$/);
    if (fnM) {
      const name = fnM[1].trim();
      const params = fnM[2].split(",").map((x) => x.trim()).filter(Boolean);
      const expr = fnM[3].trim();
      allDefs.push({ name, params, expr, inline: true });
      return { idx, raw, kind: "fn", name, params, expr, value: `fn(${params.join(", ")})`, err: null, deps: [] };
    }
    const asM = t.match(/^(?:symbol\s+)?([^\s=]+)\s*:?=\s*(.+)$/);
    const name = asM ? asM[1].trim() : `out${idx + 1}`;
    const exprRaw = asM ? asM[2].trim() : t;
    const isNum = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(exprRaw);
    if (isNum) {
      return { idx, raw, kind: "input", name, exprRaw, numVal: Number(exprRaw), value: Number(exprRaw), deps: [], err: null, expanded: exprRaw };
    }
    return { idx, raw, kind: "expr", name, exprRaw, value: void 0, deps: [], err: null, expanded: "" };
  });
  const env = {
    sqrt: Math.sqrt, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil,
    min: Math.min, max: Math.max, sin: Math.sin, cos: Math.cos, tan: Math.tan, log: Math.log,
    exp: Math.exp, pow: Math.pow, PI: Math.PI, E: Math.E,
    clamp: (v, lo, hi) => Math.min(hi, Math.max(lo, v)),
    lerp: (a, b, t) => a + (b - a) * t,
    sum: (a) => Array.isArray(a) ? a.reduce((s, x) => s + (typeof x === "number" ? x : 0), 0) : 0,
    avg: (a) => {
      const ns = Array.isArray(a) ? a.filter((x) => typeof x === "number") : [];
      return ns.length ? ns.reduce((s, x) => s + x, 0) / ns.length : 0;
    },
    len: (x) => x == null ? 0 : typeof x === "string" || Array.isArray(x) ? x.length : 0
  };
  const safeNames = /* @__PURE__ */ new Map();
  for (const [k, v] of Object.entries(fieldValues ?? {})) {
    const sk = vmSanitizeId(k);
    env[sk] = v;
    safeNames.set(k, sk);
  }
  const lineByName = /* @__PURE__ */ new Map();
  for (const pl of parsedLines) {
    if (pl.kind === "input" || pl.kind === "expr") {
      lineByName.set(pl.name, pl);
      safeNames.set(pl.name, vmSanitizeId(pl.name));
    }
  }
  const knownKeys = new Set([...Object.keys(fieldValues ?? {}), ...lineByName.keys()]);
  const replaceIds = (expr) => {
    let out = expr;
    for (const [orig, safe] of safeNames) {
      if (orig === safe) continue;
      const esc = orig.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      out = out.replace(new RegExp(`(?<![\\w$])${esc}(?![\\w$])`, "g"), safe);
    }
    return out;
  };
  const extractDeps = (expanded) => {
    const deps = [];
    const seen = /* @__PURE__ */ new Set();
    for (const k of knownKeys) {
      const esc = k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (new RegExp(`(?<![\\w$])${esc}(?![\\w$])`).test(expanded) && !seen.has(k)) {
        seen.add(k);
        deps.push(k);
      }
    }
    return deps;
  };
  for (const pl of parsedLines) {
    if (pl.kind === "input") env[safeNames.get(pl.name)] = pl.numVal;
    if (pl.kind === "expr") {
      pl.expanded = vmExpandDefs(vmNormExpr(pl.exprRaw), allDefs);
      pl.deps = extractDeps(pl.expanded).filter((d) => d !== pl.name);
    }
  }
  // Topological eval pass
  const state = /* @__PURE__ */ new Map();
  const evalLine = (pl) => {
    if (pl.kind !== "expr") return;
    if (state.get(pl.idx) === 2) return;
    if (state.get(pl.idx) === 1) {
      pl.err = "cyclic dependency";
      return;
    }
    state.set(pl.idx, 1);
    for (const d of pl.deps) {
      const dl = lineByName.get(d);
      if (dl) evalLine(dl);
    }
    try {
      const js = replaceIds(pl.expanded);
      const issues = vetSource(js, 1e3);
      if (issues.length) throw new Error(issues[0]);
      const keys = Object.keys(env);
      const vals = keys.map((k) => env[k]);
      const res = new Function(...keys, `return (${js});`)(...vals);
      if (typeof res === "number" && !Number.isFinite(res)) pl.err = "not finite";
      else {
        pl.value = typeof res === "number" ? Math.round(res * 1e6) / 1e6 : res;
        env[safeNames.get(pl.name)] = pl.value;
      }
    } catch (e) {
      pl.err = e?.message || "syntax error";
    }
    state.set(pl.idx, 2);
  };
  for (const pl of parsedLines) evalLine(pl);
  return { lines: parsedLines, allDefs, fieldValues: fieldValues ?? {} };
}
var VM_CSS = `
.main{flex-direction:row}
.sheet{flex:1;min-width:0;padding:16px 20px;overflow:auto;display:flex;flex-direction:column;gap:10px}
.side{width:340px;flex:0 0 auto;border-left:1px solid var(--edge);background:var(--bg1);padding:14px 16px;overflow:auto;display:flex;flex-direction:column;gap:14px}
.presets{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.vm-line{display:flex;flex-direction:column;gap:4px;border:1px solid var(--edge);border-radius:10px;padding:8px 11px;background:rgba(30,27,24,.75)}
.vm-line.hi{border-color:var(--amber);background:rgba(251,191,36,.07)}
.vm-row{display:flex;align-items:center;gap:8px}
.vm-idx{width:22px;font:10px var(--mono);color:var(--ink4);text-align:right;flex:0 0 auto}
.vm-in{flex:1;min-width:0;background:transparent;border:none;outline:none;color:var(--ink);font:14px/1.4 var(--mono);caret-color:var(--amber)}
.vm-val{font:600 13.5px var(--mono);color:#fde68a;background:rgba(251,191,36,.10);border:1px solid rgba(251,191,36,.32);border-radius:6px;padding:2px 9px;white-space:nowrap}
.vm-val.err{color:var(--no);background:rgba(251,113,133,.12);border-color:rgba(251,113,133,.4);font-size:11px}
.vm-val.fn{color:#c4b5fd;background:rgba(139,92,246,.12);border-color:rgba(167,139,250,.4)}
.vm-sub{display:flex;align-items:center;gap:10px;padding-left:30px;font:10px var(--mono);color:var(--ink4)}
.vm-sub input[type=range]{flex:1;max-width:260px;accent-color:var(--amber)}
.vm-ops{display:flex;gap:5px;flex-wrap:wrap;padding:6px 0}
.vm-ops button{font:11px var(--mono);padding:3px 8px;border-radius:6px;border:1px solid var(--edge);color:var(--ink2);background:rgba(20,18,17,.65)}
.vm-ops button:hover{color:var(--amber);border-color:var(--amber)}
.sym{display:flex;align-items:center;gap:8px;padding:5px 8px;border:1px solid var(--edge);border-radius:7px;background:rgba(20,18,17,.6);font:11.5px var(--mono);cursor:pointer;margin-bottom:5px}
.sym:hover,.sym.hi{border-color:var(--amber)}
.sym b{color:var(--amber)}.sym .sd{font-size:9.5px;color:var(--ink4);flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sym .sv{color:#fde68a}
.fgrid{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.vm-msg{font:11px var(--mono);color:var(--ok);margin-top:4px}
`;
var VibeMathSurface = class extends Surface {
  suiteId = "vibemath";
  css = VM_CSS;
  preset = "projectile";
  lines = [...VM_PRESETS.projectile.lines];
  defs = [];
  fieldBinds = [];
  highlightSym = null;
  msg = "";
  status() {
    return { ok: true, why: "" };
  }
  build(root) {
    root.innerHTML = `<div class="top"><h2>∑ VibeMath · Informal Math &amp; Symbol Piping</h2><span class="stat" id="vm-stat"></span><span class="sp"></span>
      <button id="vm-pipe" class="pri">⟿ Pipe Sheet to Field</button><button id="vm-field">◇ Field</button><button id="vm-home">⌂ Home</button></div>
    <div class="main">
      <div class="sheet">
        <div class="presets" id="vm-presets"></div>
        <div id="vm-lines"></div>
        <div class="vm-ops" id="vm-ops"></div>
        <div id="vm-msg" class="vm-msg"></div>
      </div>
      <div class="side">
        <div class="card"><h4>Live Symbols &amp; Dependencies</h4><div id="vm-syms"></div></div>
        <div class="card"><h4>Define Custom Symbol / Rule</h4>
          <div class="fgrid">
            <div><label>symbol / name</label><input id="vd-name" placeholder="e.g. boost or σ"/></div>
            <div><label>params (optional)</label><input id="vd-params" placeholder="e.g. x, k"/></div>
          </div>
          <label>definition</label><input id="vd-expr" placeholder="e.g. x * 1.5  or  1 / (1 + exp(-x))"/>
          <div class="row" style="margin-top:8px"><button class="pri sm" id="vd-add">+ define symbol</button></div>
          <div id="vm-defs" style="margin-top:8px"></div>
        </div>
        <div class="card"><h4>Pull Live Value from Field</h4>
          <div class="row"><select id="vb-occ" style="flex:1"></select><button class="sm" id="vb-bind">← bind</button></div>
          <div id="vm-binds" style="margin-top:6px"></div>
          <div class="note">Bind any Field pane output into a VibeMath symbol, or pipe your entire sheet back out as real wired Core/js-safe boxes.</div>
        </div>
      </div>
    </div>`;
    this.$("#vm-home").onclick = () => this.host.home.openSuite("home");
    this.$("#vm-field").onclick = () => this.host.nav.home();
    this.$("#vm-pipe").onclick = () => this.materializeToField();
    this.$("#vd-add").onclick = () => {
      const name = this.$("#vd-name").value.trim();
      const params = this.$("#vd-params").value.split(",").map((s) => s.trim()).filter(Boolean);
      const expr = this.$("#vd-expr").value.trim();
      if (!name || !expr) return;
      this.defs = [...this.defs.filter((d) => d.name !== name), { name, params, expr }];
      this.$("#vd-name").value = "";
      this.$("#vd-params").value = "";
      this.$("#vd-expr").value = "";
      this.msg = `defined ${name}${params.length ? `(${params.join(", ")})` : ""} = ${expr}`;
      this.update();
    };
    this.$("#vb-bind").onclick = () => {
      const sel = this.$("#vb-occ").value;
      if (!sel) return;
      const [occ, port] = sel.split(".");
      const sym = (window.eidola?.nameOf(occ) || occ).replace(/\s+/g, "_");
      this.fieldBinds = [...this.fieldBinds.filter((b) => b.sym !== sym), { sym, occ, port }];
      this.msg = `bound ${sym} ← ${occ}.${port}`;
      this.update();
    };
    root.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.preset) {
        const p = VM_PRESETS[b.dataset.preset];
        if (!p) return;
        this.preset = b.dataset.preset;
        this.lines = [...p.lines];
        this.defs = p.defs.map((d) => ({ ...d }));
        this.msg = `loaded ${p.name}`;
        this.update();
        return;
      }
      if (b.dataset.op) {
        if (b.dataset.op === "add") this.lines.push("");
        else {
          const i = Math.max(0, this.lines.length - 1);
          this.lines[i] = (this.lines[i] ? this.lines[i] + " " : "") + b.dataset.op;
        }
        this.update();
        return;
      }
      if (b.dataset.rmline !== void 0) {
        this.lines.splice(Number(b.dataset.rmline), 1);
        if (!this.lines.length) this.lines.push("");
        this.update();
        return;
      }
      if (b.dataset.rmdef) {
        this.defs = this.defs.filter((d) => d.name !== b.dataset.rmdef);
        this.update();
        return;
      }
      if (b.dataset.rmbind) {
        this.fieldBinds = this.fieldBinds.filter((x) => x.sym !== b.dataset.rmbind);
        this.update();
        return;
      }
      if (b.dataset.pipel !== void 0) {
        this.materializeToField(Number(b.dataset.pipel));
        return;
      }
    });
    root.addEventListener("click", (e) => {
      const sy = e.target.closest("[data-hsym]");
      if (sy) {
        this.highlightSym = this.highlightSym === sy.dataset.hsym ? null : sy.dataset.hsym;
        this.update();
      }
    });
  }
  readFieldValues() {
    const vals = {};
    const ed = window.eidola;
    if (!ed) return vals;
    for (const b of this.fieldBinds) {
      const v = ed.outValue(b.occ, b.port);
      if (v !== void 0) vals[b.sym] = v;
    }
    return vals;
  }
  materializeToField(onlyIdx) {
    const ed = window.eidola;
    if (!ed) return;
    const ev = evalVibeMathSheet(this.lines, this.defs, this.readFieldValues());
    const keep = onlyIdx === void 0 ? ev.lines.filter((l) => l.kind === "input" || l.kind === "expr") : (() => {
      const target = ev.lines[onlyIdx];
      if (!target) return [];
      const need = /* @__PURE__ */ new Set([target.name]);
      const queue = [target];
      while (queue.length) {
        const cur = queue.pop();
        for (const d of cur.deps ?? []) {
          if (need.has(d)) continue;
          need.add(d);
          const found = ev.lines.find((l) => l.name === d);
          if (found) queue.push(found);
        }
      }
      return ev.lines.filter((l) => (l.kind === "input" || l.kind === "expr") && need.has(l.name));
    })();
    if (!keep.length) return;
    ed.switchView("free");
    const created = /* @__PURE__ */ new Map();
    ed.batch(() => {
      keep.forEach((l, i) => {
        if (l.kind === "input") {
          const occ = ed.source("number", l.numVal, { x: 40, y: 80 + i * 96, zone: "ground" });
          if (occ) {
            ed.present.label[ed.pathOf(occ)] = l.name;
            created.set(l.name, occ);
          }
        } else {
          const safeDeps = l.deps.map((d) => vmSanitizeId(d));
          let expr = l.expanded;
          l.deps.forEach((d, di) => {
            if (d !== safeDeps[di]) expr = expr.replace(new RegExp(`(?<![\\w$])${d.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w$])`, "g"), safeDeps[di]);
          });
          try {
            const unit = compileFormulaUnit(expr, safeDeps);
            const uid = ed.store.putUnit(unit);
            ed.present.unitLabel[uid] = "formula";
            ed.pendingSize = { w: 236, h: 120 };
            const occ = ed.addPane(uid, "formula", { x: 320, y: 80 + i * 130, zone: "ground" });
            if (occ) {
              ed.present.label[ed.pathOf(occ)] = l.name;
              created.set(l.name, occ);
              l.deps.forEach((d, di) => {
                const src = created.get(d);
                if (src) ed.connect([src, "out"], [occ, safeDeps[di]]);
                else {
                  const b = this.fieldBinds.find((x) => x.sym === d);
                  if (b) ed.connect([b.occ, b.port], [occ, safeDeps[di]]);
                }
              });
            }
          } catch {
          }
        }
      });
    });
    ed.tidyDag([...created.values()]);
    ed.safeTick();
    ed.render();
    ed.touch();
    ed.say(`piped ${created.size} VibeMath pane${created.size === 1 ? "" : "s"} to the Field (1 undoable step)`, "ok");
  }
  update() {
    if (!this.sh) return;
    const ev = evalVibeMathSheet(this.lines, this.defs, this.readFieldValues());
    const activeDefs = ev.allDefs;
    const okCount = ev.lines.filter((l) => (l.kind === "input" || l.kind === "expr") && !l.err).length;
    const errCount = ev.lines.filter((l) => l.err).length;
    this.$("#vm-stat").textContent = `${okCount} live · ${activeDefs.length} custom symbol${activeDefs.length === 1 ? "" : "s"}${errCount ? ` · ${errCount} error` : ""}`;
    this.$("#vm-presets").innerHTML = Object.entries(VM_PRESETS).map(([k, p]) => `<button class="sm${this.preset === k ? " pri" : ""}" data-preset="${k}">${esc4(p.name)}</button>`).join("");
    const hiDeps = new Set();
    if (this.highlightSym) {
      hiDeps.add(this.highlightSym);
      const target = ev.lines.find((l) => l.name === this.highlightSym);
      for (const d of target?.deps ?? []) hiDeps.add(d);
    }
    this.$("#vm-lines").innerHTML = ev.lines.map((l, i) => {
      const hi = l.name && hiDeps.has(l.name) ? " hi" : "";
      const valHtml = l.kind === "empty" ? "" : l.kind === "fn" ? `<span class="vm-val fn">${esc4(l.value)}</span>` : l.err ? `<span class="vm-val err">⚠ ${esc4(l.err)}</span>` : `<span class="vm-val">= ${esc4(String(l.value))}</span>`;
      const sliderMax = l.kind === "input" ? Math.max(100, Math.ceil(Math.abs(l.numVal) * 2.5)) : 100;
      const sliderMin = l.kind === "input" && l.numVal < 0 ? Math.floor(l.numVal * 2) : 0;
      const sliderStep = l.kind === "input" && Math.abs(l.numVal) < 20 && !Number.isInteger(l.numVal) ? "0.1" : "1";
      return `<div class="vm-line${hi}">
        <div class="vm-row"><span class="vm-idx">${i + 1}</span><input class="vm-in" data-li="${i}" value="${esc4(l.raw)}" placeholder="e.g. x = 10  or  y = 2x + 5  or  def f(a) = a * 1.5" spellcheck="false"/>${valHtml}<button class="sm" data-pipel="${i}" title="Pipe this line &amp; its dependencies to the Field">⟿</button><button class="sm" data-rmline="${i}" title="Remove line">✕</button></div>
        ${l.kind === "input" ? `<div class="vm-sub"><input type="range" data-sl="${i}" min="${sliderMin}" max="${sliderMax}" step="${sliderStep}" value="${l.numVal}"/><span>${esc4(l.name)} = ${l.numVal}</span></div>` : l.kind === "expr" && l.deps.length ? `<div class="vm-sub"><span>depends on: ${esc4(l.deps.join(", "))}</span></div>` : ""}
      </div>`;
    }).join("");
    this.sh.querySelectorAll(".vm-in").forEach((inp) => {
      inp.oninput = () => {
        this.lines[Number(inp.dataset.li)] = inp.value;
        const pos = inp.selectionStart;
        const idx = Number(inp.dataset.li);
        this.update();
        const nxt = this.sh.querySelector(`.vm-in[data-li="${idx}"]`);
        if (nxt) {
          nxt.focus();
          nxt.setSelectionRange(pos, pos);
        }
      };
      inp.onkeydown = (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          const idx = Number(inp.dataset.li) + 1;
          this.lines.splice(idx, 0, "");
          this.update();
          this.sh.querySelector(`.vm-in[data-li="${idx}"]`)?.focus();
        }
      };
    });
    this.sh.querySelectorAll("[data-sl]").forEach((sl) => {
      sl.oninput = () => {
        const i = Number(sl.dataset.sl);
        const l = ev.lines[i];
        if (l && l.kind === "input") {
          this.lines[i] = `${l.name} = ${sl.value}`;
          this.update();
        }
      };
    });
    this.$("#vm-ops").innerHTML = [["add", "+ add line"], ["π", "π"], ["√()", "√()"], ["^2", "^2"], ["times", "times"], ["percent of", "percent of"], ["if x > 0 then x else 0", "if/then/else"], ["def f(x) = x * 2", "def f(x)"]].map(([v, lbl]) => `<button data-op="${esc4(v)}">${esc4(lbl)}</button>`).join("");
    this.$("#vm-msg").textContent = this.msg;
    this.$("#vm-syms").innerHTML = ev.lines.filter((l) => l.kind === "input" || l.kind === "expr").map((l) => `<div class="sym${this.highlightSym === l.name ? " hi" : ""}" data-hsym="${esc4(l.name)}"><b>${esc4(l.name)}</b><span class="sd">${l.deps.length ? "← " + esc4(l.deps.join(", ")) : l.kind}</span><span class="sv">${l.err ? "err" : esc4(String(l.value))}</span></div>`).join("") || `<div class="note">No symbols yet.</div>`;
    this.$("#vm-defs").innerHTML = this.defs.map((d) => `<div class="sym"><b>${esc4(d.name)}${d.params?.length ? `(${esc4(d.params.join(","))})` : ""}</b><span class="sd">= ${esc4(d.expr)}</span><button class="sm" data-rmdef="${esc4(d.name)}">✕</button></div>`).join("") || `<div class="note">No custom symbols yet. Try <code>boost(x) = x * 1.5</code>.</div>`;
    const ed = window.eidola;
    const paneOpts = ed ? Object.keys(ed.rootGraph().panes).flatMap((o) => {
      const u = ed.store.unit(ed.rootGraph().panes[o].unit);
      return outPorts(u).map((p) => `<option value="${esc4(o + "." + p.name)}">${esc4(ed.nameOf(o))}.${esc4(p.name)}</option>`);
    }).join("") : "";
    this.$("#vb-occ").innerHTML = paneOpts || `<option value="">(no panes on field yet)</option>`;
    this.$("#vm-binds").innerHTML = this.fieldBinds.map((b) => `<div class="sym"><b>${esc4(b.sym)}</b><span class="sd">← ${esc4(b.occ)}.${esc4(b.port)}</span><button class="sm" data-rmbind="${esc4(b.sym)}">✕</button></div>`).join("");
  }
};
export const vibemathSuite = {
  id: "vibemath",
  name: "VibeMath",
  tab: "vibemath",
  glyph: "∑",
  blurb: "Informal math scratchpad with implicit multiplication, custom user-defined symbols/functions, live sliders, Field bindings, and 1-click DAG piping onto the Eidola Field.",
  installed: () => true,
  chipPath: () => null,
  install: () => [],
  attach: (host) => new VibeMathSurface(host)
};

export const vibeMathSuite = vibemathSuite;

