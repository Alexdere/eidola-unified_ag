# ADR-0012 · Polyglot boxes, and stable intrinsic pane sizes

Status: experimental in base v0.4-dev. Kernel and wire format unchanged. Not a security certification.

## Pane size is not a measurement of its previous size

The old auto-fit measured `.bd.scrollHeight` while `.bd` was `flex:1` inside a fixed-height
pane. That is often the stretched viewport, not the content. Adding the header and padding
again fed the previous height back into the next measurement. Repeated unrelated clicks
increased a const and stats pane by six pixels per render; a number shrank on the first render.

Measure an offscreen, auto-height clone with an unstretched body instead. Include its footer,
border and literal strip once. Cache the measured content signature per *view member*, not
per occurrence: unchanged content cannot resize on focus, refresh or unrelated clicks. Manual
sizes and containers remain excluded. All this is presentation; no unit or graph hash changes.

## The manifest already has a language slot

`unit/1.body = {"@":"host/1", "lang":string, "src":string}` already exists. Ports are declared
in `unit/1.ports`. Do not add a second manifest or change the original JS hashes. New language
strings pin the runtime and adapter protocol:

- `python/pyodide-0.27.7/json-1`
- `ruby/3.4-wasm-wasi-2.8.1/json-1`

The entire string, source, ports, class and powers enter the existing content id. Derived seams
list the non-JS runtimes as host-run. The transport URL is not content: an exact local mirror
may serve the same pinned package. Version pinning is not cryptographic CDN integrity checking.
Runtime asset SHA256s from the actual local test are recorded under docs/v0.4/.

## Do not implement a Python or Ruby interpreter

Use Pyodide and ruby.wasm (`@ruby/wasm-wasi`) in classic Workers, lazy-loaded on first use. Each
immutable language unit has its own worker; occurrences with identical content can share it.
At most four workers stay resident, idle workers are evicted; results cache up to 256 calls.
A fresh local Python namespace / Ruby proc per call prevents ordinary local-variable state from
leaking between ticks. Only JSON values cross the worker message boundary. Python defines
`main(i)`; Ruby is a hash-valued expression with input dictionary `i`. Only keys declared as
output ports may be returned. Config is in the memo identity but is not exposed by this adapter.
Use explicit input ports for parameters. Only pure units, no powers, are accepted.

Loading may use the network. Authored computation may not. After loading, worker-level browser
network constructors and worker creation/importScripts are disabled. Python gets an empty JS
bridge, restricted builtins and AST checks: no imports, private attributes/names, globals,
classes, decorators, etc. Ruby tokens and Ripper syntax/method checks refuse constants, globals,
reflection, implicit method calls and methods outside a small deterministic collection/string
allowlist. No package install, file, clock or random API is offered to scripts. This intentionally
supports a restricted language subset, not arbitrary Python/Ruby programs.

**Limits:** 8,000 source characters, 16 ports, 64 KiB JSON input/output, depth 32, arrays under
10,000 items; 90-second load timeout, 3-second call timeout (terminate worker). These are not
hard WASM heap quotas: a memory bomb can still exhaust a browser process before termination.
AST/token restrictions are defence in depth, not a proved hostile-code sandbox. Run code you
reviewed. This does not make existing unsandboxed JS bodies safe (ADR-0008). Cross-language
floating-point/rounding differences and unordered-container ordering still need care. Purity
and deterministic replay remain a host contract, not a theorem about all programs.

## An asynchronous runtime must not become a new door

The kernel's tick is synchronous. Never return `{}` as a temporary answer and memoise it, or
turn worker completion into an unjournalled source. The head uses a scratch engine with a
copied store to preflight exactly the next journal. If a call is not cached, the host throws a
`PendingEvaluation` with a promise. The scratch run is abandoned; the real engine, memory,
effect bookkeeping and clock have not committed. When it resolves, retry the same journal.
Only once all pure calls are ready does the real engine run once, consume captured event
queues, advance the clock once and pump effects once. Arrivals/edits during loading request
a following tick; no stale partial output is displayed. Reset/restore invalidates pending callbacks.

Costs and limits: copying a store and evaluating pure JS twice is expensive. JS bodies must
actually be pure (no closure mutation or ambient side effects) for preflight to be valid.
Non-JS units may live in nested declared chips but run only from the root room for now, not
inside a liminal draft. Opening a draft waits until the language tick has finished.
Mixing language boxes with an event-owning suite (such as Council) is refused before consuming
any suite event. This avoids an in-flight suite journal being lost across a reload; the suite
runtime has no peek/transaction API yet. Head-owned press/send queues remain unconsumed until
commit and are saved normally. Feed, Board and Make do not claim event queues and may coexist.
A native resumable kernel
execution protocol is the preferable long-term design.

## Oracle and grading

The Python oracle already refuses **all** `host/1` bodies with “host bodies are not executable
in the oracle”. It does not run JS, Pyodide or ruby.wasm; being written in Python does not
make it a general Python runtime. Do not silently skip a worker and claim a passing sigma.
Existing prim-based differential grading is unchanged; worker units are separately host-tested
with real browser WASM runtimes, and are outside that conformance claim.

## Home and base UI

A second rendering bug was found by inspecting the screenshots: replacing the ground host's
`innerHTML` detached its wire SVG permanently. Keep the SVG node connected when replacing
pane nodes; wires are now visible, with stronger contrast and a regression assertion.

The bare base offers note/script/library/step/run/save-load without needing the kit. The home
card explains ports, paste and dive-down, with explicit note/script/kit/tour/demo starting
points. Double-click a leaf to edit its body; double-click a chip to descend. Editor mouse,
double-click, paste and text-drop gestures belong to the editor, not the field underneath it.
Opening an author panel or changing its selected language is not a content change until declare.
Switching a language asks before discarding a non-template draft. Clicking the active view is
a no-op, not a clock tick. Reset stops the timer. Closing the author restores the sky/ground split if it was expanded automatically (and does not override a manual split change). These are presentation improvements, not new
kernel primitives.
