// ExprHost — native cross-core pure expression calculus (`council-expr/1`).
//
// Rescued from eidola-studio-0.3 (`workshop.py` / `EXPRESSION-LANGUAGE.md`) and implemented
// identically in TypeScript (`@eidola/core`) and Python (`oracle/`). Because every expression is
// a bounded canonical JSON AST with zero ambient globals, zero `new Function`, and a shared
// 2,048-step transitive call budget over already-declared `unit:...` identities, it provides
// Eidola's first cross-language bit-identical authored `host/1` language — including pure `map`,
// `filter`, and compositional `call`.

import { Value, canonHex, canonicalValue, isMap, sameValue } from "./canon.js";
import { Body, Unit, leaf, port, unitId } from "./model.js";
import { ExecutionPort, LeafDef } from "./ports.js";

export class ExprRefused extends Error {}

export type ExprAst = { op: string; [k: string]: unknown };

export interface ExprExample {
  input: Value;
  expected: Value;
}

export interface ExprSummary {
  nodes: number;
  references: string[];
  powers: string[];
  host: "council-expr/1";
}

/**
 * Registry of immutable declared `council-expr/1` unit ASTs, keyed strictly by content-addressed
 * `unit:...` SHA-256 IDs (never `draft:*` tickets). Sound under Law 3 because a `unit:...` ID
 * uniquely determines its immutable AST, and preventing draft entries enforces acyclic `call` DAGs.
 */
const DECLARED_EXPRS = new Map<string, ExprAst>();

const OPS = new Set([
  "input", "item", "literal", "get",
  "add", "sub", "mul", "div", "min", "max", "sum",
  "len", "concat", "join", "lines", "lower", "strip",
  "unique", "sort", "contains", "eq", "gt", "if",
  "map", "filter", "object", "call",
]);

const FIELDS: Record<string, string[]> = {
  input: [],
  item: [],
  literal: ["value"],
  get: ["from", "path"],
  add: ["args"],
  sub: ["args"],
  mul: ["args"],
  div: ["args"],
  min: ["args"],
  max: ["args"],
  sum: ["from"],
  len: ["from"],
  concat: ["args"],
  join: ["from", "separator"],
  lines: ["from"],
  lower: ["from"],
  strip: ["from"],
  unique: ["from"],
  sort: ["from"],
  contains: ["args"],
  eq: ["args"],
  gt: ["args"],
  if: ["test", "then", "else"],
  map: ["from", "body"],
  filter: ["from", "body"],
  object: ["fields"],
  call: ["unit", "input"],
};

export function parseStrictExprJson(text: string): ExprAst {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    throw new ExprRefused(`Invalid council-expr/1 JSON: ${(e as Error).message}`);
  }
  if (!isMap(parsed as Value) || typeof (parsed as Record<string, unknown>).op !== "string") {
    throw new ExprRefused("council-expr/1 root must be an object with string 'op'");
  }
  return parsed as ExprAst;
}

export function registerDeclaredExpr(id: string, u: Unit): void {
  if (!id.startsWith("unit:")) return;
  if (u.cls !== "pure" || u.powers.length > 0) return;
  if (u.body?.["@"] === "host/1" && u.body.lang === "council-expr/1") {
    try {
      const ast = parseStrictExprJson(u.body.src);
      DECLARED_EXPRS.set(id, ast);
    } catch {
      // Invalid ASTs fail lazily with a clear ExprRefused when validated or executed.
    }
  }
}

export function boundedExprValue(v: unknown, depth = 0): Value {
  if (depth > 16) throw new ExprRefused("Data nesting exceeds 16");
  if (v === null || typeof v === "boolean") return v;
  if (typeof v === "number") {
    if (!Number.isFinite(v) || Math.abs(v) > 1e100) throw new ExprRefused("Number outside finite host range");
    return Object.is(v, -0) ? 0 : v;
  }
  if (typeof v === "string") {
    if (v.length > 16000) throw new ExprRefused("String exceeds 16000 characters");
    return v;
  }
  if (Array.isArray(v)) {
    if (v.length > 256) throw new ExprRefused("List exceeds 256 entries");
    return v.map((x) => boundedExprValue(x, depth + 1));
  }
  if (typeof v === "object" && v !== null && !(v instanceof Uint8Array)) {
    const rec = v as Record<string, unknown>;
    const ks = Object.keys(rec);
    if (ks.length > 64 || ks.some((k) => typeof k !== "string" || k.length > 128)) {
      throw new ExprRefused("Map exceeds host limits");
    }
    const out: Record<string, Value> = {};
    for (const k of ks) out[k] = boundedExprValue(rec[k], depth + 1);
    return canonicalValue(out);
  }
  throw new ExprRefused("Only JSON values are supported");
}

