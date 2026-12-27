---
title: "Eidola base v0.3-dev: an editable field and the field kit"
subtitle: "What was built, how it follows the core idea, what is real and what is a stub"
date: "16 November 2026 (Europe/Oslo)"
---

# 1. In one paragraph

Version 0.3-dev of the base head makes the open field quicker to work in, then puts a starting package on top of it. The field is the room you already had: boxes (panes), ports, wires, a workshop to look and dive inside. In 0.3 you can drag a wire between two port dots, click a port and type a value straight onto it, and change the parts of a chip while looking through its glass. Fetching a URL now refreshes and reports its errors, and there are JSON, list and feed units. On top of that sits the **field kit**: a slightly different frame, thirteen "primes" (the first words of the field), and three tabs. The tabs are an omnifeed whose filters and ranking are units you can open, a board of widgets you can dive into and change while they run, and a place where an agent proposes units and chips that the host vets before they land. Paste-anything and a page that opens beside the field complete it. The kernel, the spec vectors and the Python oracle are untouched, and the 24 original unit hashes are unchanged.

The honest limits are at the end of section 5: the agent has only ever been run against a fixture model here, remote databases are a read-only stub, and what a browser lets a page read from other sites decides how much of the "social pane" works for any given source.

# 2. What was built

## 2.1 Phase 1 — a field that is quicker to work in (commit `210061f`)

* **Ports on the pane's edge.** Every port is a dot. Drag from an output dot to an input dot and a wire is made. Drop on the pane body and it fills the first free input, or asks if there are several.
* **A value typed onto a port.** Click an input dot, type `5`, press Enter. What is created is an ordinary constant pane plus a wire, so it is in the graph and in its hash. The pane is not drawn on the field; the value is shown on the port, and the workshop ("systems") view shows the constant for what it is. Typing over it changes it; wiring over it replaces it without leaving a ghost behind; one undo takes it back.
* **Edit through the glass.** Looking through a chip shows its parts. Double-click a part's name to edit its config, click a typed value inside to change it, press ＋ to add a unit inside, × to remove one. The chip becomes a new unit (content changes, as it should), and keeps its look.
* **Readable port names.** `portname add1.a first` renames the dot. This is presentation only and does not move the hash (checked).
* **Exact replay for queued presses.** Button presses waiting for a tick are now carried in the session and in the dump, so a reload or a loaded dump replays them exactly.
* **New doors.** `get url every N` (a refresh interval, `err` and `status` outputs, so a failure is a value a graph can branch on), `now` (the wall clock, journalled to the minute), a table door and a `db/put/1` effect.
* **New units.** JSON parse and path, list helpers, feed parse, filter and rank, a reader, `note`. The library is now 74 units: the 24 originals, 28 from v0.2, 22 new.

## 2.2 The field kit (commits `2f0b503`, `3eaf4e0`, `cc67efe`)

Turn it on with `kit` (or the card in the library); turn it off with `kit off`. It is a frame plus primes plus tabs. It is not a mode of the engine, and nothing it makes is removed when you switch it off.

![The field with the kit on: frame and primes row at the bottom, a note, a counter chip, a slider and a page chip beside them.](shots/02-field-with-primes.jpg)

* **Frame and primes.** A wordmark, a tab row (field · feed · board · make · workshop) and a bar of thirteen primes: note, number, button, toggle, slider, script, page, get, json, where, counter, todo, stopwatch. Each prime places an ordinary library unit (or, for `script`, opens the author panel on an empty pane; for `page`, the address field). A prime is never something you cannot also type in the omnibar.
* **Paste anything.** Ctrl+V on the field, or the address field, decides what was pasted: plain words become a note; a number a number; JSON a constant with the json lens (a list of records shows as rows); CSV a grid; RSS/Atom a constant wired to a feed parser; an image address an image pane; a web address a page chip.
* **Page in a sub-pane.** A page chip shows the site in a sandboxed frame beside the field, and, because many sites forbid being framed, a reader view built from the same fetch door. The reader's text is an output port, so you can wire it onward.
* **Feed (omnifeed).** Sources you add (RSS, Atom, JSON feeds, public JSON APIs, such as Hacker News search, GitHub releases, a Mastodon hashtag) go through the fetch door into one list. Left of the list: **filters** (only items mentioning, never items mentioning, hide sources, older than N hours) and **your algorithm** (recency weight, half-life, boost words, per-source weights), and under it the ranking body itself as text you can rewrite. These are not features of the tab: they are the config and body of the `feed filter` and `feed rank` units inside the omnifeed chip, and the tab just edits them. Each item says *why it is here* (its score and parts). Save an item to the browser's database, pin it to the field as a page chip, or hide its source (which is a filter edit).
* **Board (widgets).** Every chip in the room (and bare buttons, sliders, toggles) shows as a card you can use. "Dive" opens the interior of the chip right on the board: each part's config and body is editable, and the chip changes while it runs. Below the cards, the local database as tables, and the remote-database stub (see section 5).
* **Make (agent help).** Describe a unit or a chip. A model returns text, the host reads it as data (names, port shapes, size, no powers, no cycles), runs the body on a sample in a sandbox, and only then offers "add to the field". The agent never touches the room, and what it makes is a pure unit or a chip of library units. With no key set it falls back to a small keyword table that can make eleven things (word count, case changes, slug, °C→°F, host of a URL, mean/median/sum, a counter, stopwatch and todo chip). That table is not an agent, and the tab labels it "offline author (a small table, not a model)".
* **Script prime.** Added in this round: it opens the author panel on an empty pane so "write simple scripts directly" is one click from the field.

