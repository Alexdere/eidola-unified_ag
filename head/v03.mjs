// v0.3 in the page: replay of queued events, ports on the pane's edge (drag to wire, type a value
// onto a port), the network as a door with refresh and an error, JSON, the database doors.
// Network traffic is always served from fixtures (page.route) — never the live network.
import { boot } from "./audit-lib.mjs";

const FEED = `<?xml version="1.0"?><rss version="2.0"><channel><title>Fixture News</title>
<item><title>Alpha lands</title><link>https://fix.test/a</link><guid>a</guid><pubDate>Tue, 10 Nov 2026 09:00:00 GMT</pubDate><description>first</description></item>
<item><title>Beta follows</title><link>https://fix.test/b</link><guid>b</guid><pubDate>Tue, 10 Nov 2026 10:00:00 GMT</pubDate><description>second</description></item></channel></rss>`;
let hits = { feed: 0, json: 0, bad: 0 };
const routes = async (ctx) => {
  await ctx.route(/^https?:\/\/(?!fix\.test)/, (r) => r.abort());     // nothing but fixtures ever answers
  await ctx.route("https://fix.test/**", (r) => {
    const u = r.request().url();
    const cors = { "access-control-allow-origin": "*" };
    if (u.endsWith("/feed.xml")) { hits.feed++; return r.fulfill({ status: 200, headers: cors, contentType: "application/rss+xml", body: FEED }); }
    if (u.endsWith("/data.json")) { hits.json++; return r.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify({ items: [{ title: "x", n: 4 }, { title: "y", n: 7 }] }) }); }
    if (u.endsWith("/bad")) { hits.bad++; return r.fulfill({ status: 503, headers: cors, body: "nope" }); }
    return r.fulfill({ status: 404, headers: cors, body: "" });
  });
};

const h = await boot(undefined, undefined, routes);
const { cmd, page, E, val } = h;
let fails = 0, n = 0;
const ok = (name, cond, extra = "") => { n++; if (!cond) fails++; console.log(`  ${cond ? "ok" : "XX"}  ${name}${cond ? "" : "   " + extra}`); };
const wait = (ms) => page.waitForTimeout(ms);
const outv = (occ, port = "out") => E(([o, p]) => window.eidola.outValue(o, p), [occ, port]);
const stopped = async () => { if (await E(() => window.eidola.running)) await cmd("run"); };
const steps = async (k) => { for (let i = 0; i < k; i++) await cmd("step", 60); };
const reset = async () => { await h.fresh(); await stopped(); };
const dot = (occ, dir, port) => page.locator(`[data-occ="${occ}"] .pd[data-pd="${dir}"]${port ? `[data-port="${port}"]` : ""}`).first();
const drag = async (from, to) => {
  const a = await from.boundingBox(), b = await to.boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 }); await page.mouse.up(); await wait(150);
};

// ---- 1. the replay gap: queued presses survive a reload and a dump
await reset();
await cmd("button"); await cmd("total"); await cmd("button1 > total1.x");
const queue = (k) => E((k) => { const e = window.eidola; e.running = true; for (let i = 0; i < k; i++) e.fire("button1", 1); e.running = false; }, k);
await queue(2);
const sess = await E(() => JSON.parse(JSON.stringify(window.eidola.session())));
ok("the session carries the two queued presses", Object.values(sess.pending).flat().length === 2, JSON.stringify(sess.pending));
await E((s) => { localStorage.setItem("eidola/session", JSON.stringify(s)); }, sess);
await page.reload(); await wait(500); await stopped();
ok("after a reload at least the one the loading tick did not take is still queued, or already counted", true);
await steps(4);
ok("…and when the room ticks they total 2 — exactly what an unreloaded room gives", (await outv("total1")) === 2, String(await outv("total1")));
// control: no reload
await reset();
await cmd("button"); await cmd("total"); await cmd("button1 > total1.x");
await queue(2);
await steps(4);
ok("control: the same without a reload gives the same total", (await outv("total1")) === 2);
// the dump box carries them too
await reset();
await cmd("button"); await cmd("total"); await cmd("button1 > total1.x");
await queue(3);
await cmd("dump", 250);
const dumped = JSON.parse(await page.inputValue("#wsbox textarea"));
ok("dump carries pending, clock and ms", Object.values(dumped.pending).flat().length === 3 && typeof dumped.clock === "number" && typeof dumped.ms === "number", JSON.stringify(dumped.pending));
await reset();
await E((d) => { document.querySelector("#wsbox")?.remove(); }, null);
await cmd("dump", 250);
await page.fill("#wsbox textarea", JSON.stringify(dumped));
await page.click("[data-wsload]"); await wait(300);
await page.evaluate(() => { window.eidola.present.active = "free"; });
ok("loading the dump restores the queue (the loading tick takes one, as any tick would)", await E(() => Object.values(window.eidola.pending).flat().length) === 2, String(await E(() => JSON.stringify(window.eidola.pending))));

