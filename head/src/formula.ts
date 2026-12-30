// @ts-nocheck
import { leaf, port, validateExpr } from "../../core/src/index.js";
import { vetSource } from "./council-core.js";

var FORMULA_HELPERS = new Set(["sqrt", "abs", "round", "floor", "ceil", "min", "max", "sin", "cos", "tan", "log", "pow", "clamp", "lerp", "sum", "avg", "len", "upper", "lower", "trim", "strip", "join", "concat", "contains", "PI", "E", "true", "false", "null", "undefined", "NaN", "Infinity", "Math", "Number", "String", "Array", "Object", "Boolean", "if", "else", "then", "return", "const", "let", "var", "function", "new", "typeof", "in", "of"]);

function sortedCompactExprJson(v) {
  if (v === null || typeof v === "boolean" || typeof v === "string") return JSON.stringify(v);
  if (typeof v === "number") return JSON.stringify(Object.is(v, -0) ? 0 : v);
  if (Array.isArray(v)) return `[${v.map(sortedCompactExprJson).join(",")}]`;
  if (typeof v === "object") {
    const ks = Object.keys(v).sort();
    return `{${ks.map((k) => `${JSON.stringify(k)}:${sortedCompactExprJson(v[k])}`).join(",")}}`;
  }
  return "null";
}

function litNode(value) {
  return { op: "literal", value: typeof value === "number" && Object.is(value, -0) ? 0 : value };
}

function tokenizeJsExpr(expr) {
  const toks = [];
  let i = 0;
  const n = expr.length;
  while (i < n) {
    const ch = expr[i];
    if (/\s/.test(ch)) { i++; continue; }
    // Numbers
    if (/[0-9]/.test(ch) || (ch === "." && i + 1 < n && /[0-9]/.test(expr[i + 1]))) {
      const m = /^[0-9]*\.?[0-9]+(?:[eE][+-]?[0-9]+)?/.exec(expr.slice(i));
      if (!m) return null;
      const num = Number(m[0]);
      if (!Number.isFinite(num)) return null;
      toks.push({ t: "num", v: num });
      i += m[0].length;
      continue;
    }
    // Strings
    if (ch === '"' || ch === "'") {
      let s = "", j = i + 1;
      while (j < n && expr[j] !== ch) {
        if (expr[j] === "\\" && j + 1 < n) {
          const nx = expr[j + 1];
          s += nx === "n" ? "\n" : nx === "t" ? "\t" : nx === "r" ? "\r" : nx;
          j += 2;
        } else {
          s += expr[j++];
        }
      }
      if (j >= n || expr[j] !== ch) return null;
      toks.push({ t: "str", v: s });
      i = j + 1;
      continue;
    }
    // Multi-char operators
    const three = expr.slice(i, i + 3);
    if (three === "===" || three === "!==") {
      toks.push({ t: "op", v: three });
      i += 3;
      continue;
    }
    const two = expr.slice(i, i + 2);
    if (["**", ">=", "<=", "&&", "||", "==", "!="].includes(two)) {
      toks.push({ t: "op", v: two });
      i += 2;
      continue;
    }
    // Single-char punct / ops
    if ("+-*/()?,:><!%".includes(ch)) {
      toks.push({ t: "op", v: ch });
      i += 1;
      continue;
    }
    // Identifiers
    if (/[A-Za-z_]/.test(ch)) {
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(expr.slice(i));
      if (!m) return null;
      toks.push({ t: "id", v: m[0] });
      i += m[0].length;
      continue;
    }
    return null;
  }
  return toks;
}

/**
 * Pure recursive-descent compiler from normalized JS infix expression -> canonical `council-expr/1` JSON AST.
 * Zero `eval`, zero new opcodes: desugars power (`0..4`), `abs`, `clamp`, `lerp`, comparisons & booleans.
 * Returns `{ ast, src }` when cleanly expressible & validated within 64 nodes / 12 depth; otherwise `null`.
 */
