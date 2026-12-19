/**
 * Fill in and submit Foundry's /join form, for the probes.
 *
 * The form differs by build: a <select name="userid"> up to 14.367, a typed
 * <input name="username"> on 14.368, and a <select name="userId"> again from
 * 14.369, where a user already in the world is a disabled option. The join
 * page carries the world's users in `game.users`, so `name` null means the
 * Gamemaster (the first role-4 user) and is found there; `gmNames` is the
 * fallback for a page with no user list ("The Director" for the system,
 * "Warden" for the Air Bladder host world): every wrong guess makes Foundry
 * log a console error. A user who already holds a session is waited out for
 * 20 seconds (a parked tab, an orphaned browser), then refused.
 * MB_TIME_SCALE (the probe farm's, default 1) stretches every wait.
 * Resolves to the name used once /game is loading; throws if none got in.
 */
export async function submitJoin(page, url, name, gmNames = []) {
  const scale = Math.max(1, Number(process.env.MB_TIME_SCALE) || 1);
  const ms = (n) => Math.round(n * scale);
  const SELECT = 'select[name="userid" i]';
  const open = async () => {
    await page.goto(`${url}/join`, { waitUntil: "networkidle", timeout: ms(60000) });
    await page.waitForSelector(`${SELECT} option[value]:not([value=""]), input[name="username"]`, { state: "attached", timeout: ms(30000) });
  };
  const submit = () => page.locator('button[type="submit"][name="join"], form#join-game button[type="submit"]').first().click({ timeout: ms(15000) });
  const reachedGame = () => page.waitForURL(/\/game\b/, { timeout: ms(15000) }).then(() => true, () => false);

  await open();
  const deadline = Date.now() + ms(20000);
  for (;;) {
    const r = await page.evaluate(({ name, sel }) => {
      const raw = globalThis.game?.users;
      const users = raw?.contents ?? (Array.isArray(raw) ? raw : []);
      const user = name ? users.find((u) => u.name === name) : users.find((u) => u.role === 4);
      const select = document.querySelector(sel);
      if (select) {
        const opts = [...select.options].filter((o) => o.value);
        const opt = user
          ? opts.find((o) => o.value === (user.id ?? user._id))
          : opts.find((o) => name === null || o.textContent.trim() === name);
        if (!opt) return { picked: null };
        if (opt.disabled || user?.active === true) return { busy: opt.textContent.trim() };
        select.value = opt.value;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        return { picked: opt.textContent.trim(), form: "select" };
      }
      if (!user) return { picked: null, listed: users.length > 0 };
      if (user.active === true) return { busy: user.name };
      return { picked: user.name, form: "input" };
    }, { name, sel: SELECT });

    if (r.busy) {
      if (Date.now() > deadline) throw new Error(`joinAs: "${r.busy}" already holds a session in this world (a parked tab or an orphaned probe browser)`);
      await page.waitForTimeout(2000);
      await open();
      continue;
    }
    if (r.form === "select") {
      await submit();
      return r.picked;
    }
    if (r.form === "input") {
      await page.fill('input[name="username"]', r.picked);
      await submit();
      if (await reachedGame()) return r.picked;
      throw new Error(`joinAs: ${r.picked} was refused at /join`);
    }
    if (r.listed) throw new Error(`joinAs: the world has no ${name ? `user "${name}"` : "Gamemaster user"}`);
    break;
  }

  // No user list on the page: guess, as before.
  for (const candidate of name === null ? gmNames : [name]) {
    await page.fill('input[name="username"]', candidate);
    await submit();
    if (await reachedGame()) return candidate;
    if (!/\/join\b/.test(page.url())) await open();
  }
  throw new Error(`joinAs: no user ${name ?? `(GM: ${gmNames.join(", ")})`} could join`);
}
