// Hands-on buildability audit of the base head, as a person working only inside it.
// Each attempt resets the room, then drives the omnibar / values / author panel through the page's own
// UI and records what happened. Output: audit-results.json (+ shots-v02/*.png). Run:
//   PW_CHROME=/usr/bin/google-chrome node buildability-audit.mjs [dist/eidola-base-v0.2-dev.html]
import { boot } from "./audit-lib.mjs";
import http from "node:http";
import fs from "node:fs";

const file = process.argv[2] ?? "dist/eidola-base-v0.2-dev.html";
const h = await boot(file);
const { cmd, show, E, page, typeInto, author, val } = h;
const results = [];
const attempt = async (id, title, fn) => {
  if (process.env.ONLY && !process.env.ONLY.split(",").includes(id)) return;
  await h.fresh();
  console.log(`\n== ${id}. ${title}`);
  const r = { id, title, status: "failed", friction: [], missing: [], result: "" };
  try { await fn(r); } catch (e) { console.log("   !! script error: " + e.message.split("\n").slice(0,3).join(" / ")); r.friction.push("script error: " + e.message.split("\n")[0]); r.status = r.status === "succeeded" ? "partial" : r.status; }
  r.steps = [...h.steps];
  results.push(r);
  console.log(`   => ${r.status}: ${r.result}`);
};
const ok = (cond, what) => { console.log(`   ${cond ? "ok" : "XX"} ${what}`); return !!cond; };
const step_ = async (n) => { for (let i = 0; i < n; i++) await cmd('step', 120); };
const wait = (ms) => page.waitForTimeout(ms);
const running = () => E(() => window.eidola.running);
const run = async () => { if (!(await running())) await cmd("run"); };
const stop = async () => { if (await running()) await cmd("run"); };
const outv = (occ, port = "out") => E(([o, p]) => JSON.stringify(window.eidola.outValue(o, p)), [occ, port]);
const lastOcc = () => E(() => { const k = Object.keys(window.eidola.graph.panes); return k[k.length - 1]; });

// ---------------------------------------------------------------------------------------------------------
await attempt("A1", "a counter and a ticker (no typing needed)", async (r) => {
  await cmd("const 1");                 // the step
  r.friction.push("a fresh room is NOT running: nothing ticks until you type `run` (or `step`); a loop built while stopped just sits there");
  await run();
  await cmd("add");                     // add1 <- const1
  await cmd("last");                    // last1 <- add1 (the memory cell)
  await cmd("last1 > add1.a");          // close the loop: add1.a <- last1.out
  await cmd("const1 > add1.b");
  await wait(1500); await show("counting");
  const v1 = Number(await val("last1")); await wait(1000); const v2 = Number(await val("last1"));
  const counts = ok(v2 > v1 && v1 > 0, `the loop through a delay counts by itself (${v1} → ${v2})`);
  await cmd("clock"); await cmd("label"); await cmd("clock1 > label1.x"); await cmd("show", 150);
  await h.shot("A1-counter"); await show("final");
  r.status = counts ? "succeeded" : "failed";
  r.result = `a counter from four library units (const, add, last + the feedback wire), plus a tick display from clock+label`;
  r.friction.push(
    "a clock gives the tick INDEX of the head, not time: no seconds, no timer that fires every N, no 'after 3 s'",
    "the counter cannot be reset or paused from inside: there is no button/pulse widget, only `run` for the whole room",
    "to close a loop you have to know the port names (last1 > add1.a) and type the route (or drag between port dots)",
    "the count runs at the head's tick rate (options → tick rate), not a rate you choose in the graph");
  r.missing.push("button / event source", "timer (every N ticks / seconds)", "reset");
});

