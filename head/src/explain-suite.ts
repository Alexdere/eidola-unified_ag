// @ts-nocheck
// ✦ Explain Suite (`explain-suite.ts`) — Visual AI Concept Explainer using Eidola's Live Boxes (_ag)
//
// Explains concepts NOT as a wall of text, but by assembling a live interactive spatial laboratory
// in its own clean Instance:
//   - Pure-gauge background story notes (`①`, `②`, `③`) written directly on the ground
//   - Interactive sliders & text controls you can drag immediately
//   - Open code / formula leaves whose math you can inspect and rewrite
//   - Embedded SVG / Data-URI reference Image panes (`{ "@": "image" }`)
//   - Reactive `scene/1` vector diagrams that redraw live on every slider tick!

import { Surface, esc } from "./kit-lib.js";

function svgDataUri(svg: string): string {
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.trim());
}

export interface ExplainBlueprint {
  "@": "eidola-explain/1";
  id: string;
  title: string;
  glyph: string;
  blurb: string;
  instanceName: string;
  notes: Array<{ x: number; y: number; w: number; title: string; text: string }>;
  boxes: Array<
    | { key: string; kind: "slider"; label: string; min: number; max: number; step: number; value: number; x: number; y: number; w: number; h: number }
    | { key: string; kind: "text"; label: string; value: string; x: number; y: number; w: number; h: number }
    | { key: string; kind: "image"; label: string; svg: string; width: number; height: number; x: number; y: number; w: number; h: number }
    | { key: string; kind: "pure"; label: string; ins: Array<[string, string]>; outs: Array<[string, string]>; src: string; lens?: string; x: number; y: number; w: number; h: number }
  >;
  wires: Array<[[string, string], [string, string]]>;
}

