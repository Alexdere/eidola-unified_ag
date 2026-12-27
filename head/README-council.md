# Eidola · council

A usable multi-agent workbench built **as an Eidola graph**, and a stress test of Eidola made by building it.

Three agents (planner, worker, critic) share one append-only **log** and one **blackboard**, both
delay-backed units, so everything any agent thinks or says is streamed to all three. They also share
a **latent unit**: a workshop where agents may *author new units* to get the task done, under limits.
You give the council a task, watch the streams, inspect the log, the blackboard and the latent unit,
approve or reject the units the agents wrote, and replay the whole session offline.

## Two ways to run it

**As a suite inside the base head (the intended home).** `npm run build` writes `dist/eidola-base.html`.
Open it; on the empty homepage click **◍ council** (or **◍ suites** in the status bar → *install & open*, or
type `suite council`). The council is installed into the room as ordinary panes — a chip `council` and three
door sources `task`, `verdict`, `tool` — in one undoable edit, and gets a tab of its own. From the council
you can go **home** (the free view), to the **workshop** (the chip opened in the free view with its interior
showing; `into council` to change it, declare to seal the change — it gets a new content id and the council
follows), or to the **workspace** (the systems view). Everything it is made of can be opened, rewired and
rewritten like any other content. Nothing is locked. See `docs/adr/0010-suites-over-the-head.md`.

**Standalone (for testing).**

```
cd head
npm run build:council          # writes dist/eidola-council.html (one standalone file, no network needed)
open dist/eidola-council.html  # or double-click it
```

The standalone page runs the same modules over its own engine; it has no workshop.

It starts on the **mock** backend: offline, deterministic, scripted. No key. Click *sum of squares*,
*count words*, or *limits demo*. Anything else gets a generic scripted reply: the mock is a stand-in
for a model, not a model.

### Settings, keys and models (in the app)

The **settings** panel (council top bar → *settings*, or *models, keys & limits…*; in the base head also
*options → models, keys & profiles…*, or the verb `models`) holds three kinds of thing, and labels which is which:

| | what | where it lives | in a tape/export/unit id? |
|---|---|---|---|
| **secret** | API keys, one per profile | `localStorage["eidola/keys/1"]` | never. *Forget all keys* (panel, options, or the verb `forget`) deletes the record and the base room's copy |
| **preference** | mode (**mock** offline / **live**), profiles (provider kind, URL, model, temperature, max tokens), the default profile, a profile **per agent**, tick speed | `localStorage["eidola/settings/1"]` | never in a unit id. Exportable (without keys) |
| **content** | the council's limits (rounds, asks, drafts, bytes, runs, run ms, critic-may-approve) and the three personas | inside the chip | **yes** — *apply* is a graph edit and gives the council a new content id; sessions recorded before still replay |

Profiles: *Anthropic messages API* or *OpenAI-compatible chat completions* (Ollama, LM Studio, …). A key is
sent only to its own profile's endpoint (checked with two fake endpoints: planner/critic → A, worker → B, and
neither saw the other's key). The endpoint must allow cross-origin requests. Streaming uses SSE;
`<think>…</think>` tags in the reply are split out as the agent's *thinking*. The base room's own `ai` panes use the
default profile if it is an Anthropic one (they do not speak the OpenAI shape).

**What was and wasn't tested:** the real-model path was tested **only against a fake local streaming
endpoint** (`head/tools/fake-llm.ts`, which serves the mock's replies over OpenAI-style and
Anthropic-style SSE; run it with `../core/node_modules/.bin/tsx tools/fake-llm.ts 8787`). I did not
run it against a hosted model. Expect prompt/format tuning when you do.

**"Thinking"** means text the model chose to write inside `<think>` tags (or the mock's scripted
reasoning). It is logged and shared. It is not hidden chain-of-thought and does not prove how the model decided.

## How the council works (and what is Eidola about it)

- The council is one **container** (a chip). Planner, worker and critic are three panes over **one
  agent unit**; only a `const` pane (role + persona) differs. They share no variable: each agent reads the log,
  the blackboard view and the gate, and writes one entry. The loop goes through the ledger *delay*.