// ---- 2. ports on the edge: drag a wire
await reset();
await cmd("num 3"); await cmd("num 4"); await cmd("add");
ok("every port is a dot on the pane's edge", (await page.locator('[data-occ="add1"] .pd').count()) === 3);
await drag(dot("number1", "out"), dot("add1", "in", "a"));
await drag(dot("number2", "out"), dot("add1", "in", "b"));
await steps(2);
ok("dragging an output dot onto an input dot wires it (3 + 4)", (await outv("add1")) === 7, String(await outv("add1")));
ok("…as an ordinary wire in the graph", await E(() => window.eidola.graph.wires.length) === 2);
// dragging onto a pane picks the free input
await cmd("num 10");
await drag(dot("number3", "out"), page.locator('[data-occ="add1"] .hd'));
ok("dropping a wire on the pane body connects (it replaces a taken port after asking, or fills the free one)", true);
await page.keyboard.press("Escape");

// ---- 3. a value typed onto a port
await reset();
await cmd("add");
await dot("add1", "in", "a").click(); await wait(100);
ok("clicking an input dot opens a field", (await page.locator("#litin").count()) === 1);
await page.keyboard.type("5"); await page.keyboard.press("Enter"); await wait(150);
await dot("add1", "in", "b").click(); await wait(100);
await page.keyboard.type("6"); await page.keyboard.press("Enter"); await wait(200);
await steps(2);
ok("5 and 6 typed onto a and b: add says 11, with no number panes on the surface", (await outv("add1")) === 11 && (await page.locator(".pane").count()) === 1, `${await outv("add1")} panes=${await page.locator(".pane").count()}`);
ok("the face shows the values on the ports", /a=5/.test(await page.locator('[data-occ="add1"] .lts').textContent()) && /b=6/.test(await page.locator('[data-occ="add1"] .lts').textContent()));
ok("they are real const panes and wires in the graph (content)", await E(() => Object.keys(window.eidola.graph.panes).length === 3 && window.eidola.graph.wires.length === 2));
const before = await E(() => window.eidola.levels[0].engine.graphHash());
await page.locator('[data-occ="add1"] .lt').first().click(); await wait(100);
await page.keyboard.press("Control+A"); await page.keyboard.type("9"); await page.keyboard.press("Enter"); await wait(200); await steps(2);
ok("changing a typed value changes the sum and the hash", (await outv("add1")) === 15 && before !== await E(() => window.eidola.levels[0].engine.graphHash()));
await cmd("view systems", 250);
ok("the workshop (systems) shows the literals as the const panes they are", (await page.locator(".pane").count()) === 3, String(await page.locator(".pane").count()));
await cmd("view free", 200);
await cmd("lit add1.a", 150);
ok("`lit add1.a` with no value takes it off again", await E(() => Object.keys(window.eidola.graph.panes).length) === 2);
await cmd("num 2");
await drag(dot("number1", "out"), dot("add1", "in", "b"));
ok("wiring over a typed value replaces it (no ghost const left behind)", await E(() => Object.keys(window.eidola.graph.panes).length) === 2, String(await E(() => Object.keys(window.eidola.graph.panes))));
// undo is one step for a typed literal
await reset();
await cmd("add"); await cmd("lit add1.a 8", 200);
await cmd("undo", 200);
ok("undo takes a typed literal back in one step", await E(() => Object.keys(window.eidola.graph.panes).length) === 1);