function sortedCompactJson(v: unknown): string {
  if (v === null || typeof v === "boolean" || typeof v === "string") return JSON.stringify(v);
  if (typeof v === "number") {
    if (!Number.isFinite(v)) throw new ExprRefused("Non-finite JSON number");
    return JSON.stringify(Object.is(v, -0) ? 0 : v);
  }
  if (Array.isArray(v)) return `[${v.map(sortedCompactJson).join(",")}]`;
  if (typeof v === "object" && v !== null) {
    const rec = v as Record<string, unknown>;
    const ks = Object.keys(rec).sort();
    return `{${ks.map((k) => `${JSON.stringify(k)}:${sortedCompactJson(rec[k])}`).join(",")}}`;
  }
  throw new ExprRefused("Unsupported JSON type");
}

export function validateExpr(
  expr: unknown,
  hasDeclared: (id: string) => boolean = (id) => DECLARED_EXPRS.has(id),
): ExprSummary {
  const encoded = sortedCompactJson(expr);
  if (encoded.length > 16000) throw new ExprRefused("Definition exceeds 16000 characters");
  let nodes = 0;
  const refs = new Set<string>();

  const visit = (node: unknown, depth = 0, inMap = false): void => {
    nodes += 1;
    if (nodes > 64 || depth > 12) throw new ExprRefused("Expression exceeds 64 nodes / 12 levels");
    if (typeof node !== "object" || node === null || Array.isArray(node)) {
      throw new ExprRefused("Unknown expression operation");
    }
    const e = node as Record<string, unknown>;
    const op = e.op;
    if (typeof op !== "string" || !OPS.has(op)) throw new ExprRefused("Unknown expression operation");
    const want = new Set(["op", ...FIELDS[op]]);
    const keys = Object.keys(e);
    if (keys.length !== want.size || keys.some((k) => !want.has(k))) {
      throw new ExprRefused(`Wrong fields for ${op}`);
    }
    if (op === "item" && !inMap) throw new ExprRefused("item requires map/filter scope");
    if (op === "literal") boundedExprValue(e.value);
    if (op === "get") {
      const p = e.path;
      if (
        !Array.isArray(p) || p.length > 12 ||
        p.some((x) => typeof x !== "string" && !(typeof x === "number" && Number.isInteger(x)))
      ) {
        throw new ExprRefused("Bad field path");
      }
    }
    if (op === "join" && (typeof e.separator !== "string" || e.separator.length > 64)) {
      throw new ExprRefused("Bad separator");
    }
    if (op === "call") {
      if (typeof e.unit !== "string" || !e.unit.startsWith("unit:") || !hasDeclared(e.unit)) {
        throw new ExprRefused("Calls require an already declared unit ID");
      }
      refs.add(e.unit);
    }
    for (const key of ["from", "test", "then", "else", "input"]) {
      if (key in e) visit(e[key], depth + 1, inMap);
    }
    if ("body" in e) visit(e.body, depth + 1, true);
    if ("args" in e) {
      const args = e.args;
      if (!Array.isArray(args) || args.length < 1 || args.length > 16) {
        throw new ExprRefused("args needs 1-16 expressions");
      }
      if ((op === "contains" || op === "eq" || op === "gt" || op === "sub" || op === "div") && args.length !== 2) {
        throw new ExprRefused(`${op} needs two args`);
      }
      for (const a of args) visit(a, depth + 1, inMap);
    }
    if (op === "object") {
      const fields = e.fields;
      if (typeof fields !== "object" || fields === null || Array.isArray(fields)) {
        throw new ExprRefused("object needs fields map");
      }
      const fks = Object.keys(fields as Record<string, unknown>);
      if (fks.length > 32) throw new ExprRefused("object needs at most 32 fields");
      for (const k of fks) {
        if (!k || k.length > 128) throw new ExprRefused("Bad object key");
        visit((fields as Record<string, unknown>)[k], depth + 1, inMap);
      }
    }
  };

  visit(expr);
  return { nodes, references: [...refs].sort(), powers: [], host: "council-expr/1" };
}

/** Build a canonical `council-expr/1` pure unit (matching Studio 0.3 `workshop.definition`). */
export function exprDefinition(
  expr: ExprAst,
  inPort = "data",
  outPort = "result",
): { id: string; unit: Unit } {
  const src = sortedCompactJson(expr);
  const u = leaf("pure", { "@": "host/1", lang: "council-expr/1", src }, [
    port(inPort, "in", "any"),
    port(outPort, "out", "any"),
  ], []);
  return { id: unitId(u), unit: u };
}

