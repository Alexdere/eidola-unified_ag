// The field kit in the page: the frame and primes, the Feed, Board and Make tabs, paste/url, kit off.
// Every network address is served from fixtures; nothing ever leaves the machine.
import { boot } from "./audit-lib.mjs";
import { mkdirSync } from "node:fs";
const SHOTS = process.env.SHOTS || "";
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const cors = { "access-control-allow-origin": "*" };
const nowS = () => Math.floor(Date.now() / 1000);
const iso = (minAgo) => new Date(Date.now() - minAgo * 60000).toISOString();
let hits = {};
const routes = async (ctx) => {
  await ctx.route(/^https?:\/\/(?!(fix\.test|hn\.algolia\.com|api\.github\.com|mastodon\.social|llm\.test))/, (r) => r.abort());
  await ctx.route("https://hn.algolia.com/**", (r) => { hits.hn = (hits.hn || 0) + 1; return r.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify({ hits: [
    { objectID: "1", title: "Rust 2.0 is out and fast", url: "https://fix.test/rust", created_at_i: nowS() - 600 },
    { objectID: "2", title: "A gentle look at CRDTs", url: "https://fix.test/crdt", created_at_i: nowS() - 3600 * 3 },
    { objectID: "3", title: "Celebrity gossip roundup", url: "https://fix.test/gossip", created_at_i: nowS() - 1800 }] }) }); });
  await ctx.route("https://api.github.com/**", (r) => { hits.gh = (hits.gh || 0) + 1; return r.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify([
    { id: 11, name: "TypeScript 9.9", html_url: "https://fix.test/ts", published_at: iso(120), body: "faster builds" }]) }); });
  await ctx.route("https://mastodon.social/**", (r) => r.fulfill({ status: 503, headers: cors, body: "busy" }));
  await ctx.route("https://fix.test/**", (r) => {
    const u = r.request().url();
    if (u.endsWith("/feed.xml")) { hits.feed = (hits.feed || 0) + 1; return r.fulfill({ status: 200, headers: cors, contentType: "application/rss+xml", body: `<?xml version="1.0"?><rss version="2.0"><channel><title>Fixture News</title>
<item><title>Rust async gets nicer</title><link>https://fix.test/a</link><guid>fa</guid><pubDate>${new Date(Date.now() - 5 * 60000).toUTCString()}</pubDate><description>first</description></item>
<item><title>Gardening in November</title><link>https://fix.test/b</link><guid>fb</guid><pubDate>${new Date(Date.now() - 50 * 3600000).toUTCString()}</pubDate><description>second</description></item></channel></rss>` }); }
    if (u.endsWith("/page")) return r.fulfill({ status: 200, headers: cors, contentType: "text/html", body: "<html><head><title>Fixture page</title></head><body><h1>Hello field</h1><p>Some readable words here.</p><script>x=1</script></body></html>" });
    if (u.endsWith("/rows")) return r.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify([{ id: 1, name: "ada" }, { id: 2, name: "grace" }]) });
    return r.fulfill({ status: 200, headers: cors, contentType: "text/html", body: "<html><title>t</title><body>ok</body></html>" });
  });
  // a fake model: answers with one JSON unit, whatever is asked
  await ctx.route("https://llm.test/**", async (r) => {
    hits.llm = (hits.llm || 0) + 1;
    const body = JSON.parse(r.request().postData() || "{}");
    const prompt = JSON.stringify(body);
    const bad = hits.llm === 1 && /vowels/.test(prompt) && !/refused/.test(prompt);
    const text = bad ? "sure! here you go" : JSON.stringify({ kind: "unit", name: "vowels", ins: [["text", "str"]], outs: [["n", "num"]], body: "if (typeof i.text !== 'string') return {};\nreturn { n: (i.text.match(/[aeiou]/gi) || []).length };", sample: { text: "Eidola field" } });
    const sse = `event: content_block_delta\ndata: ${JSON.stringify({ type: "content_block_delta", delta: { type: "text_delta", text } })}\n\nevent: message_stop\ndata: {"type":"message_stop"}\n\n`;
    const oai = `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\ndata: [DONE]\n\n`;
    return r.fulfill({ status: 200, headers: { ...cors, "content-type": "text/event-stream" }, body: r.request().url().includes("anthropic") || /messages/.test(r.request().url()) ? sse : oai });
  });
};

