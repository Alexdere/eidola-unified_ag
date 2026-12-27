// Smart Importer (`importer.ts`) — Zero-Dependency Excel `.xlsx`, CSV/TSV, JSON & Image Loader (_ag)
//
// Parses real `.xlsx` workbooks offline using ZIP Central Directory + browser/Node
// `DecompressionStream("deflate-raw")` + XML parsing, profiles columns & statistics, and presents
// an interactive Import Plan Modal that builds live Eidola Core pipelines or drops into Hermione.

import { Value } from "../../core/src/index.js";

export interface ColumnProfile {
  name: string;
  kind: "number" | "string" | "boolean" | "mixed";
  nonEmpty: number;
  distinct: number;
  min?: number;
  max?: number;
  mean?: number;
  sum?: number;
  samples: string[];
}

export interface SheetData {
  name: string;
  columns: string[];
  rows: Array<Record<string, Value>>;
  profiles: ColumnProfile[];
}

export interface ImportedDataset {
  fileName: string;
  format: "xlsx" | "csv" | "tsv" | "json";
  bytes: number;
  sheets: SheetData[];
}

// ===================== Image File / Blob -> Eidola `{ "@": "image", ... }` =====================
export async function readImageFileToValue(file: File | Blob, fallbackName = "pasted-image.png"): Promise<Record<string, Value>> {
  const name = (file as File).name || fallbackName;
  const mime = file.type || "image/png";
  const bytes = file.size || 0;
  const dataUrl: string = await new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result || ""));
    fr.onerror = () => reject(fr.error || new Error("Failed reading image"));
    fr.readAsDataURL(file);
  });
  const dims = await probeImageDimensions(dataUrl);
  return {
    "@": "image",
    src: dataUrl,
    name,
    mime,
    width: dims.width,
    height: dims.height,
    bytes,
  };
}

export function probeImageDimensions(src: string): Promise<{ width: number; height: number }> {
  if (typeof Image === "undefined") return Promise.resolve({ width: 0, height: 0 });
  return new Promise((resolve) => {
    const img = new Image();
    const timer = setTimeout(() => resolve({ width: 0, height: 0 }), 3500);
    img.onload = () => {
      clearTimeout(timer);
      resolve({ width: img.naturalWidth || img.width || 0, height: img.naturalHeight || img.height || 0 });
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve({ width: 0, height: 0 });
    };
    img.src = src;
  });
}

// ===================== ZIP Reader + `deflate-raw` Decompressor for `.xlsx` =====================
async function inflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream !== "undefined") {
    const ds = new DecompressionStream("deflate-raw");
    const writer = ds.writable.getWriter();
    void writer.write(new Uint8Array(compressed));
    void writer.close();
    const buf = await new Response(ds.readable).arrayBuffer();
    return new Uint8Array(buf);
  }
  throw new Error("DecompressionStream not available in this runtime");
}

export async function unzipEntries(buf: Uint8Array): Promise<Map<string, Uint8Array>> {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocd = -1;
  const minPos = Math.max(0, buf.length - 65558);
  for (let i = buf.length - 22; i >= minPos; i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("Not a valid ZIP / .xlsx archive (EOCD missing)");
  const cdCount = dv.getUint16(eocd + 10, true);
  let ptr = dv.getUint32(eocd + 16, true);
  const dec = new TextDecoder("utf-8");
  const out = new Map<string, Uint8Array>();

  for (let n = 0; n < cdCount && ptr + 46 <= buf.length; n++) {
    if (dv.getUint32(ptr, true) !== 0x02014b50) break;
    const method = dv.getUint16(ptr + 10, true);
    const compSize = dv.getUint32(ptr + 20, true);
    const nameLen = dv.getUint16(ptr + 28, true);
    const extraLen = dv.getUint16(ptr + 30, true);
    const commentLen = dv.getUint16(ptr + 32, true);
    const localOff = dv.getUint32(ptr + 42, true);
    const name = dec.decode(buf.subarray(ptr + 46, ptr + 46 + nameLen));
    ptr += 46 + nameLen + extraLen + commentLen;

    if (name.endsWith("/") || localOff + 30 > buf.length) continue;
    if (dv.getUint32(localOff, true) !== 0x04034b50) continue;
    const lNameLen = dv.getUint16(localOff + 26, true);
    const lExtraLen = dv.getUint16(localOff + 28, true);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    const slice = buf.subarray(dataStart, dataStart + compSize);
    if (method === 0) {
      out.set(name, slice);
    } else if (method === 8) {
      out.set(name, await inflateRaw(slice));
    }
  }
  return out;
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&amp;/g, "&");
}

