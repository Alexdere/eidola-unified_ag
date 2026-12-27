# Council build — findings log

*Written while building `head/src/council-*.ts` (suite: **Eidola · council**). Each entry is tied to a
law, an ADR, or one of the open problems from the alpha review. Tags: **[hit]** the engine/spec bit
me, **[gap]** something missing, **[workaround]** what I did, **[opportunity]** something the build
shows is possible or worth adding. Entries are appended in the order they surfaced.*

## F-0 Design decisions that were forced by the engine (before any code ran)

- **[hit] Levels, not pulses (Law 5 / head).** The base head re-emits a source's last value every
  tick (`srcValues[path]`). A task typed once would be appended to the log on every tick. The council
  head uses one-shot queues per source (a pulse = one journal entry, consumed once) and records
  exactly what each tick received. *Opportunity:* the base's "typed" door should be pulse-shaped by
  default; level-shaped sources are a different door.
- **[hit] A stream is a sequence of ticks, not a value (Law 5).** A source emits one value per tick,
  so a streamed reply is modelled as one chunk per tick on a `reply` door. Streaming is therefore
  *tick-granular*, and chunk delivery order is journal content.
- **[hit] Dead sources drop their journal value (Law 6).** A `reply` source that is not upstream of
  something live would silently lose chunks. Every council source feeds a pinned ledger.
- **[hit] Effect dedup forces unique prompts (hidden effect state).** An `ask` effect only fires
  when its input signature changes, so every prompt carries `@session` and `@turn`. Identical
  consecutive prompts would otherwise never re-fire.

## F-1 Things the first end-to-end run surfaced

- **[hit] F-sigma · a container's `@out` ports are not in σ (Law 1/2, observability).** The chip's
  boundary outputs (`council#log`, …) never appear in `sigma`; only interior endpoints do
  (`council/log#out`). The head had to read the interior endpoint that feeds each boundary port.
  A boundary you cannot observe at the boundary is a seam you can only read by looking inside.
  *Workaround:* `viewOf` reads `log#out`, `boardview#view`, `gate#gate`, `conductor#turn`.
  *Opportunity:* put relayed `@out` values in σ (they are already computed), or document that σ is
  interior-only.
- **[gap] F-fanin · no variadic ports, so a shared log needs a fixed fan-in (arity).** Three writers
  into one delay needed `a…f` input ports. The `ledger` delay has six. There is no way to say
  "any number of writers". This is why the council's log is a single unit with many ports rather
  than many wires into one port. *Opportunity:* a list-valued fan-in port, or `merge` as a core idea.
- **[hit] F-undef · `undefined` is not a value (CVE/1).** Every entry the graph builds must have
  only defined fields; a stray `undefined` is a canonicalisation error, not a missing key. Entries
  are constructed field-by-field for that reason.
- **[opportunity] F-draft · `Store.putDraft` / `declare` is exactly the latent unit's lifecycle.**
  Agent proposals become `draft:N` tickets (no identity, not citable), approval calls
  `store.declare` and yields a `unit:` hash. The existing liminal machinery carried the idea with
  no change. **[gap]** there is no lineage record from a draft ticket to the id it was declared as
  (`recordLineage` is id → id), so the ticket→unit link lives in the suite.
- **[opportunity] F-agent1 · three agents are literally one unit.** `planner`, `worker`, `critic`
  are three panes over one container id. What differs is only what is wired in (a `const` pane
  carrying `{role, persona}`), so changing a persona changes one pane's config, hence the council
  hash — Law 3 doing real work. The base head's `findPane(name, door)` lookup would be ambiguous
  here (three `reply` panes); the council pump addresses replies by full path.
- **[hit] F-perf · reading a whole append-only log every tick is O(n) in encode + hash.** At ~100
  entries a tick cost ~20 ms; one entry per streamed token made ticks slow down as a session grew
  (the fake-endpoint test took ~27 s). *Workaround:* a tick is a frame — each door delivers all
  text that arrived since the last tick, merged up to 48 characters, which cut a mock session from
  88 ticks to ~40. *Opportunity:* incremental folds over memory (the spec's F5 says acc(n+1) =
  step(acc(n), entry(n+1)); the engine re-folds from scratch on every read).
