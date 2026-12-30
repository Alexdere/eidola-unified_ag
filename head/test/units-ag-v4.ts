// Unified v4_ag tests: pure Core encode/decode units, BrowserBag (BLAKE2b introns, Bloom bonus,
// Clerk+Cortex Race, parent_id edit lineage, dream NTDB towers, Computed Voice ask),
// MyLibrary Merkle unit closure round-trip, and offline .xlsx / CSV / TSV / JSON Smart Importer.
import { Store, Value, unitId } from "../../core/src/index.js";
import { STARTER, unitOf } from "../src/library.js";
import { blake2b, encodeHashing, bloomBuild, BrowserBag } from "../src/bag-store.js";
import { extractUnitClosure, installClosureIntoStore } from "../src/mylib.js";
import { parseDelimitedText, parseJsonDataset, parseXlsxBytes } from "../src/importer.js";
import { done, eq, rig } from "./rig.js";
import { deflateRawSync } from "node:zlib";

function run1(lib: string, ins: Record<string, Value | undefined>, config?: Value, port = "out") {
  const panes: Record<string, { lib: string; config?: Value }> = { u: { lib, config } };
  const wires: Array<[string, string]> = [];
  for (const k of Object.keys(ins)) {
    if (ins[k] === undefined) continue;
    panes[`i_${k}`] = { lib: "const", config: ins[k] as Value };
    wires.push([`i_${k}.out`, `u.${k}`]);
  }
  const r = rig(panes, wires);
  r.tick();
  return r.val(`u.${port}`);
}

// ---- 1. Pure Core encode & decode authored units ----
const utf8Text = "Eidola ◈ Bergen æøå 2026";
const b64 = run1("encode", { x: utf8Text }, "base64");
eq("encode -> decode base64 UTF-8 round-trip", run1("decode", { s: b64 }, "base64"), utf8Text);

const hex = run1("encode", { x: "Hermione" }, "hex");
eq("encode hex", hex, "4865726d696f6e65");
eq("decode hex", run1("decode", { s: hex }, "hex"), "Hermione");

const urlEnc = run1("encode", { x: "a + x * y = 42" }, "url");
eq("encode -> decode url round-trip", run1("decode", { s: urlEnc }, "url"), "a + x * y = 42");

const rows: Value = [
  { city: "Bergen", mm: 2250 },
  { city: "Oslo", mm: 763 },
];
const csvOut = run1("encode", { x: rows }, "csv") as string;
eq("encode csv header + rows", csvOut.includes("city,mm") && csvOut.includes("Bergen,2250"), true);
eq("decode csv back to typed records", run1("decode", { s: csvOut }, "csv"), rows);

// ---- 2. Hermione Bag door declarations ----
eq(
  "Hermione Bag door powers declared cleanly",
  ["bagfind", "bagstatus", "bagput", "bagquery"].map((id) => unitOf(STARTER.find((a) => a.id === id)!).powers[0]),
  ["emit:bag", "emit:bag", "world", "world"],
);