function colRefToIndex(ref: string): number {
  const letters = (/^[A-Za-z]+/.exec(ref) || [""])[0].toUpperCase();
  if (!letters) return -1;
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return idx - 1;
}

function parseSharedStringsXml(xml: string): string[] {
  const out: string[] = [];
  const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let m: RegExpExecArray | null;
  while ((m = siRe.exec(xml)) !== null) {
    const parts: string[] = [];
    const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
    let tm: RegExpExecArray | null;
    while ((tm = tRe.exec(m[1])) !== null) {
      parts.push(decodeXmlEntities(tm[1]));
    }
    out.push(parts.join(""));
  }
  return out;
}

function parseSheetXml(xml: string, shared: string[]): Array<Array<Value>> {
  const matrix: Array<Array<Value>> = [];
  const rowRe = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  let rm: RegExpExecArray | null;
  while ((rm = rowRe.exec(xml)) !== null) {
    const rowBody = rm[1];
    const rowVals: Array<Value> = [];
    let nextCol = 0;
    const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cm: RegExpExecArray | null;
    while ((cm = cellRe.exec(rowBody)) !== null) {
      const attrs = cm[1] || "";
      const inner = cm[2] || "";
      const refM = /\br="([A-Za-z]+\d+)"/.exec(attrs);
      const tM = /\bt="([^"]+)"/.exec(attrs);
      const colIdx = refM ? colRefToIndex(refM[1]) : nextCol;
      const targetIdx = colIdx >= 0 ? colIdx : nextCol;
      nextCol = targetIdx + 1;

      const t = tM ? tM[1] : "";
      let val: Value = "";
      if (t === "inlineStr") {
        const tm = /<t\b[^>]*>([\s\S]*?)<\/t>/.exec(inner);
        val = tm ? decodeXmlEntities(tm[1]) : "";
      } else {
        const vm = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(inner);
        const raw = vm ? decodeXmlEntities(vm[1]).trim() : "";
        if (t === "s") {
          val = shared[Number(raw)] ?? raw;
        } else if (t === "b") {
          val = raw === "1" || raw.toLowerCase() === "true";
        } else if (t === "str" || t === "e") {
          val = raw;
        } else if (raw !== "") {
          const num = Number(raw);
          val = Number.isFinite(num) ? num : raw;
        }
      }
      while (rowVals.length <= targetIdx) rowVals.push("");
      rowVals[targetIdx] = val;
    }
    if (rowVals.some((v) => v !== "" && v !== null)) matrix.push(rowVals);
  }
  return matrix;
}

function coerceScalar(v: Value): Value {
  if (typeof v === "number" || typeof v === "boolean" || v === null) return v;
  const s = String(v ?? "").trim();
  if (!s) return "";
  if (s.toLowerCase() === "true") return true;
  if (s.toLowerCase() === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(s)) {
    const n = Number(s);
    if (Number.isFinite(n)) return n;
  }
  return s;
}

export function profileRows(columns: string[], rows: Array<Record<string, Value>>): ColumnProfile[] {
  return columns.map((col) => {
    let nums = 0, strs = 0, bools = 0, nonEmpty = 0;
    let min = Infinity, max = -Infinity, sum = 0;
    const distinctSet = new Set<string>();
    const samples: string[] = [];
    for (const r of rows) {
      const v = r[col];
      if (v === "" || v === null || v === undefined) continue;
      nonEmpty++;
      const sv = typeof v === "object" ? JSON.stringify(v) : String(v);
      distinctSet.add(sv);
      if (samples.length < 3 && !samples.includes(sv)) samples.push(sv);
      if (typeof v === "number" && Number.isFinite(v)) {
        nums++;
        if (v < min) min = v;
        if (v > max) max = v;
        sum += v;
      } else if (typeof v === "boolean") {
        bools++;
      } else {
        strs++;
      }
    }
    const kind: ColumnProfile["kind"] =
      nonEmpty === 0 ? "string" :
      nums === nonEmpty ? "number" :
      bools === nonEmpty ? "boolean" :
      strs === nonEmpty ? "string" : "mixed";
    return {
      name: col,
      kind,
      nonEmpty,
      distinct: distinctSet.size,
      ...(nums > 0 ? { min, max, sum: +sum.toFixed(4), mean: +(sum / nums).toFixed(4) } : {}),
      samples,
    };
  });
}

