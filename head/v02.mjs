// v0.2 in the page: events, widgets, lists, rows/grid lenses, several outputs on a face, panes
// that fit what they show, time, routing, fold templates. Everything through the page's own UI.
import { boot } from "./audit-lib.mjs";

const h = await boot();
const { cmd, page, E, val, typeInto } = h;
let fails = 0, n = 0;
const ok = (name, cond, extra = "") => { n++; if (!cond) fails++; console.log(`  ${cond ? "ok" : "XX"}  ${name}${cond ? "" : "   " + extra}`); };
const wait = (ms) => page.waitForTimeout(ms);
const outv = (occ, port = "out") => E(([o, p]) => window.eidola.outValue(o, p), [occ, port]);
const hash = () => E(() => window.eidola.levels[0].engine.graphHash());
const stopped = async () => { if (await E(() => window.eidola.running)) await cmd("run"); };
const steps = async (k) => { for (let i = 0; i < k; i++) await cmd("step", 60); };
const reset = async () => { await h.fresh(); await stopped(); };
const press = (occ) => page.click(`[data-occ="${occ}"] [data-press]`);

// ---- 1. a button is an event: counted once, however many ticks pass
await reset();
await cmd("button"); await cmd("total"); await cmd("button1 > total1.x");
await press("button1"); await press("button1"); await press("button1");
await steps(2);
ok("three presses in a stopped room total 3 (not 3 × ticks)", (await outv("total1")) === 3, String(await outv("total1")));
await steps(8);
ok("…and stepping on does not add them again", (await outv("total1")) === 3, String(await outv("total1")));
ok("the button face counts presses", /pressed ×3/.test(await val("button1")), await val("button1"));
await cmd("run"); await wait(700); await cmd("run");
ok("…nor does running", (await outv("total1")) === 3, String(await outv("total1")));

// ---- 2. a burst while running queues: one per tick, none lost
await reset();
await cmd("button"); await cmd("total"); await cmd("button1 > total1.x"); await cmd("run");
await E(() => { const e = window.eidola; e.fire("button1", 1); e.fire("button1", 1); e.fire("button1", 1); e.fire("button1", 1); });
await wait(1400); await cmd("run");
ok("four presses inside one tick interval queue to a total of 4", (await outv("total1")) === 4, String(await outv("total1")));
// undo does not bring a queued event back, and the session never carries one
await E(() => { window.eidola.running = false; window.eidola.fire("button1", 1); });
await cmd("undo", 120);
ok("the session carries pending events (v0.3), and none once they are consumed", await E(() => Object.keys(window.eidola.session().pending).length === 0));
ok("nothing is left queued after the tick consumed it", await E(() => Object.values(window.eidola.pending).every((q) => q.length === 0)));

// ---- 3. send: text as events
await reset();
await cmd("send"); await cmd("scan push"); await cmd("send1 > scan1.x");
const field = '[data-occ="send1"] [data-send]';
for (const t of ["milk", "milk", "eggs"]) { await page.fill(field, t); await page.press(field, "Enter"); await wait(80); }
await steps(2);
ok("send then scan push keeps every send, repeats included", JSON.stringify(await outv("scan1")) === '["milk","milk","eggs"]', JSON.stringify(await outv("scan1")));
await steps(5);
ok("…and stays three after more ticks", (await outv("scan1")).length === 3);
ok("the field empties after a send", (await page.inputValue(field)) === "");
await reset();
await cmd("send"); await cmd("scan toggle"); await cmd("send1 > scan1.x");
for (const t of ["milk", "eggs", "milk"]) { await page.fill(field, t); await page.press(field, "Enter"); await wait(80); }
await steps(2);
ok("scan toggle: sending a thing twice takes it out (a todo list)", JSON.stringify(await outv("scan1")) === '["eggs"]', JSON.stringify(await outv("scan1")));

// ---- 4. changed fixes level double counting on typed numbers
await reset();
await cmd("changed"); await cmd("total"); await cmd("num 3"); await cmd("number1 > changed1.x");
await typeInto("number1", "5"); await typeInto("number1", "10");
await steps(4);
ok("number → changed → total counts arrivals: 3 + 5 + 10", (await outv("total1")) === 18, String(await outv("total1")));
await cmd("run"); await wait(900); await cmd("run");
ok("…and it stays 18 while the head runs", (await outv("total1")) === 18, String(await outv("total1")));
ok("changed is a chip: looking through shows a last and a differs", await (async () => { await cmd("look changed1", 200); const t = await page.$$eval(".through .stag", (e) => e.map((x) => x.textContent).sort().join()); await cmd("look changed1", 100); return t === "diff,was"; })());
ok("the chip shows what it can do (mem powers) on its face", /mem:r mem:w/.test(await val("changed1")), await val("changed1"));

