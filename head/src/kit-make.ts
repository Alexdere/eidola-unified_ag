// @ts-nocheck
import { container, graph, leaf, pane, port, wire } from "../../core/src/index.js";
import { STARTER, putLib } from "./library.js";
import { Surface, esc as esc4 } from "./kit-lib.js";
import { draftUnit, inlineRunner, workerRunner, vetSource } from "./council-core.js";

var SHAPES = /* @__PURE__ */ new Set(["num", "str", "bool", "list", "any"]);
var IDENT = /^[a-z][A-Za-z0-9]{0,15}$/;
export const catalog = () => STARTER.filter((a) => !a.id.startsWith("legacy")).map((a) => `${a.id}(${a.ports.filter((p) => p[1] === "in").map((p) => p[0]).join(",")}\u2192${a.ports.filter((p) => p[1] === "out").map((p) => p[0]).join(",")})`).join(" ");
export function authorPrompt(request, repair) {
  return `You author small units for Eidola, a visual dataflow room. Reply with ONE JSON object and nothing else.
A pure unit: {"kind":"unit","name":"wordcount","ins":[["text","str"]],"outs":[["words","num"]],"body":"if (typeof i.text !== 'string') return {};\\nreturn { words: i.text.split(/\\\\s+/).filter(Boolean).length };","sample":{"text":"a b c"}}
 - shapes: num, str, bool, list, any. Names are lowerCamel, at most 6 ports each way.
 - body is the inside of (i) => { BODY }: read inputs as i.port (undefined until they arrive: then return {}), return an object keyed by output ports.
 - pure: no time, no randomness, no network, no globals, no unbounded loops; at most 30 lines and 1000 characters.
A chip of library units: {"kind":"chip","name":"counter","ports":[["count","out","num"]],"panes":{"b":"button","t":"total"},"wires":[["b.out","t.x"],["t.out","@out.count"]]}
 - wires are ["pane.port","pane.port"]; "@in.name" and "@out.name" are the chip's own ports; no cycles.
 - library units (id(inputs\u2192outputs)): ${catalog()}
Request: ${request}${repair ? `
Your last answer was refused: ${repair}
Answer again with a corrected object.` : ""}`;
}
export function readProposal(text) {
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b < a) return { ok: false, why: "no JSON object in the reply" };
  let j;
  try {
    j = JSON.parse(text.slice(a, b + 1));
  } catch {
    return { ok: false, why: "the reply is not valid JSON" };
  }
  const name = typeof j.name === "string" && j.name.trim() ? j.name.trim().slice(0, 28) : "";
  if (!name) return { ok: false, why: "it has no name" };
  const pairs = (v, what) => {
    if (!Array.isArray(v)) return `${what} must be a list of [name, shape]`;
    if (v.length > 6) return `too many ${what}`;
    const out = [];
    for (const x of v) {
      if (!Array.isArray(x) || typeof x[0] !== "string" || !IDENT.test(x[0])) return `bad port name in ${what}`;
      const sh = typeof x[1] === "string" && SHAPES.has(x[1]) ? x[1] : "any";
      out.push([x[0], sh]);
    }
    return out;
  };
  if (j.kind === "unit" || j.kind === void 0 && typeof j.body === "string") {
    const ins = pairs(j.ins ?? [], "ins"), outs = pairs(j.outs, "outs");
    if (typeof ins === "string") return { ok: false, why: ins };
    if (typeof outs === "string") return { ok: false, why: outs };
    if (!outs.length) return { ok: false, why: "a unit needs at least one output" };
    if (typeof j.body !== "string") return { ok: false, why: "no body" };
    const issues = vetSource(j.body, 1e3);
    if (issues.length) return { ok: false, why: "refused at the host: " + issues.join("; ") };
    const sample = j.sample && typeof j.sample === "object" && !Array.isArray(j.sample) ? j.sample : {};
    return { ok: true, p: { kind: "unit", spec: { name, ins, outs, src: j.body }, sample } };
  }
  if (j.kind === "chip") {
    const ports = [];
    if (!Array.isArray(j.ports)) return { ok: false, why: "a chip needs ports" };
    for (const x of j.ports) {
      if (!Array.isArray(x) || typeof x[0] !== "string" || !IDENT.test(x[0]) || x[1] !== "in" && x[1] !== "out") return { ok: false, why: "bad chip port" };
      ports.push([x[0], x[1], typeof x[2] === "string" && SHAPES.has(x[2]) ? x[2] : "any"]);
    }
    const panes = j.panes && typeof j.panes === "object" && !Array.isArray(j.panes) ? j.panes : null;
    if (!panes || !Object.keys(panes).length) return { ok: false, why: "a chip needs panes" };
    if (Object.keys(panes).length > 12) return { ok: false, why: "over 12 panes" };
    const lib2 = {};
    for (const [k, v] of Object.entries(panes)) {
      if (!/^[a-z][a-z0-9]{0,5}$/.test(k)) return { ok: false, why: `bad pane name ${k}` };
      if (typeof v !== "string" || !STARTER.some((s) => s.id === v)) return { ok: false, why: `no library unit \u201C${String(v)}\u201D` };
      lib2[k] = v;
    }
    const wires = [];
    if (!Array.isArray(j.wires)) return { ok: false, why: "a chip needs wires" };
    const portsOf = (ep2, dir) => {
      const [o, p] = ep2.split(".");
      if (o === "@in") return dir === "out" && ports.some((x) => x[0] === p && x[1] === "in");
      if (o === "@out") return dir === "in" && ports.some((x) => x[0] === p && x[1] === "out");
      const u = lib2[o] && STARTER.find((s) => s.id === lib2[o]);
      return !!u && u.ports.some((x) => x[0] === p && x[1] === dir);
    };
    for (const w of j.wires) {
      if (!Array.isArray(w) || typeof w[0] !== "string" || typeof w[1] !== "string") return { ok: false, why: "bad wire" };
      if (!portsOf(w[0], "out")) return { ok: false, why: `wire from \u201C${w[0]}\u201D: not an output` };
      if (!portsOf(w[1], "in")) return { ok: false, why: `wire to \u201C${w[1]}\u201D: not an input` };
      wires.push([w[0], w[1]]);
    }
    const adj = /* @__PURE__ */ new Map();
    for (const [f, t] of wires) {
      const a1 = f.split(".")[0], b1 = t.split(".")[0];
      if (a1 !== "@in" && b1 !== "@out") adj.set(a1, [...adj.get(a1) ?? [], b1]);
    }
    const seen = /* @__PURE__ */ new Set(), stack = /* @__PURE__ */ new Set();
    const cyc = (n) => {
      if (stack.has(n)) return true;
      if (seen.has(n)) return false;
      seen.add(n);
      stack.add(n);
      const r = (adj.get(n) ?? []).some(cyc);
      stack.delete(n);
      return r;
    };
    if ([...Object.keys(lib2)].some(cyc)) return { ok: false, why: "the wires make a loop" };
    return { ok: true, p: { kind: "chip", name, ports, panes: lib2, wires } };
  }
  return { ok: false, why: "kind must be unit or chip" };
}
export function chipUnit(store, c) {
  const panes = Object.fromEntries(Object.entries(c.panes).map(([k, id2]) => {
    const a = STARTER.find((s) => s.id === id2);
    const pid = putLib(store, a);
    return [k, pane(pid, { mem: a.cls === "delay" ? k : void 0 })];
  }));
  const ep2 = (s) => s.split(".");
  return container(c.ports.map(([n, d, s]) => port(n, d, s)), graph(panes, c.wires.map(([f, t]) => wire(ep2(f), ep2(t)))));
}
var U2 = (name, ins, outs, body, sample) => ({ kind: "unit", spec: { name, ins, outs, src: body }, sample });
var KNOWN2 = [
  [/count.*words?|words?.*count|how many words/i, () => U2("wordcount", [["text", "str"]], [["words", "num"]], "if (typeof i.text !== 'string') return {};\nreturn { words: i.text.split(/\\s+/).filter(Boolean).length };", { text: "one two  three" })],
  [/upper ?case|capitali[sz]e all|shout/i, () => U2("shout", [["text", "str"]], [["out", "str"]], "if (typeof i.text !== 'string') return {};\nreturn { out: i.text.toUpperCase() };", { text: "quiet" })],
  [/lower ?case/i, () => U2("lower", [["text", "str"]], [["out", "str"]], "if (typeof i.text !== 'string') return {};\nreturn { out: i.text.toLowerCase() };", { text: "LOUD" })],
  [/revers/i, () => U2("reverse", [["text", "str"]], [["out", "str"]], "if (typeof i.text !== 'string') return {};\nreturn { out: Array.from(i.text).reverse().join('') };", { text: "stressed" })],
  [/slug/i, () => U2("slug", [["text", "str"]], [["out", "str"]], "if (typeof i.text !== 'string') return {};\nreturn { out: i.text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') };", { text: "Hello, Field Kit!" })],
  [/celsius|fahrenheit|temperature/i, () => U2("c to f", [["c", "num"]], [["f", "num"]], "if (typeof i.c !== 'number') return {};\nreturn { f: Math.round((i.c * 9 / 5 + 32) * 10) / 10 };", { c: 21 })],
  [/domain|host ?name|host of|the host/i, () => U2("host of", [["url", "str"]], [["host", "str"]], "if (typeof i.url !== 'string') return {};\nconst m = i.url.match(/^https?:\\/\\/([^\\/?#]+)/i);\nreturn { host: m ? m[1].replace(/^www\\./, '') : '' };", { url: "https://www.example.org/a?b=1" })],
  [/average|mean\b/i, () => U2("mean", [["xs", "list"]], [["mean", "num"]], "if (!Array.isArray(i.xs) || i.xs.length === 0) return {};\nconst ns = i.xs.filter((x) => typeof x === 'number');\nif (!ns.length) return {};\nreturn { mean: ns.reduce((a, b) => a + b, 0) / ns.length };", { xs: [1, 2, 3, 10] })],
  [/median/i, () => U2("median", [["xs", "list"]], [["median", "num"]], "if (!Array.isArray(i.xs)) return {};\nconst s = i.xs.filter((x) => typeof x === 'number').sort((a, b) => a - b);\nif (!s.length) return {};\nconst m = s.length >> 1;\nreturn { median: s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 };", { xs: [5, 1, 9, 2] })],
  [/sum|total/i, () => U2("sum", [["xs", "list"]], [["sum", "num"]], "if (!Array.isArray(i.xs)) return {};\nreturn { sum: i.xs.reduce((a, b) => a + (typeof b === 'number' ? b : 0), 0) };", { xs: [1, 2, 3.5] })],
  [/title ?case/i, () => U2("title case", [["text", "str"]], [["out", "str"]], "if (typeof i.text !== 'string') return {};\nreturn { out: i.text.toLowerCase().replace(/(^|\\s)(\\S)/g, (m, a, b) => a + b.toUpperCase()) };", { text: "the quick brown fox" })],
  [/count(er)?\b.*press|press.*count|click.*count|tally|counter/i, () => ({ kind: "chip", name: "counter", ports: [["count", "out", "num"]], panes: { b: "button", t: "total" }, wires: [["b.out", "t.x"], ["t.out", "@out.count"]] })],
  [/stop ?watch|elapsed|timer/i, () => ({ kind: "chip", name: "stopwatch", ports: [["secs", "out", "num"]], panes: { s: "seconds", r: "round" }, wires: [["s.out", "r.a"], ["r.out", "@out.secs"]] })],
  [/todo|checklist|task list/i, () => ({ kind: "chip", name: "todo", ports: [["items", "out", "list"]], panes: { s: "send", l: "scan" }, wires: [["s.out", "l.x"], ["l.out", "@out.items"]] })]
];
export function offlineAuthor(request) {
  for (const [re, mk] of KNOWN2) if (re.test(request)) {
    const p = mk(request);
    return JSON.stringify(p.kind === "unit" ? { kind: "unit", name: p.spec.name, ins: p.spec.ins, outs: p.spec.outs, body: p.spec.src, sample: p.sample } : p);
  }
  return JSON.stringify({ error: "offline author: " + KNOWN2.length + " things it can make" });
}
export const offlineKnows = ["word count", "upper / lower case", "reverse text", "slug", "celsius to fahrenheit", "host of a url", "mean / median / sum of a list", "title case", "a counter chip", "a stopwatch chip", "a todo chip"];
var MAKE_CSS = `
.main{flex-direction:row}
.left{width:340px;flex:0 0 auto;padding:14px;border-right:1px solid var(--edge);background:var(--bg1);overflow:auto}
.mid{flex:1;min-width:0;padding:14px 18px;overflow:auto}
textarea.big{min-height:110px;font:13px var(--sans)}
.ex button{margin:2px 4px 2px 0}
.stream{max-height:150px;overflow:auto}
.ports{display:grid;grid-template-columns:auto 1fr;gap:2px 10px;font:11.5px var(--mono);color:var(--ink2);margin:6px 0}
.ports b{color:var(--ink3);font-weight:400}
.pill{font:10.5px var(--mono);padding:1px 8px;border-radius:999px;border:1px solid var(--edge);color:var(--ink2)}
.pill.live{color:var(--ok);border-color:rgba(52,211,153,.4)}.pill.missing{color:var(--warm);border-color:rgba(251,191,36,.4)}
.hist div{padding:3px 0;font-size:11.5px;color:var(--ink3);cursor:pointer;border-bottom:1px solid rgba(120,113,108,.12)}.hist div:hover{color:var(--amber)}
`;
var MakeSurface = class extends Surface {
  suiteId = "make";
  css = MAKE_CSS;
  prop = null;
  raw = "";
  think = "";
  busy = false;
  err = "";
  notice = "";
  via = "";
  run = null;
  history = [];
  added = null;
  status() {
    return { ok: true, why: "" };
  }
  build(root) {
    root.innerHTML = `<div class="top"><h2>Make</h2><span class="stat" id="stat"></span><span class="sp"></span><span class="pill" id="model"></span><button id="b-set">model settings</button></div>
  <div class="main"><div class="left">
    <h4>Ask for a unit or a chip</h4>
    <textarea id="ask" class="big" placeholder="e.g. count the words in a text   \xB7   convert celsius to fahrenheit   \xB7   a counter that counts button presses" spellcheck="false"></textarea>
    <div class="row" style="margin-top:6px"><button id="go" class="pri">make it</button><span class="note" id="gn" style="margin:0"></span></div>
    <div class="ex note" id="ex"></div>
    <div class="note">The agent only returns text. The host reads it, vets the body, and runs it on the sample in a sandbox before you can add it. What lands in the room is an ordinary pure unit with no powers, or a chip of library units \u2014 both open on the field like anything else.</div>
    <h4 style="margin-top:14px">This session</h4><div class="hist" id="hist"></div>
  </div><div class="mid" id="mid"></div></div>`;
    const $ = (s) => this.$(s);
    $("#go").onclick = () => void this.make();
    $("#ask").addEventListener("keydown", (e) => {
      const k = e;
      if (k.key === "Enter" && (k.metaKey || k.ctrlKey)) void this.make();
    });
    $("#b-set").onclick = () => this.host.openSettings();
    $("#hist").onclick = (e) => {
      const d = e.target.closest("[data-q]");
      if (d) {
        $("#ask").value = d.dataset.q;
      }
    };
    $("#ex").onclick = (e) => {
      const d = e.target.closest("[data-q]");
      if (d) {
        $("#ask").value = d.dataset.q;
      }
    };
    $("#mid").onclick = (e) => {
      const t = e.target.closest("[data-act]");
      if (!t) return;
      if (t.dataset.act === "run") void this.runSample();
      if (t.dataset.act === "add") this.add();
      if (t.dataset.act === "open" && this.added) this.host.nav.workshop(this.added);
      if (t.dataset.act === "offline") void this.make(true);
    };
  }
  specFromForm() {
    if (!this.prop || this.prop.kind !== "unit") return null;
    const body = this.$("#body")?.value ?? this.prop.spec.src;
    let sample = this.prop.sample;
    const s = this.$("#sample");
    if (s) {
      try {
        const j = JSON.parse(s.value || "{}");
        if (j && typeof j === "object" && !Array.isArray(j)) sample = j;
      } catch {
      }
    }
    return { kind: "unit", spec: { ...this.prop.spec, src: body }, sample };
  }
  async runSample() {
    const u = this.specFromForm();
    if (!u) return;
    const issues = vetSource(u.spec.src, 1e3);
    this.run = issues.length ? { ok: false, error: "refused at the host: " + issues.join("; ") } : await (typeof Worker !== "undefined" ? workerRunner : inlineRunner)(u.spec, u.sample, 1500);
    this.prop = u;
    this.update();
  }
  async make(forceOffline = false) {
    const q = this.$("#ask").value.trim();
    if (!q || this.busy) return;
    this.busy = true;
    this.err = "";
    this.notice = "";
    this.prop = null;
    this.run = null;
    this.added = null;
    this.raw = "";
    this.think = "";
    this.update();
    const d = this.host.settings.describeFor("make");
    const offline = forceOffline || d.mode !== "live";
    this.via = offline ? "offline author (a small table, not a model)" : d.label;
    if (!this.history.includes(q)) this.history.unshift(q);
    try {
      let reply = "";
      if (offline) {
        reply = offlineAuthor(q);
        for (let k = 0; k < reply.length; k += 40) {
          this.raw += reply.slice(k, k + 40);
          this.update();
          await new Promise((r2) => setTimeout(r2, 12));
        }
        const e = JSON.parse(reply).error;
        if (e) {
          this.err = e + ` \u2014 try: ${offlineKnows.join(", ")}. Add a key in model settings for anything else.`;
          return;
        }
      } else {
        const be = this.host.settings.backendFor("make");
        let repair = "";
        for (let attempt = 0; attempt < 2; attempt++) {
          this.raw = "";
          this.think = "";
          reply = await new Promise((res, rej) => {
            let out = "";
            const sink = { piece: (p) => {
              if (p.k === "out") {
                out += p.text;
                this.raw = out;
              } else this.think += p.text;
              this.update();
            }, done: (e) => e ? rej(new Error(e)) : res(out) };
            be.ask({ prompt: authorPrompt(q, repair || void 0), role: "make", s: 0, n: attempt }, sink);
          });
          const r2 = readProposal(reply);
          if (r2.ok) {
            repair = "";
            break;
          }
          repair = r2.why;
          if (attempt === 1) {
            this.err = "the agent's answer was refused twice: " + r2.why;
            return;
          }
          this.notice = `first answer refused (${r2.why}) \u2014 asked again`;
          this.update();
        }
      }
      const r = readProposal(reply);
      if (!r.ok) {
        this.err = r.why;
        return;
      }
      this.prop = r.p;
      this.update();
      if (r.p.kind === "unit") await this.runSample();
    } catch (e) {
      this.err = String(e.message ?? e);
    } finally {
      this.busy = false;
      this.update();
    }
  }
  add() {
    let p = this.prop;
    if (!p) return;
    if (p.kind === "unit") {
      const u = this.specFromForm();
      p = u;
      const v = vetSource(u.spec.src, 1e3);
      if (v.length) {
        this.err = "refused at the host: " + v.join("; ");
        this.update();
        return;
      }
    }
    const id2 = p.kind === "unit" ? this.store.putUnit(safeDraftUnit(p.spec)) : this.store.putUnit(chipUnit(this.store, p));
    const name = p.kind === "unit" ? p.spec.name : p.name;
    const occ = this.host.addUnit(id2, p.kind === "unit" ? "authored" : "chip", name);
    this.host.nav.view("make");
    if (occ) {
      this.added = this.host.pathOf(occ);
      this.host.say(`${name} is in the field (sandboxed js-safe worker) \u2014 open it, rewire it, change its body`, "ok");
    }
    this.update();
  }
  update() {
    const d = this.host.settings.describeFor("make");
    const m = this.$("#model");
    m.className = "pill " + d.mode;
    m.textContent = d.mode === "live" ? `agent: ${d.label}` : d.mode === "mock" ? "agent: offline author" : "agent: no model \u2014 offline author";
    this.$("#stat").textContent = this.busy ? "thinking\u2026" : "";
    this.$("#go").disabled = this.busy;
    this.$("#ex").innerHTML = this.history.length ? "" : `try: ${["count the words in a text", "celsius to fahrenheit", "a counter that counts presses", "the median of a list"].map((q) => `<button class="sm" data-q="${esc4(q)}">${esc4(q)}</button>`).join("")}`;
    this.$("#hist").innerHTML = this.history.slice(0, 8).map((q) => `<div data-q="${esc4(q)}">${esc4(q)}</div>`).join("") || `<div class="dim">nothing yet</div>`;
    const mid = this.$("#mid");
    const active = this.sh.activeElement?.id;
    if (active === "body" || active === "sample") return;
    let h = "";
    if (this.busy || this.raw) h += `<div class="card"><h4>${esc4(this.via || "\u2026")}${this.busy ? " \xB7 answering" : ""}</h4>${this.think ? `<pre class="stream dim">${esc4(this.think.slice(-600))}</pre>` : ""}<pre class="stream">${esc4(this.raw.slice(-900))}</pre></div>`;
    if (this.notice) h += `<div class="note">${esc4(this.notice)}</div>`;
    if (this.err) h += `<div class="card" style="border-color:rgba(251,113,133,.5)"><div style="color:var(--no)">${esc4(this.err)}</div>${this.via.startsWith("offline") ? "" : `<div class="row" style="margin-top:6px"><button data-act="offline">use the offline author instead</button></div>`}</div>`;
    const p = this.prop;
    if (p?.kind === "unit") {
      const ports = `<div class="ports">${p.spec.ins.map(([n, s]) => `<b>in</b><span>${esc4(n)} <span class="dim">${esc4(s)}</span></span>`).join("")}${p.spec.outs.map(([n, s]) => `<b>out</b><span>${esc4(n)} <span class="dim">${esc4(s)}</span></span>`).join("")}</div>`;
      h += `<div class="card"><h4>proposed unit \xB7 pure \xB7 js-safe worker \xB7 no powers</h4><div style="font:600 15px var(--mono);color:var(--amber)">${esc4(p.spec.name)}</div>${ports}
      <label>body \u2014 inside (i) => { \u2026 }; vetted and runs inside a sealed Web Worker</label><textarea id="body" rows="${Math.min(14, p.spec.src.split("\n").length + 1)}" spellcheck="false">${esc4(p.spec.src)}</textarea>
      <label>sample input (JSON)</label><textarea id="sample" rows="2" spellcheck="false">${esc4(JSON.stringify(p.sample))}</textarea>
      <div class="row" style="margin-top:8px"><button data-act="run">run on sample</button><button data-act="add" class="pri" ${this.run && !this.run.ok ? "disabled" : ""}>add to the field</button>${this.added ? `<button data-act="open">open on the field</button>` : ""}</div>
      ${this.run ? `<pre style="margin-top:8px;${this.run.ok ? "" : "color:var(--no)"}">${esc4(this.run.ok ? "\u2192 " + JSON.stringify(this.run.value) : this.run.error ?? "")}</pre>` : ""}</div>`;
    } else if (p?.kind === "chip") {
      h += `<div class="card"><h4>proposed chip \xB7 library units only</h4><div style="font:600 15px var(--mono);color:var(--amber)">${esc4(p.name)}</div>
      <div class="ports">${p.ports.map(([n, dir, s]) => `<b>${dir}</b><span>${esc4(n)} <span class="dim">${esc4(s)}</span></span>`).join("")}</div>
      <pre>${esc4(Object.entries(p.panes).map(([k, v]) => `${k}: ${v}`).join("\n") + "\n" + p.wires.map(([f, t]) => `${f} \u2192 ${t}`).join("\n"))}</pre>
      <div class="row" style="margin-top:8px"><button data-act="add" class="pri">add to the field</button>${this.added ? `<button data-act="open">open on the field</button>` : ""}</div></div>`;
    }
    if (this.added) h += `<div class="note">Added at <code>${esc4(this.added)}</code>. Pure JS units from Make run in a sealed <code>js/sandbox-1</code> worker — never on the page thread.</div>`;
    if (!h) h = `<div class="empty">Describe a small unit or chip on the left.<br/><span class="dim">With a model key (model settings) any request works; offline, the author knows: ${esc4(offlineKnows.join(", "))}.</span></div>`;
    mid.innerHTML = h;
  }
};
export function safeDraftUnit(spec) {
  return leaf(
    "pure",
    { "@": "host/1", lang: "js/sandbox-1", src: "return (i) => {\n" + spec.src + "\n}" },
    [...spec.ins.map(([n, s]) => port(n, "in", s)), ...spec.outs.map(([n, s]) => port(n, "out", s))],
    []
  );
}
export const makeSuite = {
  id: "make",
  name: "Make",
  tab: "make",
  glyph: "\u270E",
  blurb: "Ask an agent for a unit or a chip. It returns text; the host vets it, runs it on a sample in a sandbox, and adds pure JS as a sealed js-safe worker unit.",
  installed: () => true,
  // nothing of its own lives in the graph: it is a place to make content, not content
  chipPath: () => null,
  install: () => [],
  attach: (host) => new MakeSurface(host)
};

