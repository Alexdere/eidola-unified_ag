---
title: "Eidola Home — MVP spec"
subtitle: "A calm surface over the whole base"
date: "16 November 2026 · branch home-mvp-dev"
---

## 1. What Home is, in one paragraph

Eidola's base is pure possibility. It is an open field of boxes (units) wired into chips. Every one of them has a content id, every change can be undone, and the workbench shows every tick and can replay it. That power is real, but it is not immediately intuitive. Home is the first suite built to fix that without hiding the power. Home is a calm surface where you say what you want ("track my runs", "a shopping list", "a feed of Hacker News"), get a card that does it, and use the card. You never need to see a box.

Each card is a real Eidola chip in the same room. One gesture opens it: first in plain words, then its parts and wires, then on the field, then on the workbench. Nothing is a separate app with its own data model. Home is a view over the room's content, the way the field kit's tabs are (ADR-0010, ADR-0011).

## 2. Who it is for

- **People who want a thing, not a tool.** Someone who wants to keep a list, track a number, or follow a few sites. They should never have to learn what a unit, a port or a door is. If Home only served them it would be one more widget app, so the depth gesture is always there. It is quiet, but one click away.
- **The curious.** Someone who uses a card and wonders how it works. Home's second level explains each part in a sentence ("remembers every entry, in order") before showing any wire. The third level is the same chip on the field, where it can be changed while it runs. This is the path from user to maker, and it is the main reason Home exists.
- **Makers who want a better front door.** People already fluent in the base who want to hand a working thing to someone else. A Home card is a chip they built or changed. The person they give it to sees a card, not a graph.
- **Not (yet) for teams or for the public web.** Home is single-person and single-browser, like the base. Sharing is a WORKSPACE/1 file, not a link.

## 3. The three principles

1. **Start from what you want, not from units.** The top of Home is one sentence box: "What do you want to keep, track or make?" A sentence becomes a *proposal* that names, in plain words, every box it will make and says honestly whether it works offline, needs the network, or opens its own view. Making it is one step.
2. **One gesture to go deeper.** Every card has `open ›`. The drawer it opens is a ladder:
   ① in plain words → ② its parts and wires → ③ on the field → ④ on the workbench.
   Levels 1–2 stay in Home. Levels 3–4 are the base, one level down, with a "⌂ back to Home" pill to return. Words come first and wires second.
3. **Undo and replay everywhere, so trying is safe.** Home's undo and redo are the room's own. They take back a card, a card's interior edit, or a note's words, wherever the change was made. The workbench tape (reached from any card as "replay its ticks") shows the last ticks, diffs σ between two of them, and replays a segment in a fresh engine copy.

## 4. Surfaces

**The ask.** A sentence box, eight example chips under it, and a proposal panel. The proposal shows a title, a status tag (*works offline* / *needs the network* / *opens its own view*), one sentence about what it does, "it will be made of: …" naming each box, and **Make it** or **not this**. When the matcher finds more than one template, it offers alternatives. When nothing matches, Home says so plainly ("I can't make that yet, offline"), lists what it can make, and points to the field. A proposal is never content: the graph hash does not move until you press Make it.

**Cards.** A grid of calm, rounded cards. Each card shows its title (taken from the sentence, a label only), a glyph for its kind, its live readout, and its one or two controls:

- a big number for a counter or a tracker's total
- a list for a list or a feed
- a title and some words for a page
- an editable text for a note
- a result for a script

Controls are the chip's own doors: *press* is an event, *send* is a typed event, and *typed* is a level. Home draws them; the field would draw the same doors as port dots.

**Card detail (the drawer).** The ladder, plus a body for each level:

- *Level 1* is what the card does in one sentence, then each part named and explained in plain words.
- *Level 2* is each part's occurrence name, library name, class and config, then the wires as `s.out → n.s` lines, then the outputs.

A big "deeper ›" button goes one level at a time. A small "④ workbench" and "replay its ticks" go straight to the bottom.

**Field and workbench.** These are not Home surfaces, and that is the point. Level ③ opens the chip on the field with its interior showing (the existing "open chip" behaviour). Level ④ switches to the workbench focused on the chip's pane, with its unit id, ports, config and memory. "Replay its ticks" opens the workbench's tape tab.

**The frame.** Home is a tab like any view. While it is active, the field's tool bar and the kit bar are hidden, so the surface is calm. The omnibar stays, because Home is not a walled garden. The sky (fold up / down / open) behaves as everywhere else. The theme is the v0.5 brighter stone palette with a warm amber accent.

## 5. The starter templates

Every template turns a sentence into library units that already exist, composed into one chip (or one plain box). All are real in this build.