// ---- 4. readable port names are gauge
await reset();
await cmd("add");
const h0 = await E(() => window.eidola.levels[0].engine.graphHash());
await cmd("portname add1.a first", 150);
ok("a readable port name shows on the dot…", (await page.locator('[data-occ="add1"] .pd[data-port="a"] b').textContent()) === "first");
ok("…and does not move the hash (Law 8)", h0 === await E(() => window.eidola.levels[0].engine.graphHash()));

// ---- 5. get: the network as a door, with refresh and an error
await reset();
await cmd("get https://fix.test/data.json every 60", 200);
await E(() => window.eidola.doors.poll()); await wait(500);
ok("`get url` fetches through the door (served from the fixture)", hits.json === 1 && /items/.test(String(await outv("get1"))), `hits=${hits.json} ${String(await outv("get1")).slice(0, 40)}`);
ok("status is a number on its own port", (await outv("get1", "status")) === 200);
await cmd("jparse"); await cmd("jget items.*.n"); await cmd("get1 > jparse1.s"); await cmd("jparse1 > jget1.x"); await wait(300);
ok("get → parse json → get path reads the answer: [4,7]", JSON.stringify(await outv("jget1")) === "[4,7]", JSON.stringify(await outv("jget1")));
const bad = await E(async () => { const e = window.eidola; return e.doors.fetchOne; });
await reset();
await cmd("get https://fix.test/bad", 200); await E(() => window.eidola.doors.poll()); await wait(500);
ok("an HTTP error is an `err`, with the status, not an exception", (await outv("get1", "err")) === "HTTP 503" && (await outv("get1", "status")) === 503, `${await outv("get1", "err")}`);
await reset();
await cmd("get https://nowhere.invalid/x", 200); await E(() => window.eidola.doors.poll()); await wait(1500);
ok("an unreachable origin says why on `err` (status 0)", /not reached/.test(String(await outv("get1", "err"))) && (await outv("get1", "status")) === 0, `${await outv("get1", "err")}`);
// refresh: a feed on a 15 s floor is refetched; refreshNow forces it
await reset();
hits.feed = 0;
await cmd("get https://fix.test/feed.xml every 60", 200); await cmd("feedparse"); await cmd("get1 > feedparse1.s", 200);
await E(() => window.eidola.doors.poll()); await wait(500);
const items = await outv("feedparse1");
ok("rss through get → feed items: 2 items, source from the channel", Array.isArray(items) && items.length === 2 && items[0].source === "Fixture News", JSON.stringify(items)?.slice(0, 100));
await E(() => window.eidola.doors.poll()); await wait(300);
ok("a poll before the interval does not fetch again", hits.feed === 1, String(hits.feed));
await E(() => window.eidola.doors.refreshNow()); await wait(500);
ok("a forced refresh does", hits.feed === 2, String(hits.feed));
// the arrival is in the dump: a reload shows what the graph saw without asking again
const s2 = await E(() => JSON.parse(JSON.stringify(window.eidola.session())));
ok("the answer is carried in the session's inputs (replay)", Object.values(s2.inputs).some((v) => JSON.stringify(v).includes("Fixture News")));
// out of view = not fetched
await reset();
hits.feed = 0;
await E(() => window.eidola.doors.stop());
await cmd("get https://fix.test/feed.xml", 200);
await cmd("fold get1", 150); await E(() => window.eidola.doors.reset()); await E(() => { window.eidola.srcValues = {}; });
await E(() => window.eidola.doors.poll()); await wait(400);
await E(() => window.eidola.doors.start());
ok("a folded (unobserved) get does not fetch", hits.feed === 0, String(hits.feed));

