// Law 7 — a port carries a frame as well as a shape, and where two frames are joined by
// more than one route, the routes must AGREE. This is core-spec finding #5, the highest
// priority open item, closed structurally before there are twelve format readers.
//
// What the build found: exact equality is the wrong test. Composing float conversions
// rounds, so requiring `c->k` and `c->f->k` to be bit-identical would make the check either
// vacuous or permanently red — and a permanently red check gets switched off. So a frame
// declares a tolerance, and the tolerance is part of the declaration.

import { Value, sameValue } from "./canon.js";

export interface Frame {
  id: string;
  /** comparison slack for route agreement; 0 means canonical equality */
  tol: number;
  /** values the agreement check is run over */
  fixtures: Value[];
}

export interface Transition {
  from: string;
  to: string;
  fn: (v: Value) => Value;
}

export class FrameError extends Error {}

export class FrameRegistry {
  private frames = new Map<string, Frame>();
  private trans = new Map<string, Transition>();

  addFrame(f: Frame): this {
    this.frames.set(f.id, f);
    return this;
  }

  addTransition(t: Transition): this {
    this.trans.set(`${t.from}${t.to}`, t);
    return this;
  }

  frame(id: string): Frame | undefined {
    return this.frames.get(id);
  }

  direct(from: string, to: string): Transition | undefined {
    return this.trans.get(`${from}${to}`);
  }

  /** Every simple route from `from` to `to`, as sequences of transitions. */
  routes(from: string, to: string, maxLen = 4): Transition[][] {
    const out: Transition[][] = [];
    const walk = (at: string, seen: Set<string>, acc: Transition[]) => {
      if (acc.length > maxLen) return;
      if (at === to && acc.length > 0) { out.push([...acc]); return; }
      for (const t of this.trans.values()) {
        if (t.from !== at || seen.has(t.to)) continue;
        seen.add(t.to);
        acc.push(t);
        walk(t.to, seen, acc);
        acc.pop();
        seen.delete(t.to);
      }
    };
    walk(from, new Set([from]), []);
    return out;
  }

