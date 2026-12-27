# ADR-0011 · The field kit: a starting package over the open field, and the local/remote database split

**Status:** Decided for the v0.3 dev head (`head/src/kit*.ts`). Revisit when sealing, a host-side adapter or a
second kit arrives.

## Context
ADR-0010 settled what a *suite* is: content in the room, a host runtime found by shape, and a surface. The user
then asked for something one level up: the bare base as an open field ("like OneNote — connect things graphically,
write small scripts directly"), plus a **total starting package** around it: a few starting tabs, a slightly
different chrome, coherent primes, paste-anything, a URL opened beside the field, agent help to make units and
chips, widgets you can open and change live, a social/omnifeed pane over APIs and RSS, and a database. Calling it
a "suite" would be wrong: a suite is one surface, this is a bundle of them plus a frame.

## Decision

### 1. The name is **field kit**
*Field* because the open field is the thing (the room, the ground you place and wire on); *kit* because it is a
bundle you carry in and can take apart, not a product mode. Alternatives weighed: "starter" (says nothing about the
field), "workbench" (promises more tools than there are), "home" (already means the sky/ground layout, see
`build-eidola-base.mjs`), "distribution" (too heavy). Rule of use: **suite** = one tab with a surface (Feed,
Board, Make, Council); **kit** = a frame, a row of primes and a set of suites.

### 2. A kit is a frame, a row of primes and tabs. It is not an engine mode.
- **Frame:** a presentation layer (top bar, tabs, the primes row). It is `presentation` (Law 8): switching it on or
  off changes no unit id, no workspace hash and no tape. Turning it off removes the frame and **nothing it made**.
- **Primes:** buttons that place ordinary library units (note, number, button, toggle, slider, get, json, where,
  counter, todo, stopwatch) or run a host action (page). A prime is "the field's first words": there is no prime
  that is not also reachable from the omnibar or the library.
- **Tabs:** Feed, Board and Make are suites in the ADR-0010 sense: surfaces over chips that live in the room, found
  by shape, detaching with a stated reason when you edit them out of shape. Nothing is locked.

### 3. The dive-down rule
Every surface in the kit is a *view*; every control on it writes an ordinary edit to a chip's interior (a config, a
body, a wire) or presses an ordinary source door. The Feed's filter and algorithm fields edit the configs and the
body of the `feed filter` and `feed rank` units; the Board's cards drive a chip's source panes and "dive" shows its
interior with config and body editable. So *what you see on a tab is derivable from the leaves*, the ADR-0010
rule, and you can leave the tab at any time for the workshop.

### 4. Database: local is real, remote is a labelled stub
- **Local (real):** rows live in the browser's IndexedDB (`head/src/db.ts`; an in-memory Map when IndexedDB is
  unavailable, and the surface says which). Two doors: a `dbtable` source (read) and the `db/put/1` effect (write).
  The table's **name** is config (content); the **rows** are novelty that arrived through a door (Law 5), so they
  are journalled and replay reproduces them.
- **Remote (stub):** a "remote table" is `get url` into `jparse`: a plain browser GET of whatever a server answers.
  Read-only. **No credentials are stored or sent**: a key in a URL or header would become content, and so part of
  every dump, hash and tape (a direct collision with Law 8's content/secret split). Keys that do exist (model
  keys) live in `localStorage["eidola/keys/1"]` and go only to their own endpoint.
- **Not built:** writing to a remote database, and drivers (Postgres, SQLite, Supabase). They need a host-side
  adapter the person points at; the contract would be the same two doors answered by that adapter, with its
  credentials kept as a host secret like the model keys. Until then the surface prints `STUB` next to it.

### 5. Network realities the kit does not hide
Browsers refuse cross-origin reads unless the server allows them. Sources that refuse show an error on their own
port (`err`) and in the Feed's source list. An optional proxy template (kept in this browser only, never in a hash
or dump) lets a person route a source through a relay they run. Framed pages (the page sub-pane) are sandboxed
iframes and many sites forbid framing; the kit shows a reader view built from the same fetch instead.

### 6. Agents propose; the host vets; the person places
The Make tab asks a model for a unit or a chip, reads the reply as *text*, vets it (names, shapes, size, no
powers, no cycles), runs it on a sample in a sandbox (a worker when available) and only then offers to place it.
The agent never touches the room, and a unit it makes is pure (the draft API has no parameter for a power).

## Consequences
- The kit adds no kernel concept. The frozen vectors, the oracle and the 24 original unit hashes are untouched.
- "Total start package" is now a thing you can switch off, which makes it honest: the bare field is still there.
- The remote database story is deliberately small. Anything that needs a secret is a host feature, not content.