export function evaluateExpr(
  expr: ExprAst,
  data: Value,
  lookupDeclared: (id: string) => ExprAst | undefined = (id) => DECLARED_EXPRS.get(id),
): { value: Value; steps: number } {
  const cleanData = boundedExprValue(data);
  validateExpr(expr, (id) => lookupDeclared(id) !== undefined);
  let remaining = 2048;

  const asNum = (v: Value): number => {
    if (typeof v !== "number") throw new ExprRefused("Expected a number");
    return v;
  };
  const asSeq = (v: Value): Value[] => {
    if (!Array.isArray(v)) throw new ExprRefused("Expected a list");
    return v;
  };
  const asText = (v: Value): string => {
    if (typeof v !== "string") throw new ExprRefused("Expected text");
    return v;
  };

  const ev = (e: ExprAst, d: Value, item: Value | undefined, depth: number): Value => {
    remaining -= 1;
    if (remaining < 0) throw new ExprRefused("Execution exceeds 2048 steps");
    if (depth > 4) throw new ExprRefused("Nested unit calls exceed 4");
    const op = e.op;
    const sub = (x: unknown): Value => ev(x as ExprAst, d, item, depth);
    let v: Value;

    if (op === "input") v = d;
    else if (op === "item") v = item as Value;
    else if (op === "literal") v = boundedExprValue(e.value);
    else if (op === "get") {
      let cur: Value = sub(e.from);
      for (const k of e.path as Array<string | number>) {
        if (isMap(cur) && typeof k === "string" && Object.prototype.hasOwnProperty.call(cur, k)) {
          cur = cur[k];
        } else if (Array.isArray(cur) && typeof k === "number" && Number.isInteger(k) && k >= 0 && k < cur.length) {
          cur = cur[k];
        } else {
          throw new ExprRefused(`Missing/incompatible field ${String(k)}`);
        }
      }
      v = cur;
    } else if (op === "map" || op === "filter") {
      const xs = asSeq(sub(e.from));
      const out: Value[] = [];
      for (const x of xs) {
        const r = ev(e.body as ExprAst, d, x, depth);
        if (op === "map") out.push(r);
        else if (r === true) out.push(x);
      }
      v = out;
    } else if (op === "object") {
      const fields = e.fields as Record<string, unknown>;
      const out: Record<string, Value> = {};
      for (const [k, child] of Object.entries(fields)) out[k] = sub(child);
      v = out;
    } else if (op === "call") {
      const child = lookupDeclared(e.unit as string);
      if (!child) throw new ExprRefused("Unit not declared");
      v = ev(child, sub(e.input), undefined, depth + 1);
    } else if (op === "if") {
      v = sub(sub(e.test) === true ? e.then : e.else);
    } else if ("args" in e) {
      const xs = (e.args as unknown[]).map(sub);
      if (op === "add") v = xs.reduce<number>((a, x) => a + asNum(x), 0);
      else if (op === "sub") v = asNum(xs[0]) - asNum(xs[1]);
      else if (op === "mul") v = xs.reduce<number>((a, x) => a * asNum(x), 1);
      else if (op === "div") {
        const den = asNum(xs[1]);
        if (den === 0) throw new ExprRefused("Division by zero");
        v = asNum(xs[0]) / den;
      } else if (op === "min") v = Math.min(...xs.map(asNum));
      else if (op === "max") v = Math.max(...xs.map(asNum));
      else if (op === "concat") {
        const strs = xs.map(asText);
        if (strs.reduce((a, s) => a + s.length, 0) > 16000) throw new ExprRefused("Concatenation exceeds limit");
        v = strs.join("");
      } else if (op === "contains") {
        const hay = xs[0], needle = xs[1];
        if (typeof hay === "string") {
          if (typeof needle !== "string") throw new ExprRefused("String contains requires string needle");
          v = hay.includes(needle);
        } else if (Array.isArray(hay)) {
          v = hay.some((el) => sameValue(el, needle));
        } else if (isMap(hay)) {
          v = typeof needle === "string" && Object.prototype.hasOwnProperty.call(hay, needle);
        } else {
          v = false;
        }
      } else if (op === "eq") {
        v = sameValue(xs[0], xs[1]);
      } else if (op === "gt") {
        v = asNum(xs[0]) > asNum(xs[1]);
      } else {
        throw new ExprRefused(`Unknown args op ${op}`);
      }
    } else {
      const x = sub(e.from);
      if (op === "sum") v = asSeq(x).reduce<number>((a, y) => a + asNum(y), 0);
      else if (op === "len") {
        v = typeof x === "string" ? x.length : Array.isArray(x) ? x.length : isMap(x) ? Object.keys(x).length : 0;
      } else if (op === "lower") v = asText(x).toLowerCase();
      else if (op === "strip") v = asText(x).trim();
      else if (op === "lines") v = asText(x).split(/\r\n|\r|\n/);
      else if (op === "join") {
        const strs = asSeq(x).map(asText);
        const sep = e.separator as string;
        const total = strs.reduce((a, s) => a + s.length, 0) + sep.length * Math.max(0, strs.length - 1);
        if (total > 16000) throw new ExprRefused("Join exceeds limit");
        v = strs.join(sep);
      } else if (op === "unique") {
        const seen = new Set<string>();
        const out: Value[] = [];
        for (const y of asSeq(x)) {
          const key = canonHex(y);
          if (!seen.has(key)) {
            seen.add(key);
            out.push(y);
          }
        }
        v = out;
      } else if (op === "sort") {
        v = [...asSeq(x)].sort((a, b) => {
          const sa = sortedCompactJson(a), sb = sortedCompactJson(b);
          return sa < sb ? -1 : sa > sb ? 1 : 0;
        });
      } else {
        throw new ExprRefused(`Unknown unary op ${op}`);
      }
    }
    return boundedExprValue(v);
  };

  const value = ev(expr, cleanData, undefined, 0);
  if (sortedCompactJson(value).length > 32000) throw new ExprRefused("Result exceeds 32000 characters");
  return { value, steps: 2048 - remaining };
}