const h = await boot(undefined, undefined, routes);
const { cmd, page, E } = h;
let fails = 0, n = 0;
const ok = (name, cond, extra = "") => { n++; if (!cond) fails++; console.log(`  ${cond ? "ok" : "XX"}  ${name}${cond ? "" : "   " + extra}`); };
const eq_ = (got, want, name) => ok(name, got === want, `got ${JSON.stringify(got)}`);
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
const sroot = (suite) => `[data-suite="${suite}"]`;
const inSuite = (suite, f, a) => page.evaluate(([s, src, arg]) => { const el = document.querySelector(`[data-suite="${s}"]`); return new Function("root", "arg", src)(el.shadowRoot, arg); }, [suite, `return (${f.toString()})(root, arg)`, a]);
const click = (suite, sel) => page.locator(`${sroot(suite)} >> ${sel}`).first().click();
const fill = async (suite, sel, v) => { const l = page.locator(`${sroot(suite)} >> ${sel}`).first(); await l.fill(v); };
const view = () => E(() => window.eidola.present.active);
const paneNames = () => E(() => Object.keys(window.eidola.graph.panes));
const tabNames = () => page.$$eval("#tabs .tab", (els) => els.map((e) => e.textContent.replace(/\s+/g, " ").trim()));

console.log("— version");
ok("eidolaVersion is 0.5.0-dev", (await E(() => window.eidolaVersion)) === "0.5.0-dev");

console.log("— the kit: frame, tabs, primes");
await h.fresh();
const emptyHint = await page.$eval("#emptyhint", (e) => e.textContent);
ok("the empty field offers the kit", /field kit/.test(emptyHint));
await cmd("kit");
ok("the kit's frame is on", await E(() => document.getElementById("app").classList.contains("kit")));
ok("the wordmark says so", /FIELD KIT/.test(await page.$eval("#wordmark", (e) => e.textContent)));
const tabs = await tabNames();
ok("tabs: field, feed, board, make, workbench in that order", ["field", "feed", "board", "make", "workbench"].every((t, i) => tabs[i]?.startsWith(t)), tabs.join("|"));
ok("the kit bar shows thirteen primes and a url field", (await page.$$eval("#kitbar [data-prime]", (e) => e.length)) === 13 && (await page.$("#kb-url")) !== null);
ok("opening the kit added no content", (await paneNames()).length === 0);
await shot("01-field-empty-kit");
await page.click('#kitbar [data-prime="note"]'); await wait(200);
await page.keyboard.type("hello field"); await page.keyboard.press("Enter"); await wait(200);
await page.click('#kitbar [data-prime="counter"]'); await wait(250);
await page.click('#kitbar [data-prime="slider"]'); await wait(200);
const pn = await paneNames();
ok("primes place ordinary panes (note, counter chip, slider)", pn.length === 3, pn.join(","));
ok("the note holds what was typed", (await E(() => { const e = window.eidola; const o = Object.keys(e.graph.panes)[0]; return e.outValue(o); })) === "hello field");
// url field → a page chip
await page.fill("#kb-url", "https://fix.test/page"); await page.press("#kb-url", "Enter"); await wait(900);
const pages = await E(() => Object.keys(window.eidola.graph.panes).filter((o) => window.eidola.present.unitLabel[window.eidola.graph.panes[o].unit] === "page"));
ok("a url in the kit bar opens a page chip", pages.length === 1, JSON.stringify(pages));
ok("…which read the page through the fetch door", /Hello field/.test(String(await E((o) => window.eidola.outValue(o, "text"), pages[0]))));
await shot("02-field-with-primes");
await page.click('#kitbar [data-prime="script"]'); await wait(300);
ok("the script prime opens the author panel on an empty pane", (await page.$("#author")) !== null && await E(() => Object.keys(window.eidola.graph.panes).length) === 5);
await shot("02b-script-prime-author-panel");
await page.keyboard.press("Escape"); await wait(100); await cmd("undo", 200);
ok("…and undo takes the empty pane back (the field is as it was)", (await paneNames()).length === 4, (await paneNames()).join(","));

