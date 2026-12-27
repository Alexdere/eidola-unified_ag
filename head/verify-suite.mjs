// Browser check for the council AS A SUITE inside the base head (headless Chrome).
// home → suites → council → workshop (open, edit, new id, undo) → settings (profiles, per-agent
// models, keys, forget) → reload. Screenshots land in shots/. Run:  PW_CHROME=... node verify-suite.mjs
import { chromium } from "playwright";
import { launchOpts } from "./chrome.mjs";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { spawn } from "node:child_process";
import fs from "node:fs";

const url = pathToFileURL(join(process.cwd(), "dist/eidola-base.html")).href;
const SHOTS = join(process.cwd(), "shots"); fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0;
const ok = (n, c, extra = "") => { if (!c) fails++; console.log((c ? "  ok  " : "  XX  ") + n + (extra ? "  — " + String(extra).slice(0, 160) : "")); };
const info = (n) => console.log("  ..  " + n);

const b = await chromium.launch(launchOpts);
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errs = [];
page.on("pageerror", (e) => errs.push("PAGE: " + e.message));
page.on("console", (m) => { if (m.type() === "error") errs.push("C: " + m.text()); });
const E = (f, a) => page.evaluate(f, a);
await page.goto(url); await page.waitForTimeout(400);

console.log("A. the homepage offers the suite; opening it installs it as content");
ok("the homepage is bare", (await E(() => Object.keys(window.eidola.graph.panes).length)) === 0);
ok("…and offers the council suite", /council/.test(await page.$eval("#emptyhint", (e) => e.textContent)));
await page.screenshot({ path: join(SHOTS, "suite-1-homepage.png") });
await page.click('#emptyhint [data-suite="council"]'); await page.waitForTimeout(600);
const panes0 = await E(() => Object.keys(window.eidola.graph.panes).sort());
ok("the council is panes in the room's own graph", ["council", "task", "tool", "verdict"].every((p) => panes0.includes(p)), panes0.join(","));
ok("the chip is an ordinary container with units inside", await E(() => { const e = window.eidola; const u = e.store.unit(e.graph.panes.council.unit); return u.cls === "container" && Object.keys(u.graph.panes).length >= 8; }));
ok("the council has a tab of its own and it is active", await E(() => window.eidola.present.active === "council" && !!document.querySelector('.tab[data-view="council"].on')));
ok("the suite surface is showing", await E(() => document.getElementById("suite").classList.contains("on")));
ok("the install was ONE undoable edit", await E(() => window.eidola.undoStack.length === 1));
ok("the doors and the reply sources belong to the suite: the head gave them no levels of their own", await E(() => { const e = window.eidola; return e.srcValues.task === undefined && e.suites.get("council").claims().size === 6; }), "3 door sources + 3 reply sources inside the chip");

console.log("B. a council runs inside the room");
await page.click('[data-ex="0"]');
await page.waitForSelector("#answer.on", { timeout: 60000 });
const ans = await page.$eval("#answertext", (e) => e.textContent);
ok("it reaches the final answer (mock, offline)", ans.includes("385"), ans);
ok("the room's tick counter is the council's tick counter (one engine)", await E(() => window.eidola.levels[0].engine.tickIndex > 20));
ok("the ledgers are the room's memory (bound to occurrence paths under the chip)", await E(() => { const e = window.eidola; return e.store.persist.memAddrs().length >= 3; }));
await page.screenshot({ path: join(SHOTS, "suite-2-council.png") });

console.log("B2. leaving the council's view does not stop it (its pins keep it alive unwatched)");
await E(() => { const s = window.eidola.suites.get("council").session; s.submitTask("Count the words in: one two three four five six seven"); window.eidola.run("view media"); });
await page.waitForTimeout(300);
ok("in the media view the chip is not observed (not a member of that view)", await E(() => !window.eidola.visible().includes("council")));
await page.waitForFunction(() => { const s = window.eidola.suites.get("council").session; return !s.pending && !s.busy && /words/.test(String(s.view.answer)); }, null, { timeout: 60000 });
ok("…yet the council finished the new task there (7 words)", await E(() => /7 words/.test(window.eidola.suites.get("council").session.view.answer)), await E(() => window.eidola.suites.get("council").session.view.answer));
await E(() => window.eidola.run("suite council")); await page.waitForTimeout(300);

