# Eidola Unified: Deep-Dive Genealogy, NTDB + Hermione & Spatial Ecosystem (`_ag`)

> [!IMPORTANT]
> **The Steve Jobs / Eidola Litmus Test**
> 1. **Is it invariant enough?** Dragging, zooming, folding, switching View Instances (`1, 2, 3…`), writing notes directly on the background, pressing layout (`⇪ press`), or restyling themes must *never* move `graphHash` (`◇ still`). Every value leaving the store is history-independent; every declared pure tool evaluates deterministically across engines.
> 2. **Is it emergent enough?** *"The core is a grammar, not a dictionary."* `@eidola/core` stays 100% vocabulary-free. Complex capabilities — Home, VibeMath, Studio, Hermione + NTDB Bag, Smart `.xlsx` Importer, Universal Codec, Vibepress, and the Visual Concept Explainer — emerge as pure authored units, honest capability doors (`emit:bag`, `emit:db`, `emit:get`), and pure-gauge views over one shared room.
> 3. **Is immediate use dialed up to 10?** Open an empty room, `Alt+double-click` to write directly on the background, drag-draw a box, type informal math (`a + x times y`), drop an image or an Excel `.xlsx` workbook onto the canvas, or spawn a live visual concept lab into a clean Instance in one click.

![Wave Superposition Visual Explainer Lab, View Instances, Image Pane & Live scene/1 Oscilloscope](assets/eidola-v4-ag-wave-lab.png)

---

## 1. Untangling All Archives: Exact Genealogy & Ecosystem Map

Byte-level comparison across all seven uploaded files and archives reveals **one unbroken Eidola trunk** plus its **sibling local-first associative memory engine (NTDB → Hermione)**:

```mermaid
flowchart TD
  E0["Pre-Aug 2026 Sibling Precursors<br/>NTDB (mindb) · Hermione/Vault · graphmap · Closure"] --> E1["2026-08-21 to 08-25 (eidola-master.zip)<br/>Eight Laws · 5-Pass Tick · Liminal · AI Node<br/>'Core is a grammar, not a dictionary'"]
  E0 --> NT["NTDB_copy.zip -> ntdb-hermione.zip<br/>mindb falsification lab -> Hermione v0.2<br/>Ledger + FTS5 Clerk + 128-d BLAKE2b Intron Cortex<br/>Edit Lineage + Shadow Vaults + Emergent NTDB Towers"]
  E1 --> E6["2026-10-14 Restored Tree (eidola-master.zip)<br/>Vocabulary-free kernel · core / base / home naming<br/>Occurrence-scoped memory · 24 authored library leaves"]
  E6 --> A01["2026-11-12 alpha-0.1 Common Ancestor<br/>ADR-0001..0009 · Canonical pass order · checkLoops()<br/>Chip Calculus · Frozen Vectors · Python Oracle · CLI · Export"]

  A01 --> B1["Branch A · Nov 13 'Downward Truth Line'<br/>(Specs in eidola-master.zip)<br/>P2 Canonical Map Fix · Proposal Gate · GuardedJsHost"]
  A01 --> B2["Branch B · eidola-studio-0.3.zip<br/>'Python Daemon + Self-Authoring Studio Line'<br/>council-expr/1 pure AST · Example-gated promotion<br/>Versioned UI/Gauge Studio + inspect($0)"]
  A01 --> B3["Branch C · eidola_4.zip -> eidola-home-v4.html<br/>'Single-Room Head + Suites + Polyglot Workers'<br/>Field Kit · Graph-native Council · Workbench · Pyodide/Ruby"]

  B1 --> U["EIDOLA UNIFIED (_ag)<br/>Monorepo + Standalone Single-File HTML + MCP & Hermione Daemon"]
  B2 --> U
  B3 --> U
  NT --> U
```

### Archive Inventory