export function jsExprToCouncilExpr(jsExpr, vars) {
  const toks = tokenizeJsExpr(String(jsExpr ?? "").trim());
  if (!toks || !toks.length) return null;
  const varSet = new Set(vars || []);
  const singleVar = (vars || []).length === 1;
  let pos = 0;

  const peek = () => toks[pos] || null;
  const take = () => toks[pos++] || null;
  const matchOp = (op) => {
    const tk = peek();
    if (tk && tk.t === "op" && tk.v === op) { pos++; return true; }
    return false;
  };

  const makeVarNode = (name) => singleVar
    ? { op: "input" }
    : { op: "get", from: { op: "input" }, path: [name] };

  const flattenBin = (opName, nodeA, nodeB) => {
    const args = [];
    if (nodeA.op === opName) args.push(...nodeA.args); else args.push(nodeA);
    if (nodeB.op === opName) args.push(...nodeB.args); else args.push(nodeB);
    return args.length <= 16 ? { op: opName, args } : { op: opName, args: [nodeA, nodeB] };
  };

  const parseTernary = (d) => {
    if (d > 64) return null;
    const cond = parseOr(d + 1);
    if (!cond) return null;
    if (matchOp("?")) {
      const t = parseTernary(d + 1);
      if (!t || !matchOp(":")) return null;
      const f = parseTernary(d + 1);
      if (!f) return null;
      return { op: "if", test: cond, then: t, else: f };
    }
    return cond;
  };

  const parseOr = (d) => {
    let left = parseAnd(d + 1);
    if (!left) return null;
    while (matchOp("||")) {
      const right = parseAnd(d + 1);
      if (!right) return null;
      left = { op: "if", test: left, then: litNode(true), else: right };
    }
    return left;
  };

  const parseAnd = (d) => {
    let left = parseEq(d + 1);
    if (!left) return null;
    while (matchOp("&&")) {
      const right = parseEq(d + 1);
      if (!right) return null;
      left = { op: "if", test: left, then: right, else: litNode(false) };
    }
    return left;
  };

  const parseEq = (d) => {
    let left = parseCmp(d + 1);
    if (!left) return null;
    while (true) {
      if (matchOp("===") || matchOp("==")) {
        const right = parseCmp(d + 1);
        if (!right) return null;
        left = { op: "eq", args: [left, right] };
      } else if (matchOp("!==") || matchOp("!=")) {
        const right = parseCmp(d + 1);
        if (!right) return null;
        left = { op: "if", test: { op: "eq", args: [left, right] }, then: litNode(false), else: litNode(true) };
      } else break;
    }
    return left;
  };

  const parseCmp = (d) => {
    let left = parseAdd(d + 1);
    if (!left) return null;
    while (true) {
      if (matchOp(">")) {
        const right = parseAdd(d + 1);
        if (!right) return null;
        left = { op: "gt", args: [left, right] };
      } else if (matchOp("<")) {
        const right = parseAdd(d + 1);
        if (!right) return null;
        left = { op: "gt", args: [right, left] };
      } else if (matchOp(">=")) {
        const right = parseAdd(d + 1);
        if (!right) return null;
        left = { op: "if", test: { op: "gt", args: [right, left] }, then: litNode(false), else: litNode(true) };
      } else if (matchOp("<=")) {
        const right = parseAdd(d + 1);
        if (!right) return null;
        left = { op: "if", test: { op: "gt", args: [left, right] }, then: litNode(false), else: litNode(true) };
      } else break;
    }
    return left;
  };

  const parseAdd = (d) => {
    let left = parseMul(d + 1);
    if (!left) return null;
    while (true) {
      if (matchOp("+")) {
        const right = parseMul(d + 1);
        if (!right) return null;
        left = flattenBin("add", left, right);
      } else if (matchOp("-")) {
        const right = parseMul(d + 1);
        if (!right) return null;
        left = { op: "sub", args: [left, right] };
      } else break;
    }
    return left;
  };

  const parseMul = (d) => {
    let left = parseUnary(d + 1);
    if (!left) return null;
    while (true) {
      if (matchOp("*")) {
        const right = parseUnary(d + 1);
        if (!right) return null;
        left = flattenBin("mul", left, right);
      } else if (matchOp("/")) {
        const right = parseUnary(d + 1);
        if (!right) return null;
        left = { op: "div", args: [left, right] };
      } else if (matchOp("%")) {
        // Modulo is not in council-expr/1 -> cleanly fall back to js/sandbox-1
        return null;
      } else break;
    }
    return left;
  };

  const parseUnary = (d) => {
    if (d > 64) return null;
    if (matchOp("+")) return parseUnary(d + 1);
    if (matchOp("-")) {
      const inner = parseUnary(d + 1);
      if (!inner) return null;
      if (inner.op === "literal" && typeof inner.value === "number") return litNode(-inner.value);
      return { op: "sub", args: [litNode(0), inner] };
    }
    if (matchOp("!")) {
      const inner = parseUnary(d + 1);
      if (!inner) return null;
      return { op: "if", test: inner, then: litNode(false), else: litNode(true) };
    }
    return parsePow(d + 1);
  };

  const parsePow = (d) => {
    const base = parsePrimary(d + 1);
    if (!base) return null;
    if (matchOp("**")) {
      const exp = parseUnary(d + 1);
      if (!exp || exp.op !== "literal" || typeof exp.value !== "number" || !Number.isInteger(exp.value)) return null;
      const e = exp.value;
      if (e === 0) return litNode(1);
      if (e === 1) return base;
      if (e >= 2 && e <= 4) {
        return { op: "mul", args: Array.from({ length: e }, () => JSON.parse(JSON.stringify(base))) };
      }
      return null;
    }
    return base;
  };

  const parseHelper = (name, args) => {
    if (name === "min" && args.length >= 1) return { op: "min", args };
    if (name === "max" && args.length >= 1) return { op: "max", args };
    if (name === "sum" && args.length === 1) return { op: "sum", from: args[0] };
    if (name === "len" && args.length === 1) return { op: "len", from: args[0] };
    if (name === "lower" && args.length === 1) return { op: "lower", from: args[0] };
    if ((name === "trim" || name === "strip") && args.length === 1) return { op: "strip", from: args[0] };
    if (name === "concat" && args.length >= 1) return { op: "concat", args };
    if (name === "contains" && args.length === 2) return { op: "contains", args };
    if (name === "join" && (args.length === 1 || (args.length === 2 && args[1].op === "literal" && typeof args[1].value === "string"))) {
      return { op: "join", from: args[0], separator: args.length === 2 ? args[1].value : ", " };
    }
    if (name === "abs" && args.length === 1) {
      const x = args[0];
      return { op: "if", test: { op: "gt", args: [litNode(0), x] }, then: { op: "sub", args: [litNode(0), JSON.parse(JSON.stringify(x))] }, else: JSON.parse(JSON.stringify(x)) };
    }
    if (name === "clamp" && args.length === 3) {
      return { op: "min", args: [args[2], { op: "max", args: [args[1], args[0]] }] };
    }
    if (name === "lerp" && args.length === 3) {
      return { op: "add", args: [args[0], { op: "mul", args: [{ op: "sub", args: [args[1], JSON.parse(JSON.stringify(args[0]))] }, args[2]] }] };
    }
    return null;
  };

  const parsePrimary = (d) => {
    if (d > 64) return null;
    const tk = take();
    if (!tk) return null;
    if (tk.t === "num" || tk.t === "str") return litNode(tk.v);
    if (tk.t === "op" && tk.v === "(") {
      const inner = parseTernary(d + 1);
      if (!inner || !matchOp(")")) return null;
      return inner;
    }
    if (tk.t === "id") {
      if (tk.v === "true") return litNode(true);
      if (tk.v === "false") return litNode(false);
      if (tk.v === "null") return litNode(null);
      if (tk.v === "PI") return litNode(Math.PI);
      if (tk.v === "E") return litNode(Math.E);
      if (matchOp("(")) {
        const args = [];
        if (!matchOp(")")) {
          do {
            const a = parseTernary(d + 1);
            if (!a) return null;
            args.push(a);
          } while (matchOp(","));
          if (!matchOp(")")) return null;
        }
        return parseHelper(tk.v, args);
      }
      if (varSet.has(tk.v)) return makeVarNode(tk.v);
      return null;
    }
    return null;
  };

  const ast = parseTernary(0);
  if (!ast || pos !== toks.length) return null;
  try {
    validateExpr(ast);
    return { ast, src: sortedCompactExprJson(ast) };
  } catch {
    return null;
  }
}

