// Home MVP — driven like a person: say what you want, make it, use the cards, open them all the way down,
// undo. Network is fixtures only. Every check that something is "gauge" compares the graph hash.
import { boot } from "./audit-lib.mjs";
import fs from "node:fs";
const D = process.env.SHOTDIR ?? "shots-home"; fs.mkdirSync(D, { recursive: true });
const cors = { "access-control-allow-origin": "*" };
const routes = async (ctx) => {
  await ctx.route(/^https?:\/\/(?!(fix\.test|hn\.algolia\.com))/, (r) => r.abort());
  await ctx.route("https://hn.algolia.com/**", (r) => r.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify({ hits: [
    { objectID: "1", title: "Rust 2.0 is out and fast", url: "https://fix.test/rust", created_at_i: 1763300000 },
    { objectID: "2", title: "A gentle look at CRDTs", url: "https://fix.test/crdt", created_at_i: 1763290000 }] }) }));
  await ctx.route("https://fix.test/**", (r) => r.fulfill({ status: 200, headers: cors, contentType: "text/html", body: "<html><head><title>Fixture page</title></head><body><h1>Hello field</h1><p>Some readable words here.</p></body></html>" }));
};
const h = await boot(undefined, undefined, routes);
const { page, cmd, E } = h; const w = (ms) => page.waitForTimeout(ms);
let n = 0, f = 0; const ok = (s, c, x = "") => { n++; if (!c) f++; console.log(c ? "  ok " : "  XX ", s, x ? "— " + x : ""); };
const H = (sel) => page.locator(`[data-suite="home"] >> ${sel}`).first();
const inH = (fn, a) => page.evaluate(([src, arg]) => new Function("r", "arg", src)(document.querySelector('[data-suite="home"]').shadowRoot, arg), [`return (${fn})(r, arg)`, a]);
const hash = () => E(() => window.eidola.graphHashNow());
const undoN = () => E(() => window.eidola.undoStack.length);
const shot = (s) => page.screenshot({ path: `${D}/${s}.png` });
const ask = async (q) => { await H("#q").fill(q); await H("#go").click(); await w(150); };
const make = async (q) => { await ask(q); await H("[data-make]").click(); await w(300); };
const cards = () => inH((r) => [...r.querySelectorAll("[data-card]")].map((e) => e.dataset.card));

console.log("— Home is a surface over the same room");
await h.fresh();
const h0 = await hash();
await cmd("home", 400);
ok("`home` opens the Home view (a tab like any view)", await E(() => window.eidola.present.active === "home" && !!document.querySelector('#tabs [data-view="home"]')));
ok("opening Home added no content", h0 === await hash());
ok("Home hides the field's tool bar (calm surface)", await E(() => getComputedStyle(document.getElementById("basebar")).display === "none"));
ok("the empty Home says what to do", /Say what you want/.test(await inH((r) => r.getElementById("grid").textContent)));
await shot("home-01-empty");