  /**
   * The route a value actually takes: shortest, ties broken by the lexicographically
   * smallest sequence of frame ids. Agreement is only within tolerance, so which route is
   * taken is visible in the last bits of sigma — the choice must therefore be a property of
   * the registry's CONTENT, never of the order transitions happened to be registered in.
   * "The canonical route is the semantics; a direct route is an optimisation carrying an
   * obligation to agree."
   */
  canonicalRoute(from: string, to: string): Transition[] {
    const rs = this.routes(from, to);
    if (!rs.length) return [];
    const key = (r: Transition[]) => r.map((t) => t.to).join("");
    rs.sort((a, b) => (a.length - b.length) || (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
    return rs[0];
  }

  /** Can these two ports be wired? Same frame, or at least one route between them. */
  connectable(from: string | null, to: string | null): boolean {
    if (from === to) return true;
    if (from === null || to === null) return false;
    return this.routes(from, to).length > 0;
  }

  apply(route: Transition[], v: Value): Value {
    let cur = v;
    for (const t of route) cur = t.fn(cur);
    return cur;
  }

  /**
   * The check that matters: for every ordered pair of frames with more than one route,
   * all routes must agree on the source frame's fixtures. Returns the disagreements;
   * empty means the registry is coherent. Law 7's "transitions must agree around any loop"
   * — disagreement is curvature, and curvature here is a bug.
   */
  checkRouteAgreement(): string[] {
    const bad: string[] = [];
    const ids = [...this.frames.keys()];
    for (const a of ids) {
      for (const b of ids) {
        if (a === b) continue;
        const rs = this.routes(a, b);
        if (rs.length < 2) continue;
        const fa = this.frames.get(a)!;
        const fb = this.frames.get(b)!;
        for (const fixture of fa.fixtures) {
          const results = rs.map((r) => this.apply(r, fixture));
          for (let i = 1; i < results.length; i++) {
            if (!agree(results[0], results[i], fb.tol)) {
              bad.push(
                `${a}->${b} disagrees on ${JSON.stringify(fixture)}: ` +
                  `${routeName(rs[0])}=${JSON.stringify(results[0])} vs ` +
                  `${routeName(rs[i])}=${JSON.stringify(results[i])}`,
              );
            }
          }
        }
      }
    }
    return bad;
  }
  /**
   * Law 7 by loop obligations (docs/5-foundations, Thm 8 and 11; ADR-0005). Each frame in turn is
   * an entry: grow a breadth-first tree of transitions from it, then every transition NOT in
   * the tree carries one obligation, t(route(r->a)(x)) == route(r->b)(x), on the entry's
   * fixtures. Complete for invertible transitions; for lossy ones, exact on every value that can
   * arrive from the entry. Unlike checkRouteAgreement it sees round trips and loops of any
   * length, and it is linear in the number of transitions per entry frame.
   */
  checkLoops(): string[] {
    const bad: string[] = [];
    const ts = [...this.trans.values()].sort((x, y) => {
      const kx = x.from + " " + x.to, ky = y.from + " " + y.to;
      return kx < ky ? -1 : kx > ky ? 1 : 0;
    });
    for (const [rid, rf] of this.frames) {
      const tree = new Map<string, Transition[]>([[rid, []]]);
      const queue = [rid];
      while (queue.length) {
        const a = queue.shift()!;
        for (const t of ts)
          if (t.from === a && !tree.has(t.to)) { tree.set(t.to, [...tree.get(a)!, t]); queue.push(t.to); }
      }
      const used = new Set<Transition>();
      for (const r of tree.values()) for (const t of r) used.add(t);
      for (const t of ts) {
        if (used.has(t) || !tree.has(t.from)) continue;
        const tol = this.frames.get(t.to)?.tol ?? 0;
        for (const x of rf.fixtures) {
          const lhs = t.fn(this.apply(tree.get(t.from)!, x));
          const rhs = this.apply(tree.get(t.to)!, x);
          if (!agree(lhs, rhs, tol)) {
            bad.push(`entry ${rid}: ${t.from}->${t.to} breaks a loop on ${JSON.stringify(x)}: ` +
              `${JSON.stringify(lhs)} vs ${JSON.stringify(rhs)}`);
            break;
          }
        }
      }
    }
    return bad;
  }
}

function routeName(r: Transition[]): string {
  return r.length ? r[0].from + "->" + r.map((t) => t.to).join("->") : "(id)";
}

function agree(a: Value, b: Value, tol: number): boolean {
  if (tol > 0 && typeof a === "number" && typeof b === "number")
    return Math.abs(a - b) <= tol;
  return sameValue(a, b);
}

/** The v1 CONFORMANCE atlas — a fixture of the spec, not knowledge of the kernel. The kernel's
 *  own default registry is empty; vectors and the grader pass this one explicitly. Temperature,
 *  because it has exactly the three-route shape where a wrong constant shows up as
 *  disagreement rather than as a plausible number. */
export function conformanceFrames(): FrameRegistry {
  const fixtures: Value[] = [-40, 0, 37, 100];
  const r = new FrameRegistry();
  r.addFrame({ id: "temp.c", tol: 1e-9, fixtures })
    .addFrame({ id: "temp.f", tol: 1e-9, fixtures })
    .addFrame({ id: "temp.k", tol: 1e-9, fixtures });
  const n = (v: Value) => (typeof v === "number" ? v : NaN);
  r.addTransition({ from: "temp.c", to: "temp.f", fn: (v) => (n(v) * 9) / 5 + 32 });
  r.addTransition({ from: "temp.f", to: "temp.c", fn: (v) => ((n(v) - 32) * 5) / 9 });
  r.addTransition({ from: "temp.c", to: "temp.k", fn: (v) => n(v) + 273.15 });
  r.addTransition({ from: "temp.k", to: "temp.c", fn: (v) => n(v) - 273.15 });
  r.addTransition({ from: "temp.f", to: "temp.k", fn: (v) => ((n(v) - 32) * 5) / 9 + 273.15 });
  r.addTransition({ from: "temp.k", to: "temp.f", fn: (v) => ((n(v) - 273.15) * 9) / 5 + 32 });
  return r;
}
