// Buildability, v0.2 against v0.3: the SAME script drives either build. Each task has a v0.3 path (the new things)
// and, where one exists, a v0.2 path (what a person had to do before). A capability that v0.2 does not have is
// probed (the omnibar verb is typed; the pane count says whether it was understood) and recorded as missing —
// never assumed. Everything is served from a local http server on 127.0.0.1; the real network is never touched.
//   SHOTDIR=… AUDIT_OUT=… node buildability-audit-v3.mjs dist/eidola-base-v0.3-dev.html
import { boot } from "./audit-lib.mjs";
import http from "node:http";
import fs from "node:fs";

const file = process.argv[2] ?? "dist/eidola-base-v0.3-dev.html";
const FEED = () => `<?xml version="1.0"?><rss version="2.0"><channel><title>Fixture News</title>
<item><title>Rust async gets nicer</title><link>https://fix.test/a</link><guid>a</guid><pubDate>${new Date(Date.now() - 300000).toUTCString()}</pubDate><description>first</description></item>
<item><title>Gardening in November</title><link>https://fix.test/b</link><guid>b</guid><pubDate>${new Date(Date.now() - 3600000).toUTCString()}</pubDate><description>second</description></item>
<item><title>Why Rust won</title><link>https://fix.test/c</link><guid>c</guid><pubDate>${new Date(Date.now() - 7200000).toUTCString()}</pubDate><description>third</description></item></channel></rss>`;
const srv = http.createServer((q, s) => {
  s.setHeader("access-control-allow-origin", "*");
  if (q.url.endsWith("feed.xml")) { s.setHeader("content-type", "application/rss+xml"); return s.end(FEED()); }
  if (q.url.endsWith("bad")) { s.statusCode = 503; return s.end("no"); }
  if (q.url.endsWith("page.html")) { s.setHeader("content-type", "text/html"); return s.end("<html><head><title>T</title></head><body><h1>Hello</h1><p>readable words</p></body></html>"); }
  s.setHeader("content-type", "application/json"); s.end(JSON.stringify({ city: "Oslo", temp: 7.5, tags: ["a", "b"] }));
});
await new Promise((res) => srv.listen(0, "127.0.0.1", res));
const base = `http://127.0.0.1:${srv.address().port}`;

const h = await boot(file);
const { cmd, E, page } = h;
const version = await E(() => window.eidolaVersion);
const v3 = /^0\.3/.test(version);
const wait = (ms) => page.waitForTimeout(ms);
const outv = (occ, port = "out") => E(([o, p]) => window.eidola.outValue(o, p), [occ, port]);
const paneCount = () => E(() => Object.keys(window.eidola.graph.panes).length);
const stopped = async () => { if (await E(() => window.eidola.running)) await cmd("run"); };
const step_ = async (n) => { for (let i = 0; i < n; i++) await cmd("step", 80); };
const ok = (c, w) => { console.log(`   ${c ? "ok" : "XX"} ${w}`); return !!c; };
/** type a verb; did the room grow a pane? (the only honest test of "the omnibar understood it") */
const understood = async (verb) => { const n0 = await paneCount(); const echo = await cmd(verb, 200); return { yes: (await paneCount()) > n0, echo }; };
const results = [];
const attempt = async (id, title, fn) => {
  await h.fresh(); await stopped();
  console.log(`\n== ${id}. ${title}  [${version}]`);
  const r = { id, title, version, status: "failed", friction: [], missing: [], result: "" };
  try { await fn(r); } catch (e) { console.log("   !! script error: " + e.message.split("\n").slice(0, 2).join(" / ")); r.friction.push("script error: " + e.message.split("\n")[0]); }
  r.steps = [...h.steps]; r.stepCount = r.steps.length; r.panesInGraph = await paneCount(); r.panes = await page.locator(".pane").count();
  results.push(r);
  console.log(`   => ${r.status}: ${r.stepCount} steps, ${r.panes} panes visible on the surface (${r.panesInGraph} in the graph)`);
};
const setCfg = async (occ, cfg) => { await cmd(`inspect ${occ}`, 250); await page.fill("#i-cfg", typeof cfg === "string" ? cfg : JSON.stringify(cfg)); await page.press("#i-cfg", "Enter"); await wait(250); h.steps.push(`set ${occ}'s config in the inspector to ${typeof cfg === "string" ? cfg : JSON.stringify(cfg)}`); };

