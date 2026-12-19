#!/usr/bin/env node
/**
 * Every localization key the code and templates use exists in lang/en.json,
 * and every key in lang/en.json is used somewhere. Both directions, because a
 * missing key renders as its own name and an orphan key is dead weight nobody
 * notices. Keys must be written out in full in the source — a key assembled
 * at runtime is invisible to this gate, so the code keeps explicit maps.
 *
 * And every `{placeholder}` a string uses is filled at every place the code
 * shows it (i18n-placeholders.mjs reads the call sites): one left unfilled
 * shows raw, "{name} is dead". A string with placeholders must be shown
 * through a call the scan can read, with its data as an object literal.
 */
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { placeholderSites, placeholdersIn } from "./i18n-placeholders.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
// The shared file both flavors load, plus the system-only one (the bare
// type labels a module must never set — see manifest-check.mjs).
const en = JSON.parse(readFileSync(join(ROOT, "lang", "en.json"), "utf8"));
const enSystem = JSON.parse(readFileSync(join(ROOT, "lang", "en-system.json"), "utf8"));
const declared = new Set([...Object.keys(en), ...Object.keys(enSystem)]);
const inBoth = Object.keys(enSystem).filter((k) => k in en);

const sources = [];
const walk = (dir) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(js|html)$/.test(e.name)) sources.push(p);
  }
};
walk(join(ROOT, "module"));
walk(join(ROOT, "templates"));

const used = new Set();
for (const f of sources) {
  const text = readFileSync(f, "utf8");
  for (const m of text.matchAll(/["'`](PD\.[A-Za-z0-9_.]+)["'`]/g)) used.add(m[1]);
}
// Type labels are read by core from the manifests' documentTypes. The
// module flavor's types are keyed `<module-id>.<subtype>` by core, so its
// labels live at TYPES.Actor.penny-dreadful-module.character and so on
// (client helpers/localization.mjs:96 builds the key from the full type).
const manifest = JSON.parse(readFileSync(join(ROOT, "system.json"), "utf8"));
for (const [doc, types] of Object.entries(manifest.documentTypes ?? {})) {
  for (const type of Object.keys(types)) used.add(`TYPES.${doc}.${type}`);
}
for (const pack of manifest.packs ?? []) if (/^PD\./.test(pack.label)) used.add(pack.label);
const moduleManifest = JSON.parse(readFileSync(join(ROOT, "module.json"), "utf8"));
for (const [doc, types] of Object.entries(moduleManifest.documentTypes ?? {})) {
  for (const type of Object.keys(types)) used.add(`TYPES.${doc}.${moduleManifest.id}.${type}`);
}
for (const pack of moduleManifest.packs ?? []) if (/^PD\./.test(pack.label)) used.add(pack.label);

let failed = false;
if (inBoth.length) {
  failed = true;
  console.error(`  FAIL  in both lang files (belongs only in en-system.json): ${inBoth.join(", ")}`);
}
const missing = [...used].filter((k) => !declared.has(k)).sort();
const orphans = [...declared].filter((k) => !used.has(k)).sort();
if (missing.length) { failed = true; console.error(`  FAIL  used but not in lang/en.json:\n    ${missing.join("\n    ")}`); }
else console.log(`  ok    all ${used.size} keys used by the code exist in lang/en.json`);
if (orphans.length) { failed = true; console.error(`  FAIL  in lang/en.json but never used:\n    ${orphans.join("\n    ")}`); }
else console.log(`  ok    all ${declared.size} keys in lang/en.json are used`);

const sites = placeholderSites(ROOT);
const unfilled = [];
let checked = 0;
for (const [key, text] of Object.entries({ ...en, ...enSystem })) {
  const wanted = placeholdersIn(text);
  if (!wanted.length) continue;
  checked += 1;
  for (const site of sites.get(key) ?? []) {
    if (site.names === null) {
      unfilled.push(`${key} at ${site.where}: the scan cannot see what this use fills (use t(key, {…}) or a notification's format: {…})`);
      continue;
    }
    const missing = wanted.filter((n) => !site.names.includes(n));
    if (missing.length) unfilled.push(`${key} at ${site.where}: ${missing.map((n) => `{${n}}`).join(" ")} not filled, shown raw`);
  }
}
if (unfilled.length) { failed = true; console.error(`  FAIL  placeholders the code does not fill:\n    ${unfilled.join("\n    ")}`); }
else console.log(`  ok    every placeholder of ${checked} strings is filled wherever the code shows it`);
console.log(`\n${failed ? "I18N CHECK FAILED" : "i18n check passed."}`);
process.exit(failed ? 1 : 0);