/**
 * Mandatory example-gated promotion check (rescued from eidola-studio-0.3):
 * evaluates 1..8 `{input, expected}` cases under canonical Eidola `sameValue` equality.
 */
export function verifyExprExamples(
  expr: ExprAst,
  examples: ExprExample[],
  lookupDeclared: (id: string) => ExprAst | undefined = (id) => DECLARED_EXPRS.get(id),
): { ok: boolean; totalSteps: number; results: Array<{ ok: boolean; got?: Value; error?: string; steps: number }> } {
  if (!Array.isArray(examples) || examples.length < 1 || examples.length > 8) {
    throw new ExprRefused("Provide 1 to 8 verification examples");
  }
  const summary = validateExpr(expr, (id) => lookupDeclared(id) !== undefined);
  void summary;
  let totalSteps = 0;
  let allOk = true;
  const results = examples.map((ex) => {
    try {
      const { value, steps } = evaluateExpr(expr, ex.input, lookupDeclared);
      totalSteps += steps;
      const ok = sameValue(value, ex.expected);
      if (!ok) allOk = false;
      return { ok, got: value, steps };
    } catch (e) {
      allOk = false;
      return { ok: false, error: (e as Error).message, steps: 0 };
    }
  });
  return { ok: allOk, totalSteps, results };
}

export class ExprHost implements ExecutionPort {
  readonly kind = "council-expr/1";
  private cache = new Map<string, LeafDef>();

  resolve(body: Body, unit: Unit): LeafDef {
    if (body["@"] !== "host/1" || body.lang !== "council-expr/1") {
      throw new Error(`ExprHost cannot run ${body["@"]}${body["@"] === "host/1" ? ` (${body.lang})` : ""}`);
    }
    if (unit.cls !== "pure" || unit.powers.length > 0) {
      throw new ExprRefused("council-expr/1 units must be pure with no powers");
    }
    const ins = unit.ports.filter((p) => p.dir === "in");
    const outs = unit.ports.filter((p) => p.dir === "out");
    const cacheKey = `${body.src}|${ins.map((p) => p.name).join(",")}|${outs.map((p) => p.name).join(",")}`;
    const hit = this.cache.get(cacheKey);
    if (hit) return hit;

    const ast = parseStrictExprJson(body.src);
    validateExpr(ast);

    const def: LeafDef = {
      cook: (inp) => {
        let data: Value;
        if (ins.length === 1) {
          const pName = ins[0].name;
          if (!Object.prototype.hasOwnProperty.call(inp, pName)) return {};
          data = inp[pName];
        } else if (ins.length === 0) {
          data = null;
        } else {
          if (ins.some((p) => !Object.prototype.hasOwnProperty.call(inp, p.name))) return {};
          data = inp;
        }
        const { value } = evaluateExpr(ast, data);
        if (outs.length === 1) return { [outs[0].name]: value };
        if (isMap(value)) {
          const out: Record<string, Value> = {};
          for (const p of outs) if (Object.prototype.hasOwnProperty.call(value, p.name)) out[p.name] = value[p.name];
          return out;
        }
        return outs.length ? { [outs[0].name]: value } : {};
      },
    };
    this.cache.set(cacheKey, def);
    return def;
  }
}
