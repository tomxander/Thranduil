// Turns lists.js into what Chromium runs: declarativeNetRequest rules (blocked before the request
// is made), CSS files that hide ad slots before first paint, and the content scripts that carry
// them. Pure functions; build.mjs writes the static files, shield.js registers the rest.
import { PAGE_SCRIPTS, SLOTS, SLOTS_BY_SITE, UNWANTED, YOUTUBE, YOUTUBE_PATHS } from "./lists.js";

const SOUNDCLOUD = ["soundcloud.com"];

/** The static ruleset, rules.json. */
export function buildRules() {
  const rules = [];
  const add = (rule) => rules.push({ id: rules.length + 1, priority: 1, ...rule });
  for (const domain of UNWANTED) {
    add({ action: { type: "block" }, condition: { requestDomains: [domain], domainType: "thirdParty" } });
  }
  for (const path of YOUTUBE_PATHS) {
    add({ action: { type: "block" }, condition: { urlFilter: `||youtube.com${path}` } });
  }
  // The player's quality reports for an ad, never the video's own.
  add({ action: { type: "block" },
    condition: { regexFilter: "^https?://([^/]+\\.)?youtube\\.com/api/stats/qoe\\?.*adformat=" } });
  // Google's ad paths and the video ads SDK, only from YouTube's pages: other sites' players may
  // need the SDK to play at all.
  for (const urlFilter of ["||google.com/pagead/", "||imasdk.googleapis.com/"]) {
    add({ action: { type: "block" }, condition: { urlFilter, initiatorDomains: [...YOUTUBE] } });
  }
  // YouTube's own blocker test: let through on YouTube's pages only.
  add({ priority: 2, action: { type: "allow" },
    condition: { urlFilter: "||static.doubleclick.net/instream/ad_status.js", initiatorDomains: [...YOUTUBE] } });
  // SoundCloud's audio ads come from its own API; its banner scripts only from its own pages.
  add({ action: { type: "block" },
    condition: { regexFilter: "^https?://api-v2\\.soundcloud\\.com(:[0-9]+)?/audio-ads" } });
  for (const domain of ["adswizz.com", "htlbid.com"]) {
    add({ action: { type: "block" }, condition: { requestDomains: [domain], initiatorDomains: SOUNDCLOUD } });
  }
  return rules;
}

/** Dynamic rules for the sites the blocker is off for: everything their pages load is allowed. */
export function pausedRules(sites, firstId = 1000) {
  return sites.map((site, i) => ({
    id: firstId + i, priority: 10, action: { type: "allowAllRequests" },
    condition: { requestDomains: [site], resourceTypes: ["main_frame", "sub_frame"] },
  }));
}

/** Match patterns for a site and its subdomains, http and https. */
export function sitePatterns(site) {
  return [`*://${site}/*`, `*://*.${site}/*`];
}

const hide = (selectors) => `${selectors.join(",\n")} {\n  display: none !important;\n}\n`;

/** The cosmetic CSS files, by name under shield/cosmetic/. */
export function buildCosmetic() {
  const files = { "generic.css": hide(SLOTS) };
  SLOTS_BY_SITE.forEach((entry, i) => { files[`site-${i}.css`] = hide(entry.selectors); });
  return files;
}

/** The content scripts to register, with paused sites left out. */
export function contentScripts(paused) {
  const excludeMatches = paused.flatMap(sitePatterns);
  const base = { runAt: "document_start", persistAcrossSessions: true, excludeMatches };
  const scripts = [{ id: "shield-generic", css: ["shield/cosmetic/generic.css"],
    matches: ["http://*/*", "https://*/*"], allFrames: true, ...base }];
  SLOTS_BY_SITE.forEach((entry, i) => {
    scripts.push({ id: `shield-site-${i}`, css: [`shield/cosmetic/site-${i}.css`],
      matches: entry.sites.flatMap(sitePatterns), allFrames: true, ...base });
  });
  for (const s of PAGE_SCRIPTS) {
    scripts.push({ id: s.id, js: [s.file], matches: s.sites.flatMap(sitePatterns),
      allFrames: !s.mainFrameOnly, world: s.world, ...base });
  }
  return scripts;
}