/** Deterministically render a `council-expr/1` AST back to readable infix formula text. */
export function decompileExprFormula(ast, ins = []) {
  const singleName = ins.length === 1 ? ins[0] : "x";
  const prec = (op) => ({ if: 1, eq: 2, gt: 2, add: 3, sub: 3, mul: 4, div: 4 }[op] || 9);
  const go = (e, parentPrec = 0) => {
    if (!e || typeof e !== "object") return "?";
    const op = e.op;
    if (op === "input") return singleName;
    if (op === "item") return "item";
    if (op === "literal") return typeof e.value === "string" ? JSON.stringify(e.value) : String(e.value);
    if (op === "get") {
      const base = e.from?.op === "input" ? "" : go(e.from, 9) + ".";
      return base + (e.path || []).join(".");
    }
    if (op === "add" || op === "mul") {
      const sym = op === "add" ? " + " : " * ";
      const txt = (e.args || []).map((a) => go(a, prec(op))).join(sym);
      return prec(op) < parentPrec ? `(${txt})` : txt;
    }
    if (op === "sub" || op === "div" || op === "gt" || op === "eq") {
      const sym = { sub: " - ", div: " / ", gt: " > ", eq: " == " }[op];
      const txt = `${go(e.args?.[0], prec(op))}${sym}${go(e.args?.[1], prec(op) + 0.1)}`;
      return prec(op) < parentPrec ? `(${txt})` : txt;
    }
    if (op === "if") {
      const txt = `if ${go(e.test, 1)} then ${go(e.then, 1)} else ${go(e.else, 1)}`;
      return 1 < parentPrec ? `(${txt})` : txt;
    }
    if (op === "min" || op === "max" || op === "concat" || op === "contains") {
      return `${op}(${(e.args || []).map((a) => go(a, 0)).join(", ")})`;
    }
    if (op === "sum" || op === "len" || op === "lower" || op === "strip" || op === "lines" || op === "unique" || op === "sort") {
      return `${op}(${go(e.from, 0)})`;
    }
    if (op === "join") return `join(${go(e.from, 0)}, ${JSON.stringify(e.separator ?? ", ")})`;
    return op;
  };
  return go(ast, 0);
}

