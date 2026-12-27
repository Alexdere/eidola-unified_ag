// v0.5 — the Chrome extension builder, end to end, as a person uses it:
// open the creator view, break the extension (an API without its permission) and watch the check go red,
// fix it in the manifest, press export, catch the .zip, unzip it, and load it unpacked in a real Chromium:
// the service worker registers, the popup reads what the worker stored, the content script marks a page.
import { boot } from "./audit-lib.mjs";
import { chromium } from "playwright";
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import http from "node:http";
import { execFileSync } from "node:child_process";

let pass = 0, fail = 0; const results = [];
const ok = (c, m, extra = "") => { (c ? pass++ : fail++); results.push({ ok: !!c, m, extra }); console.log(`${c ? "✓" : "✗"} ${m}${extra ? " — " + extra : ""}`); };
const SHOT = process.env.SHOTDIR ?? "shots-v05"; fs.mkdirSync(SHOT, { recursive: true });

const A = await boot();
const { page, cmd, E } = A;
await cmd("creator chrome", 500);
const st = await E(() => { const e = window.eidola; const ps = Object.keys(e.graph.panes); return { view: e.present.active, n: ps.length, kinds: ps.map((o) => e.unitOf(o).id ?? "").join(","), bar: !!document.querySelector("#cxbar"), ck: document.querySelector("#cxbar .ck")?.textContent ?? document.querySelector("#cxbar")?.textContent ?? "" }; });
ok(st.view === "cx-chrome" && st.bar, "creator chrome opens its own view with the creator bar", `${st.n} boxes`);
const occ = await E(() => { const e = window.eidola; const f = (k) => Object.keys(e.graph.panes).find((o) => o.startsWith(k)); return { bg: Object.keys(e.graph.panes).find((o) => e.graph.panes[o].config?.path === "background.js"), man: f("cxmanifest"), ck: f("cxcheck"), bd: f("cxbundle"), ex: f("cxexport") }; });
ok(occ.bg && occ.man && occ.ck && occ.bd && occ.ex, "files, manifest, check, bundle and export are boxes on the field", JSON.stringify(occ));
const rep = () => E((o) => window.eidola.outValue(o, "report"), occ.ck);
let r = await rep();
ok(r && r.ok === true && r.files === 5, "the starter passes its check", JSON.stringify(r));
await page.screenshot({ path: `${SHOT}/v05-cx-1-scaffold.png` });

// line toggles are presentation: the graph hash does not move
const h0 = await E(() => window.eidola.graphHashNow());
await page.click('#cxbar [data-cx="lines"][data-v="manifest"]'); await page.waitForTimeout(150);
const hidden = await E(() => document.querySelectorAll("#wires .wire").length);
await page.click('#cxbar [data-cx="lines"][data-v="manifest"]'); await page.waitForTimeout(150);
const shown = await E(() => document.querySelectorAll("#wires .wire").length);
ok(hidden < shown && (await E(() => window.eidola.graphHashNow())) === h0, "manifest lines toggle is chrome: fewer wires drawn, same graph hash", `${hidden} vs ${shown} drawn`);

// break it: background.js uses chrome.alarms without declaring "alarms"
await E((o) => window.eidola.openFocusMode(o), occ.bg); await page.waitForTimeout(200);
const fmMode = await E(() => window.eidola.fm?.mode);
ok(fmMode === "filetext", "focus mode on a file box edits the file's text", fmMode);
const cur = await page.$eval("#focusmode .fm-edit", (e) => e.value);
await page.fill("#focusmode .fm-edit", cur + "\nchrome.alarms.create(\"tick\", { periodInMinutes: 1 });\n");
await page.keyboard.press("Control+Enter"); await page.waitForTimeout(250);
await page.screenshot({ path: `${SHOT}/v05-cx-2-focus-file.png` });
await page.keyboard.press("Escape"); await page.waitForTimeout(250);
r = await rep();
const bad = r?.problems?.find((p) => p.level === "error" && /alarms/.test(p.msg + p.what));
ok(r && r.ok === false && bad, "using chrome.alarms without the permission turns the check red", bad ? bad.msg : JSON.stringify(r));
const red = await E((ck) => ({ wires: document.querySelectorAll("#wires .wire.bad").length, flagged: !!document.querySelector(`[data-occ="${ck}"].flagged`), bar: document.querySelector("#cxbar")?.textContent ?? "" }), occ.ck);
ok(red.wires > 0 && red.flagged && /alarms|problem|✗/i.test(red.bar), "the wire into the check is red, the check pane is flagged, the bar says why", `${red.wires} red wire(s)`);
ok((await E(() => window.eidola.graphHashNow())) !== h0, "the file edit is content: the graph hash moved");
await page.screenshot({ path: `${SHOT}/v05-cx-3-check-red.png` });

// fix it in the manifest (config is content)
await E((o) => window.eidola.openFocusMode(o), occ.man); await page.waitForTimeout(200);
ok((await E(() => window.eidola.fm?.mode)) === "config", "focus mode on the manifest edits its declared fields as JSON");
const mj = JSON.parse(await page.$eval("#focusmode .fm-edit", (e) => e.value));
mj.permissions = [...(mj.permissions ?? []), "alarms"];
await page.fill("#focusmode .fm-edit", JSON.stringify(mj, null, 2));
await page.keyboard.press("Control+Enter"); await page.waitForTimeout(250); await page.keyboard.press("Escape"); await page.waitForTimeout(250);
r = await rep();
ok(r && r.ok === true, "declaring \"alarms\" in the manifest makes the check pass again", JSON.stringify(r?.problems ?? []));

