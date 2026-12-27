// Studio Suite (`✦ studio`) — Rescued & Unified from `eidola-studio-0.3` (`workshop.py` + `studio.py` + `inspect-client.js`).
//
// Two orthogonal self-authoring wings inside the single-room Head:
//   1. Pure `council-expr/1` + Mandatory Example Gate: build cross-core bit-identical pure units
//      (with `map`, `filter`, `call` to declared room units, and 2,048-step total termination)
//      that CANNOT be declared unless 100% of canonical `{input, expected}` examples pass.
//   2. Gauge & Theme Revision Studio + `window.EidolaWorkshop.inspect($0)`: parent-linked
//      immutable presentation snapshots (CSSOM overrides, zero graph-hash movement under Law 8),
//      live element picker, and unbrickable 1-click Revert to Shipped.

import {
  ExprAst, ExprExample, Value, exprDefinition, pane, parseStrictExprJson,
  primUnit, validateExpr, verifyExprExamples,
} from "../../core/src/index.js";
import { Suite, SuiteHost, SuiteInstance } from "./suite.js";
import { Surface, esc } from "./kit-lib.js";

interface GaugeTokens {
  bg: string;
  panel: string;
  amber: string;
  ok: string;
  radius: string;
}

interface StudioRevision {
  id: string;
  parent: string | null;
  note: string;
  preset: string;
  tokens: GaugeTokens;
  createdAt: string;
}

const SHIPPED_TOKENS: GaugeTokens = {
  bg: "#1f1d1b",
  panel: "#292523",
  amber: "#f5b83d",
  ok: "#62c49a",
  radius: "10px",
};

const THEME_PRESETS: Record<string, { label: string; blurb: string; tokens: GaugeTokens }> = {
  shipped: {
    label: "Warm Stone (Shipped)",
    blurb: "ADLON-inspired warm dark stone and amber — the canonical Eidola Horizon room.",
    tokens: { ...SHIPPED_TOKENS },
  },
  graphmap: {
    label: "Graphmap Cartographic (Aug '26)",
    blurb: "Original Aug 2026 ocean slate + terracotta border amber (#44515B / #D57A32).",
    tokens: { bg: "#1c2429", panel: "#263138", amber: "#e0853d", ok: "#6fd1a8", radius: "8px" },
  },
  obsidian: {
    label: "Midnight Obsidian",
    blurb: "High-contrast deep obsidian studio with crisp gold & emerald signal accents.",
    tokens: { bg: "#111215", panel: "#191b20", amber: "#fbbf24", ok: "#34d399", radius: "12px" },
  },
  blueprint: {
    label: "Indigo Liminal Blueprint",
    blurb: "Cool drafting slate tuned for long chip-architecture and Studio sessions.",
    tokens: { bg: "#151824", panel: "#1e2233", amber: "#eab308", ok: "#38bdf8", radius: "6px" },
  },
};

