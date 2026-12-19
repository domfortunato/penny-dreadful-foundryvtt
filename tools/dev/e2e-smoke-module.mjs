#!/usr/bin/env node
/**
 * End-to-end smoke test for the MODULE flavor: Penny Dreadful as a mini-game
 * inside a host system's world.
 *
 *   npm run dev:smoke-module                                  (this workstation)
 *   FOUNDRY_URL=http://<box>:30000 npm run dev:smoke-module   (the probe farm)
 *
 * On the local Foundry (FOUNDRY_URL unset or localhost; FOUNDRY_DATA names the
 * data folder for the module junction, default C:/Users/domin/foundry/data)
 * the script owns its own preconditions: it junctions this repo into
 * Data/modules/penny-dreadful-module if missing, shuts down whatever world is
 * running (via game.shutDown() as the GM), creates the host world
 * "pd-module-host" (system air-bladder) if missing, launches it, and enables
 * the module in it. At the end it launches penny-dreadful-dev again, so the
 * ordinary dev:smoke finds the world it expects.
 *
 * Anywhere else (a probe farm box, which serves a prepared world with Base
 * Knavery as its host) it touches no server state: the world must already be
 * up, and its id must end in "-probe". This smoke deletes every mini-game
 * actor and message in the world it joins, so it refuses any other world.
 * It leaves the module enabled for whatever runs next, prints the farm's
 * summary line ("PASS n/m checks on <url> (dev:smoke-module)"), scales its
 * watchdog by MB_TIME_SCALE and puts screenshots in MB_SHOTS when set.
 *
 * What it proves (the guest-manners contract): the actor sub-types register
 * namespaced beside the host's; the board does NOT open until the Director's
 * mini-game toggle goes on, then opens on every client and closes everywhere
 * when it goes off; the module's board is an ordinary closable window and
 * Alt+B brings it back; Start/End live in the board's ⋮ menu (Director
 * only) and ending asks first; the coin starts a stopped game for the
 * Director and otherwise brings the board back — it never ends one; no character is
 * auto-created while the game is off, and starting it gives the connected
 * player one; our new actors are filed in a "Penny Dreadful" folder, made
 * when the first one needs it, and a host actor never is (the run starts
 * with no folder); the How To opens for the Director at startup and for a player
 * only once the game opens their board; a PC added from the board carries
 * the namespaced type, takes a DL and flips from the chat card; the one-shot
 * reset deletes only the mini-game's own actors and messages — the host's
 * actor and chat message survive — and makes the connected player a fresh
 * PC (the game is running); the rules journal opens
 * from its own pack with the pd-journal styling (the content flag read); the
 * host's GM role label and account name are never touched; and disabling the
 * module leaves the world loadable.
 *
 * Playwright is resolved like e2e-smoke.mjs: PLAYWRIGHT_DIR, this repo,
 * ../air-bladder. Screenshots land in tools/dev/out/.
 */
