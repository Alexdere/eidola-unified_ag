// v0.5 coherence: every surface, built through the UI, survives being written down and read back.
// For each surface: build it the way a person does, then take the room's two ways out —
//   (1) the session (what autosave writes to localStorage), reloaded in a FRESH browser context;
//   (2) the dump box (WORKSPACE/1 file, content only), pasted into a fresh head and loaded —
// and compare with the original over the following ticks: graph hash, σ hash per tick, and every
// root pane's outputs. Any mismatch is a failure. Network is fixtures only.
import { boot } from "./audit-lib.mjs";
import fs from "node:fs";
const OUT = process.env.SHOTDIR ?? "shots-v05"; fs.mkdirSync(OUT, { recursive: true });
const cors = { "access-control-allow-origin": "*" };
const nowS = 1_763_300_000;
const routes = async (ctx) => {
  await ctx.route(/^https?:\/\/(?!(fix\.test|hn\.algolia\.com|api\.github\.com|mastodon\.social))/, (r) => r.abort());
  await ctx.route("https://hn.algolia.com/**", (r) => r.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify({ hits: [
    { objectID: "1", title: "Rust 2.0 is out and fast", url: "https://fix.test/rust", created_at_i: nowS - 600 },
    { objectID: "2", title: "A gentle look at CRDTs", url: "https://fix.test/crdt", created_at_i: nowS - 3600 * 3 }] }) }));
  await ctx.route("https://api.github.com/**", (r) => r.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify([{ id: 11, name: "TypeScript 9.9", html_url: "https://fix.test/ts", published_at: "2026-11-15T10:00:00Z", body: "faster" }]) }));
  await ctx.route("https://mastodon.social/**", (r) => r.fulfill({ status: 503, headers: cors, body: "busy" }));
  await ctx.route("https://fix.test/**", (r) => r.fulfill({ status: 200, headers: cors, contentType: "text/html", body: "<html><head><title>Fixture page</title></head><body><h1>Hello field</h1><p>Some readable words here.</p></body></html>" }));
};
const wait = (p, ms) => p.waitForTimeout(ms);

/** what a head looks like right now, for comparison */
const snap = (E) => E(() => {
  const e = window.eidola, en = e.levels[0].engine, t = e.tape.at(-1);
  return { graph: en.graphHash(), sigma: t?.sigmaHash ?? null, tick: en.tickIndex, sig: t?.sigma ?? {}, journal: JSON.stringify(t?.journal ?? {}), tape: e.tape.slice(-8).map((x) => x.tick + ":" + Object.keys(x.journal).join("+")).join(" ") };
});
/** the next K ticks, as the engine sees them; drive(i) feeds the same novelty on each side */
async function ticks(h, K, drive) {
  const seq = [];
  for (let i = 0; i < K; i++) {
    if (drive) await h.E(drive, i);
    await h.E(() => { try { window.eidola.step(); } catch { } }).catch(() => {}); await wait(h.page, 250);
    seq.push(await snap(h.E));
  }
  return seq;
}
const loadTick = (E) => E(() => { const e = window.eidola; e.assembling = true; try { e.tick(); } catch (x) { return String(x); } finally { e.assembling = false; } }).catch((x) => String(x));