// ---- 3. Pure-TS RFC 7693 BLAKE2b + Intron Cortex + Clerk Race + Lineage + Towers + Ask ----
{
  const digest = blake2b(new TextEncoder().encode("abc"), 16);
  eq("blake2b 16-byte digest length", digest.length, 16);

  const vec = encodeHashing("Bergen rain canvas");
  let normSq = 0;
  for (let i = 0; i < vec.length; i++) normSq += vec[i] * vec[i];
  eq("encodeHashing unit L2 norm (dim=128)", [vec.length, Math.abs(normSq - 1) < 1e-4], [128, true]);

  const bloom = bloomBuild(new Set(["bergen", "rain", "canvas"]));
  eq("bloomBuild 256-byte (2048-bit) filter", bloom.length, 256);

  const bag = new BrowserBag();
  const boat1 = await bag.ingest({ text: "Wooden hull caulking and sail rigging in Bergen fjord", name: "boat.md", kind: "file" });
  await bag.ingest({ text: "Eidola Law 8 gauge invariance and Merkle graphHash", name: "eidola.md", kind: "file" });
  await bag.ingest({ text: "Quarterly revenue and margin forecast 2026", name: "finance.csv", kind: "file" });

  // Teach cross-vocabulary codeword "sparrow" -> boat.md
  await bag.teachAssociation("sparrow", "boat.md");
  eq("teachAssociation makes w_fast confident on codeword 'sparrow'", bag.cortexIsConfident("sparrow"), true);

  // Revise boat.md with high cosine similarity -> inherits taught intron weights!
  const boat2 = await bag.ingest({
    text: "Wooden hull caulking and sail rigging in Bergen fjord — added winter tarp checklist",
    name: "boat.md",
    kind: "file",
  });
  eq("revised file records revision & inherits intron weights", [Boolean(boat1.entry_id), boat2.revisions, (boat2.inherited ?? 0) > 0], [true, 1, true]);

  // Run repeated queries so querylog records both the taught codeword and a real negative-space hole
  const sparrow1 = await bag.find("sparrow", 5);
  await bag.find("sparrow", 5);
  eq("Cortex recalls revised boat.md via inherited codeword 'sparrow' despite zero lexical overlap", sparrow1.results[0]?.name, "boat.md");

  await bag.find("quantum superconducting tokamak plasma", 5);
  await bag.find("quantum superconducting tokamak plasma", 5);

  const dreamRes = await bag.dream();
  eq("dream() discovers emergent NTDB towers", dreamRes.towers.length >= 1, true);

  const gapReport = await bag.ask("what am I missing?");
  const detail = gapReport.detail as { gaps: Array<[string, number]>; learned: Array<[string, number]> };
  eq(
    "Computed Voice separates taught codewords from true negative-space gaps",
    [detail.learned.some(([q]) => q === "sparrow"), detail.gaps.some(([q]) => q.includes("tokamak"))],
    [true, true],
  );
}

// ---- 4. MyLibrary Merkle Unit Closure ----
{
  const s1 = new Store();
  const libIds = new Map<string, string>();
  for (const def of STARTER) {
    // single-level leaves first
    if (!def.chip) libIds.set(def.id, s1.putUnit(unitOf(def)));
  }
  const addId = libIds.get("add")!;
  const closure = extractUnitClosure(s1, addId);
  eq("extractUnitClosure captures root Merkle unit", [closure.root, Object.keys(closure.units).length], [addId, 1]);

  const s2 = new Store();
  const reinstalledId = installClosureIntoStore(s2, closure);
  eq("installClosureIntoStore preserves exact content-addressed unitId", reinstalledId, addId);
}