- **[opportunity] F-resume · a claim logged in the same tick as the ask makes an effect resume-safe.**
  The base's effect dedup (`lastEffectInputs`) is hidden engine state: a fresh engine on the same
  store fires the last effect again. The council's ask cannot double-fire on a fresh engine, because
  `compose` emits a `claim` entry in the same tick and the conductor derives "streaming" from the
  log, so the prompt disappears from the very next tick. Test: `effect state: the council is
  resume-safe…`. The pattern converts hidden effect state into logged state. *Not* a fix for the
  engine: authors must know to do it.

## F-2 Things the finished suite and the browser run surfaced

- **[hit] F-sandbox · a denylist leaked on the first attack; an allowlist closed it (open problem: sandbox).**
  Units run in a fresh Worker with shadowed names and sealed `constructor` links. The first
  browser attack, with that design, found a global nobody had listed: a unit wrote
  `new BroadcastChannel("…")["post"+"Message"]("hi")` (the string-built method name beats the
  scan) and **the page heard it** (`/workspace/council-logs/sandbox-before.log`). `EventSource`
  was also present; a request to a local listener was *not observed* in that attempt, which is
  not the same as held. Fix: the Worker deletes every global that is not a language built-in
  (an allowlist, 331 names on this Chrome) before it reads a message. After it: `BroadcastChannel`,
  `EventSource`, `Request`, `caches`, `Blob`, `URL`, `close`, `name` are all `undefined`; the
  string-built `constructor` chain fails; an unbounded loop is killed at the time budget (301 ms
  for a 300 ms budget). Two WorkerGlobalScope constants (`TEMPORARY`, `PERSISTENT`) cannot be
  deleted (harmless numbers). **What is still true:** `Object`, `Function` and `Date` stay reachable
  by design (`Function` and `Date` are shadowed per run, not removed; `Function.prototype.constructor`
  is sealed), the static scan is still the first line, and the check is empirical (it passed these
  attacks on one Chrome), not a proof. Treat it as defence in depth, not a wall. The inline
  runner (used by the headless tests) has a proven hole (`constructor` built from strings reaches
  `Function`); it is documented and never used in the browser. *Law 4 note:* the sandbox is the
  *host's* job; the graph's job (Law 4) is that an authored unit has no power to *ask* for.
  Both layers were needed, and only the first leaked.
- **[hit → fixed in F-3] F-promote · `declare` consumes the ticket (lineage gap, again).** After approval the
  `draft:N` ticket no longer exists in the store. Anything still holding it — the suite's own
  seam view did — threw `unknown unit: draft:1`, and the uncaught exception stopped the page's
  paint loop. Citing a draft by its ticket after declaration is an error, so the suite keeps a
  ticket → id map. *Opportunity:* a `declare` that leaves a forwarding record (or a store method
  `resolve(ticket)`), which `recordLineage` almost is.
- **[workaround → partly fixed in F-3] F-seam · the seam had to be derived in TypeScript, in the suite.** The kernel has
  no module that answers "what powers, doors and keep-alive pins does this container have in total".
  `derivedSeam(store, id)` walks the graph and returns powers, doors, pure, leaf count and the
  pinned panes. It is the same arithmetic as the spec's seam, in ~25 lines. It is also the only
  place the council's most important property is visible: **a chip that holds `world` effects
  declares no powers of its own** (Law 4: containers cannot bind powers) while its leaves hold
  `world`, `mem:r/w`, `emit:reply` — the user needs the *summed* seam to see that the council can
  call a model. *Opportunity:* put `seam(unit)` in core, and show it on every container's face.