export function extractFormulaSource(u) {
  if (u?.body?.["@"] !== "host/1") return null;
  if (u.body.lang === "council-expr/1") {
    try {
      const ast = JSON.parse(String(u.body.src ?? ""));
      const ins = (u.ports || []).filter((p) => p.dir === "in").map((p) => p.name);
      return decompileExprFormula(ast, ins);
    } catch {
      return null;
    }
  }
  const src = String(u.body.src ?? "");
  const m = src.match(/^\/\/\s*@formula:\s*(.+)$/m);
  return m ? m[1].trim() : null;
}

export function prettifyFormula(raw) {
  return String(raw ?? "").trim()
    .replace(/\bmultiplied\s+by\b/gi, "\xD7")
    .replace(/\btimes\b/gi, "\xD7")
    .replace(/\bdivided\s+by\b/gi, "\xF7")
    .replace(/\s*\*\*\s*/g, "^")
    .replace(/\s*\*\s*/g, " \xD7 ")
    .replace(/\s*\/\s*/g, " \xF7 ");
}

export function parseInformalFormula(raw) {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return { raw: "", jsExpr: "", vars: [], hasOp: false, isNum: false, numVal: NaN, err: null };
  const numVal = Number(trimmed);
  const isNum = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(trimmed) && Number.isFinite(numVal);
  // Protect string literals before operator normalization
  const strs = [];
  let s = trimmed.replace(/(["'])(?:\\.|(?!\1).)*\1/g, (m) => {
    const idx = strs.length;
    strs.push(m);
    return `__STR${idx}__`;
  });
  const hasWordOp = /\b(times|multiplied\s+by|divided\s+by|over|plus|minus|squared|cubed|to\s+the\s+power\s+of|percent\s+of|mod|modulo|equals|is\s+equal\s+to|not\s+equal\s+to|greater\s+than|more\s+than|less\s+than|at\s+least|at\s+most|if\s+.+\s+then)\b/i.test(s);
  const hasSymOp = /[+\-*/%^<>=?!×÷]|%\s*of\b|\b(sqrt|abs|round|floor|ceil|min|max|sin|cos|tan|log|pow|clamp|lerp|sum|avg|len|upper|lower|trim|strip|join|concat|contains)\s*\(/i.test(s);
  const hasOp = !isNum && (hasWordOp || hasSymOp);
  // Normalize informal English math/logic into JS expression
  s = s
    .replace(/\bmultiplied\s+by\b/gi, " * ")
    .replace(/\btimes\b/gi, " * ")
    .replace(/×/g, " * ")
    .replace(/\bdivided\s+by\b/gi, " / ")
    .replace(/\bover\b/gi, " / ")
    .replace(/÷/g, " / ")
    .replace(/\bpercent\s+of\b/gi, " * 0.01 * ")
    .replace(/%\s*of\b/gi, " * 0.01 * ")
    .replace(/\bplus\b/gi, " + ")
    .replace(/\bminus\b/gi, " - ")
    .replace(/\bsquared\b/gi, " ** 2 ")
    .replace(/\bcubed\b/gi, " ** 3 ")
    .replace(/\bto\s+the\s+power\s+of\b/gi, " ** ")
    .replace(/\^/g, " ** ")
    .replace(/\bmod(?:ulo)?\b/gi, " % ")
    .replace(/\bgreater\s+than\s+or\s+equal\s+to\b/gi, " >= ")
    .replace(/\bat\s+least\b/gi, " >= ")
    .replace(/\bless\s+than\s+or\s+equal\s+to\b/gi, " <= ")
    .replace(/\bat\s+most\b/gi, " <= ")
    .replace(/\bgreater\s+than\b/gi, " > ")
    .replace(/\bmore\s+than\b/gi, " > ")
    .replace(/\bless\s+than\b/gi, " < ")
    .replace(/\bis\s+equal\s+to\b/gi, " === ")
    .replace(/\bnot\s+equal\s+to\b/gi, " !== ")
    .replace(/\bequals\b/gi, " === ")
    .replace(/\band\b/gi, " && ")
    .replace(/\bor\b/gi, " || ")
    .replace(/\bnot\b/gi, " !");
  // Rewrite informal `if <cond> then <A> else <B>` (including balanced parentheses in cond/then/else)
  for (let k = 0; k < 4; k++) {
    const next = s.replace(/\bif\s+(.+?)\s+then\s+(.+?)\s+else\s+([^,)]+(?:\([^()]*\)[^,)]*)*)/i, "(( $1 ) ? ( $2 ) : ( $3 ))");
    if (next === s) break;
    s = next;
  }
  // Extract candidate variable names (ignoring dotted properties, helpers, keywords, string placeholders)
  const vars = [];
  const seen = /* @__PURE__ */ new Set();
  const idRe = /(^|[^.\w$])([A-Za-z_][A-Za-z0-9_]*)/g;
  let m;
  while ((m = idRe.exec(s)) !== null) {
    const name = m[2];
    if (/^__STR\d+__$/.test(name) || FORMULA_HELPERS.has(name) || seen.has(name)) continue;
    seen.add(name);
    vars.push(name);
  }
  const jsExpr = s.replace(/__STR(\d+)__/g, (_, i) => strs[Number(i)]).replace(/\s+/g, " ").trim();
  let err = null;
  if (hasOp) {
    const issues = vetSource(jsExpr, 800);
    if (issues.length) err = issues[0];
    else {
      try {
        new Function(...vars, `return (${jsExpr});`);
      } catch (e) {
        err = e?.message || "syntax error";
      }
    }
  }
  return { raw: trimmed, jsExpr, vars, hasOp, isNum, numVal, err };
}