![The Feed tab: sources with one failing visibly (HTTP 503), a ranked list with why-here lines, filters and the algorithm on the left. All served from fixtures.](shots/03-feed.jpg)

![The Board with a counter chip dived open: its parts, their configs and bodies, and the wires, editable while it counts. Below: local tables and a remote-database stub.](shots/06-board-dive.jpg)

# 3. The name: "field kit"

The user asked for something other than "suite", since this is a total start package with a few starting suites or tabs. **Field kit** was chosen (ADR-0011, written in this round; earlier code and the on-screen note already cited it but the file did not exist).

*Field*, because the open field is the thing; *kit*, because it is something you carry in, use, take apart and put down. The rule of use: a **suite** is one tab with a surface (Feed, Board, Make, the council); a **kit** is a frame, a row of primes and a set of suites. Alternatives that were weighed and rejected: "starter" (says nothing about the field), "workbench" (promises more tools than exist), "home" (already means the sky and ground layout), "distribution" (too heavy).

# 4. How it embodies the core idea

The instruction was to explore the core idea and leave extras for later. The idea is: **an open field where you connect things graphically and write small scripts directly, where anything you are shown can be entered and changed.** The kit was built to be a view over that, not a replacement for it.

* **Open field first.** Opening the kit adds no content. The empty field still opens as the field. Everything the kit offers is also reachable without it (omnibar, library); `kit off` removes the frame and keeps what it made.
* **Primes are library units.** The row of primes is a row of buttons that place ordinary units. There is no prime that is not also a library entry, so what you learn from the kit is what you need in the field.
* **Dive-down rule.** Each surface is a view; each control writes an ordinary edit to a chip's interior (a config, a body, a wire) or presses an ordinary source door. The algorithm text on the Feed tab *is* the body of the rank unit; a widget on the Board *is* a chip that "dive" opens. So a person can always leave the nice tab for the workshop and find the same thing there. A check in the test suite counts that the omnifeed chip is made of eleven units visible through the glass.
* **Tabs find their content by shape**, as suites did before (ADR-0010). If you edit the omnifeed chip out of shape, the Feed tab says so and detaches rather than guessing.
* **Content versus the rest (Law 8).** Source URLs, filters, weights and bodies are content, and change the chip's id when edited. Frame, tab choice, proxy template, port names and lens are presentation. Keys are secrets and never enter content.