- **[opportunity] F-pin · ADR-0002 `pinned` made concrete.** The council works with nothing
  observed because its three ledgers and its `ask`/`run` effects are pinned. With the watch toggle
  on or off the answer, the journals and **the σ hash at every one of 49 ticks are identical**
  (checked), so observation did not change history *here* — but only because everything that
  matters is pinned. The pin is a durable part of the unit's content (it moves the hash) and
  invisible on its face. This is the honest answer to "observation changes history": it can't,
  *when authors pin*; the cost is that the pin is a promise the face does not show without a derived
  seam, and a pinned `world` effect is a thing that keeps calling a model with nobody looking.
  *Gap:* nothing bounds a pinned effect's total spend except the council's own `maxAsks`.
- **[hit] F-effect · the effect's request has to carry its own data (one-tick lag).** The `run`
  effect fires when its input signature changes. The gate view lags the log by one tick, so the
  draft's source is carried *inside* the `run/1` request instead of being looked up from the gate.
  Same root as F-0's unique prompts: effects are keyed on their inputs, so inputs must be
  self-describing.
- **[opportunity] F-replay · replay is easy when every tick is recorded and the pump is off.**
  A tape is the journal of what each door delivered per tick plus the observed set; replay builds
  the council in a fresh store and engine, feeds it, and checks σ and the effect list at every tick.
  It never calls a model or runs a unit, and a tampered tape is caught at the first changed tick
  (negative control in the tests). The same tape works for the real backends, because the model
  is behind a door: what it said is just journal. The prompt-hash cache lets a whole session re-run
  offline with zero model calls: same answer, same messages, same tool results. Tick *boundaries*
  of a live re-run can differ (a stream is cut into ticks by arrival time), so the exact artefact
  is the tape, not the cache.
- **[gap] F-time · live runs against a real model are timing-nondeterministic by construction.**
  Which pieces share a tick depends on network timing. Nothing is wrong: this is Law 5 (novelty
  is journal), with tick boundaries as part of the novelty. It does mean "same prompt, same
  session" is only true through the cache or the tape.
- **[gap] F-law7 · frames (Law 7) have no natural role in a council.** Agents are *peers*
  exchanging entries; nothing here is a viewpoint-dependent reading of the same data. The obvious
  candidates (per-agent views of the log, a critic that sees a redacted board) are plain pure
  filters, and no use arose that needed more. That is weak evidence, not a verdict: my reading is
  that frames matter for *time and rate* (what "now" means per pane), and this council is
  tick-synchronous. Concurrent speakers would be the first place it could matter; see next.
- **[cut] F-concurrency · the conductor serialises speakers.** Planner → worker → critic, one at a
  time, derived from the log. Concurrent speakers (several streams in flight) would need
  per-speaker sequence numbers in the ledger and a rule for merging two entries in one tick; the
  six-port ledger already tolerates it, the conductor and the UI do not. Not done.
- **[gap] F-load · the protocol is content, so the council changes hash when a limit changes.**
  Good (Law 3): a council with `maxRounds: 3` is a different unit from one with 4, and the hash chip
  shows it. Awkward: the *persona text* is content too, so tuning a persona is a new council.
  This is the right semantics, and it is also why sessions are tied to a council hash.
- **[gap] F-thinking · "thinking" is whatever the model chose to write inside `<think>` tags.**
  The council logs and streams that text to every agent. It is not hidden chain-of-thought and
  nothing guarantees it reflects how the model decided. The mock writes it on purpose. A model that
  writes none gives an empty think stream and the council still works.
- **[gap] F-import · session import is exercised in the node tests only.** `restore(tape)` loads a
  saved tape into a fresh session (replays it first, refuses a tampered one). The UI's file button
  calls it, but the browser check does not drive a file chooser.
- **[note] F-mock · the first mock run took the first number in "1 to 10".** Not Eidola's fault, just
  a regex bug in the scripted model (it now takes the last number); it is why the tests assert on
  385 rather than on a "looks right" string.

## F-3 Turn 5: the council as a suite over the base head, settings, lineage

