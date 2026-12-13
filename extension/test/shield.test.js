import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { SLOTS_BY_SITE, UNWANTED, YOUTUBE_PATHS } from "../shield/lists.js";
import { buildCosmetic, buildRules, contentScripts, pausedRules, sitePatterns }
  from "../shield/rules.js";

const EXT = join(import.meta.dirname, "..");

test("one third-party block rule per unwanted domain, subdomains included", () => {
  const rules = buildRules();
  for (const domain of UNWANTED) {
    const r = rules.filter((x) => x.condition.requestDomains?.length === 1 &&
      x.condition.requestDomains[0] === domain && !x.condition.initiatorDomains);
    assert.equal(r.length, 1, domain);
    assert.equal(r[0].action.type, "block");
    assert.equal(r[0].condition.domainType, "thirdParty");
  }
});

test("YouTube's ad paths are blocked on YouTube's hosts", () => {
  const filters = buildRules().map((r) => r.condition.urlFilter).filter(Boolean);
  for (const path of YOUTUBE_PATHS) assert.ok(filters.includes(`||youtube.com${path}`), path);
});

test("Google's ad SDK is blocked only from YouTube's pages", () => {
  const sdk = buildRules().find((r) => r.condition.urlFilter === "||imasdk.googleapis.com/");
  assert.deepEqual(sdk.condition.initiatorDomains, ["youtube.com", "youtube-nocookie.com"]);
});

test("YouTube's own ad_status.js check is let through on YouTube", () => {
  const allow = buildRules().find((r) => r.action.type === "allow");
  assert.equal(allow.condition.urlFilter, "||static.doubleclick.net/instream/ad_status.js");
  assert.ok(allow.priority > 1);
});

test("rule ids are unique and start at 1", () => {
  const ids = buildRules().map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(Math.min(...ids), 1);
});

test("paused sites allow everything their pages load, over every block rule", () => {
  const rules = pausedRules(["example.test", "other.test"], 1000);
  assert.equal(rules.length, 2);
  assert.deepEqual(rules[0], {
    id: 1000, priority: 10, action: { type: "allowAllRequests" },
    condition: { requestDomains: ["example.test"], resourceTypes: ["main_frame", "sub_frame"] },
  });
});

test("sitePatterns covers the site and its subdomains", () => {
  assert.deepEqual(sitePatterns("cnn.com"), ["*://cnn.com/*", "*://*.cnn.com/*"]);
});

test("cosmetic CSS: generic slots everywhere, site slots only on their sites", () => {
  const css = buildCosmetic();
  assert.match(css["generic.css"], /\.adsbygoogle/);
  assert.match(css["generic.css"], /display: none !important/);
  assert.doesNotMatch(css["generic.css"], /ad-slot-header__wrapper/);
  const cnn = SLOTS_BY_SITE.findIndex((s) => s.sites.includes("cnn.com"));
  assert.match(css[`site-${cnn}.css`], /\.ad-slot-header__wrapper/);
});

test("content scripts leave paused sites out", () => {
  const scripts = contentScripts(["example.test"]);
  const generic = scripts.find((s) => s.id === "shield-generic");
  assert.deepEqual(generic.matches, ["http://*/*", "https://*/*"]);
  assert.deepEqual(generic.excludeMatches, sitePatterns("example.test"));
  assert.equal(generic.runAt, "document_start");
  assert.equal(generic.allFrames, true);
  const yt = scripts.find((s) => s.id === "youtube-page");
  assert.equal(yt.world, "MAIN");
  assert.deepEqual(yt.matches, [...sitePatterns("youtube.com"), ...sitePatterns("youtube-nocookie.com")]);
});

test("the committed rules and CSS are what build.mjs makes", () => {
  const out = execFileSync(process.execPath, [join(EXT, "shield", "build.mjs"), "--check"],
    { encoding: "utf8" });
  assert.match(out, /up to date/);
  const committed = JSON.parse(readFileSync(join(EXT, "shield", "rules.json"), "utf8"));
  assert.deepEqual(committed, buildRules());
});