// ---- 5. stats on a list: library only, several outputs on one face
await reset();
await cmd("changed"); await cmd("scan push"); await cmd("stats"); await cmd("num 3"); await cmd("number1 > changed1.x");
await typeInto("number1", "5"); await typeInto("number1", "10");
await steps(4);
const st = await page.$$eval('[data-occ="stats1"] .mo', (e) => e.map((x) => x.textContent.replace(/\s+/g, " ").trim()));
ok("stats shows all five outputs on its face", st.length === 5 && /^n\s*3/.test(st[0]) && /^mean\s*6/.test(st[4]), JSON.stringify(st));
ok("n=3 sum=18 min=3 max=10 mean=6", JSON.stringify(await Promise.all(["n", "sum", "min", "max", "mean"].map((p) => outv("stats1", p)))) === "[3,18,3,10,6]");

// ---- 6. rows and grid lenses, and presentation never moves the hash
await reset();
await cmd("send"); await cmd("scan push"); await cmd("send1 > scan1.x");
for (const t of ["alpha", "beta", "gamma", "delta", "epsilon", "zeta"]) { await page.fill(field, t); await page.press(field, "Enter"); await wait(60); }
await steps(2);
const rows = await page.$$eval('[data-occ="scan1"] .rows .row', (e) => e.length);
ok("a list of strings reads as rows, one per item (all six, not four and “…”)", rows === 6, String(rows));
const hBefore = await hash();
const hgt0 = await E(() => window.eidola.pv("scan1").h);
await cmd("lens scan1 json"); await cmd("lens scan1 grid"); await cmd("lens scan1 rows"); await cmd("lens scan1 auto");
ok("switching lens leaves the hash alone", (await hash()) === hBefore);
ok("the pane grew to fit its rows", hgt0 > 100 || (await E(() => window.eidola.pv("scan1").h)) > 100, String(hgt0));
const grewTo = await E(() => window.eidola.pv("scan1").h);
ok("…and growth did not touch the hash", (await hash()) === hBefore);
await E(() => { const m = window.eidola.pv("scan1"); m.fixed = true; m.h = 120; window.eidola.render(); });
ok("a pane sized by hand is left alone", (await E(() => window.eidola.pv("scan1").h)) === 120);
await reset();
await cmd("text"); await cmd("show"); await E(() => { window.eidola.srcValues["text1"] = "ab\ncd\nef"; window.eidola.safeTick(); window.eidola.render(); });
ok("a string with line breaks reads as a grid (monospace, lines kept)", (await page.$$eval('[data-occ="show1"] pre.grid', (e) => e.length)) === 1);
await reset();
await cmd("const 1", 120); await cmd("inspect const1", 250);
await page.fill("#i-cfg", "[[1,0],[0,1]]"); await page.press("#i-cfg", "Enter"); await wait(200);
await cmd("lens const1 grid", 150);
ok("a list of lists reads as a grid", /1 0\n?\s*0 1/.test(await page.$eval('[data-occ="const1"] pre.grid', (e) => e.textContent).catch(() => "")));

// ---- 7. time: seconds and every
await reset();
await cmd("seconds"); await cmd("every 1"); await cmd("seconds1 > every1.t"); await cmd("scan count"); await cmd("every1 > scan1.x");
const s0 = await outv("seconds1");
await cmd("run"); await wait(2600); await cmd("run");
const secs = (await outv("seconds1")) - s0, pulses = await outv("scan1");
ok(`seconds counts what the head ran (+${secs.toFixed(1)} s over 2.6 s of running)`, secs >= 1.8 && secs <= 3.4, String(secs));
ok(`every 1 fired about once a second (${pulses})`, pulses >= 1 && pulses <= 3, String(pulses));
ok("every 1 put its config on the pane (content)", (await E(() => window.eidola.graph.panes.every1.config)) === 1);
await cmd("after 2"); await cmd("seconds1 > after1.t");
await cmd("run"); await wait(1500); await cmd("run");
ok("after 2 is a level that turned true once seconds passed 2", (await outv("after1")) === true);

// ---- 8. routing: gate by a toggle, select by a slider, merge two events
await reset();
await cmd("toggle"); await cmd("const hello"); await cmd("gate"); await cmd("toggle1 > gate1.c"); await cmd("const1 > gate1.x");
ok("gate: silent while the toggle is off", (await outv("gate1")) === undefined);
await page.click('[data-occ="toggle1"] [data-toggle]'); await wait(80);
ok("gate: passes once the toggle is on", (await outv("gate1")) === "hello");
ok("the toggle face says on", /on/.test(await val("toggle1")));
await reset();
await cmd("slider 0 3"); await cmd("const alpha"); await cmd("const beta"); await cmd("const gamma"); await cmd("select");
await cmd("slider1 > select1.k"); await cmd("const1 > select1.a"); await cmd("const2 > select1.b"); await cmd("const3 > select1.c");
await E(() => { const el = document.querySelector('[data-slide="slider1"]'); el.value = "2"; el.dispatchEvent(new Event("input", { bubbles: true })); });
await wait(80);
ok("slider range is config (content): slider 0 3", JSON.stringify(await E(() => window.eidola.graph.panes.slider1.config)) === '{"min":0,"max":3,"step":1}');
ok("select by slider position 2 gives the third", (await outv("select1")) === "gamma", String(await outv("select1")));
await reset();
await cmd("button"); await cmd("button"); await cmd("merge"); await cmd("button1 > merge1.a"); await cmd("button2 > merge1.b"); await cmd("scan count"); await cmd("merge1 > scan1.x");
await press("button1"); await press("button2"); await press("button2"); await steps(2);
ok("merge: presses from two buttons are one stream", (await outv("scan1")) === 3, String(await outv("scan1")));
await reset();
await cmd("button"); await cmd("const 7"); await cmd("sample"); await cmd("button1 > sample1.p"); await cmd("const1 > sample1.y");
ok("sample: silent until pressed", (await outv("sample1")) === undefined);
await press("button1");
ok("sample: takes y on the press tick", (await outv("sample1")) === 7);
await steps(1);
ok("sample: and is silent again after", (await outv("sample1")) === undefined);