const EXPR_TEMPLATES: Array<{
  id: string;
  name: string;
  blurb: string;
  sampleIn: Value;
  ast: ExprAst;
  examples: ExprExample[];
}> = [
  {
    id: "filter-scale",
    name: "Filter > 2 & Scale (2x + 1)",
    blurb: "Pure list pipeline using filter + map with zero JS eval — bit-identical in TS Core & Python Oracle.",
    sampleIn: [1, 2, 4, 7, 10],
    ast: {
      op: "map",
      from: {
        op: "filter",
        from: { op: "input" },
        body: { op: "gt", args: [{ op: "item" }, { op: "literal", value: 2 }] },
      },
      body: {
        op: "add",
        args: [
          { op: "mul", args: [{ op: "item" }, { op: "literal", value: 2 }] },
          { op: "literal", value: 1 },
        ],
      },
    },
    examples: [
      { input: [1, 2, 4, 7, 10], expected: [9, 15, 21] },
      { input: [0, 2], expected: [] },
    ],
  },
  {
    id: "sum-count",
    name: "Total, Count & Mean Guard",
    blurb: "Studio 0.3 classic: builds a structured summary map {sum, count, nonEmpty} from any number list.",
    sampleIn: [2, 3, 5, 10],
    ast: {
      op: "object",
      fields: {
        sum: { op: "sum", from: { op: "input" } },
        count: { op: "len", from: { op: "input" } },
        mean: {
          op: "if",
          test: { op: "gt", args: [{ op: "len", from: { op: "input" } }, { op: "literal", value: 0 }] },
          then: { op: "div", args: [{ op: "sum", from: { op: "input" } }, { op: "len", from: { op: "input" } }] },
          else: { op: "literal", value: 0 },
        },
      },
    },
    examples: [
      { input: [2, 3, 5, 10], expected: { count: 4, mean: 5, sum: 20 } },
      { input: [], expected: { count: 0, mean: 0, sum: 0 } },
    ],
  },
  {
    id: "clean-lines",
    name: "Clean, Dedupe & Sort Lines",
    blurb: "Splits text into lines, trims & lowercases each item, filters non-empty, deduplicates by CVE-1, and sorts.",
    sampleIn: "  Amber \nstone\namber\n  Horizon  ",
    ast: {
      op: "sort",
      from: {
        op: "unique",
        from: {
          op: "filter",
          from: {
            op: "map",
            from: { op: "lines", from: { op: "input" } },
            body: { op: "lower", from: { op: "strip", from: { op: "item" } } },
          },
          body: { op: "gt", args: [{ op: "len", from: { op: "item" } }, { op: "literal", value: 0 }] },
        },
      },
    },
    examples: [
      { input: "  Amber \nstone\namber\n  Horizon  ", expected: ["amber", "horizon", "stone"] },
    ],
  },
];

const REV_KEY = "eidola/studio/revisions/1";
const ACT_KEY = "eidola/studio/active/1";

function safeHexColor(v: string, fallback: string): string {
  return /^#[0-9a-fA-F]{3,8}$/.test((v || "").trim()) ? v.trim() : fallback;
}

function safeRadius(v: string, fallback: string): string {
  return /^\d{1,2}px$/.test((v || "").trim()) ? v.trim() : fallback;
}

function loadRevisions(): { active: string; revisions: StudioRevision[] } {
  const base: StudioRevision = {
    id: "shipped",
    parent: null,
    note: "Shipped v0.5-ag stone & amber baseline",
    preset: "shipped",
    tokens: { ...SHIPPED_TOKENS },
    createdAt: "baseline",
  };
  try {
    const raw = localStorage.getItem(REV_KEY);
    const act = localStorage.getItem(ACT_KEY) || "shipped";
    const parsed = raw ? (JSON.parse(raw) as StudioRevision[]) : [];
    const list = [base, ...parsed.filter((r) => r && r.id && r.id !== "shipped")];
    const validActive = list.some((r) => r.id === act) ? act : "shipped";
    return { active: validActive, revisions: list };
  } catch {
    return { active: "shipped", revisions: [base] };
  }
}

function applyGaugeTokensToDocument(t: GaugeTokens): void {
  if (typeof document === "undefined") return;
  let styleEl = document.getElementById("eidola-studio-gauge") as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = "eidola-studio-gauge";
    document.head.appendChild(styleEl);
  }
  const bg = safeHexColor(t.bg, SHIPPED_TOKENS.bg);
  const panel = safeHexColor(t.panel, SHIPPED_TOKENS.panel);
  const amber = safeHexColor(t.amber, SHIPPED_TOKENS.amber);
  const ok = safeHexColor(t.ok, SHIPPED_TOKENS.ok);
  const radius = safeRadius(t.radius, SHIPPED_TOKENS.radius);
  if (
    bg === SHIPPED_TOKENS.bg && panel === SHIPPED_TOKENS.panel &&
    amber === SHIPPED_TOKENS.amber && ok === SHIPPED_TOKENS.ok && radius === SHIPPED_TOKENS.radius
  ) {
    styleEl.textContent = "";
    return;
  }
  // Safe CSSOM-grade variable override: presentation only (Law 8 — zero graph hash movement).
  styleEl.textContent = `:root { --bg: ${bg} !important; --bg2: ${panel} !important; --panel: ${panel} !important; --amber: ${amber} !important; --ok: ${ok} !important; } .pane { border-radius: ${radius} !important; }`;
}