// ---------------------------------------------------------------------------------------------------------
await attempt("A2", "running stats of typed input (total, count, mean, min/max)", async (r) => {
  await stop();
  await cmd("num 3"); const num = await lastOcc();
  await cmd("total"); await cmd("history", 150); await cmd(`${num} > history1.x`);
  for (const t of ["5", "10"]) await typeInto(num, t);
  await step_(2);
  await show("library only: typed 3 (initial), 5, 10, then two steps");
  const tot = await val("total1"); const hist = await outv("history1");
  console.log("   total:", tot, " history:", hist);
  ok(/18/.test(tot) === false, `library total after 3,5,10 is ${tot}, not 18: a held value is re-added on every tick`);
  await run(); await wait(1200); const totRun = await val("total1"); await stop();
  r.friction.push("verbs wire themselves to whichever pane has focus: `history` first logged the running total (the stray 9, 12 at the front of the list) until it was re-routed from the number");
  r.friction.push(`library only: total of typed 3, 5, 10 reads ${tot} (not 18) and history is ${hist}: a source is a held LEVEL, and every tick (a typed edit, a \`step\`, even making a pane) re-adds it; running for one second takes the total to ${totRun}. There is no event / on-change unit, and the library has no count, mean, min or max`);
  // fix it from inside: a delay authored in the panel that only appends when the value CHANGED and keeps n/sum/min/max in its fold
  await h.fresh();
  await cmd("num 3"); const n2 = await lastOcc();
  const tally = await author({ cls: "delay", powers: ["mem:r", "mem:w"], ports: [["x", "in", "num"], ["n", "out", "num"], ["mean", "out", "num"], ["min", "out", "num"], ["max", "out", "num"]],
    src: `return {
  read: (ctx) => { const s = ctx.memFold((a, v) => { a.n++; a.sum += v; a.min = Math.min(a.min, v); a.max = Math.max(a.max, v); return a; }, { n: 0, sum: 0, min: Infinity, max: -Infinity });
    return { n: s.n, mean: s.n ? s.sum / s.n : 0, min: s.n ? s.min : 0, max: s.n ? s.max : 0 }; },
  write: (i, ctx) => { if (typeof i.x === 'number' && i.x !== ctx.memFold((a, v) => v, undefined)) ctx.memAppend(i.x); }
}` });
  console.log("   author err:", JSON.stringify(tally.err));
  await cmd(`name ${tally.occ} tally`); await cmd(`${n2} > tally.x`);
  await stop();
  for (const t of ["5", "10"]) await typeInto(n2, t);
  await step_(3);
  const got = await page.evaluate(() => { const e = window.eidola; const o = Object.keys(e.graph.panes).find((k) => e.present.label[e.pathOf(k)] === "tally"); return ["n", "mean", "min", "max"].map((p) => e.outValue(o, p)); });
  console.log("   tally [n, mean, min, max] =", JSON.stringify(got));
  await run(); await wait(1000); await stop();
  const got2 = await page.evaluate(() => { const e = window.eidola; const o = Object.keys(e.graph.panes).find((k) => e.present.label[e.pathOf(k)] === "tally"); return ["n", "mean"].map((p) => e.outValue(o, p)); });
  console.log("   after one running second:", JSON.stringify(got2));
  await show("tally");
  await h.shot("A2-stats");
  const good = ok(got[0] === 3 && Math.abs(got[1] - 6) < 1e-9 && got[2] === 3 && got[3] === 10, "authored change-gated tally: n=3 mean=6 min=3 max=10");
  r.status = good ? "partial" : "failed";
  r.result = `with library units alone the numbers are wrong (total ${tot}); an authored 5-port DELAY (≈8 lines of JS in the author panel) with a change-gate gives n=${got[0]}, mean=${got[1]}, min=${got[2]}, max=${got[3]}; and it survives the head running (n=${got2[0]})`;
  r.friction.push("the change-gate means typing the SAME number twice is not counted a second time (no real events: edge and level are indistinguishable)",
    "a pane face shows one value; the four outputs of tally must be read from inspect/ports or each be wired to a `show`",
    "the first value is the pane's creation value (`num 3`); there is no 'no value yet'");
  r.missing.push("event source / 'on change' unit (a value that exists for exactly one tick)", "list & stats units (count, mean, min, max)", "multi-output display on a face");
});

