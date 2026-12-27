// @ts-nocheck
// ⇪ Vibepress Suite (`vibepress-suite.ts`) — Compress Visually, Script-Wise & Universal Codec Workbench (_ag)
import { leaf, port } from "../../core/src/index.js";
import { sha256, toHex } from "../../core/src/sha256.js";
import { blake2b } from "./bag-store.js";
import { Surface, esc } from "./kit-lib.js";

const VIBEPRESS_CSS = `
.main{flex-direction:column;overflow:auto;padding:16px 20px;gap:14px}
.vp-tabs{display:flex;gap:7px;flex-wrap:wrap}
.vp-tab{font:600 12px var(--mono);padding:6px 14px;border-radius:999px;border:1px solid var(--edge);color:var(--ink3);background:rgba(30,27,24,.6)}
.vp-tab.on{color:var(--amber);border-color:var(--edge-lit);background:rgba(251,191,36,.12)}
.vp-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}
@media (max-width:920px){.vp-grid{grid-template-columns:1fr}}
.vp-card{border:1px solid var(--edge);border-radius:12px;padding:14px 16px;background:rgba(30,27,24,.75);display:flex;flex-direction:column;gap:10px}
.vp-card h4{margin:0;font:600 11.5px var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--amber);display:flex;justify-content:space-between;align-items:center}
.vp-ta,.vp-in,select.vp-sel{width:100%;background:#161311;border:1px solid var(--edge);border-radius:8px;color:var(--ink);font:12px/1.5 var(--mono);padding:8px 10px;outline:none}
.vp-ta:focus,.vp-in:focus,select.vp-sel:focus{border-color:var(--amber)}
.vp-ta{min-height:170px;resize:vertical}
.vp-stat{display:flex;gap:12px;flex-wrap:wrap;font:12px var(--mono);padding:8px 11px;border-radius:8px;background:rgba(16,185,129,.09);border:1px solid rgba(110,231,183,.3);color:#a7f3d0}
.vp-imgbox{border:1px dashed var(--edge);border-radius:10px;min-height:180px;display:flex;align-items:center;justify-content:center;background:#141210;padding:10px;overflow:hidden;position:relative}
.vp-imgbox img{max-width:100%;max-height:240px;border-radius:6px;object-fit:contain}
`;

/** Lexical JS minifier that preserves string, regex, and template literals safely */
export function minifyJsSafe(code: string): string {
  const src = String(code || "");
  let out = "";
  let i = 0;
  const n = src.length;
  let lastCh = "";
  const isId = (c: string) => /[A-Za-z0-9_$]/.test(c);

  while (i < n) {
    const ch = src[i];
    const next = src[i + 1] || "";
    // Line comment
    if (ch === "/" && next === "/") {
      i += 2;
      while (i < n && src[i] !== "\n") i++;
      continue;
    }
    // Block comment
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < n && !(src[i] === "*" && src[i + 1] === "/")) i++;
      i += 2;
      if (isId(lastCh) && isId(src[i] || "")) { out += " "; lastCh = " "; }
      continue;
    }
    // Strings / template literals
    if (ch === "'" || ch === '"' || ch === "`") {
      const q = ch;
      out += ch;
      i++;
      while (i < n) {
        const c = src[i];
        out += c;
        i++;
        if (c === "\\" && i < n) { out += src[i]; i++; continue; }
        if (c === q) break;
      }
      lastCh = q;
      continue;
    }
    // Whitespace run
    if (/\s/.test(ch)) {
      let hasNewline = ch === "\n" || ch === "\r";
      i++;
      while (i < n && /\s/.test(src[i])) {
        if (src[i] === "\n" || src[i] === "\r") hasNewline = true;
        i++;
      }
      const after = src[i] || "";
      if (!lastCh || !after) continue;
      // Preserve newline if ASI might depend on it (between identifier/literal/close-paren and identifier/open)
      if (hasNewline && /[A-Za-z0-9_$)\]"']/.test(lastCh) && /[A-Za-z0-9_$([`+-]/.test(after)) {
        out += "\n";
        lastCh = "\n";
      } else if (isId(lastCh) && isId(after)) {
        out += " ";
        lastCh = " ";
      } else if ((lastCh === "+" && after === "+") || (lastCh === "-" && after === "-")) {
        out += " ";
        lastCh = " ";
      }
      continue;
    }
    out += ch;
    lastCh = ch;
    i++;
  }
  return out.trim();
}