*What changed:* the council now lives **in the base head** (`dist/eidola-base.html`) as content in the room
(ADR-0010), has an in-app settings panel (keys, profiles, per-agent models, limits, mock/live), a core fix
for the ticket lineage, and a shared seam face. The standalone page still works and shares the modules.
Verified by 42 node tests, core 75/75, the base head's own 93/39/35/43 checks (unchanged), `verify-suite.mjs`
(46 checks on the base head) and `verify-council.mjs` (standalone). The real-model path was run **only against the
fake local endpoints**, as before.

### Fixed from earlier entries
- **[fixed] F-promote · the ticket now forwards.** `Store.forwarded` + `Store.resolve(id)`: `declare` records
  `draft:N → unit:…`, and `unit()`/`hasUnit()` follow it, so a ticket that outlived its declaration still opens the unit
  (3 core tests; identity is untouched; `copyInto` carries it). The council UI uses `unitIdOf(name)`; the latent card
  shows `was draft:3 (forwarded: resolve(draft:3) = unit:513c25df…)` and its *to the workshop* button puts the unit
  into the room as a pane. **Still open:** a ticket *inside a graph* (a pane whose `unit` field is `draft:N`) is not
  content-addressed, so a workspace dump taken before declaration cannot be loaded by the forwarded id alone;
  `forwarded` is in memory (not in WORKSPACE/1, not in the Python oracle). After a reload the council rebuilds its
  records from the ledger and re-declares; the same source gives the same content id, so nothing is lost.
- **[fixed, partly] F-seam · one shared `seam.ts`, and it is on the chip's face.** Every sealed container in the base head
  now shows its summed seam under its value, and inside the look-through window. The council's reads
  `emit:reply mem:r mem:w world · ◈ keeps 9 alive unwatched`. That is the thing F-pin said was invisible. It is still
  TypeScript in the head, not a core `seam(unit)`; and it appears on *every* container, which the older base checks tolerated.
- **[still open] F-import** — the file chooser is still not driven by a browser check (`fromTape` is covered by node tests).

### What integrating as a suite surfaced
- **[opportunity → built] F-suite · the tiers doc has the principle but not the mechanism.** "Suites are eidola with
  furniture" and the underivability rule are in `docs/4-heads-and-tiers/eidola-tiers.md`; "suite installation" is
  explicitly out of scope of 001. I built the smallest thing that worked and recorded it as ADR-0010: **content** (panes in
  the room's graph, installed by one `edit()`), a **host runtime** (claims door endpoints, answers its own effect kinds),
  a **surface** (a view). The head gained: `View.suite`, one overlay element, five hooks in `tick()` (find, journal, after),
  a literal `SUITES` array, two verbs (`suite`, `models`/`forget`), a library tab, and one line on the container face.
  The base's four existing check scripts ran unchanged, except `regress.mjs`'s "run every suggested verb" loop, which assumed
  no verb opens a modal and needed `suite` and `models` in its skip list. **Gap:** suites cannot yet add verbs, lenses or
  library entries; the registry is not a file format.
- **[hit] F-origin · effects carry no origin path.** The head's `pump` consumes every `ask/1` in a tick's effect list, and
  an effect value says nothing about which pane emitted it. Two consumers of one kind would each answer the other's requests.
  The council's kinds are now `council/ask/1` and `council/run/1`. *Opportunity:* put the emitting path in the effect list
  (core), or give effects a typed channel; namespacing by convention is a workaround that only works if everyone behaves.
- **[hit] F-find · a suite must find its content by shape, and occurrence names are part of the address.** Because
  identity includes occurrence names (ADR-0001), a rename inside the chip is a content change and a rename of the chip's
  occurrence changes every endpoint path (`council/log#out`). `locateCouncil` therefore matches a SHAPE: the eight inner
  panes by name and class, the door sources wired to `task`/`verdict`/`tool`, a `reply` source per role. After *any* root
  change the head re-finds it. In a workshop edit that keeps the shape (a limit, a persona) the suite follows to the new id;
  an edit that removes the gate detaches it with the reason (`no council chip in this workspace`), the surface says so and
  offers to reinstall, and **undo** re-attaches (all checked in a browser). It never repairs or guesses. *Cost:* a legal
  rewiring that a person means to keep also detaches; the shape is the suite's contract, and it is written in code, not content.
- **[hit] F-edit · edits must ride on the tape, and σ must be scoped.** A replay that starts from the council's first
  content cannot reproduce a session in which the chip was edited, so the tape (`council-tape/2`) records a workspace spec on
  the tick where the chip's content changed, and replay re-applies it. A σ hash over a whole room can never match a replay of
  just the council (the room has a clock and other panes), so hashes are scoped to the chip's subtree plus its door endpoints,
  and effect hashes to `council/*`. A session spanning two edits replayed bit-identically in a fresh engine (22 ticks,
  browser). *Observation:* a graph edit is **not** novelty (Law 5 says novelty enters only at sources) but it changes what
  every later tick means, so a faithful journal must include it. Today that is an ad-hoc field; the kernel has no journal
  entry for "the graph changed".
- **[hit] F-memory0 · a tape must start from the room's memory, not from empty.** In a room that was reloaded (or where a
  second session attaches to existing ledgers) the logs are not empty at tick 0, so a tape that assumes an empty start does
  not replay. Tape v2 carries `memory0` (the logs by pane name) and replay seeds it. Tested both ways: a tape with its start
  memory stripped refuses to replay. *This is the alpha review's "observation vs history" again:* history is journal **plus**
  starting memory.