// undo is real: back to red, redo to green
await cmd("undo", 250); const ru = await rep(); await cmd("redo", 250); const rr = await rep();
ok(ru?.ok === false && rr?.ok === true, "undo / redo walk the check red → green");

// export through the bar's button (a door press on the field's button → the export effect)
const dl = page.waitForEvent("download", { timeout: 8000 }).catch(() => null);
await page.click('#cxbar [data-cx="export"]');
const d = await dl;
ok(!!d, "pressing export makes the browser download a file", d ? d.suggestedFilename() : "no download");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "eidola-cx-"));
const zipPath = path.join(tmp, d ? d.suggestedFilename() : "x.zip");
if (d) await d.saveAs(zipPath);
const out = path.join(tmp, "ext"); fs.mkdirSync(out);
let listed = [];
try { execFileSync("python3", ["-m", "zipfile", "-e", zipPath, out]); listed = fs.readdirSync(out).sort(); } catch (e) { console.log(String(e)); }
ok(listed.join(",") === "background.js,content.js,manifest.json,options.html,popup.html,popup.js", "the zip unpacks to exactly the folder the bundle shows", listed.join(", "));
let man = {}; try { man = JSON.parse(fs.readFileSync(path.join(out, "manifest.json"), "utf8")); } catch {}
ok(man.manifest_version === 3 && man.permissions?.includes("alarms") && man.background?.service_worker === "background.js", "manifest.json is MV3 and carries the fix", JSON.stringify(man.permissions));
const bgTxt = fs.existsSync(path.join(out, "background.js")) ? fs.readFileSync(path.join(out, "background.js"), "utf8") : "";
ok(/chrome\.alarms\.create/.test(bgTxt), "background.js in the zip is the edited file");
const zb = fs.existsSync(zipPath) ? fs.readFileSync(zipPath) : Buffer.alloc(0);
await page.waitForTimeout(300);
const w2 = page.waitForEvent("download", { timeout: 6000 }).catch(() => null);
await page.click('#cxbar [data-cx="export"]').catch(() => {});
const d2 = await w2;
let same = false; if (d2) { const p2 = path.join(tmp, "again.zip"); await d2.saveAs(p2); same = Buffer.compare(zb, fs.readFileSync(p2)) === 0; }
ok(d2 && same, "a second press downloads again, and the same graph gives byte-identical zip bytes", d2 ? (same ? "byte-identical" : "differs") : "no second download");
await page.screenshot({ path: `${SHOT}/v05-cx-4-exported.png` });
ok(A.errs.length === 0, "no page errors", A.errs.slice(0, 3).join(" | "));
await A.close();

// load it unpacked in a real Chromium (Playwright's own build: branded Chrome ignores --load-extension)
let loaded = null;
try {
  const srv = http.createServer((q, s) => { s.writeHead(200, { "content-type": "text/html" }); s.end("<!doctype html><title>t</title><p>a local page</p>"); });
  await new Promise((res) => srv.listen(0, "127.0.0.1", res));
  const port = srv.address().port;
  const ud = fs.mkdtempSync(path.join(os.tmpdir(), "eidola-cx-ud-"));
  const ctx = await chromium.launchPersistentContext(ud, { channel: "chromium", headless: true, args: [`--disable-extensions-except=${out}`, `--load-extension=${out}`] });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent("serviceworker", { timeout: 10000 });
  const extId = sw.url().split("/")[2];
  ok(/background\.js$/.test(sw.url()), "Chromium loads the exported folder and registers its service worker", sw.url());
  const alarms = await sw.evaluate(() => new Promise((res) => chrome.alarms.getAll((a) => res(a.map((x) => x.name))))).catch((e) => "err " + e.message);
  ok(Array.isArray(alarms) && alarms.includes("tick"), "the edited worker ran: its alarm exists (the permission the check asked for is granted)", JSON.stringify(alarms));
  const pop = await ctx.newPage();
  await pop.goto(`chrome-extension://${extId}/popup.html`); await pop.waitForTimeout(500);
  const msg = await pop.$eval("#msg", (e) => e.textContent).catch(() => "");
  ok(/hello from the field/.test(msg), "the popup reads what the worker stored (storage permission works)", JSON.stringify(msg));
  await pop.screenshot({ path: `${SHOT}/v05-cx-5-popup.png` });
  const pg = await ctx.newPage();
  await pg.goto(`http://127.0.0.1:${port}/`); await pg.waitForTimeout(700);
  const mark = await pg.evaluate(() => document.documentElement.dataset.eidola ?? "");
  ok(mark.length > 0, "the content script runs on a matching page", JSON.stringify(mark));
  const opt = await ctx.newPage(); await opt.goto(`chrome-extension://${extId}/options.html`);
  ok((await opt.title().catch(() => "")) !== "" || (await opt.content()).length > 50, "the options page opens");
  loaded = { extId, alarms, msg, mark };
  await ctx.close(); srv.close();
} catch (e) {
  if (/Executable doesn't exist|channel/i.test(String(e))) console.log("· skip loading in Chromium: Playwright's Chromium is not installed (npx playwright install chromium)");
  else ok(false, "loading the export in Chromium", String(e).slice(0, 300));
}
fs.writeFileSync(`${SHOT}/cx-results.json`, JSON.stringify({ pass, fail, results, loaded, zip: zipPath }, null, 2));
console.log(`\ncx: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
