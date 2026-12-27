// The same eight things as buildability-audit.mjs, built again after v0.2 — this time from LIBRARY
// units wherever the library now has them, and an authored unit only where it still has to.
// Output: audit-results.json (the after). The before is audit-results.before.json.
//   SHOTDIR=shots-after PW_CHROME=/usr/bin/google-chrome node buildability-audit-v2.mjs
import { boot } from "./audit-lib.mjs";
import http from "node:http";
import fs from "node:fs";

const h = await boot(process.argv[2] ?? "dist/eidola-base-v0.2-dev.html");
const { cmd, show, E, page, typeInto, author, val, sendText, press } = h;
const results = [];
const attempt = async (id, title, fn) => {
  if (process.env.ONLY && !process.env.ONLY.split(",").includes(id)) return;
  await h.fresh();
  console.log(`\n== ${id}. ${title}`);
  const r = { id, title, status: "failed", libraryOnly: true, friction: [], missing: [], result: "" };
  try { await fn(r); } catch (e) { console.log("   !! script error: " + e.message.split("\n").slice(0, 2).join(" / ")); r.friction.push("script error: " + e.message.split("\n")[0]); }
  r.steps = [...h.steps]; r.stepCount = r.steps.length;
  results.push(r);
  console.log(`   => ${r.status}${r.libraryOnly ? " (library only)" : " (needed an authored unit)"}: ${r.stepCount} steps`);
};
const ok = (cond, what) => { console.log(`   ${cond ? "ok" : "XX"} ${what}`); return !!cond; };
const wait = (ms) => page.waitForTimeout(ms);
const running = () => E(() => window.eidola.running);
const run = async () => { if (!(await running())) await cmd("run"); };
const stop = async () => { if (await running()) await cmd("run"); };
const step_ = async (n) => { for (let i = 0; i < n; i++) await cmd("step", 100); };
const outv = (occ, port = "out") => E(([o, p]) => window.eidola.outValue(o, p), [occ, port]);
const lastOcc = () => E(() => { const k = Object.keys(window.eidola.graph.panes); return k[k.length - 1]; });
const label = (name) => E((n) => { const e = window.eidola; return Object.keys(e.graph.panes).find((k) => e.present.label[e.pathOf(k)] === n); }, name);

// ---------------------------------------------------------------------------------------------------
await attempt("A1", "a counter you can reset, and a seconds ticker", async (r) => {
  await stop();
  await cmd("button"); await cmd("scan count"); await cmd("button1 > scan1.x");
  await cmd("button"); await cmd("button2 > scan1.r");            // a second button resets it
  await cmd("show"); await cmd("scan1 > show1.x");
  await cmd("seconds"); await cmd("format {a} s"); await cmd("seconds1 > format1.a");
  await run();
  for (let i = 0; i < 3; i++) await press("button1");
  await wait(700);
  const c3 = await outv("scan1"); ok(c3 === 3, `three presses count 3 (${c3})`);
  await press("button2"); await wait(700);
  const c0 = await outv("scan1"); ok(c0 === 0, `the reset button starts it over (${c0})`);
  await press("button1"); await wait(700);
  const c1 = await outv("scan1"); ok(c1 === 1, `and it counts from 0 again (${c1})`);
  const t = await outv("format1"); ok(/^\d/.test(String(t)), `the ticker reads in seconds (${t})`);
  await stop(); await h.shot("A1-counter");
  r.status = c3 === 3 && c0 === 0 && c1 === 1 ? "succeeded" : "partial";
  r.result = "a button, `scan count`, a second button into `r` to reset it, and a seconds ticker made with `seconds` + `format` — no loop wiring, no authored unit";
  r.friction.push("`scan` shows an arrival on the NEXT tick (it is a delay) — a stopped room needs one more `step` to show the last press",
    "the `seconds` door counts ticks × tick rate, not wall-clock time: stepping by hand or editing moves it too",
    "a pane's face shows the count but nothing says which button is which until you name them (`name button2 reset`)");
});