export function bootStudioGaugeAndInspector(onInspect?: (info: Record<string, unknown>) => void): void {
  if (typeof window === "undefined") return;
  const st = loadRevisions();
  const cur = st.revisions.find((r) => r.id === st.active) || st.revisions[0];
  applyGaugeTokensToDocument(cur.tokens);

  // Rescued from eidola-studio-0.3 `inspect-client.js`: Chrome DevTools `EidolaWorkshop.inspect($0)`
  // Captures ONLY tag, selector, occurrence attribute, and allowlisted CSS properties — never values or secrets.
  const ALLOWED_PROPS = [
    "color", "background-color", "font-size", "font-weight", "border-radius",
    "border-color", "padding", "gap", "opacity",
  ];
  const describeElement = (el: Element | null) => {
    if (!el || !(el instanceof HTMLElement)) throw new Error("Pass a visible HTMLElement (e.g. EidolaWorkshop.inspect($0))");
    if (/^(INPUT|TEXTAREA|SELECT)$/i.test(el.tagName) || el.closest("[data-private]")) {
      throw new Error("Form inputs and private controls are excluded by Studio's privacy boundary");
    }
    const cs = window.getComputedStyle(el);
    const styles: Record<string, string> = {};
    for (const k of ALLOWED_PROPS) styles[k] = cs.getPropertyValue(k);
    const occ = (el.closest("[data-occ]") as HTMLElement | null)?.dataset.occ || null;
    const selector = el.id ? `#${el.id}` : `${el.tagName.toLowerCase()}${el.className ? "." + String(el.className).trim().split(/\s+/).slice(0, 2).join(".") : ""}`;
    const info = { selector, tag: el.tagName.toLowerCase(), occ, styles };
    (window as unknown as Record<string, unknown>).__lastInspected = info;
    onInspect?.(info);
    return info;
  };

  (window as unknown as Record<string, unknown>).EidolaWorkshop = {
    inspect: describeElement,
    revertToShipped: () => {
      localStorage.setItem(ACT_KEY, "shipped");
      applyGaugeTokensToDocument(SHIPPED_TOKENS);
      return "reverted to shipped baseline";
    },
  };
}

class StudioSurface extends Surface implements SuiteInstance {
  readonly suiteId = "studio";
  private rootEl: HTMLElement | null = null;
  private tab: "expr" | "gauge" = "expr";
  private unitName = EXPR_TEMPLATES[0].name;
  private sampleText = JSON.stringify(EXPR_TEMPLATES[0].sampleIn);
  private exprText = JSON.stringify(EXPR_TEMPLATES[0].ast, null, 2);
  private examplesText = JSON.stringify(EXPR_TEMPLATES[0].examples, null, 2);
  private gateMsg = "";
  private gateOk: boolean | null = null;
  private draftTokens: GaugeTokens = { ...SHIPPED_TOKENS };
  private draftPreset = "shipped";
  private revNote = "";
  private inspected: Record<string, unknown> | null = null;

