// @ts-nocheck
import { leaf, port } from "../../core/src/index.js";
import { vetSource } from "./council-core.js";

var FORMULA_HELPERS = new Set(["sqrt", "abs", "round", "floor", "ceil", "min", "max", "sin", "cos", "tan", "log", "pow", "clamp", "lerp", "sum", "avg", "len", "upper", "lower", "trim", "join", "PI", "E", "true", "false", "null", "undefined", "NaN", "Infinity", "Math", "Number", "String", "Array", "Object", "Boolean", "if", "else", "then", "return", "const", "let", "var", "function", "new", "typeof", "in", "of"]);
export function extractFormulaSource(u) {
  const src = u?.body?.["@"] === "host/1" ? String(u.body.src ?? "") : "";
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
  const hasSymOp = /[+\-*/%^<>=?!×÷]|%\s*of\b|\b(sqrt|abs|round|floor|ceil|min|max|sin|cos|tan|log|pow|clamp|lerp|sum|avg|len|upper|lower|trim|join)\s*\(/i.test(s);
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
  // Rewrite informal `if <cond> then <A> else <B>` (including inside parentheses)
  for (let k = 0; k < 4; k++) {
    const next = s.replace(/\bif\s+([^?:()]+?(?:\([^()]*\)[^?:()]*)*?)\s+then\s+([^?:()]+?(?:\([^()]*\)[^?:()]*)*?)\s+else\s+([^),]+)/i, "(( $1 ) ? ( $2 ) : ( $3 ))");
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