console.log("— start from what you want");
await ask("track my runs in km");
ok("a sentence becomes a proposal that names every box", /send/.test(await inH((r) => r.getElementById("prop").textContent)) && /history/.test(await inH((r) => r.getElementById("prop").textContent)));
ok("…labelled honestly (works offline)", /works offline/.test(await inH((r) => r.getElementById("prop").textContent)));
ok("a proposal is not content: graph hash unchanged", h0 === await hash());
await shot("home-02-proposal");
const u0 = await undoN();
await H("[data-make]").click(); await w(300);
ok("Make it = ONE undoable edit", (await undoN()) === u0 + 1);
ok("the card is a real chip in the room's graph", await E(() => { const e = window.eidola; const p = e.graph.panes.tracker; return !!p && e.store.unit(p.unit).cls === "container"; }));
ok("…and is on the field too (same room)", await E(() => !!window.eidola.present.views.free.members.tracker));
await ask("build me a rocket");
ok("something it cannot make says so, and offers what it can", /can't make that yet/.test(await inH((r) => r.getElementById("prop").textContent)));
await shot("home-03-miss");
await H("[data-cancel]").click();
await make("a shopping list"); await make("count cups of coffee"); await make("remember to buy milk"); await make("a script that doubles a number");
await make("a feed of hacker news"); await w(1500);
await make("show fix.test/page"); await w(1500);
const cs = await cards();
ok("seven sentences, seven cards", cs.length === 7, cs.join(","));
ok("labels come from the sentence (gauge)", await E(() => window.eidola.nameOf("counter")) === "Cups of coffee" && await E(() => window.eidola.nameOf("note")) === "Buy milk");

console.log("— the cards work through the boxes' own doors");
for (const x of ["5.2", "3"]) { await H('[data-card="tracker"] input[data-send]').fill(x); await page.keyboard.press("Enter"); await w(200); }
ok("tracker: two entries, total 8.2", await E(() => window.eidola.outValue("tracker", "total")) === 8.2 && await E(() => window.eidola.outValue("tracker", "count")) === 2);
await H('[data-card="list"] input[data-send]').fill("milk"); await page.keyboard.press("Enter"); await w(200);
await H('[data-card="list"] input[data-send]').fill("eggs"); await page.keyboard.press("Enter"); await w(200);
ok("list: milk, eggs", JSON.stringify(await E(() => window.eidola.outValue("list", "items"))) === '["milk","eggs"]');
await H('[data-card="counter"] [data-act=press]').click(); await w(150); await H('[data-card="counter"] [data-act=press]').click(); await w(200);
ok("counter: two presses, 2 — not one behind", await E(() => window.eidola.outValue("counter", "count")) === 2);
ok("note: the sentence's words are its value", await E(() => window.eidola.outValue("note")) === "buy milk", String(await E(() => window.eidola.outValue("note"))));
await H('[data-card="script"] input[data-typed]').fill("21"); await H('[data-card="script"] input[data-typed]').press("Tab"); await w(250);
ok("script: 21 doubled is 42 (JavaScript, offline)", await E(() => window.eidola.outValue("script", "out")) === 42);
ok("feed: items from the fixture", /Rust 2\.0/.test(await inH((r) => r.querySelector('[data-card="feed"]').textContent)));
ok("page: its title", /Fixture page/.test(await inH((r) => r.querySelector('[data-card="page"]').textContent)));
await shot("home-04-cards");

console.log("— one gesture deeper");
const hd = await hash();
await H('[data-card="tracker"] [data-act=open]').click(); await w(200);
ok("① plain words: what it does and each part, without jargon", /keeps every entry/.test(await inH((r) => r.getElementById("detail").textContent)) && /remembers every entry/.test(await inH((r) => r.getElementById("detail").textContent)));
ok("opening a card is not content", hd === await hash());
await shot("home-05-depth1-words");
await H("[data-deeper]").click(); await w(200);
ok("② its parts and wires (words first, wires second)", /s\.out → n\.s/.test(await inH((r) => r.getElementById("detail").textContent)));
await shot("home-06-depth2-parts");
await H("[data-deeper]").click(); await w(400);
ok("③ the same chip on the field, opened", await E(() => window.eidola.present.active === "free" && window.eidola.view.members.tracker?.open === true));
ok("…with a way back to Home", await page.locator("#homeback").isVisible());
await shot("home-07-depth3-field");
await page.click("#homeback"); await w(300);
ok("back to Home in one click", await E(() => window.eidola.present.active) === "home");
await H('[data-card="tracker"] [data-act=open]').click(); await w(150);
await H('[data-depth="4"]').click(); await w(400);
ok("④ the workbench, focused on the chip", await E(() => window.eidola.present.active === "systems" && window.eidola.focus === "tracker"));
await shot("home-08-depth4-workbench");
await page.click("#homeback"); await w(300);
await H('[data-card="tracker"] [data-act=open]').click(); await w(150);
await H("[data-replay]").click(); await w(300);
ok("replay its ticks = the workbench tape", await E(() => window.eidola.bench.tab) === "tape");
await page.click("#homeback"); await w(300);
ok("the whole descent changed no content", hd === await hash());

console.log("— trying is safe: the room's undo");
await make("a packing list"); const withPack = await cards();
await H("#undo").click(); await w(300);
ok("undo takes the last card away, and you stay in Home", !(await cards()).includes("list2") && withPack.includes("list2") && await E(() => window.eidola.present.active) === "home");
await H("#redo").click(); await w(300);
ok("redo brings it back", (await cards()).includes("list2"));
await page.locator('[data-suite="home"] >> [data-card="note"] textarea').fill("buy milk and bread"); await page.locator('[data-suite="home"] >> [data-card="note"] textarea').blur(); await w(250);
ok("changing a note's words enters through its door", await E(() => window.eidola.outValue("note")) === "buy milk and bread");
await H("#undo").click(); await w(300);
ok("…and undo takes the words back", await E(() => window.eidola.outValue("note")) === "buy milk");

console.log("— a Python card while offline: honest, and undo makes it safe");
await ask("a python script");
ok("the proposal says the room waits for its runtime", /whole room waits/.test(await inH((r) => r.getElementById("prop").textContent)));
await H("[data-make]").click(); await w(600);
ok("the card says its runtime is not there", /runtime|no result/.test(await inH((r) => r.querySelector('[data-card="script2"]')?.textContent ?? "")));
const c0 = await E(() => window.eidola.outValue("counter", "count"));
await H('[data-card="counter"] [data-act=press]').click(); await w(300);
ok("…and while it waits, the room waits (a press does not count yet)", await E(() => window.eidola.outValue("counter", "count")) === c0);
await H("#undo").click(); await w(400); await E(() => window.eidola.step()); await w(300);
ok("undo removes it and the room moves again (the queued press lands)", !(await cards()).includes("script2") && (await E(() => window.eidola.outValue("counter", "count"))) === c0 + 1, String(await E(() => window.eidola.outValue("counter", "count"))));

console.log("— Home shows what is in the room, however it got there");
await E(() => window.eidola.run("counter")); await w(300);
await cmd("home", 300);
ok("a counter added on the field appears as a card", (await cards()).length === 9, (await cards()).join(","));
await make("a chrome extension"); await w(500);
ok("the Chrome extension opens its builder view", await E(() => window.eidola.present.active) === "cx-chrome");
await page.click("#homeback"); await w(300);
const cx = await inH((r) => [...r.querySelectorAll("[data-card]")].filter((e) => /Chrome extension/.test(e.textContent)).map((e) => e.textContent));
ok("…and is ONE card in Home with its check status, not nine", cx.length === 1 && /ready to load/.test(cx[0]), (cx[0] ?? "").slice(0, 80));
await shot("home-09-all-cards");
ok("no page errors (offline runtime errors aside)", h.errs.filter((x) => !/pyodide|ruby|net::|Failed to load|importScripts|ERR_/i.test(x)).length === 0, h.errs.slice(0, 2).join(" | "));
console.log(`\nhome: ${n - f}/${n} ok`);
await h.close(); process.exit(f ? 1 : 0);