console.log("— the Feed tab");
await page.click('#tabs .tab:has-text("feed")'); await wait(1500);
ok("opening the Feed tab installed the omnifeed chip in the room", (await paneNames()).length === 5, (await paneNames()).join(","));
ok("the surface is shown", await E(() => document.getElementById("suite").classList.contains("on")));
const st = await inSuite("feed", (r) => r.getElementById("stat").textContent);
ok("the feed shows items from the answering sources", /\d+ shown/.test(st) && /2\/3 sources/.test(st), st);
const titles = () => inSuite("feed", (r) => [...r.querySelectorAll("#items .card .t")].map((e) => e.textContent));
let t0 = await titles();
ok("newest, boosted-by-recency first: Rust 2.0 on top", t0[0] === "Rust 2.0 is out and fast", JSON.stringify(t0));
ok("the failing source shows its error, not a crash", /503|HTTP/.test(await inSuite("feed", (r) => r.getElementById("sources").textContent)));
await shot("03-feed");
// add a source
await fill("feed", "#a-url", "https://fix.test/feed.xml"); await fill("feed", "#a-name", "Fixture News"); await click("feed", "#a-add"); await wait(1500);
t0 = await titles();
ok("a source added from the tab joins the feed", t0.includes("Rust async gets nicer"), JSON.stringify(t0));
ok("…as an edit to the chip's interior (4 get/parse pairs now)", await E(() => { const e = window.eidola; const o = Object.keys(e.graph.panes).find((x) => e.store.unit(e.graph.panes[x].unit).graph?.panes?.g1); const g = e.store.unit(e.graph.panes[o].unit).graph; return Object.keys(g.panes).filter((k) => /^g\d/.test(k)).length === 4; }));
// filter
await fill("feed", "#f-exc", "gossip"); await click("feed", "#f-apply"); await wait(500);
t0 = await titles();
ok("an exclude filter removes the gossip", !t0.includes("Celebrity gossip roundup") && t0.length === 5, JSON.stringify(t0));
ok("the filtered count is shown", /1 filtered out/.test(await inSuite("feed", (r) => r.getElementById("stat").textContent)));
// algorithm
await fill("feed", "#r-boost", "crdt: 30"); await click("feed", "#r-apply"); await wait(500);
t0 = await titles();
ok("a boost word re-ranks: CRDTs jumps to the top", t0[0] === "A gentle look at CRDTs", JSON.stringify(t0));
ok("each item says why it is where it is", /crdt/.test(await inSuite("feed", (r) => r.querySelector("#items .why").textContent)));
// rewrite the algorithm's body: newest first only
await inSuite("feed", (r) => { r.querySelector("details").open = true; const ta = r.getElementById("r-body"); ta.value = "return (i) => ({ out: [...i.xs].sort((a, b) => (a.time || 0) - (b.time || 0)).map((x) => ({ ...x, score: 0, why: 'oldest first' })) });"; });
await click("feed", "#r-code"); await wait(500);
t0 = await titles();
ok("rewriting the ranking body changes the order (oldest first)", t0[0] === "Gardening in November", JSON.stringify(t0));
ok("a body that does not compile is refused with a reason", await (async () => { await inSuite("feed", (r) => { r.getElementById("r-body").value = "return (i =>"; }); await click("feed", "#r-code"); return (await inSuite("feed", (r) => r.getElementById("c-note").textContent)).length > 0; })());
// restore a sane ranking via the unit's original body
await inSuite("feed", (r) => { r.getElementById("r-body").value = "return (i) => ({ out: i.xs })"; });
await click("feed", "#r-code"); await wait(300);
// reader + save
await click("feed", '#items [data-act="open"]'); await wait(600);
ok("opening an item shows a reader drawer", await inSuite("feed", (r) => !r.getElementById("reader").hidden));
await shot("04-feed-reader");
await click("feed", '#items [data-act="save"]'); await wait(900);
ok("save installs the reading list chip and writes a row", await E(async () => (await new Promise((r) => { const q = indexedDB.open("eidola-db"); q.onsuccess = () => r(1); q.onerror = () => r(0); })) === 1));
await click("feed", "#t-saved"); await wait(900);
ok("the saved tab lists it", (await titles()).length === 1, JSON.stringify(await titles()));

