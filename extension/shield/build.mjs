// Writes the blocker's static files from lists.js: shield/rules.json (the declarativeNetRequest
// ruleset) and shield/cosmetic/*.css. Run after changing lists.js:
//   node extension/shield/build.mjs           write them
//   node extension/shield/build.mjs --check   fail if the committed files differ
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { buildCosmetic, buildRules } from "./rules.js";

const here = import.meta.dirname;
const wanted = { "rules.json": JSON.stringify(buildRules(), null, 1) + "\n" };
for (const [name, css] of Object.entries(buildCosmetic())) wanted[join("cosmetic", name)] = css;

const check = process.argv.includes("--check");
const read = (p) => { try { return readFileSync(join(here, p), "utf8"); } catch { return null; } };
let stale = Object.entries(wanted).filter(([p, text]) => read(p) !== text).map(([p]) => p);
let extra = [];
try {
  extra = readdirSync(join(here, "cosmetic")).map((n) => join("cosmetic", n)).filter((p) => !(p in wanted));
} catch { /* no folder yet */ }

if (check) {
  if (stale.length || extra.length) {
    console.log(`out of date: ${[...stale, ...extra].join(", ")} (run node extension/shield/build.mjs)`);
    process.exit(1);
  }
  console.log("shield files up to date");
} else {
  mkdirSync(join(here, "cosmetic"), { recursive: true });
  for (const [p, text] of Object.entries(wanted)) writeFileSync(join(here, p), text);
  console.log(`wrote ${Object.keys(wanted).length} files`);
  if (extra.length) console.log(`remove by hand: ${extra.join(", ")}`);
}