// ---- 9. strings in the omnibar
await reset();
await cmd("text hello  world"); await cmd("upper"); await cmd("split"); await cmd("length");
ok("text → upper", (await outv("upper1")) === "HELLO  WORLD");
await cmd("replace o 0"); ok("replace o 0 put its config on the pane", JSON.stringify(await E(() => window.eidola.graph.panes.replace1.config)) === '{"find":"o","with":"0"}');

// ---- 9b. Enter runs a verb whose last word is a literal — it does not complete it to a pane name
await reset();
await cmd("clock"); await cmd("seconds"); await cmd("const c"); await cmd("format {a} s"); await cmd("split ,");
ok("`const c` runs (c is a value, not the start of a pane name)", (await E(() => window.eidola.graph.panes.const1?.config)) === "c");
ok("`format {a} s` runs with the config '{a} s' even though seconds1 starts with s", (await E(() => window.eidola.graph.panes.format1?.config)) === "{a} s");
ok("`split ,` runs with config ','", (await E(() => window.eidola.graph.panes.split1?.config)) === ",");

// ---- 10. the author panel starts from a template
await reset();
await cmd("new"); await cmd("author empty1", 250);
await page.click('#author [data-tpl="fold"]'); await wait(120);
const tp = await E(() => ({ cls: window.eidola.draft.cls, powers: window.eidola.draft.powers, ports: window.eidola.draft.ports.length }));
ok("the fold template sets a delay, mem powers and two ports", tp.cls === "delay" && tp.powers.join() === "mem:r,mem:w" && tp.ports === 2, JSON.stringify(tp));
await page.click('#author [data-run="1"]'); await wait(300);
ok("…and it declares as it stands", (await page.$eval("#a-err", (e) => e.textContent)) === "");
await cmd("num 4"); await cmd("number1 > empty1.x"); await steps(3);
ok("the template fold sums what arrives (a number held 3 ticks = 4+4+4 read one behind)", (await outv("empty1")) >= 8, String(await outv("empty1")));

// ---- 11. the inspector's ports note no longer sits on the next section
await reset();
await cmd("add"); await cmd("inspect add1", 250);
const pos = await page.$eval("#insp .note", (e) => getComputedStyle(e).position).catch(() => "none");
ok("inspector notes flow with the page (not absolutely positioned)", pos === "static", pos);
const overlap = await page.evaluate(() => { const n = [...document.querySelectorAll("#insp .sec")]; for (let i = 0; i < n.length - 1; i++) { const a = n[i].getBoundingClientRect(), b = n[i + 1].getBoundingClientRect(); if (a.bottom > b.top + 1) return true; } return false; });
ok("no inspector section overlaps the next", !overlap);

// ---- 12. every new id is a verb and none shadows a head verb
await reset();
const ids = ["button", "send", "toggle", "slider", "seconds", "differs", "changed", "sample", "every", "after", "gate", "select", "merge", "scan", "trim", "upper", "lower", "split", "replace", "format", "tonum", "length", "nth", "push", "sort", "reverse", "joinlist", "stats"];
let unknown = [];
for (const id of ids) { const e = await cmd(id, 60); if (/unknown/.test(e)) unknown.push(id); }
ok("every new library id works as an omnibar verb", unknown.length === 0, unknown.join());
const made = await E(() => Object.keys(window.eidola.graph.panes).length);
ok("…and each placed a pane", made === ids.length, String(made));
await cmd("library", 300);
const cards = await page.$$eval("#lib .lcard[data-add]", (e) => e.length);
// 24 original + 28 added in v0.2 + 22 added in v0.3 (json, list, feed, get/now/db, …) = 74. A stale "52" here was an out-of-date expectation, not a regression.
ok("the library lists every unit (24 + 28 + 22 = 74)", cards === 74, String(cards));
ok("the chip is labelled as a chip in the library", await page.$$eval("#lib .lcard[data-add=changed] small", (e) => /chip/.test(e[0].textContent)));
await page.screenshot({ path: "shots-v02/v02-library.png" });

ok("no page errors", h.errs.length === 0, h.errs.join(" | ").slice(0, 300));
console.log(`\nv02: ${fails ? fails + " FAILED of " + n : "all green (" + n + " checks)"}`);
await h.close();
process.exit(fails ? 1 : 0);