export const BUILTIN_EXPLANATIONS: ExplainBlueprint[] = [
  {
    "@": "eidola-explain/1",
    id: "waves",
    title: "Wave Superposition & Beats",
    glyph: "〰",
    blurb: "See constructive & destructive interference live: two sine waves (f₁, f₂, phase φ) sum point-by-point into a live scene/1 oscilloscope + reference diagram image.",
    instanceName: "Wave Superposition",
    notes: [
      { x: 24, y: 18, w: 320, title: "① Superposition Principle", text: "When two waves overlap, the net displacement at every point x is simply their algebraic sum: y(x) = sin(f₁·x) + sin(f₂·x + φ)." },
      { x: 374, y: 18, w: 340, title: "② Open Math + Live Oscilloscope", text: "Drag f₂ close to f₁ (e.g. 3.0 and 3.4) to watch envelope 'beats' emerge, or shift phase φ to π (3.14) when f₁ = f₂ for total cancellation!" },
    ],
    boxes: [
      { key: "f1", kind: "slider", label: "freq f₁", min: 1, max: 8, step: 0.2, value: 3.0, x: 24, y: 118, w: 220, h: 102 },
      { key: "f2", kind: "slider", label: "freq f₂", min: 1, max: 8, step: 0.2, value: 3.6, x: 24, y: 234, w: 220, h: 102 },
      { key: "phi", kind: "slider", label: "phase φ (rad)", min: 0, max: 6.28, step: 0.1, value: 0.0, x: 24, y: 350, w: 220, h: 102 },
      {
        key: "card",
        kind: "image",
        label: "interference guide (image)",
        width: 320,
        height: 150,
        svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 150">
          <rect width="320" height="150" rx="10" fill="#181513"/>
          <text x="14" y="24" fill="#fbbf24" font-family="monospace" font-size="12" font-weight="bold">CONSTRUCTIVE vs DESTRUCTIVE</text>
          <text x="14" y="48" fill="#6ee7b7" font-family="monospace" font-size="11">φ = 0    → peaks align   → Amplitude = 2A</text>
          <text x="14" y="70" fill="#fda4af" font-family="monospace" font-size="11">φ = π    → peak + trough → Amplitude = 0</text>
          <text x="14" y="92" fill="#93c5fd" font-family="monospace" font-size="11">f₁ ≈ f₂  → beat freq     → |f₁ - f₂|</text>
          <line x1="14" y1="112" x2="306" y2="112" stroke="#44403c"/>
          <text x="14" y="132" fill="#a8a29e" font-family="sans-serif" font-size="11">Image pane loaded via data:image/svg+xml</text>
        </svg>`,
        x: 266, y: 280, w: 248, h: 170,
      },
      {
        key: "math",
        kind: "pure",
        label: "superposition solver",
        ins: [["f1", "num"], ["f2", "num"], ["phi", "num"]],
        outs: [["scene", "map"], ["peak", "num"], ["beat", "num"]],
        src: `return (i) => {
  const f1 = Number(i.f1 ?? 3), f2 = Number(i.f2 ?? 3.6), phi = Number(i.phi ?? 0);
  const W = 420, H = 220, mid = 115;
  const pts1 = [], pts2 = [], ptsSum = [];
  let maxAmp = 0;
  for (let s = 0; s <= 120; s++) {
    const t = (s / 120) * Math.PI * 4;
    const x = +(16 + (s / 120) * (W - 32)).toFixed(1);
    const y1 = Math.sin(f1 * t);
    const y2 = Math.sin(f2 * t + phi);
    const ys = y1 + y2;
    if (Math.abs(ys) > maxAmp) maxAmp = Math.abs(ys);
    pts1.push([x, +(mid - y1 * 34).toFixed(1)]);
    pts2.push([x, +(mid - y2 * 34).toFixed(1)]);
    ptsSum.push([x, +(mid - ys * 38).toFixed(1)]);
  }
  const pathOf = (ps) => ps.map((p, idx) => (idx ? 'L' : 'M') + p[0] + ' ' + p[1]).join(' ');
  return {
    peak: +maxAmp.toFixed(3),
    beat: +Math.abs(f1 - f2).toFixed(2),
    scene: {
      "@": "scene/1", w: W, h: H, bg: "#171412",
      items: [
        { k: "line", x1: 16, y1: mid, x2: W - 16, y2: mid, stroke: "#3f3a36", sw: 1 },
        { k: "path", d: pathOf(pts1), stroke: "rgba(147,197,253,0.55)", sw: 1.4, fill: "none" },
        { k: "path", d: pathOf(pts2), stroke: "rgba(249,168,212,0.55)", sw: 1.4, fill: "none" },
        { k: "path", d: pathOf(ptsSum), stroke: "#fbbf24", sw: 2.6, fill: "none" },
        { k: "text", x: 18, y: 20, text: "y₁ + y₂ (amber)  ·  peak=" + maxAmp.toFixed(2) + "  ·  Δf=" + Math.abs(f1 - f2).toFixed(2), fill: "#e7e5e4", size: 11 }
      ]
    }
  };
}`,
        x: 274, y: 118, w: 230, h: 150,
      },
      {
        key: "osc",
        kind: "pure",
        label: "live oscilloscope (scene/1)",
        ins: [["s", "map"]],
        outs: [["out", "map"]],
        src: `return (i) => (i.s ? { out: i.s } : {})`,
        x: 530, y: 118, w: 460, h: 295,
      },
    ],
    wires: [
      [["f1", "out"], ["math", "f1"]],
      [["f2", "out"], ["math", "f2"]],
      [["phi", "out"], ["math", "phi"]],
      [["math", "scene"], ["osc", "s"]],
    ],
  },
  {
    "@": "eidola-explain/1",
    id: "bayes",
    title: "Bayes' Theorem · The Unit Probability Square",
    glyph: "◰",
    blurb: "Why does a 99%-accurate test for a 2%-prevalence condition only mean a ~67% chance you actually have it? See the exact geometry of true positives vs false positives.",
    instanceName: "Bayes Square",
    notes: [
      { x: 24, y: 18, w: 350, title: "① Think in Areas, Not Formulas", text: "Split a 100×100 square vertically by Prior P(H). Shade True Positives (green) in the left strip, and False Positives (rose) in the wide right strip." },
      { x: 400, y: 18, w: 360, title: "② Posterior = Green / (Green + Rose)", text: "When P(H) is small, the right strip is huge — so even a tiny false-positive rate creates a rose rectangle comparable to the green one!" },
    ],
    boxes: [
      { key: "prior", kind: "slider", label: "Prior P(H) %", min: 0.5, max: 50, step: 0.5, value: 2.0, x: 24, y: 120, w: 230, h: 102 },
      { key: "sens", kind: "slider", label: "Sensitivity P(+|H) %", min: 50, max: 99.9, step: 0.5, value: 99.0, x: 24, y: 236, w: 230, h: 102 },
      { key: "fpr", kind: "slider", label: "False Positive P(+|¬H) %", min: 0.5, max: 25, step: 0.5, value: 3.0, x: 24, y: 352, w: 230, h: 102 },
      {
        key: "bayes",
        kind: "pure",
        label: "bayes area & posterior",
        ins: [["prior", "num"], ["sens", "num"], ["fpr", "num"]],
        outs: [["posterior_pct", "num"], ["scene", "map"]],
        src: `return (i) => {
  const p = Math.max(0.001, Math.min(0.999, Number(i.prior ?? 2) / 100));
  const se = Math.max(0.01, Math.min(0.999, Number(i.sens ?? 99) / 100));
  const fp = Math.max(0.001, Math.min(0.99, Number(i.fpr ?? 3) / 100));
  const tpArea = p * se;
  const fpArea = (1 - p) * fp;
  const post = tpArea / (tpArea + fpArea);
  const S = 220, ox = 24, oy = 34;
  // Use visual min-width 14px for narrow prior while labeling true math
  const splitX = Math.max(14, Math.round(S * p));
  const tpH = Math.round(S * se);
  const fpH = Math.max(4, Math.round(S * fp));
  return {
    posterior_pct: +(post * 100).toFixed(1),
    scene: {
      "@": "scene/1", w: 420, h: 280, bg: "#171412",
      items: [
        { k: "text", x: ox, y: 20, text: "Posterior P(H | +) = " + (post * 100).toFixed(1) + "%", fill: "#fbbf24", size: 13 },
        { k: "rect", x: ox, y: oy, w: S, h: S, fill: "#231f1d", stroke: "#57534e", sw: 1.2 },
        { k: "rect", x: ox, y: oy + (S - tpH), w: splitX, h: tpH, fill: "rgba(52,211,153,0.68)", stroke: "#34d399", sw: 1 },
        { k: "rect", x: ox + splitX, y: oy + (S - fpH), w: S - splitX, h: fpH, fill: "rgba(251,113,133,0.62)", stroke: "#fb7185", sw: 1 },
        { k: "text", x: ox + S + 18, y: oy + 36, text: "True + : " + (tpArea * 100).toFixed(2) + "%", fill: "#6ee7b7", size: 11.5 },
        { k: "text", x: ox + S + 18, y: oy + 62, text: "False +: " + (fpArea * 100).toFixed(2) + "%", fill: "#fda4af", size: 11.5 },
        { k: "text", x: ox + S + 18, y: oy + 96, text: "Odds ratio: " + (tpArea / fpArea).toFixed(2) + " : 1", fill: "#e7e5e4", size: 11.5 }
      ]
    }
  };
}`,
        x: 280, y: 120, w: 220, h: 165,
      },
      {
        key: "sq",
        kind: "pure",
        label: "probability square (scene/1)",
        ins: [["s", "map"]],
        outs: [["out", "map"]],
        src: `return (i) => (i.s ? { out: i.s } : {})`,
        x: 525, y: 120, w: 455, h: 325,
      },
    ],
    wires: [
      [["prior", "out"], ["bayes", "prior"]],
      [["sens", "out"], ["bayes", "sens"]],
      [["fpr", "out"], ["bayes", "fpr"]],
      [["bayes", "scene"], ["sq", "s"]],
    ],
  },
  {
    "@": "eidola-explain/1",
    id: "hermione-intron",
    title: "How Hermione's Introns & Clerk-Cortex Race Learn",
    glyph: "◈",
    blurb: "Visualizes NTDB & Hermione's non-neural self-learning: w_slow content signature + w_fast query pulls + additive Bloom bonus (+0.6, never a gate).",
    instanceName: "Hermione Intron Lab",
    notes: [
      { x: 24, y: 18, w: 350, title: "① Two-Timescale Intron Scoring", text: "score = α·(w_fast · q) + (1−α)·(w_slow · q) + 0.6·BloomHit. Bloom is an additive bonus, NEVER a gate — otherwise cross-vocabulary codewords ('sparrow' → boat.md) would be pruned!" },
      { x: 398, y: 18, w: 360, title: "② Unit-Norm Renormalization", text: "Increase Teaching Steps below: w_fast pulls toward the codeword and renormalizes to ||w||=1 so popular chunks never hijack unrelated queries on loudness." },
    ],
    boxes: [
      { key: "steps", kind: "slider", label: "taught codeword pulls", min: 0, max: 12, step: 1, value: 5, x: 24, y: 126, w: 230, h: 102 },
      { key: "alpha", kind: "slider", label: "fast weight blend α", min: 0.05, max: 0.85, step: 0.05, value: 0.35, x: 24, y: 242, w: 230, h: 102 },
      { key: "bloom", kind: "slider", label: "bloom bonus", min: 0, max: 1.0, step: 0.1, value: 0.6, x: 24, y: 358, w: 230, h: 102 },
      {
        key: "sim",
        kind: "pure",
        label: "intron race simulator",
        ins: [["steps", "num"], ["alpha", "num"], ["bloom", "num"]],
        outs: [["scene", "map"], ["confident", "str"]],
        src: `return (i) => {
  const steps = Number(i.steps ?? 5), alpha = Number(i.alpha ?? 0.35), bb = Number(i.bloom ?? 0.6);
  // Simulate 1-D projection along codeword query q ('sparrow')
  let wf = 0;
  for (let s = 0; s < steps; s++) {
    // orthogonal drift 0.35, pull lr=0.14, then L2 normalize
    const nx = wf + 0.18, ny = s === 0 ? 0.25 : 0.22;
    wf = nx / Math.sqrt(nx * nx + ny * ny);
  }
  const boatSlow = 0.08; // 'sparrow' does not appear literally in boat.md
  const noiseLiteral = 0.22 + bb; // an unrelated doc containing a shared short token
  const boatScore = alpha * wf + (1 - alpha) * boatSlow;
  const distractor = (1 - alpha) * 0.24;
  const bar = (y, label, val, col) => [
    { k: "text", x: 18, y: y + 14, text: label, fill: "#d6d3d1", size: 11 },
    { k: "rect", x: 175, y, w: Math.max(4, Math.round(val * 210)), h: 20, rx: 4, fill: col },
    { k: "text", x: 182 + Math.max(4, Math.round(val * 210)), y: y + 14, text: val.toFixed(3), fill: "#fbbf24", size: 11 }
  ];
  return {
    confident: wf > 0.35 ? "taught codeword (w_fast > 0.35)" : "negative-space hole",
    scene: {
      "@": "scene/1", w: 450, h: 235, bg: "#171412",
      items: [
        { k: "text", x: 18, y: 24, text: "Query: 'sparrow'  →  w_fast·q = " + wf.toFixed(3), fill: "#fbbf24", size: 12.5 },
        ...bar(48, "boat.md (w_fast·q)", wf, "#f472b6"),
        ...bar(84, "boat.md blended", boatScore, "#34d399"),
        ...bar(120, "unrelated chunk", distractor, "#64748b"),
        ...bar(156, "literal + bloom", noiseLiteral, "#60a5fa"),
        { k: "text", x: 18, y: 206, text: wf > 0.35 ? "✓ Gap detector knows 'sparrow' is a taught codeword, NOT a missing file!" : "⚠ Untaught: repeated empty search logs to Negative-Space Map.", fill: wf > 0.35 ? "#6ee7b7" : "#fda4af", size: 11 }
      ]
    }
  };
}`,
        x: 280, y: 126, w: 230, h: 165,
      },
      {
        key: "viz",
        kind: "pure",
        label: "intron score chart (scene/1)",
        ins: [["s", "map"]],
        outs: [["out", "map"]],
        src: `return (i) => (i.s ? { out: i.s } : {})`,
        x: 535, y: 126, w: 465, h: 280,
      },
    ],
    wires: [
      [["steps", "out"], ["sim", "steps"]],
      [["alpha", "out"], ["sim", "alpha"]],
      [["bloom", "out"], ["sim", "bloom"]],
      [["sim", "scene"], ["viz", "s"]],
    ],
  },
  {
    "@": "eidola-explain/1",
    id: "feedback",
    title: "Feedback Control · Proportional Gain & Stability",
    glyph: "⟳",
    blurb: "Explore why control loops converge smoothly at moderate gain Kp, lag when Kp is tiny, and oscillate wildly when Kp overshoots.",
    instanceName: "Feedback Control",
    notes: [
      { x: 24, y: 18, w: 350, title: "① Error = Target − State", text: "At each step t, u(t) = Kp · (target − x(t)) with plant inertia. Small Kp creeps slowly; Kp > 1.2 rings and overshoots; Kp ≥ 2.0 diverges!" },
      { x: 396, y: 18, w: 340, title: "② Drag Kp Past 1.3", text: "Watch the step-response curve switch from smooth exponential approach to damped ringing to unstable oscillation." },
    ],
    boxes: [
      { key: "target", kind: "slider", label: "setpoint target", min: 10, max: 90, step: 1, value: 70, x: 24, y: 122, w: 225, h: 102 },
      { key: "kp", kind: "slider", label: "gain Kp", min: 0.1, max: 2.05, step: 0.05, value: 0.65, x: 24, y: 238, w: 225, h: 102 },
      {
        key: "sim",
        kind: "pure",
        label: "step response solver",
        ins: [["target", "num"], ["kp", "num"]],
        outs: [["scene", "map"], ["regime", "str"]],
        src: `return (i) => {
  const target = Number(i.target ?? 70), kp = Number(i.kp ?? 0.65);
  let x = 10;
  const pts = [];
  const W = 430, H = 225;
  const yOf = (v) => Math.max(14, Math.min(H - 14, H - 24 - (v / 100) * (H - 48)));
  for (let t = 0; t <= 36; t++) {
    const px = +(20 + (t / 36) * (W - 36)).toFixed(1);
    pts.push([px, +yOf(x).toFixed(1)]);
    x = x + kp * (target - x);
  }
  const regime = kp < 1 ? "overdamped (monotone)" : kp < 2 ? "underdamped (oscillating)" : "unstable (diverging!)";
  return {
    regime,
    scene: {
      "@": "scene/1", w: W, h: H, bg: "#171412",
      items: [
        { k: "line", x1: 20, y1: yOf(target), x2: W - 16, y2: yOf(target), stroke: "rgba(52,211,153,0.5)", sw: 1.4 },
        { k: "path", d: pts.map((p, k) => (k ? "L" : "M") + p[0] + " " + p[1]).join(" "), stroke: "#fbbf24", sw: 2.4, fill: "none" },
        { k: "text", x: 22, y: 20, text: "Target=" + target + " · Kp=" + kp.toFixed(2) + " · " + regime, fill: "#e7e5e4", size: 11.5 }
      ]
    }
  };
}`,
        x: 275, y: 122, w: 230, h: 155,
      },
      {
        key: "plot",
        kind: "pure",
        label: "response trajectory (scene/1)",
        ins: [["s", "map"]],
        outs: [["out", "map"]],
        src: `return (i) => (i.s ? { out: i.s } : {})`,
        x: 528, y: 122, w: 455, h: 275,
      },
    ],
    wires: [
      [["target", "out"], ["sim", "target"]],
      [["kp", "out"], ["sim", "kp"]],
      [["sim", "scene"], ["plot", "s"]],
    ],
  },
];

/** Synthesize a visual interactive multi-box blueprint offline for ANY custom concept or equation prompt! */
export function synthesizeOfflineConcept(topicRaw: string): ExplainBlueprint {
  const t = topicRaw.trim() || "Exponential Growth & Decay";
  const low = t.toLowerCase();
  if (low.includes("wave") || low.includes("fourier") || low.includes("sine") || low.includes("harmoni")) return BUILTIN_EXPLANATIONS[0];
  if (low.includes("bayes") || low.includes("probab") || low.includes("false pos")) return BUILTIN_EXPLANATIONS[1];
  if (low.includes("hermione") || low.includes("intron") || low.includes("ntdb") || low.includes("bloom")) return BUILTIN_EXPLANATIONS[2];
  if (low.includes("pid") || low.includes("feedback") || low.includes("control") || low.includes("thermo")) return BUILTIN_EXPLANATIONS[3];

  const shortTitle = t.slice(0, 42);
  return {
    "@": "eidola-explain/1",
    id: `custom-${Date.now().toString(36)}`,
    title: `Visual Explorer: ${shortTitle}`,
    glyph: "✦",
    blurb: `Interactive Eidola visual box rig for '${shortTitle}' — edit the open JS formula leaf to customize the exact model!`,
    instanceName: shortTitle.slice(0, 22),
    notes: [
      { x: 24, y: 18, w: 350, title: `① Concept: ${shortTitle}`, text: `Adjust parameters a (rate/scale) and b (curvature/damping) on the left. Open the pure solver box in the middle to inspect or edit the math.` },
      { x: 396, y: 18, w: 340, title: "② Visual Boxes, Not Static Prose", text: "Every curve, image card, and number below is a live content-addressed Eidola unit wired on the Free Field." },
    ],
    boxes: [
      { key: "a", kind: "slider", label: "rate / gain (a)", min: 0.2, max: 5.0, step: 0.1, value: 1.8, x: 24, y: 122, w: 225, h: 102 },
      { key: "b", kind: "slider", label: "damping / power (b)", min: 0.1, max: 3.0, step: 0.1, value: 0.7, x: 24, y: 238, w: 225, h: 102 },
      {
        key: "card",
        kind: "image",
        label: "concept card (image)",
        width: 300,
        height: 130,
        svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 130">
          <rect width="300" height="130" rx="10" fill="#181513"/>
          <text x="14" y="26" fill="#fbbf24" font-family="monospace" font-size="12" font-weight="bold">✦ ${shortTitle.replace(/[<>&"]/g, "")}</text>
          <text x="14" y="54" fill="#d6d3d1" font-family="sans-serif" font-size="11.5">f(t) = exp(-b·t) · sin(a·π·t) + 0.5·a/(1+t)</text>
          <text x="14" y="80" fill="#6ee7b7" font-family="monospace" font-size="10.5">Double-click the solver box to edit f(t)!</text>
          <text x="14" y="106" fill="#a8a29e" font-family="monospace" font-size="10">Pure Core graph · zero external deps</text>
        </svg>`,
        x: 24, y: 356, w: 265, h: 155,
      },
      {
        key: "solver",
        kind: "pure",
        label: `${shortTitle.slice(0, 16)} model`,
        ins: [["a", "num"], ["b", "num"]],
        outs: [["scene", "map"], ["integral", "num"]],
        src: `return (i) => {
  const a = Number(i.a ?? 1.8), b = Number(i.b ?? 0.7);
  const W = 430, H = 230, mid = 128;
  const pts = [];
  let area = 0;
  for (let k = 0; k <= 100; k++) {
    const t = (k / 100) * 4;
    const y = Math.exp(-b * t * 0.6) * Math.sin(a * Math.PI * t * 0.5) + 0.25 * Math.atan(a * (t - 1.5));
    area += y * 0.04;
    const px = +(18 + (k / 100) * (W - 36)).toFixed(1);
    const py = +(Math.max(16, Math.min(H - 16, mid - y * 62))).toFixed(1);
    pts.push([px, py]);
  }
  return {
    integral: +area.toFixed(3),
    scene: {
      "@": "scene/1", w: W, h: H, bg: "#171412",
      items: [
        { k: "line", x1: 18, y1: mid, x2: W - 18, y2: mid, stroke: "#3f3a36", sw: 1 },
        { k: "path", d: pts.map((p, idx) => (idx ? "L" : "M") + p[0] + " " + p[1]).join(" "), stroke: "#fbbf24", sw: 2.5, fill: "none" },
        { k: "text", x: 20, y: 22, text: ${JSON.stringify(shortTitle)} + "  ·  a=" + a.toFixed(1) + "  b=" + b.toFixed(1), fill: "#e7e5e4", size: 11.5 }
      ]
    }
  };
}`,
        x: 274, y: 122, w: 230, h: 160,
      },
      {
        key: "canvas",
        kind: "pure",
        label: "visual curve (scene/1)",
        ins: [["s", "map"]],
        outs: [["out", "map"]],
        src: `return (i) => (i.s ? { out: i.s } : {})`,
        x: 528, y: 122, w: 455, h: 280,
      },
    ],
    wires: [
      [["a", "out"], ["solver", "a"]],
      [["b", "out"], ["solver", "b"]],
      [["solver", "scene"], ["canvas", "s"]],
    ],
  };
}