// ---------------------------------------------------------------------------------------------------------
await attempt("A3", "a unit converter °C → °F, wrapped into a reusable chip", async (r) => {
  await cmd("num 0"); const c = await lastOcc(); await typeInto(c, "100");
  await cmd("mul"); await cmd("const 1.8"); await cmd("const1 > mul1.b");
  await cmd("add"); await cmd("mul1 > add1.a"); await cmd("const 32"); await cmd("const2 > add1.b");
  await show("pipeline");
  const f = await val("add1");
  const calc = ok(/212/.test(f), `100°C → ${f}°F`);
  // a label: the library label unit takes its prefix from config — find out how a person sets it
  await cmd("label"); await cmd("add1 > label1.x");
  await cmd("inspect label1", 250);
  const cfgField = await page.$("#i-cfg");
  if (cfgField) { await page.fill("#i-cfg", JSON.stringify("°F: ")); await page.press("#i-cfg", "Enter"); await wait(250); }
  await show("labelled");
  r.friction.push(cfgField ? "the label prefix is set in the inspector's config field as JSON (\"°F: \" with quotes), not on the pane" : "no config field found for label");
  // wrap into a chip
  await cmd("wrap mul1 add1 const1 const2", 400);
  await show("wrapped");
  const chips = await page.evaluate(() => Object.entries(window.eidola.graph.panes).filter(([o]) => window.eidola.unitOf(o).cls === "container").map(([o]) => o));
  console.log("   chips:", chips);
  const wrapped = ok(chips.length === 1, "wrap made one chip");
  if (chips.length) {
    const chip = chips[0];
    const ports = await page.evaluate((o) => window.eidola.unitOf(o).ports.map((p) => `${p.dir}:${p.name}`), chip);
    console.log("   chip ports after wrap:", ports);
    r.friction.push(`wrap inferred the chip's ports itself: ${ports.join(", ")}`);
    await cmd(`name ${chip} c2f`);
    await cmd("look c2f", 300); await h.shot("A3-look-through");
    const inside = await page.evaluate((o) => Object.keys(window.eidola.unitOf(o).graph.panes), chip);
    console.log("   inside:", inside);
    // does the chip work as a unit? change the input and read the label outside
    await typeInto(c, "0"); const l0 = await val("label1"); ok(/32/.test(l0), `chip computes: 0°C → ${l0}`); await typeInto(c, "100");
    // editing THROUGH the window: drag const1's out dot onto add1.b (a re-wire from outside, no descent)
    const box = async (sel) => (await page.$(sel))?.boundingBox();
    const a = await box('.through .sdot.out[data-sub="const1"]'), b = await box('.through .sdot.in[data-sub="add1"][data-dot="b"]');
    let dragged = false;
    if (a && b) {
      h.steps.push("drag inside the look window: const1's out dot onto add1.b");
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 }); await page.mouse.up(); await wait(300);
      const lw = await val("label1"); dragged = /181/.test(lw ?? "");
      console.log("   after dragging inside the window, label1 =", lw);
      r.friction.push(dragged ? "re-wiring through the look window works by dragging port dots; the label outside updated to " + lw : "dragging between dots inside the look window did not re-wire (label " + lw + ")");
      await h.shot("A3-edit-through");
      await page.keyboard.press("Escape"); await page.evaluate(() => window.eidola.undo()); await wait(250);
      console.log("   after undo, label1 =", await val("label1"));
    }
    r.friction.push("inside the window the values are read-only: the constants cannot be typed into through the glass (only wiring and port exposing can); changing 32 means `into` + inspector JSON config");
    await cmd("declare c2f", 300);
    // sealed chip: edit inside -> a NEW unit in this pane only
    await cmd("into c2f", 300); h.steps.push("click const2's header (focus it), the inspector shows its config");
    await page.click('[data-occ="const2"] .tag'); await wait(250);
    const cf = await page.$("#i-cfg"); if (cf) { await page.fill("#i-cfg", "0"); await page.press("#i-cfg", "Enter"); await wait(250); }
    await show("inside c2f after setting const2 = 0"); await h.shot("A3-into");
    await cmd("up", 300);
    const l1 = await val("label1"); console.log("   after editing a sealed chip's constant, label1 =", l1);
    r.friction.push(`editing a constant inside a SEALED chip (into → inspector config → up) made a new unit for this pane only (label read ${l1}); that is correct under identity=content, but nothing shows 'v2 of c2f' and the library entry still points at the old one`);
    await show("after declare");
    // reuse: is there a way to make another copy of the declared chip?
    await cmd("library", 250);
    const mine = await page.$$eval('#lib [data-mine]', (e) => e.map((x) => x.textContent.slice(0, 40)));
    console.log("   library 'mine':", mine);
    await page.click('#lib [data-tab="mine"]').catch(() => {}); await wait(150);
    const mine2 = await page.$$eval('#lib [data-mine]', (e) => e.map((x) => x.textContent.replace(/\s+/g, " ").slice(0, 60)));
    console.log("   library mine tab:", mine2);
    await h.shot("A3-library-mine");
    if (mine2.length) { await page.click('#lib [data-mine]'); await wait(300); }
    else await page.keyboard.press("Escape");
    await show("after reuse attempt");
    const copies = await page.evaluate(() => Object.keys(window.eidola.graph.panes).filter((o) => window.eidola.unitOf(o).cls === "container").length);
    ok(copies >= 2, `a second copy of the chip is placeable (${copies} chips)`);
    r.friction.push(mine2.length ? "a declared chip appears in library → mine and can be placed again" : "a declared chip did NOT appear in library → mine (only authored leaves do)");
    r.status = calc && wrapped ? (copies >= 2 ? "succeeded" : "partial") : "partial";
  } else r.status = "partial";
  r.result = "the pipeline (mul, add, two constants, label) works from library units; wrap produced a chip with inferred ports; see friction for reuse";
  r.friction.push("a number constant needs its own pane per use (const 1.8, const 32) and its own route; there is no inline literal on a port");
  r.missing.push("inline literals on ports", "typed numeric widgets (slider, stepper)");
  await h.shot("A3-final");
});

