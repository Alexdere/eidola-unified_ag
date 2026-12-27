// A derived seam, in TypeScript: what a container holds in total, read off its own contents.
//
// Law 1 says a boundary should tell you what inside it matters. A container declares no powers of
// its own (Law 4), so the powers that matter, the doors it speaks through, and — ADR-0002 — which
// panes keep running without being watched, are all facts about the INTERIOR that the face does
// not show. The Python CLI computes a seam; the TypeScript kernel does not (finding F-seam).
// This is the head-level version, shared by the base room (on every chip's face) and the suites.

import { Store } from "../../core/src/index.js";

export interface DerivedSeam {
  cls: string;
  powers: string[];
  doors: string[];
  pure: boolean;
  leaves: number;
  runtimes: string[];
  /** panes that stay alive without being observed (ADR-0002: the pin is hidden unless the seam shows it) */
  keepsAlive: string[];
  ports: Array<{ name: string; dir: string; shape: string }>;
}
/** Law 1 says the boundary should tell you what is inside that matters. The Python CLI computes
 *  this; the TypeScript kernel does not. This is the suite-level version (powers, doors, pure,
 *  keeps-alive) — see findings F-seam. */
export function derivedSeam(store: Store, id: string): DerivedSeam {
  const powers = new Set<string>(); const doors: string[] = []; const keeps: string[] = [];
  const runtimes = new Set<string>();
  let leaves = 0; let pure = true;
  const walk = (uid: string, path: string) => {
    const u = store.unit(uid);
    if (!u.graph) {
      leaves++;
      if (u.body?.["@"] === "host/1" && u.body.lang !== "js") runtimes.add(u.body.lang);
      for (const p of u.powers) { powers.add(p); if (p.startsWith("emit:")) doors.push(p.slice(5)); }
      if (u.cls !== "pure") pure = false;
      return;
    }
    for (const [occ, p] of Object.entries(u.graph.panes)) {
      const at = path ? `${path}/${occ}` : occ;
      if (p.pinned) keeps.push(at);
      walk(p.unit, at);
    }
  };
  walk(id, "");
  const u = store.unit(id);
  return {
    cls: u.cls, powers: [...powers].sort(), doors: [...new Set(doors)].sort(), pure, leaves, runtimes:[...runtimes].sort(), keepsAlive: keeps,
    ports: u.ports.map((p) => ({ name: p.name, dir: p.dir, shape: p.shape })),
  };
}

export interface SeamBadge { tone: string; label: string; detail: string }
export function seamBadge(store: Store, id: string): SeamBadge {
  try {
    const s = derivedSeam(store, store.resolve(id));
    const hasMem = s.powers.includes("mem:r") || s.powers.includes("mem:w");
    const hasWorld = s.powers.includes("world");
    const shortRts = s.runtimes.map((r) => r === "js/sandbox-1" ? "js-safe" : r === "council-expr/1" ? "expr/1" : r.split("/")[0]);
    if (s.doors.includes("bridge")) return { tone: "ext", label: "external bridge", detail: `Runs via external bridge door (${s.doors.join(", ")}). Core graph holds config & wiring; computation/IO runs on the connected server.` };
    if (shortRts.length === 1 && shortRts[0] === "expr/1" && !hasMem && !hasWorld && !s.doors.length) {
      return { tone: "pure", label: "core · expr/1", detail: "Pure council-expr/1 canonical JSON AST — 2,048-step total, zero eval, bit-identical across TypeScript Core & Python Oracle." };
    }
    if (shortRts.length) return { tone: "wrk", label: `worker · ${shortRts.join("+")}`, detail: `Pure code executed in a sealed runtime (${s.runtimes.join(", ")}), memoized by content hash. Zero access to page globals or keys.` };
    if (s.doors.includes("get") || s.doors.includes("fetch")) return { tone: "net", label: "core + net", detail: `Core graph with network door (${s.doors.join(", ")}). Parsing & shaping run in the core; fetches cross the head's get door.` };
    if (s.doors.includes("bag")) return { tone: "db", label: "core + hermione bag", detail: `Core graph connected to the Hermione + NTDB Bag (${s.powers.join(" ")}). Races exact Clerk + learned Intron Cortex in IndexedDB standalone or local Hermione disk companion.` };
    if (s.doors.includes("db") || hasWorld) return { tone: "db", label: "core + local db", detail: `Core graph connected to this browser's IndexedDB (${s.powers.join(" ")}).` };
    if (hasMem) return { tone: "mem", label: "core + log", detail: `Runs 100% in the core: pure graph + scoped append-only memory log (${s.doors.length ? "doors: " + s.doors.join(", ") : "no external doors"}).` };
    if (s.doors.length) return { tone: "door", label: `core · ${s.doors.join(",")}`, detail: `Runs in the core, fed by local input door (${s.doors.join(", ")}). Layout & card rendering are head presentation only.` };
    return { tone: "pure", label: "core · pure", detail: `100% pure deterministic core unit (${s.leaves} leaf${s.leaves === 1 ? "" : "s"}, memoized, zero powers).` };
  } catch {
    return { tone: "pure", label: "core", detail: "Content-addressed unit in this room." };
  }
}

/** one line for a chip's face: what it can do, and what it keeps alive. null = nothing to say
 *  (a pure chip with no pins has no seam worth a line). Ids are immutable, so declared units are cached. */
const faceCache = new Map<string, string | null>();
export function seamFace(store: Store, id: string): string | null {
  const real = store.resolve(id);
  const cacheable = !real.startsWith("draft:");
  if (cacheable && faceCache.has(real)) return faceCache.get(real)!;
  let out: string | null = null;
  try {
    const s = derivedSeam(store, real);
    const parts: string[] = [];
    if (s.runtimes.length) parts.push(`host-run: ${s.runtimes.join(", ")}`);
    if (s.powers.length) parts.push(s.powers.join(" "));
    if (s.keepsAlive.length) parts.push(`◈ keeps ${s.keepsAlive.length} alive unwatched`);
    out = parts.length ? parts.join(" · ") : null;
  } catch { out = null; }
  if (cacheable) faceCache.set(real, out);
  return out;
}