console.log("C. navigation both ways, and the workshop");
await page.click('[data-nav="systems"]'); await page.waitForTimeout(300);
ok("→ workspace (systems view): every pane and the graph hash, council included", await E(() => window.eidola.present.active === "systems" && window.eidola.visible().includes("council")));
await page.screenshot({ path: join(SHOTS, "suite-3-workspace.png") });
await page.click('.tab[data-view="council"]'); await page.waitForTimeout(300);
ok("→ back to the council from the tab strip", await E(() => window.eidola.present.active === "council"));
await page.click('[data-nav="workshop"]'); await page.waitForTimeout(500);
ok("→ the workshop: the chip is open in the free view, interior showing", await E(() => { const e = window.eidola; return e.present.active === "free" && e.view.members.council?.open === true && !document.getElementById("suite").classList.contains("on"); }));
const face = await E(() => document.querySelector('[data-occ="council"]')?.textContent ?? "");
ok("the chip face shows what the seam sums to, and what it keeps alive", /keeps \d+ alive unwatched/.test(face) && /ask/.test(face), face.replace(/\s+/g, " ").slice(0, 160));
await page.screenshot({ path: join(SHOTS, "suite-4-workshop.png") });
const id0 = await E(() => window.eidola.graph.panes.council.unit);
const lim0 = await E(() => window.eidola.suites.get("council").session.limits.maxRounds);
// edit in the workshop the way anything else is edited: into it, change the gate's config, declare & up
await E(() => window.eidola.run("into council")); await page.waitForTimeout(300);
await E(() => window.eidola.edit((g) => ({ ...g, panes: { ...g.panes, gate: { ...g.panes.gate, config: { ...g.panes.gate.config, maxRounds: 5 } } } }), "gate: 5 rounds"));
await E(() => window.eidola.ascend(true)); await page.waitForTimeout(500);
const id1 = await E(() => window.eidola.graph.panes.council.unit);
ok("a workshop edit gives the chip a new content id", id1 !== id0, `${id0.slice(0, 14)} → ${id1.slice(0, 14)}`);
ok("the suite followed the edit (found by shape, not remembered) and reads the new limit", await E(() => { const s = window.eidola.suites.get("council").session; return !s.detached && s.loc.councilId === window.eidola.graph.panes.council.unit && s.limits.maxRounds === 5; }), `was ${lim0}`);
ok("the edit rides on the tape", await E(() => window.eidola.suites.get("council").session.tape.ticks.some((t) => t.edit)));
await E(() => window.eidola.run("undo")); await page.waitForTimeout(400);
ok("undo brings the old chip back, and the suite follows again", await E(() => { const e = window.eidola; const s = e.suites.get("council").session; return e.graph.panes.council.unit === arguments[0] || s.limits.maxRounds === 3; }, id0).catch(() => false) || (await E(() => window.eidola.suites.get("council").session.limits.maxRounds)) === 3);
await E(() => window.eidola.run("suite council")); await page.waitForTimeout(400);
await page.click("#reset"); await page.waitForTimeout(200);
await page.click('[data-ex="1"]'); await page.waitForSelector("#answer.on", { timeout: 60000 });
await page.click('[data-tab="replay"]'); await page.waitForTimeout(200);
await page.click("#doreplay"); await page.waitForTimeout(800);
const rtxt = await page.$eval("#replayout", (e) => e.textContent);
ok("a session that spans workshop edits replays bit-identically in a fresh engine", /bit-identical/.test(rtxt), rtxt);