  constructor(host: SuiteHost) {
    super(host);
    const st = loadRevisions();
    const cur = st.revisions.find((r) => r.id === st.active) || st.revisions[0];
    this.draftTokens = { ...cur.tokens };
    this.draftPreset = cur.preset;
    this.css = `
      .st-wrap { display:flex; flex-direction:column; gap:14px; }
      .st-tabs { display:flex; gap:8px; flex-wrap:wrap; align-items:center; }
      .st-tab { font:600 11.5px var(--mono); padding:7px 14px; border-radius:8px; border:1px solid var(--line); background:#181614; color:var(--ink2); cursor:pointer; }
      .st-tab.on { border-color:var(--amber); color:var(--amber); background:rgba(245,184,61,.12); }
      .st-grid { display:grid; grid-template-columns:1.15fr .85fr; gap:14px; align-items:start; }
      @media (max-width: 900px) { .st-grid { grid-template-columns:1fr; } }
      .st-presets { display:flex; gap:6px; flex-wrap:wrap; margin-bottom:8px; }
      .st-chip { font:11px var(--mono); padding:4px 9px; border-radius:999px; border:1px solid var(--line); background:#171513; color:var(--ink2); cursor:pointer; }
      .st-chip:hover, .st-chip.on { border-color:var(--amber); color:var(--amber); }
      .st-code { width:100%; font:11.5px/1.45 var(--mono); background:#141210; color:var(--ink); border:1px solid var(--line); border-radius:8px; padding:9px 10px; resize:vertical; }
      .st-gate { padding:10px 12px; border-radius:8px; font:11.5px/1.5 var(--mono); border:1px solid var(--line); background:#151311; white-space:pre-wrap; }
      .st-gate.ok { border-color:rgba(98,196,154,.5); color:#8ce2be; }
      .st-gate.no { border-color:rgba(239,107,115,.5); color:#fca5a5; }
      .st-rev { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:7px 10px; border-radius:7px; border:1px solid var(--line); background:#161412; margin-top:6px; font:11px var(--mono); }
      .st-rev.on { border-color:var(--amber); background:rgba(245,184,61,.08); }
      .st-swatches { display:grid; grid-template-columns:repeat(auto-fit,minmax(130px,1fr)); gap:8px; margin:8px 0; }
      .st-sw { display:flex; flex-direction:column; gap:4px; font:10.5px var(--mono); color:var(--ink3); }
      .st-sw input[type="color"] { width:100%; height:32px; border:1px solid var(--line); border-radius:6px; background:#141210; cursor:pointer; }
    `;
  }

  status(): { ok: boolean; why: string } {
    return { ok: true, why: "Pure council-expr/1 example gate & Gauge Studio ready" };
  }

  protected build(root: HTMLElement): void {
    this.rootEl = root;
    bootStudioGaugeAndInspector((info) => {
      this.inspected = info;
      this.paint();
    });
    this.paint();
  }

  protected update(): void {
    const last = (window as unknown as Record<string, unknown>).__lastInspected as Record<string, unknown> | undefined;
    if (last && last !== this.inspected) {
      this.inspected = last;
      this.paint();
    }
  }

  private declaredExprUnits(): Array<{ id: string; label: string }> {
    const out: Array<{ id: string; label: string }> = [];
    for (const id of this.host.store.persist.unitIds()) {
      const u = this.host.store.persist.getUnit(id);
      if (u?.body?.["@"] === "host/1" && u.body.lang === "council-expr/1") {
        out.push({ id, label: id.slice(0, 17) + "…" });
      }
    }
    return out;
  }

  private runGate(): { ast: ExprAst; examples: ExprExample[]; sample: Value; id: string } | null {
    try {
      const ast = parseStrictExprJson(this.exprText);
      const examples = JSON.parse(this.examplesText) as ExprExample[];
      const sample = JSON.parse(this.sampleText) as Value;
      const summary = validateExpr(ast);
      const res = verifyExprExamples(ast, examples);
      const def = exprDefinition(ast);
      const lines = res.results.map((r, idx) =>
        r.ok
          ? `  ✓ case #${idx + 1}: expected ${JSON.stringify(examples[idx].expected)} == got ${JSON.stringify(r.got)} (${r.steps} steps)`
          : `  ✕ case #${idx + 1}: ${r.error ? r.error : `expected ${JSON.stringify(examples[idx].expected)}, got ${JSON.stringify(r.got)}`}`,
      );
      this.gateOk = res.ok;
      this.gateMsg =
        `${res.ok ? "✓ GATE PASSED" : "✕ GATE REFUSED"} · ${summary.nodes}/64 AST nodes · ${res.totalSteps}/2048 steps · 0 powers\n` +
        `  unit id: ${def.id}\n` +
        `  cross-core: runnable in TypeScript @eidola/core & Python oracle/\n` +
        lines.join("\n");
      return res.ok ? { ast, examples, sample, id: def.id } : null;
    } catch (e) {
      this.gateOk = false;
      this.gateMsg = `✕ REFUSED: ${(e as Error).message}`;
      return null;
    }
  }

