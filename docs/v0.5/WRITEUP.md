---
title: "Eidola base v0.5-dev — workbench, focus mode, library wings, Chrome extension builder"
date: "16 November 2026"
---

**Branch** `base-v0.5-dev` (from `de2b57e`) · **build** `eidola-base-v0.5-dev.html`, `eidolaVersion` `0.5.0-dev` · **status** all tests green · core, spec vectors, oracle and library unchanged · 24 original unit hashes match.

## What changed, in order

1. **Pruning.** Four things are set aside in `docs/PARKED.md` and `head/src/parked.ts`. They are still reachable by typing their verb.
    - the **media** view ("projection")
    - the **inspect** view ("atlas"), now folded into the workbench
    - the kit's **workshop** tab name
    - the **`ai` talk assembly** and the room's own model fields ("ai-tools")

    An audit then checked every verb against the tests and ran every surface through a reload. It found four defects, which were fixed rather than parked (see "Coherence" below).
2. **The workbench.** It replaces the workshop and systems views. It is a 420 px high-contrast panel with five tabs:
    - **panes**: unit id, class, language, powers, every port with its source or "absent", config, memory
    - **wires**
    - **doors**
    - **tape**: the last 240 ticks with a scrubber, the journal per tick, a σ diff against a pinned tick A, and **replay to this tick**, which re-runs the segment in a fresh engine copy and checks every σ hash
    - **seams**

    The tape is head memory only. It is never content and never saved.
3. **Coherence across surfaces.** Covered by `head/coherence.mjs`, described below.
4. **Theme and sky.**
    - The theme keeps the same stone palette, lifted brighter: background variables, ink, edges, the canvas grain (`LIFT=22`) and the shadow-DOM suites.
    - **The sky** is the strip above the horizon. It holds the wordmark, sky-zone panes, and the library, options and author panels. It used to vary because the suite views (feed, board, make) laid an overlay from y=78 over it, so it showed on the field but not on suites.
    - Now one UI preference applies across every view: **open / folded up / folded down**. It is stored in `localStorage["eidola/ui"]`, not content. You change it with the status-bar `sky` button, the grip buttons, or `sky open|up|down`. Suites sit under the sky like any view, and the library, options and author panels open it temporarily.
5. **Focus mode.** The ⤢ button on every box, or `fm`, `expand` or `zen`, blows the box up. You can:
    - write prose, a number, a file's text or a config (JSON), or a script (any language), all through the same ordinary edits: a door value, a config edit (content), or a new unit body (a new id)
    - watch a computed box live
    - pipe it to another box, explore inside, or see it on the workbench

    Ctrl+Enter commits and Esc goes back.
6. **Library.**
    - A rail of wings: all, core, text & lists, events & time, data & fetch, kit & widgets, polyglot, talking, chrome ext, mine, suites, guide.
    - Search across every shelf, and sorting by wing, a–z or class.
    - Compact cards with an ⓘ detail panel (ports, powers, note) and a "place it" button.
7. **Creator views and the Chrome extension builder** (`creator chrome`, the home card, or the suites wing).
    - Every part of the extension is an ordinary box. The **files branch** has `background.js`, `content.js`, `options.html`, and a **popup sub-chip** (html + js) you can look through. Each file box's config *is* the file.
    - The **manifest** box combines what you declare (config) with what is wired in.
    - The **check** unit flags:
        - APIs used without their permission
        - fetch hosts not in `host_permissions`
        - missing referenced files
        - inline scripts in pages
        - a bad version
        - declared-but-unused permissions (as notes)

      When it fails, the wires into it turn red and the pane is flagged.
    - The **bundle** box shows the folder. An **export** button drives an effect (`download/1`): the head zips the folder with a deterministic store-method ZIP writer and downloads it.
    - The creator bar toggles the visibility of the manifest and files *lines*, which is presentation only (the graph hash is unchanged). It also shows the check status and the last export, and opens the extension's own library wing.

## Coherence: build → write down → read back → compare

`coherence.mjs` builds each surface through the UI, then takes the room's two ways out:

- the **session** (autosave), loaded in a fresh browser context through the page's own load path
- the **dump box** (the WORKSPACE/1 file), pasted into a fresh head

It then compares graph hash, σ, and every endpoint's blob id over 6 ticks against the original.

![coherence results](screenshots/v05-coherence-table.jpg)

