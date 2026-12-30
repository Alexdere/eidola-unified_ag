# Eidola `v0.6-base_ag` — Standalone Base, Cross-Core Formulas & Bazaar Recipes

`v0.6-base_ag` centers the project around a calm, unprefilled **Standalone `Eidola Base`** (`eidola-base_ag.html`) riding directly on the Merkle content-addressed **`@eidola/core`**, while keeping the full exploratory **`Eidola Home`** (`eidola-home-v4_ag.html`) and connective tissue (Bridge, Hermione, First-Futamura exporter) in lockstep.

![Standalone Eidola Base v0.6_ag running a live council-expr/1 formula](./assets/eidola-base-v06.png)

## What Lives in This Version Folder

| Artifact | Purpose |
| :--- | :--- |
| [`eidola-base_ag.html`](./eidola-base_ag.html) | Standalone unprefilled **Eidola Base** (`__EIDOLA_EDITION__ = "base"`, isolated `eidola/base/ui` & `eidola/base/session` storage, shared `eidola/mylib/1` & `eidola-bag-v1`). |
| [`eidola-home-v4_ag.html`](./eidola-home-v4_ag.html) | Full exploratory **Eidola Home** (`__EIDOLA_EDITION__ = "home"`) with VibeMath, Studio, Suites, and experimental rigs. |
| [`eidola-bridge-server_ag.mjs`](./eidola-bridge-server_ag.mjs) | Local bridge daemon serving `/` & `/base` → `eidola-base_ag.html`, `/home` → `eidola-home-v4_ag.html`, `/mcp`, Hermione worker, and `sample-recipes/*.eidola-recipe.html`. |
| [`sample-recipes/kinetic-energy.eidola-recipe.html`](./sample-recipes/kinetic-energy.eidola-recipe.html) | Self-booting offline Bazaar recipe for `0.5 * mass * speed^2` (`unit:a37b16c91085`, `council-expr/1`). |
| [`sample-recipes/unit-margin.eidola-recipe.html`](./sample-recipes/unit-margin.eidola-recipe.html) | Self-booting offline Bazaar recipe for `if price > 0 then (price - cost) / price * 100 else 0` (`unit:d4dffb3d8095`, `council-expr/1`). |

---

## Core vs. Base vs. Home vs. Connective Tissue

- **Core (`core/`, `oracle/`, `export/py/`)**: Zero-DOM content-addressed graph kernel with canonical hashing (CVE/1), pure/source/delay/effect separation, and strict 27-op `council-expr/1` expression calculus (2,048-step total, zero `eval`).
- **Standalone `Eidola Base` (`eidola-base_ag.html`)**: Unprefilled foundation edition — hides experimental Home buttons (`#vibemathbtn`, `#studiobtn`, `#suitebtn`), shows a calm `◇ EIDOLA · BASE ◇` welcome surface, keeps `◈ core` and `⚡ connect` front-and-center, and runs formulas natively through `council-expr/1`.
- **`Eidola Home` (`eidola-home-v4_ag.html`)**: Superset playground built on the same Core and connective tissue for rapid experimentation.
- **Connective Tissue (`hosts/bridge/`, `hosts/hermione/`, `head/src/bazaar-recipe.ts`)**: Local bridge + MCP server, Hermione bag/cortex memory with implicit behavioral reinforcement, and offline self-booting `.eidola-recipe.html` chips.

---

## Triple-Engine Parity (`council-expr/1`)

Informal formulas like `a + x times y`, `0.5 * mass * speed^2`, and `if price > 0 then (price - cost) / price * 100 else 0` compile directly via `head/src/formula.ts` into canonical **`council-expr/1`** ASTs (falling back cleanly to `js/sandbox-1` only for JS-only math functions like `sin`/`cos`/`sqrt`).

Verified bit-identical parity for `kinetic-energy` (`0.5 * mass * speed^2`):

| Engine | Tick 1 (`mass=70, speed=12`) | Tick 2 (`mass=100, speed=5`) | `sigmaHash` (Tick 1) | `outBlob` (Tick 1) |
| :--- | :---: | :---: | :--- | :--- |
| TypeScript `@eidola/core` | `5040` | `1250` | `835fd073c675d1e267a82015b421da3464f7f90f032adaed72340f99e2c81db7` | `blob:b5051ea148c139bcecc132e5fd424122f2931caf1c18133b3a9af83cfb395b2c` |
| Python `oracle/` | `5040.0` | `1250.0` | `835fd073c675d1e267a82015b421da3464f7f90f032adaed72340f99e2c81db7` | `blob:b5051ea148c139bcecc132e5fd424122f2931caf1c18133b3a9af83cfb395b2c` |
| First-Futamura `export/py/eidola_export.py` | `5040.0` | `1250.0` | Standalone Python step fn (no runtime) | Matches `5040.0` / `1250.0` |

Regression suites verified for `v0.6-base_ag`:
- `export/py/verify.py -n 100 --seed 7`: **91/91** workspaces (9 refused), 341 ticks matched
- `oracle/test_oracle.py`: **15/15** green
- `head` (`typecheck` + `units`): **0 errors**, `units-v02` 105, `units-v03` 50, `units-kit` 52, `polyglot-manifest` 14, `units-ag-v4` **32/32**
- Live browser checks (`1280×720`, 0 console/page errors): Eidola Base **11/11**, `kinetic-energy.eidola-recipe.html` **6/6**, `unit-margin.eidola-recipe.html` **6/6**

---

## Bazaar Self-Booting `.eidola-recipe.html` Chips

Any pane, `council-expr/1` formula, container chip, or `★ My Library` item can be exported as a single-file `.eidola-recipe.html` widget that:
1. Runs live **offline** in any browser (zero server, zero CDN, zero `eval`) — normalizing both `workspace/1` (`dumpWorkspace`) and canonical `unit/1` closures.
2. Embeds its exact Merkle `eidola-chip/1` closure in `<script type="application/vnd.eidola-chip+json" id="eidola-chip-payload">`.
3. **Drags back** onto any Eidola Base or Home canvas (or pastes/imports) to restore the exact content-addressed unit.

![Unit Margin standalone Bazaar recipe running offline](./assets/unit-margin-recipe-v06.png)

---

## Hermione Implicit Behavioral Reinforcement

In `head/src/bag-store.ts` and `head/src/bag-suite.ts`, a missed Clerk search arms `lastMiss`; selecting a Recent Ledger Head shortly afterward calls `recordImplicitSelection(target)` (`teach(..., 6)`), learning zero-overlap personal codewords passively. `BrowserBag.teachAssociation()` also guards against the antiparallel unit-norm renormalization trap (`dot < -0.25`) so corrected terms flip cleanly positive.