const EXPLAIN_CSS = `
.main{flex-direction:column;overflow:auto;padding:18px 22px;gap:16px}
.ex-hero{border:1px solid var(--edge-lit);border-radius:13px;padding:16px 18px;background:linear-gradient(155deg,rgba(251,191,36,.09),rgba(30,27,24,.82))}
.ex-form{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
.ex-in{flex:1;min-width:240px;background:#161311;border:1px solid var(--edge-lit);border-radius:9px;color:var(--ink);font:13.5px var(--sans);padding:9px 13px;outline:none}
.ex-in:focus{border-color:var(--amber)}
.ex-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:12px}
.ex-card{border:1px solid var(--edge);border-radius:12px;padding:13px 15px;background:rgba(30,27,24,.75);display:flex;flex-direction:column;gap:8px}
.ex-card:hover{border-color:rgba(251,191,36,.5)}
.ex-card h3{font:600 14px var(--sans);color:var(--ink);display:flex;align-items:center;gap:7px}
.ex-card p{font:12.5px/1.5 var(--sans);color:var(--ink2);flex:1}
.ex-ta{width:100%;min-height:110px;background:#151210;border:1px solid var(--edge);border-radius:8px;color:var(--ink2);font:11.5px/1.45 var(--mono);padding:8px 10px;outline:none}
`;