- **[hit] F-clock · the head ticks on its own clock; a rig must hand a suite only its own pulses.** The head ticks on
  edits, view changes and (if running) a timer. Idle ticks must be no-ops for the session (they are: ledger appends exist only
  for defined inputs; a test proves idle ticks leave σ and the tape alone). The first version of my test rig passed the room's
  *whole* journal (including an unrelated source's counter) to the session; every tick then looked eventful, the idle loop ran
  to its cap of 600, and a 0.7 s test took 14 s. The contract is now explicit: the host passes the session only the pulses of
  the doors it claimed.
- **[falsified] F-door · my first suspicion was wrong; the real hazard was the driver.** I expected a pulse delivered to a
  door source that nobody observes to be lost, and tried pinning the doors. Measured: unpinned doors work, because liveness
  propagates upstream from the chip's pinned inner effects (`liveSet`), so a council runs to the end while the user is in the
  `media` view with the chip not a member of it (checked: a new task finished there, "The text has 7 words."). What was lost
  was *steps*: the head ticks only when something happens, so a suite needs its own driver, and a task queued while the driver
  considered itself idle was delivered by the head's next tick and then never followed up. Fix: the session exposes `moving`
  (the last tick changed something) and the driver keeps going while it is true. **Opportunity:** a head should offer suites a
  "wake me" hook; today each suite runs its own interval.
- **[hit] F-reload · a reload in the middle of a turn leaves it stalled, by design, and says so.** Checked: after a reload in
  the `stream` state the council reports `stalled` (a banner), stays there, and does not re-ask (so nothing is paid twice).
  The ledger logs a claim in the same tick as the ask, which is what makes resuming *safe* (F-effect), but nothing resumes
  it, and there is no abort door. Needs a content-level "abort/resume" verdict door; not built.
- **[workaround] F-keys · the base head already had a key in three places.** `present.opts.apiKey`, the `secrets` slot of
  the session record (a test requires it), and now the settings' key record. Resolution: the settings store owns keys;
  `present.opts.{apiKey,model,apiUrl}` is a mirror of the base (Anthropic) profile and is rewritten whenever settings change;
  a key found in an old session blob moves into the settings once. *Forget all keys* clears the record, the mirror and the
  saved session. The session blob still carries its `secrets` slot when a key exists (the old check requires it); that is a
  second copy in the same browser. Honest recommendation: drop it and update the check.
- **[hit] F-isolation · a suite surface in the base page needs a shadow root, and the room's global handlers still reach it.**
  The room listens for keys on `document` and treats anything that is not an `INPUT`/`TEXTAREA` as a command; events from a
  shadow root retarget to the host element, so typing in the council's textarea was stolen. The surface stops key/clipboard
  events at its host. CSS leaks both ways: the head's global `.note{position:absolute…}` wrecked the (light-DOM) settings
  dialog until the screenshot showed it; `document.querySelector` in tests does not pierce the shadow root (Playwright
  selectors do). *Opportunity:* a documented "surface" container with these rules built in.
- **[gap] F-surface · the surface is hand-written DOM, not derived from the graph.** The tiers rule says what a suite
  shows must be derivable from authored leaves. The council's content meets it (you can open every unit); its panel is a
  bespoke lens over the chip's outputs, written in TypeScript. In principle each section is a lens over a ledger view; in
  practice there is no lens vocabulary for a chat timeline, a budget meter or a draft card.
- **[gap] F-workshop · the look-through window is not made for a dense chip.** The council's interior is eleven panes. The
  window lays cells out in two fixed columns and draws wires as straight lines through them; even enlarged (500×430) the
  screenshot shows overlap. A real suite needs auto-layout inside a container window, or a "show as graph" mode. I did not
  exercise the head's `editInside` (edit *through* a window); my workshop edit used descend → change → declare & up, which is
  the path the base head's own checks cover.
- **[opportunity → built] F-law8 · settings sorted by Law 8 (gauge vs content), and it is a useful test.** Limits and personas
  are content: *apply* is an edit, the chip gets a new id (`unit:34fda…` → `unit:fc58a…`), a prior session still replays.
  Mode, profiles, per-agent choice and speed are gauge: changing them does not move the chip's id (checked in the browser by
  toggling a per-agent choice twice). The one subtlety: the **backend id** (provider, model, temperature) *is* part of the
  reply-cache key, so changing a model correctly misses the cache. A bug found on the way: the offline re-run presented
  the id `offline` and hit the cache 0 times once backends became per-agent; the session now remembers the backend id each
  role last asked through (`usedBackend`) and the re-run presents the same ids.
