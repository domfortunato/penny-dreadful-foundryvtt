#!/usr/bin/env node
/**
 * Pop-out check against a running world on FOUNDRY_URL: the board's header menu
 * offers Detach beside the X; detaching moves the board into a popped-out
 * browser window with the system stylesheet; zooming in grows the popped-out
 * window with the board; a sheet and the rules journal opened from it appear in
 * the popped-out window, not behind it in the main one; closing that window from inside
 * (the way a real window close fires unload) closes the board, as its X does
 * (the board closes in both flavors since 2026-10-03), and Alt+B brings it
 * back in the main workspace. Playwright resolves as in e2e-smoke.mjs.
 *
 *   npm run dev:detach                                  (the system's world)
 *   FOUNDRY_URL=http://<box>:30000 npm run dev:detach   (either flavor)
 *
 * Either flavor: it joins as the Gamemaster, reads which one is running, opens
 * the board (Alt+B) when it is shut and, if the board has no row, adds a PC of
 * its own ("Detach Probe PC") and deletes it at the end. It prints the probe
 * farm's summary line and puts screenshots in MB_SHOTS when set.
 */
import { createRequire } from "node:module";
import { existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { submitJoin } from "./join.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const candidates = [process.env.PLAYWRIGHT_DIR, ROOT, resolve(ROOT, "..", "air-bladder")].filter(Boolean);
const pwRoot = candidates.find((dir) => existsSync(join(dir, "node_modules", "playwright")));
if (!pwRoot) { console.error("playwright not found: set PLAYWRIGHT_DIR or npm install playwright"); process.exit(2); }
const require = createRequire(join(pwRoot, "package.json"));
const { chromium } = require("playwright");
const URL = (process.env.FOUNDRY_URL ?? "http://localhost:30000").replace(/\/$/, "");
const OUT = process.env.MB_SHOTS ?? join(ROOT, "tools", "dev", "out");
mkdirSync(OUT, { recursive: true });
const TIME_SCALE = Math.max(1, Number(process.env.MB_TIME_SCALE) || 1);
let failures = 0;
let total = 0;
const check = (c, m) => { total++; if (c) console.log("  ok    " + m); else { failures++; console.log("  FAIL  " + m); } };
const summary = () => console.log(`\n${failures ? "FAIL" : "PASS"} ${total - failures}/${total} checks on ${URL} (dev:detach)`);
const browser = await chromium.launch({ headless: true });
const WATCHDOG_MS = Math.round(300000 * TIME_SCALE);
const watchdog = setTimeout(async () => {
  check(false, `dev:detach exceeded ${WATCHDOG_MS}ms: treating as a hang`);
  await browser.close().catch(() => {});
  summary();
  process.exit(1);
}, WATCHDOG_MS);
watchdog.unref();
let page = null;
let madePc = null;
try {
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await submitJoin(page, URL, null, ["The Director", "Gamemaster", "Warden"]);
  await page.waitForFunction(() => globalThis.game?.ready === true, null, { timeout: 90000 });
  await page.waitForTimeout(1500);
  // Notifications, and every framed window but the board (a host system's
  // welcome, the How To), would cover the board's buttons.
  await page.evaluate(async () => {
    document.querySelectorAll("#notifications > li").forEach((e) => e.remove());
    for (const app of [...foundry.applications.instances.values()]) {
      if (app.hasFrame && app.rendered && app.id !== "pd-scoreboard") await app.close({ animate: false }).catch(() => {});
    }
  });

  // Which flavor, and a board with at least one row to open a sheet from.
  const flavor = await page.evaluate(() => {
    const mod = game.modules.get("penny-dreadful-module");
    if (mod?.active) return { ns: mod.id, pcType: `${mod.id}.character` };
    if (game.system.id === "penny-dreadful") return { ns: "penny-dreadful", pcType: "character" };
    return null;
  });
  if (!flavor) throw new Error("neither the Penny Dreadful system nor the module is running in this world");
  console.log(`  note  flavor: ${flavor.ns}`);
  madePc = await page.evaluate(async ({ pcType }) => {
    const onBoard = game.actors.some((a) => a.type === pcType && a.system.onBoard);
    if (onBoard) return null;
    const pc = await foundry.documents.Actor.create({ name: "Detach Probe PC", type: pcType, system: { onBoard: true } });
    return pc.id;
  }, flavor);
  if (madePc) console.log("  note  added a PC of its own to the board");
  if (!(await page.evaluate(() => !!foundry.applications.instances.get("pd-scoreboard")?.rendered))) await page.keyboard.press("Alt+KeyB");
  await page.waitForSelector("#pd-scoreboard button.pd-name-btn", { timeout: 15000 });

  const controls = await page.evaluate(() => {
    const app = foundry.applications.instances.get("pd-scoreboard");
    return { toggleVisible: !document.querySelector('#pd-scoreboard button[data-action="toggleControls"]')?.classList.contains("hidden"),
      entries: [...app._headerControlButtons()].map((c) => c.action), close: !!document.querySelector('#pd-scoreboard button[data-action="close"]') };
  });
  console.log(JSON.stringify(controls));
  check(controls.toggleVisible && controls.entries.includes("detach"), "header menu offers Detach");
  check(controls.close, "the board has its X");

  // A sheet opened from the board in the main window stays there when the board pops out.
  await page.click("#pd-scoreboard button.pd-name-btn");
  await page.waitForTimeout(1000);

  // Detach through the API the menu entry calls.
  const popupPromise = ctx.waitForEvent("page", { timeout: 15000 });
  await page.evaluate(() => foundry.applications.instances.get("pd-scoreboard").detachWindow());
  const popup = await popupPromise;
  await popup.waitForLoadState("domcontentloaded");
  console.log("popup url:", popup.url());
  popup.on("pageerror", (e) => errors.push("popup: " + e.message));
  await popup.waitForSelector("#pd-scoreboard", { timeout: 20000 }).catch(() => console.log("  note  board not found in popup within 20s"));
  await popup.waitForTimeout(800);
  const inPopup = await popup.evaluate(() => ({ board: !!document.getElementById("pd-scoreboard"), rows: document.querySelectorAll("#pd-scoreboard tr.pd-row").length,
    styled: document.getElementById("pd-scoreboard") ? getComputedStyle(document.getElementById("pd-scoreboard")).backdropFilter : null, close: !!document.querySelector('#pd-scoreboard button[data-action="close"]:not([hidden])') }));
  const inMain = await page.evaluate(() => !!document.getElementById("pd-scoreboard"));
  console.log("popup:", JSON.stringify(inPopup), "main still has board:", inMain);
  check(inPopup.board && !inMain, "board moved into the popped-out window");
  const sheetStayed = await page.evaluate(() => [...foundry.applications.instances.values()]
    .some((a) => a.rendered && a.document?.documentName === "Actor" && a.element.ownerDocument === document));
  check(sheetStayed, "a sheet opened while the board was in the main window stays there");
  await page.evaluate(async () => { for (const a of [...foundry.applications.instances.values()]) if (a.rendered && a.document?.documentName === "Actor") await a.close(); });
  check(inPopup.styled && inPopup.styled !== "none", "system stylesheet applies in the popup");
  await popup.screenshot({ path: `${OUT}/detached.png` });

  // Pick a bigger size from the popup: the board must ask its window to grow. Headless
  // Chromium reports the popup's own size as the screen, which caps any resize
  // at the current size, so the screen is enlarged and resizeTo recorded.
  await page.evaluate((ns) => game.settings.set(ns, "scoreboardScale", 1), flavor.ns);
  await popup.waitForTimeout(800);
  await popup.evaluate(() => {
    for (const [k, v] of [["width", 3000], ["height", 2000], ["availWidth", 3000], ["availHeight", 2000]]) {
      Object.defineProperty(window.screen, k, { configurable: true, get: () => v });
    }
    globalThis.__pdResize = [];
    const orig = window.resizeTo.bind(window);
    window.resizeTo = (w, h) => { globalThis.__pdResize.push([w, h]); return orig(w, h); };
  });
  const small = await popup.evaluate(() => document.getElementById("pd-scoreboard").getBoundingClientRect().width);
  await popup.selectOption("#pd-scoreboard select.pd-zoom-select", "140");
  await popup.waitForTimeout(1200);
  const zoom = await popup.evaluate(() => ({ resizes: globalThis.__pdResize, style: document.getElementById("pd-scoreboard").getAttribute("style") }));
  console.log("zoom:", JSON.stringify({ small, ...zoom }));
  const widest = Math.max(0, ...zoom.resizes.map(([w]) => w));
  check(widest > small, `popped-out board asks its window to grow when zoomed in (${Math.round(small)} -> ${widest})`);
  await page.evaluate((ns) => game.settings.set(ns, "scoreboardScale", 1), flavor.ns);
  await popup.waitForTimeout(800);

  // Windows the board opens land in the board's window.
  const inPopupDoc = (docName) => popup.evaluate((d) => [...foundry.applications.instances.values()]
    .some((a) => a.rendered && a.document?.documentName === d && a.element.ownerDocument === document), docName);
  await popup.click("#pd-scoreboard button.pd-name-btn");
  await popup.waitForTimeout(1200);
  check(await inPopupDoc("Actor"), "a sheet opened from the popped-out board appears in its window");
  await popup.click('#pd-scoreboard button[data-action="openRules"]');
  await popup.waitForTimeout(1500);
  check(await inPopupDoc("JournalEntry"), "the rules opened from the popped-out board appear in its window");
  // With the journal beside it, a board redraw leaves the window's size alone.
  await popup.evaluate(() => { globalThis.__pdResize = []; });
  await page.evaluate(() => foundry.applications.instances.get("pd-scoreboard").render());
  await popup.waitForTimeout(1000);
  const resizes = await popup.evaluate(() => globalThis.__pdResize.length);
  check(resizes === 0, `a board redraw beside a journal does not resize the window (${resizes} resizes)`);
  await page.evaluate(async () => {
    for (const a of [...foundry.applications.instances.values()]) {
      if (["Actor", "JournalEntry"].includes(a.document?.documentName) && a.rendered) await a.close();
    }
  });
  await popup.waitForTimeout(500);

  // Instrument close() on the app, then close the popped-out window.
  await page.evaluate(() => { const app = foundry.applications.instances.get("pd-scoreboard"); globalThis.__pd = { closeCalls: [] }; const orig = app.close.bind(app); app.close = (o) => { globalThis.__pd.closeCalls.push(JSON.stringify(o ?? null)); return orig(o).then((r) => { globalThis.__pd.closeResolved = true; return r; }, (e) => { globalThis.__pd.closeError = String(e); throw e; }); }; });
  await popup.evaluate(() => window.close()).catch(() => {});
  await page.waitForTimeout(3500);
  const state = await page.evaluate(() => { const app = foundry.applications.instances.get("pd-scoreboard"); return { ...globalThis.__pd, rendered: app?.rendered, windowId: app?.window?.windowId ?? null, detachedWindows: foundry.applications.detached.windows.size, inMainDom: !!document.getElementById("pd-scoreboard"), instance: !!app }; });
  console.log("after popup close:", JSON.stringify(state));
  await page.waitForFunction(() => !foundry.applications.instances.get("pd-scoreboard")?.rendered && !document.getElementById("pd-scoreboard"), null, { timeout: 15000 })
    .then(() => check(true, "closing the popped-out window closes the board")).catch(() => check(false, "the board outlived its popped-out window"));
  await page.keyboard.press("Alt+KeyB");
  await page.waitForFunction(() => { const el = document.getElementById("pd-scoreboard"); const app = foundry.applications.instances.get("pd-scoreboard"); return !!el && app?.rendered && !app.window.windowId; }, null, { timeout: 15000 })
    .then(() => check(true, "Alt+B brings it back in the main window")).catch(() => check(false, "Alt+B did not bring the board back in the main window"));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/reattached.png` });
  check(errors.length === 0, `no page errors (${errors.length})`);
  for (const e of errors) console.log("   err:", e.slice(0, 200));
} catch (err) {
  const lines = String(err?.message ?? err).split("\n");
  check(false, `the probe ran to the end without throwing: ${lines[0]}`);
  // Playwright's call log (what it waited for, what was in the way) follows the first line.
  for (const l of lines.slice(1, 12)) if (l.trim()) console.log(`        ${l.trim()}`);
  if (page && !page.isClosed()) await page.screenshot({ path: join(OUT, "detach-threw.png") }).catch(() => {});
} finally {
  clearTimeout(watchdog);
  if (madePc && page && !page.isClosed()) await page.evaluate((id) => game.actors.get(id)?.delete(), madePc).catch(() => {});
  await browser.close().catch(() => {});
}
summary();
process.exit(failures ? 1 : 0);