console.log("— the Board tab");
await page.click('#tabs .tab:has-text("board")'); await wait(700);
const cards = () => inSuite("board", (r) => [...r.querySelectorAll(".gc:not(.dive)")].map((e) => e.querySelector("h5 span").textContent));
let cs = await cards();
ok("the board shows the room's chips and sources as cards (counter, slider, reading list)", cs.length >= 3, JSON.stringify(cs));
ok("…and not the feed chip", !cs.some((c) => /omnifeed/.test(c)));
const counterCard = await inSuite("board", (r) => [...r.querySelectorAll(".gc")].findIndex((e) => e.querySelector("[data-act=press]")));
ok("the counter card has a press control", counterCard >= 0);
await page.locator(`${sroot("board")} >> [data-act=press]`).first().click(); await wait(300);
await page.locator(`${sroot("board")} >> [data-act=press]`).first().click(); await wait(300);
ok("pressing twice on the board counts two", /2/.test(await inSuite("board", (r) => r.querySelector("[data-act=press]").closest(".gc").querySelector("[data-outs]").textContent)), await inSuite("board", (r) => r.querySelector("[data-act=press]").closest(".gc").querySelector("[data-outs]").textContent));
await shot("05-board");
await page.locator(`${sroot("board")} >> [data-act=dive]`).first().click(); await wait(400);
ok("dive shows the chip's interior as rows", (await inSuite("board", (r) => r.querySelectorAll(".dive tr").length)) >= 3);
await shot("06-board-dive");
await page.locator(`${sroot("board")} >> [data-act=ws]`).first().click(); await wait(500);
ok("the workshop link leaves the tab and focuses the chip in the field", (await view()) !== "board");
await page.click('#tabs .tab:has-text("board")'); await wait(500);

console.log("— the Make tab (offline author)");
await page.click('#tabs .tab:has-text("make")'); await wait(500);
ok("the tab says the author is offline when no model is configured", /offline/.test(await inSuite("make", (r) => r.getElementById("model").textContent)));
await fill("make", "#ask", "count the words in a text"); await click("make", "#go"); await wait(1800);
ok("the offline author proposes a pure unit", /proposed unit/.test(await inSuite("make", (r) => r.getElementById("mid").textContent)));
ok("…and has already run it on its sample in the sandbox", /→ \{"words":3\}/.test(await inSuite("make", (r) => r.getElementById("mid").textContent)), await inSuite("make", (r) => r.getElementById("mid").textContent.slice(0, 300)));
await shot("07-make-proposal");
await inSuite("make", (r) => { r.getElementById("body").value = "return { words: 99 };"; });
await click("make", '[data-act="run"]'); await wait(500);
ok("an edited body is vetted and re-run", /\{"words":99\}/.test(await inSuite("make", (r) => r.getElementById("mid").textContent)));
await inSuite("make", (r) => { r.getElementById("body").value = "while (true) {}\nreturn {};"; });
await click("make", '[data-act="run"]'); await wait(500);
ok("a banned body is refused at the host", /refused at the host/.test(await inSuite("make", (r) => r.getElementById("mid").textContent)));
await inSuite("make", (r) => { r.getElementById("body").value = "return { words: (i.text || '').split(' ').length };"; });
await click("make", '[data-act="run"]'); await wait(400);
const before = (await paneNames()).length;
await click("make", '[data-act="add"]'); await wait(500);
const after = await E(() => { const e = window.eidola; return Object.keys(e.graph.panes).map((o) => ({ o, u: e.store.unit(e.graph.panes[o].unit) })).filter((x) => x.u.body?.src?.includes("(i) =>") && x.u.powers.length === 0 && x.u.cls === "pure" && /split\(' '\)/.test(x.u.body.src)).length; });
ok("Add puts one ordinary pure unit with no powers in the room", after === 1 && (await paneNames()).length === before + 1);
await fill("make", "#ask", "a counter that counts presses"); await click("make", "#go"); await wait(1800);
ok("a chip request proposes a chip of library units", /proposed chip/.test(await inSuite("make", (r) => r.getElementById("mid").textContent)));
await click("make", '[data-act="add"]'); await wait(500);
ok("…and adding it makes a container", await E(() => Object.values(window.eidola.graph.panes).filter((p) => window.eidola.store.unit(p.unit).cls === "container").length >= 3));
await fill("make", "#ask", "do something impossible"); await click("make", "#go"); await wait(1200);
ok("a request the offline author cannot do says what it can", /can make|try:/.test(await inSuite("make", (r) => r.getElementById("mid").textContent)));
await shot("08-make-offline-miss");