// ---- 5. Smart Importer: CSV + JSON + Offline .xlsx (ZIP + deflate-raw + XML) ----
{
  const parsedCsv = parseDelimitedText("station,temp_c,active\nBergen,14.5,true\nTromso,6.2,false\n", ",", "weather.csv");
  eq("CSV profiler infers string, number & boolean types", parsedCsv.sheets[0].profiles.map((c) => c.kind), ["string", "number", "boolean"]);

  const parsedJson = parseJsonDataset('[{"city":"Bergen","mm":2250},{"city":"Oslo","mm":763}]', "rain.json");
  eq("JSON profiler extracts rows and numeric stats", [parsedJson?.sheets[0].rows.length, parsedJson?.sheets[0].profiles[1].max], [2, 2250]);

  // Build minimal valid OpenXML .xlsx in memory using raw deflate (method 8)
  function makeZip(files: Array<{ name: string; data: Uint8Array }>): Uint8Array {
    const locals: Uint8Array[] = [];
    const centrals: Uint8Array[] = [];
    let offset = 0;
    const enc = new TextEncoder();
    for (const f of files) {
      const nameBytes = enc.encode(f.name);
      const comp = new Uint8Array(deflateRawSync(f.data));
      const lh = new Uint8Array(30 + nameBytes.length + comp.length);
      const ldv = new DataView(lh.buffer);
      ldv.setUint32(0, 0x04034b50, true);
      ldv.setUint16(4, 20, true);
      ldv.setUint16(8, 8, true); // method 8 = deflate-raw
      ldv.setUint32(18, comp.length, true);
      ldv.setUint32(22, f.data.length, true);
      ldv.setUint16(26, nameBytes.length, true);
      lh.set(nameBytes, 30);
      lh.set(comp, 30 + nameBytes.length);
      locals.push(lh);

      const ch = new Uint8Array(46 + nameBytes.length);
      const cdv = new DataView(ch.buffer);
      cdv.setUint32(0, 0x02014b50, true);
      cdv.setUint16(4, 20, true);
      cdv.setUint16(6, 20, true);
      cdv.setUint16(10, 8, true);
      cdv.setUint32(20, comp.length, true);
      cdv.setUint32(24, f.data.length, true);
      cdv.setUint16(28, nameBytes.length, true);
      cdv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);
      centrals.push(ch);

      offset += lh.length;
    }
    const cdSize = centrals.reduce((a, b) => a + b.length, 0);
    const eocd = new Uint8Array(22);
    const edv = new DataView(eocd.buffer);
    edv.setUint32(0, 0x06054b50, true);
    edv.setUint16(8, files.length, true);
    edv.setUint16(10, files.length, true);
    edv.setUint32(12, cdSize, true);
    edv.setUint32(16, offset, true);

    const total = offset + cdSize + 22;
    const out = new Uint8Array(total);
    let p = 0;
    for (const b of locals) { out.set(b, p); p += b.length; }
    for (const b of centrals) { out.set(b, p); p += b.length; }
    out.set(eocd, p);
    return out;
  }

  const enc = new TextEncoder();
  const xlsxBytes = makeZip([
    {
      name: "xl/workbook.xml",
      data: enc.encode(`<?xml version="1.0"?><workbook><sheets><sheet name="Metrics" sheetId="1" r:id="rId1"/></sheets></workbook>`),
    },
    {
      name: "xl/sharedStrings.xml",
      data: enc.encode(`<?xml version="1.0"?><sst><si><t>Product</t></si><si><t>Revenue</t></si><si><t>Eidola</t></si><si><t>Hermione</t></si></sst>`),
    },
    {
      name: "xl/worksheets/sheet1.xml",
      data: enc.encode(
        `<?xml version="1.0"?><worksheet><sheetData>` +
        `<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row>` +
        `<row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2"><v>1250</v></c></row>` +
        `<row r="3"><c r="A3" t="s"><v>3</v></c><c r="B3"><v>980</v></c></row>` +
        `</sheetData></worksheet>`,
      ),
    },
  ]);

  const wb = await parseXlsxBytes(xlsxBytes, "metrics.xlsx");
  const sh = wb.sheets[0];
  eq("Offline .xlsx parser extracts sheet name, headers, and numeric rows", [sh.name, sh.columns, sh.rows.length, sh.rows[0]], [
    "Metrics",
    ["Product", "Revenue"],
    2,
    { Product: "Eidola", Revenue: 1250 },
  ]);
}

import { compileFormulaUnit, extractFormulaSource } from "../src/formula.js";
import { buildBazaarRecipeHtml, extractBazaarChipFromHtml } from "../src/bazaar-recipe.js";
import { BagClient } from "../src/bag-store.js";
import { dumpWorkspace, graph, pane, Engine, MemoryPersistence } from "../../core/src/index.js";

