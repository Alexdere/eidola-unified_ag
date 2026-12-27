// v0.5 — what this round changed, driven through the UI: parking, the sky, the workbench (tape, σ diff,
// replay), focus mode, the library's wings. The Chrome builder has its own file (cx.mjs).
import { boot } from "./audit-lib.mjs";
import fs from "node:fs";
const dir = process.env.SHOTS; if (dir) fs.mkdirSync(dir, { recursive: true });
const h = await boot("dist/eidola-base-v0.5-dev.html", undefined, async (ctx) => ctx.route(/^https?:\/\//, (r) => r.abort()));
const { cmd, E, page } = h; let n = 0, f = 0;
const ok = (s, c, extra = "") => { n++; if (!c) f++; console.log(c ? "ok" : "XX", s, extra ? "— " + extra : ""); };
const hash = () => E(() => window.eidola.levels[0].engine.graphHash());
const shot = async (s) => { if (dir) await page.screenshot({ path: dir + "/" + s + ".png" }); };
await h.fresh(); if (await E(() => window.eidola.running)) await cmd("run");

// ---- parking
const tabs = await E(() => [...document.querySelectorAll("#tabs [data-view]")].map((b) => b.dataset.view));
ok("only field and workbench are offered as views", tabs.join(",") === "free,systems", tabs.join(","));
ok("the workbench tab is named workbench", /workbench/.test(await E(() => document.querySelector('#tabs [data-view="systems"]')?.textContent ?? "")));
const echoAi = await cmd("ai");
ok("ai answers with its parked note", /parked/i.test(echoAi), echoAi.slice(0, 90));
await cmd("view media"); ok("a parked view is still reachable by name", await E(() => window.eidola.present.active) === "media");
await cmd("view free");
ok("…and leaves the tab strip again when it is not active", !(await E(() => [...document.querySelectorAll("#tabs [data-view]")].map((b) => b.dataset.view))).includes("media"));
ok("docs/PARKED.md exists and names each parked thing", ["media", "inspect", "ai"].every((k) => new RegExp(k, "i").test(fs.readFileSync("../docs/PARKED.md", "utf8"))));

// ---- the sky: a UI preference, never content
await cmd("num 3"); await cmd("add"); await cmd("number1 > add1.a"); await cmd("lit add1.b 7"); await cmd("step");
const h0 = await hash();
const sky0 = await E(() => window.eidola.ui.sky);
await page.click("#skybtn"); await page.waitForTimeout(120); const sky1 = await E(() => window.eidola.ui.sky);
await page.click("#skybtn"); await page.waitForTimeout(120); const sky2 = await E(() => window.eidola.ui.sky);
ok("the sky button cycles open → folded up → folded down", [sky0, sky1, sky2].join(">") === "open>up>down", [sky0, sky1, sky2].join(">"));
ok("folded down hides the horizon", await E(() => document.getElementById("app").classList.contains("sky-down")));
await shot("v05-sky-down");
ok("folding the sky is not content: graph hash unchanged", h0 === await hash());
ok("the fold is remembered as a UI preference", JSON.parse(await E(() => localStorage.getItem("eidola/ui"))).sky === "down");
await page.reload(); await page.waitForTimeout(500);
ok("…and survives a reload", await E(() => window.eidola.ui.sky) === "down");
await cmd("sky up"); await page.waitForTimeout(100);
const g = await E(() => ({ ground: parseInt(document.getElementById("ground").style.top || "0", 10), lib: 0 }));
await cmd("library", 250);
ok("the library forces the sky open while it is up", await E(() => window.eidola.effHorizon()) > 0);
await page.keyboard.press("Escape"); await page.waitForTimeout(150);
ok("…and the fold returns after", await E(() => window.eidola.ui.sky) === "up");
await cmd("kit"); await page.waitForTimeout(300);
const feedTop = await E(() => ({ suite: parseInt(document.getElementById("suite")?.style.top || "-1", 10), ground: parseInt(document.getElementById("ground").style.top || "0", 10) }));
ok("suite views sit under the same sky as the field", feedTop.suite === feedTop.ground, JSON.stringify(feedTop));
await cmd("kit off"); await page.waitForTimeout(200);
await cmd("sky open"); await page.waitForTimeout(100);
ok("sky open restores the strip", await E(() => window.eidola.ui.sky) === "open");

// ---- the workbench: tape, σ diff, replay
await h.fresh(); if (await E(() => window.eidola.running)) await cmd("run");
await cmd("button"); await cmd("total"); await cmd("button1 > total1.x");
await cmd("workbench", 250);
ok("workbench verb opens the workbench", await E(() => window.eidola.present.active === "systems" && document.getElementById("app").classList.contains("bench")));
const hb = await hash();
for (let i = 0; i < 4; i++) { await E(() => window.eidola.fire("button1", 1)); await page.waitForTimeout(60); }
await cmd("step");
ok("the total counts the presses", await E(() => window.eidola.outValue("total1")) === 4, String(await E(() => window.eidola.outValue("total1"))));
const tl = await E(() => window.eidola.tape.length);
ok("every tick is on the tape", tl >= 5, `${tl} entries`);
ok("opening the workbench and recording the tape is not content", hb === await hash());
await page.click('#bench [data-wb="tab"][data-v="panes"]'); await page.waitForTimeout(100);
const panesTxt = await E(() => document.getElementById("bench").textContent);
ok("panes tab lists units with class, id and ports", /total1/.test(panesTxt) && /delay/.test(panesTxt) && /button1/.test(panesTxt));
await shot("v05-workbench-panes");
await page.click('#bench [data-wb="tab"][data-v="tape"]'); await page.waitForTimeout(100);
await page.click('#bench [data-wb="step"][data-v="-1"]'); await page.click('#bench [data-wb="step"][data-v="-1"]');
await page.click('#bench [data-wb="pinA"]'); await page.click('#bench [data-wb="latest"]'); await page.waitForTimeout(100);
const diff = await E(() => document.getElementById("bench").textContent);
ok("pinning A and moving shows a σ diff with the total that changed", /total1/.test(diff) && /A/.test(diff));
await page.click('#bench [data-wb="replay"]'); await page.waitForTimeout(300);
const rep = await E(() => document.getElementById("wb-replay")?.textContent ?? "");
ok("replay to this tick re-runs the journal from an anchor and every σ hash matches", /^✓/.test(rep), rep.slice(0, 100));
await shot("v05-workbench-tape");
ok("the tape is never saved with the room", !/"tape"/.test(await E(() => JSON.stringify(window.eidola.session()))));

// ---- focus mode
await h.fresh(); if (await E(() => window.eidola.running)) await cmd("run");
await cmd("text hello"); const occ = await E(() => window.eidola.focus);
const ht = await hash();
await E((o) => window.eidola.openFocusMode(o), occ); await page.waitForTimeout(150);
ok("focus mode blows a text box up into a writing place", await page.locator("#focusmode .fm-prose").isVisible());
ok("opening it is presentation", ht === await hash());
await page.fill("#focusmode .fm-edit", "a longer thought, written where there is room");
await page.keyboard.press("Control+Enter"); await page.waitForTimeout(200);
ok("Ctrl+Enter commits through the door", await E((o) => window.eidola.outValue(o), occ) === "a longer thought, written where there is room");
await shot("v05-focus-text");
await page.keyboard.press("Escape"); await page.waitForTimeout(150);
ok("Esc goes back to the field", await page.locator("#focusmode").count() === 0);
ok("the value stays after going back, and the graph did not change (a door write, not an edit)", await E((o) => window.eidola.outValue(o), occ) === "a longer thought, written where there is room" && ht === await hash());
const fmb = await page.locator(`[data-occ="${occ}"] .fmb`).count();
ok("every box has a ⤢ button", fmb === 1);

// ---- library wings
await cmd("library", 250);
const wings = await E(() => [...document.querySelectorAll("#lib .lib-wings [data-tab]")].map((b) => b.dataset.tab));
ok("the library has wings", wings.length >= 8 && ["starter", "mine", "guide", "cx-chrome"].every((w) => wings.includes(w)), wings.join(","));
ok("the all wing shows every starter card, compact", await E(() => document.querySelectorAll("#lib .lcard.sm[data-add]").length) >= 74);
await shot("v05-library-all");
await page.click('#lib [data-tab="text"]'); await page.waitForTimeout(100);
const textN = await E(() => document.querySelectorAll("#lib .lcard.sm[data-add]").length);
ok("a specialised wing narrows the shelf", textN > 0 && textN < 74, `${textN} cards`);
await page.fill("#lib-q", "upper"); await page.waitForTimeout(150);
const hits = await E(() => [...document.querySelectorAll("#lib .lcard.sm[data-add]")].map((b) => b.dataset.add));
ok("search reaches across shelves", hits.length >= 1 && hits.length < 10, hits.join(","));
await page.fill("#lib-q", "manifest"); await page.waitForTimeout(150);
ok("search finds the creator wing's units too", await E(() => document.querySelectorAll("#lib [data-cxadd]").length) >= 1);
await page.fill("#lib-q", ""); await page.waitForTimeout(100);
await page.click('#lib [data-tab="starter"]'); await page.waitForTimeout(100);
const hl = await hash();
await page.click('#lib [data-info]'); await page.waitForTimeout(150);
ok("ⓘ opens a card's detail without placing it", await page.locator("#lib .linfo").isVisible() && hl === await hash());
await shot("v05-library-info");
await page.click("#lib .linfo [data-add]"); await page.waitForTimeout(200);
ok("place it from the detail adds a box", hl !== await hash());
await cmd("library", 250); await page.click('#lib [data-tab="cx-chrome"]'); await page.waitForTimeout(100);
ok("the chrome extension wing has its own shelf", await E(() => document.querySelectorAll("#lib [data-cxadd]").length) >= 5);
await shot("v05-library-cx");
await page.keyboard.press("Escape");
ok("no page errors", h.errs.length === 0, h.errs.slice(0, 3).join(" | "));
console.log(`\nv05: ${n - f}/${n} ok`);
await h.close(); process.exit(f ? 1 : 0);