// ---------------------------------------------------------------------------------------------------
await attempt("C1", "(3 + 4) × 2 = 14, typed straight in", async (r) => {
  if (v3) {
    await cmd("add"); await cmd("mul");
    await cmd("lit add1.a 3"); await cmd("lit add1.b 4"); await cmd("add1 > mul1.a"); await cmd("lit mul1.b 2");
    await step_(3);
  } else {
    await cmd("num 3"); await cmd("num 4"); await cmd("num 2"); await cmd("add"); await cmd("mul");
    await cmd("number1 > add1.a"); await cmd("number2 > add1.b"); await cmd("add1 > mul1.a"); await cmd("number3 > mul1.b");
    await step_(3);
  }
  const v = await outv("mul1");
  const good = ok(v === 14, `(3+4)×2 = ${v}`);
  r.status = good ? "succeeded" : "failed";
  r.result = v3 ? "two operators, three numbers typed onto their ports: no number panes on the surface" : "five panes: three number panes and two operators, four wires typed";
  if (!v3) r.friction.push("every constant is a pane of its own, so a three-operator sum is a field of boxes");
  else r.friction.push("`lit` is typed on the omnibar; the same thing is a click on the port dot (v03.mjs), not scripted here");
  await h.shot(`C1-arith-${v3 ? "v03" : "v02"}`);
});

await attempt("C2", "fetch a JSON answer, pull out the temperature, see a failure as a value", async (r) => {
  if (v3) {
    await cmd(`get ${base}/w.json every 60`, 400); await cmd("jparse"); await cmd("jget temp");
    await cmd("get1 > jparse1.s"); await cmd("jparse1 > jget1.x");
    await cmd(`get ${base}/bad`, 400);
    await wait(1800);
    const t = await outv("jget1"), e = await outv("get2", "err"), st = await outv("get2", "status");
    const g1 = ok(t === 7.5, `temp = ${t} by get → parse json → get path`);
    const g2 = ok(e === "HTTP 503" && st === 503, `the failing source answers on its own ports: err=${e}, status=${st}`);
    const refresh = await E(() => { const u = window.eidola.unitOf("get1"); return JSON.stringify(window.eidola.graph.panes.get1.config); });
    ok(/every/.test(refresh), `a refresh interval is config on the pane: ${refresh}`);
    r.status = g1 && g2 ? "succeeded" : "partial";
    r.result = "get → parse json → get path, three library units and three wires; a second get shows an HTTP error as data (err, status) a graph can branch on; the interval is config";
    r.friction.push("the answer arrives on the doors' own poll (about a second), so a stopped room needs a moment; a fixture server must send CORS headers, as any real source must");
    await h.shot("C2-json-v03");
  } else {
    await cmd(`fetch ${base}/w.json`, 1500);
    const p = await understood("jparse");
    ok(!p.yes, `\`jparse\` is not understood here (${p.echo})`);
    const fports = await E(() => { const e = window.eidola; const o = Object.keys(e.graph.panes).find((k) => e.present.unitLabel[e.graph.panes[k].unit] === "fetch"); return e.unitOf(o).ports.map((q) => q.name + ":" + q.dir).join(","); });
    await cmd("split ,"); await cmd("nth 1"); await cmd("replace");
    await setCfg("replace1", { find: '"temp":', with: "" });
    await cmd("tonum", 250);
    const last = await E(() => { const k = Object.keys(window.eidola.graph.panes); return k[k.length - 1]; });
    const t = await outv(last);
    const g = ok(t === 7.5, `temp = ${t} by string surgery (split, nth, replace, tonum); fetch ports: ${fports}`);
    r.status = g ? "partial" : "failed";
    r.result = "no parse-json or get-path unit: the number was cut out as text with five units; the fetch has no error output and no refresh";
    r.missing.push("JSON parse / get-by-path", "refresh interval", "fetch error / status output");
    r.friction.push("breaks the moment the key order moves; `fetch` has ports " + fports);
    await h.shot("C2-json-v02");
  }
});

