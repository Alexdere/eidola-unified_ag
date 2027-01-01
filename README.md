# Eidola Unified (`_ag`)

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25868370.svg)](https://doi.org/10.5281/zenodo.25868370)
[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](./LICENSE)

**A local-first, content-addressed spatial computing and dataflow kernel with declared capability seams, gauge-invariant views, and non-neural associative memory.**

Units are boundaries with an interior; any graph of units, given a boundary, is a unit; two things are the same thing exactly when they are built the same way. Everything a unit may touch is declared on its seam, new information enters only through declared sources, and nothing runs unless someone downstream is looking.

![Eidola v4_ag — Wave Superposition Visual Explainer, View Instances, Image Panes & Live scene/1 Oscilloscope](docs/assets/eidola-v4-ag-wave-lab.png)

> **Status:** Active unified monorepo (`main`, versioned via folders under [`versions/`](versions/)). Latest snapshot: **[`versions/v0.6-base_ag/`](versions/v0.6-base_ag/)** — featuring unprefilled **Standalone `Eidola Base`** ([`eidola-base_ag.html`](eidola-base_ag.html)), cross-core `council-expr/1` formulas, self-booting offline **Bazaar `.eidola-recipe.html` chips**, Hermione implicit reinforcement, and the full exploratory [`eidola-home-v4_ag.html`](eidola-home-v4_ag.html). Dual-licensed under **`AGPL-3.0-or-later`** ([`LICENSE`](LICENSE) · [`COMMERCIAL_LICENSE.md`](COMMERCIAL_LICENSE.md) · [`ADR-0009`](docs/adr/0009-license.md)).

---

## Try It in 30 Seconds (Three Ways)

### 1. Zero-Install Single File (Browser, Offline)
- **Standalone `Eidola Base`** — [`eidola-base_ag.html`](eidola-base_ag.html): calm, unprefilled Core-first foundation edition (`◇ EIDOLA · BASE ◇`, isolated `eidola/base/ui` & `eidola/base/session`, shared `★ My Library` & `eidola-bag-v1`).
- **Exploratory `Eidola Home`** — [`eidola-home-v4_ag.html`](eidola-home-v4_ag.html): full playground with VibeMath, Studio, Suites, and experimental rigs.
- **Self-Booting Bazaar Recipes** — open [`kinetic-energy.eidola-recipe.html`](versions/v0.6-base_ag/sample-recipes/kinetic-energy.eidola-recipe.html) or [`unit-margin.eidola-recipe.html`](versions/v0.6-base_ag/sample-recipes/unit-margin.eidola-recipe.html) offline in any browser, or drag them onto any Eidola canvas to import their exact Merkle closure.

### 2. Local Companion Server (MCP + Python Hermione + Disk Vaults)
Requires Node.js ≥ 18 and Python ≥ 3.9 (install `numpy` for the disk-backed Hermione Cortex):

```bash
# Optional for Python Hermione disk engine:
# pip install numpy
node eidola-bridge-server_ag.mjs
```

- Standalone Base: `http://localhost:4100/eidola-base_ag.html` (also `/` and `/base`)
- Exploratory Home: `http://localhost:4100/eidola-home-v4_ag.html` (also `/home`)
- Hermione REST API: `/eidola/bag/{status,note,ingest,find,ask,teach,vault,metabolism,chunk}`
- MCP Streamable HTTP endpoint: `http://localhost:4100/mcp` (`tools/list`, `tools/call`, `resources/list`, `resources/read`)

### 3. Build & Verify From Source

```bash
cd core && npm ci && npm test                                # 78/78 kernel claims (Vitest)
cd ../head && npm ci && npm run build && npm run units       # rebuilds dist/eidola-home-v4_ag.html + 241 unit checks
npm run test:council                                         # 42/42 graph-native Council, Settings & Seam tests
cd ../oracle && python3 test_oracle.py && python3 conform.py # 15/15 stdlib Python reference core + golden vectors
cd ../hosts/hermione && PYTHONPATH=. pytest -q               # 45/45 Hermione + NTDB associative bag tests
```

*(Note: Python `oracle/` requires zero pip packages; `hosts/hermione/` uses `numpy` and `pytest` for testing. You can also run `./setup.sh` and `./check.sh` for the original full-suite runner including Playwright browser checks.)*

---

## Architecture

Dependencies flow strictly one way (`spec → core → hosts / cli / export / head → suites`). The kernel (`@eidola/core` and `oracle/`) holds **zero application vocabulary**:

```mermaid
flowchart TB
  subgraph L4["4 · Suites & Spatial Surfaces (Zero Private Truth)"]
    S1["Home v4 · Free Field · Quick Box · Scratch Drafts"]
    S2["View Instances (1, 2, 3…) · Direct Background Notes · ★ My Library"]
    S3["◈ Hermione Bag · ✦ Visual Explainer · ⇪ Vibepress & Codec"]
    S4["∑ VibeMath · ✦ Studio (council-expr/1) · ◈ Core Explorer · ⚡ Bridge / MCP"]
  end

  subgraph L3["3 · Head & Harness (head/src — Gauge Separation)"]
    H1["Invariance Pill (graphHash ◇ still) · Calm Focus Wires"]
    H2["Presentation Store (positions, labels, themes, instances, notes)"]
    H3["Capability Doors (emit:get · emit:now · emit:db · emit:bag · world)"]
  end

  subgraph L2["2 · Execution & Companion Hosts (hosts/ — Vocabulary Lives Here)"]
    X1["ExprHost (council-expr/1) · js/sandbox-1 Worker · Pyodide / Ruby"]
    X2["eidola-bridge-server_ag.mjs (Node 22 MCP + Disk Workspaces)"]
    X3["Hermione + NTDB Engine (hosts/hermione/worker.py — FTS5 + NumPy)"]
  end

  subgraph L1["1 · The Invariant Kernel (@eidola/core + Python oracle/)"]
    K1["CVE/1 Canonical Hashing & Canonical Blob Store"]
    K2["5-Pass Synchronous Tick + Spanning-Tree Frame Holonomy (checkLoops)"]
    K3["Store (G, B, M) + Liminal Drafts/Forwarding + Lineage Side-Ledger"]
    K4["Frozen Golden Vectors (spec/vectors) · Differential & Metamorphic Graders"]
  end

  L4 --> L3
  L3 -->|"7 seam arrows only"| L1
  L1 --> L2
  L3 <-->|"HTTP / MCP"| X2
  X2 <-->|"JSON-lines stdio"| X3
```

---

## What's Included in `v4_ag`

| Feature / Suite | What It Does |
|---|---|
| **Free Field, Quick Box & Writable Scratch Drafts** | Type informal math like `a + x times y` to auto-extract live variable ports, or write arbitrary notes in an undeclared scratch box until you `declare` (with **Force Declare** fallback if Core disagrees). |
| **View Instances (`1, 2, 3…`) & Direct Background Writing** | Keep a single room tidy with pure-gauge numbered/named Instances (`#instbar`), clickable cross-instance `.inst-portal` badges (`⇢`/`⇠`), and `spawn: here \| +new`. `Alt+double-click` empty ground (or click `✎ bg note`) to write draggable, resizable, inline-editable notes directly on the background — `graphHash` stays **`◇ still`**. |
| **`★ My Library` Personal Shelf** | Right-click any pane, formula, or chip → `★ save to my library…` to save a self-contained `eidola-chip/1` Merkle unit closure (with preset config/value/size) in `localStorage["eidola/mylib/1"]`, surviving `reset yes` with `.json` export/import. |
| **`◈ Hermione + NTDB Bag`** | Non-neural self-learning associative memory (`head/src/bag-store.ts` + `hosts/hermione/`): pure-TS RFC 7693 BLAKE2b 128-d signed feature hashing, 2048-bit Bloom **additive bonus** (`+0.6`), BM25 **Clerk** vs. **Intron Cortex** Race, `parent_id` edit-lineage weight inheritance, emergent cross-format **NTDB Towers** (`dream()`), external **Vault** shadow indexing, and deterministic zero-hallucination **Computed Voice** (`ask()`). Runs standalone in `IndexedDB` and auto-upgrades to Python FTS5 + NumPy when the companion server is running. |
| **Image Panes, Offline `.xlsx` Importer & Universal Codec** | Drag-and-drop, paste, or pick PNG/JPEG/WebP/GIF/SVG image panes (`{ "@": "image", ... }`), or drop **`.xlsx` / CSV / TSV / JSON** files for an offline zero-dependency parse (`DecompressionStream("deflate-raw")`) + 4-option **Import Plan Modal** (*Table + Column Stats*, *`scene/1` Vector Bar Chart*, *Interactive Filter Rig*, or *Hermione Bag Ingest*). Includes pure Core `encode` / `decode` units (`base64`, `hex`, `url`, `json`, `csv`, `jwt`, `utf8-bytes`). |
| **`⇪ Vibepress`** | **Visual:** HTML5 Canvas WebP/JPEG/PNG resizer & compressor with byte-savings preview + 1-click pure-gauge topological **Field Layout Press** (`⇪ press`, `◇ still`). **Script & Graph:** lexical JS/JSON/`WORKSPACE/1` minifier + token delta, pure combinational subgraph → 1-box formula leaf folder, and interactive Codec workbench. |
| **`✦ Visual Explainer`** | Explains concepts with live Eidola boxes — background story notes, sliders, editable JS math leaves, SVG reference image cards, and reactive `scene/1` `<svg>` vector diagrams — spawned into a clean Instance. Ships 4 offline labs (*Wave Superposition*, *Bayes Square*, *Hermione Introns*, *Feedback Control*), an instant offline topic synthesizer, `eidola-explain/1` JSON blueprint import, and optional live LLM synthesis. |
| **`∑ VibeMath` · `✦ Studio` · `◈ Core Explorer` · `⚡ Bridge`** | Informal math notebook with custom symbol definitions; `council-expr/1` pure AST authoring with mandatory example-gated promotion & Gauge/Theme Studio revisions; interactive Core 5-stage tick & 24-primitive explorer; live MCP & external runtime bridge. |

---

## The Eight Laws (In One Line Each)

1. **Boundary** — a unit is a boundary plus an interior; nothing reaches across except through ports.
2. **Closure** — interiors are opaque or are graphs of units; any graph plus a boundary is a unit.
3. **Identity** — same construction (and occurrence names), same unit; the hash represents it.
4. **Authority** — ports are satisfied by wires, powers only by the runtime; no composite binds a power.
5. **Novelty** — every value is a constant, a function of values, or a source's emission at a tick.
6. **Demand** — a unit runs when stale and alive; alive means observed, pinned, or upstream of either.
7. **Frame** — ports carry frames; conversions must agree around every loop.
8. **Gauge** — presentation is not content.

### Why Two Cores?
Identity is content and `sigma` is a map of hashes, so the independent TypeScript (`@eidola/core`) and stdlib Python (`oracle/`) implementations are graded to **bit-identical `sigma`** against frozen golden vectors (`spec/vectors/`). Metamorphic grading (`grade/metamorphic.py`) shuffles pane, wire, and unit order to prove invisible permutations never change a hash or value.

---

## Version Folders

New iterations are stored as self-contained folders directly on `main` (no extra git branches):

| Folder | Summary |
|---|---|
| [`versions/v0.6-base_ag/`](versions/v0.6-base_ag/) | **Standalone `Eidola Base`** (`eidola-base_ag.html`), cross-core `formula → council-expr/1` compiler with triple-engine parity (`TS == Python oracle == First-Futamura exporter`), self-booting offline **Bazaar `.eidola-recipe.html` chips**, and Hermione implicit behavioral reinforcement |

---

## Repository Map

| Path | Description |
|---|---|
| [`eidola-base_ag.html`](eidola-base_ag.html) | Pre-built standalone unprefilled **Eidola Base** `v0.6-base_ag` app (Core-first canvas, open directly in a browser) |
| [`eidola-home-v4_ag.html`](eidola-home-v4_ag.html) | Pre-built standalone single-file **Eidola Home** app (full exploratory playground) |
| [`versions/`](versions/) | Self-contained release snapshots on `main` (starting with [`versions/v0.6-base_ag/`](versions/v0.6-base_ag/)) |
| [`eidola-bridge-server_ag.mjs`](eidola-bridge-server_ag.mjs) | Convenience root copy of the zero-dependency Node 22 MCP + Hermione daemon |
| [`EIDOLA-UNIFIED-ARCHITECTURE_ag.md`](EIDOLA-UNIFIED-ARCHITECTURE_ag.md) | Full archive genealogy, NTDB/Hermione falsification table, and architectural collapse report |
| [`spec/`](spec/) | CVE/1 (canonical encoding & hash), CORE/1 (units, panes, wires, `sigma`, 5-pass tick), frozen golden vectors |
| [`core/`](core/) | `@eidola/core` — zero-dependency TypeScript kernel + `ExprHost` (`council-expr/1`) + Vitest suite |
| [`oracle/`](oracle/) | Independent stdlib Python reference implementation + conformance & differential graders |
| [`grade/`](grade/) | Metamorphic invariance grader across both cores |
| [`head/`](head/) | `@eidola/base` — modular TypeScript browser head, authored unit library, all suites, bundler & tests |
| [`hosts/bridge/`](hosts/bridge/) | Canonical source of the thin Node 22 MCP, workspace vault, and Hermione bridge daemon |
| [`hosts/hermione/`](hosts/hermione/) | Vendored Hermione v0.2 + NTDB (`mindb`) research code, JSON-lines `worker.py`, and 45 pytests |
| [`cli/`](cli/) | Headless CLI (`cli/eidola.py` over the Python oracle; `check · run · replay · export · grade`) |
| [`export/`](export/) | First-Futamura code exporter (specializes a graph tick into standalone Python with no runtime) |
| [`examples/`](examples/) | Sample workspaces for CLI smoke testing |
| [`research/`](research/) | Scripts backing the measurements in [`docs/5-foundations/`](docs/5-foundations/) |
| [`docs/`](docs/) | Eight Laws, Architecture, ADRs `0001..0012`, `eidola-ai-guide_ag.md`, `EXPRESSION-LANGUAGE.md`, `inside-eidola-base.html`, `provenance-map.html` |
| [`STATUS.md`](STATUS.md) · [`CHANGELOG.md`](CHANGELOG.md) | Detailed alpha contract, history, and known limits |

---

## Further Reading

- [`EIDOLA-UNIFIED-ARCHITECTURE_ag.md`](EIDOLA-UNIFIED-ARCHITECTURE_ag.md) — genealogy across all 7 source archives and the NTDB → Hermione falsification audit
- [`docs/eidola-ai-guide_ag.md`](docs/eidola-ai-guide_ag.md) — guide for connecting external AI agents via MCP / `eidola-explain/1`
- [`docs/1-laws/eight-laws-introduction.md`](docs/1-laws/eight-laws-introduction.md) — plain-language introduction to the Eight Laws
- [`docs/5-foundations/formal-foundations.md`](docs/5-foundations/formal-foundations.md) — formal algebra, frame holonomy, and proofs
- [`docs/EXPRESSION-LANGUAGE.md`](docs/EXPRESSION-LANGUAGE.md) — `council-expr/1` capability-free pure AST spec

---

## License, Citation & Provenance
- **Dual License:** Free and open-source under **GNU `AGPL-3.0-or-later`** ([`LICENSE`](LICENSE)) — derivatives and network-accessible services must remain open and preserve [`NOTICE`](NOTICE). For closed-source / proprietary commercial integration, see [`COMMERCIAL_LICENSE.md`](COMMERCIAL_LICENSE.md) ([`ADR-0009`](docs/adr/0009-license.md)). Contributors grant dual-licensing rights per [`CONTRIBUTING.md`](CONTRIBUTING.md).
- **Citation & DOI:** Click GitHub's *"Cite this repository"* button ([`CITATION.cff`](CITATION.cff)). Concept DOI: [`10.5281/zenodo.25868370`](https://doi.org/10.5281/zenodo.25868370) ([`.zenodo.json`](.zenodo.json)).
- **Cryptographic Provenance:** [`PROVENANCE_MANIFEST.json`](PROVENANCE_MANIFEST.json) anchors every file under Eidola's canonical `CVE/1` SHA-256 root (`content_cve1_root`). Tag pushes (`v*`) automatically run [`.github/workflows/provenance-release.yml`](.github/workflows/provenance-release.yml) to verify the manifest and attach `SHA256SUMS.txt`, RFC-3161 FreeTSA `.tsr`, and OpenTimestamps `.ots` proofs to the GitHub Release.
- **Portable Kit:** [`tools/provenance_kit/`](tools/provenance_kit/README.md) provides `stamp_repo.mjs` (`--init` / `--verify`) and `batch_github_provenance.mjs` (`--audit` / `--apply --tag`).

