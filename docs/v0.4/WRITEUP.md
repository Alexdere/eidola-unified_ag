---
title: "Eidola base v0.4-dev"
subtitle: "Stable boxes, a clearer open field, and real Python → Ruby → display"
date: "16 November 2026 · Europe/Oslo"
---

# What changed

The resize problem was real and reproducible. It is fixed at the measurement, not hidden with a minimum size or by turning off fitting. I also found that wires were being drawn into an SVG that had been removed from the page: connections existed in the graph but their lines were invisible. Both bugs have regressions now.

The bare base has useful starting actions without opening the field kit. And the language idea works: an ordinary Python box produces a list, an ordinary Ruby box transforms it, and an ordinary display box shows the result. These ran in real Pyodide and ruby.wasm Workers, not in a simulated interpreter. The runtimes are pinned and the language, source and declared ports are covered by the existing content id. The kernel was not changed.

The important qualification: these are **restricted pure scripts**, not arbitrary desktop Python/Ruby, and not a certified hostile-code sandbox. Execution in liminal drafts and mixing with event-owning suites such as Council are explicitly refused for now.

# 1. The resize bug

The old auto-fit used the body's `scrollHeight` while that body was stretched by flex layout inside the already-sized box. It measured some of the *old viewport*, not just the content. Adding the header and padding again fed the old height into the next measurement. Unrelated clicks caused another render, hence another few pixels. Some boxes shrank on the first measurement; others grew repeatedly.

The same Chrome script was run on the unchanged v0.3 build and on v0.4. It creates an eight-row list, a number and a five-output stats box, then repeatedly inspects the **number**:

| Box height (CSS pixels) | v0.3: before → after 8 clicks | v0.4: before → after 8 clicks |
|---|---:|---:|
| List | 253 → 301 | 244 → 244 |
| Number | 112 → 100 | 103 → 103 |
| Stats | 169 → 217 | 183 → 183 |

The fix measures an offscreen auto-height clone, with its body no longer stretched. Footer, border and literal strip are included once. A per-view content signature makes an unchanged pane a no-op on the next render. Manual sizes and containers remain excluded from auto-fitting. No graph or unit is changed.

The regression also runs twelve click/render/refresh cycles, checks that presentation actions keep the graph hash, changes the list's own content to prove it can still grow and shrink independently, and checks that a manually sized box stays put. Raw measurements are in `resize-before.json` and `resize-after.json`.

![Before: eight unrelated clicks grew the list and stats boxes, while the number shrank.](shots/resize-before-clicks.jpg)

![After: all three sizes remain stable. Their natural sizes need not equal the old, incorrect measurements.](shots/resize-after-clicks.jpg)

# 2. Other bugs and the home/base UI

The existing walkthroughs exercise wiring, wrapping, drafts, look-through, authoring, lenses, undo/redo, persistence, dumps, views, timers, inputs, suites and fetch. I reran these, added a base/home interaction script, and inspected the screenshots. This is a broad regression pass, not a claim that every possible interaction is bug-free.

**Found and fixed:**

- **Invisible wires.** Replacing the ground host's HTML removed its wire SVG. A saved reference still accepted new paths, but was no longer attached to the document. The render now preserves that SVG. Wire contrast is stronger, and a test checks the connected SVG and its paths.
- **Paste stolen from editors.** Global paste handling excluded only the omnibar and one kind of inline editor. Pasting code into the author panel, JSON into an inspector, or text into other fields could instead create a box on the field. All input, textarea and contenteditable targets now own paste and text drops, including fields inside shadow-root suites.
- **Editor clicks treated as field gestures.** Mouse and double-click handling could start a marquee or open the add menu underneath author/library controls. Those panels and controls now own their gestures. Double-clicking a *leaf box* opens its script; double-clicking a chip still enters it.
- **Sky left expanded.** Opening the library, options or author could permanently push the work down. Automatically expanded splits are restored on close, without overriding a manual split change.
- **No-op navigation ticking the clock.** Clicking the already-active view now refreshes the chrome without taking another tick.
- **Reset leaving the run loop alive.** Reset now pauses the room. The visible run button also correctly switches between run and pause.
- **New runtime lifecycle issues caught during development.** A graph edited during runtime loading now requests a following tick instead of leaving a newly connected display blank. Runtime reset/eviction cancels old load timers so they cannot later repopulate the status banner with a stale error.

**The UI pass:** the home card now explains what to do and offers Note, Script, field kit, tour, Council and the polyglot example. A toolbar in the bare base offers note, script, units, step, run/pause and save/load. No kit is required. The author has a language picker, language-specific instructions and a warning before replacing an edited draft with another language's starter. Toolbar buttons retain native keyboard navigation. A runtime banner says loading, ready, offline or error, with a reset action.

These are presentation changes. Opening a panel, switching views or selecting a language in an undeclared draft does not change content identity. Declaring a changed script does.

![The new home, with starting actions and an explanation of ports and paste.](shots/home-v04.jpg)

# 3. Polyglot boxes: the same graph, different execution hosts

The existing manifest already had the right shape:

```json
{
  "@": "unit/1",
  "cls": "pure",
  "ports": [
    {"@":"port/1","name":"out","dir":"out","shape":"list","frame":null}
  ],
  "powers": [],
  "body": {
    "@": "host/1",
    "lang": "python/pyodide-0.27.7/json-1",
    "src": "def main(i):\n    return {\"out\": [1, 4, 9, 16, 25]}"
  },
  "graph": null
}
```

