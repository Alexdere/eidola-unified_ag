// Small harness for driving the base head like a person: omnibar lines, clicks in values, the
// author panel. Used by buildability-audit.mjs. Everything goes through the page's own UI.
import { chromium } from "playwright";
import { launchOpts } from "./chrome.mjs";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import fs from "node:fs";

export async function boot(file = "dist/eidola-base-v0.5-dev.html", viewport = { width: 1440, height: 900 }, routes = null) {
  const b = await chromium.launch(launchOpts);
  const ctx = await b.newContext({ viewport, timezoneId: "Europe/Oslo" });
  const page = await ctx.newPage();
  if (routes) await routes(ctx);
  const errs = [];
  page.on("pageerror", (e) => errs.push("PAGE: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errs.push("C: " + m.text()); });
  await page.goto(pathToFileURL(join(process.cwd(), file)).href);
  await page.waitForTimeout(400);
  const steps = [];
  const api = {
    b, page, errs, steps,
    E: (f, a) => page.evaluate(f, a),
    /** type an omnibar line and press Enter, as a person would */
    async cmd(line, wait = 180) {
      steps.push(line);
      await page.fill("#omni", line); await page.press("#omni", "Enter"); await page.waitForTimeout(wait);
      return page.$eval("#echo", (e) => e.textContent).catch(() => "");
    },
    note(s) { steps.push("# " + s); },
    async fresh() { await page.evaluate(() => window.eidola.reset()); await page.waitForTimeout(250); steps.length = 0; },
    /** [{occ, tag, value}] for what is on this layer */
    async panes() {
      return page.evaluate(() => {
        const e = window.eidola;
        return Object.keys(e.graph.panes).map((o) => {
          const el = document.querySelector(`[data-occ="${o}"]`);
          return { occ: o, label: e.present.label[e.pathOf(o)] ?? "", tag: el?.querySelector(".tag")?.textContent ?? "", value: (el?.querySelector(".bd")?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 140) };
        });
      });
    },
    async show(title = "") {
      const ps = await api.panes();
      console.log("   · " + (title ? title + ": " : "") + ps.map((p) => `${p.occ}${p.label && p.label !== p.occ ? "(" + p.label + ")" : ""}=${p.value}`).join(" | "));
    },
    async val(occ) { return page.$eval(`[data-occ="${occ}"] .bd`, (e) => e.textContent.replace(/\s+/g, " ").trim()).catch(() => null); },
    /** click a value and type into it, as a person does */
    async typeInto(occ, text) {
      steps.push(`click the value of ${occ}, type ${JSON.stringify(text)}, Enter`);
      await page.click(`[data-occ="${occ}"] .editable`); await page.waitForTimeout(80);
      await page.keyboard.press("Control+A"); await page.keyboard.type(text); await page.keyboard.press("Enter"); await page.waitForTimeout(200);
    },
    /** the author panel, as a person uses it: `new`, `author <pane>`, set class/powers/ports/source, declare */
    async author({ cls = "pure", powers = [], ports, src, name }) {
      await api.cmd("new");
      const occ = await page.evaluate(() => window.eidola.focus);
      await api.cmd(`author ${occ}`, 300);
      steps.push(`author panel: class=${cls} powers=[${powers}] ports=${ports.map((p) => p.join(":")).join(" ")}`);
      await page.click(`#author [data-cls="${cls}"]`);
      for (const p of powers) await page.click(`#author [data-pow="${p}"]`);
      const have = await page.$$eval("#author .pedit", (e) => e.length);
      for (let i = have; i < ports.length; i++) await page.click('#author [data-addport="1"]');
      for (let i = have; i > ports.length; i--) await page.click(`#author [data-rm="${i - 1}"]`);
      for (let i = 0; i < ports.length; i++) {
        const [n, d, s] = ports[i];
        await page.fill(`#author [data-pi="${i}"][data-f="name"]`, n);
        await page.selectOption(`#author [data-pi="${i}"][data-f="dir"]`, d);
        await page.selectOption(`#author [data-pi="${i}"][data-f="shape"]`, s);
      }
      await page.fill("#a-src", src);
      await page.click('#author [data-run="1"]'); await page.waitForTimeout(300);
      const err = await page.$eval("#a-err", (e) => e.textContent).catch(() => "");
      if (name) await api.cmd(`name ${occ} ${name}`);
      return { occ, err };
    },
    /** send text through a `send` pane's field, as a person does */
    async sendText(occ, text) {
      steps.push(`type ${JSON.stringify(text)} in ${occ}'s field, Enter`);
      await page.fill(`[data-occ="${occ}"] [data-send]`, text); await page.press(`[data-occ="${occ}"] [data-send]`, "Enter"); await page.waitForTimeout(90);
    },
    async press(occ) { steps.push(`click ${occ}'s button`); await page.click(`[data-occ="${occ}"] [data-press]`); await page.waitForTimeout(90); },
    async shot(name) { const d = process.env.SHOTDIR ?? "shots-v02"; fs.mkdirSync(d, { recursive: true }); await page.screenshot({ path: `${d}/${name}.png` }); },
    async close() { await b.close(); },
  };
  return api;
}
