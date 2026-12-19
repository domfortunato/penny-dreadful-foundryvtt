/**
 * Which `{placeholders}` does the code fill for each localization key? Read
 * from the call sites themselves, never from lang/en.json: en.json is the
 * thing being checked, and a placeholder it gets wrong (a typo, or one no
 * call passes) shows raw on screen.
 *
 * A call site is one of these shapes, with the key(s) as string literals in
 * the first argument (a `pluralKey(n, {one, other})` map or a ternary names
 * several keys at one site) and the data as an object literal:
 *
 *   t(KEYS, { a, b: x })                          module/constants.js `t`
 *   game.i18n.format(KEYS, { ... })   game.i18n.localize(KEYS)
 *   ui.notifications.info|warn|error(KEYS, { format: { ... } })
 *   {{localize 'KEY' a=x b=y}}   (localize 'KEY' a=x)        templates
 *
 * Any other use of a key (a label core localizes itself, a key kept in a
 * variable, data built elsewhere) is reported with `names: null`: the scan
 * cannot see what it fills. Used by tools/dev/i18n-check.mjs (every
 * placeholder a string uses is filled at every site) and by
 * tools/import/strings.mjs (an answer may use only what the code fills).
 */
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, relative } from "node:path";

// ESLint's own parser, resolved through ESLint (a direct dev dependency),
// so the gate does not lean on how npm hoists ESLint's dependencies.
const espree = createRequire(createRequire(import.meta.url).resolve("eslint"))("espree");

const KEY = /^PENNYDREADFUL\.[A-Za-z0-9_.]+$/;
const NOTIFY = new Set(["info", "warn", "error", "notify"]);

/**
 * The placeholders a localized string uses: "{name} has {n}" → ["name", "n"].
 * Core's own pattern (client/helpers/localization.mjs, #formatTemplatePattern
 * /{[^}]+}/g): whatever sits between the braces is the data key, so "{name }"
 * asks for "name " and shows "undefined" when only `name` is passed.
 */
export const placeholdersIn = (text) => [...String(text).matchAll(/\{([^}]+)\}/g)].map((m) => m[1]);

const walk = (node, visit) => {
  if (!node || typeof node.type !== "string") return;
  visit(node);
  for (const [k, v] of Object.entries(node)) {
    if (k === "parent") continue;
    if (Array.isArray(v)) v.forEach((c) => walk(c, visit));
    else if (v && typeof v.type === "string") walk(v, visit);
  }
};

const memberPath = (node) => {
  if (node.type === "Identifier") return node.name;
  if (node.type === "MemberExpression" && !node.computed) {
    const head = memberPath(node.object);
    return head && `${head}.${node.property.name}`;
  }
  return null;
};

/** The property names of an object literal, or null if it is not one we can read. */
const objectNames = (node) => {
  if (!node || node.type !== "ObjectExpression") return null;
  const names = [];
  for (const p of node.properties) {
    if (p.type !== "Property" || p.computed) return null;
    names.push(p.key.type === "Identifier" ? p.key.name : String(p.key.value));
  }
  return names;
};

/** What a recognised call fills: names, [] for none, null if unreadable; undefined if not a call we know. */
const callData = (call) => {
  const callee = memberPath(call.callee);
  if (callee === "t" || callee === "game.i18n.format") {
    return call.arguments.length < 2 ? [] : objectNames(call.arguments[1]);
  }
  if (callee === "game.i18n.localize") return [];
  const level = callee?.match(/^ui\.notifications\.(\w+)$/)?.[1];
  if (level && NOTIFY.has(level)) {
    const options = call.arguments[1];
    if (!options) return [];
    if (options.type !== "ObjectExpression") return null;
    const format = options.properties.find((p) => p.type === "Property" && !p.computed
      && (p.key.name ?? p.key.value) === "format");
    return format ? objectNames(format.value) : [];
  }
  return undefined;
};

/** A string literal's value, or a template literal's with no `${}` in it; otherwise null. */
const stringValue = (node) => {
  if (node.type === "Literal" && typeof node.value === "string") return node.value;
  if (node.type === "TemplateLiteral" && !node.expressions.length) return node.quasis[0].value.cooked;
  return null;
};

const scanJs = (file, where, sites) => {
  const ast = espree.parse(readFileSync(file, "utf8"), { ecmaVersion: "latest", sourceType: "module", loc: true });
  const claimed = new Set();
  const add = (key, line, names) => {
    if (!sites.has(key)) sites.set(key, []);
    sites.get(key).push({ where: `${where}:${line}`, names });
  };
  walk(ast, (node) => {
    if (node.type !== "CallExpression" || !node.arguments.length) return;
    const names = callData(node);
    if (names === undefined) return;
    walk(node.arguments[0], (lit) => {
      const value = stringValue(lit);
      if (value !== null && KEY.test(value)) {
        claimed.add(lit);
        add(value, lit.loc.start.line, names);
      }
    });
  });
  walk(ast, (lit) => {
    const value = stringValue(lit);
    if (value !== null && KEY.test(value) && !claimed.has(lit)) add(value, lit.loc.start.line, null);
  });
};

const LOCALIZE = /\blocalize\s+(['"])(PENNYDREADFUL\.[A-Za-z0-9_.]+)\1((?:\s+[A-Za-z_]\w*=(?:'[^']*'|"[^"]*"|[^\s})]+))*)/g;
const ANY_KEY = /(['"])(PENNYDREADFUL\.[A-Za-z0-9_.]+)\1/g;

const scanTemplate = (file, where, sites) => {
  const text = readFileSync(file, "utf8");
  const lineAt = (i) => text.slice(0, i).split("\n").length;
  const claimed = new Set();
  const add = (key, i, names) => {
    if (!sites.has(key)) sites.set(key, []);
    sites.get(key).push({ where: `${where}:${lineAt(i)}`, names });
  };
  for (const m of text.matchAll(LOCALIZE)) {
    const keyAt = m.index + m[0].indexOf(m[2]) - 1;
    claimed.add(keyAt);
    add(m[2], m.index, [...m[3].matchAll(/([A-Za-z_]\w*)=/g)].map((h) => h[1]));
  }
  for (const m of text.matchAll(ANY_KEY)) {
    if (!claimed.has(m.index)) add(m[2], m.index, null);
  }
};

/**
 * Every use of every PENNYDREADFUL.* key in module/ and templates/:
 * Map key → [{ where: "module/flip.js:28", names: ["name", "pennies"] | null }].
 */
export const placeholderSites = (root) => {
  const sites = new Map();
  const visit = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      const where = relative(root, p).replaceAll("\\", "/");
      if (e.isDirectory()) visit(p);
      else if (e.name.endsWith(".js")) scanJs(p, where, sites);
      else if (e.name.endsWith(".html")) scanTemplate(p, where, sites);
    }
  };
  visit(join(root, "module"));
  visit(join(root, "templates"));
  return sites;
};

/** The placeholders EVERY site of a key fills (none if any site is unreadable, or there is no site). */
export const filledEverywhere = (siteList = []) => {
  if (!siteList.length || siteList.some((s) => s.names === null)) return new Set();
  const [first, ...rest] = siteList.map((s) => new Set(s.names));
  return new Set([...first].filter((n) => rest.every((s) => s.has(n))));
};