import { createRequire } from "node:module";
import { existsSync, mkdirSync, symlinkSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { submitJoin } from "./join.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const candidates = [process.env.PLAYWRIGHT_DIR, ROOT, resolve(ROOT, "..", "air-bladder")].filter(Boolean);
const pwRoot = candidates.find((dir) => existsSync(join(dir, "node_modules", "playwright")));
if (!pwRoot) {
  console.error("playwright not found: set PLAYWRIGHT_DIR to a folder whose node_modules has it, or npm install playwright");
  process.exit(2);
}
const require = createRequire(join(pwRoot, "package.json"));
const { chromium } = require("playwright");

const URL = (process.env.FOUNDRY_URL ?? "http://localhost:30000").replace(/\/$/, "");
// The workstation's own Foundry, where the script may set up its world.
const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(URL);
const DATA = process.env.FOUNDRY_DATA ?? "C:/Users/domin/foundry/data";
const MODULE_ID = "penny-dreadful-module";
const HOST_WORLD = "pd-module-host";
const LOCAL_HOST_SYSTEM = "air-bladder";
const DEV_WORLD = "penny-dreadful-dev";
const isProbeWorld = (world) => world === HOST_WORLD || /-probe$/.test(world ?? "");
const OUT = process.env.MB_SHOTS ?? join(ROOT, "tools", "dev", "out");
mkdirSync(OUT, { recursive: true });
const VIEWPORT = { width: 1600, height: 1000 };
const TIME_SCALE = Math.max(1, Number(process.env.MB_TIME_SCALE) || 1);
let failures = 0;
let total = 0;
const ok = (m) => { total++; console.log(`  ok    ${m}`); };
const fail = (m) => { total++; failures++; console.log(`  FAIL  ${m}`); };
const check = (cond, m) => (cond ? ok(m) : fail(m));
const note = (m) => console.log(`  note  ${m}`);
const summary = () => console.log(`\n${failures ? "FAIL" : "PASS"} ${total - failures}/${total} checks on ${URL} (dev:smoke-module)`);

/* ------------------------------------------------- server-side plumbing */

const status = async () => (await fetch(`${URL}/api/status`)).json();

const setupPost = async (route, body) => {
  const r = await fetch(`${URL}/${route}`, {
    method: "POST",
    // 14.368 refuses a POST whose Origin is missing or foreign.
    headers: { "Content-Type": "application/json", Origin: new globalThis.URL(URL).origin },
    body: JSON.stringify(body),
    redirect: "manual",
  });
  let json = null;
  try { json = await r.json(); } catch { /* redirects have no body */ }
  return { status: r.status, json };
};

const waitFor = async (test, ms, what) => {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (await test().catch(() => false)) return true;
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error(`timed out waiting for ${what}`);
};

/* ------------------------------------------------- client-side plumbing */

function watchErrors(page, label) {
  const errors = [];
  const ignore = [
    /requires a screen resolution/i, /hardware acceleration/i, /WebGL/i, /THREE\./,
    // EXPECTED whenever the world loads with the module disabled and one of
    // its actors left behind: core preserves the document by marking it
    // invalid for the session, with one loud console error per document.
    // Stage 8 asserts the preservation; stage 1 may meet it on a rerun.
    /is not a valid type for the Actor Document class/,
  ];
  const ignored = (t) => ignore.some((re) => re.test(t));
  // Said where it happens, with the stack when an Error was logged: the
  // summary at the end cannot tell which step caused it.
  page.on("console", async (m) => {
    if (m.type() !== "error" || ignored(m.text())) return;
    errors.push(`[${label}] ${m.text()}`);
    let stack = "";
    for (const a of m.args()) stack += await a.evaluate((v) => (v instanceof Error ? v.stack : "")).catch(() => "");
    console.log(`  error [${label}] ${m.text()}${stack ? `\n${stack.split("\n").slice(0, 8).join("\n")}` : ""}`);
  });
  page.on("pageerror", (e) => { const t = `[${label}] pageerror: ${e.message}`; if (!ignored(t)) errors.push(t); });
  return errors;
}

async function dismissChrome(page) {
  const decline = page.getByRole("button", { name: /Decline Sharing/i });
  if (await decline.count()) await decline.first().click().catch(() => {});
  await page.evaluate(async () => {
    try { for (const t of globalThis.game?.tours?.contents ?? []) if (t.status === "in-progress") t.exit(); } catch {}
    document.querySelectorAll(".tour-overlay, .tour.active").forEach((e) => e.remove());
    try { ui.notifications?.clear?.(); } catch {}
    document.querySelectorAll("#notifications > li").forEach((e) => e.remove());
    // A host system's framed windows (Air Bladder's welcome, say) cover the
    // board; ours (ids pd-*) stay, the checks read them.
    for (const app of [...(globalThis.foundry?.applications?.instances?.values() ?? [])]) {
      if (app.hasFrame && app.rendered && !String(app.id).startsWith("pd-")) await app.close({ animate: false }).catch(() => {});
    }
  }).catch(() => {});
}

async function joinAs(page, name, gmNames = ["Warden", "Gamemaster"]) {
  const picked = await submitJoin(page, URL, name, gmNames);
  await page.waitForFunction(() => globalThis.game?.ready === true, null, { timeout: 90000 });
  await dismissChrome(page);
  return picked;
}

const boardRendered = (page) => page.evaluate(() => !!foundry.applications.instances.get("pd-scoreboard")?.rendered);

/** Drive the newest DialogV2 by DOM: actionability races with its animation. */
const clickDialogButton = async (page, action) => {
  await page.waitForFunction(() => document.querySelectorAll(".pd-dialog").length > 0, null, { timeout: 10000 });
  await page.evaluate((action) => {
    const d = [...document.querySelectorAll(".pd-dialog")].pop();
    d.querySelector(`button[data-action="${action}"]`)?.click();
  }, action);
};

const browser = await chromium.launch({ headless: true });
// 600s, not the system smoke's 360: this run launches two worlds and reloads
// the client twice on top of the checks themselves.
const WATCHDOG_MS = Math.round(600000 * TIME_SCALE);
const watchdog = setTimeout(async () => {
  fail(`dev:smoke-module exceeded ${WATCHDOG_MS}ms: treating as a hang`);
  await browser.close().catch(() => {});
  summary();
  process.exit(1);
}, WATCHDOG_MS);
watchdog.unref();

try {
  /* ------------------------------------------ stage 0: world and module */
  console.log("Stage 0: the host world");

  let st = await status();
  if (!LOCAL) {
    // A farm box: the world is the box's, prepared and already up.
    if (!st.active || !isProbeWorld(st.world)) {
      throw new Error(`${URL} serves ${st.active ? `the world "${st.world}"` : "no world"}. This smoke deletes every mini-game actor and message `
        + "in the world it joins, so away from the local Foundry it runs only in a world already up whose id ends in -probe");
    }
  } else {
    const junction = join(DATA, "Data", "modules", MODULE_ID);
    if (!existsSync(junction)) {
      symlinkSync(ROOT, junction, "junction");
      note(`junctioned ${junction} -> ${ROOT}`);
    }
  }
  if (LOCAL && st.active && st.world !== HOST_WORLD) {
    // Whatever world is up, its first user is a GM with no password here.
    note(`shutting down the running world via its GM`);
    const ctx = await browser.newContext({ viewport: VIEWPORT });
    const page = await ctx.newPage();
    await joinAs(page, null, ["The Director", "Warden", "Gamemaster"]);
    // Fire, never await: with another user connected (Dom testing, say)
    // game.shutDown() pops a confirm, so answer it a beat later.
    await page.evaluate(() => { game.shutDown(); }).catch(() => {});
    await page.waitForTimeout(1500);
    await page.evaluate(() => {
      document.querySelector('.application.dialog button[data-action="yes"]')?.click();
    }).catch(() => {});
    await ctx.close();
    await waitFor(async () => !(await status()).active, 60000, "the server to return to setup");
    st = await status();
  }
  if (LOCAL && !st.active) {
    const created = await setupPost("create", { action: "createWorld", id: HOST_WORLD, title: "PD Module Host", system: LOCAL_HOST_SYSTEM });
    if (created.json?.error && !/already exists/i.test(created.json.error)) {
      throw new Error(`createWorld failed: ${created.json.error}`);
    }
    note(created.json?.error ? `world ${HOST_WORLD} already exists` : `world ${HOST_WORLD} created`);
    await setupPost("setup", { action: "launchWorld", world: HOST_WORLD });
    await waitFor(async () => (await status()).active, 90000, `${HOST_WORLD} to launch`);
  }
  const world = (await status()).world;
  check(isProbeWorld(world), `the host world ${world} is up`);

  /* ------------------------------------------------ stage 1: GM joins */
  const gmCtx = await browser.newContext({ viewport: VIEWPORT });
  const gm = await gmCtx.newPage();
  const gmErrors = watchErrors(gm, "GM");
  const gmName = await joinAs(gm, null);
  console.log(`\nStage 1: joined "${gmName}" in ${world}`);

  const enabled = await gm.evaluate((id) => game.modules.get(id)?.active === true, MODULE_ID);
  if (!enabled) {
    await gm.evaluate(async (id) => {
      const cfg = { ...game.settings.get("core", "moduleConfiguration"), [id]: true };
      await game.settings.set("core", "moduleConfiguration", cfg);
    }, MODULE_ID);
    await gm.reload({ waitUntil: "networkidle" });
    await gm.waitForFunction(() => globalThis.game?.ready === true, null, { timeout: 90000 });
    await dismissChrome(gm);
    note("module enabled in the host world (reloaded)");
  }
  check(await gm.evaluate((id) => game.modules.get(id)?.active === true, MODULE_ID), "the module is active");

  // The Director sees the module's own How To at startup (re-armed first: a
  // crashed run may have left this user's "Show next time" off).
  if (!(await gm.evaluate((id) => game.settings.get(id, "showHowTo"), MODULE_ID))) {
    await gm.evaluate((id) => game.settings.set(id, "showHowTo", true), MODULE_ID);
    await gm.reload({ waitUntil: "networkidle" });
    await gm.waitForFunction(() => globalThis.game?.ready === true, null, { timeout: 90000 });
    await dismissChrome(gm);
  }
  await gm.waitForFunction(() => !!foundry.applications.instances.get("pd-how-to")?.rendered, null, { timeout: 10000 })
    .then(() => ok("the How To opened at startup for the Director")).catch(() => fail("the How To opened at startup for the Director"));
  const guide = await gm.evaluate(() => {
    // Whitespace folded: the markdown wraps a label, and marked keeps the newline.
    const text = (document.querySelector("#pd-how-to .pd-how-to-body")?.textContent ?? "").replace(/\s+/g, " ");
    const labels = ["PENNYDREADFUL.Board.MiniGameStart", "PENNYDREADFUL.Board.MiniGameEnd", "PENNYDREADFUL.Settings.MiniGame.label"].map((k) => game.i18n.localize(k));
    return {
      headings: [...document.querySelectorAll("#pd-how-to .pd-how-to-body h2")].map((h) => h.textContent.trim()),
      unnamed: labels.filter((l) => !text.includes(l)),
    };
  });
  check(guide.headings.includes("For the Director") && guide.headings.includes("For Players") && !guide.unnamed.length,
    `the module's own How To names Start, End and the setting exactly as the UI does (${guide.headings.join(" / ")}${guide.unnamed.length ? `; missing: ${guide.unnamed.join(" | ")}` : ""})`);
  await gm.evaluate(() => document.querySelector("#pd-how-to .pd-how-to-close")?.click());

  // Deterministic start: a previous run leaves the toggle on, a benched NPC,
  // keepsakes and Bob behind. Bob may stay; the rest goes. Auto-create is
  // pinned to its new default, ON (it acts only while the game runs).
  await gm.evaluate(async (id) => {
    await game.settings.set(id, "miniGameActive", false);
    await game.settings.set(id, "autoCreateCharacters", true);
    const actors = game.actors
      .filter((a) => a.type.startsWith(`${id}.`) || a.name === "Host Keepsake")
      .map((a) => a.id);
    if (actors.length) await foundry.documents.Actor.deleteDocuments(actors);
    const msgs = game.messages.filter((m) => !!m.flags?.[id] || /host campaign was here/.test(m.content)).map((m) => m.id);
    if (msgs.length) await foundry.documents.ChatMessage.deleteDocuments(msgs);
    // No actors folder either, so every run proves it is made when needed.
    const folders = game.folders.filter((f) => f.type === "Actor" && (f.flags?.[id]?.actorFolder || (!f.folder && f.name === "Penny Dreadful")));
    if (folders.length) await foundry.documents.Folder.deleteDocuments(folders.map((f) => f.id));
    // An active scene, so the canvas is ready and the coin is live (scene
    // controls do nothing without one). The world's scenes once vanished
    // between runs, and every coin step went dead with them.
    if (!game.scenes.active) {
      const scene = game.scenes.getName("Smoke Host Scene")
        ?? await foundry.documents.Scene.create({ name: "Smoke Host Scene" });
      await scene.activate();
    }
  }, MODULE_ID);
  await gm.waitForFunction(() => canvas.ready, null, { timeout: 30000 })
    .catch(() => note("the canvas did not come up; the coin steps will be skipped"));
  await gm.waitForTimeout(1000);

  /* ---------------------------------------- stage 2: a guest, unpacked */
  console.log("\nStage 2: namespaced types, dormant board");
  const s2 = await gm.evaluate((id) => ({
    system: game.system.id,
    types: game.documentTypes.Actor.filter((t) => t.startsWith(id)),
    models: Object.keys(CONFIG.Actor.dataModels).filter((t) => t.startsWith(id)),
    hostModels: Object.keys(CONFIG.Actor.dataModels).filter((t) => !t.startsWith(id) && t !== "base").length,
    pcLabel: game.i18n.localize(`TYPES.Actor.${id}.character`),
    boardOpen: !!foundry.applications.instances.get("pd-scoreboard")?.rendered,
    autoCreateDefault: game.settings.settings.get(`${id}.autoCreateCharacters`)?.default,
    miniGame: game.settings.get(id, "miniGameActive"),
    gmLabel: game.i18n.localize("USER.RoleGamemaster"),
    pack: !!game.packs.get(`${id}.rules`),
    packSize: game.packs.get(`${id}.rules`)?.index.size ?? 0,
    howToJournal: !!game.packs.get(`${id}.rules`)?.index.find((e) => e.name === "Scoreboard Instructions"),
  }), MODULE_ID);
  check(!!s2.system && s2.system !== "penny-dreadful" && (!LOCAL || s2.system === LOCAL_HOST_SYSTEM), `the host system is ${s2.system}`);
  check(s2.types.length === 2 && s2.models.length === 2, `both sub-types registered namespaced (${s2.types.join(", ")})`);
  check(s2.hostModels > 0, `the host's own data models survive the merge (${s2.hostModels} of them)`);
  check(s2.pcLabel === "Character (Penny Dreadful)", `the PC type label localizes (${s2.pcLabel})`);
  check(s2.boardOpen === false, "the board stays closed while the mini-game is off");
  check(s2.autoCreateDefault === true, "auto-create defaults ON in the module (it acts only while the game runs)");
  check(s2.miniGame === false, "the mini-game toggle starts off");
  check(s2.gmLabel !== "The Director", `the host's GM role label is untouched (${s2.gmLabel})`);
  check(s2.pack && s2.packSize === 3 && s2.howToJournal,
    `the rules pack is ${MODULE_ID}.rules with ${s2.packSize} entries, the How To among them`);

  // The host's own furniture, which the one-shot must not touch.
  const hostBaseline = await gm.evaluate(async (id) => {
    const hostType = game.documentTypes.Actor.find((t) => t !== "base" && !t.startsWith(id));
    const actor = await foundry.documents.Actor.create({ name: "Host Keepsake", type: hostType });
    const msg = await foundry.documents.ChatMessage.create({ content: "The host campaign was here." });
    // Where the host filed it, if anywhere: Base Knavery 1.0 puts a new
    // character in its Party folder (KnaveryActor._preCreate), 0.4 left it at
    // the root. Ours is only never to move it.
    return { hostType, actorId: actor.id, msgId: msg.id, folder: actor.folder?.id ?? null };
  }, MODULE_ID);
  ok(`host keepsakes created (a "${hostBaseline.hostType}" actor and a chat message)`);

  // Dom (2026-10-03): our new PCs and NPCs go in a "Penny Dreadful" folder,
  // never the root. With no folder yet, the actor's creator makes it and
  // moves the actor in; a host actor is never filed.
  const filing = await gm.evaluate(async ({ id, hostActorId }) => {
    const before = game.folders.filter((f) => f.type === "Actor" && f.flags?.[id]?.actorFolder).length;
    const npc = await foundry.documents.Actor.create({ name: "Smoke Filed", type: `${id}.npc` });
    const deadline = Date.now() + 8000;
    while (!npc.folder && Date.now() < deadline) await new Promise((r) => setTimeout(r, 100));
    const folder = npc.folder;
    const result = {
      before,
      name: folder?.name ?? null,
      flagged: !!folder?.flags?.[id]?.actorFolder,
      topLevel: !!folder && !folder.folder,
      folders: game.folders.filter((f) => f.type === "Actor" && f.flags?.[id]?.actorFolder).length,
      ours: folder?.id ?? null,
      hostFolder: game.actors.get(hostActorId)?.folder?.id ?? null,
    };
    await npc.delete();
    return result;
  }, { id: MODULE_ID, hostActorId: hostBaseline.actorId });
  check(filing.before === 0 && filing.name === "Penny Dreadful" && filing.flagged && filing.topLevel && filing.folders === 1,
    `with no folder yet, our first NPC made one "Penny Dreadful" folder and moved in (${JSON.stringify(filing)})`);
  check(filing.hostFolder === hostBaseline.folder && (filing.ours === null || filing.hostFolder !== filing.ours),
    `the host's actor stays where the host put it (${hostBaseline.folder ?? "the root"}), never in ours`);

  // Dom's rule — a character's name is at most 25 characters — holds for
  // OUR types, and a guest never trims a host actor's name.
  const nameCap = await gm.evaluate(async ({ id, hostType }) => {
    const long = "Bartholomew Montgomery-Smythe"; // 29
    const npc = await foundry.documents.Actor.create({ name: long, type: `${id}.npc` });
    const ours = npc.name;
    const token = npc.prototypeToken.name;
    await npc.update({ name: `${long} the Third` });
    const renamed = npc.name;
    const host = await foundry.documents.Actor.create({ name: long, type: hostType });
    const hosts = host.name;
    await foundry.documents.Actor.deleteDocuments([npc.id, host.id]);
    return { ours, token, renamed, hosts };
  }, { id: MODULE_ID, hostType: hostBaseline.hostType });
  check(nameCap.ours === "Bartholomew Montgomery-Sm" && nameCap.renamed === "Bartholomew Montgomery-Sm",
    `our characters' names are cut to 25 on create and rename (${nameCap.ours} / ${nameCap.renamed})`);
  check(nameCap.token === "Bartholomew Montgomery-Sm", `the prototype token's name is cut with it (${nameCap.token})`);
  check(nameCap.hosts === "Bartholomew Montgomery-Smythe", `a host actor keeps its full name (${nameCap.hosts})`);

  // Guest manners (seventh review): the host's own type labels survive our
  // lang file, and the mini-game switch is reachable without a canvas.
  // Each host type's label as shown, against the host's own English file.
  const manners = await gm.evaluate(async (id) => {
    const files = [];
    for (const l of game.system.languages.filter((l) => l.lang === "en")) {
      const path = l.path.startsWith("systems/") ? l.path : `systems/${game.system.id}/${l.path}`;
      try { files.push(await (await fetch(path)).json()); } catch { /* unreadable: nothing to compare */ }
    }
    const labels = game.documentTypes.Actor.filter((t) => t !== "base" && !t.startsWith(id)).map((t) => {
      const key = `TYPES.Actor.${t}`;
      const own = files.map((f) => f[key] ?? foundry.utils.getProperty(f, key)).find((v) => typeof v === "string") ?? null;
      return { type: t, shown: game.i18n.localize(key), own };
    });
    return { labels, settingShown: game.settings.settings.get(`${id}.miniGameActive`)?.config === true };
  }, MODULE_ID);
  const compared = manners.labels.filter((l) => l.own !== null);
  if (compared.length) {
    check(compared.every((l) => l.shown === l.own),
      `the host's own actor type labels are untouched (${compared.map((l) => `${l.type}: ${l.shown}`).join(", ")})`);
  } else note(`the host's English file names none of its actor types (${manners.labels.map((l) => l.type).join(", ")}); nothing to compare`);
  check(manners.settingShown, "the mini-game switch is in Configure Settings (the coin is dead without a canvas)");

  await gm.evaluate(async () => {
    if (!game.users.getName("Bob")) await foundry.documents.User.create({ name: "Bob", role: 1 });
  });

  /* --------------------------------------------- stage 3: player joins */
  const bobCtx = await browser.newContext({ viewport: VIEWPORT });
  const bob = await bobCtx.newPage();
  const bobErrors = watchErrors(bob, "Bob");
  await joinAs(bob, "Bob");
  console.log("\nStage 3: Bob joins; nothing is seeded for him");
  await gm.waitForTimeout(2000);
  check(await gm.evaluate((id) => !game.actors.find((a) => a.type === `${id}.character`), MODULE_ID),
    "no character was auto-created for the connecting player while the game is off");
  check(!(await bob.evaluate(() => !!foundry.applications.instances.get("pd-how-to")?.rendered)),
    "a player is shown no How To while no game runs");
  // Arm Bob's own "Show next time" (a per-user setting only he can write),
  // so the start below shows him the How To.
  await bob.evaluate((id) => game.settings.set(id, "showHowTo", true), MODULE_ID);

  // The Director's ⋮ header menu, by real clicks: open it, click the entry.
  const menuEntries = async (page) => {
    await dismissChrome(page);
    await page.click('#pd-scoreboard .header-control[data-action="toggleControls"]');
    await page.waitForSelector("#context-menu .context-item", { timeout: 5000 });
    return page.$$eval("#context-menu .context-item", (els) => els.map((e) => e.textContent.trim()));
  };
  const clickMenu = (page, label) => page.click(`#context-menu .context-item:has-text("${label}")`);
  const dialogButton = (page, action) => page.evaluate((a) => {
    [...document.querySelectorAll(".pd-dialog")].pop()?.querySelector(`button[data-action="${a}"]`)?.click();
  }, action);
  const gameOn = (id) => gm.evaluate((m) => game.settings.get(m, "miniGameActive"), id);

  /* ------------------------------------------------ stage 4: the toggle */
  console.log("\nStage 4: the mini-game toggle");
  const tool = await gm.evaluate(() => ui.controls?.controls?.tokens?.tools?.pdScoreboard ?? null);
  if (tool) {
    check(tool.button === true && !tool.toggle && tool.title === "PENNYDREADFUL.Controls.MiniGame",
      `with the game off, the Director's coin is a button that offers to start it (${tool.title})`);
  } else note("no scene controls without a canvas; the game is started from the board, as a Director would");

  // No canvas needed: Alt+B opens the Director's own board while the game is
  // off, and the board's ⋮ menu starts the game for everyone. No toolbar
  // power button any more (Dom: too prominent).
  await gm.keyboard.press("Alt+KeyB");
  await gm.waitForFunction(() => !!foundry.applications.instances.get("pd-scoreboard")?.rendered, null, { timeout: 10000 })
    .then(() => ok("with the game off, Alt+B opens the Director's own board")).catch(() => fail("with the game off, Alt+B opens the Director's own board"));
  check(!(await gm.evaluate(() => !!document.querySelector('#pd-scoreboard [data-action="toggleMiniGame"]'))),
    "the board's toolbar carries no power button");
  check(!(await boardRendered(bob)), "Bob's board stays shut until the game starts");
  // The clapperboard works with the game off too, but makes no fresh PCs
  // then (ensureCharacterFor waits for the game), so its confirm must not
  // promise them. Cancel: nothing is reset here.
  await gm.evaluate(() => document.querySelector('#pd-scoreboard button[data-action="newOneShot"]').click());
  await gm.waitForFunction(() => !!document.querySelector('.pd-dialog button[data-action="no"]'), null, { timeout: 10000 }).catch(() => {});
  const offResetText = await gm.evaluate(() => [...document.querySelectorAll(".pd-dialog")].pop()?.querySelector(".window-content")?.textContent ?? "");
  const recreate = await gm.evaluate(() => game.i18n.localize("PENNYDREADFUL.Dialog.OneShotRecreate"));
  check(/host campaign/.test(offResetText) && !offResetText.includes(recreate),
    `with the game off, the reset confirm promises no fresh PCs (${offResetText.replace(/\s+/g, " ").trim().slice(0, 120)})`);
  await dialogButton(gm, "no");
  await gm.waitForTimeout(300);
  const offMenu = await menuEntries(gm);
  check(offMenu.includes("Start the Penny Dreadful Mini-Game"), `the ⋮ menu offers Start (${offMenu.join(" / ")})`);
  await clickMenu(gm, "Start the Penny Dreadful Mini-Game");
  await gm.waitForFunction((id) => game.settings.get(id, "miniGameActive") === true, MODULE_ID, { timeout: 10000 })
    .then(() => ok("Start from the ⋮ menu started the mini-game, no confirm")).catch(() => fail("Start from the ⋮ menu started the mini-game, no confirm"));
  await gm.waitForFunction(() => !!foundry.applications.instances.get("pd-scoreboard")?.rendered, null, { timeout: 10000 })
    .then(() => ok("toggle on: the board is open for the Director")).catch(() => fail("toggle on: the board is open for the Director"));
  await bob.waitForFunction(() => !!foundry.applications.instances.get("pd-scoreboard")?.rendered, null, { timeout: 10000 })
    .then(() => ok("toggle on: the board opened for Bob")).catch(() => fail("toggle on: the board opened for Bob"));
  await bob.waitForFunction(() => !!foundry.applications.instances.get("pd-how-to")?.rendered, null, { timeout: 10000 })
    .then(() => ok("Bob sees the How To the first time the game opens his board")).catch(() => fail("Bob sees the How To the first time the game opens his board"));
  await bob.evaluate(() => document.querySelector("#pd-how-to .pd-how-to-close")?.click());
  await gm.waitForFunction((id) => {
    const bob = game.users.getName("Bob");
    return game.actors.some((a) => a.type === `${id}.character` && a.ownership[bob.id] === CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER);
  }, MODULE_ID, { timeout: 15000 })
    .then(() => ok("starting the game gave the connected player Bob a PC")).catch(() => fail("starting the game gave the connected player Bob a PC"));
  check(await gm.evaluate((id) => {
    const bob = game.users.getName("Bob");
    const pc = game.actors.find((a) => a.type === `${id}.character` && a.ownership[bob.id] === CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER);
    return !!pc?.folder?.flags?.[id]?.actorFolder;
  }, MODULE_ID), "…in the Penny Dreadful folder");
  const toolOn = await gm.evaluate(() => ui.controls?.controls?.tokens?.tools?.pdScoreboard?.title ?? null);
  if (toolOn !== null) check(toolOn === "PENNYDREADFUL.Controls.ScoreboardModule", `with the game on, the coin offers the board, not an end (${toolOn})`);
  const bobEntries = await bob.evaluate(() => (foundry.applications.instances.get("pd-scoreboard")?._getHeaderControls() ?? []).map((c) => c.label));
  check(!bobEntries.some((l) => /MiniGame/.test(l)), `a player's ⋮ menu has no Start/End (${bobEntries.join(" / ")})`);

  const closeX = await gm.evaluate(() => {
    const x = document.getElementById("pd-scoreboard")?.querySelector('.header-control[data-action="close"]');
    if (!x) return null;
    const r = x.getBoundingClientRect();
    return { display: getComputedStyle(x).display, width: r.width, height: r.height };
  });
  check(closeX && closeX.display !== "none" && closeX.width > 0 && closeX.height > 0,
    `the module's board shows its close button (${JSON.stringify(closeX)})`);
  await bob.evaluate(() => foundry.applications.instances.get("pd-scoreboard").close());
  await bob.waitForTimeout(500);
  check(!(await boardRendered(bob)), "Bob can close his board");
  check(await boardRendered(gm), "the Director's board stays open");
  await bob.keyboard.press("Alt+KeyB");
  await bob.waitForFunction(() => !!foundry.applications.instances.get("pd-scoreboard")?.rendered, null, { timeout: 5000 })
    .then(() => ok("Alt+B brings Bob's board back")).catch(() => fail("Alt+B brings Bob's board back"));

  // Ending asks first. Cancel changes nothing; End closes every board.
  const onMenu = await menuEntries(gm);
  check(onMenu.includes("End the Penny Dreadful Mini-Game"), `with the game on, the ⋮ menu offers End (${onMenu.join(" / ")})`);
  await clickMenu(gm, "End the Penny Dreadful Mini-Game");
  await gm.waitForFunction(() => !!document.querySelector('.pd-dialog button[data-action="no"]'), null, { timeout: 5000 })
    .then(() => ok("End asks first")).catch(() => fail("End asks first"));
  const endBody = await gm.evaluate(() => [...document.querySelectorAll(".pd-dialog")].pop()?.querySelector(".window-content")?.textContent ?? "");
  check(/will close/.test(endBody) && /Nothing is deleted/.test(endBody), `the end confirm says what will happen (${endBody.replace(/\s+/g, " ").trim().slice(0, 90)})`);
  await dialogButton(gm, "no");
  await gm.waitForTimeout(800);
  check((await gameOn(MODULE_ID)) === true && (await boardRendered(bob)), "Cancel keeps the game on and Bob's board open");
  check(await gm.evaluate(() => /still running/.test(document.querySelector("#notifications")?.textContent ?? "")),
    "a cancelled End says the game is still running");
  await menuEntries(gm);
  await clickMenu(gm, "End the Penny Dreadful Mini-Game");
  await gm.waitForFunction(() => !!document.querySelector('.pd-dialog button[data-action="yes"]'), null, { timeout: 5000 });
  await dialogButton(gm, "yes");
  await gm.waitForFunction(() => !foundry.applications.instances.get("pd-scoreboard")?.rendered, null, { timeout: 10000 })
    .then(() => ok("End: the board closed for the Director")).catch(() => fail("End: the board closed for the Director"));
  await bob.waitForFunction(() => !foundry.applications.instances.get("pd-scoreboard")?.rendered, null, { timeout: 10000 })
    .then(() => ok("End: the board closed for Bob")).catch(() => fail("End: the board closed for Bob"));
  // Restart with the coin where there is one: with the game off, the
  // Director's coin STARTS it — one click, no confirm.
  // The coin only works with a ready canvas (scene-controls.mjs:593).
  const coinLive = () => gm.evaluate(() => canvas.ready && !!document.querySelector('#scene-controls button.tool[data-tool="pdScoreboard"]'));
  if (await coinLive()) {
    // Ending re-renders the controls (onMiniGameToggled's reset render); a
    // click while that render swaps the button lands on the old one. Wait
    // for the coin to say "Start" first, as a person would see it.
    await gm.waitForFunction(() => ui.controls?.controls?.tokens?.tools?.pdScoreboard?.title === "PENNYDREADFUL.Controls.MiniGame"
      && !!document.querySelector('#scene-controls button.tool[data-tool="pdScoreboard"]'), null, { timeout: 10000 }).catch(() => {});
    await gm.waitForTimeout(500);
    await gm.click('#scene-controls button.tool[data-tool="pdScoreboard"]');
    await gm.waitForFunction((id) => game.settings.get(id, "miniGameActive") === true, MODULE_ID, { timeout: 10000 })
      .then(() => ok("with the game off, the Director's coin starts it, no confirm")).catch(() => fail("with the game off, the Director's coin starts it, no confirm"));
  } else {
    await gm.evaluate((id) => game.settings.set(id, "miniGameActive", true), MODULE_ID);
  }
  await gm.waitForFunction(() => !!foundry.applications.instances.get("pd-scoreboard")?.rendered, null, { timeout: 10000 });
  await bob.waitForFunction(() => !!foundry.applications.instances.get("pd-scoreboard")?.rendered, null, { timeout: 10000 })
    .then(() => ok("…and Bob's board opens again")).catch(() => fail("…and Bob's board opens again"));

  // Dom's report: closing the board with its X, then clicking the coin to
  // get it back, asked to END the game — and Cancel left the board shut.
  // The coin never ends the game: it brings the board back.
  const coin = '#scene-controls button.tool[data-tool="pdScoreboard"]';
  if (await coinLive()) {
    await gm.click('#pd-scoreboard .header-control[data-action="close"]');
    await gm.waitForFunction(() => !foundry.applications.instances.get("pd-scoreboard")?.rendered, null, { timeout: 5000 })
      .then(() => ok("the Director's X closes their own board")).catch(() => fail("the Director's X closes their own board"));
    await gm.click(coin);
    await gm.waitForFunction(() => !!foundry.applications.instances.get("pd-scoreboard")?.rendered, null, { timeout: 5000 })
      .then(() => ok("with the game running, the coin brings the board back")).catch(() => fail("with the game running, the coin brings the board back"));
    check(!(await gm.evaluate(() => !!document.querySelector(".pd-dialog"))) && (await gameOn(MODULE_ID)) === true,
      "…with no end confirm, and the game still running");
  } else note("no coin on screen without a canvas; Alt+B brings the board back");

  /* ----------------------------------------- stage 5: a PC, a DL, a flip */
  console.log("\nStage 5: play a beat of the game");
  await gm.evaluate(() => document.querySelector('#pd-scoreboard button[data-action="addCharacter"]').click());
  await gm.waitForFunction(() => document.querySelectorAll(".pd-dialog").length > 0, null, { timeout: 10000 });
  await gm.evaluate(() => {
    const d = [...document.querySelectorAll(".pd-dialog")].pop();
    const input = d.querySelector('input[name="newName"]');
    input.value = "Module Smoke PC";
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await clickDialogButton(gm, "add");
  await gm.waitForFunction((id) => {
    const a = game.actors.getName("Module Smoke PC");
    return a?.type === `${id}.character` && a.system.onBoard === true
      && !!document.querySelector(`#pd-scoreboard tr[data-actor-id="${a.id}"]`);
  }, MODULE_ID, { timeout: 10000 })
    .then(() => ok("a PC added from the board carries the namespaced type and a row"))
    .catch(() => fail("a PC added from the board carries the namespaced type and a row"));
  check(await gm.evaluate((id) => !!game.actors.getName("Module Smoke PC")?.folder?.flags?.[id]?.actorFolder, MODULE_ID),
    "…and lands in the Penny Dreadful folder");

  const pcId = await gm.evaluate(() => game.actors.getName("Module Smoke PC")?.id ?? null);

  // Handing a PC to a player must not make it their HOST primary character
  // (core would speak their ordinary host chat as it). The module's own
  // assignPlayer, imported from its URL — the same instance the board uses.
  const pointer = await gm.evaluate(async ({ id, pcId }) => {
    const { assignPlayer } = await import(`/modules/${id}/module/players.js`);
    const bob = game.users.getName("Bob");
    const before = bob.character?.id ?? null;
    await assignPlayer(game.actors.get(pcId), bob.id);
    return {
      before,
      after: game.users.getName("Bob").character?.id ?? null,
      owner: game.actors.get(pcId).ownership[bob.id] === CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER,
    };
  }, { id: MODULE_ID, pcId });
  check(pointer.owner, "the Director handed the PC to Bob");
  check(pointer.after === pointer.before, `Bob's host primary character is untouched (${pointer.before} → ${pointer.after})`);
  await gm.evaluate((id) => {
    document.querySelector(`#pd-scoreboard tr[data-actor-id="${id}"] button[data-action="issueChallenge"][data-ds="1"]`).click();
  }, pcId);
  await gm.waitForFunction((id) => game.actors.get(id)?.system.challenge.ds === 1, pcId, { timeout: 10000 })
    .then(() => ok("the Director asked for a DL 1")).catch(() => fail("the Director asked for a DL 1"));
  await gm.waitForFunction(() => !!document.querySelector("#chat .pd-request-flip, #chat-log .pd-request-flip"), null, { timeout: 10000 })
    .then(() => ok("the ask landed in the host's chat as a card with a Flip button"))
    .catch(() => fail("the ask landed in the host's chat as a card with a Flip button"));
  await gm.evaluate(() => [...document.querySelectorAll(".pd-request-flip")].pop().click());
  await gm.waitForFunction((id) => {
    const c = game.actors.get(id)?.system.challenge;
    return c && c.ds === null && c.resolved !== null;
  }, pcId, { timeout: 20000 })
    .then(() => ok("the flip resolved and the row records it")).catch(() => fail("the flip resolved and the row records it"));

  await gm.evaluate(() => document.querySelector('#pd-scoreboard button[data-action="addNpc"]').click());
  await gm.waitForFunction(() => document.querySelectorAll(".pd-dialog").length > 0, null, { timeout: 10000 });
  await gm.evaluate(() => {
    const d = [...document.querySelectorAll(".pd-dialog")].pop();
    const input = d.querySelector('input[name="newName"]');
    input.value = "Module Smoke NPC";
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await clickDialogButton(gm, "add");
  await gm.waitForFunction((id) => game.actors.getName("Module Smoke NPC")?.type === `${id}.npc`, MODULE_ID, { timeout: 10000 })
    .then(() => ok("an NPC added from the board carries the namespaced type"))
    .catch(() => fail("an NPC added from the board carries the namespaced type"));

  // Ninth review: what its fixes changed, seen in the host world.
  const ninth = await gm.evaluate(async ({ pcId, hostActorId }) => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const part = () => document.querySelector('#pd-scoreboard [data-application-part="board"]');
    const row = (id) => document.querySelector(`#pd-scoreboard tr[data-actor-id="${id}"]`);
    const out = { linked: game.actors.get(pcId)?.prototypeToken.actorLink === true };
    // Dom (2026-12-19): a PC's tokens are friendly; an NPC's keep core's hostile.
    out.sides = {
      pc: game.actors.get(pcId)?.prototypeToken.disposition === CONST.TOKEN_DISPOSITIONS.FRIENDLY,
      npc: game.actors.getName("Module Smoke NPC")?.prototypeToken.disposition === CONST.TOKEN_DISPOSITIONS.HOSTILE,
    };
    // A redraw replaces the part element, so a mark on it survives only if
    // nothing redrew. A host actor's write must not; one of ours must. The
    // NPC just added redraws the board too, so first wait for a quiet board.
    out.settled = false;
    for (let i = 0; i < 10 && !out.settled; i++) {
      part().dataset.pdMark = "settle";
      await wait(1000);
      out.settled = part()?.dataset.pdMark === "settle";
    }
    part().dataset.pdMark = "host";
    await game.actors.get(hostActorId).update({ "flags.world.pdSmoke": Date.now() });
    await wait(800);
    out.hostQuiet = part()?.dataset.pdMark === "host";
    part().dataset.pdMark = "ours";
    await game.actors.get(pcId).update({ "flags.world.pdSmoke": Date.now() });
    await wait(800);
    out.oursRedrew = part()?.dataset.pdMark !== "ours";
    // The player's name is hover TEXT, never parsed as HTML.
    const player = row(pcId)?.querySelector(".pd-player");
    out.playerText = !!player?.hasAttribute("data-tooltip-text") && !player.hasAttribute("data-tooltip");
    // A chat command is the host's to answer: no hook of ours swallows /board.
    try { out.boardFree = Hooks.call("chatMessage", ui.chat, "/board", { speaker: {} }) !== false; } catch { out.boardFree = null; }
    // An emptied Pennies box changes nothing and shows the count again. Not
    // at 1: that is the field's initial, the very value the bug wrote.
    const pc = game.actors.get(pcId);
    const restore = pc.system.pennies;
    await pc.update({ "system.pennies": 4 });
    const before = game.actors.get(pcId).system.pennies;
    await pc.sheet.render({ force: true });
    const until = Date.now() + 8000;
    while (!pc.sheet.element?.querySelector('input[name="system.pennies"]') && Date.now() < until) await wait(100);
    const box = pc.sheet.element.querySelector('input[name="system.pennies"]');
    box.value = "";
    box.dispatchEvent(new Event("change", { bubbles: true }));
    await wait(1500);
    out.blank = {
      before,
      after: game.actors.get(pcId).system.pennies,
      shown: pc.sheet.element?.querySelector('input[name="system.pennies"]')?.value,
    };
    await pc.sheet.close();
    await pc.update({ "system.pennies": restore });
    return out;
  }, { pcId, hostActorId: hostBaseline.actorId });
  check(ninth.linked, "a new PC's prototype token is linked");
  check(ninth.sides.pc && ninth.sides.npc, `a new PC's tokens are friendly, a new NPC's hostile (${JSON.stringify(ninth.sides)})`);
  check(ninth.settled && ninth.hostQuiet,
    `a host actor's change does not redraw the board (quiet before: ${ninth.settled}, after: ${ninth.hostQuiet})`);
  check(ninth.oursRedrew, "…while a change to one of ours does (the mark above can see a redraw)");
  check(ninth.playerText, "the player's name on a row is hover text (data-tooltip-text), never HTML");
  check(ninth.boardFree === true, `the module leaves /board to the host (Hooks.call → ${ninth.boardFree})`);
  check(ninth.blank.before === 4 && ninth.blank.after === 4 && ninth.blank.shown === String(ninth.blank.before),
    `an emptied Pennies box keeps the count and shows it again (${JSON.stringify(ninth.blank)})`);

  // Enter on + twice: the board keeps the focus across its redraw.
  const plusSel = `#pd-scoreboard tr[data-actor-id="${pcId}"] button[data-action="addPenny"]`;
  const startPennies = await gm.evaluate((id) => game.actors.get(id).system.pennies, pcId);
  await gm.evaluate((sel) => document.querySelector(sel).focus(), plusSel);
  await gm.keyboard.press("Enter");
  await gm.waitForFunction(({ id, n }) => game.actors.get(id).system.pennies === n + 1, { id: pcId, n: startPennies }, { timeout: 10000 }).catch(() => {});
  await gm.waitForTimeout(800);
  const focusKept = await gm.evaluate((sel) => document.activeElement === document.querySelector(sel), plusSel);
  check(focusKept, "after Enter on +, the focus is still on that row's + once the board redraws");
  await gm.keyboard.press("Enter");
  await gm.waitForFunction(({ id, n }) => game.actors.get(id).system.pennies === n + 2, { id: pcId, n: startPennies }, { timeout: 10000 })
    .then(() => ok("a second Enter adds a second penny")).catch(() => fail("a second Enter adds a second penny"));
  await gm.evaluate(({ id, n }) => game.actors.get(id).update({ "system.pennies": n }), { id: pcId, n: startPennies });

  // A dead row's DL buttons say why they are greyed out.
  const deadPill = await gm.evaluate(async () => {
    const npc = game.actors.getName("Module Smoke NPC");
    await npc.update({ "system.dead": true });
    await new Promise((r) => setTimeout(r, 800));
    const pill = document.querySelector(`#pd-scoreboard tr[data-actor-id="${npc.id}"] button[data-action="issueChallenge"]`);
    const result = {
      disabled: !!pill?.disabled,
      tip: pill?.dataset.tooltip ?? null,
      want: game.i18n.localize("PENNYDREADFUL.Board.ChallengeDead"),
    };
    await npc.update({ "system.dead": false });
    return result;
  });
  check(deadPill.disabled && deadPill.tip === deadPill.want, `a dead row's DL buttons are greyed out and say why (${JSON.stringify(deadPill)})`);

  // The tab tags OUR actors only. A host actor wearing "(PC-PD)" was Dom's
  // first field report from this very world: the old check read "not our
  // NPC" as "our PC".
  const tags = await gm.evaluate(async () => {
    ui.sidebar.expand();
    ui.sidebar.changeTab("actors", "primary");
    await new Promise((r) => setTimeout(r, 800));
    const names = [...document.querySelectorAll("#actors li.directory-item.entry")]
      .map((li) => li.querySelector(".entry-name")?.textContent.replace(/\s+/g, " ").trim());
    ui.sidebar.changeTab("chat", "primary");
    return {
      pc: names.find((n) => n?.startsWith("Module Smoke PC")),
      npc: names.find((n) => n?.startsWith("Module Smoke NPC")),
      host: names.find((n) => n?.startsWith("Host Keepsake")),
    };
  });
  check(tags.pc?.endsWith("(PC-PD)") && tags.npc?.endsWith("(NPC-PD)") && tags.host === "Host Keepsake",
    `the Actors tab tags only the mini-game's actors (${JSON.stringify(tags)})`);

  await gm.screenshot({ path: join(OUT, "module-board.png") });
  note(`screenshot: ${join(OUT, "module-board.png")}`);

  /* -------------------------------- stage 6: the one-shot spares the host */
  console.log("\nStage 6: the one-shot reset is a guest");
  const before = await gm.evaluate(() => game.messages.size);
  await gm.evaluate(() => document.querySelector('#pd-scoreboard button[data-action="newOneShot"]').click());
  await gm.waitForFunction(() => !!document.querySelector('.pd-dialog button[data-action="yes"]'), null, { timeout: 10000 });
  const resetText = await gm.evaluate(() => [...document.querySelectorAll(".pd-dialog")].pop()?.querySelector(".window-content")?.textContent ?? "");
  check(/fresh character is created/.test(resetText) && /host campaign/.test(resetText),
    `with the game running and auto-create on, the reset promises fresh PCs and spares the host (${resetText.replace(/\s+/g, " ").trim().slice(0, 120)})`);
  await clickDialogButton(gm, "yes");
  // ONE settle wait folding every end-state condition: the chat clear lands
  // after the actor writes, so a wait on the actors alone reads the message
  // counts mid-reset (the system smoke learned the same the hard way).
  await gm.waitForFunction((args) => {
    const [id, hostActorId] = args;
    return !game.actors.getName("Module Smoke PC")
      && !!game.actors.get(hostActorId)
      && game.actors.getName("Module Smoke NPC")?.system.onBoard === false
      && game.messages.filter((m) => !!m.flags?.[id]).length === 0;
  }, [MODULE_ID, hostBaseline.actorId], { timeout: 30000 })
    .then(() => ok("the reset deleted the PC, benched the NPC and spared the host's actor"))
    .catch(() => fail("the reset deleted the PC, benched the NPC and spared the host's actor"));
  // The fresh PC for the connected player lands last, after the chat clear.
  await gm.waitForFunction((id) => game.actors.filter((a) => a.type === `${id}.character`).length === 1, MODULE_ID, { timeout: 15000 })
    .catch(() => {});
  const after = await gm.evaluate((args) => {
    const [id, msgId] = args;
    return {
      hostMsg: !!game.messages.get(msgId),
      pdMsgs: game.messages.filter((m) => !!m.flags?.[id]).length,
      spotlight: game.settings.get(id, "spotlightActorId"),
      freshPcs: game.actors.filter((a) => a.type === `${id}.character`).length,
      bobsFresh: game.actors.some((a) => a.type === `${id}.character`
        && a.ownership[game.users.getName("Bob")?.id] === CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER),
      freshFiled: game.actors.filter((a) => a.type === `${id}.character`).every((a) => !!a.folder?.flags?.[id]?.actorFolder),
      total: game.messages.size,
    };
  }, [MODULE_ID, hostBaseline.msgId]);
  check(after.hostMsg, "the host's chat message survived the reset");
  check(after.pdMsgs === 0, "every mini-game message is gone");
  check(after.spotlight === "", "the spotlight went out");
  check(after.freshPcs === 1 && after.bobsFresh, `the connected player got one fresh PC (${after.freshPcs} PCs, Bob's: ${after.bobsFresh})`);
  check(after.freshFiled, "…filed in the Penny Dreadful folder");
  note(`chat went from ${before} to ${after.total} messages`);

  /* ----------------------------------------- stage 7: the rules journal */
  console.log("\nStage 7: the shipped journals");
  await gm.evaluate(() => document.querySelector('#pd-scoreboard button[data-action="openRules"]').click());
  // Wait for the class, not just any journal element: the render hook that
  // applies pd-journal races a selector on the bare sheet.
  await gm.waitForFunction(() => !!document.querySelector(".pd-journal"), null, { timeout: 15000 })
    .then(() => ok("the rules journal opens from the module's pack with pd-journal styling (the baked content flag is read)"))
    .catch(() => fail("the rules journal opens from the module's pack with pd-journal styling (the baked content flag is read)"));

  /* ------------------------------------- stage 8: disable leaves it whole */
  console.log("\nStage 8: disabling the module");
  const npcId = await gm.evaluate(() => game.actors.getName("Module Smoke NPC")?.id ?? null);
  await gm.evaluate(async (id) => {
    const cfg = { ...game.settings.get("core", "moduleConfiguration"), [id]: false };
    await game.settings.set("core", "moduleConfiguration", cfg);
  }, MODULE_ID);
  await gm.reload({ waitUntil: "networkidle" });
  await gm.waitForFunction(() => globalThis.game?.ready === true, null, { timeout: 90000 });
  await dismissChrome(gm);
  const s8 = await gm.evaluate((args) => {
    const [id, hostActorId, npcId] = args;
    return {
      active: game.modules.get(id)?.active === true,
      hostActor: !!game.actors.get(hostActorId),
      board: !!document.getElementById("pd-scoreboard"),
      npcKept: !!npcId && game.actors.invalidDocumentIds.has(npcId),
    };
  }, [MODULE_ID, hostBaseline.actorId, npcId]);
  check(!s8.active && s8.hostActor && !s8.board, "disabled, the world loads and the host's actor is still there");
  check(s8.npcKept, "the mini-game's leftover NPC is preserved, locked as invalid (core's behavior, the recorded caveat)");
  // On again for whatever runs next in this world (on the farm, the next probe).
  await gm.evaluate(async (id) => {
    const cfg = { ...game.settings.get("core", "moduleConfiguration"), [id]: true };
    await game.settings.set("core", "moduleConfiguration", cfg);
  }, MODULE_ID);
  note("the module is enabled again");

  /* ------------------------------------------------------------- errors */
  console.log("");
  check(gmErrors.length === 0 && bobErrors.length === 0,
    `no console errors on either client${gmErrors.length || bobErrors.length ? `:\n    ${[...gmErrors, ...bobErrors].join("\n    ")}` : ""}`);

  /* -------------------------------------------------- restore dev world */
  // Bob first: game.shutDown() pops a confirm while another user is
  // connected, and an unanswered dialog hangs the evaluate forever.
  await bobCtx.close().catch(() => {});
  // Only the local Foundry is ours to switch back; a farm box keeps its world.
  if (LOCAL) {
    await gm.waitForTimeout(2000);
    await gm.evaluate(() => { game.shutDown(); }).catch(() => {});
    await gm.waitForTimeout(1500);
    await gm.evaluate(() => {
      document.querySelector('.application.dialog button[data-action="yes"]')?.click();
    }).catch(() => {});
    await waitFor(async () => !(await status()).active, 60000, "the host world to shut down").catch(() => {});
    // The launch can race the teardown; ask again until the world is up.
    let restored = false;
    for (let i = 0; i < 4 && !restored; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      await setupPost("setup", { action: "launchWorld", world: DEV_WORLD }).catch(() => {});
      restored = await waitFor(async () => (await status()).active, 30000, "").catch(() => false);
    }
    note(restored ? `${DEV_WORLD} relaunched` : `relaunch ${DEV_WORLD} by hand`);
  }
} catch (err) {
  fail(`aborted: ${err.message}`);
} finally {
  clearTimeout(watchdog);
  await browser.close().catch(() => {});
}

summary();
process.exit(failures ? 1 : 0);