// ---- 6. v0.6: Cross-Core Informal Formula Compiler -> council-expr/1, Bazaar HTML & Implicit Reinforcement ----
{
  // Informal English math compiles straight to zero-eval cross-core council-expr/1
  const fUnit = compileFormulaUnit("a + x times y");
  const fBody = fUnit.body as { "@": string; lang: string; src: string };
  eq("compileFormulaUnit('a + x times y') targets council-expr/1", [fBody["@"], fBody.lang, fUnit.powers], ["host/1", "council-expr/1", []]);
  eq("extractFormulaSource decompiles council-expr/1 back to readable infix", extractFormulaSource(fUnit), "a + x * y");

  // Executes cleanly and respects multi-port absence in @eidola/core Engine
  const s = new Store(new MemoryPersistence());
  const fId = s.putUnit(fUnit);
  const srcA = s.putUnit(unitOf(STARTER.find((x) => x.id === "const")!));
  const ePartial = new Engine(s, graph({ a: pane(srcA, { config: 2 }), f: pane(fId) }, [{ from: ["a", "out"], to: ["f", "a"] }]));
  const rPart = ePartial.tick({ observed: ["f"] });
  eq("multi-port council-expr/1 stays silent when inputs are partial", rPart.sigma["f#out"], undefined);

  const eFull = new Engine(
    s,
    graph(
      { a: pane(srcA, { config: 2 }), x: pane(srcA, { config: 3 }), y: pane(srcA, { config: 4 }), f: pane(fId) },
      [
        { from: ["a", "out"], to: ["f", "a"] },
        { from: ["x", "out"], to: ["f", "x"] },
        { from: ["y", "out"], to: ["f", "y"] },
      ],
    ),
  );
  const rFull = eFull.tick({ observed: ["f"] });
  eq("council-expr/1 'a + x times y' evaluates 2 + 3*4 = 14", rFull.sigma["f#out"] ? s.blob(rFull.sigma["f#out"]) : undefined, 14);

  // Power expansion (`speed^2`) compiles to council-expr/1 `mul`
  const keUnit = compileFormulaUnit("0.5 * mass * speed^2");
  eq("compileFormulaUnit('0.5 * mass * speed^2') targets council-expr/1", (keUnit.body as { lang: string }).lang, "council-expr/1");

  // JS-only functions cleanly fall back to js/sandbox-1
  const sinUnit = compileFormulaUnit("sin(x) + 1");
  eq("compileFormulaUnit('sin(x) + 1') falls back to js/sandbox-1", (sinUnit.body as { lang: string }).lang, "js/sandbox-1");

  // Bazaar self-booting .html round-trip (zero secrets, lossless Merkle closure)
  const ws = dumpWorkspace(s, graph({ chip: pane(fId) }, []));
  const html = buildBazaarRecipeHtml({
    "@": "eidola-chip/1",
    label: "a + x times y",
    unitId: fId,
    seam: { cls: "pure", powers: [], doors: [], pure: true, leaves: 1, runtimes: ["council-expr/1"], keepsAlive: [], ports: fUnit.ports },
    badge: { tone: "pure", label: "core · expr/1", detail: "Zero-eval cross-core AST" },
    workspace: ws,
    presetValues: { a: 2, x: 3, y: 4 },
  });
  eq("Bazaar HTML embeds zero eval() and declares eidola-chip-payload", html.includes("eidola-chip-payload") && !html.includes("eval("), true);
  const extracted = extractBazaarChipFromHtml(html);
  eq("extractBazaarChipFromHtml recovers exact unitId & presetValues", [extracted?.unitId, extracted?.presetValues], [fId, { a: 2, x: 3, y: 4 }]);

  // Implicit behavioral reinforcement in BagClient (offline local mode)
  const client = new BagClient();
  client.preferLocalOnly = true;
  await client.local.ensureLoaded();
  await client.local.ingest({ text: "Norwegian timber cabin maintenance checklist and roof pitch notes", name: "cabin.md", kind: "file" });
  const miss = await client.find("hytte", 5);
  eq("missed Clerk query arms lastMiss", [miss.outcome?.clerk_ids.length, client.lastMiss?.query], [0, "hytte"]);
  const imp = await client.recordImplicitSelection("cabin.md");
  eq("implicit selection after miss learns codeword 'hytte' -> cabin.md", [imp.learned, imp.query, imp.target], [true, "hytte", "cabin.md"]);
  eq("implicit codeword 'hytte' makes w_fast confident", client.local.cortexIsConfident("hytte"), true);
  eq("Cortex ranks cabin.md #1 (explore=false) via implicitly learned codeword 'hytte'", client.local.cortexSearch("hytte", 5, false)[0]?.[0].split(":")[0], (await client.local.heads()).find((h) => h.name === "cabin.md")?.entry_id);
}

done("units-ag-v4");