class ExplainSurface extends Surface {
  suiteId = "explain";
  css = EXPLAIN_CSS;
  dest: "new-instance" | "here" = "new-instance";
  msg = "";
  busy = false;

  status() {
    return { ok: true, why: "" };
  }

  build(root) {
    root.innerHTML = `<div class="top">
      <h2>✦ Explain <small style="font-weight:400;color:var(--ink3);font-size:12px">AI &amp; Visual Concept Laboratories built from Live Eidola Boxes</small></h2>
      <span class="stat" id="ex-stat"></span>
      <span class="sp"></span>
      <button id="b-models" title="Configure optional AI model key for custom LLM visual synthesis">⚙ Model Settings</button>
      <button id="b-home">⌂ Home</button>
      <button id="b-field">◇ Field</button>
    </div>
    <div class="main">
      <div class="ex-hero">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px">
          <div>
            <div style="font:600 11px var(--mono);color:var(--amber);letter-spacing:.12em">EXPLAIN WITH BOXES, CODE, IMAGES &amp; LIVE DIAGRAMS</div>
            <div style="font:13px/1.5 var(--sans);color:var(--ink2);margin-top:3px">Instead of a static chat reply, spawn an interactive spatial rig of background notes, sliders, editable JS math boxes, SVG image cards, and reactive <code>scene/1</code> diagrams.</div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;font:11.5px var(--mono)">
            <span style="color:var(--ink3)">Spawn into:</span>
            <button type="button" class="sm pri" id="dest-new">+ New Instance (clean space)</button>
            <button type="button" class="sm" id="dest-here">Current Instance</button>
          </div>
        </div>
        <form class="ex-form" id="ex-form">
          <input class="ex-in" id="ex-topic" placeholder="Name any concept to explain visually… e.g. Wave beats, Bayes theorem, PID feedback, Hermione introns, Harmonic oscillator"/>
          <button type="submit" class="pri" id="ex-go">✦ Build Visual Explanation</button>
        </form>
      </div>

      <div>
        <div style="font:600 11px var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--ink3);margin-bottom:9px">Instant Visual Concept Laboratories (Offline · 1-Click)</div>
        <div class="ex-grid" id="ex-cards"></div>
      </div>

      <div class="ex-card">
        <h3>⇄ Paste or Export <code>eidola-explain/1</code> Blueprint JSON <small style="font:11px var(--mono);color:var(--ink3);margin-left:auto">for Claude / Gemini / MCP agents</small></h3>
        <p>External AI agents (or MCP tools) can emit an <code>eidola-explain/1</code> JSON blueprint combining background notes, sliders, code leaves, SVG images, and <code>scene/1</code> canvases. Paste one below to materialize it!</p>
        <textarea class="ex-ta" id="ex-json" placeholder='{"@":"eidola-explain/1","title":"...","notes":[...],"boxes":[...],"wires":[...]}'></textarea>
        <div class="row" style="gap:8px">
          <button class="sm pri" id="ex-load-json">+ Materialize JSON Blueprint</button>
          <button class="sm" id="ex-sample-json">Load Wave Blueprint JSON into Editor</button>
        </div>
      </div>
    </div>`;

    this.$("#b-home").onclick = () => this.host.home?.openSuite ? this.host.home.openSuite("home") : this.host.nav.home();
    this.$("#b-field").onclick = () => this.host.nav.home();
    this.$("#b-models").onclick = () => this.host.openSettings();

    const syncDestUi = () => {
      this.$("#dest-new").classList.toggle("pri", this.dest === "new-instance");
      this.$("#dest-here").classList.toggle("pri", this.dest === "here");
    };
    this.$("#dest-new").onclick = () => { this.dest = "new-instance"; syncDestUi(); };
    this.$("#dest-here").onclick = () => { this.dest = "here"; syncDestUi(); };

    const grid = this.$("#ex-cards");
    grid.innerHTML = BUILTIN_EXPLANATIONS.map((bp) => `<div class="ex-card">
      <h3><span style="color:var(--amber)">${esc(bp.glyph)}</span> ${esc(bp.title)}</h3>
      <p>${esc(bp.blurb)}</p>
      <div style="font:10.5px var(--mono);color:var(--ink4)">${bp.notes.length} ground notes · ${bp.boxes.length} live boxes · ${bp.wires.length} wires</div>
      <div class="row" style="margin-top:4px">
        <button class="sm pri" data-spawn="${esc(bp.id)}">✦ Spawn Visual Rig</button>
      </div>
    </div>`).join("");

    grid.addEventListener("click", (e) => {
      const btn = (e.target as HTMLElement).closest("[data-spawn]") as HTMLElement | null;
      if (!btn) return;
      const bp = BUILTIN_EXPLANATIONS.find((x) => x.id === btn.dataset.spawn);
      if (bp) this.materialize(bp);
    });

    this.$("#ex-form").onsubmit = async (e) => {
      e.preventDefault();
      const topic = (this.$("#ex-topic") as HTMLInputElement).value.trim();
      if (!topic) return;
      await this.composeAndSpawn(topic);
    };

    this.$("#ex-sample-json").onclick = () => {
      (this.$("#ex-json") as HTMLTextAreaElement).value = JSON.stringify(BUILTIN_EXPLANATIONS[0], null, 2);
    };
    this.$("#ex-load-json").onclick = () => {
      try {
        const raw = (this.$("#ex-json") as HTMLTextAreaElement).value.trim();
        const bp = JSON.parse(raw);
        if (bp?.["@"] !== "eidola-explain/1" || !Array.isArray(bp.boxes)) {
          throw new Error("Expected {\"@\":\"eidola-explain/1\", \"boxes\":[...]}");
        }
        this.materialize(bp);
      } catch (err: any) {
        this.setStat(`Invalid JSON: ${err?.message || err}`);
      }
    };
  }