- **Field and Chrome builder:** strictly identical, meaning the σ hash, which includes the tick index, is equal tick for tick. **Polyglot:** identical, but graph only, because the runtimes are offline.
- **Kit and council:** every value is identical, but the tick index drifts. The feed re-reads its sources after a reload, and the council's run loop takes its own ticks. Each arrival is journalled novelty. Clock readings (`#ms`, `#now`) are the only values allowed to run ahead, and the report names them. This is a correct live run, not a replay; replay is the tape's job.
- **Negative control:** the old dump file (without memory) must fail. It does: `total1#out` differs.

**Defects this found, now fixed:**

- The dump box dropped memory, lineage and the tick index, so a running total came back as 0.
- A reload took two ticks: `load()` ticked, then the constructor ticked again, consuming a second queued event.
- While paused, a second button press did not re-fire its effect. A press now settles one more tick when it feeds an effect.
- `export` meant "dump". In a creator view it now exports the zip.

## The Chrome extension, really loaded

`cx.mjs` does the whole path in the UI:

1. Scaffold the extension; the check passes.
2. Toggle the manifest lines: fewer wires are drawn and the hash is unchanged.
3. In focus mode, add `chrome.alarms.create(...)` to `background.js`. The check turns red ("uses chrome.alarms but "alarms" is not in permissions"); the wires are red and the pane is flagged.
4. Add `"alarms"` to the manifest config. The check turns green, and undo/redo walks it red → green.
5. Press export. The browser downloads `eidola-hello.zip`, which unpacks to exactly the six files. A second press gives byte-identical bytes.
6. Load the folder in Playwright's **Chromium** with `--load-extension`. Branded Chrome 156 ignores that flag headless. In Chromium:
    - the service worker registers
    - its alarm `tick` exists
    - the popup shows **"hello from the field"**, which it read from storage written by the worker
    - the content script sets `data-eidola` on a local http page
    - the options page opens

![check red](screenshots/v05-cx-3-check-red.jpg)

## Tests

| suite | result |
|---|---|
| verify (8 walkthroughs) | 94 checks green |
| regress, tour, audit | green |
| units v02 / v03 / kit | 105 / 50 / 52 |
| polyglot manifest | 14/14 |
| v02 / v03 / kit | 52 / 44 / 72 |
| resize, v04 | green, 29/29 |
| **v05** (new: parking, sky, workbench, focus, library) | **38/38** |
| **cx** (new: Chrome builder end to end) | **22/22** |
| **coherence** (new) | **5/5 surfaces** + negative control |
| council (`test:council`), verify-suite | 42/42, green |
| core: tsc, vitest, frozen vectors, oracle | 75/75, vectors identical, oracle green |

## Real vs limited

- **Real:**
    - the workbench, including its replay
    - the sky preference
    - focus mode on every kind of box
    - the library wings and search
    - the Chrome builder, from check to a zip loaded in Chromium
    - reload coherence for field and Chrome
- **Limited:**
    - The Chrome **check is static text analysis.** It reads `chrome.X` usages and `fetch` URLs and does not execute anything.
    - Only Chromium was used to load the extension; Chrome-branded headless was not.
    - The CX units are not in the precompiled library bodies, so they need eval (fine in the base page, not under a strict CSP).
    - Live surfaces drift in tick count after a reload.
    - Polyglot needs the network.
    - Analytics on the workbench are not started.

## Screenshots

`screenshots/`:

- **home and sky:** `v05-01-home`, `v05-02/03/04-field-sky-open|up|down`, `v05-05/06-board-under-sky|sky-up`
- **theme:** `v05-theme-before-after-field|feed` (v0.4 left, v0.5 right)
- **focus mode:** `v05-07-focus-text`, `v05-08-focus-script`
- **workbench:** `v05-09-workbench`, `v05-workbench-panes`, `v05-workbench-tape`
- **library:** `v05-library-all|info|cx`
- **Chrome builder:** `v05-cx-1-scaffold`, `-2-focus-file`, `-3-check-red`, `-4-exported`, `-5-popup` (the real extension popup in Chromium)
- **coherence:** `v05-coherence-table`, `v05-coherence-field|council|chrome-A`

## Next options

1. **Workbench analytics:** per-unit run counts and time, and hot paths from the tape. Add a tape export so replays can be shared.
2. **Chrome builder, step two:**
    - a live "run in Chromium" button through a host helper
    - more templates (side panel, context menu)
    - check rules for `web_accessible_resources` and CSP
3. **Compile the CX units into the precompiled bodies** for strict-CSP hosts.
4. **A second creator view,** for example a small web page or a userscript, reusing the creator framework.
5. **Make reload of live surfaces a replay:** journal fetch arrivals with their clock, so a reload re-enters them instead of refetching.