// ---------------------------------------------------------------------------------------------------------
await attempt("A4", "a tiny todo / notes list", async (r) => {
  await stop();
  await cmd("text"); const t = await lastOcc();
  await cmd("history"); const hist = await lastOcc();
  for (const item of ["buy milk", "call Sam", "write findings"]) await typeInto(t, item);
  await step_(2);
  await show("library list (the face truncates after 4 items)");
  const l = await outv(hist);
  console.log("   library history:", l);
  await run(); await wait(1500); const dup = await outv(hist); await stop();
  const n = JSON.parse(dup).length;
  console.log("   after 1.5 s running: length", n);
  r.friction.push(`library \`history\` gives ${l}: empty strings from pane creation, the last item twice (every tick re-appends the held text), and after 1.5 s of running ${n} entries, mostly copies`,
    "the pane face shows the first 4 items then '…': the rest of the list cannot be read without inspect/dump");
  // from inside: a delay that logs only when the text CHANGED to something non-empty, with a body that also supports 'done' by prefixing
  await h.fresh();
  await cmd("text"); const t2 = await lastOcc();
  const notes = await author({ cls: "delay", powers: ["mem:r", "mem:w"], ports: [["x", "in", "str"], ["out", "out", "list"], ["open", "out", "num"]],
    src: `return {
  read: (ctx) => { const l = ctx.memFold((a, v) => { if (typeof v === 'string' && v.startsWith('x ')) { const i = a.indexOf(v.slice(2)); if (i >= 0) a.splice(i, 1); } else a.push(v); return a; }, []); return { out: l, open: l.length }; },
  write: (i, ctx) => { const prev = ctx.memFold((a, v) => v, undefined); if (typeof i.x === 'string' && i.x !== '' && i.x !== prev) ctx.memAppend(i.x); }
}` });
  console.log("   author err:", JSON.stringify(notes.err));
  await cmd(`name ${notes.occ} notes`); await cmd(`${t2} > notes.x`);
  await stop();
  for (const item of ["buy milk", "call Sam", "write findings", "x call Sam"]) await typeInto(t2, item);
  await step_(2);
  const list = await page.evaluate(() => { const e = window.eidola; const o = Object.keys(e.graph.panes).find((k) => e.present.label[e.pathOf(k)] === "notes"); return [e.outValue(o, "out"), e.outValue(o, "open")]; });
  console.log("   notes:", JSON.stringify(list));
  await cmd("show"); const sh = await lastOcc(); await cmd(`notes > ${sh}.x`);
  await show("notes"); await h.shot("A4-todo");
  const good = ok(JSON.stringify(list[0]) === JSON.stringify(["buy milk", "write findings"]), "authored notes delay: add three, 'x call Sam' removes one");
  r.status = good ? "partial" : "failed";
  r.result = "the library's `history` cannot make a list (duplicates every tick); an authored delay with a change-gate and a fold that understands 'x item' (remove) does: add, remove, count. The list model, the command syntax and the dedupe all live in one JS body.";
  r.friction.push("removing/ticking an item had to be invented as a text convention ('x item') inside the body: there is no second input (button) to carry 'remove'",
    "the list shows as one line of JSON; no list lens that gives one row per item and no per-item controls");
  r.missing.push("list lens (rows, checkboxes)", "button / event inputs (add, remove, toggle as separate pulses)", "a library fold unit with a step you choose");
});