function compare(name, a, b) {
  // strict: σ hash (which folds in the tick index) identical tick for tick.
  // values: every endpoint's blob id identical tick for tick — what the next tick sees. A surface with its
  // own run loop (the council's timer, a feed's poll) may take extra ticks of its own after a reload; that
  // shows as tick drift with every value the same, and is reported, not hidden.
  const bad = [], drift = [], timeOnly = [];
  if (a.graph0 !== b.graph0) bad.push(`graph hash after load ${b.graph0.slice(0, 12)} ≠ ${a.graph0.slice(0, 12)}`);
  for (let i = 0; i < a.seq.length; i++) {
    const x = a.seq[i], y = b.seq[i];
    if (!y) { bad.push(`tick ${i}: missing`); break; }
    if (x.graph !== y.graph) { bad.push(`tick +${i}: graph differs`); break; }
    const diffs = Object.keys({ ...x.sig, ...y.sig }).filter((o) => x.sig[o] !== y.sig[o]);
    // a reloaded live surface re-reads its sources; each arrival is a journalled tick, so its clock runs
    // ahead and only the clock's own readings may differ. Those are named, never silently passed.
    if (diffs.length && drift.length && diffs.every((k) => /#(ms|now|clock|time)$/.test(k))) { timeOnly.push(`+${i}: ${diffs.join(", ")}`); continue; }
    if (diffs.length) { bad.push(`tick +${i}: values differ at ${diffs.slice(0, 5).join(", ")}`); break; }
    if (x.sigma !== y.sigma) drift.push(`+${i}: t${x.tick}→t${y.tick}`);
  }
  return { bad, strict: !bad.length && !drift.length, drift, timeOnly };
}

const surfaces = [
  { id: "field", note: "numbers, add, a literal, a button into a running total, text",
    async build(h) {
      await h.cmd("num 3"); await h.cmd("add"); await h.cmd("number1 > add1.a"); await h.cmd("lit add1.b 7");
      await h.cmd("button"); await h.cmd("total"); await h.cmd("button1 > total1.x"); await h.cmd("text hello");
      for (let i = 0; i < 3; i++) { await h.E(() => window.eidola.fire("button1", 1)); await wait(h.page, 60); }
      await h.cmd("step");
    },
    drive: (i) => { if (i % 2 === 0) window.eidola.fire("button1", 1); } },
  { id: "kit", note: "kit primes (note, counter chip, slider), a url page chip, the feed tab with a source added, a board press, the make tab's offline unit",
    async build(h) {
      const { page, cmd } = h;
      await cmd("kit"); await page.click('#kitbar [data-prime="note"]'); await wait(page, 200);
      await page.keyboard.type("hello field"); await page.keyboard.press("Enter"); await wait(page, 200);
      await page.click('#kitbar [data-prime="counter"]'); await wait(page, 250);
      await page.click('#kitbar [data-prime="slider"]'); await wait(page, 200);
      await page.fill("#kb-url", "https://fix.test/page"); await page.press("#kb-url", "Enter"); await wait(page, 900);
      await page.click('#tabs .tab:has-text("feed")'); await wait(page, 1500);
      await page.locator('[data-suite="feed"] >> #a-url').first().fill("https://fix.test/feed.xml");
      await page.locator('[data-suite="feed"] >> #a-name').first().fill("Fixture");
      await page.locator('[data-suite="feed"] >> #a-add').first().click(); await wait(page, 1500);
      await page.click('#tabs .tab:has-text("board")'); await wait(page, 700);
      await page.locator('[data-suite="board"] >> [data-act=press]').first().click(); await wait(page, 300);
      await page.click('#tabs .tab:has-text("make")'); await wait(page, 500);
      await page.locator('[data-suite="make"] >> #ask').first().fill("count the words in a text");
      await page.locator('[data-suite="make"] >> #go').first().click(); await wait(page, 1800);
      await page.locator('[data-suite="make"] >> [data-act="add"]').first().click(); await wait(page, 500);
      await page.click('#tabs .tab:has-text("field")'); await wait(page, 300);
    } },
  { id: "council", note: "the council suite installed from home and run on its first example (mock models, offline)",
    async build(h) {
      const { page } = h;
      await h.fresh(); await page.reload(); await wait(page, 400);
      await page.click('#emptyhint [data-suite="council"]'); await wait(page, 600);
      await page.click('[data-ex="0"]');
      await page.waitForSelector("#answer.on", { timeout: 60000 }).catch(() => {});
      await wait(page, 500);
    } },
  { id: "chrome", note: "the Chrome extension builder, background.js edited (alarms), manifest fixed, exported once",
    async build(h) {
      const { page, E } = h;
      await h.cmd("creator chrome", 400);
      const bg = await E(() => Object.keys(window.eidola.graph.panes).find((o) => window.eidola.graph.panes[o].config?.path === "background.js"));
      await E((o) => window.eidola.openFocusMode(o), bg); await wait(page, 150);
      const cur = await page.$eval("#focusmode .fm-edit", (e) => e.value);
      await page.fill("#focusmode .fm-edit", cur + "\nchrome.alarms.create('t', { periodInMinutes: 1 });\n");
      await page.keyboard.press("Control+Enter"); await wait(page, 200); await page.keyboard.press("Escape");
      const man = await E(() => Object.keys(window.eidola.graph.panes).find((o) => o.startsWith("cxmanifest")));
      await E((o) => window.eidola.openFocusMode(o), man); await wait(page, 150);
      const mj = JSON.parse(await page.$eval("#focusmode .fm-edit", (e) => e.value)); mj.permissions.push("alarms");
      await page.fill("#focusmode .fm-edit", JSON.stringify(mj)); await page.keyboard.press("Control+Enter"); await wait(page, 200); await page.keyboard.press("Escape");
      const dl = page.waitForEvent("download", { timeout: 5000 }).catch(() => null);
      await page.click('#cxbar [data-cx="export"]'); await dl;
    } },
  { id: "home", note: "Home cards made from sentences (tracker, list, counter, note, JS script, HN feed, page), then used through their controls",
    async build(h) {
      const { page } = h; const H = (sel) => page.locator(`[data-suite="home"] >> ${sel}`).first();
      await h.cmd("home", 400);
      for (const q of ["track my runs in km", "a shopping list", "count cups of coffee", "remember to buy milk", "a script that doubles a number", "a feed of hacker news", "show fix.test/page"]) {
        await H("#q").fill(q); await H("#go").click(); await wait(page, 120); await H("[data-make]").click(); await wait(page, 300);
      }
      await wait(page, 1500);
      for (const x of ["5", "7.5"]) { await H('[data-card="tracker"] input[data-send]').fill(x); await page.keyboard.press("Enter"); await wait(page, 200); }
      await H('[data-card="list"] input[data-send]').fill("milk"); await page.keyboard.press("Enter"); await wait(page, 200);
      await H('[data-card="counter"] [data-act=press]').click(); await wait(page, 200);
      await H('[data-card="script"] input[data-typed]').fill("21"); await H('[data-card="script"] input[data-typed]').press("Tab"); await wait(page, 250);
    },
    drive: (i) => { window.eidola.fireAt("tracker/s", String(i + 1)); if (i % 2) window.eidola.fireAt("counter/b", 1); } },
  { id: "home-offline", note: "Home cards that need no network (tracker, list, counter, note, JS script) — expected strictly identical",
    async build(h) {
      const { page } = h; const H = (sel) => page.locator(`[data-suite="home"] >> ${sel}`).first();
      await h.cmd("home", 400);
      for (const q of ["track my runs in km", "a shopping list", "count cups of coffee", "remember to buy milk", "a script that doubles a number"]) {
        await H("#q").fill(q); await H("#go").click(); await wait(page, 120); await H("[data-make]").click(); await wait(page, 300);
      }
            for (const x of ["5", "7.5"]) { await H('[data-card="tracker"] input[data-send]').fill(x); await page.keyboard.press("Enter"); await wait(page, 200); }
      await H('[data-card="list"] input[data-send]').fill("milk"); await page.keyboard.press("Enter"); await wait(page, 200);
      await H('[data-card="counter"] [data-act=press]').click(); await wait(page, 200);
      await H('[data-card="script"] input[data-typed]').fill("21"); await H('[data-card="script"] input[data-typed]').press("Tab"); await wait(page, 250);
    },
    drive: (i) => { window.eidola.fireAt("tracker/s", String(i + 1)); if (i % 2) window.eidola.fireAt("counter/b", 1); } },
  { id: "polyglot", note: "Python → Ruby → display (runtimes need the network: offline here)",
    async build(h) { await h.E(() => window.eidola.polyglotDemo()); await wait(h.page, 1500); } },
];

const results = []; let fails = 0;
const only = process.env.ONLY ? process.env.ONLY.split(",") : null;
for (const s of surfaces) {
  if (only && !only.includes(s.id)) continue;
  const A = await boot(undefined, undefined, routes);
  await A.fresh(); if (await A.E(() => window.eidola.running)) await A.cmd("run");
  let err = null;
  try { await s.build(A); } catch (e) { err = String(e).slice(0, 200); }
  if (await A.E(() => window.eidola.running)) await A.cmd("run");
  await wait(A.page, 300);
  // the two ways out
  const session = await A.E(() => JSON.stringify(window.eidola.session()));
  await A.cmd("dump", 250);
  const file = await A.page.$eval("#wsbox textarea", (e) => e.value).catch(() => "");
  await A.page.click("#wsbox [data-wsclose]").catch(() => {});
  const panes = await A.E(() => Object.keys(window.eidola.rootGraph().panes).length);
  const a = { graph0: await A.E(() => window.eidola.levels[0].engine.graphHash()) };
  await A.E(() => { window.eidola.tape = []; });
  await loadTick(A.E); a.seq = [await snap(A.E), ...(await ticks(A, 5, s.drive))];
  if (["council", "field", "chrome", "home"].includes(s.id)) await A.page.screenshot({ path: `${OUT}/v05-coherence-${s.id}-A.png` });
  const aErrs = A.errs.filter((x) => !/net::ERR_FAILED|Failed to load resource|ERR_BLOCKED|polyglot|pyodide|ruby/i.test(x));
  await A.close();

  // (1) session → fresh context, through the page's own load path
  const B = await boot(undefined, undefined, async (ctx) => { await routes(ctx); await ctx.addInitScript((s) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("eidola/session", s); sessionStorage.setItem("seeded", "1"); } }, session); });
  if (await B.E(() => window.eidola.running)) await B.cmd("run");
  const b = { graph0: await B.E(() => window.eidola.levels[0].engine.graphHash()) };
  b.seq = [await snap(B.E), ...(await ticks(B, 5, s.drive))];
  await B.close();

  // (2) the dump box → a fresh head, loaded through the box's own button
  const C = await boot(undefined, undefined, routes);
  await C.fresh(); if (await C.E(() => window.eidola.running)) await C.cmd("run");
  await C.cmd("dump", 250);
  await C.page.fill("#wsbox textarea", file); await C.page.click("#wsbox [data-wsload]"); await wait(C.page, 400);
  const c = { graph0: await C.E(() => window.eidola.levels[0].engine.graphHash()) };
  c.seq = [await snap(C.E), ...(await ticks(C, 5, s.drive))];
  await C.close();

  // negative control (field only): the same dump with its memory stripped — the pre-v0.5 dump box — must be caught
  let control = null;
  if (s.id === "field") {
    const D = await boot(undefined, undefined, routes);
    await D.fresh(); if (await D.E(() => window.eidola.running)) await D.cmd("run");
    await D.cmd("dump", 250);
    const f = JSON.parse(file); delete f.memory; delete f.tick;
    await D.page.fill("#wsbox textarea", JSON.stringify(f)); await D.page.click("#wsbox [data-wsload]"); await wait(D.page, 400);
    const d = { graph0: await D.E(() => window.eidola.levels[0].engine.graphHash()) };
    d.seq = [await snap(D.E), ...(await ticks(D, 5, s.drive))];
    await D.close();
    control = compare(s.id, a, d);
    if (!control.bad.length) { fails++; console.log("XX negative control: a dump without memory was NOT caught"); }
    else console.log(`ok negative control: the old dump box (no memory) is caught — ${control.bad[0]}`);
  }
  if (process.env.DEBUG) for (const [n, q] of [["A", a], ["B", b], ["C", c]]) console.log(n, q.seq.map((x) => `t${x.tick} ${x.journal.slice(0, 160)}`).join("\n   "));
  const rB = compare(s.id, a, b), rC = compare(s.id, a, c); const badB = rB.bad, badC = rC.bad;
  const offline = s.id === "polyglot" && a.seq.every((x) => x.sigma === a.seq[0].sigma) && a.seq[0].sigma === null;
  const r = { surface: s.id, note: s.note, panes, endpoints: Object.keys(a.seq.at(-1)?.sig ?? {}).length, control: control ? control.bad : undefined, buildError: err, pageErrors: aErrs, ticks: a.seq.length, graph: a.graph0,
    session: badB.length ? badB : rB.strict ? "identical (strict: σ hash per tick)" : "values identical; tick drift " + rB.drift.join(" ") + (rB.timeOnly.length ? "; clock readings ahead at " + rB.timeOnly.join(" | ") : ""),
    dumpBox: badC.length ? badC : rC.strict ? "identical (strict: σ hash per tick)" : "values identical; tick drift " + rC.drift.join(" ") + (rC.timeOnly.length ? "; clock readings ahead at " + rC.timeOnly.join(" | ") : ""), offline };
  results.push(r);
  const strictNeeded = s.id === "home-offline" || s.id === "field" || s.id === "chrome";
  const good = !err && !badB.length && !badC.length && !aErrs.length && (!strictNeeded || (rB.strict && rC.strict));
  if (!good) fails++;
  console.log(`${good ? "ok" : "XX"} ${s.id.padEnd(9)} ${panes} panes · graph ${a.graph0.slice(0, 10)} · ${Object.keys(a.seq.at(-1)?.sig ?? {}).length} endpoints · session reload: ${badB.length ? badB.join("; ") : (rB.strict ? "strict-identical" : "values identical, tick drift " + rB.drift.length + "/" + a.seq.length + (rB.timeOnly.length ? ", clock readings ahead " + rB.timeOnly.length : "")) + " over " + a.seq.length + " ticks"} · dump box: ${badC.length ? badC.join("; ") : rC.strict ? "strict-identical" : "values identical, tick drift " + rC.drift.length + "/" + a.seq.length + (rC.timeOnly.length ? ", clock readings ahead " + rC.timeOnly.length : "")}${err ? " · build error: " + err : ""}${aErrs.length ? " · page errors: " + aErrs.slice(0, 2).join(" | ") : ""}${offline ? " · (runtimes offline: no tick ran — graph only)" : ""}`);
}
fs.writeFileSync(`${OUT}/coherence.json`, JSON.stringify(results, null, 2));
console.log(`\ncoherence: ${results.length - fails}/${results.length} surfaces identical after reload`);
process.exit(fails ? 1 : 0);
