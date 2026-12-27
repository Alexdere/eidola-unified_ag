import { describe, expect, it } from "vitest";
import {
  Engine, ExprRefused, MemoryPersistence, Store, container, exprDefinition,
  graph, leaf, pane, port, primUnit, verifyExprExamples, wire,
} from "../src/index.js";

const jsSrc = (s: string) => ({ "@": "host/1" as const, lang: "js", src: s });

describe("unified invariants — Store.copyInto drafts, P2 canonical map order, E5 migrate guard, council-expr/1", () => {
  it("live undeclared drafts and ticket counter survive Store.copyInto and Engine.migrate", () => {
    const a = new Store(new MemoryPersistence());
    const n = a.putUnit(leaf("pure", jsSrc("return () => ({ out: 19 })"), [port("out", "out", "num")]));
    const d1 = a.putDraft(container([port("out", "out", "num")], graph({ n: pane(n) }, [wire(["n", "out"], ["@out", "out"])])));
    const d2 = a.putDraft(container([], graph({}, [])));
    const eng = new Engine(a, graph({ c1: pane(d1), c2: pane(d2) }, []));

    // E5: self-migration must refuse rather than loop
    expect(() => eng.migrate(a)).toThrow(/cannot migrate an engine into its own store/);

    const b = new Store(new MemoryPersistence());
    const migrated = eng.migrate(b);
    expect(b.hasUnit(d1)).toBe(true);
    expect(b.hasUnit(d2)).toBe(true);
    const r = migrated.tick({ observed: ["c1", "c2"] });
    expect(b.blob(r.sigma["c1/n#out"])).toBe(19);
    // Next draft ticket in destination does not collide with d1/d2
    const d3 = b.putDraft(container([], graph({}, [])));
    expect(d3).toBe("draft:3");
  });

  it("P2 closed: Store.blob() returns canonical UTF-8 key order regardless of insertion history", () => {
    const fmt = leaf("pure", jsSrc("return (i) => ({ out: JSON.stringify(i.m) })"), [
      port("m", "in", "map"), port("out", "out", "str"),
    ]);
    const emitBA = leaf("pure", jsSrc('return () => ({ out: { b: 2, a: 1 } })'), [port("out", "out", "map")]);

    // Store 1 sees {b:2, a:1} first
    const s1 = new Store(new MemoryPersistence());
    const uFmt1 = s1.putUnit(fmt), uEmit1 = s1.putUnit(emitBA);
    const r1 = new Engine(s1, graph({ e: pane(uEmit1), f: pane(uFmt1) }, [wire(["e", "out"], ["f", "m"])]))
      .tick({ observed: ["f"] });

    // Store 2 already saw {a:1, b:2} earlier in history, then runs the exact same {b:2, a:1} graph
    const s2 = new Store(new MemoryPersistence());
    s2.putBlob({ a: 1, b: 2 });
    const uFmt2 = s2.putUnit(fmt), uEmit2 = s2.putUnit(emitBA);
    const r2 = new Engine(s2, graph({ e: pane(uEmit2), f: pane(uFmt2) }, [wire(["e", "out"], ["f", "m"])]))
      .tick({ observed: ["f"] });

    expect(s1.blob(r1.sigma["f#out"])).toBe('{"a":1,"b":2}');
    expect(s2.blob(r2.sigma["f#out"])).toBe('{"a":1,"b":2}');
    expect(r1.sigmaHash).toBe(r2.sigmaHash);
  });

  it("council-expr/1 executes map, filter, compositional call, and example gate deterministically", () => {
    const st = new Store(new MemoryPersistence());

    // 1. Declare a reusable helper `double_plus_one(x) = x * 2 + 1`
    const helperAst = {
      op: "add",
      args: [{ op: "mul", args: [{ op: "input" }, { op: "literal", value: 2 }] }, { op: "literal", value: 1 }],
    };
    const gateCheck = verifyExprExamples(helperAst, [
      { input: 3, expected: 7 },
      { input: 10, expected: 21 },
    ]);
    expect(gateCheck.ok).toBe(true);

    const helperDef = exprDefinition(helperAst);
    // Undeclared unit ID cannot be called before putUnit/declare
    const pipelineAst = {
      op: "object",
      fields: {
        transformed: {
          op: "map",
          from: {
            op: "filter",
            from: { op: "input" },
            body: { op: "gt", args: [{ op: "item" }, { op: "literal", value: 2 }] },
          },
          body: { op: "call", unit: helperDef.id, input: { op: "item" } },
        },
        count: { op: "len", from: { op: "input" } },
      },
    };
    expect(() => st.putUnit(exprDefinition(pipelineAst).unit)).not.toThrow();
    // Register helper in store so call resolves
    const declaredHelperId = st.putUnit(helperDef.unit);
    expect(declaredHelperId).toBe(helperDef.id);

    const pipeCheck = verifyExprExamples(pipelineAst, [
      { input: [1, 2, 3, 5], expected: { count: 4, transformed: [7, 11] } },
    ]);
    expect(pipeCheck.ok).toBe(true);

    const pipeId = st.putUnit(exprDefinition(pipelineAst).unit);
    const srcId = st.putUnit(primUnit("core.const"));
    const eng = new Engine(
      st,
      graph({ s: pane(srcId, { config: [1, 2, 3, 5] }), p: pane(pipeId) }, [wire(["s", "out"], ["p", "data"])]),
    );
    const res = eng.tick({ observed: ["p"] });
    expect(st.blob(res.sigma["p#result"])).toEqual({ count: 4, transformed: [7, 11] });

    // Refuses item outside map/filter
    expect(() => verifyExprExamples({ op: "item" }, [{ input: 1, expected: 1 }])).toThrow(ExprRefused);
  });
});