console.log("D. lineage: a draft ticket becomes a declared unit and stays reachable");
await page.click('[data-tab="latent"]'); await page.waitForTimeout(200);
const ap = await page.$('[data-ap]:not([disabled])');
if (ap) { await ap.click(); await page.waitForTimeout(600); }
const decl = await page.$$eval(".draft", (els) => els.map((d) => d.textContent).filter((t) => /unit:[0-9a-f]+/.test(t)));
ok("an approved unit shows its content id and where its ticket points", decl.length > 0 && decl.some((t) => /resolve\(/.test(t)), decl[0]?.replace(/\s+/g, " ").slice(0, 140));
const ws = await page.$('[data-ws]');
if (ws) { await ws.click(); await page.waitForTimeout(600); ok("‘to the workshop’ puts the unit into the room as a pane", await E(() => window.eidola.present.active === "free" && Object.keys(window.eidola.graph.panes).some((o) => /authored/.test(o)))); }
else info("no declared unit offered a workshop button");
await E(() => window.eidola.run("suite council")); await page.waitForTimeout(300);

console.log("E. settings, keys, profiles — and against the FAKE endpoints");
const fakeA = spawn("../core/node_modules/.bin/tsx", ["tools/fake-llm.ts", "8799", "openai"], { stdio: "pipe" });
const fakeB = spawn("../core/node_modules/.bin/tsx", ["tools/fake-llm.ts", "8798", "anthropic"], { stdio: "pipe" });
for (const f of [fakeA, fakeB]) await new Promise((res) => f.stdout.on("data", (d) => String(d).includes("fake") && res()));
await page.click("#settings"); await page.waitForTimeout(300);
await page.screenshot({ path: join(SHOTS, "suite-5-settings.png") });
await page.evaluate(() => { document.getElementById("st-root").scrollTo(0, 1e6); }); await page.waitForTimeout(200);
await page.screenshot({ path: join(SHOTS, "suite-5b-settings-agents-and-content.png") });
await page.evaluate(() => { document.getElementById("st-root").scrollTo(0, 0); });
ok("the panel offers content settings for the council that is in this room", await page.$("#st-c-maxRounds") !== null);
await page.click('#st-mode [data-mode="live"]');
await page.selectOption("#st-p2-kind", "openai");
await page.fill("#st-p2-url", "http://127.0.0.1:8799/v1/chat/completions"); await page.press("#st-p2-url", "Tab");
await page.fill("#st-p2-model", "fake-a"); await page.press("#st-p2-model", "Tab");
await page.fill("#st-p2-key", "sk-A-OPENAI-111"); await page.click('[data-prof="p2"] [data-act="savekey"]');
await page.fill("#st-p1-url", "http://127.0.0.1:8798/v1/messages"); await page.press("#st-p1-url", "Tab");
await page.fill("#st-p1-model", "fake-b"); await page.press("#st-p1-model", "Tab");
await page.fill("#st-p1-key", "sk-B-ANTHROPIC-222"); await page.click('[data-prof="p1"] [data-act="savekey"]');
await page.click('[data-prof="p2"] [data-act="active"]');
await page.selectOption("#st-ag-worker", "p1");
// content setting from the same panel: a limit is content, so it changes the council's identity
const idBefore = await E(() => window.eidola.graph.panes.council.unit);
await page.fill("#st-c-maxAsks", "14"); await page.click("#st-apply"); await page.waitForTimeout(500);
const idAfter = await E(() => window.eidola.graph.panes.council.unit);
ok("a limit applied from the settings panel is a graph edit: new content id", idAfter !== idBefore, await page.$eval("#st-cmsg", (e) => e.textContent));
ok("…and a model, key or speed change is NOT: preferences never touch identity", await (async () => { await page.selectOption("#st-ag-critic", "p1"); await page.selectOption("#st-ag-critic", "default"); return (await E(() => window.eidola.graph.panes.council.unit)) === idAfter; })());
await page.click("#st-close"); await page.waitForTimeout(200);
await page.click("#reset"); await page.waitForTimeout(200);
await page.click('[data-ex="0"]');
await page.waitForSelector("#answer.on", { timeout: 90000 });
ok("live path (FAKE endpoints, default openai, worker on anthropic) finished with 385", (await page.$eval("#answertext", (e) => e.textContent)).includes("385"));
const seenA = JSON.parse(await (await fetch("http://127.0.0.1:8799/seen", { method: "POST", body: "{}" })).text());
const seenB = JSON.parse(await (await fetch("http://127.0.0.1:8798/seen", { method: "POST", body: "{}" })).text());
ok("endpoint A got key A (planner, critic) and never key B", seenA.some((k) => k.includes("sk-A-OPENAI-111")) && !seenA.some((k) => k.includes("sk-B")), `${seenA.length} calls`);
ok("endpoint B got key B (worker) and never key A", seenB.some((k) => k.includes("sk-B-ANTHROPIC-222")) && !seenB.some((k) => k.includes("sk-A")), `${seenB.length} calls`);
await E(() => window.eidola.save());
const leak = await E(() => {
  const e = window.eidola, c = e.suites.get("council").session;
  const keys = JSON.parse(localStorage.getItem("eidola/keys/1") ?? "{}");
  const rest = Object.fromEntries(Object.entries(localStorage).filter(([k]) => k !== "eidola/keys/1" && k !== "eidola/session"));
  const sess = JSON.parse(localStorage.getItem("eidola/session"));
  const dump = JSON.stringify({ tape: c.exportTape(), cache: c.exportCache(), view: c.view, prefs: e.settings.exportPrefs(), rest, workspace: sess.workspace, present: sess.present, memory: sess.memory, dump: e.session().workspace }) + document.body.innerText + document.querySelector("[data-suite]").shadowRoot.textContent;
  return { stored: Object.values(keys).length, leaked: /sk-A-OPENAI-111|sk-B-ANTHROPIC-222/.test(dump) };
});
ok("both keys are stored (in their own record)", leak.stored === 2);
ok("no key is in any tape, cache, view, workspace, export, memory, presentation, page text or other storage", !leak.leaked);
await page.click('[data-tab="replay"]'); await page.waitForTimeout(150);
await page.click("#doreplay"); await page.waitForTimeout(800);
ok("a live session replays bit-identically", /bit-identical/.test(await page.$eval("#replayout", (e) => e.textContent)));

console.log("F. the base room's own `ai` pane and the same keys");
await E(() => window.eidola.run("key sk-HEAD-KEY-333")); await page.waitForTimeout(100);
ok("`key …` writes through to the settings' profile (one place for keys)", await E(() => JSON.stringify(JSON.parse(localStorage.getItem("eidola/keys/1"))).includes("sk-HEAD-KEY-333")));
await E(() => window.eidola.save());
ok("the base session record keeps its host-secret slot (as before) and the workspace never has it", await E(() => { const s = window.eidola.session(); return s.secrets.apiKey.length > 0 && !JSON.stringify(s.workspace).includes("sk-"); }));

console.log("G. forget keys");
await page.click("#gear"); await page.waitForTimeout(200);
await page.click("#o-forget"); await page.waitForTimeout(300);
await page.click('#options-body [data-close]'); await page.waitForTimeout(100);
const after = await E(() => ({ keys: localStorage.getItem("eidola/keys/1"), sess: localStorage.getItem("eidola/session"), opts: window.eidola.present.opts.apiKey }));
ok("forget all keys empties the key record", !/sk-/.test(after.keys ?? ""), after.keys);
ok("…the head's mirror", after.opts === "");
await E(() => window.eidola.save());
ok("…and the saved session record", !/sk-(A|B|HEAD)/.test(await E(() => localStorage.getItem("eidola/session"))));
fakeA.kill(); fakeB.kill();

await E(() => window.eidola.settings.setMode("mock"));
console.log("H. reload: the suite is content, so it comes back; the ledgers come back with it");
await E(() => window.eidola.save());
await page.reload(); await page.waitForTimeout(800);
ok("after a reload the council tab is still there", await E(() => window.eidola.present.active === "council" && !!window.eidola.suites.get("council")));
ok("…its chip, doors and ledgers with it", await E(() => ["council", "task", "verdict", "tool"].every((p) => window.eidola.graph.panes[p]) && window.eidola.store.persist.memAddrs().length >= 3));
ok("…and the suite answers again without an asked-twice (reload asks nothing)", await E(() => window.eidola.suites.get("council").session.modelCalls === 0));
await page.click('[data-ex="0"]'); await page.waitForTimeout(1500);
await page.waitForFunction(() => { const s = window.eidola.suites.get("council").session; return !s.pending && !s.busy && s.tape.ticks.length > 15; }, null, { timeout: 60000 });
await page.click('[data-tab="replay"]'); await page.waitForTimeout(150);
await page.click("#doreplay"); await page.waitForTimeout(800);
const rr = await page.$eval("#replayout", (e) => e.textContent);
ok("a session that began from a reloaded room replays bit-identically (tape starts from its memory)", /bit-identical/.test(rr), rr);

console.log("H2. a reload in the middle of a turn");
await E(() => { const e = window.eidola, s = e.suites.get("council").session; s.submitTask("What is the sum of the squares of 1 to 10?"); for (let i = 0; i < 4; i++) s.step(); e.save(); });
const midState = await E(() => { const s = window.eidola.suites.get("council").session; return { state: s.view.turn.state, busy: s.busy, ticks: s.tape.ticks.length }; });
info("before the reload: " + JSON.stringify(midState));
await page.reload(); await page.waitForTimeout(1500);
const after2 = await E(() => { const s = window.eidola.suites.get("council").session; return { state: s.view.turn.state, stalled: s.stalled, pending: s.pending, busy: s.busy }; });
info("after the reload: " + JSON.stringify(after2));
ok("the turn is either finished or reported as stalled — never silently hung", after2.state === "finished" || after2.stalled === true || after2.state === "idle", JSON.stringify(after2));
await page.waitForTimeout(1200);
const after3 = await E(() => { const s = window.eidola.suites.get("council").session; return { state: s.view.turn.state, stalled: s.stalled }; });
info("a moment later: " + JSON.stringify(after3));

console.log("I. a removed or reshaped council is reported, not guessed");
await E(() => window.eidola.run("workshop council")); await page.waitForTimeout(300);
await E(() => window.eidola.run("del council")); await page.waitForTimeout(400);
await page.click('.tab[data-view="council"]'); await page.waitForTimeout(300);
ok("the council view says it is not in this workspace and offers to install it", /not in this workspace/.test(await page.$eval("#suite-missing", (e) => e.textContent)));
await E(() => window.eidola.run("undo")); await page.waitForTimeout(400);
ok("undo brings the council back (reattached by shape)", await E(() => !!window.eidola.suites.get("council") && window.eidola.suites.get("council").status().ok));

ok("no page errors", errs.length === 0, errs.slice(0, 3).join(" | "));
await b.close();
console.log(fails ? `\n${fails} FAILED` : "\nall suite checks passed");
process.exit(fails ? 1 : 0);