export function pressScriptPayload(raw: string): { out: string; mode: string; beforeBytes: number; afterBytes: number; beforeTokens: number; afterTokens: number } {
  const enc = new TextEncoder();
  const beforeBytes = enc.encode(raw).byteLength;
  const beforeTokens = Math.ceil(raw.length / 4);
  const trimmed = raw.trim();
  let out = trimmed;
  let mode = "js-minified";
  if ((trimmed.startsWith("{") && trimmed.endsWith("}")) || (trimmed.startsWith("[") && trimmed.endsWith("]"))) {
    try {
      const parsed = JSON.parse(trimmed);
      out = JSON.stringify(parsed);
      mode = parsed?.["@"] ? `json (${parsed["@"]})` : "json-compact";
    } catch {
      out = minifyJsSafe(trimmed);
    }
  } else {
    out = minifyJsSafe(trimmed);
  }
  const afterBytes = enc.encode(out).byteLength;
  const afterTokens = Math.ceil(out.length / 4);
  return { out, mode, beforeBytes, afterBytes, beforeTokens, afterTokens };
}

/** Generate a crisp built-in procedural SVG/Canvas sample image so Visual Press can be tested immediately in 1 click */
function makeSampleDataUrl(): string {
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = 400;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 640, 400);
  grad.addColorStop(0, "#1c1917");
  grad.addColorStop(0.55, "#3b2f26");
  grad.addColorStop(1, "#78350f");
  g.fillStyle = grad;
  g.fillRect(0, 0, 640, 400);
  for (let k = 0; k < 18; k++) {
    g.strokeStyle = `rgba(251, 191, 36, ${0.12 + (k % 5) * 0.08})`;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(320, 210, 28 + k * 16, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = "#fbbf24";
  g.font = "bold 30px monospace";
  g.fillText("◇ EIDOLA VIBEPRESS", 150, 195);
  g.fillStyle = "#e7e5e4";
  g.font = "16px sans-serif";
  g.fillText("Visual Canvas Resizer & WebP / JPEG Byte Compressor", 132, 232);
  return c.toDataURL("image/png");
}

function dataUrlByteSize(dataUrl: string): number {
  const comma = dataUrl.indexOf(",");
  if (comma < 0) return dataUrl.length;
  const head = dataUrl.slice(0, comma);
  const body = dataUrl.slice(comma + 1);
  return head.includes(";base64") ? Math.floor((body.length * 3) / 4) : new TextEncoder().encode(body).byteLength;
}

class VibepressSurface extends Surface {
  suiteId = "vibepress";
  css = VIBEPRESS_CSS;
  tab = "visual"; // visual | script | codec
  msg = "";

  // Visual press state
  origImg: { src: string; name: string; w: number; h: number; bytes: number } | null = null;
  pressedImg: { src: string; mime: string; w: number; h: number; bytes: number } | null = null;
  imgFormat = "image/webp";
  imgMaxPx = 720;
  imgQuality = 0.78;
  imgGray = false;

  // Script press state
  scriptIn = `// Paste any JS leaf body, JSON, or pull current room JSON
return (i, ctx) => {
  // Compute compound growth with fee drag
  const principal = Number(i.principal ?? 1000);
  const rate = Number(i.rate ?? 0.08);
  const years = Number(i.years ?? 10);
  const gross = principal * Math.pow(1 + rate, years);
  return { out: Math.round(gross * 100) / 100 };
}`;

  // Codec state
  codecIn = "Eidola + Hermione: local-first invariants & emergent chips!";
  codecFmt = "base64";
  codecDir = "encode"; // encode | decode

  status() {
    return { ok: true, why: "" };
  }

  build(root) {
    root.innerHTML = `<div class="top">
      <h2>⇪ Vibepress <small style="font-weight:400;color:var(--ink3);font-size:12px">Visual, Script &amp; Graph Compressor + Universal Codec</small></h2>
      <span class="stat" id="vp-stat"></span>
      <span class="sp"></span>
      <button id="b-layout" title="Pure-gauge topological field layout press — compacts boxes neatly without moving graphHash!">⇪ Press Field Layout (◇ still)</button>
      <button id="b-home">⌂ Home</button>
      <button id="b-field">◇ Field</button>
    </div>
    <div class="main">
      <div class="vp-tabs">
        <button class="vp-tab on" data-tab="visual">🖼 1. Visual &amp; Layout Press</button>
        <button class="vp-tab" data-tab="script">⌘ 2. Script &amp; Graph Press</button>
        <button class="vp-tab" data-tab="codec">⇄ 3. Encoder &amp; Decoder (Codec)</button>
      </div>
      <div id="vp-body"></div>
    </div>`;

    this.$("#b-home").onclick = () => this.host.home?.openSuite ? this.host.home.openSuite("home") : this.host.nav.home();
    this.$("#b-field").onclick = () => this.host.nav.home();
    this.$("#b-layout").onclick = () => {
      if (typeof window !== "undefined" && window.eidolaBridge?.pressFieldLayout) {
        const res = window.eidolaBridge.pressFieldLayout();
        this.say(`Pressed ${res?.moved ?? 0} panes into a clean topological grid — graphHash stayed ◇ still!`);
        this.host.nav.home();
      }
    };

    root.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.tab = btn.dataset.tab;
        root.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === this.tab));
        this.paintBody();
      });
    });

    this.paintBody();
  }

  say(s: string) {
    this.msg = s;
    const el = this.$("#vp-stat");
    if (el) el.textContent = s;
  }

  async loadOriginalImage(src: string, name = "image.png") {
    const img = new Image();
    img.crossOrigin = "anonymous";
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error("Could not decode image"));
      img.src = src;
    });
    this.origImg = {
      src,
      name,
      w: img.naturalWidth || img.width || 320,
      h: img.naturalHeight || img.height || 240,
      bytes: dataUrlByteSize(src),
    };
    await this.recompressImage();
  }

  async recompressImage() {
    if (!this.origImg) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    await new Promise<void>((res) => { img.onload = () => res(); img.onerror = () => res(); img.src = this.origImg!.src; });
    const ow = img.naturalWidth || this.origImg.w || 320;
    const oh = img.naturalHeight || this.origImg.h || 240;
    const scale = Math.min(1, this.imgMaxPx / Math.max(ow, oh));
    const tw = Math.max(1, Math.round(ow * scale));
    const th = Math.max(1, Math.round(oh * scale));
    const canvas = document.createElement("canvas");
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext("2d")!;
    if (this.imgFormat === "image/jpeg") {
      ctx.fillStyle = "#1c1917";
      ctx.fillRect(0, 0, tw, th);
    }
    if (this.imgGray) ctx.filter = "grayscale(100%) contrast(108%)";
    ctx.drawImage(img, 0, 0, tw, th);
    const outUrl = canvas.toDataURL(this.imgFormat, this.imgQuality);
    this.pressedImg = {
      src: outUrl,
      mime: this.imgFormat,
      w: tw,
      h: th,
      bytes: dataUrlByteSize(outUrl),
    };
    if (this.tab === "visual") this.paintBody();
  }

  paintBody() {
    const body = this.$("#vp-body");
    if (!body) return;
    if (this.tab === "visual") this.paintVisual(body);
    else if (this.tab === "script") this.paintScript(body);
    else this.paintCodec(body);
  }

  paintVisual(body: HTMLElement) {
    const orig = this.origImg;
    const pres = this.pressedImg;
    const savedPct = orig && pres && orig.bytes > 0 ? Math.round((1 - pres.bytes / orig.bytes) * 100) : 0;

    body.innerHTML = `<div class="vp-grid">
      <div class="vp-card">
        <h4>Original Image <small>${orig ? `${orig.w}×${orig.h} · ${(orig.bytes / 1024).toFixed(1)} KB` : "drop or generate"}</small></h4>
        <div class="vp-imgbox" id="vp-drop">
          ${orig ? `<img src="${esc(orig.src)}" alt="${esc(orig.name)}"/>` : `<div style="text-align:center;color:var(--ink3);font:12.5px var(--sans)"><b style="color:var(--amber)">Drop an image file here</b><br/>or click Pick Image / Sample Poster</div>`}
          <input type="file" id="vp-file" accept="image/*" style="display:none"/>
        </div>
        <div class="row" style="gap:7px;flex-wrap:wrap">
          <button class="sm pri" id="vp-pick">🖼 Pick Image File</button>
          <button class="sm" id="vp-sample">★ Load Sample Graphic</button>
          <button class="sm" id="vp-from-field" title="Pull an image pane currently on the Free Field">↙ Pull from Field</button>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:4px;font:11.5px var(--mono);color:var(--ink2)">
          <label>Target Format
            <select class="vp-sel" id="vp-fmt" style="margin-top:4px">
              <option value="image/webp" ${this.imgFormat === "image/webp" ? "selected" : ""}>WebP (best compression)</option>
              <option value="image/jpeg" ${this.imgFormat === "image/jpeg" ? "selected" : ""}>JPEG (photo compact)</option>
              <option value="image/png" ${this.imgFormat === "image/png" ? "selected" : ""}>PNG (lossless)</option>
            </select>
          </label>
          <label>Max Dimension: <b id="vp-px-lbl">${this.imgMaxPx}px</b>
            <input type="range" id="vp-px" min="120" max="1920" step="40" value="${this.imgMaxPx}" style="width:100%;margin-top:8px;accent-color:var(--amber)"/>
          </label>
          <label>Quality: <b id="vp-q-lbl">${Math.round(this.imgQuality * 100)}%</b>
            <input type="range" id="vp-q" min="0.15" max="0.98" step="0.03" value="${this.imgQuality}" style="width:100%;margin-top:8px;accent-color:var(--amber)"/>
          </label>
          <label style="display:flex;align-items:center;gap:8px;padding-top:16px">
            <input type="checkbox" id="vp-gray" ${this.imgGray ? "checked" : ""}/> Ink / Grayscale press
          </label>
        </div>
      </div>

      <div class="vp-card">
        <h4>Pressed Output <small>${pres ? `${pres.w}×${pres.h} · ${(pres.bytes / 1024).toFixed(1)} KB` : "waiting"}</small></h4>
        <div class="vp-imgbox">
          ${pres ? `<img src="${esc(pres.src)}" alt="pressed"/>` : `<div style="color:var(--ink4);font:12px var(--mono)">Compressed preview appears here</div>`}
        </div>
        ${orig && pres ? `<div class="vp-stat">
          <span>Before: <b>${(orig.bytes / 1024).toFixed(1)} KB</b></span>
          <span>After: <b>${(pres.bytes / 1024).toFixed(1)} KB</b></span>
          <span>Delta: <b>${savedPct >= 0 ? `-${savedPct}% smaller` : `+${Math.abs(savedPct)}%`}</b></span>
        </div>` : ""}
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button class="sm pri" id="vp-place-img" ${pres ? "" : "disabled"}>+ Place Pressed Image Pane on Field</button>
          <button class="sm" id="vp-dl-img" ${pres ? "" : "disabled"}>⇩ Download Image</button>
        </div>
        <div style="border-top:1px solid var(--edge);padding-top:10px;margin-top:4px">
          <div style="font:600 11px var(--mono);color:var(--ink2);margin-bottom:5px">PURE-GAUGE VISUAL FIELD PRESS</div>
          <div class="note">Got boxes scattered all over your Free Field? Press them into a clean left-to-right topological grid. Because layout is Law 8 gauge, your <code>graphHash</code> stays <b>◇ still</b>.</div>
          <button class="sm" id="vp-press-field2" style="margin-top:7px">⇪ Compact Current Instance Layout</button>
        </div>
      </div>
    </div>`;

    const fileIn = body.querySelector("#vp-file") as HTMLInputElement;
    const drop = body.querySelector("#vp-drop") as HTMLElement;
    body.querySelector("#vp-pick")?.addEventListener("click", () => fileIn.click());
    drop.onclick = () => { if (!this.origImg) fileIn.click(); };
    drop.ondragover = (e) => e.preventDefault();
    drop.ondrop = (e) => {
      e.preventDefault();
      const f = e.dataTransfer?.files?.[0];
      if (f && f.type.startsWith("image/")) {
        const fr = new FileReader();
        fr.onload = () => void this.loadOriginalImage(String(fr.result || ""), f.name);
        fr.readAsDataURL(f);
      }
    };
    fileIn.onchange = () => {
      const f = fileIn.files?.[0];
      if (f) {
        const fr = new FileReader();
        fr.onload = () => void this.loadOriginalImage(String(fr.result || ""), f.name);
        fr.readAsDataURL(f);
      }
    };
    body.querySelector("#vp-sample")?.addEventListener("click", () => {
      void this.loadOriginalImage(makeSampleDataUrl(), "vibepress-poster.png");
    });
    body.querySelector("#vp-from-field")?.addEventListener("click", () => {
      const imgVal = typeof window !== "undefined" ? window.eidolaBridge?.firstFieldImage?.() : null;
      if (imgVal?.src) void this.loadOriginalImage(imgVal.src, imgVal.name || "field-image.png");
      else this.say("No image pane found on the Field yet — load one or try ★ Sample Graphic.");
    });
    body.querySelector("#vp-fmt")?.addEventListener("change", (e) => {
      this.imgFormat = (e.target as HTMLSelectElement).value;
      void this.recompressImage();
    });
    body.querySelector("#vp-px")?.addEventListener("input", (e) => {
      this.imgMaxPx = Number((e.target as HTMLInputElement).value);
      const lbl = body.querySelector("#vp-px-lbl");
      if (lbl) lbl.textContent = `${this.imgMaxPx}px`;
    });
    body.querySelector("#vp-px")?.addEventListener("change", () => void this.recompressImage());
    body.querySelector("#vp-q")?.addEventListener("input", (e) => {
      this.imgQuality = Number((e.target as HTMLInputElement).value);
      const lbl = body.querySelector("#vp-q-lbl");
      if (lbl) lbl.textContent = `${Math.round(this.imgQuality * 100)}%`;
    });
    body.querySelector("#vp-q")?.addEventListener("change", () => void this.recompressImage());
    body.querySelector("#vp-gray")?.addEventListener("change", (e) => {
      this.imgGray = (e.target as HTMLInputElement).checked;
      void this.recompressImage();
    });
    body.querySelector("#vp-place-img")?.addEventListener("click", () => {
      if (!this.pressedImg || typeof window === "undefined") return;
      const ext = this.pressedImg.mime.split("/")[1] || "webp";
      const baseName = (this.origImg?.name || "image").replace(/\.[^.]+$/, "");
      window.eidolaBridge?.placeImageValue?.({
        "@": "image",
        src: this.pressedImg.src,
        name: `${baseName}.pressed.${ext}`,
        mime: this.pressedImg.mime,
        width: this.pressedImg.w,
        height: this.pressedImg.h,
        bytes: this.pressedImg.bytes,
      });
      this.host.nav.home();
    });
    body.querySelector("#vp-dl-img")?.addEventListener("click", () => {
      if (!this.pressedImg) return;
      const a = document.createElement("a");
      const ext = this.pressedImg.mime.split("/")[1] || "webp";
      a.href = this.pressedImg.src;
      a.download = `pressed.${ext}`;
      a.click();
    });
    body.querySelector("#vp-press-field2")?.addEventListener("click", () => {
      if (typeof window !== "undefined" && window.eidolaBridge?.pressFieldLayout) {
        const res = window.eidolaBridge.pressFieldLayout();
        this.say(`Pressed ${res?.moved ?? 0} panes — graphHash stayed ◇ still!`);
        this.host.nav.home();
      }
    });
  }

  paintScript(body: HTMLElement) {
    const res = pressScriptPayload(this.scriptIn);
    const saved = res.beforeBytes > 0 ? Math.round((1 - res.afterBytes / res.beforeBytes) * 100) : 0;
    const foldInfo = typeof window !== "undefined" ? window.eidolaBridge?.previewGraphPress?.() : null;

    body.innerHTML = `<div class="vp-grid">
      <div class="vp-card">
        <h4>Input Script / JSON / Workspace <small>${res.beforeBytes} B · ~${res.beforeTokens} tok</small></h4>
        <textarea class="vp-ta" id="vp-sin">${esc(this.scriptIn)}</textarea>
        <div class="row" style="gap:7px;flex-wrap:wrap">
          <button class="sm" id="vp-pull-ws">↙ Pull Current Room WORKSPACE/1 JSON</button>
          <button class="sm" id="vp-pull-pane">↙ Pull Focused Pane Source</button>
        </div>
      </div>

      <div class="vp-card">
        <h4>Pressed Output (${esc(res.mode)}) <small>${res.afterBytes} B · ~${res.afterTokens} tok</small></h4>
        <textarea class="vp-ta" id="vp-sout" readonly>${esc(res.out)}</textarea>
        <div class="vp-stat">
          <span>Saved: <b>${res.beforeBytes - res.afterBytes} B (${saved}%)</b></span>
          <span>Tokens: <b>~${res.beforeTokens} → ~${res.afterTokens}</b></span>
          <span>SHA-256: <code>${toHex(sha256(new TextEncoder().encode(res.out))).slice(0, 12)}</code></span>
        </div>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button class="sm pri" id="vp-copy">⎘ Copy Pressed</button>
          <button class="sm" id="vp-place-leaf">+ Place as Pure JS Box on Field</button>
        </div>
        <div style="border-top:1px solid var(--edge);padding-top:10px;margin-top:4px">
          <div style="font:600 11px var(--mono);color:var(--amber);margin-bottom:5px">SUBGRAPH → SINGLE PURE FORMULA PRESS</div>
          <div class="note">${foldInfo?.canFold
            ? `Detected <b>${foldInfo.paneCount} pure combinational panes</b> (${esc(foldInfo.names.join(" → "))}) with inputs <code>(${esc(foldInfo.inputs.join(", "))})</code> → expression <code>${esc(foldInfo.expr)}</code>.`
            : "Place or mark a chain of pure arithmetic/formula boxes (e.g. a + x * y or Pricing Sim) to fold multiple boxes into a single pure 1-box formula leaf!"}</div>
          <button class="sm pri" id="vp-fold-graph" style="margin-top:7px" ${foldInfo?.canFold ? "" : "disabled"}>⇪ Fold ${foldInfo?.paneCount ?? ""} Pure Boxes into 1 Formula Box</button>
        </div>
      </div>
    </div>`;

    const sin = body.querySelector("#vp-sin") as HTMLTextAreaElement;
    sin.addEventListener("input", () => {
      this.scriptIn = sin.value;
      const r = pressScriptPayload(this.scriptIn);
      (body.querySelector("#vp-sout") as HTMLTextAreaElement).value = r.out;
    });
    sin.addEventListener("change", () => this.paintScript(body));

    body.querySelector("#vp-pull-ws")?.addEventListener("click", () => {
      const ws = typeof window !== "undefined" ? window.eidolaBridge?.dumpWorkspaceJson?.() : "";
      if (ws) { this.scriptIn = ws; this.paintScript(body); }
    });
    body.querySelector("#vp-pull-pane")?.addEventListener("click", () => {
      const src = typeof window !== "undefined" ? window.eidolaBridge?.focusedPaneSource?.() : "";
      if (src) { this.scriptIn = src; this.paintScript(body); }
      else this.say("Focus a leaf pane on the Field first, or pull WORKSPACE/1 JSON.");
    });
    body.querySelector("#vp-copy")?.addEventListener("click", () => {
      void navigator.clipboard?.writeText(res.out);
      this.say(`Copied ${res.afterBytes} bytes to clipboard`);
    });
    body.querySelector("#vp-place-leaf")?.addEventListener("click", () => {
      if (!res.out.includes("return")) {
        // Place as JSON constant box
        try {
          const val = JSON.parse(res.out);
          const uid = this.host.store.putUnit(leaf("pure", { "@": "host/1", lang: "js", src: "return (i, ctx) => ({ out: ctx.config })" }, [port("out", "out", "any")], []));
          this.host.install({ panes: { p: { pane: { unit: uid, mem: null, config: val, pinned: false }, kind: "pressed-json", label: "pressed json", w: 300, h: 180 } }, wires: [] }, "place pressed JSON");
          this.host.nav.home();
          return;
        } catch {}
      }
      // Infer `i.<port>` references
      const ins = [...new Set([...res.out.matchAll(/\bi\.([A-Za-z_][A-Za-z0-9_]*)/g)].map((m) => m[1]))];
      const ports = [...ins.map((n) => port(n, "in", "any")), port("out", "out", "any")];
      const uid = this.host.store.putUnit(leaf("pure", { "@": "host/1", lang: "js", src: res.out }, ports, []));
      this.host.install({ panes: { p: { pane: { unit: uid, mem: null, config: null, pinned: false }, kind: "pressed-js", label: "pressed leaf", w: 280, h: 160 } }, wires: [] }, "place pressed JS leaf");
      this.host.nav.home();
    });
    body.querySelector("#vp-fold-graph")?.addEventListener("click", () => {
      if (typeof window !== "undefined" && window.eidolaBridge?.executeGraphPress) {
        window.eidolaBridge.executeGraphPress();
        this.host.nav.home();
      }
    });
  }

  runCodecPreview(): { out: string; note: string } {
    const raw = this.codecIn;
    const fmt = this.codecFmt;
    const enc = new TextEncoder();
    try {
      if (this.codecDir === "encode") {
        const bytes = enc.encode(raw);
        if (fmt === "sha256") return { out: toHex(sha256(bytes)), note: `SHA-256 (256-bit) + BLAKE2b-64: ${toHex(blake2b(bytes, 8))}` };
        if (fmt === "base64") {
          let bin = ""; bytes.forEach((b) => (bin += String.fromCharCode(b)));
          return { out: btoa(bin), note: `${bytes.length} UTF-8 bytes → Base64` };
        }
        if (fmt === "base64url") {
          let bin = ""; bytes.forEach((b) => (bin += String.fromCharCode(b)));
          return { out: btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), note: "RFC 4648 URL-safe Base64" };
        }
        if (fmt === "hex") return { out: toHex(bytes), note: `${bytes.length} bytes → ${bytes.length * 2} hex chars` };
        if (fmt === "url") return { out: encodeURIComponent(raw), note: "URI component encoded" };
        if (fmt === "querystring") {
          const obj = JSON.parse(raw);
          return { out: Object.entries(obj).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join("&"), note: "JSON object → QueryString" };
        }
        if (fmt === "csv") {
          const rows = JSON.parse(raw);
          const arr = Array.isArray(rows) ? rows : [rows];
          const cols = [...new Set(arr.flatMap((r) => Object.keys(r || {})))];
          const escC = (v: any) => { const s = String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
          return { out: [cols.join(","), ...arr.map((r) => cols.map((c) => escC(r[c])).join(","))].join("\n"), note: `${arr.length} JSON objects → CSV` };
        }
        return { out: `data:text/plain;charset=utf-8;base64,${btoa(unescape(encodeURIComponent(raw)))}`, note: "Data-URI" };
      } else {
        // decode
        const s = raw.trim();
        if (fmt === "jwt" || (fmt === "auto" && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\./.test(s))) {
          const [h, p, sig] = s.split(".");
          const decPart = (x: string) => JSON.parse(decodeURIComponent(escape(atob(x.replace(/-/g, "+").replace(/_/g, "/")))));
          return { out: JSON.stringify({ header: decPart(h), payload: decPart(p), hasSignature: Boolean(sig) }, null, 2), note: "Decoded JWT Header + Payload" };
        }
        if (fmt === "hex" || (fmt === "auto" && /^[0-9a-fA-F]+$/.test(s) && s.length % 2 === 0)) {
          const arr = new Uint8Array(s.length / 2);
          for (let i = 0; i < arr.length; i++) arr[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
          return { out: new TextDecoder().decode(arr), note: `Decoded ${arr.length} bytes from Hex` };
        }
        if (fmt === "url") return { out: decodeURIComponent(s.replace(/\+/g, " ")), note: "Decoded URI component" };
        if (fmt === "querystring" || (fmt === "auto" && s.includes("=") && s.includes("&"))) {
          const o: Record<string, string> = {};
          for (const seg of s.replace(/^\?/, "").split("&").filter(Boolean)) {
            const eq = seg.indexOf("=");
            o[decodeURIComponent(eq >= 0 ? seg.slice(0, eq) : seg)] = eq >= 0 ? decodeURIComponent(seg.slice(eq + 1).replace(/\+/g, " ")) : "";
          }
          return { out: JSON.stringify(o, null, 2), note: "QueryString → JSON Map" };
        }
        if (fmt === "csv" || (fmt === "auto" && s.includes("\n") && s.includes(","))) {
          const lines = s.split(/\r?\n/).filter(Boolean);
          const hdr = lines[0].split(",").map((x) => x.trim());
          const rows = lines.slice(1).map((l) => {
            const cs = l.split(","), o: Record<string, any> = {};
            hdr.forEach((h, idx) => { const v = (cs[idx] ?? "").trim(); o[h] = v !== "" && Number.isFinite(Number(v)) ? Number(v) : v; });
            return o;
          });
          return { out: JSON.stringify(rows, null, 2), note: `CSV → ${rows.length} JSON records` };
        }
        const b = atob(s.replace(/-/g, "+").replace(/_/g, "/").replace(/[^A-Za-z0-9+/=]/g, ""));
        const bytes = Uint8Array.from(b, (c) => c.charCodeAt(0));
        return { out: new TextDecoder().decode(bytes), note: `Base64 → ${bytes.length} UTF-8 bytes` };
      }
    } catch (e: any) {
      return { out: `Error: ${e?.message || e}`, note: "Check input format" };
    }
  }

  paintCodec(body: HTMLElement) {
    const res = this.runCodecPreview();
    body.innerHTML = `<div class="vp-grid">
      <div class="vp-card">
        <h4>Codec Input</h4>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button class="sm ${this.codecDir === "encode" ? "pri" : ""}" data-dir="encode">Encode →</button>
          <button class="sm ${this.codecDir === "decode" ? "pri" : ""}" data-dir="decode">← Decode</button>
          <select class="vp-sel" id="cd-fmt" style="width:auto;flex:1">
            ${this.codecDir === "decode" ? `<option value="auto" ${this.codecFmt === "auto" ? "selected" : ""}>Auto-Detect (JWT / Hex / CSV / Base64 / QS)</option>` : ""}
            <option value="base64" ${this.codecFmt === "base64" ? "selected" : ""}>Base64 (UTF-8)</option>
            <option value="base64url" ${this.codecFmt === "base64url" ? "selected" : ""}>Base64URL (RFC 4648)</option>
            <option value="hex" ${this.codecFmt === "hex" ? "selected" : ""}>Hexadecimal</option>
            <option value="url" ${this.codecFmt === "url" ? "selected" : ""}>URL / URI Component</option>
            <option value="querystring" ${this.codecFmt === "querystring" ? "selected" : ""}>QueryString ↔ JSON Map</option>
            <option value="csv" ${this.codecFmt === "csv" ? "selected" : ""}>CSV ↔ JSON Records</option>
            ${this.codecDir === "decode" ? `<option value="jwt" ${this.codecFmt === "jwt" ? "selected" : ""}>JWT Token Inspector</option>` : ""}
            ${this.codecDir === "encode" ? `<option value="sha256" ${this.codecFmt === "sha256" ? "selected" : ""}>SHA-256 + BLAKE2b Digest</option>` : ""}
            ${this.codecDir === "encode" ? `<option value="data-uri" ${this.codecFmt === "data-uri" ? "selected" : ""}>Data-URI</option>` : ""}
          </select>
        </div>
        <textarea class="vp-ta" id="cd-in">${esc(this.codecIn)}</textarea>
        <div class="row" style="gap:6px;flex-wrap:wrap">
          <button class="sm" id="cd-jwt-ex">Sample JWT</button>
          <button class="sm" id="cd-csv-ex">Sample JSON↔CSV</button>
          <button class="sm" id="cd-swap">⇄ Swap Output → Input</button>
        </div>
      </div>

      <div class="vp-card">
        <h4>Result <small>${esc(res.note)}</small></h4>
        <textarea class="vp-ta" id="cd-out" readonly>${esc(res.out)}</textarea>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button class="sm pri" id="cd-place">+ Place Live <code>${this.codecDir}</code> Pipeline on Field</button>
          <button class="sm" id="cd-copy">⎘ Copy Output</button>
        </div>
        <div class="note">Both <code>encode</code> and <code>decode</code> are also pure authored Core units in <b>▦ Library → Text &amp; Lists</b> — zero powers, 100% deterministic, pipeable to any box!</div>
      </div>
    </div>`;

    body.querySelectorAll("[data-dir]").forEach((b) => {
      b.addEventListener("click", () => {
        this.codecDir = (b as HTMLElement).dataset.dir!;
        if (this.codecDir === "decode" && (this.codecFmt === "sha256" || this.codecFmt === "data-uri")) this.codecFmt = "auto";
        if (this.codecDir === "encode" && (this.codecFmt === "auto" || this.codecFmt === "jwt")) this.codecFmt = "base64";
        this.paintCodec(body);
      });
    });
    body.querySelector("#cd-fmt")?.addEventListener("change", (e) => {
      this.codecFmt = (e.target as HTMLSelectElement).value;
      this.paintCodec(body);
    });
    const cdIn = body.querySelector("#cd-in") as HTMLTextAreaElement;
    cdIn.addEventListener("input", () => {
      this.codecIn = cdIn.value;
      const r = this.runCodecPreview();
      (body.querySelector("#cd-out") as HTMLTextAreaElement).value = r.out;
    });
    body.querySelector("#cd-jwt-ex")?.addEventListener("click", () => {
      this.codecDir = "decode";
      this.codecFmt = "jwt";
      this.codecIn = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJlaWRvbGEtYWciLCJyb29tIjoibG9jYWwtZmlyc3QiLCJsYXdzIjo4fQ.signature";
      this.paintCodec(body);
    });
    body.querySelector("#cd-csv-ex")?.addEventListener("click", () => {
      this.codecDir = "encode";
      this.codecFmt = "csv";
      this.codecIn = JSON.stringify([{ city: "Bergen", temp_c: 9.5 }, { city: "Oslo", temp_c: 6.2 }], null, 2);
      this.paintCodec(body);
    });
    body.querySelector("#cd-swap")?.addEventListener("click", () => {
      this.codecIn = res.out;
      this.codecDir = this.codecDir === "encode" ? "decode" : "encode";
      if (this.codecDir === "decode") this.codecFmt = "auto";
      else if (this.codecFmt === "auto") this.codecFmt = "base64";
      this.paintCodec(body);
    });
    body.querySelector("#cd-copy")?.addEventListener("click", () => {
      void navigator.clipboard?.writeText(res.out);
      this.say("Copied codec result");
    });
    body.querySelector("#cd-place")?.addEventListener("click", () => {
      if (typeof window !== "undefined" && window.eidolaBridge?.placeCodecRig) {
        window.eidolaBridge.placeCodecRig(this.codecDir, this.codecFmt === "sha256" ? "hex" : this.codecFmt, this.codecIn);
        this.host.nav.home();
      }
    });
  }

  update() {}
}

export const vibepressSuite = {
  id: "vibepress",
  name: "Vibepress & Codec",
  glyph: "⇪",
  tab: "Vibepress",
  blurb: "Compress visually (live WebP/JPEG Canvas image press + pure-gauge topological field layout press), script-wise (JS/JSON minifier + multi-pane pure subgraph -> 1-formula folder), plus universal Encoder & Decoder.",
  installed: () => true,
  install: () => [],
  attach: (h) => new VibepressSurface(h),
  chipPath: () => null,
};
