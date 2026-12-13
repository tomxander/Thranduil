// What the ad and tracker blocker stops, copied from Search (github.com/driceroland/Search at
// 258ef5b): Shield.swift 161-228, YouTubeAds.swift 678-713 and 724-762, SoundCloudAds.swift 23-46.
// Copyright (c) 2026 Office Commun, MIT License (see LICENSES/search.txt).
//
// Search's reasoning, kept short: block third parties whose only job is to watch or to sell; hide
// only the few slots that are reliably an advertisement; first-party requests are the site.

/** Third parties blocked everywhere, with their subdomains (Shield.swift 161-183). */
export const UNWANTED = [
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
  "intergient.com", "btloader.com", "ad-delivery.net", "mentorsticks.com",
  "dns-finder.com", "confiant-integrations.net", "cloudflareinsights.com",
  "smartclip.net", "imrworldwide.com",
];

/** Slots hidden on every site (Shield.swift 194-203). */
export const SLOTS = [
  ".adsbygoogle", "ins.adsbygoogle", "[id^=\"google_ads_\"]",
  "[id^=\"div-gpt-ad\"]", "[id^=\"taboola-\"]", "#taboola-below-article",
  "iframe[src*=\"doubleclick.net\"]", "iframe[src*=\"googlesyndication\"]",
  "iframe[src*=\"amazon-adsystem\"]",
  ".ad-slot", ".ad-slot-container", ".top-banner-ad-container",
  ".ad-leaderboard", ".ad-billboard", ".ad-giga", ".ad-mpu", ".ad-mrec",
  ".ad-unit", ".adunit", ".adslot", ".dfp-ad", ".gpt-ad", ".w_ad",
];

/** YouTube's hosts (YouTubeAds.swift 95-98). */
export const YOUTUBE = ["youtube.com", "youtube-nocookie.com"];

/** The sponsored tiles and banners in YouTube's own pages (YouTubeAds.swift 697-713). */
const YOUTUBE_TILES = [
  "ytd-rich-item-renderer:has(> #content > ytd-ad-slot-renderer)",
  "ytd-rich-item-renderer:has(ytd-ad-slot-renderer)",
  "ytd-rich-section-renderer:has(> #content > ytd-statement-banner-renderer)",
  "ytd-ad-slot-renderer", "ytd-in-feed-ad-layout-renderer", "ytd-display-ad-renderer",
  "ytd-promoted-sparkles-web-renderer", "ytd-promoted-video-renderer",
  "ytd-compact-promoted-video-renderer", "ytd-search-pyv-renderer",
  "ytd-banner-promo-renderer", "ytd-statement-banner-renderer",
  "ytd-video-masthead-ad-v3-renderer", "#masthead-ad",
  "ytd-companion-slot-renderer", "ytd-action-companion-ad-renderer",
  "ytd-player-legacy-desktop-watch-ads-renderer",
  "ytm-rich-item-renderer:has(> ad-slot-renderer)", "ad-slot-renderer",
  "ytm-promoted-sparkles-web-renderer", "ytm-companion-ad-renderer",
];

/**
 * Slots hidden only on some sites, each with its subdomains (Shield.swift 209-215, the Reddit
 * list 222-225, YouTube's tiles and SoundCloud's banner box).
 */
export const SLOTS_BY_SITE = [
  { sites: ["as.com", "elpais.com"], selectors: [".ad"] },
  { sites: ["theguardian.com"], selectors: [".top-fronts-banner-ad-container"] },
  { sites: ["independent.co.uk", "the-independent.com"], selectors: ["#billboard-wrapper"] },
  { sites: ["cnn.com"], selectors: [".ad-slot-header__wrapper"] },
  { sites: ["albumoftheyear.org"], selectors: [".headerAd", ".homePageAdSquare"] },
  { sites: ["reddit.com"], selectors: [
    "shreddit-ad-post", "shreddit-comments-page-ad", "shreddit-sidebar-ad",
    "shreddit-dynamic-ad-link", "comment-tree-ad", ".promotedlink",
  ] },
  { sites: YOUTUBE, selectors: YOUTUBE_TILES },
  { sites: ["soundcloud.com"], selectors: [".bannerAd"] },
];

/** YouTube's ad paths on its own hosts (YouTubeAds.swift 678-681). */
export const YOUTUBE_PATHS = [
  "/api/stats/ads", "/pagead/", "/ptracking", "/get_midroll_info",
  "/youtubei/v1/player/ad_break", "/pcs/activeview",
];

/** Page scripts, each only on its own sites. world MAIN runs as the page; ISOLATED beside it. */
export const PAGE_SCRIPTS = [
  { id: "youtube-page", file: "shield/youtube-page.js", sites: YOUTUBE, world: "MAIN" },
  { id: "youtube-skipper", file: "shield/youtube-skipper.js", sites: YOUTUBE, world: "ISOLATED" },
  { id: "adwalls-youmath", file: "shield/adwalls-youmath.js", sites: ["youmath.it"], world: "MAIN",
    mainFrameOnly: true },
  { id: "adwalls-chimica", file: "shield/adwalls-chimica.js", sites: ["chimica-online.it"],
    world: "MAIN", mainFrameOnly: true },
];