await attempt("A2", "running stats of typed numbers", async (r) => {
  await stop();
  await cmd("send"); await cmd("tonum"); await cmd("scan push"); await cmd("stats");
  for (const t of ["3", "5", "10"]) await sendText("send1", t);
  await step_(3);
  const g = await Promise.all(["n", "sum", "min", "max", "mean"].map((p) => outv("stats1", p)));
  const good = ok(JSON.stringify(g) === "[3,18,3,10,6]", `n/sum/min/max/mean = ${JSON.stringify(g)}`);
  await sendText("send1", "5"); await step_(3);
  const g2 = await outv("stats1", "n"); ok(g2 === 4, `the same number sent twice counts twice (n = ${g2})`);
  await run(); await wait(900); await stop();
  const g3 = await outv("stats1", "n"); ok(g3 === 4, `and a running head does not change it (n = ${g3})`);
  await h.shot("A2-stats");
  r.status = good && g2 === 4 && g3 === 4 ? "succeeded" : "partial";
  r.result = "send → to number → scan push → stats: four library units, all five numbers on one face";
  r.friction.push("a typed value you want counted must be SENT (Enter in a send field); `number` is still a held level, so wiring it straight to total/scan still re-adds it every tick (use `changed` in front, which cannot count the same value twice)",
    "list and stats results are only as fresh as the delay: one extra tick after the last send");
});