- **[note] F-sealing · locked units are not needed to test any of this, and nothing here blocks them later.** Nothing is
  sealed; every unit opens. A future sealed suite would need the *host* to refuse `descend`/`look` on a unit id, and a way
  to let the suite's own surface still read it. That is a head feature (a policy on gauge), not a kernel one.
- **[gap] F-csp · the council's unit bodies are compiled with `new Function`.** The base library is precompiled so a page
  that may not eval still runs it (`library.compiled.js`); the council's bodies are not. A strict-CSP embedding would not run it.
  Not tried.
- **[note] F-scale · cost.** The base page grew from 287 kB to 456 kB, almost all of it the council, its surface and the
  settings panel now shipping in the head (the hooks in `eidola.ts` are a few hundred lines). The suite costs one
  `locateCouncil` (a short walk over the root's panes) per root change, cached by graph identity, and `afterTick` hashes the
  council subtree once per tick to notice an edit; fine at this size, and the first thing to cache if a suite is large.

## Scorecard: what the council tested

| Area | Result |
|---|---|
| Law 1/2 (boundary/closure) | holds, one visible wart: container `@out` is not in σ (F-sigma) |
| Law 3 (identity) | works well: limits and personas move the hash; three agents are one unit |
| Law 4 (authority) | agent units are pure by construction (fuzzed, 40 rounds); the summed seam is not available in core (F-seam) |
| Law 5 (novelty) | streams and the model as journal worked; tick-granular, timing-dependent live runs (F-0, F-time) |
| Law 6 (demand) | pins required and invisible on the face (F-pin) |
| Law 7 (frames) | no natural role (F-law7) |
| ADRs / open problems | hidden effect state, observation vs history, sandbox, seams, pinned all touched; sandbox leaked then fixed by allowlist, still not a wall |
| Missing in the kernel | variadic fan-in, σ for container outs, a core `seam()` (a shared TS one exists now), a journal entry for graph edits, an effect origin path, incremental folds, bounded pinned effects. *(ticket forwarding: done)* |
| Suites (turn 5) | the council runs as content in the base head, found by shape, replayable across workshop edits; surface, sealing, verbs, a wake hook and the registry are still ad hoc (F-3) |