| Template | Example sentence | Made of (library units) | Status |
|---|---|---|---|
| Tracker | "track my runs in km" | `send` → `to number` → `history` (memory) → `stats`; outputs entries, total, count, mean | offline |
| List | "a shopping list" | the `todo` chip: `send` → `scan` (toggle, memory) | offline |
| Counter | "count cups of coffee" | the `counter` chip: `button` → `running total` | offline |
| Note | "remember to buy milk" | one `note` source; the sentence's words become its value | offline |
| Script (JS) | "a script that doubles a number" | chip: `number` → a JavaScript leaf (`out = x * 2`) | offline |
| Script (Python / Ruby) | "a python script" | one polyglot leaf with the sample body | needs network (runtime) |
| Feed | "a feed of hacker news" | per source `get url` (every 600 s) → `feed items` (with the omnifeed's parser config), then `join lists` → `take 30` | needs network |
| Page | "show example.com" | the `page` chip: `get url` → `readable text` | needs network |
| Chrome extension | "a chrome extension" | opens the v0.5 creator view (files, manifest, check, bundle, export). In Home it is one card showing the check's status | opens its own view |

Known feed names (Hacker News, TypeScript releases, Mastodon #opensource) come with parser configs. Any other URL is treated as RSS, Atom or JSON Feed, and a source that cannot be read says so on the card ("couldn't read it: …").

## 6. How intent becomes boxes

**Now: an offline template matcher** (`head/src/home-templates.ts`). Each template has a word pattern, a `plan(text)` that extracts a title and parameters (units like "km", URLs, a note's body), and a `build(store, plan)` that returns an ordinary `Assembly`. The first matching template wins and the others are offered as alternatives. There is no model and no network, so the matcher is predictable, testable and private. It is also narrow: eight kinds of thing. Anything else gets an honest "not yet".

**Later: an agent through Make's vetted path.** The field kit's Make tab already has a host-vetted proposal flow:

1. A model proposes a unit or a chip as JSON.
2. The host refuses bodies that do not compile or use banned constructs.
3. It runs the proposal on its sample in the sandbox.
4. Only then does it offer "Add".

Home's proposal panel is shaped to accept that output unchanged: a title, a plain sentence, the named boxes and a status. The agent becomes a fallback when no template matches, then a way to *extend* a card ("also show the weekly total"). It is **not built**, and Home labels it so.

The important property holds either way. What lands in the room is ordinary content, installed by one undoable edit, openable down to the workbench. An agent's card is exactly as inspectable as a template's.

## 7. Undo and replay

- **Undo** is the room's snapshot stack: graph, presentation and typed values. Making a card, deleting one, changing a chip's interior on the field, and editing a note's words in Home are each one step. Undo and redo from Home keep you in Home (fixed in this build: the install briefly activates the field view, and undo used to carry you there).
- **Presses and sends are history, not edits.** A press is an event journalled into a tick (Law 5). Undo does not un-press a counter, just as it would not on the field. The *tape* is where history lives: the workbench records the last 240 ticks (head memory only). It shows the journal of each, diffs σ between two ticks, and replays a segment from an engine copy to prove every σ hash matches.
- **Trying is safe**, shown by a test. A Python card made while offline pauses the room, because the whole tick waits for its runtime. Home warns about this in the proposal. One undo removes the card, the room moves again, and the press that queued meanwhile lands.

## 8. The coherence rule

Home is gauge over content. Concretely:

- **Every Home control is an ordinary edit or a door event.**
  - *Make it* → `host.install` (one validated, undoable edit).
  - A card's press / send → `host.fire` (an event into the chip's own source).
  - A note's words → `host.setLevel` (a level into a typed source, with an undo point).
  - The number on a script card → `setLevel`.
  - Nothing else writes.
- **Home holds no content.** Its cards are *found* in the root graph by shape each time it repaints: containers, typed sources, authored leaves, and creator views (whose nine panes are one card). Home keeps no list of its own, so a card made on the field shows up in Home, and a card undone anywhere disappears from Home.
- **Proposals, the drawer, depth, labels, card order and the back pill are presentation.** The tests check that each of them leaves the graph hash unchanged.
- **Home cards survive being written down.** `coherence.mjs` builds Home cards through Home's own UI, writes the room out as the session and as the dump box, reads it back in a fresh browser, and compares graph hash, σ and every endpoint over six ticks:
  - The offline cards (tracker, list, counter, note, JS script) are **strictly identical**, with the σ hash per tick including the tick index.
  - With a feed and a page in the room, every value is identical but the tick count drifts, because live sources re-read after a reload. This is the same documented limit as the kit's feed.

## 9. What is real and what is mocked

**Real (built, tested):**

- the sentence box
- the offline matcher, with eight templates
- proposals that name every box
- one-step make
- cards found by shape, with live readouts and controls through doors
- the four-level depth gesture into the real field and workbench, and back
- undo and redo, including a note's words
- replay through the workbench tape
- the Chrome extension card linked to the v0.5 builder
- the Python card's honest offline behaviour
- coherence of Home-made cards across reload

**Mocked or not built (labelled in the UI or here):**

- the agent path, which is labelled *not built* in Home
- card ordering, pinning and hiding (cards follow root order)
- renaming a card from Home (the field's rename works)
- per-card history ("what changed in this card") beyond the tape
- notifications and schedules ("remind me", "every Monday")
- sharing a single card
- mobile layout
- templates beyond the eight

## 10. What this is, honestly, and whether there is a market

**What it is.** Two things at once.

1. **A new kind of app, one without walls when you don't want them.** In an ordinary app the surface and the engine are different worlds. A Home card's surface and its engine are the same object, viewed at different depths. Someone who only ever uses cards gets something like a calm widget app. Someone who opens a card finds no wall: the next level is the thing itself, changeable while it runs, with every change undoable and every tick replayable.
2. **A proof of concept of the kernel.** Home adds no kernel concept. Everything it does goes through content ids, doors, the journal, the workspace file and the tape. That a calm product surface can sit on those primitives, and that its cards survive a reload strictly identical, is evidence that the kernel works as a foundation and not just as a lab.

**Is there a market?** There is real but crowded demand for "personal software". Notion, Airtable, Coda, Obsidian with plugins, Tana and Anytype are adjacent. So are end-user automation tools (Zapier, Make, n8n, IFTTT, Apple Shortcuts) and the new wave of AI app builders (Lovable, Bolt, v0, Replit Agent, Claude artifacts and the like). Any of these is easier than Eidola today for the jobs they target.

Eidola's possible edge is a combination none of them has:

- **Inspectable all the way down.** One gesture from card to running graph to tick, with nothing hidden.
- **Undo and replay as defaults, not features.** Content addressing and a journal make "what happened, and can I go back?" answerable.
- **Local-first by construction.** It is one HTML file, the data lives in the browser, and a workspace file anyone can read.
- **Safe AI authoring.** Model-made units go through host vetting and land as ordinary, inspectable, undoable content. As AI app builders produce more opaque code, "you can see and replay everything it made" becomes more valuable.

**Honest risks.**

- The surface is still thin: eight templates, single user, no sharing, no mobile.
- The base's learning curve is real.
- Polyglot and live sources depend on the network.
- Most people do not *want* to look inside, so the depth gesture is a differentiator only for a minority (the curious, makers, teachers, people who distrust black boxes), at least at first.
- Distribution is unsolved.

The most plausible early markets are niches where inspectability is itself the value:

- education (learning how software works by opening it)
- personal data tools for people who care where their data lives
- "glass-box" internal tools where an auditor or a teammate must see what a thing does
- makers of small browser extensions and widgets

Success would look like this: the Home surface becomes as easy as a widget app, and the "open it" path becomes the reason people stay and start making things. That is a real but long bet. This MVP shows that the architecture can carry it; it does not yet show that people want it. The next honest step is to put Home in front of five to ten people and watch where they open a card and where they get stuck.

## 11. Next steps

1. **Agent fallback through Make's vetted path** for sentences no template matches. Its proposals would appear in the same panel.
2. **Card affordances:**
   - rename, reorder and hide (presentation)
   - "change what this does" in plain words, as edits proposed on the chip's config or body
3. **Schedules and reminders** as ordinary `every` / `after` units with a host notification door.
4. **Share a card** as a chip file (a single-chip WORKSPACE/1), openable straight into Home.
5. **User study** with five to ten people; measure time to the first card and how many open one.

## Appendix: screens

![The empty Home: one sentence box and examples.](img/home-01-empty.jpg)

![A proposal names every box it will make and whether it needs the network.](img/home-02-proposal.jpg)

![An honest miss: what Home can make offline, and the agent path labelled not built.](img/home-03-miss.jpg)

![Cards in use: tracker, list, counter, note, script, feed and page.](img/home-04-cards.jpg)

![Depth ① in plain words.](img/home-05-depth1-words.jpg)

![Depth ② its parts and wires.](img/home-06-depth2-parts.jpg)

![Depth ③ the same chip on the field, opened, with the "back to Home" pill.](img/home-07-depth3-field.jpg)

![Depth ④ the workbench, focused on the chip.](img/home-08-depth4-workbench.jpg)

![Every kind of card, including the Chrome extension card linked to its builder.](img/home-09-all-cards.jpg)