  private declareAndPlace(): void {
    const checked = this.runGate();
    if (!checked) {
      this.paint();
      this.host.say("Studio gate refused declaration — fix failing examples first", "no");
      return;
    }
    const def = exprDefinition(checked.ast);
    const uid = this.host.store.putUnit(def.unit);
    const cid = this.host.store.putUnit(primUnit("core.const"));
    const cleanName = (this.unitName || "expr").trim() || "expr";
    const placed = this.host.install({
      panes: {
        src: { pane: pane(cid, { config: checked.sample }), kind: "op", label: `${cleanName} input`, w: 204, h: 114 },
        fn: { pane: pane(uid), kind: "op", label: cleanName, w: 224, h: 124 },
      },
      wires: [[["src", "out"], ["fn", "data"]]],
    }, `declared council-expr/1 ${cleanName}`);
    if (placed) {
      const ed = (window as unknown as { eidola?: { tidyDag?: (xs: string[]) => void; switchView?: (v: string) => void } }).eidola;
      ed?.tidyDag?.(Object.values(placed));
      this.host.say(`Declared ${cleanName} (${uid.slice(0, 14)}…) — all examples passed, wired on Field!`, "ok");
      ed?.switchView?.("free");
      return;
    }
    this.paint();
  }

  private pickElementOnScreen(): void {
    this.host.say("Click any Eidola UI element to inspect its presentation tokens (Esc to cancel)", "ok");
    const onClick = (ev: MouseEvent) => {
      ev.preventDefault();
      ev.stopPropagation();
      cleanup();
      try {
        const ws = (window as unknown as { EidolaWorkshop?: { inspect: (el: Element | null) => Record<string, unknown> } }).EidolaWorkshop;
        const info = ws?.inspect(ev.target as Element);
        if (info) {
          this.inspected = info;
          this.paint();
          this.host.say(`Inspected <${String(info.tag)}> (${String(info.selector)}) — zero private values read`, "ok");
        }
      } catch (e) {
        this.host.say((e as Error).message, "no");
      }
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") cleanup();
    };
    const cleanup = () => {
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("keydown", onKey, true);
    };
    setTimeout(() => {
      window.addEventListener("click", onClick, true);
      window.addEventListener("keydown", onKey, true);
    }, 40);
  }