// ---------------------------------------------------------------------------------------------------------
await attempt("A5", "a text transform pipeline (trim, upper, count words, join)", async (r) => {
  await cmd("text"); const t = await lastOcc();
  await typeInto(t, "  hello eidola world  ");
  // library: join, label, show. Nothing transforms a string.
  await cmd("join"); await cmd(`${t} > join1.a`);
  const lib = ["join", "label", "show"];
  r.friction.push("library string units: " + lib.join(", ") + " — no trim, upper/lower, split, replace, length, slice, regex");
  const shout = await author({ cls: "pure", ports: [["s", "in", "str"], ["out", "out", "str"]], src: "return (i) => ({ out: String(i.s ?? '').trim().toUpperCase() + '!' })" });
  await cmd(`name ${shout.occ} shout`); await cmd(`${t} > shout.s`);
  const words = await author({ cls: "pure", ports: [["s", "in", "str"], ["n", "out", "num"], ["list", "out", "list"]], src: "return (i) => { const w = String(i.s ?? '').trim().split(/\\s+/).filter(Boolean); return { n: w.length, list: w }; }" });
  await cmd(`name ${words.occ} words`); await cmd(`${t} > words.s`);
  await cmd("shout > join1.b"); await show("pipeline");
  const sv = await page.evaluate(() => { const e = window.eidola; const o = Object.keys(e.graph.panes).find((k) => e.present.label[e.pathOf(k)] === "shout"); return e.outValue(o, "out"); });
  const wn = await page.evaluate(() => { const e = window.eidola; const o = Object.keys(e.graph.panes).find((k) => e.present.label[e.pathOf(k)] === "words"); return [e.outValue(o, "n"), e.outValue(o, "list")]; });
  console.log("   shout:", sv, " words:", JSON.stringify(wn));
  const a = ok(sv === "HELLO EIDOLA WORLD!", "an authored `shout` works");
  const b = ok(wn[0] === 3, "an authored `words` counts 3");
  await h.shot("A5-text");
  r.status = a && b ? "partial" : "failed";
  r.result = "join/label compose, but every real transformation had to be written as a JS body in the author panel (two units: ~2 lines each). Authoring itself worked first time.";
  r.missing.push("string units (trim, case, split, replace, length, slice, contains)", "naming that sticks: an authored leaf lists in library → mine under its first pane name (`empty1`), not the name given to the pane afterwards");
});