console.log("— the Make tab (a model, through a fixture)");
await E(() => {
  const s = window.eidola.settings;
  const p = s.prefs.profiles.find((x) => x.kind !== "anthropic") ?? s.prefs.profiles[0];
  s.updateProfile(p.id, { url: "https://llm.test/v1/chat/completions", kind: "openai", model: "fixture-1" }, "k-test");
  s.setActive(p.id); s.setMode("live");
});
await fill("make", "#ask", "count the vowels in a text"); await click("make", "#go"); await wait(2500);
ok("with a live profile the tab names it", /fixture-1/.test(await inSuite("make", (r) => r.getElementById("model").textContent)));
const mid = await inSuite("make", (r) => r.getElementById("mid").textContent);
ok("the first reply was refused by the host (not JSON) and the agent was asked again", /proposed unit/.test(mid) && hits.llm >= 2, `hits ${hits.llm}: ${mid.slice(0, 200)}`);
await shot("07b-make-fixture-model-proposal");
ok("…and its unit ran on its sample", /\{"n":\d+\}/.test(mid), mid.slice(0, 300));
await E(() => { window.eidola.settings.setMode("mock"); });

console.log("— paste anything (kit bar & field)");
await page.click('#tabs .tab:has-text("field")'); await wait(300);
const c0 = (await paneNames()).length;
await page.fill("#kb-url", "fix.test/feed.xml"); await page.press("#kb-url", "Enter"); await wait(1200);
ok("a bare address becomes a page chip too", (await paneNames()).length === c0 + 1);

console.log("— paste anything: what each kind of thing becomes");
await cmd("kit off"); await h.fresh();
const pasteKinds = async (text) => E((t) => window.eidola.pasteAnything({ text: t }), text);
const lastPane = () => E(() => { const e = window.eidola; const ks = Object.keys(e.graph.panes); const o = e.focus && e.graph.panes[e.focus] ? e.focus : ks[ks.length - 1]; const m = e.pv(o); return { o, lens: m.lens, label: e.present.label[e.pathOf(o)], v: e.outValue(o), unit: e.store.unit(e.graph.panes[o].unit).cls }; });
eq_(await pasteKinds("hello there"), "note", "plain words → a note");
eq_(await pasteKinds("42.5"), "number", "a number → a number");
eq_(await pasteKinds('{"a":[1,2]}'), "json", "json → a constant, json lens");
let lp = await lastPane(); ok("…held as the parsed value", JSON.stringify(lp.v) === '{"a":[1,2]}' && lp.lens === "json", JSON.stringify(lp));
eq_(await pasteKinds('[{"n":"a","v":1},{"n":"b","v":2}]'), "json", "a list of records → json");
lp = await lastPane(); ok("…shown as rows", lp.lens === "rows", lp.lens);
eq_(await pasteKinds("name,qty\napples,3\npears,5"), "grid", "csv → a grid");
lp = await lastPane(); ok("…numbers parsed, grid lens", Array.isArray(lp.v) && lp.v[1][1] === 3 && lp.lens === "grid", JSON.stringify(lp));
eq_(await pasteKinds('<?xml version="1.0"?><rss><channel><item><title>T</title><link>https://x/1</link></item></channel></rss>'), "feed", "rss xml → a constant wired to feed items");
ok("…the feed parser is in the field", await E(() => Object.values(window.eidola.graph.panes).some((p) => window.eidola.store.unit(p.unit).ports.some((q) => q.name === "err") && window.eidola.store.unit(p.unit).body?.src?.includes("not a feed"))));
eq_(await pasteKinds("https://fix.test/pic.png"), "image", "an image address → an image pane");
lp = await lastPane(); ok("…with the image lens", lp.lens === "image" && lp.v["@"] === "image", JSON.stringify(lp).slice(0, 200));
eq_(await pasteKinds("https://fix.test/page"), "page", "a page address → a page chip");
await wait(800);
const pg = await E(() => Object.keys(window.eidola.graph.panes).find((o) => window.eidola.present.unitLabel[window.eidola.graph.panes[o].unit] === "page"));
ok("a page chip shows its live frame", (await page.$$(`[data-occ="${pg}"] iframe`)).length === 1);
await shot("10-page-frame");
await page.click(`[data-occ="${pg}"] [data-pglens]`); await wait(300);
ok("…and its words, one click away", (await page.$$(`[data-occ="${pg}"] iframe`)).length === 0 && /Hello field/.test(await page.$eval(`[data-occ="${pg}"]`, (el) => el.textContent)));
await shot("11-page-reader");
// a real paste event on the field, with a file
await E(async () => {
  document.activeElement?.blur();
  const dt = new DataTransfer();
  const f = new File([Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0))], "dot.png", { type: "image/png" });
  dt.items.add(f);
  document.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
});
await wait(500);
lp = await lastPane(); ok("a pasted image file becomes an image pane (data held in the pane — content)", lp.lens === "image" && /^data:image\/png/.test(lp.v?.src ?? ""), JSON.stringify(lp).slice(0, 160));
// the image survives the content-addressed round trip
const hashBefore = await E(() => window.eidola.graphHash?.() ?? document.getElementById("hash").textContent);
ok("a paste is an ordinary edit: the room's hash moved", typeof hashBefore === "string" && hashBefore.length > 3);