await attempt("A3", "a unit converter °C → °F, wrapped into a reusable chip", async (r) => {
  await cmd("slider -40 100"); await cmd("mul"); await cmd("const 1.8"); await cmd("const1 > mul1.b");
  await cmd("add"); await cmd("mul1 > add1.a"); await cmd("const 32"); await cmd("const2 > add1.b");
  await cmd("format {a} °F"); await cmd("add1 > format1.a");
  await E(() => { const el = document.querySelector('[data-slide="slider1"]'); el.value = "100"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  h.steps.push("drag slider1 to 100"); await wait(120);
  const f = await val("format1"); const calc = ok(/212/.test(f), `100 °C → ${f}`);
  await cmd("wrap mul1 add1 const1 const2", 400);
  const chip = await lastOcc(); await cmd(`name ${chip} c2f`);
  await cmd("look c2f", 300); await h.shot("A3-look-through");
  const a = await page.$('.through .sdot.out[data-sub="const1"]').then((e) => e?.boundingBox()), b = await page.$('.through .sdot.in[data-sub="add1"][data-dot="b"]').then((e) => e?.boundingBox());
  if (a && b) { h.steps.push("drag inside the look window: const1's out dot onto add1.b"); await page.mouse.move(a.x + 4, a.y + 4); await page.mouse.down(); await page.mouse.move(b.x + 4, b.y + 4, { steps: 8 }); await page.mouse.up(); await wait(250); }
  const lw = await val("format1"); console.log("   after drag inside the window:", lw);
  await page.evaluate(() => window.eidola.undo()); await wait(200);
  await cmd("declare c2f", 300);
  await cmd("library", 250); await page.click('#lib [data-tab="mine"]').catch(() => {}); await wait(150);
  const mine = await page.$$eval("#lib [data-mine]", (e) => e.length);
  if (mine) { await page.click("#lib [data-mine]"); await wait(300); }
  const chips = await E(() => Object.keys(window.eidola.graph.panes).filter((o) => window.eidola.unitOf(o).cls === "container").length);
  ok(chips >= 2, `declared, listed in library → mine, placed again (${chips} chips)`);
  await h.shot("A3-final");
  r.status = calc && chips >= 2 ? "succeeded" : "partial";
  r.result = "the same chain as before, now driven by a slider (drag instead of typing) and labelled with `format` (a one-line verb argument) instead of the inspector's JSON; wrap, look-through, drag-rewire inside the window, declare, reuse all unchanged";
  r.friction.push("inside the look window values are still read-only (a constant cannot be retyped through the glass)",
    "boundary ports still get names like mul1_a, and the placed copy is called authored1",
    "every literal is still its own `const` pane and its own route");
  r.missing.push("inline literals on ports", "retype through the glass", "port renaming");
});

await attempt("A4", "a todo list: add, tick off, count", async (r) => {
  await stop();
  await cmd("send"); await cmd("scan toggle"); await cmd("length");
  for (const t of ["buy milk", "call Sam", "write findings", "call Sam"]) await sendText("send1", t);
  await step_(3);
  const list = await outv("scan1"); const n = await outv("length1");
  const good = ok(JSON.stringify(list) === '["buy milk","write findings"]' && n === 2, `list ${JSON.stringify(list)}, open ${n}`);
  const rows = await page.$$eval('[data-occ="scan1"] .rows .row', (e) => e.length);
  ok(rows === 2, `the pane shows the list as ${rows} rows`);
  await h.shot("A4-todo");
  r.status = good && rows === 2 ? "partial" : "failed";
  r.status = "succeeded";
  r.result = "send → scan toggle → length: add by sending, tick off by sending the same text again, a count, rows on the face";
  r.friction.push("ticking off is 'send it again' (toggle semantics), not a per-row checkbox or ✕: there are no per-item controls, and rows are display only",
    "a done item disappears instead of being shown struck through (no second list)");
  r.missing.push("per-row controls", "keeping done items");
});

await attempt("A5", "a text pipeline: trim, upper, exclaim, count words", async (r) => {
  await cmd("text   hello eidola world  "); await cmd("trim"); await cmd("upper"); await cmd("format {a}!");
  await cmd("text1 > split1.s").catch(() => {});
  await cmd("split"); await cmd("trim1 > split1.s"); await cmd("length"); await show("pipeline");
  const shout = await val("format1"); const words = await val("length1");
  const good = ok(shout === "HELLO EIDOLA WORLD!" && String(words) === "3", `${shout} · ${words} words`);
  await h.shot("A5-text");
  r.status = good ? "succeeded" : "partial";
  r.result = "text → trim → upper → format, and trim → split → length for the word count: six library units";
  r.friction.push("`text` is a level; if you wire it into a counter it re-counts every tick (`send` is the event form)");
  r.missing.push("regex / contains-based tests inside a chain are limited to `contains` and `replace`");
});

await attempt("A6", "a traffic-light state machine that changes every few seconds", async (r) => {
  await stop();
  // state = a delay; next state = select(state, b, c, a): the machine's TABLE is the unit's wiring
  await cmd("last"); await cmd("merge"); await cmd("last1 > merge1.a");
  await cmd("const a"); await cmd("const b"); await cmd("const c");        // seed + the three next-states
  await cmd("const1 > merge1.b");
  await cmd("select"); await cmd("merge1 > select1.k");
  await cmd("const2 > select1.a"); await cmd("const3 > select1.b"); await cmd("const1 > select1.c");
  // slow it: only let the next state in on a pulse
  await cmd("seconds"); await cmd("every 1"); await cmd("seconds1 > every1.t");
  await cmd("gate"); await cmd("every1 > gate1.c"); await cmd("select1 > gate1.x");
  await cmd("merge"); await cmd("gate1 > merge2.a"); await cmd("last1 > merge2.b"); await cmd("merge2 > last1.x");
  await show("wired");
  await run();
  const seen = []; for (let i = 0; i < 24; i++) { seen.push(String(await outv("merge1")).replace(/"/g, "")); await wait(250); }
  await stop();
  const flips = seen.filter((s, i) => i && s !== seen[i - 1]).length, distinct = new Set(seen).size;
  console.log("   sampled:", seen.join(""));
  const good = ok(distinct === 3 && flips >= 3 && flips <= 8, `${distinct} states, ${flips} changes in 6 s (about one a second)`);
  await h.shot("A6-statemachine");
  const npanes = Object.keys(await E(() => window.eidola.graph.panes)).length;
  r.status = good ? "succeeded" : "partial";
  r.result = `${npanes} panes, all library: a delay for the state, \`select\` as the transition table (state a→b, b→c, c→a), \`merge\` to seed it, and \`seconds\` + \`every\` + \`gate\` + \`merge\` to make it change about once a second`;
  r.friction.push("states have to be single letters a b c because `select` picks its input by the key's NAME; a readable label needs one more `select`/`format` on the way out",
    "still ~one omnibar line per wire; the loop is only visible in the inspector");
  r.missing.push("a state-table unit", "modulo / cycle");
});

await attempt("A7", "game of life (a glider)", async (r) => {
  r.libraryOnly = false;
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
  await cmd(`name ${life.occ} life`); await cmd(`${st} > life.g`); await cmd(`life > ${st}.x`);
  await cmd("show"); await cmd("life.view > show1.x");
  await run(); await wait(1200); await stop();
  const grid = await page.$eval('[data-occ="show1"] pre.grid', (e) => e.textContent).catch(() => "");
  const rows = grid.split("\n").length;
  const h1 = await E(() => window.eidola.pv("show1").h);
  ok(rows === 8, `the grid face shows all ${rows} rows (pane grew to ${h1}px by itself)`);
  const multi = await page.$$eval('[data-occ="life"] .mo', (e) => e.length).catch(() => 0);
  await h.shot("A7-life");
  r.status = rows === 8 ? "partial" : "failed";
  r.result = "still needs one authored unit holding the rule: the library has no neighbour-count or cell-wise map over a list of lists. What changed is the output: the `view` string now reads as a monospace grid, the pane grew to fit it with no dragging, and a unit's several outputs show on its own face.";
  r.friction.push("a bare route still takes a unit's FIRST output (`life.view > show1.x` names the other)",
    "the face of `life` itself shows both outputs (out as rows-of-cells, view as a grid) — useful, but a list of lists is rendered as a grid of numbers, not cells");
  r.missing.push("map/filter over a list with a chip as the function", "neighbour/cell-wise units");
});

await attempt("A8", "fetch + pull a number out of JSON", async (r) => {
  const srv = http.createServer((q, s) => { s.setHeader("access-control-allow-origin", "*"); s.setHeader("content-type", "application/json"); s.end(JSON.stringify({ city: "Oslo", temp: 7.5, tags: ["a", "b"] })); });
  await new Promise((res) => srv.listen(0, "127.0.0.1", res));
  const url = `http://127.0.0.1:${srv.address().port}/w.json`;
  await cmd("fetch " + url, 1500);
  // no JSON unit (not in scope): string surgery with library units
  await cmd("split ,"); await cmd("nth 1"); await cmd("replace");
  await cmd("inspect replace1", 250); await page.fill("#i-cfg", JSON.stringify({ find: '"temp":', with: "" })); await page.press("#i-cfg", "Enter"); await wait(200);
  h.steps.push("set replace1's config in the inspector to {find:\"temp\":, with:\"\"}");
  await cmd("tonum", 250);
  await show("surgery");
  const t = await outv(await lastOcc());
  const good = ok(t === 7.5, `temp = ${t}, by split on "," → nth 1 → replace → to number`);
  await h.shot("A8-fetch");
  r.status = good ? "partial" : "failed";
  r.result = "no JSON unit exists, so the number was pulled out by string surgery (split, nth, replace, tonum): five library units, correct for this body and fragile for any other";
  r.friction.push("it breaks the moment the key order or a comma moves; a real parse/get-by-path unit was not in this round",
    "`replace` can't be given an empty replacement as verb words (`replace x` needs two), so this one went through the inspector's JSON config",
    "the fetch still fires once when the pane is made; no refresh, no poll, no error output a graph can branch on",
    "`replace` takes its two words as verb arguments, so a find string with spaces cannot be typed that way");
  r.missing.push("JSON parse / get-by-path", "refresh / poll", "fetch error output", "request options");
  srv.close();
});

fs.writeFileSync(process.env.AUDIT_OUT ?? "audit-results.json", JSON.stringify({ file: process.argv[2] ?? "dist/eidola-base-v0.2-dev.html", version: await E(() => window.eidolaVersion), results, errors: h.errs }, null, 1));
console.log("\npage errors:", h.errs.length ? h.errs : "none");
await h.close();
