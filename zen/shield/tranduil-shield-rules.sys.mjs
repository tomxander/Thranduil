/* Tranduil: the ad blocker's rules, Search's own (Shield.swift). Nothing is downloaded: the list is
 * part of Tranduil, as it is part of Search, so the blocker makes no connection of its own.
 *
 * Third parties whose only job is to watch or to sell are stopped before a request is made; a site's
 * own requests are untouched. A short list of slots that are reliably an ad and nothing else is
 * hidden everywhere, the plainer ones only on the sites they're named for. Off for a site (and its
 * subdomains) when it breaks.
 *
 * The pure parts, so node can test them (tests/js/shield.test.mjs). YouTube's own rules are in
 * tranduil-youtube.sys.mjs (YouTubeAds.swift).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

import { youtubeBlocked, TILES } from "./tranduil-youtube.sys.mjs";

export const UNWANTED = Object.freeze([
  "doubleclick.net", "googlesyndication.com", "googleadservices.com",
  "googletagservices.com", "google-analytics.com", "googletagmanager.com",
  "adservice.google.com", "amazon-adsystem.com", "adnxs.com", "adsrvr.org",
  "criteo.com", "criteo.net", "taboola.com", "outbrain.com",
  "rubiconproject.com", "pubmatic.com", "openx.net", "casalemedia.com",
  "smartadserver.com", "sharethrough.com", "indexww.com", "bidswitch.net",
  "33across.com", "teads.tv", "moatads.com", "adroll.com",
  "scorecardresearch.com", "quantserve.com", "chartbeat.com",
  "hotjar.com", "mouseflow.com", "fullstory.com", "clarity.ms",
  "mixpanel.com", "amplitude.com", "segment.com", "segment.io",
  "branch.io", "appsflyer.com", "adjust.com", "analytics.tiktok.com",
  "connect.facebook.net", "ads-twitter.com", "analytics.twitter.com",
  // Playwire's ad stack and the scripts that come with it to bring ads back past a blocker.
  "intergient.com", "btloader.com", "ad-delivery.net", "mentorsticks.com",
  "dns-finder.com", "confiant-integrations.net", "cloudflareinsights.com",
  // RaiPlay's display and video ads, and Nielsen's audience measurement.
  "smartclip.net", "imrworldwide.com",
]);

/** The few slots that are reliably an advertisement and nothing else, kept deliberately short. */
export const SLOTS = Object.freeze([
  ".adsbygoogle", "ins.adsbygoogle", '[id^="google_ads_"]',
  '[id^="div-gpt-ad"]', '[id^="taboola-"]', "#taboola-below-article",
  'iframe[src*="doubleclick.net"]', 'iframe[src*="googlesyndication"]',
  'iframe[src*="amazon-adsystem"]',
  ".ad-slot", ".ad-slot-container", ".top-banner-ad-container",
  ".ad-leaderboard", ".ad-billboard", ".ad-giga", ".ad-mpu", ".ad-mrec",
  ".ad-unit", ".adunit", ".adslot", ".dfp-ad", ".gpt-ad", ".w_ad",
]);

/** Slots too plain to hide everywhere, only on the sites EasyList's own rules hide them on. */
export const SLOTS_BY_SITE = Object.freeze([
  { sites: ["as.com", "elpais.com"], selector: ".ad" },
  { sites: ["theguardian.com"], selector: ".top-fronts-banner-ad-container" },
  { sites: ["independent.co.uk", "the-independent.com"], selector: "#billboard-wrapper" },
  { sites: ["cnn.com"], selector: ".ad-slot-header__wrapper" },
  { sites: ["albumoftheyear.org"], selector: ".headerAd, .homePageAdSquare" },
  // Reddit's promoted posts; a normal post is a shreddit-post, never one of these.
  {
    sites: ["reddit.com"],
    selector: "shreddit-ad-post, shreddit-comments-page-ad, shreddit-sidebar-ad, shreddit-dynamic-ad-link, comment-tree-ad, .promotedlink",
  },
  // SoundCloud's box round an ad slot, its "Go ad-free" line over nothing (SoundCloudAds.swift:28).
  { sites: ["soundcloud.com"], selector: ".bannerAd" },
  // YouTube's sponsored tiles, banners and promoted cards (YouTubeAds.tiles).
  { sites: ["youtube.com"], selector: TILES.join(", ") },
]);

/** SoundCloud's own ads, which the third-party list never reaches (SoundCloudAds.swift): the audio
 * ads between tracks come from its own API, so that one address is stopped wherever it's asked
 * from, and the player plays the track at once. Aditude's and AdsWizz's scripts, loaded only for ads,
 * are stopped on SoundCloud's pages alone: podcast players elsewhere fetch episodes through AdsWizz. */
export function siteBlocked(host, path, top) {
  // YouTube's (tranduil-youtube.sys.mjs): `path` carries its query for the ad quality reports.
  if (youtubeBlocked(host, path, top)) {
    return true;
  }
  const h = clean(host);
  if (h == "api-v2.soundcloud.com" && /^\/audio-ads(\/|\?|$)/.test(path ?? "")) {
    return true;
  }
  const t = clean(top);
  return !!t && under("soundcloud.com", t) && (under("adswizz.com", h) || under("htlbid.com", h));
}

function clean(host) {
  return String(host ?? "").toLowerCase().replace(/^\.+|\.+$/g, "");
}

/** Whether `host` is `site` or under it: example.com covers news.example.com, never
 *  notexample.com or example.com.evil. */
function under(site, host) {
  return host == site || host.endsWith("." + site);
}

/** Whether a request to this host is one Search stops (Shield.networkFilter). */
export function unwanted(host) {
  const h = clean(host);
  return !!h && UNWANTED.some(d => under(d, h));
}

/** A typed site as Search reads it (SiteAccess.host): lower case, no scheme, path, "*." or
 *  leading "www."; null when it isn't a host. */
export function normalizedHost(text) {
  let t = String(text ?? "").trim().toLowerCase();
  if (!t) {
    return null;
  }
  if (!t.includes("://")) {
    t = "http://" + t;
  }
  let host;
  try {
    host = new URL(t).hostname;
  } catch (e) {
    return null;
  }
  if (host.startsWith("*.")) {
    host = host.slice(2);
  }
  host = host.replace(/\.+$/, "");
  if (host.startsWith("www.") && host.slice(4).includes(".")) {
    host = host.slice(4);
  }
  if (!host || !/^[a-z0-9._-]+$/.test(host) || host.startsWith(".") || host.includes("..")) {
    return null;
  }
  return host;
}

/** Whether blocking is off for this host (Shield.isPaused): a site covers its subdomains; a single
 *  label (localhost) is matched only exactly. */
export function isPaused(paused, host) {
  if (!host) {
    return false;
  }
  const h = clean(host);
  return (paused ?? []).some(site => h == site || (site.includes(".") && h.endsWith("." + site)));
}

/** The hiding sheet for a page on this host. */
export function hidingCss(host) {
  const h = clean(host);
  const selectors = [SLOTS.join(", ")];
  for (const entry of SLOTS_BY_SITE) {
    if (entry.sites.some(site => under(site, h))) {
      selectors.push(entry.selector);
    }
  }
  return `${selectors.join(", ")} { display: none !important; }`;
}