// ---------------------------------------------------------------------------------------------------------
await attempt("A6", "a state machine (traffic light) built only from library units", async (r) => {
  // state lives in a delay (last) whose own config is the initial value; transitions are eq/pick over constants
  await cmd("last"); const st = await lastOcc();
  await cmd("inspect last1", 250);
  const cfg = await page.$("#i-cfg"); if (cfg) { await page.fill("#i-cfg", '"green"'); await page.press("#i-cfg", "Enter"); await wait(200); }
  await cmd("const green"); const g = await lastOcc();
  await cmd("const yellow"); const y = await lastOcc();
  await cmd("const red"); const rd = await lastOcc();
  await cmd("eq"); const e1 = await lastOcc();     // state == green ?
  await cmd(`${st} > ${e1}.a`); await cmd(`${g} > ${e1}.b`);
  await cmd("eq"); const e2 = await lastOcc();     // state == yellow ?
  await cmd(`${st} > ${e2}.a`); await cmd(`${y} > ${e2}.b`);
  await cmd("pick"); const p2 = await lastOcc();   // yellow? red : green
  await cmd(`${e2} > ${p2}.c`); await cmd(`${rd} > ${p2}.a`); await cmd(`${g} > ${p2}.b`);
  await cmd("pick"); const p1 = await lastOcc();   // green? yellow : p2
  await cmd(`${e1} > ${p1}.c`); await cmd(`${y} > ${p1}.a`); await cmd(`${p2} > ${p1}.b`);
  await cmd(`${p1} > ${st}.x`);
  await show("wired");
  await stop();
  const seq = [await val(st)];
  for (let i = 0; i < 8; i++) { await cmd("step", 120); seq.push(await val(st)); }
  console.log("   states seen:", seq.join(" → "));
  const cyc = new Set(seq.map((s) => (s ?? "").replace(/"/g, ""))).size;
  await h.shot("A6-statemachine");
  await run(); await wait(1500); await show("running free"); await h.shot("A6-statemachine-running"); await stop();
  const good = ok(cyc >= 3, `cycles through ${cyc} states`);
  r.status = good ? "succeeded" : "partial";
  const npanes = Object.keys(await E(() => window.eidola.graph.panes)).length;
  r.result = `${npanes} panes, all library units (a delay for the state, three constants, two eq, two pick) and one feedback wire; stepped by hand it goes ${seq.slice(0, 5).join(" → ")}. It advances every tick, so running free it just blurs; to slow it you need a gate that does not exist.`;
  r.friction.push(`${npanes} panes and ${h.steps.length} omnibar lines for a 3-state machine; routes are by typed port name; no way to see the feedback loop except the inspect view`,
    "the initial value of a delay is JSON in the inspector config field; it is easy to leave it null",
    "strings as constants: `const green` works (the verb falls back to text when the argument is not a number); quotes are optional and stripped");
  r.missing.push("a state-machine/table unit (state × input → state)", "modulo / compare-to-n", "gating a loop by a slower clock (every N ticks)");
});

// ---------------------------------------------------------------------------------------------------------
await attempt("A7", "game of life (a glider)", async (r) => {
  await cmd("last"); const st = await lastOcc();
  const life = await author({ cls: "pure", ports: [["g", "in", "list"], ["out", "out", "list"], ["view", "out", "str"]],
    src: `return (i) => {
  const N = 8;
  let g = Array.isArray(i.g) && i.g.length === N ? i.g : null;
  if (!g) { g = Array.from({ length: N }, () => Array(N).fill(0)); [[0,1],[1,2],[2,0],[2,1],[2,2]].forEach(([r,c]) => g[r][c] = 1); }
  const next = g.map((row, r) => row.map((v, c) => {
    let n = 0; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (dr || dc) n += g[(r+dr+N)%N][(c+dc+N)%N];
    return n === 3 || (v && n === 2) ? 1 : 0; }));
  return { out: next, view: next.map(r => r.map(v => v ? '#' : '.').join('')).join('\\n') };
}` });
  console.log("   author err:", JSON.stringify(life.err));
  await cmd(`name ${life.occ} life`); await cmd(`${st} > life.g`); await cmd(`life > ${st}.x`); 
  await cmd("show"); const sh = await lastOcc();
  await cmd(`life.view > ${sh}.x`);
  console.log("   wires:", await E(() => JSON.stringify(window.eidola.graph.wires.map((w) => w.from.join(".") + ">" + w.to.join(".")))));
  await show("life");
  await run(); await wait(1200);
  const outs = await page.evaluate(() => { const e = window.eidola; const o = Object.keys(e.graph.panes).find((k) => e.present.label[e.pathOf(k)] === "life"); return o ? [e.outValue(o, "view"), e.outValue(o, "out")] : null; });
  console.log("   life view port:", JSON.stringify(outs?.[0]));
  const outs2 = await page.evaluate(() => { const e = window.eidola; const o = Object.keys(e.graph.panes).find((k) => e.present.label[e.pathOf(k)] === "life"); return e.outValue(o, "view"); });
  await wait(900); const v3 = await page.evaluate(() => { const e = window.eidola; const o = Object.keys(e.graph.panes).find((k) => e.present.label[e.pathOf(k)] === "life"); return e.outValue(o, "view"); });
  console.log("   it evolves:", outs2 !== v3);
  r.friction.push(outs2 !== v3 ? "the glider evolves tick by tick (confirmed by reading the port twice)" : "grid did not change between reads");
  await h.shot("A7-life");
  r.status = outs?.[0] ? "partial" : "failed";
  r.result = "possible only by writing the whole rule as one JS body (a ‘pure’ leaf holding a grid) and feeding it back through a `last` delay. The graph contributes the loop and the memory; none of the logic is built from boxes.";
  r.friction.push("a unit with two outputs (list `out` for the loop, string `view` for the eyes) needs the source port named in the route (`life.view > show1.x`); a bare route takes the first output, which shows the raw list as JSON-ish text",
    "the `show` pane is 176×100 by default: only 2 of the 8 grid rows are visible until you drag the pane corner; the rows themselves keep their line breaks",
    "no grid / monospace-grid lens, no canvas: a 'view' is a string that a person has to read");
  r.missing.push("2-D / grid lens", "multi-line text lens", "cell-wise maps over lists");
});

// ---------------------------------------------------------------------------------------------------------
await attempt("A8", "fetch + parse JSON from a URL", async (r) => {
  const srv = http.createServer((q, s) => { s.setHeader("access-control-allow-origin", "*"); s.setHeader("content-type", "application/json"); s.end(JSON.stringify({ city: "Oslo", temp: 7.5, tags: ["a", "b"] })); });
  await new Promise((res) => srv.listen(0, "127.0.0.1", res));
  const url = `http://127.0.0.1:${srv.address().port}/w.json`;
  await cmd("fetch " + url, 1500); await show("fetched");
  const f = await lastOcc();
  const raw = await val(f);
  const got = ok(/Oslo/.test(raw ?? ""), "fetch returned the body text: " + raw);
  const jg = await author({ cls: "pure", ports: [["s", "in", "str"], ["temp", "out", "num"], ["city", "out", "str"]],
    src: "return (i) => { try { const j = JSON.parse(i.s); return { temp: j.temp, city: j.city }; } catch { return {}; } }" });
  await cmd(`name ${jg.occ} parse`); await cmd(`${f} > parse.s`); await wait(300);
  const t = await page.evaluate(() => { const e = window.eidola; const o = Object.keys(e.graph.panes).find((k) => e.present.label[e.pathOf(k)] === "parse"); return o ? [e.outValue(o, "temp"), e.outValue(o, "city")] : null; });
  console.log("   parsed:", JSON.stringify(t));
  await h.shot("A8-fetch");
  const parsed = ok(t && t[0] === 7.5, "an authored parse unit extracts temp");
  r.status = got && parsed ? "partial" : got ? "partial" : "failed";
  r.result = "fetch gives text; parsing needs an authored unit. A fetch happens once when the pane is made (no refetch, no polling, no error value).";
  r.friction.push("the fetch source fetches when the pane is made; I found no refresh gesture, no 'every N s', and no poll unit",
    "a failed fetch (nothing listening) shows the text '(blocked — the browser tier can't reach this origin)' on the pane face and no value; there is no error OUTPUT a graph could branch on",
    "a fetch is the browser's own fetch, so cross-origin servers need CORS headers (my local test server sent them)");
  r.missing.push("JSON parse / get-by-path unit", "refresh / poll", "an error output on fetch a graph can branch on", "request options (method, headers, body)");
  srv.close();
});

fs.writeFileSync("audit-results.json", JSON.stringify({ file, version: await E(() => window.eidolaVersion), results, errors: h.errs }, null, 1));
console.log("\npage errors:", h.errs.length ? h.errs : "none");
await h.close();