export function compileFormulaUnit(raw, selectedVars) {
  const parsed = parseInformalFormula(raw);
  const vars = (selectedVars ?? parsed.vars).filter((v) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(v));
  let expr = parsed.jsExpr;
  if (!parsed.hasOp) {
    if (vars.length === 1 && parsed.raw.trim() === vars[0]) expr = vars[0];
    else if (vars.length > 0) {
      // Template mode: substitute selected variable words cleanly inside a string template or join
      const parts = [];
      let rem = parsed.raw;
      const vset = new Set(vars);
      const tokRe = /([A-Za-z_][A-Za-z0-9_]*)/g;
      let last = 0, m;
      while ((m = tokRe.exec(rem)) !== null) {
        if (vset.has(m[1])) {
          if (m.index > last) parts.push(JSON.stringify(rem.slice(last, m.index)));
          parts.push(`String(${m[1]})`);
          last = m.index + m[0].length;
        }
      }
      if (last < rem.length) parts.push(JSON.stringify(rem.slice(last)));
      expr = parts.length ? parts.join(" + ") : JSON.stringify(parsed.raw);
    } else {
      expr = JSON.stringify(parsed.raw);
    }
  }

  // Prefer cross-core `council-expr/1` (zero eval, bit-identical TS + Python + export/py/) whenever representable!
  if (parsed.hasOp || parsed.isNum || (vars.length === 1 && parsed.raw.trim() === vars[0]) || vars.length === 0) {
    const compiledExpr = jsExprToCouncilExpr(expr, vars);
    if (compiledExpr) {
      return leaf(
        "pure",
        { "@": "host/1", lang: "council-expr/1", src: compiledExpr.src },
        [...vars.map((v) => port(v, "in", "any")), port("out", "out", "any")],
        [],
      );
    }
  }

  // Clean fallback to sealed `js/sandbox-1` worker for JS-only functions (sin, cos, sqrt, round, templates, etc.)
  const issues = vetSource(expr, 1e3);
  if (issues.length) throw new Error("formula refused: " + issues.join("; "));
  try {
    new Function(...vars, `return (${expr});`);
  } catch (e) {
    throw new Error("formula syntax: " + (e?.message ?? e));
  }
  const guard = vars.length ? `  if (${vars.map((v) => `i.${v} === undefined`).join(" || ")}) return {};\n  const { ${vars.join(", ")} } = i;\n` : "";
  const src = `// @formula: ${parsed.raw.replace(/\r?\n/g, " ")}\n` +
    `return (i) => {\n` +
    `  const sqrt=Math.sqrt,abs=Math.abs,round=Math.round,floor=Math.floor,ceil=Math.ceil,min=Math.min,max=Math.max,sin=Math.sin,cos=Math.cos,tan=Math.tan,log=Math.log,pow=Math.pow,PI=Math.PI,E=Math.E;\n` +
    `  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v)),lerp=(a,b,t)=>a+(b-a)*t;\n` +
    `  const sum=(a)=>Array.isArray(a)?a.reduce((s,x)=>s+(typeof x==='number'?x:0),0):0;\n` +
    `  const avg=(a)=>{const ns=Array.isArray(a)?a.filter(x=>typeof x==='number'):[];return ns.length?ns.reduce((s,x)=>s+x,0)/ns.length:0;};\n` +
    `  const len=(x)=>x==null?0:typeof x==='string'||Array.isArray(x)?x.length:typeof x==='object'?Object.keys(x).length:0;\n` +
    `  const upper=(s)=>String(s??'').toUpperCase(),lower=(s)=>String(s??'').toLowerCase(),trim=(s)=>String(s??'').trim(),join=(a,sep=', ')=>Array.isArray(a)?a.join(sep):String(a??'');\n` +
    guard +
    `  const __v = (${expr});\n` +
    `  if (typeof __v === 'number' && !Number.isFinite(__v)) return {};\n` +
    `  return { out: typeof __v === 'number' ? Math.round(__v * 1e6) / 1e6 : __v };\n` +
    `}`;
  return leaf(
    "pure",
    { "@": "host/1", lang: "js/sandbox-1", src },
    [...vars.map((v) => port(v, "in", "any")), port("out", "out", "any")],
    []
  );
}