| Archive / File | Exact Identity | Role in Unified `_ag` |
|---|---|---|
| `eidola-master.zip` | **Provenance & Theory Canon** (Aug – Nov 2026) | Supplies the 26 foundational laws/books, [`docs/provenance-map.html`](provenance-map.html), and the `P2`/`E5` invariance diagnoses fixed in `@eidola/core` & `oracle/`. |
| `eidola-studio-0.3.zip` | **Council-Expr + Self-Authoring Gauge Studio** | `council-expr/1` (`ExprHost`) ported natively into both TS `@eidola/core` and Python `oracle/`; Example-Gated Authoring & Gauge Revision DAG embedded as `✦ Studio`. |
| `eidola_4.zip` | **Modular TS + Python Monorepo (`v0.5.0-dev`)** | Base modular trunk ([`core/`](../core/), [`oracle/`](../oracle/), [`spec/vectors/`](../spec/vectors/), [`grade/`](../grade/), [`export/py/`](../export/py/), [`cli/`](../cli/), [`head/src/`](../head/src/)). |
| `eidola-home-v4.html` & `eidola-ai-guide.md` | **Compiled `home-v4` Head + AI Protocol** | Reconstructed cleanly back into modular TypeScript ([`head/src/`](../head/src/)) so every new `_ag` feature compiles reproducibly via [`head/build-eidola-base.mjs`](../head/build-eidola-base.mjs) (updated guide at [`docs/eidola-ai-guide_ag.md`](eidola-ai-guide_ag.md)). |
| `NTDB_copy.zip` | **Complete `mindb` Research Lab + `hermione` v0.2 + 45 Pytests** | The superset archive: contains both the original `mindb` experiments (`mindb_ideas.py`, `mindb_intron.py`) and the full working `hermione` package (`45/45` tests green). |
| `ntdb-hermione.zip` | **Clean Distribution Snapshot of `hermione` v0.2** | Byte-identical code to `NTDB_copy/hermione/`; vendored into [`hosts/hermione/`](../hosts/hermione/) with JSON-lines daemon [`hosts/hermione/worker.py`](../hosts/hermione/worker.py). |

---

## 2. NTDB (`mindb`) & Hermione (`Bag` / `Vault`): Deep Dive & Two-Tier Integration

### What NTDB & Hermione Actually Are
Hermione + NTDB solves the personal data dump problem (*"drop years of notes, CSVs, JSONs, PDFs, and external drives into one bag with zero schema and zero GPU/LLM dependency — and have it learn how you think from every search"*).

Crucially, `NTDB_copy.zip` preserved the **falsification history** from early `mindb` to Hermione v0.2:

| Mechanism | Status | Why |
|---|---|---|
| Whole-query SHA-256 vector seeding (`mindb_ideas.py`) | **Falsified & Retired** | Avalanche effect destroys lexical/typo locality (`"bergen"` and `"bergn"` are orthogonal). |
| Unnormalized dot-product Hebbian updates | **Falsified & Retired** | Causes **loud-intron collapse** under Zipfian query traffic (popular chunks swallow unrelated queries). |
| Greedy-only top-K routing | **Falsified & Retired** | Causes cold-start lock-in; fixed by $\varepsilon$-exploration (`8%` random exploration slots). |
| Bloom filter as a **hard gate** | **Falsified & Retired** | Hard-pruning chunks that lack query tokens makes cross-vocabulary codeword learning (`"sparrow" → boat-log.md`) mathematically impossible! |
| **BLAKE2b signed feature hashing** (words + `^word$` char trigrams, `dim=128`, unit $L_2$ norm) | **Load-Bearing Win** | Instant sub-millisecond typo & morphological locality with zero model weights. |
| **~1.3 KB Introns** (`w_fast` + `w_slow` + byte-major 2048-bit `k=6` Bloom **additive bonus `+0.6`**) | **Load-Bearing Win** | Exact token matches get a `+0.6` boost while zero-overlap taught codewords still surface via `w_fast · q`! Unit-norm renormalization prevents loud-intron collapse. |
| **The Race (`Clerk` FTS/BM25 vs. `Cortex` Introns)** | **Load-Bearing Win** | Exact `Clerk` results act as automatic ground-truth labels on every query, reinforcing `w_fast` (`+0.08` pos / `-0.02` neg) with zero manual tagging. |
| **Edit Lineage (`parent_id`) + Intron Weight Inheritance** | **Load-Bearing Win** | Re-ingesting a revised file (`boat-log.md`) links `parent_id` and matches chunks by cosine (`>= 0.75`), copying `w_fast` + `w_slow` so revised files keep every taught association! |
| **External Vault Shadow Index (`presence` + `vault_id`)** | **Load-Bearing Win** | Unplugged drives remain searchable via their 1.3 KB Introns + Clerk text (`presence: "vaulted"`) and tell you *which* vault to plug in. |
| **Emergent NTDB Towers (`dream()`) & Computed Voice (`ask()`)** | **Load-Bearing Win** | Spherical k-means over `w_slow` precipitates cross-format topic **Towers** across `.md`, `.csv`, and `.json` with zero schema; `max(w_fast · q) > 0.35` separates taught codewords from true negative-space holes. |

