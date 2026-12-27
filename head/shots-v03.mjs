// Screenshots of the v0.3 interactions that kit.mjs does not shoot: drag a wire, a value typed onto a port,
// editing through the glass, and paste-anything. Fixtures only. Usage: SHOTS=dir node shots-v03.mjs
import { boot } from "./audit-lib.mjs";
import { mkdirSync } from "node:fs";
const SHOTS = process.env.SHOTS || "shots-v03";
mkdirSync(SHOTS, { recursive: true });
const routes = async (ctx) => { await ctx.route(/^https?:\/\//, (r) => r.abort()); };
const h = await boot(undefined, undefined, routes);
const { cmd, page, E } = h;
const wait = (ms) => page.waitForTimeout(ms);
const shot = (n) => page.screenshot({ path: `${SHOTS}/${n}.png` });
const dot = (occ, dir, port) => page.locator(`[data-occ="${occ}"] .pd[data-pd="${dir}"]${port ? `[data-port="${port}"]` : ""}`).first();
const steps = async (k) => { for (let i = 0; i < k; i++) await cmd("step", 60); };
const stopped = async () => { if (await E(() => window.eidola.running)) await cmd("run"); };
const drag = async (from, to, hold) => {
  const a = await from.boundingBox(), b = await to.boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 });
  if (hold) await hold();
  await page.mouse.up(); await wait(150);
};
await h.fresh(); await stopped();

// 1. drag-to-wire: the wire is in the air, then it is a connection and the sum follows
await cmd("num 3"); await cmd("num 4"); await cmd("add");
await shot("20-ports-on-the-edge");
await drag(dot("number1", "out"), dot("add1", "in", "a"), () => shot("21-drag-wire-in-the-air"));
await drag(dot("number2", "out"), dot("add1", "in", "b"));
await steps(2);
await shot("22-wired-sum-7");

// 2. a value typed onto a port: no number panes on the surface
await h.fresh(); await stopped();
await cmd("add");
await dot("add1", "in", "a").click(); await wait(120);
await page.keyboard.type("5");
await shot("23-literal-typing-on-port");
await page.keyboard.press("Enter"); await wait(150);
await dot("add1", "in", "b").click(); await wait(100);
await page.keyboard.type("6"); await page.keyboard.press("Enter"); await wait(200); await steps(2);
await shot("24-literal-on-port-sum-11");

// 3. editing through the glass: open a chip's part config in place, apply, add a unit inside
await h.fresh(); await stopped();
await cmd("omnifeed", 250); await cmd("look omnifeed1", 300);
await shot("25-look-through-omnifeed");
await page.click('[data-occ="omnifeed1"] .stag[data-ecfg="t"]'); await page.click('[data-occ="omnifeed1"] .stag[data-ecfg="t"]'); await wait(150);
await shot("26-edit-config-through-glass");
await page.fill("#litin", "5"); await page.press("#litin", "Enter"); await wait(250);
await page.click('[data-occ="omnifeed1"] .thru-add'); await wait(150);
await shot("27-add-a-unit-inside-menu");
await page.click('.menu button[data-lib="show"]'); await wait(250);
await shot("28-edited-chip-new-unit-inside");

// 4. paste anything: one of each kind, laid out on the field
await h.fresh(); await stopped();
await cmd("kit");
for (const t of ["hello there", '[{"n":"a","v":1},{"n":"b","v":2}]', "name,qty\napples,3\npears,5", "42.5"]) {
  await E((t) => window.eidola.pasteAnything({ text: t }), t); await wait(200);
}
await shot("29-paste-anything");
const realErrs = h.errs.filter((x) => !/Failed to load resource/.test(x));
console.log("page errors:", realErrs.length, realErrs.join(" | "));
await h.close();