await attempt("C3", "an RSS source, only the items about rust, ranked newest-and-boosted first", async (r) => {
  if (!v3) {
    const a = await understood("feedparse"), b = await understood("feedfilter"), c = await understood("feedrank");
    ok(!a.yes && !b.yes && !c.yes, `feedparse / feedfilter / feedrank are not understood (${a.echo} | ${b.echo} | ${c.echo})`);
    r.status = "failed";
    r.result = "no feed units, no refreshing fetch: it would need an authored XML parser, an authored filter and an authored ranker (three bodies to write)";
    r.missing.push("feed items parser", "filter unit", "rank unit", "refreshing fetch");
    return;
  }
  await cmd(`get ${base}/feed.xml every 60`, 500); await cmd("feedparse"); await cmd("feedfilter"); await cmd("feedrank");
  await cmd("get1 > feedparse1.s"); await cmd("feedparse1 > feedfilter1.xs"); await cmd("feedfilter1 > feedrank1.xs");
  await setCfg("feedfilter1", { include: ["rust"] });
  await setCfg("feedrank1", { recency: 10, halfLifeHours: 3, boost: { async: 2 } });
  await wait(1800); await step_(4);
  if (process.env.DEBUG) console.log("   dbg", await E(() => JSON.stringify({ f: window.eidola.graph.panes.feedfilter1?.config, r: window.eidola.graph.panes.feedrank1?.config, w: window.eidola.graph.wires })), JSON.stringify(await outv("feedfilter1")).slice(0, 150));
  const out = await outv("feedrank1");
  const titles = Array.isArray(out) ? out.map((x) => x.title) : out;
  const g = ok(Array.isArray(out) && out.length === 2 && /Rust async/.test(out[0].title) && out.every((x) => /rust/i.test(x.title)), `kept and ranked: ${JSON.stringify(titles)}; scores ${Array.isArray(out) ? out.map((x) => x.score).join(", ") : ""}`);
  r.status = g ? "succeeded" : "partial";
  r.result = "get → feed items → feed filter → feed rank, four library units; the filter and the ranker are ordinary units whose config (and bodies) you can open and change";
  r.friction.push("FOUND BY THIS RUN, then fixed: `inspect feedfilter1` ignored its argument and opened whatever pane was focused, so the first config went onto the wrong pane (silently); it now focuses the pane it names (v03.mjs check 8)");
  r.friction.push("config of a unit is set in the inspector as JSON; the omnibar cannot take an object after the verb (`feedfilter {\"include\":[…]}` is accepted as a pane but the object is not applied)",
    "the same pipeline is one chip (`omnifeed`) plus a tab in the kit, where the config is a form");
  await h.shot("C3-rss-filter-rank-v03");
});