### Two-Tier Architecture (Standalone Browser + Companion Disk Ecosystem)
Rather than forcing a choice between a zero-install single HTML file and a multi-gigabyte local corpus, Eidola now runs **both tiers seamlessly through one contract** ([`head/src/bag-store.ts`](../head/src/bag-store.ts)):
1. **Tier 0 — Standalone Browser (`browser-idb`)**: Pure-TypeScript RFC 7693 `blake2b`, 128-d signed feature hashing, byte-major 2048-bit Bloom bonus, BM25 `Clerk`, Intron `Cortex`, `parent_id` inheritance, `dream()` spherical k-means NTDB Towers, and Computed Voice `ask()`, persisted in `IndexedDB` (`eidola-bag-v1`). Works offline from `file://`!
2. **Tier 1 — Local Companion Daemon (`hermione-disk`)**: When [`eidola-bridge-server_ag.mjs`](../eidola-bridge-server_ag.mjs) is running, `BAG` auto-detects `/eidola/bag/status`, replays any unsynced browser drops up to Python [`hosts/hermione/worker.py`](../hosts/hermione/worker.py) (SQLite FTS5 + NumPy `cortex.npz`), mirrors remote ledger heads back into `IndexedDB` as offline `vaulted` shadow records, and exposes `hermione_*` MCP tools on `/mcp`!
3. **Graph-Native Core Doors**: Authored units `bagfind`, `bagstatus` (`emit:bag`), `bagput`, and `bagquery` (`world`) in [`head/src/library.ts`](../head/src/library.ts) let any Eidola pane wire live Hermione associative queries directly into formulas, filters, or `scene/1` charts while keeping `@eidola/core` 100% vocabulary-free.

---

## 3. Spatial Flow, Media, Data & Compression Additions (`v4_ag`)

