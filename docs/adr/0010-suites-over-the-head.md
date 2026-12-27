# ADR-0010 · Suites live in the head's room: content, a host runtime, a surface

**Status:** Decided for the alpha head (`head/`), as the smallest thing that worked. Revisit when a second
suite or the sealing story arrives.

## Context
`docs/4-heads-and-tiers/eidola-tiers.md` says a suite is "eidola with furniture … a configuration of the
base, not a fork of it", and sets the rule *nothing a suite shows may be underivable from authored
leaves*: you must be able to take a suite's part into the workstation, descend, rewire, declare a variant.
`eidola-001.md` leaves "suite installation" out of scope. So the principle exists and the mechanism does
not. The first real suite, the council (`head/src/council-*.ts`), began as a separate page that built its
own engine. That is exactly the island the tiers doc warns about: you could not return to it from the room,
see it in the workshop, or change it.

## Decision
A suite is **three things bolted to the room that already exists** (`head/src/suite.ts`):

1. **Content.** Units, panes and wires installed into the room's workspace graph, as one undoable `edit()`.
   They have content ids, live in the workspace dump, and open in the workshop (look through, descend, rewire,
   declare) like any other pane. The council is a container of eight panes and three door sources
   (`task`, `verdict`, `tool`). Nothing is hidden and **nothing is locked**. (Sealing a suite's units so
   they cannot be opened is a possible *later* feature; it is not built and not needed for testing.)
2. **A host runtime.** Whatever content leaves open at its edge needs somebody to answer it. The head already
   does this for `ask/1` (it calls a model and journals the reply). A suite supplies the same for its own
   doors: it *claims* some source endpoints (their pulses are its, not the head's) and handles effects of
   its own kinds (`council/ask/1`, `council/run/1`). The runtime **finds its content by shape**
   (`locateCouncil`: which panes, which ports, which wires), re-finding it after every change to the root,
   so a workshop edit that keeps the shape keeps the suite attached (with a new content id). An edit that
   breaks the shape *detaches* it with a stated reason; it never guesses.
3. **A surface.** A view (a tab) whose body is a DOM panel instead of the ground. Its view shows every pane
   to the engine (`showsAll`), so the suite is observed while you are in it; pins keep it alive when you are
   not. It always offers the way back: *home*, *workshop* (the chip opened in the free view, interior
   showing), *workspace* (the systems view, graph hash included).

The head gives a suite a deliberately small `SuiteHost`: read the root graph, `edit(fn)` (the only way
content changes), `tick(journal)`, install an assembly, add a unit as a pane, navigate, use the shared
settings. A suite never touches the head's DOM, undo stack, or presentation records.

### What is content, what is not (Law 8)
| kind | examples | where it lives | in a unit id / tape / export? |
|---|---|---|---|
| **content** | the council's limits, its three personas, the units it authored and you approved | inside the chip (gate/persona pane configs) | **yes** — changing it is an edit and gives a new content id |
| **secret** | API keys | `localStorage["eidola/keys/1"]`, its own record | never; only sent to its own profile's endpoint |
| **preference** | mode (mock/live), profiles, per-agent profile, tick speed, view layout | `eidola/settings/1`, the presentation record | never in a unit id; the backend id (model, temperature) *is* part of a reply-cache key |

### Tape across edits
A suite tape (`council-tape/2`) holds the council *subgraph*, the logs it started with (`memory0`), and per
tick: the door journal, the observed set, a hash of the council's σ *scoped* to its own subtree and doors, a
hash of its own effects (`council/*`), and an `edit` (a workspace spec) when the chip changed. Replay
rebuilds the council in a fresh store, re-applies the edits, and compares the scoped hashes. Scoping is what
lets a council replay without the rest of the room (the room's clock, a number you typed) and still be exact.

## Consequences
- The standalone page (`dist/eidola-council.html`) stays, as a rig of its own (`OwnRig`) over the same
  modules; it is the test bed and has no workshop. Both builds share `council-core`, `council-ui`, `settings`.
- Effect kinds must be namespaced (`council/…`): effects carry no origin path, so two consumers of one kind
  would eat each other's requests. (See findings F-origin.)
- A suite surface is hand-written DOM over the chip's outputs. That is *a lens*, not a derivable primitive:
  the tiers doc's rule is met for the content and not yet for the surface. (F-surface.)
- Detaching, not repairing, on a reshape is the honest choice, and the cost is that a session ends.
- **Not done:** sealed/locked units; a registry other than a literal array in `eidola.ts`; installing a suite
  from a file; the python oracle does not know `Store.forwarded`; suites cannot yet contribute verbs.