  private paint(): void {
    if (!this.gateMsg) this.runGate();
    const declared = this.declaredExprUnits();
    const st = loadRevisions();
    const hashBefore = (window as unknown as { eidola?: { graphHashNow?: () => string } }).eidola?.graphHashNow?.() ?? "—";

    this.rootEl!.innerHTML = `<div class="st-wrap">
      <div class="bar">
        <div>
          <div style="font:600 15px var(--mono);color:var(--amber)">✦ Eidola Studio · Pure Expression Gate &amp; Gauge Workshop</div>
          <div class="dim" style="font-size:12px">Rescued from Studio 0.3 &amp; unified natively: mandatory example-gated <code>council-expr/1</code> units + parent-linked Gauge revisions (Law 8).</div>
        </div>
        <div class="st-tabs">
          <button class="st-tab ${this.tab === "expr" ? "on" : ""}" data-tab="expr">1. council-expr/1 &amp; Example Gate</button>
          <button class="st-tab ${this.tab === "gauge" ? "on" : ""}" data-tab="gauge">2. Gauge &amp; Theme Revisions</button>
        </div>
      </div>

      ${this.tab === "expr" ? `
        <div class="st-grid">
          <div class="card">
            <h4>Pure Expression AST (<code>lang: "council-expr/1"</code>)</h4>
            <div class="st-presets">
              ${EXPR_TEMPLATES.map((t) => `<button class="st-chip" data-tpl="${esc(t.id)}" title="${esc(t.blurb)}">${esc(t.name)}</button>`).join("")}
            </div>
            <div class="row" style="gap:8px;margin-bottom:8px">
              <div style="flex:1"><label>Unit label (gauge)</label><input id="st-uname" value="${esc(this.unitName)}" style="width:100%"/></div>
              <div style="flex:1"><label>Sample data input (JSON)</label><input id="st-sample" value="${esc(this.sampleText)}" style="width:100%;font-family:var(--mono)"/></div>
            </div>
            <label>Canonical Expression JSON (ops: input, item, literal, get, add, sub, mul, div, min, max, sum, len, concat, join, lines, lower, strip, unique, sort, contains, eq, gt, if, map, filter, object, call)</label>
            <textarea class="st-code" id="st-ast" rows="12" spellcheck="false">${esc(this.exprText)}</textarea>
          </div>

          <div class="card">
            <h4>Mandatory Verification Examples (Review the Seam, Not the Code)</h4>
            <div class="note" style="margin-bottom:8px">Every <code>{input, expected}</code> pair is checked under canonical CVE-1 <code>sameValue</code> equality (<code>10 == 10.0</code>, key-order invariant). A failing example blocks declaration.</div>
            <textarea class="st-code" id="st-ex" rows="6" spellcheck="false">${esc(this.examplesText)}</textarea>
            <div class="row" style="margin:10px 0;gap:8px;flex-wrap:wrap">
              <button id="st-verify">▶ Verify Examples</button>
              <button id="st-declare" class="pri" ${this.gateOk ? "" : "disabled"}>✓ Declare &amp; Place on Field</button>
            </div>
            <div class="st-gate ${this.gateOk ? "ok" : "no"}">${esc(this.gateMsg)}</div>
            <div style="margin-top:10px">
              <label>Declared <code>council-expr/1</code> units in this room (callable via <code>{"op":"call","unit":"unit:...","input":...}</code>)</label>
              <div class="note">${declared.length ? declared.map((u) => `<div><code>${esc(u.id)}</code></div>`).join("") : "None declared yet — click Declare &amp; Place above to mint your first cross-core unit."}</div>
            </div>
          </div>
        </div>
      ` : `
        <div class="st-grid">
          <div class="card">
            <h4>Room Gauge &amp; Palette Tokens (Law 8 · Graph Hash Stays Still: <code>${esc(hashBefore.slice(0, 12))}</code>)</h4>
            <div class="st-presets">
              ${Object.entries(THEME_PRESETS).map(([k, v]) => `<button class="st-chip ${this.draftPreset === k ? "on" : ""}" data-theme="${esc(k)}" title="${esc(v.blurb)}">${esc(v.label)}</button>`).join("")}
            </div>
            <div class="st-swatches">
              <label class="st-sw"><span>--bg (${esc(this.draftTokens.bg)})</span><input type="color" data-tok="bg" value="${esc(this.draftTokens.bg)}"/></label>
              <label class="st-sw"><span>--panel (${esc(this.draftTokens.panel)})</span><input type="color" data-tok="panel" value="${esc(this.draftTokens.panel)}"/></label>
              <label class="st-sw"><span>--amber (${esc(this.draftTokens.amber)})</span><input type="color" data-tok="amber" value="${esc(this.draftTokens.amber)}"/></label>
              <label class="st-sw"><span>--ok (${esc(this.draftTokens.ok)})</span><input type="color" data-tok="ok" value="${esc(this.draftTokens.ok)}"/></label>
            </div>
            <div class="row" style="gap:8px;margin-top:8px">
              <input id="st-note" placeholder="Revision note (e.g. Cartographic slate night mode)" value="${esc(this.revNote)}" style="flex:1"/>
              <button id="st-preview">Preview Live</button>
              <button id="st-saverev" class="pri">Save &amp; Activate Revision</button>
            </div>
            <div class="row" style="gap:8px;margin-top:10px">
              <button id="st-pick">🎯 Pick Element on Screen</button>
              <button id="st-revert">⟲ Revert to Shipped Baseline</button>
            </div>
            ${this.inspected ? `<pre class="st-gate ok" style="margin-top:10px">Inspected (privacy-filtered · zero values/secrets):\n${esc(JSON.stringify(this.inspected, null, 2))}</pre>` : `<div class="note" style="margin-top:10px">DevTools bridge active: run <code>EidolaWorkshop.inspect($0)</code> or <code>EidolaWorkshop.revertToShipped()</code> from the console anytime.</div>`}
          </div>

          <div class="card">
            <h4>Immutable Gauge Revision Ledger (<code>parent → draft</code>)</h4>
            <div class="note" style="margin-bottom:8px">Drafts never overwrite shipped defaults. Switching revisions updates CSSOM presentation only — your room's Merkle graph hash never moves.</div>
            ${st.revisions.map((r) => `
              <div class="st-rev ${st.active === r.id ? "on" : ""}">
                <div>
                  <b style="color:${st.active === r.id ? "var(--amber)" : "var(--ink)"}">${esc(r.id)}</b>
                  ${r.parent ? `<span class="dim"> ← ${esc(r.parent)}</span>` : ""}
                  <div class="dim">${esc(r.note)}</div>
                </div>
                ${st.active === r.id ? `<span class="ok">active</span>` : `<button data-actrev="${esc(r.id)}">activate</button>`}
              </div>
            `).join("")}
          </div>
        </div>
      `}
    </div>`;

    this.rootEl!.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((b) => {
      b.onclick = () => {
        this.tab = (b.dataset.tab as "expr" | "gauge") || "expr";
        this.paint();
      };
    });

    this.rootEl!.querySelectorAll<HTMLButtonElement>("[data-tpl]").forEach((b) => {
      b.onclick = () => {
        const tpl = EXPR_TEMPLATES.find((x) => x.id === b.dataset.tpl);
        if (!tpl) return;
        this.unitName = tpl.name;
        this.sampleText = JSON.stringify(tpl.sampleIn);
        this.exprText = JSON.stringify(tpl.ast, null, 2);
        this.examplesText = JSON.stringify(tpl.examples, null, 2);
        this.runGate();
        this.paint();
      };
    });

    const syncInputs = () => {
      const n = this.$<HTMLInputElement>("#st-uname");
      const s = this.$<HTMLInputElement>("#st-sample");
      const a = this.$<HTMLTextAreaElement>("#st-ast");
      const x = this.$<HTMLTextAreaElement>("#st-ex");
      if (n) this.unitName = n.value;
      if (s) this.sampleText = s.value;
      if (a) this.exprText = a.value;
      if (x) this.examplesText = x.value;
    };

    const verifyBtn = this.$<HTMLButtonElement>("#st-verify");
    if (verifyBtn) {
      verifyBtn.onclick = () => {
        syncInputs();
        this.runGate();
        this.paint();
      };
    }
    const declBtn = this.$<HTMLButtonElement>("#st-declare");
    if (declBtn) {
      declBtn.onclick = () => {
        syncInputs();
        this.declareAndPlace();
      };
    }

    this.rootEl!.querySelectorAll<HTMLButtonElement>("[data-theme]").forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.theme || "shipped";
        const pr = THEME_PRESETS[k];
        if (!pr) return;
        this.draftPreset = k;
        this.draftTokens = { ...pr.tokens };
        this.revNote = pr.label;
        applyGaugeTokensToDocument(this.draftTokens);
        (window as unknown as { eidola?: { noteGaugeMove?: (why: string) => void } }).eidola?.noteGaugeMove?.(`theme ${pr.label}`);
        this.paint();
      };
    });

    this.rootEl!.querySelectorAll<HTMLInputElement>("[data-tok]").forEach((inp) => {
      inp.oninput = () => {
        const k = inp.dataset.tok as keyof GaugeTokens;
        if (k) {
          this.draftTokens[k] = inp.value;
          applyGaugeTokensToDocument(this.draftTokens);
          (window as unknown as { eidola?: { noteGaugeMove?: (why: string) => void } }).eidola?.noteGaugeMove?.(`token --${k}`);
        }
      };
    });

    const prevBtn = this.$<HTMLButtonElement>("#st-preview");
    if (prevBtn) {
      prevBtn.onclick = () => {
        applyGaugeTokensToDocument(this.draftTokens);
        (window as unknown as { eidola?: { noteGaugeMove?: (why: string) => void } }).eidola?.noteGaugeMove?.("preview gauge");
        this.host.say("Applied live gauge preview — graph hash did not move (Law 8)", "ok");
        this.paint();
      };
    }

    const saveRevBtn = this.$<HTMLButtonElement>("#st-saverev");
    if (saveRevBtn) {
      saveRevBtn.onclick = () => {
        const noteEl = this.$<HTMLInputElement>("#st-note");
        if (noteEl) this.revNote = noteEl.value;
        const cur = loadRevisions();
        const id = "rev-" + Math.random().toString(16).slice(2, 10);
        const rec: StudioRevision = {
          id,
          parent: cur.active,
          note: (this.revNote || "Custom Studio gauge draft").slice(0, 140),
          preset: this.draftPreset,
          tokens: { ...this.draftTokens },
          createdAt: new Date().toISOString(),
        };
        const saved = cur.revisions.filter((r) => r.id !== "shipped");
        saved.push(rec);
        localStorage.setItem(REV_KEY, JSON.stringify(saved));
        localStorage.setItem(ACT_KEY, id);
        applyGaugeTokensToDocument(rec.tokens);
        (window as unknown as { eidola?: { noteGaugeMove?: (why: string) => void } }).eidola?.noteGaugeMove?.(`activated ${id}`);
        this.host.say(`Saved & activated Studio revision ${id} (parent: ${cur.active})`, "ok");
        this.paint();
      };
    }

    const revertBtn = this.$<HTMLButtonElement>("#st-revert");
    if (revertBtn) {
      revertBtn.onclick = () => {
        this.draftPreset = "shipped";
        this.draftTokens = { ...SHIPPED_TOKENS };
        localStorage.setItem(ACT_KEY, "shipped");
        applyGaugeTokensToDocument(SHIPPED_TOKENS);
        (window as unknown as { eidola?: { noteGaugeMove?: (why: string) => void } }).eidola?.noteGaugeMove?.("reverted to shipped");
        this.host.say("Reverted to shipped baseline — unbrickable recovery complete", "ok");
        this.paint();
      };
    }

    const pickBtn = this.$<HTMLButtonElement>("#st-pick");
    if (pickBtn) pickBtn.onclick = () => this.pickElementOnScreen();

    this.rootEl!.querySelectorAll<HTMLButtonElement>("[data-actrev]").forEach((b) => {
      b.onclick = () => {
        const rid = b.dataset.actrev || "shipped";
        const cur = loadRevisions();
        const target = cur.revisions.find((r) => r.id === rid);
        if (!target) return;
        localStorage.setItem(ACT_KEY, rid);
        this.draftPreset = target.preset;
        this.draftTokens = { ...target.tokens };
        applyGaugeTokensToDocument(target.tokens);
        (window as unknown as { eidola?: { noteGaugeMove?: (why: string) => void } }).eidola?.noteGaugeMove?.(`activated ${rid}`);
        this.host.say(`Activated gauge revision ${rid} — graph hash unchanged`, "ok");
        this.paint();
      };
    });
  }
}

export const studioSuite: Suite = {
  id: "studio",
  name: "Studio · Pure Expr & Gauge",
  tab: "studio",
  glyph: "✦",
  blurb: "Build example-gated cross-core council-expr/1 units (map/filter/call) and manage parent-linked Gauge & Theme revisions.",
  installed: () => true,
  chipPath: () => null,
  install: () => [],
  attach: (host) => new StudioSurface(host),
};