`lang` is in the body, ports are on the unit, and both are already hashed. There is no new, parallel manifest and no rewrite of the original JS units. The pinned Ruby tag is `ruby/3.4-wasm-wasi-2.8.1/json-1`. Derived seams list these as host-run runtimes. Changing the runtime tag, source or boundary changes the content id.

A language unit gets its own Worker. The browser lazily downloads **Pyodide 0.27.7** or **ruby.wasm 2.8.1** (the Ruby 3.4 package, with `@ruby/wasm-wasi` glue). Eidola implements a narrow transport, not a Python or Ruby interpreter. Each request contains JSON inputs and source; each answer must be a finite JSON object keyed only by declared output ports. Python defines `main(i)`. Ruby is a hash-valued expression with the input dictionary `i`. A fresh namespace/proc is used for each call; normal local variables are not persistent memory. Use explicit input ports for parameters; this adapter does not expose `ctx` or config to the script.

The example in the open field is:

```text
Python: [1², 2², 3², 4², 5²]
    → Ruby: double each number and join into text
    → Display: Doubled squares: 2, 8, 18, 32, 50
```

It can be installed from the home card. It was also authored from the script prime through the real editor and language picker, with ports and wires set through the UI. Double-click either language box to edit its source. They remain ordinary units, not locked demo widgets.

![Python authored in the language-aware editor.](shots/author-python.jpg)

![The example running in the bare open field: real Python → real Ruby → display.](shots/polyglot-open-field.jpg)

## Keeping a tick atomic

A Worker is asynchronous; the kernel's tick is synchronous. Returning an empty output while waiting would be wrong: the engine could memoise it, or commit memory/effects before the real answer arrives.

Instead the head preflights the next journal in a scratch engine with a copied store. If a pure call needs a Worker, it suspends that scratch attempt. The real engine, head clock and event queues have not committed. Once all answers are ready, the same journal runs once in the real engine, then events are consumed and effects pumped. Worker completion is not a new source door; it is completion of a pure calculation.

This is deliberately an experimental host adapter. Copying a store and evaluating pure JS again is expensive; existing JS bodies must really be pure (no closure mutation or ambient side effects). A native resumable tick protocol would be a better long-term implementation.

# 4. What was really run, and the limits

**Real interpreters, not stubs.** The browser tests ran the actual downloaded Pyodide and Ruby WASM binaries from a local HTTP mirror of the pinned CDN files. They tested the pipeline, changed its input, reset the runtimes and recomputed it, launched the bare-home example, checked that an uncached call commits no clock or delay memory while waiting and appends only once per committed tick, and checked refusal of Python imports/clock access, Ruby clock/constants and randomness, undeclared outputs, nonfinite JSON and integers outside the core’s safe range: **12 real-runtime checks**. The normal build uses the pinned public CDN URLs; direct CDN delivery in Chrome was not the tested path. The local mirror changes delivery, not the manifest or interpreter. Asset hashes and a verified download helper are included for reproduction.

**Offline is real too.** A separate test aborts network requests and checks the visible offline/error state, that loading does not advance the head clock, and that a failed Worker does not consume a queued press. No runtime result was faked for this test.

**Restrictions and honesty:**

- New Python/Ruby units are pure only, with no powers. Python uses restricted builtins and AST checks; Ruby uses token and Ripper syntax/method checks. No import/package, file, clock, random or network API is offered. Browser network/worker constructors are disabled after runtime loading. This is a restricted subset, not arbitrary Python/Ruby compatibility.
- This is **not a proved security sandbox**. Run reviewed code. A Worker prevents the ordinary script from blocking the UI, but not every resource attack. Source is limited to 8,000 characters; JSON to 64 KiB each way; 16 ports; a 90-second load timeout and 3-second call timeout. There is no hard WASM heap quota. At most four runtimes remain resident; idle ones are evicted.
- Versions and the adapter protocol are pinned in identity, but this is not cryptographic integrity verification of every runtime dependency at browser load. The local-test asset SHA256s are recorded. Floating-point and unordered-container behaviour are not magically identical across languages; deterministic replay is a host contract, not a theorem for arbitrary programs.
- Language units can live in declared nested chips but currently run only from the root room, not inside a liminal draft. Mixing them with an event-owning suite such as Council is refused before any suite event is consumed. Feed, Board and Make can coexist.
- The Python oracle **already refuses all `host/1` bodies**. Being written in Python does not make it a general Python executor. Nothing is silently skipped and called conformant. Existing prim-based grading is unchanged; the new runtime claims come from the real-browser host tests, not from differential oracle grading.

# 5. Checks, files and next steps

The core, oracle and frozen spec are unchanged. The original 24 unit hashes still match. Typechecks, the 75 core tests, existing head checks, suite tests, new manifest checks and browser regressions were run; exact counts and logs are in `test-results.json` and `logs/`. The original zip was not touched. The v0.3 dev HTML is preserved as it was at `7e08676`.

The single-file application is `eidola-base-v0.4-dev.html`, with `window.eidolaVersion = "0.4.0-dev"`. It contains the app and Worker source, **not** the roughly 45 MB of external language runtimes. First use requires a working runtime CDN connection (or a configured exact local mirror). Screenshots are in `shots/`. This write-up, ADR-0012, runtime asset hashes and resize measurements are also committed under `docs/v0.4/`, rather than living only in the fragile output directory.

**Best next steps:**

1. A resumable/async execution-host contract in the kernel, replacing scratch-copy preflight and enabling draft execution and transactional suite mixing.
2. Stronger resource/security isolation and reproducible offline runtime packaging, before accepting unreviewed generated Python/Ruby.
3. Continue the field UI work with per-unit config forms and better wire selection/routing, not more special-purpose app chrome.
