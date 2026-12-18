// The ad blocker's rules, as Search's Shield (Shield.swift).
// Run: node --test tests/js/shield.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  UNWANTED, unwanted, normalizedHost, isPaused, hidingCss, SLOTS,
} from "../../zen/shield/tranduil-shield-rules.sys.mjs";

test("Search's list of third parties whose only job is to watch or to sell", () => {
  assert.equal(UNWANTED.length, 53);
  for (const d of ["doubleclick.net", "google-analytics.com", "taboola.com", "clarity.ms", "imrworldwide.com"]) {
    assert.ok(UNWANTED.includes(d), d);
  }
});

test("a host is unwanted when it is one of them or under one, never a look-alike", () => {
  assert.equal(unwanted("doubleclick.net"), true);
  assert.equal(unwanted("stats.g.doubleclick.net"), true);
  assert.equal(unwanted("DoubleClick.NET."), true);
  assert.equal(unwanted("notdoubleclick.net"), false);
  assert.equal(unwanted("doubleclick.net.example.com"), false);
  assert.equal(unwanted("adservice.google.com"), true);
  assert.equal(unwanted("www.google.com"), false);
  assert.equal(unwanted(""), false);
  assert.equal(unwanted(null), false);
});

test("a typed site is read as Search reads it (SiteAccess.host)", () => {
  assert.equal(normalizedHost("  https://www.Example.com/path "), "example.com");
  assert.equal(normalizedHost("*.news.example.com"), "news.example.com");
  assert.equal(normalizedHost("www.com"), "www.com");
  assert.equal(normalizedHost("example.com."), "example.com");
  assert.equal(normalizedHost("exa mple.com"), null);
  assert.equal(normalizedHost(""), null);
  assert.equal(normalizedHost("http://"), null);
});

test("a site it's off for covers its subdomains; a single label only itself", () => {
  assert.equal(isPaused(["example.com"], "example.com"), true);
  assert.equal(isPaused(["example.com"], "news.example.com"), true);
  assert.equal(isPaused(["example.com"], "notexample.com"), false);
  assert.equal(isPaused(["localhost"], "localhost"), true);
  assert.equal(isPaused(["localhost"], "a.localhost"), false);
  assert.equal(isPaused([], "example.com"), false);
  assert.equal(isPaused(["example.com"], null), false);
});

test("the slots everywhere, and the plainer ones only on their own sites", () => {
  const anywhere = hidingCss("example.org");
  assert.ok(anywhere.startsWith(SLOTS.join(", ")));
  assert.ok(anywhere.includes("display: none !important"));
  assert.ok(!anywhere.includes(".top-fronts-banner-ad-container"));
  assert.ok(!anywhere.includes("shreddit-ad-post"));
  assert.ok(hidingCss("www.theguardian.com").includes(".top-fronts-banner-ad-container"));
  assert.ok(hidingCss("elpais.com").includes(".ad {") || hidingCss("elpais.com").includes(".ad,"));
  assert.ok(hidingCss("old.reddit.com").includes("shreddit-ad-post"));
  assert.ok(!hidingCss("notreddit.com").includes("shreddit-ad-post"));
});

test("SoundCloud: its audio ads stopped anywhere, its ad scripts on SoundCloud only, its banner box hidden", async () => {
  const { siteBlocked, hidingCss } = await import("../../zen/shield/tranduil-shield-rules.sys.mjs");
  assert.equal(siteBlocked("api-v2.soundcloud.com", "/audio-ads", "soundcloud.com"), true);
  assert.equal(siteBlocked("api-v2.soundcloud.com", "/audio-ads?track=1", "soundcloud.com"), true);
  assert.equal(siteBlocked("api-v2.soundcloud.com", "/tracks/1", "soundcloud.com"), false);
  assert.equal(siteBlocked("cdn.adswizz.com", "/x.js", "soundcloud.com"), true);
  assert.equal(siteBlocked("htlbid.com", "/v3/soundcloud.js", "m.soundcloud.com"), true);
  // Podcast players elsewhere fetch their episodes through AdsWizz.
  assert.equal(siteBlocked("cdn.adswizz.com", "/episode.mp3", "pocketcasts.com"), false);
  assert.equal(siteBlocked("adswizz.com.evil", "/", "soundcloud.com"), false);
  assert.match(hidingCss("soundcloud.com"), /\.bannerAd/);
});
