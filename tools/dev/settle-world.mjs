#!/usr/bin/env node
/**
 * Settle the probe farm's world before its snapshot is taken: join as the
 * Gamemaster, make sure the Penny Dreadful module is enabled (a world made by
 * hand has every module off), and wait until the world stops changing (its
 * documents and world settings read the same for five seconds running).
 *
 *   FOUNDRY_URL=http://<box>:30000 node tools/dev/settle-world.mjs
 *
 * It refuses a world that holds a probe's leftovers (an actor of the module's
 * types, the smoke's "Host Keepsake", or its player Bob), since a snapshot of
 * it would hand them to every later run. Enabling the module is the only
 * thing it writes. Named in the ops repo's fleet/projects.tsv (settle column).
 */
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { submitJoin } from "./join.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const candidates = [process.env.PLAYWRIGHT_DIR, ROOT, resolve(ROOT, "..", "air-bladder")].filter(Boolean);
const pwRoot = candidates.find((dir) => existsSync(join(dir, "node_modules", "playwright")));
if (!pwRoot) { console.error("playwright not found: set PLAYWRIGHT_DIR or npm install playwright"); process.exit(2); }
const { chromium } = createRequire(join(pwRoot, "package.json"))("playwright");

const URL = (process.env.FOUNDRY_URL ?? "").replace(/\/$/, "");
if (!URL) { console.error("FOUNDRY_URL is required: the Foundry server to settle, e.g. FOUNDRY_URL=http://<host>:30000"); process.exit(2); }
const MODULE_ID = "penny-dreadful-module";
const TIME_SCALE = Math.max(1, Number(process.env.MB_TIME_SCALE) || 1);
const scaled = (ms) => Math.round(ms * TIME_SCALE);
const QUIET_MS = 5000;
const SETTLE_MS = 120000;
const LIMIT = scaled(SETTLE_MS + 180000);
const timer = setTimeout(() => {
  console.error(`  FAIL  settle-world exceeded ${LIMIT}ms: treating as a hang`);
  process.exit(1);
}, LIMIT);

const ready = (page) => page.waitForFunction(() => globalThis.game?.ready === true, null, { timeout: scaled(90000) });
const browser = await chromium.launch({ headless: true });
let settled = false;
try {
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await submitJoin(page, URL, null, ["Gamemaster"]);
  await ready(page);

  const before = await page.evaluate((id) => game.modules.get(id)?.active === true, MODULE_ID);
  if (!before) {
    await page.evaluate(async (id) => {
      const config = game.settings.get("core", "moduleConfiguration");
      await game.settings.set("core", "moduleConfiguration", { ...config, [id]: true });
    }, MODULE_ID);
    await page.reload({ waitUntil: "networkidle", timeout: scaled(60000) });
    await ready(page);
  }
  const active = await page.evaluate((id) => game.modules.get(id)?.active === true, MODULE_ID);
  if (!active) throw new Error(`${MODULE_ID} is still not active after enabling it and reloading`);

  const leftovers = await page.evaluate((id) => [
    ...game.actors.filter((a) => a.type.startsWith(`${id}.`) || a.name === "Host Keepsake").map((a) => `actor ${a.name}`),
    ...game.users.filter((u) => u.name === "Bob").map((u) => `user ${u.name}`),
  ], MODULE_ID);
  if (leftovers.length) throw new Error(`the world holds a probe's leftovers, so it is no baseline: ${leftovers.join(", ")}`);

  // The world's state, cheaply: how many of each document, and every world setting's value.
  const state = () => page.evaluate(() => JSON.stringify({
    docs: ["actors", "items", "journal", "scenes", "tables", "folders", "macros", "messages", "playlists", "cards", "users"]
      .map((c) => game[c]?.size ?? 0),
    settings: [...game.settings.storage.get("world")?.values?.() ?? game.settings.storage.get("world") ?? []]
      .map((s) => `${s.key}=${typeof s.value === "string" ? s.value : JSON.stringify(s.value)}`).sort(),
  }));
  const deadline = Date.now() + scaled(SETTLE_MS);
  let last = await state();
  let quietSince = Date.now();
  while (Date.now() < deadline) {
    await page.waitForTimeout(1000);
    const now = await state();
    if (now !== last) {
      last = now;
      quietSince = Date.now();
      continue;
    }
    if (Date.now() - quietSince >= QUIET_MS) {
      settled = true;
      break;
    }
  }
  const out = await page.evaluate((id) => ({
    world: game.world.id, core: game.version, system: `${game.system.id} ${game.system.version}`, module: game.modules.get(id)?.version,
  }), MODULE_ID);
  console.log(`${URL}: ${out.world} on Foundry ${out.core}, ${out.system}; ${MODULE_ID} ${out.module} `
    + `${before ? "was already enabled" : "enabled"}; ${settled ? `quiet for ${QUIET_MS / 1000} s` : `still changing after ${SETTLE_MS / 1000} s`}`);
  if (!settled) console.error("  FAIL  the world never went quiet, so this is no baseline");
  if (errors.length) console.log(`  note  console errors while settling: ${errors.slice(0, 5).join(" | ")}`);
} catch (err) {
  console.error(`  FAIL  settle-world: ${String(err?.message ?? err).split("\n")[0]}`);
  settled = false;
} finally {
  clearTimeout(timer);
  await browser.close().catch(() => {});
}
process.exit(settled ? 0 : 1);