  setStat(s: string) {
    this.msg = s;
    const el = this.$("#ex-stat");
    if (el) el.textContent = s;
  }

  async composeAndSpawn(topic: string) {
    // Check if live LLM mode + API key is configured; otherwise synthesize instant visual blueprint offline
    const st = this.host.settings?.get?.();
    const prof = st?.mode === "live" && st?.profiles?.length ? st.profiles[0] : null;
    const key = prof ? this.host.settings?.getKey?.(prof.id) : "";
    if (prof && key && prof.url) {
      this.busy = true;
      this.setStat(`Asking ${prof.model} to compose visual Eidola boxes…`);
      try {
        const sysPrompt =
          `Return ONLY valid JSON matching {"@":"eidola-explain/1","id":"ai","title":"...","glyph":"✦","blurb":"...","instanceName":"...",` +
          `"notes":[{"x":24,"y":18,"w":340,"title":"① ...","text":"..."}],` +
          `"boxes":[{"key":"p1","kind":"slider","label":"...","min":0,"max":10,"step":0.1,"value":2,"x":24,"y":120,"w":220,"h":102},` +
          `{"key":"calc","kind":"pure","label":"...","ins":[["p1","num"]],"outs":[["scene","map"]],"src":"return (i) => ({ scene: { '@':'scene/1', w:420, h:220, bg:'#171412', items:[...] } })","x":270,"y":120,"w":230,"h":155},` +
          `{"key":"view","kind":"pure","label":"diagram","ins":[["s","map"]],"outs":[["out","map"]],"src":"return (i)=>i.s?{out:i.s}:{}","x":525,"y":120,"w":450,"h":270}],` +
          `"wires":[[["p1","out"],["calc","p1"]],[["calc","scene"],["view","s"]]]} explaining: ${topic}`;
        const headers: Record<string, string> = { "content-type": "application/json" };
        let body: any;
        if (prof.kind === "anthropic") {
          headers["x-api-key"] = key;
          headers["anthropic-version"] = "2023-06-01";
          headers["anthropic-dangerous-direct-browser-access"] = "true";
          body = { model: prof.model, max_tokens: 1800, messages: [{ role: "user", content: sysPrompt }] };
        } else {
          headers["authorization"] = `Bearer ${key}`;
          body = { model: prof.model, messages: [{ role: "user", content: sysPrompt }] };
        }
        const res = await fetch(prof.url, { method: "POST", headers, body: JSON.stringify(body) });
        if (res.ok) {
          const j = await res.json();
          const txt = prof.kind === "anthropic" ? j?.content?.[0]?.text : j?.choices?.[0]?.message?.content;
          const m = /\{[\s\S]*\}/.exec(String(txt || ""));
          if (m) {
            const parsed = JSON.parse(m[0]);
            if (parsed?.["@"] === "eidola-explain/1" && Array.isArray(parsed.boxes)) {
              this.busy = false;
              this.materialize(parsed);
              return;
            }
          }
        }
      } catch {
        // Fall through to deterministic offline visual synthesizer
      }
      this.busy = false;
    }
    const bp = synthesizeOfflineConcept(topic);
    this.materialize(bp);
  }

  materialize(bp: ExplainBlueprint) {
    if (typeof window !== "undefined" && window.eidolaBridge?.materializeExplanation) {
      // Convert any svg string on image boxes into a data URI
      const enriched = {
        ...bp,
        boxes: bp.boxes.map((b: any) =>
          b.kind === "image" ? { ...b, dataUri: b.dataUri || svgDataUri(b.svg || "") } : b
        ),
      };
      window.eidolaBridge.materializeExplanation(enriched, this.dest);
      return;
    }
    this.host.nav.home();
  }

  update() {}
}

export const explainSuite = {
  id: "explain",
  name: "Visual Explainer",
  glyph: "✦",
  tab: "Explain",
  blurb: "AI & visual concept explainer: turns concepts into live spatial laboratories of ground notes, sliders, editable JS math boxes, SVG image cards, and reactive scene/1 diagrams in a clean Instance.",
  installed: () => true,
  install: () => [],
  attach: (h) => new ExplainSurface(h),
  chipPath: () => null,
};