- **Turn-taking, budgets and vetting are pure units in the graph**, so the protocol is content-addressed
  and replayable. Model calls (`ask`) and unit runs (`run`) are `world` effects behind doors (`reply`, `tool`).
- Agents speak a small directive language: `NOTE key: text`, `UNIT name | in:… -> out:…` … `END`,
  `USE name {json}`, `FINAL: text`, `VERDICT: ACCEPT|REVISE reason`, `APPROVE/REJECT name`.
- **Authoring limits.** An authored unit is built as a **pure** leaf with **no powers**: there is no
  parameter for a class or a power (Law 4). Banned names (`fetch`, `eval`, `constructor`, …), size,
  line and loop checks run in the graph and again at the host. The gate allows 3 review rounds, 12 asks,
  4 drafts, 6000 draft bytes, 6 runs per task, and kills a run after 400 ms. These live in the `gate`
  pane's config, so changing one gives the council a new content id.
- **Promotion.** Drafts are `draft:N` tickets (not citable). *You* approve to declare (default); the
  critic may approve only if you enable it, never its own unit, never a blocked one. Declared units are immutable.
- **Sandbox.** In the browser each run is a fresh Worker with every non-built-in global deleted,
  shadowed names, sealed `constructor` links, and a hard time kill. It was attacked from inside the
  page (`verify-council.mjs`; see findings F-sandbox: the first version leaked through `BroadcastChannel`).
  It is defence in depth, **not a security boundary**: do not run it with a real key on units you wouldn't read.
- **Replay.** Every tick that did something is on a tape (journal, observed set, effect hash, σ hash).
  *Replay* rebuilds the council in a fresh store/engine with the model and runner off and compares every
  tick. *Re-run offline* answers every ask from a prompt-hash cache (0 model calls). Live runs are timing-dependent
  (tick boundaries follow arrival time); the tape is the exact artefact.
- The council runs when unobserved, because its ledgers and effects are pinned. The *watching* switch
  changes the observed set, not the history (checked: identical σ at all ticks).

## Tests

- `npm run test:council` — 42 node tests: the 28 council tests (mock sessions, replay and tamper, caching, budgets, Law 4
  fuzz, approval policy, sandbox helpers, fake OpenAI and Anthropic streams, key never in tape/cache/view,
  resume-safety, fromTape), 8 settings tests (key only in its own record, forget, import cannot smuggle a key,
  per-agent backends and keys, mock vs live, legacy migration) and 6 suite tests (a council found by shape among
  other panes on a room's clock, workshop edit → new id → tape → replay, detach on reshape, memory at start,
  ticket forwarding, the seam face). Core: `cd ../core && npx vitest run` (75; 3 are the forwarding tests).
- `npm run verify:council` — headless Chrome on the standalone page (run, approve, replay, offline re-run, Worker
  attacks, settings panel against the fake endpoint, forget keys).
- `node verify-suite.mjs` — headless Chrome on `dist/eidola-base.html`: homepage → install → run → workspace/workshop
  → edit in the workshop → replay across the edit → settings (profiles, per-agent models, a limit as content) → keys
  never in any dump → forget keys → reload → a removed council is reported. Screenshots in `shots/`.
  (`PW_CHROME=/usr/bin/google-chrome` if Playwright has no browser.) The base head's own `npm test` still passes
  (93 / 39 / 35 / 43 checks); `regress.mjs` skips the new modal verbs `suite` and `models` in its run-every-verb loop.
- Importing a saved session through the UI file picker is covered only through `fromTape()` in the node tests.

## Not done

Concurrent speakers (the conductor serialises); an in-graph `declare` effect; frames/Law 7 (no natural
role found); a UI test of the file picker; a hosted-model run (the real-model path was only run against the fake
endpoints); **sealing** a suite's units (nothing is locked yet); a reload in the middle of a model call is
reported (*stalled* banner) but there is no resume or abort door; suites cannot contribute omnibar verbs;
the council surface is hand-written DOM, not derived from the graph; the workshop's look-through window is cramped
for an 11-pane interior; the base room's session record still keeps a copy of the base key (an older test requires
it); council unit bodies are compiled with `new Function` (not precompiled, so a strict-CSP page would not run them).

Full findings: `docs/3-build-findings/council-findings.md`.