![Looking through the omnifeed chip: eleven units, each with its own config. Double-click a part's name to edit it in place.](shots/26-edit-config-through-glass.jpg)

![A value typed onto a port: add has a=5, b=6 and says 11, with no number panes on the field. The workshop view shows the two constants.](shots/24-literal-on-port-sum-11.jpg)

# 5. What is real and what is stubbed

| Piece | State | Plain detail |
|---|---|---|
| Drag-to-wire, literals on ports, edit through glass, port names, queued-press replay | **Real** | Browser-tested (44 checks in `v03.mjs`, 105 unit checks in `units-v02`, 50 in `units-v03`). |
| `get` with refresh, `err`, `status`; `now` | **Real** | Replays exactly: the answers are journalled as door input. Refresh only runs for panes you are looking at or have pinned. |
| Local database (IndexedDB) | **Real** | Rows survive a reload (audited). If IndexedDB is unavailable (private windows), an in-memory stand-in is used and the Board says which. |
| Remote database | **Stub, labelled** | A "remote table" is just `get url → parse json`: a read-only GET of whatever a server answers. No credentials are stored or sent (a key in a URL would become content and enter every dump). Writing, Postgres/SQLite drivers, Supabase need a host-side adapter that does not exist (ADR-0011). The Board prints STUB beside it. |
| Social/omnifeed over APIs and RSS | **Real, within browser limits** | Browsers refuse cross-origin reads unless a server allows them. Many feeds do not. A failing source shows its error on its own row; an optional proxy template (kept only in this browser) can route it through a relay you run. No scraping engine exists, and nothing here bypasses a site's rules. In every test the network was fixtures: the live sites (HN, GitHub, Mastodon) were never contacted. |
| Page in a sub-pane | **Real, with a hole** | Many sites forbid framing. The frame then stays blank and the reader view (fetch-based) is the fallback, which in turn needs the site to allow the read or a proxy. |
| Make: agent authoring | **Real machinery, never run against a real model** | Prompt, parse, vetting, sandboxed run, placement are all tested, with a fake model (`llm.test`) that sends one bad reply first and then a good one. A live model with the user's key has not been tried by this round. The offline table is a keyword lookup, not an agent. |
| Body edits (Board dive, Feed "replace the unit") | **Real, unsandboxed** | A body you type runs in the page, per ADR-0008 ("run code you wrote or reviewed"). Only agent-proposed bodies are vetted and run in the sandbox first. |
| Widgets | **Real** | Counter, todo list, stopwatch and reading list as chips; the board lists any chip with press/send/toggle/slide/typed sources as a card. The visuals are plain on purpose. |
| Locked units, sealing | **Not built** | Deliberately left for later, as asked. |

# 6. Can a person build things? Before and after

The same scripts, driven through the real page, were run against the v0.2 and v0.3 builds. Nothing was assumed: for a capability v0.2 lacks, the verb was typed and the page's reply recorded ("unknown: jparse — try help").

**Regression (the eight v0.2 tasks).** A1–A8 give identical results on both builds (six succeeded, A7 life and A8 JSON partial): no regressions.

**New tasks (`buildability-audit-v3.mjs`).**

| Task | v0.2 | v0.3 |
|---|---|---|
| C1 (3+4)×2, typed straight in | succeeded, 12 steps, 5 panes on the field | succeeded, **9 steps, 2 panes** (3 constants live on ports) |
| C2 fetch JSON, pull out a temperature, see a failure as a value | partial: 8 steps, string surgery with five units; no error output, no refresh | **succeeded**, 6 steps; `err` and `status` are outputs; refresh is config |
| C3 RSS, only items about "rust", ranked | failed: no feed units | **succeeded**, 15 steps, four library units (config through the inspector) |
| C4 keep notes, save, read back after reload | failed: no database door | **succeeded**, 10 steps, rows survive a reload |
| C5 paste a CSV and some JSON | failed: no paste handling | **succeeded**: grid, json rows, note |
| C6 a page beside the field | failed: no page unit | **succeeded**: live frame and reader text out |

Step counts are the number of typed or clicked actions the script made; they say something about effort, not about quality. The v0.2 numbers use the omnibar throughout, and the v0.3 literal path (`lit`) is also typed; dragging and clicking on dots are covered in the page tests and screenshots, not in this count. The tasks, scripts and raw JSON are in `audit/` here and in `docs/v0.3/`. The kit's Board, Make and page features (widgets you dive into, agent authoring) are exercised by the 72 checks in `kit.mjs`, not by this table.

# 7. Findings and tensions with the laws

1. **A silent bug the audit found, now fixed.** `inspect feedfilter1` ignored the name and opened the focused pane, so the config went silently onto the wrong pane. The v0.2 harness had hidden this because the last-made pane was always the one wanted. It now focuses the pane it names (and says "no pane" otherwise), with a check.
2. **Law 8 and the typed value.** A value typed onto a port is content (a real constant and wire; it changes the graph hash) but is *drawn* as presentation (on the port, not as a pane). That is a view hiding content. It stays honest because the face shows the value on the port (`a=5`), the status line says it is a constant wired in, and the workshop view shows the constant as a pane. Worth watching: a user who reads only the field cannot tell a typed value from a wired one except by the port's mark.
3. **Law 5 and the framed page.** A live frame shows novelty (a web page) that did not enter through a door and is not journalled. The kit says so on the page ("not part of the graph, not journalled"). The reader view, which is a fetch through the door, is the replayable one. Only the reader's text is a value a graph can depend on.
4. **Law 8 and the credentials for remote data.** A key typed into a URL is content, so it would enter every dump, hash and tape. The only consistent design is a host-side adapter holding a secret, as model keys already work. That is why the remote database stops at a read-only GET.
5. **Refreshing needs somebody watching.** Polling only runs for panes that are observed (looked at or pinned). A feed in a folded chip does not fetch. This keeps replay honest but surprises people who expect a background job. The Feed tab shows each source's last status.
6. **Ranking replays, and it does not learn.** The ranker uses `now`, which is journalled to the minute, so a replayed room scores the same. Saved items go to the database through an effect, and hiding a source is a filter edit. Nothing feeds those back into the ranker: the omnifeed has your algorithm but no learning. That is deliberate for now.
7. **Config as typed text is the weak spot.** Verbs take config words for simple cases (`get url every 60`, `jget temp`) but not an object (`feedfilter {"include":[…]}` makes the pane and ignores the object). Objects go through the inspector as JSON. The kit's tabs hide this behind forms, which is also the argument for forms in the field itself.
8. **A failing check that was stale, not a regression.** `v02.mjs` expected exactly 52 library cards; the library was 74 after phase 1 added 22 units. The check now pins 74 (24 + 28 + 22).

# 8. Housekeeping and state after the restore

The computer was restored and `/workspace/out/` and the untracked build outputs were gone, with `node_modules` missing. Git history was intact. Dependencies were reinstalled (`npm ci` in `core/` and `head/`). `head/dist/` and `head/legacy/dist/` are tracked and were restored with `git checkout`; rebuilding the base from source reproduced the committed files exactly, so the working tree was clean again. The original zip was not touched.

**Test counts after the work (all pass):** core typecheck and vitest 75 tests; head typecheck; head walkthrough 93, regress 39, tour 35, audit 43; `units-v02` 105, `units-v03` 50, `units-kit` 52; page tests `v02` 52, `v03` 44, `kit` 72; the original 24 unit hashes unchanged; frozen vectors unchanged; oracle tests and conformance, grading 300 workspaces (790 ticks, bit-identical), metamorphic grading 300 × 3, plain-Python export 263/263, CLI smoke. (`check.sh` as a whole script was not run; its parts were run individually.)

# 9. Next options

1. **Make the kit's forms the field's forms.** The config-as-JSON-in-the-inspector step (finding 7) is the main friction left in the field itself. A small per-unit config form (derived from the unit's note and defaults) would help every unit, not just the kit's.
2. **Try the agent for real.** Put a model key in, run the Make tab against it with a dozen requests, and see what the vetting refuses or lets through. This is the biggest unknown in the kit, and it is a one-afternoon test.
3. **A host-side adapter for databases and secret-holding sources** (the missing half of ADR-0011): one small local service the head can point at, holding credentials, answering the same two doors. It would also solve the CORS wall for feeds without a third-party proxy.

Other candidates: sealing units (later, as noted), a ranker that learns from saved and hidden items, and a better drawn Board.

# Appendix: screenshots

All taken in headless Chrome (1440 × 900) from the final build, with every network address served from local fixtures. Files are in `shots/` (kit and interactions) and `audit/shots/` (the audit's end states).

![01 · The kit just switched on over an empty field: no content was added.](shots/01-field-empty-kit.jpg)

![02b · The `script` prime opens the author panel on an empty pane, so a small unit is written directly on the field.](shots/02b-script-prime-author-panel.jpg)

![04 · The Feed with the reader open. In this test the ranking body was replaced by an identity function (the chip became a new unit), which is why the order follows the sources, not a score.](shots/04-feed-reader.jpg)

![05 · The Board: widgets as cards, local tables, the remote-database stub.](shots/05-board.jpg)

![07 · Make with no model key: the offline author is a keyword table, labelled as such. The proposal is a pure unit with no powers, already run on its sample.](shots/07-make-proposal.jpg)

![07b · Make against a fixture model (`llm.test`, not a real provider): the first reply was refused by the host (no JSON), the agent was asked again, and the second reply ran on its sample.](shots/07b-make-fixture-model-proposal.jpg)

![10 · A page chip with its live frame.](shots/10-page-frame.jpg)

![11 · The reader view of the same page, built from the fetch door.](shots/11-page-reader.jpg)

![20 · Ports are dots on the pane's edge.](shots/20-ports-on-the-edge.jpg)

![21 · A wire being dragged from an output dot to an input dot (mid-gesture).](shots/21-drag-wire-in-the-air.jpg)

![22 · The wires made: 3 + 4 = 7.](shots/22-wired-sum-7.jpg)

![23 · Typing a value onto an input port.](shots/23-literal-typing-on-port.jpg)

![27 · The "＋" menu for adding a unit inside a chip, while looking through its glass.](shots/27-add-a-unit-inside-menu.jpg)

![28 · The chip after the edit: a new unit with a twelfth part inside.](shots/28-edited-chip-new-unit-inside.jpg)

![29 · Paste-anything: words, a list of records (rows), CSV (grid) and a number each became the right pane.](shots/29-paste-anything.jpg)

![09 · After a reload the kit and everything it made are back.](shots/09-after-reload.jpg)