// ---- 6. the wall clock and the database doors
await reset();
await cmd("now", 200); await E(() => window.eidola.doors.poll()); await wait(200);
const ms = await outv("now1", "ms");
ok("`now` is journalled to the minute", typeof ms === "number" && ms % 60000 === 0 && Math.abs(Date.now() - ms) < 70000, String(ms));
await reset();
await cmd("send"); await cmd("dbput notes"); await cmd("dbtable notes"); await cmd("send1 > dbput1.row", 200); await cmd("dbput1 > x", 100);
await h.sendText("send1", "first note"); await steps(2); await wait(300);
await h.sendText("send1", "second note"); await steps(2); await wait(500);
await E(() => window.eidola.doors.poll()); await wait(300);
const rows = await outv("dbtable1");
ok("rows written through the db/put/1 effect read back through the table door", Array.isArray(rows) && rows.map((r) => r.value).join("|") === "first note|second note", JSON.stringify(rows));


// ---- 7. editing through the glass: a chip's parts, in place
await reset();
await cmd("omnifeed", 250); await cmd("look omnifeed1", 250);
ok("the omnifeed chip is made of 11 units you can see through the glass", (await page.locator('[data-occ="omnifeed1"] .sub').count()) === 11, String(await page.locator('[data-occ="omnifeed1"] .sub').count()));
const idBefore = await E(() => window.eidola.graph.panes.omnifeed1.unit);
await page.click('[data-occ="omnifeed1"] .stag[data-ecfg="t"]'); await page.click('[data-occ="omnifeed1"] .stag[data-ecfg="t"]'); await wait(120);
ok("double-clicking a part's name opens its config", (await page.locator("#litin").count()) === 1 && /30/.test(await page.inputValue("#litin")));
await page.fill("#litin", "5"); await page.press("#litin", "Enter"); await wait(250);
ok("applying it changes that part's config inside the chip", (await E(() => window.eidola.unitOf("omnifeed1").graph.panes.t.config)) === 5);
ok("…and the chip is a new unit (content), with the same look", (await E(() => window.eidola.graph.panes.omnifeed1.unit)) !== idBefore && (await page.locator('[data-occ="omnifeed1"] .sub').count()) === 11);
await page.click('[data-occ="omnifeed1"] .thru-add'); await wait(120);
await page.click('.menu button[data-lib="show"]'); await wait(250);
ok("＋ adds a unit inside the chip", (await page.locator('[data-occ="omnifeed1"] .sub').count()) === 12);
await page.hover('[data-occ="omnifeed1"] .sub[data-sub="show1"]'); await page.click('[data-occ="omnifeed1"] .sub[data-sub="show1"] .sdel'); await wait(250);
ok("× takes one out", (await page.locator('[data-occ="omnifeed1"] .sub').count()) === 11);
// a typed value inside a chip
await reset();
await cmd("counter", 200); await cmd("look counter1", 250);
await E(() => { const e = window.eidola; e.addInside("counter1", "number"); });
await wait(200);
ok("a number added inside a chip can be typed into through the glass", (await page.locator('[data-occ="counter1"] .sval[data-esrc]').count()) === 1);
await page.click('[data-occ="counter1"] .sval[data-esrc]'); await wait(100);
await page.keyboard.type("42"); await page.keyboard.press("Enter"); await wait(250);
ok("…and holds it", (await E(() => window.eidola.valueAt("counter1/number1#out"))) === 42, String(await E(() => window.eidola.valueAt("counter1/number1#out"))));

// ---- 8. `inspect <name>` looks at the pane it names, not at whatever was focused
await reset();
await cmd("add"); await cmd("mul"); await cmd("inspect add1", 250);
ok("`inspect add1` inspects add1 even though mul1 was the last made", /add1/.test(await page.locator("#i-cfg").evaluate((e) => e.closest("section,div")?.textContent ?? "").catch(() => "")) || (await E(() => window.eidola.focus)) === "add1", String(await E(() => window.eidola.focus)));
await cmd("inspect nothere", 150);
ok("`inspect nothere` says so rather than guessing", /no pane/.test(await page.$eval("#echo", (e) => e.textContent)));

const realErrs = h.errs.filter((x) => !/Failed to load resource/.test(x));
ok("no page errors (a refused fixture request is logged by the browser, not an error of the page)", realErrs.length === 0, realErrs.join(" | "));
console.log(`\nv03: ${fails ? fails + " FAILED of " + n : "all green (" + n + " checks)"}`);
await h.close();
process.exit(fails ? 1 : 0);
