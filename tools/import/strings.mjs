#!/usr/bin/env node
/**
 * The UI strings: `docs/ui-strings.md` -> `lang/en.json`.
 *
 *   node tools/import/strings.mjs [--dry]      (npm run import:strings)
 *
 * CANONICAL SOURCE IS THE WORKSHEET. Edit the worksheet's "Your text:" lines,
 * rerun this; never edit lang/en.json by hand. An entry
 * heading names one key, or a pair ("`X.One` and `X`", the 1 and the other
 * numbers), whose answers are taken in that order.
 *
 * Refuses, writing nothing, when a key of en.json has no answer, when the
 * worksheet names a key en.json does not have, or when an answer uses a
 * placeholder the code never fills (a typo like {nmae} would show raw).
 * What the code fills is read from the code's own call sites
 * (tools/dev/i18n-placeholders.mjs), not from the current en.json, so a
 * mistake already in en.json cannot vouch for itself, and a placeholder once
 * left out can come back. An entry's "Must keep:" line is checked against
 * the same scan, so the worksheet never promises one the code dropped.
 * Leaving a placeholder out is allowed: Dom dropped some on purpose.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { filledEverywhere, placeholderSites } from "../dev/i18n-placeholders.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const dry = process.argv.includes("--dry");
const WORKSHEET = path.join(root, "docs", "ui-strings.md");
const LANG = path.join(root, "lang", "en.json");

const current = JSON.parse(fs.readFileSync(LANG, "utf8"));
const answers = {};
const mustKeep = {};
const problems = [];

for (const entry of fs.readFileSync(WORKSHEET, "utf8").split(/^(?=#### )/m)) {
  if (!entry.startsWith("#### ")) continue;
  const head = entry.split("\n", 1)[0];
  const keys = [...head.matchAll(/`((?:PD|TYPES)\.[^`]+)`/g)].map((m) => m[1]);
  const texts = [...entry.matchAll(/^Your text[^:\n]*:[ \t]*(.*)$/gm)]
    .map((m) => m[1].replace(/`/g, "").replace(/\s+/g, " ").trim());
  if (keys.length !== texts.length) {
    problems.push(`${keys.join(" / ")}: ${keys.length} key(s) but ${texts.length} answer line(s)`);
    continue;
  }
  const kept = [...(entry.match(/^Must keep:(.*)$/m)?.[1] ?? "").matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
  keys.forEach((key, i) => { answers[key] = texts[i]; mustKeep[key] = kept; });
}

const sites = placeholderSites(root);
for (const [key, text] of Object.entries(answers)) {
  if (!(key in current)) { problems.push(`${key}: not a key of lang/en.json`); continue; }
  if (!text) { problems.push(`${key}: no answer yet`); continue; }
  const filled = filledEverywhere(sites.get(key));
  const fills = [...filled].map((n) => `{${n}}`).join(" ") || "none";
  for (const [, name] of text.matchAll(/\{(\w+)\}/g)) {
    if (!filled.has(name)) problems.push(`${key}: {${name}} is not a placeholder the code fills (it fills ${fills})`);
  }
  for (const name of mustKeep[key] ?? []) {
    if (!filled.has(name)) problems.push(`${key}: its "Must keep:" line names {${name}}, which the code does not fill (it fills ${fills})`);
  }
}
for (const key of Object.keys(current)) if (!(key in answers)) problems.push(`${key}: missing from the worksheet`);

if (problems.length) {
  console.error(`FATAL: docs/ui-strings.md is not ready:\n  ${problems.join("\n  ")}`);
  process.exit(1);
}

// Same keys, same (sorted) order; only the values change.
const next = Object.fromEntries(Object.keys(current).map((key) => [key, answers[key]]));
const changed = Object.keys(current).filter((key) => current[key] !== next[key]);
if (!dry) fs.writeFileSync(LANG, `${JSON.stringify(next, null, 2)}\n`, "utf8");
console.log(`${dry ? "[dry] would write" : "wrote"} lang/en.json: ${Object.keys(next).length} strings, ${changed.length} changed`);
