// Your own filters for the ad blocker, as Search's custom filters (FilterRules.swift).
// Run: node --test tests/js/filters.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { parse, decide, hidingSheet, patternSource } from "../../zen/shield/tranduil-filters.sys.mjs";

const req = (url, more = {}) => ({ url, type: "script", top: "news.com", thirdParty: true, ...more });

test("||host^ blocks the host and under it, never a lookalike", () => {
  const { network } = parse("||ads.example^");
  assert.equal(decide(network, req("https://ads.example/x.js")), "block");
  assert.equal(decide(network, req("https://cdn.ads.example/x.js")), "block");
  assert.equal(decide(network, req("https://ads.example.org/x.js")), null);
  assert.equal(decide(network, req("https://notads.example/x.js")), null);
});

test("wildcards, separators and anchors", () => {
  const { network } = parse("/banner/*.gif\n|https://track.\nbeacon^");
  assert.equal(decide(network, req("https://a.com/banner/top.gif")), "block");
  assert.equal(decide(network, req("https://track.io/p")), "block");
  assert.equal(decide(network, req("http://track.io/p")), null);
  assert.equal(decide(network, req("https://a.com/beacon?x=1")), "block");
  assert.equal(decide(network, req("https://a.com/beacons")), null);
});

test("options: party, types, domains, match-case", () => {
  const { network } = parse("||cdn.com^$third-party,script\n||own.com^$1p\n||site.net^$domain=a.com|~b.a.com\n||case.com/Ad^$match-case");
  assert.equal(decide(network, req("https://cdn.com/x.js")), "block");
  assert.equal(decide(network, req("https://cdn.com/x.png", { type: "image" })), null);
  assert.equal(decide(network, req("https://cdn.com/x.js", { thirdParty: false })), null);
  assert.equal(decide(network, req("https://own.com/x", { thirdParty: false })), "block");
  assert.equal(decide(network, req("https://site.net/x", { top: "a.com" })), "block");
  assert.equal(decide(network, req("https://site.net/x", { top: "b.a.com" })), null);
  assert.equal(decide(network, req("https://site.net/x", { top: "c.com" })), null);
  assert.equal(decide(network, req("https://case.com/Ad/")), "block");
  assert.equal(decide(network, req("https://case.com/ad/")), null);
});

test("exceptions let a request through; $important still blocks", () => {
  assert.equal(decide(parse("||ads.com^\n@@||ads.com/ok^").network, req("https://ads.com/ok/1")), "allow");
  assert.equal(decide(parse("||ads.com^$important\n@@||ads.com/ok^").network, req("https://ads.com/ok/1")), "block");
});

test("hiding rules: everywhere, or on some sites", () => {
  const { cosmetic } = parse("##.promo\nnews.com,~sport.news.com##.ad-box");
  assert.match(hidingSheet(cosmetic, "news.com"), /\.promo \{ display: none !important; \}\n\.ad-box/);
  assert.equal(hidingSheet(cosmetic, "sport.news.com"), ".promo { display: none !important; }");
  assert.equal(hidingSheet(cosmetic, "other.org"), ".promo { display: none !important; }");
});

test("comments are left out; forms it can't follow exactly are skipped, never half-applied", () => {
  const parsed = parse("! a comment\n[Adblock Plus 2.0]\n||ok.com^\n||x.com^$redirect=noop.js\nexample.com#?#div:has(> .ad)\n/^https?:\\/\\/ads/\n##div { color: red }\n");
  assert.equal(parsed.count, 1);
  assert.equal(parsed.skipped, 4);
});

test("a pattern with nothing to match is no rule", () => {
  assert.equal(patternSource("*"), null);
  assert.equal(patternSource("^"), null);
  assert.equal(patternSource("||"), null);
});