function matrixToSheet(name: string, matrix: Array<Array<Value>>): SheetData {
  if (!matrix.length) return { name, columns: [], rows: [], profiles: [] };
  const maxCols = matrix.reduce((m, r) => Math.max(m, r.length), 0);
  const rawHdr = matrix[0];
  const seen = new Set<string>();
  const columns: string[] = [];
  for (let c = 0; c < maxCols; c++) {
    let base = String(rawHdr[c] ?? "").trim() || `col_${c + 1}`;
    let cand = base, seq = 2;
    while (seen.has(cand)) cand = `${base}_${seq++}`;
    seen.add(cand);
    columns.push(cand);
  }
  const rows = matrix.slice(1).map((r) => {
    const obj: Record<string, Value> = {};
    columns.forEach((col, i) => {
      obj[col] = coerceScalar(r[i] ?? "");
    });
    return obj;
  });
  return { name, columns, rows, profiles: profileRows(columns, rows) };
}

export async function parseXlsxBytes(buf: Uint8Array, fileName = "workbook.xlsx"): Promise<ImportedDataset> {
  const entries = await unzipEntries(buf);
  const dec = new TextDecoder("utf-8");
  const sharedXml = entries.get("xl/sharedStrings.xml");
  const shared = sharedXml ? parseSharedStringsXml(dec.decode(sharedXml)) : [];

  const wbXml = entries.get("xl/workbook.xml") ? dec.decode(entries.get("xl/workbook.xml")!) : "";
  const relXml = entries.get("xl/_rels/workbook.xml.rels") ? dec.decode(entries.get("xl/_rels/workbook.xml.rels")!) : "";
  const relMap = new Map<string, string>();
  const relRe = /<Relationship\b[^>]*?\bId="([^"]+)"[^>]*?\bTarget="([^"]+)"/g;
  let rm: RegExpExecArray | null;
  while ((rm = relRe.exec(relXml)) !== null) {
    const target = rm[2].replace(/^\/+/, "");
    relMap.set(rm[1], target.startsWith("xl/") ? target : `xl/${target}`);
  }

  const sheetDefs: Array<{ name: string; path: string }> = [];
  const shRe = /<sheet\b[^>]*?\bname="([^"]+)"[^>]*?(?:r:id="([^"]+)")?/g;
  let sm: RegExpExecArray | null;
  let fallbackIdx = 1;
  while ((sm = shRe.exec(wbXml)) !== null) {
    const sName = decodeXmlEntities(sm[1]);
    const rid = sm[2] || "";
    const resolved = (rid && relMap.get(rid)) || `xl/worksheets/sheet${fallbackIdx}.xml`;
    sheetDefs.push({ name: sName, path: resolved });
    fallbackIdx++;
  }
  if (!sheetDefs.length) {
    for (const k of [...entries.keys()].sort()) {
      if (/^xl\/worksheets\/sheet\d+\.xml$/i.test(k)) {
        sheetDefs.push({ name: k.replace(/^.*\//, "").replace(/\.xml$/i, ""), path: k });
      }
    }
  }

  const sheets: SheetData[] = [];
  for (const sd of sheetDefs) {
    const bytes = entries.get(sd.path);
    if (!bytes) continue;
    const matrix = parseSheetXml(dec.decode(bytes), shared);
    if (matrix.length) sheets.push(matrixToSheet(sd.name, matrix));
  }
  if (!sheets.length) sheets.push({ name: "Sheet1", columns: [], rows: [], profiles: [] });
  return { fileName, format: "xlsx", bytes: buf.byteLength, sheets };
}

export function parseDelimitedText(raw: string, sep: "," | "\t", fileName: string): ImportedDataset {
  const lines = String(raw || "").split(/\r?\n/).filter((l) => l.trim().length > 0);
  const parseLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = "", inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQ) {
        if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') inQ = false;
        else cur += ch;
      } else if (ch === '"') {
        inQ = true;
      } else if (ch === sep) {
        out.push(cur);
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur);
    return out;
  };
  const matrix = lines.map((l) => parseLine(l));
  const sheet = matrixToSheet(fileName.replace(/\.[^.]+$/, "") || "Sheet1", matrix);
  return {
    fileName,
    format: sep === "\t" ? "tsv" : "csv",
    bytes: new TextEncoder().encode(raw).byteLength,
    sheets: [sheet],
  };
}

export function parseJsonDataset(raw: string, fileName = "data.json"): ImportedDataset | null {
  try {
    const parsed = JSON.parse(raw);
    const arr: any[] | null = Array.isArray(parsed)
      ? parsed
      : (parsed && typeof parsed === "object"
          ? Object.values(parsed).find((v) => Array.isArray(v) && v.length > 0 && typeof v[0] === "object") as any[] | undefined ?? null
          : null);
    if (!arr || !arr.length || typeof arr[0] !== "object" || Array.isArray(arr[0])) return null;
    const cols = [...new Set(arr.slice(0, 200).flatMap((r) => Object.keys(r || {})))];
    const rows = arr.map((r) => {
      const o: Record<string, Value> = {};
      for (const c of cols) o[c] = (r?.[c] ?? null) as Value;
      return o;
    });
    return {
      fileName,
      format: "json",
      bytes: new TextEncoder().encode(raw).byteLength,
      sheets: [{ name: fileName.replace(/\.json$/i, ""), columns: cols, rows, profiles: profileRows(cols, rows) }],
    };
  } catch {
    return null;
  }
}

export async function parseSpreadsheetOrDataFile(file: File): Promise<ImportedDataset | null> {
  const low = (file.name || "").toLowerCase();
  if (low.endsWith(".xlsx")) {
    const ab = await file.arrayBuffer();
    return parseXlsxBytes(new Uint8Array(ab), file.name);
  }
  if (low.endsWith(".csv")) {
    return parseDelimitedText(await file.text(), ",", file.name);
  }
  if (low.endsWith(".tsv")) {
    return parseDelimitedText(await file.text(), "\t", file.name);
  }
  if (low.endsWith(".json")) {
    return parseJsonDataset(await file.text(), file.name);
  }
  return null;
}

// ===================== Interactive Smart Import Plan Modal =====================
const escHtml = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export type ImportPlanKind = "stats" | "filter" | "chart" | "bag";

export interface ImportPlanChoice {
  plan: ImportPlanKind;
  sheet: SheetData;
  dest: "here" | "new-instance";
  labelCol: string;
  numCol: string;
  filterCol: string;
  filterVal: string;
}

export function showImportPlanModal(
  dataset: ImportedDataset,
  curInstanceLabel: string,
  onPick: (choice: ImportPlanChoice) => void,
): void {
  document.getElementById("eidola-import-modal")?.remove();
  const wrap = document.createElement("div");
  wrap.id = "eidola-import-modal";
  wrap.style.cssText =
    "position:fixed;inset:0;z-index:210;background:rgba(15,13,12,.82);backdrop-filter:blur(7px);display:flex;align-items:center;justify-content:center;padding:20px;font-family:var(--sans)";

  let sheetIdx = 0;
  let dest: "here" | "new-instance" = "new-instance";

  const render = () => {
    const sh = dataset.sheets[sheetIdx] || dataset.sheets[0];
    const numCols = sh.profiles.filter((p) => p.kind === "number").map((p) => p.name);
    const strCols = sh.profiles.filter((p) => p.kind !== "number").map((p) => p.name);
    const defLabel = strCols[0] || sh.columns[0] || "label";
    const defNum = numCols[0] || sh.columns[1] || sh.columns[0] || "value";
    const defFilterCol = strCols[0] || sh.columns[0] || "";
    const defFilterSample = sh.profiles.find((p) => p.name === defFilterCol)?.samples[0] || "";

    wrap.innerHTML = `<div style="width:min(820px,96vw);max-height:88vh;overflow:auto;background:#26221f;border:1px solid var(--edge-lit);border-radius:14px;box-shadow:0 32px 80px rgba(0,0,0,.75);padding:18px 22px;color:var(--ink)">
      <div style="display:flex;align-items:center;gap:10px;border-bottom:1px solid var(--edge);padding-bottom:12px">
        <span style="font:700 11px var(--mono);color:var(--amber);border:1px solid var(--edge-lit);border-radius:6px;padding:2px 7px">${escHtml(dataset.format.toUpperCase())} IMPORTER</span>
        <b style="font-size:16px">${escHtml(dataset.fileName)}</b>
        <span style="font:11.5px var(--mono);color:var(--ink3)">${sh.rows.length} rows · ${sh.columns.length} cols · ${(dataset.bytes / 1024).toFixed(1)} KB</span>
        <span style="flex:1"></span>
        <button id="imp-x" style="font:14px var(--mono);color:var(--ink3);padding:2px 8px;border:1px solid var(--edge);border-radius:6px">✕</button>
      </div>

      <div style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;margin:12px 0;font:12px var(--mono)">
        ${dataset.sheets.length > 1
          ? `<label style="color:var(--ink2)">Sheet: <select id="imp-sheet" style="background:#181513;color:var(--ink);border:1px solid var(--edge);border-radius:6px;padding:4px 8px;font:12px var(--mono)">` +
            dataset.sheets.map((s, i) => `<option value="${i}" ${i === sheetIdx ? "selected" : ""}>${escHtml(s.name)} (${s.rows.length})</option>`).join("") +
            `</select></label>`
          : ""}
        <div style="display:flex;align-items:center;gap:6px;margin-left:auto">
          <span style="color:var(--ink3)">Land in:</span>
          <button type="button" data-dest="new-instance" style="padding:4px 10px;border-radius:999px;border:1px solid ${dest === "new-instance" ? "var(--amber)" : "var(--edge)"};background:${dest === "new-instance" ? "rgba(251,191,36,.14)" : "transparent"};color:${dest === "new-instance" ? "var(--amber)" : "var(--ink2)"}">+ New Instance (clean space)</button>
          <button type="button" data-dest="here" style="padding:4px 10px;border-radius:999px;border:1px solid ${dest === "here" ? "var(--amber)" : "var(--edge)"};background:${dest === "here" ? "rgba(251,191,36,.14)" : "transparent"};color:${dest === "here" ? "var(--amber)" : "var(--ink2)"}">Here (${escHtml(curInstanceLabel)})</button>
        </div>
      </div>

      <div style="border:1px solid var(--edge);border-radius:10px;overflow:auto;max-height:190px;background:#1b1816;margin-bottom:14px">
        <table style="width:100%;border-collapse:collapse;font:11.5px var(--mono)">
          <thead><tr style="border-bottom:1px solid var(--edge);color:var(--ink3);text-align:left">
            <th style="padding:6px 10px">Column</th><th style="padding:6px 10px">Type</th><th style="padding:6px 10px">Distinct</th><th style="padding:6px 10px">Stats / Range</th><th style="padding:6px 10px">Samples</th>
          </tr></thead>
          <tbody>
            ${sh.profiles.map((p) => `<tr style="border-bottom:1px solid rgba(255,255,255,.04)">
              <td style="padding:5px 10px;color:var(--amber);font-weight:600">${escHtml(p.name)}</td>
              <td style="padding:5px 10px;color:${p.kind === "number" ? "#6ee7b7" : "#93c5fd"}">${p.kind}</td>
              <td style="padding:5px 10px;color:var(--ink2)">${p.distinct}</td>
              <td style="padding:5px 10px;color:var(--ink2)">${p.min !== undefined ? `${p.min} … ${p.max} (μ=${p.mean})` : `${p.nonEmpty} filled`}</td>
              <td style="padding:5px 10px;color:var(--ink3)">${escHtml(p.samples.join(", "))}</td>
            </tr>`).join("")}
          </tbody>
        </table>
      </div>

      <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:14px;font:11.5px var(--mono);color:var(--ink2);background:rgba(0,0,0,.2);padding:9px 12px;border-radius:9px;border:1px solid var(--edge)">
        <label>Label / Group col: <select id="imp-lcol" style="background:#181513;color:var(--ink);border:1px solid var(--edge);border-radius:5px;padding:2px 6px;font:inherit">${sh.columns.map((c) => `<option value="${escHtml(c)}" ${c === defLabel ? "selected" : ""}>${escHtml(c)}</option>`).join("")}</select></label>
        <label>Metric (numeric) col: <select id="imp-ncol" style="background:#181513;color:var(--ink);border:1px solid var(--edge);border-radius:5px;padding:2px 6px;font:inherit">${sh.columns.map((c) => `<option value="${escHtml(c)}" ${c === defNum ? "selected" : ""}>${escHtml(c)}</option>`).join("")}</select></label>
        <label>Initial filter: <input id="imp-fval" value="${escHtml(defFilterSample)}" placeholder="contains…" style="background:#181513;color:var(--ink);border:1px solid var(--edge);border-radius:5px;padding:2px 7px;width:120px;font:inherit"/></label>
      </div>

      <div style="font:600 11px var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--ink3);margin-bottom:8px">Choose an Import Plan</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <button type="button" data-plan="stats" style="text-align:left;padding:12px 14px;border-radius:11px;border:1px solid var(--edge-lit);background:rgba(251,191,36,.09);transition:transform .12s">
          <div style="font:600 13.5px var(--sans);color:var(--amber)">📊 1. Table + Live Column Stats Pipeline</div>
          <div style="font:12px/1.45 var(--sans);color:var(--ink2);margin-top:4px">Spawns the sheet as a table box wired into a pure Core summary/group-by box computing totals, averages &amp; min/max on your chosen metric.</div>
        </button>
        <button type="button" data-plan="chart" style="text-align:left;padding:12px 14px;border-radius:11px;border:1px solid var(--edge);background:rgba(255,255,255,.03)">
          <div style="font:600 13.5px var(--sans);color:#6ee7b7">📈 2. Visual Vector Bar Chart (<code>scene/1</code>)</div>
          <div style="font:12px/1.45 var(--sans);color:var(--ink2);margin-top:4px">Wires the imported rows directly into a pure reactive <code>scene/1</code> SVG bar chart box + editable top-N slider.</div>
        </button>
        <button type="button" data-plan="filter" style="text-align:left;padding:12px 14px;border-radius:11px;border:1px solid var(--edge);background:rgba(255,255,255,.03)">
          <div style="font:600 13.5px var(--sans);color:#93c5fd">🔎 3. Interactive Filter &amp; Column Picker Rig</div>
          <div style="font:12px/1.45 var(--sans);color:var(--ink2);margin-top:4px">Builds a live search box → filter query box → matching rows table + extracted column list so you can slice immediately.</div>
        </button>
        <button type="button" data-plan="bag" style="text-align:left;padding:12px 14px;border-radius:11px;border:1px solid var(--edge);background:rgba(255,255,255,.03)">
          <div style="font:600 13.5px var(--sans);color:#f9a8d4">◈ 4. Ingest into Hermione + NTDB Bag</div>
          <div style="font:12px/1.45 var(--sans);color:var(--ink2);margin-top:4px">Drops every row into Hermione's append-only SHA-256 Ledger + Intron Cortex so it clusters into NTDB Towers, plus places a live search box.</div>
        </button>
      </div>
    </div>`;

    wrap.querySelector("#imp-x")?.addEventListener("click", () => wrap.remove());
    wrap.querySelector("#imp-sheet")?.addEventListener("change", (e) => {
      sheetIdx = Number((e.target as HTMLSelectElement).value) || 0;
      render();
    });
    wrap.querySelectorAll("[data-dest]").forEach((btn) => {
      btn.addEventListener("click", () => {
        dest = (btn as HTMLElement).dataset.dest as "here" | "new-instance";
        render();
      });
    });
    wrap.querySelectorAll("[data-plan]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const plan = (btn as HTMLElement).dataset.plan as ImportPlanKind;
        const labelCol = (wrap.querySelector("#imp-lcol") as HTMLSelectElement)?.value || defLabel;
        const numCol = (wrap.querySelector("#imp-ncol") as HTMLSelectElement)?.value || defNum;
        const filterVal = (wrap.querySelector("#imp-fval") as HTMLInputElement)?.value || "";
        wrap.remove();
        onPick({
          plan,
          sheet: sh,
          dest,
          labelCol,
          numCol,
          filterCol: labelCol,
          filterVal,
        });
      });
    });
  };

  wrap.addEventListener("click", (e) => {
    if (e.target === wrap) wrap.remove();
  });
  render();
  document.body.appendChild(wrap);
}