| Capability | Key Files | Law 8 & Emergent Design |
|---|---|---|
| **View Instances (`1, 2, 3…`) & Spawn Destination** | [`head/src/eidola.ts`](../head/src/eidola.ts), [`head/index-eidola.html`](../head/index-eidola.html) | Numbered/named pure-gauge sub-spaces (`#instbar`) inside any view. Switching instances never moves `graphHash` (`◇ still`). Cross-instance wires stay live on every tick and render clickable `.inst-portal` badges (`⇢` / `⇠`) to jump across spaces. Toggle `spawn: here | +new` anytime. |
| **Direct Background Writing** | [`head/src/eidola.ts`](../head/src/eidola.ts) | `Alt+double-click` empty ground, click `✎ bg note` in `#basebar`, or right-click → `✎ write directly on background`. Drag to move, drag `.nrz` to widen, double-click to edit title + body inline. Pure gauge (`graphHash` stays `◇ still`). |
| **`★ My Library` Personal Shelf** | [`head/src/mylib.ts`](../head/src/mylib.ts), [`head/src/eidola.ts`](../head/src/eidola.ts) | Right-click any pane/chip/formula (`★ save to my library…`) or save from Inspector. Captures a self-contained `eidola-chip/1` Merkle unit closure + optional preset config/value/size into `localStorage["eidola/mylib/1"]` (survives `reset yes`, supports shelves & `.json` export/import). `#lib` is now a fixed overlay so opening Library never shifts `#sky`. |
| **First-Class Image Panes** | [`head/src/importer.ts`](../head/src/importer.ts), [`head/src/eidola.ts`](../head/src/eidola.ts) | Drop/paste/pick any PNG/JPEG/WebP/GIF/SVG (`🖼 image`) or paste a `data:image/*` / `https://` image URL. Stored as `{ "@": "image", src, name, mime, width, height, bytes }` with `image` lens and piped cleanly through wires. |
| **Smart `.xlsx` / CSV / TSV / JSON Importer + Universal `encode`/`decode`** | [`head/src/importer.ts`](../head/src/importer.ts), [`head/src/library.ts`](../head/src/library.ts) | Zero-dependency offline OpenXML `.xlsx` parser (ZIP Central Directory + `DecompressionStream("deflate-raw")` + `sharedStrings.xml` + `sheetN.xml`) + schema profiler & **Import Plan Modal** (*Table + Column Stats*, *`scene/1` Vector Bar Chart*, *Interactive Filter Rig*, or *Hermione Bag Ingest*). Paired with pure Core `encode` & `decode` units (`base64`, `hex`, `url`, `json`, `csv`, `jwt`, `utf8-bytes`). |
| **`⇪ Vibepress` (Visual & Script/Graph Press)** | [`head/src/vibepress-suite.ts`](../head/src/vibepress-suite.ts), [`head/src/eidola.ts`](../head/src/eidola.ts) | **Visual**: live HTML5 Canvas WebP/JPEG/PNG resizer & compressor (`-90%+` byte savings → 1-click field pane) + pure-gauge topological **Field Layout Press** (`⇪ press`, `◇ still`). **Script & Graph**: lexical JS/JSON/`WORKSPACE/1` minifier with token delta + multi-pane pure combinational subgraph → single 1-box formula leaf folder + interactive Codec workbench. |
| **`✦ Visual Explainer` Suite** | [`head/src/explain-suite.ts`](../head/src/explain-suite.ts), [`head/src/lens.ts`](../head/src/lens.ts) | Explains concepts by spawning live spatial rigs of background story notes (`① ②`), sliders, editable JS math boxes, SVG reference `image` cards, and reactive `scene/1` vector diagrams into a clean Instance. Includes 4 offline labs (*Wave Superposition*, *Bayes Square*, *Hermione Introns*, *Feedback Control*), instant offline topic synthesizer, `eidola-explain/1` JSON blueprint loader for MCP/AI agents, and optional live LLM synthesis. |

---

## 4. Verification Summary & Deliverables

- **Automated Suites (100% Green)**:
  - `@eidola/core` (`vitest`): **78 / 78** passed
  - `@eidola/base` Head (`units-v02`, `units-v03`, `units-kit`, `polyglot-manifest`, `units-ag-v4`): **241 / 241** checks passed
  - `@eidola/base` Council (`test:council`): **42 / 42** TAP tests passed
  - Python `oracle` (`test_oracle.py`): **15 / 15** passed
  - Python `hosts/hermione` (`pytest`): **45 / 45** passed
- **Key Deliverables in This Repo**:
  - Standalone Single-File App: [`eidola-home-v4_ag.html`](../eidola-home-v4_ag.html) (source built via [`head/build-eidola-base.mjs`](../head/build-eidola-base.mjs))
  - Full Unified Monorepo: [`core/`](../core/), [`oracle/`](../oracle/), [`head/`](../head/), [`hosts/`](../hosts/), [`cli/`](../cli/), [`export/`](../export/), [`grade/`](../grade/), [`spec/`](../spec/), [`docs/`](.)
  - Companion MCP + Hermione Bridge Server: [`eidola-bridge-server_ag.mjs`](../eidola-bridge-server_ag.mjs) (canonical source in [`hosts/bridge/eidola-bridge-server_ag.mjs`](../hosts/bridge/eidola-bridge-server_ag.mjs))
