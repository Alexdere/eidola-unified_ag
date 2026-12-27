# Parked — what didn't work too well

This is where things go when we set them aside instead of growing them. Parking is not deletion:
the code stays in the tree, still builds, and where it had tests they still run. What changes is
that the chrome stops offering it (no tab, no home card, no help line, no suggestion, no option row).
Typing its verb still works and says it is parked. To unpark an item, take it out of
`head/src/parked.ts` and put its chrome back; the entry below says what that would take.

Branch `base-v0.5-dev`; parking commit `69c7742`, this file `16c29c5`, audit additions below (from `de2b57e`).

## Name check

The request named four things: *projection, atlas, workshop, ai-tools*. Only "workshop" is a
literal label in the head. The other three were matched to what they most plausibly meant:

| asked | what it is in the code |
|---|---|
| projection | the **media** view: a second copy of the free view with "generous lenses", i.e. a projection of the same room |
| atlas | the **inspect** view (the old workstation's every-pane map) and the `suites/reconstruction-atlas` placeholder. The kernel's frame atlas (Law 7) is not head UI and was not touched |
| workshop | the kit's name for the **systems** view, plus the "in the workshop" chip links |
| ai-tools | the `ai` / `talk` assembly and the base room's own key / model / endpoint fields in options |

If one of these guesses is wrong, the fix is a one-line change to `parked.ts`.

## Parked items

### 1. The media view ("projection")
- **What it was:** a second free-placement view with `rich: true` lenses. It came with every new room as a tab.
- **Why parked:** it was a projection of the same room with bigger renderings and no members of its own. In practice it was an empty tab that only confused people about which view held their work.
- **Where:** `head/src/eidola.ts` (`View.rich`, `renderValue` lens choice, `parkedView()`), `head/src/parked.ts`. It is no longer in `emptyPresent()`; sessions saved earlier keep it, and the tab strip hides it unless it is active.
- **Still reachable:** `view media`. Test: `head/verify.mjs` ("systems shows all vs media").
- **What would bring it back:** a real use for per-view presentation, such as a reading or presenting mode with its own member set and layout. Focus mode (v0.5) covers the "make one box big" case.

### 2. The inspect view ("atlas")
- **What it was:** a view showing every pane and wire with the inspector open and the hash showing. It was the retired workstation, folded into the base.
- **Why parked:** it duplicated the systems view plus a toggle. The **workbench** now does the same job explicitly, with tables for units, ports, wires, doors, the tape and seams.
- **Where:** `inspectView()` in `head/src/eidola.ts` now opens the workbench with the inspector. `View.inspect` is still honoured for old sessions.
- **Still reachable:** `view inspect`, `workstation`, `inspector` (all land in the workbench). Test: `head/audit.mjs` W1.
- **What would bring it back:** nothing planned. The workbench is the successor.

### 3. The workshop tab
- **What it was:** in the field kit, the systems view was renamed "workshop", and chips had "in the workshop" links.
- **Why parked:** it showed every pane but explained nothing. The user asked for a more explicit, higher-contrast place: the **workbench**. Chip links now say what they do ("open chip", "open on the field").
- **Where:** `openKit()` / `closeKit()` naming. The `workshop <suite>` verb and `nav.workshop()` remain, since they open a chip's interior on the field.

### 4. The `ai` talk assembly and the room's own model fields ("ai-tools")
- **What it was:** `ai [container]` built six panes (you, context, join, ask, reply, show). The options panel had key / model / endpoint fields for it.
- **Why parked:** without a key it does nothing visible, and it is a demo rather than a tool. Model access that matters lives in Council and in Make (agent authoring), which keep the "models, keys & profiles" settings.
- **Where:** `makeAI()` in `head/src/eidola.ts`, and the `ask` / `reply` / `context` library units, which are unchanged. The options rows were removed. `#o-models` and `#o-forget` remain.
- **Still reachable:** `ai`, `talk`, `chat`, `key <k>`. Tests: `head/verify8.mjs`, `head/regress.mjs`, `head/audit.mjs` (the ai cases).
- **What would bring it back:** a talk unit that works offline through a fixture model, or a door-based assistant that authors units (that is Make's direction).

## Recorded earlier (already set aside before v0.5)

- **The workstation** (`head/legacy/`): a prim-based debug head, retired 2026-10-14 (`head/legacy/README.md`). Successor: inspect view, then workbench.
- **Suite placeholders** `suites/home`, `suites/signal-harbor`, `suites/reconstruction-atlas`: README stubs only; the code lives elsewhere or is unbuilt.

## Audit, v0.5 — other weak spots

After parking the four named items, every omnibar verb was checked for a test that uses it, and
every surface was run through `head/coherence.mjs` (build → write down → read back in a fresh
browser → compare). This found no more features to park, but it did find four real defects,
all fixed rather than parked, plus three limits that stay and are written down here.

### Fixed (not parked)
| found by | what was wrong | fix |
|---|---|---|
| coherence.mjs (field) | **The dump box lost memory.** The WORKSPACE/1 file had no memory, lineage or tick index, so a running total of 4 came back as 0 when the file was loaded | the box now writes and reads `memory`, `lineage`, `tick` (still no layout, names or key). The test keeps a negative control: the old memory-less file must be caught |
| coherence.mjs (all) | **A reload was two ticks.** `load()` ticked once to settle, then the constructor ticked again, so a reload used up a second queued event and moved the clock | the constructor ticks only when nothing was loaded |
| cx.mjs | **A second press of a button did not re-fire its effect while paused.** A press lasts one tick, but with the clock stopped no next tick cleared it, so the effect saw the same inputs and (correctly) did nothing | when paused, a press that feeds an effect settles one more tick |
| verb audit | `export` meant "dump the workspace" | in a creator view `export` now presses the export (zip); elsewhere it is still the dump box. `dump` always dumps |

### Limits kept (documented, not parked)
- **Live surfaces drift in tick count after a reload.** The feed re-reads its sources and the council's run loop takes its own ticks. Each arrival is journalled novelty, so the reloaded room runs ahead by a few ticks. coherence.mjs checks that every endpoint value matches tick for tick, and names the clock readings (`#ms`, `#now`) that are allowed to run ahead. It is a correct live run, not a replay. Replay is the workbench tape's job.
- **Polyglot needs the network.** Pyodide and ruby.wasm load from a CDN. Offline, the room says so and no tick runs, so coherence for polyglot covers the graph only.
- **`manifest` is still an alias of `inspect`.** That is harmless, but it reads oddly next to the Chrome builder's manifest box. Rename it if it ever confuses.