await attempt("C4", "keep notes: type, save to a table, read them back after a reload", async (r) => {
  if (!v3) {
    const a = await understood("dbput notes"), b = await understood("dbtable notes");
    ok(!a.yes && !b.yes, `no table units (${a.echo} | ${b.echo})`);
    r.status = "failed";
    r.result = "nothing outlives the tab except the room's own values: there is no database door";
    r.missing.push("save to a table", "read a table");
    return;
  }
  await cmd("send"); await cmd("dbput notes"); await cmd("dbtable notes"); await cmd("send1 > dbput1.row", 200);
  await h.sendText("send1", "first note"); await step_(2); await wait(300);
  await h.sendText("send1", "second note"); await step_(2); await wait(500);
  await wait(1500);
  let rows = await outv("dbtable1");
  const g1 = ok(Array.isArray(rows) && rows.map((x) => x.value).join("|") === "first note|second note", `rows read back: ${JSON.stringify(rows)}`);
  await page.reload(); await wait(700); await stopped(); await wait(1500);
  rows = await outv("dbtable1");
  const g2 = ok(Array.isArray(rows) && rows.length === 2, `after a reload the table still has ${Array.isArray(rows) ? rows.length : rows} rows (IndexedDB)`);
  r.status = g1 && g2 ? "succeeded" : "partial";
  r.result = "send → save to table `notes`; a table unit reads it back; rows survive a reload because they live in the browser's IndexedDB behind a door";
  r.friction.push("local only: a remote database is a labelled stub (read-only GET); no sync between browsers");
  await h.shot("C4-db-v03");
});

await attempt("C5", "paste a CSV and some JSON onto the field", async (r) => {
  const has = await E(() => typeof window.eidola.pasteAnything === "function");
  if (!has) { r.status = "failed"; r.result = "no paste handling: a pasted block is not turned into anything; text has to be typed pane by pane"; r.missing.push("paste anything"); console.log("   - no pasteAnything in this build"); return; }
  const k1 = await E(() => window.eidola.pasteAnything({ text: "name,qty\napples,3\npears,5" }));
  const k2 = await E(() => window.eidola.pasteAnything({ text: '[{"n":"a","v":1},{"n":"b","v":2}]' }));
  const k3 = await E(() => window.eidola.pasteAnything({ text: "just some words" }));
  const g = ok(k1 === "grid" && k2 === "json" && k3 === "note", `kinds: ${k1}, ${k2}, ${k3}`);
  h.steps.push("paste a CSV", "paste JSON", "paste words");
  r.status = g ? "succeeded" : "partial";
  r.result = "each paste becomes the right ordinary pane (grid, json rows, note) holding the parsed value";
  r.friction.push("the paste goes in as a constant: to work on the rows you still wire it to units (where, sort, take)");
  await h.shot("C5-paste-v03");
});

await attempt("C6", "show a web page beside the field without leaving", async (r) => {
  const has = await E(() => typeof window.eidola.pasteAnything === "function");
  if (!has) { r.status = "failed"; r.result = "no page unit: an address is text, nothing renders it"; r.missing.push("page in a sub-pane"); console.log("   - no page unit in this build"); return; }
  const k = await E((u) => window.eidola.pasteAnything({ text: u }), `${base}/page.html`);
  h.steps.push("paste a url");
  await wait(1200);
  const pg = await E(() => Object.keys(window.eidola.graph.panes).find((o) => window.eidola.present.unitLabel[window.eidola.graph.panes[o].unit] === "page"));
  const frames = pg ? (await page.$$(`[data-occ="${pg}"] iframe`)).length : 0;
  const txt = pg ? await outv(pg, "text") : "";
  const g = ok(k === "page" && frames === 1 && /Hello/.test(String(txt)), `kind=${k}, frames=${frames}, reader text=${String(txt).slice(0, 40)}`);
  r.status = g ? "succeeded" : "partial";
  r.result = "a pasted address is a page chip: a sandboxed live frame (if the site allows framing) and a reader view read through the fetch door, whose text is an output port";
  r.friction.push("many sites forbid framing and many refuse cross-origin reads: the page shows blank or an error, and the reader needs a proxy template in that case");
  await h.shot("C6-page-v03");
});

fs.writeFileSync(process.env.AUDIT_OUT ?? "audit-results-v03.json", JSON.stringify({ file, version, results, errors: h.errs }, null, 1));
console.log("\npage errors:", h.errs.length ? h.errs : "none");
await h.close(); srv.close();