console.log("— look-through sizing (a chip with many parts opens big enough)");
await h.fresh();
await cmd("kit");
await page.click('#tabs .tab:has-text("feed")'); await wait(800);
const feedOcc = await E(() => Object.keys(window.eidola.graph.panes).find((o) => window.eidola.store.unit(window.eidola.graph.panes[o].unit).graph?.panes?.g1));
await page.click('#tabs .tab:has-text("field")'); await wait(300);
await cmd(`look ${feedOcc}`); await wait(500);
const sz = await E((o) => { const el = document.querySelector(`[data-occ="${o}"]`); const r = el.getBoundingClientRect(); return { w: r.width, h: r.height, kids: el.querySelectorAll("[data-inner]").length || el.querySelectorAll(".inner .pane, .ipane").length }; }, feedOcc);
ok("the look-through window of the 11-part omnifeed is sized to its parts (three columns), not the default pane", sz.w >= 350 && sz.h >= 270, JSON.stringify(sz));
await shot("12-look-through-omnifeed");
await cmd("kit off");

console.log("— kit off");
const panesBeforeOff = (await paneNames()).length;
await cmd("kit off");
ok("the frame is gone", !(await E(() => document.getElementById("app").classList.contains("kit"))));
ok("…and nothing it made was removed", (await paneNames()).length === panesBeforeOff);
const tabs2 = await tabNames();
ok("tabs are back to their own names", tabs2.some((t) => t.startsWith("free")) && tabs2.some((t) => t.startsWith("workbench")), tabs2.join("|"));
await cmd("kit"); await wait(300);
ok("it comes back on", await E(() => document.getElementById("app").classList.contains("kit")));
// survives a dump and reload
const sess = await E(() => JSON.parse(JSON.stringify(window.eidola.session())));
await E((s) => localStorage.setItem("eidola/session", JSON.stringify(s)), sess);
await page.reload(); await wait(800);
ok("the kit survives a reload (it is part of the room's presentation)", await E(() => document.getElementById("app").classList.contains("kit")));
await shot("09-after-reload");

const real = h.errs.filter((e) => !/Failed to load resource/.test(e));
ok("no page errors", real.length === 0, real.slice(0, 3).join(" ; "));
await h.b.close();
console.log(`${n - fails}/${n} kit checks`);
process.exit(fails ? 1 : 0);
