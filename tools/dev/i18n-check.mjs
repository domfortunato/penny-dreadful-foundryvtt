#!/usr/bin/env node
/**
 * Every localization key the code and templates use exists in lang/en.json,
 * and every key in lang/en.json is used somewhere. Both directions, because a
 * missing key renders as its own name and an orphan key is dead weight nobody
 * notices. Keys must be written out in full in the source — a key assembled
 * at runtime is invisible to this gate, so the code keeps explicit maps.
 * "Used" means used in CODE: i18n-placeholders.mjs reads the JavaScript with
 * a parser, so a key that appears only in a comment does not count.
 *
 * And every `{placeholder}` a string uses is filled at every place the code
 * shows it: one left unfilled shows raw, "{name} is dead", or as "undefined".
 * Placeholders are found with core's own pattern (anything between braces,
 * localization.mjs `#formatTemplatePattern`), so "{name }" is a placeholder
 * named "name " that nothing fills. A string with placeholders must be shown
 * through a call the scan can read, with its data as an object literal; one
 * with no such call at all fails too.
 *
 * lang/en-system.json holds only the bare TYPES labels a module must never
 * set (see manifest-check.mjs); the module never loads it, so any other key
 * there would show raw in the module flavor.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { placeholderSites, placeholdersIn } from "./i18n-placeholders.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const en = JSON.parse(readFileSync(join(ROOT, "lang", "en.json"), "utf8"));
const enSystem = JSON.parse(readFileSync(join(ROOT, "lang", "en-system.json"), "utf8"));
const declared = new Set([...Object.keys(en), ...Object.keys(enSystem)]);
const inBoth = Object.keys(enSystem).filter((k) => k in en);
const notTypes = Object.keys(enSystem).filter((k) => !k.startsWith("TYPES."));

const sites = placeholderSites(ROOT);
const used = new Set(sites.keys());
// Type labels are read by core from the manifests' documentTypes. The
// module flavor's types are keyed `<module-id>.<subtype>` by core, so its
// labels live at TYPES.Actor.penny-dreadful-module.character and so on
// (client helpers/localization.mjs:96 builds the key from the full type).
const manifest = JSON.parse(readFileSync(join(ROOT, "system.json"), "utf8"));
for (const [doc, types] of Object.entries(manifest.documentTypes ?? {})) {
  for (const type of Object.keys(types)) used.add(`TYPES.${doc}.${type}`);
}
for (const pack of manifest.packs ?? []) if (/^PENNYDREADFUL\./.test(pack.label)) used.add(pack.label);
const moduleManifest = JSON.parse(readFileSync(join(ROOT, "module.json"), "utf8"));
for (const [doc, types] of Object.entries(moduleManifest.documentTypes ?? {})) {
  for (const type of Object.keys(types)) used.add(`TYPES.${doc}.${moduleManifest.id}.${type}`);
}
for (const pack of moduleManifest.packs ?? []) if (/^PENNYDREADFUL\./.test(pack.label)) used.add(pack.label);

let failed = false;
if (inBoth.length) {
  failed = true;
  console.error(`  FAIL  in both lang files (belongs only in en-system.json): ${inBoth.join(", ")}`);
}
if (notTypes.length) {
  failed = true;
  console.error(`  FAIL  in en-system.json but not a TYPES label (the module never loads that file): ${notTypes.join(", ")}`);
}
const missing = [...used].filter((k) => !declared.has(k)).sort();
const orphans = [...declared].filter((k) => !used.has(k)).sort();
if (missing.length) { failed = true; console.error(`  FAIL  used but not in lang/en.json:\n    ${missing.join("\n    ")}`); }
else console.log(`  ok    all ${used.size} keys used by the code exist in lang/en.json`);
if (orphans.length) { failed = true; console.error(`  FAIL  in lang/en.json but never used:\n    ${orphans.join("\n    ")}`); }
else console.log(`  ok    all ${declared.size} keys in lang/en.json are used`);

const unfilled = [];
let checked = 0;
for (const [key, text] of Object.entries({ ...en, ...enSystem })) {
  const wanted = placeholdersIn(text);
  if (!wanted.length) continue;
  checked += 1;
  const keySites = sites.get(key) ?? [];
  if (!keySites.length) {
    unfilled.push(`${key}: uses ${wanted.map((n) => `{${n}}`).join(" ")} but no call the scan can read shows it`);
    continue;
  }
  for (const site of keySites) {
    if (site.names === null) {
      unfilled.push(`${key} at ${site.where}: the scan cannot see what this use fills (use t(key, {…}) or a notification's format: {…})`);
      continue;
    }
    const gaps = wanted.filter((n) => !site.names.includes(n));
    if (gaps.length) unfilled.push(`${key} at ${site.where}: ${gaps.map((n) => `{${n}}`).join(" ")} not filled: shows raw or as "undefined"`);
  }
}
if (unfilled.length) { failed = true; console.error(`  FAIL  placeholders the code does not fill:\n    ${unfilled.join("\n    ")}`); }
else console.log(`  ok    every placeholder of ${checked} strings is filled wherever the code shows it`);
console.log(`\n${failed ? "I18N CHECK FAILED" : "i18n check passed."}`);
process.exit(failed ? 1 : 0);
