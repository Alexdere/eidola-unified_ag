// Headless TypeScript CLI (`cli/ts/eidola-ts.ts`) — completes the `cli/ts/` placeholder.
//
// Unlike `cli/eidola.py` (which uses the Python Oracle and therefore runs `prim/1` + `council-expr/1`
// bodies only), this CLI runs over `@eidola/core` (`JsHost` + `ExprHost` + `PrimHost`) so real
// browser `WORKSPACE/1` dumps containing authored `host/1` JS and `council-expr/1` units can be
// checked and executed headlessly in CI or scripts.
//
// Usage:
//   ./core/node_modules/.bin/tsx cli/ts/eidola-ts.ts check <workspace.json>
//   ./core/node_modules/.bin/tsx cli/ts/eidola-ts.ts run   <workspace.json> [--log <log.json>]

import { readFileSync } from "node:fs";
import { Engine, MemoryPersistence, Store, conformanceFrames, loadWorkspace } from "../../core/src/index.js";
import { derivedSeam } from "../../head/src/seam.js";
import { roomFrames } from "../../head/src/room-frames.js";

const [, , cmd, wsPath, flag, logPath] = process.argv;

if (!cmd || !wsPath || !["check", "run"].includes(cmd)) {
  console.error("usage: tsx cli/ts/eidola-ts.ts <check|run> <workspace.json> [--log <log.json>]");
  process.exit(2);
}

const spec = JSON.parse(readFileSync(wsPath, "utf8"));
const store = new Store(new MemoryPersistence());
const { root } = loadWorkspace(spec, store);
const frames = roomFrames();
void conformanceFrames;
const engine = new Engine(store, root, frames);

if (cmd === "check") {
  const loopErrs = frames.checkLoops();
  console.log(`workspace    ${wsPath}`);
  console.log(`graph hash   ${engine.graphHash()}`);
  console.log(`well-formed  yes (CORE/1 §2 + JsHost + ExprHost + PrimHost)`);
  console.log(`frames       ${loopErrs.length === 0 ? "loop obligations hold" : "FAILED: " + loopErrs.join("; ")}`);
  for (const [occ, p] of Object.entries(root.panes)) {
    const s = derivedSeam(store, p.unit);
    console.log(
      `  ${occ.padEnd(18)} leaves ${String(s.leaves).padStart(3)} · pure ${String(s.pure).padEnd(5)} · powers [${s.powers.join(", ")}]${s.runtimes.length ? " · runtimes [" + s.runtimes.join(", ") + "]" : ""}`,
    );
  }
  process.exit(loopErrs.length === 0 ? 0 : 1);
}

const steps: Array<{ observed?: string[]; journal?: Record<string, unknown> }> =
  flag === "--log" && logPath
    ? JSON.parse(readFileSync(logPath, "utf8"))
    : [{ observed: Object.keys(root.panes), journal: {} }];

for (const step of steps) {
  const res = engine.tick({
    observed: step.observed ?? Object.keys(root.panes),
    journal: (step.journal ?? {}) as Record<string, never>,
  });
  console.log(`tick ${res.tick}  sigma ${res.sigmaHash.slice(0, 16)}  ran ${res.ran.length}  effects ${JSON.stringify(res.effects)}`);
}
