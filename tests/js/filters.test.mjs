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

// Filter subscriptions (CustomFilters.swift: subscriptionURL, update, the daily refresh).
import { subscriptionURL, match, dueLists, DAY } from "../../zen/shield/tranduil-filters.sys.mjs";

test("a list's address: https only, its host in lower case, no fragment, no name or password", () => {
  assert.equal(subscriptionURL(" https://EasyList.to/easylist/easylist.txt#x "), "https://easylist.to/easylist/easylist.txt");
  assert.equal(subscriptionURL("https://example.com"), "https://example.com/");
  assert.equal(subscriptionURL("https://example.com:443/a.txt"), "https://example.com/a.txt");
  assert.equal(subscriptionURL("http://example.com/a.txt"), null);
  assert.equal(subscriptionURL("https://me:pw@example.com/a.txt"), null);
  assert.equal(subscriptionURL("file:///C:/a.txt"), null);
  assert.equal(subscriptionURL("not an address"), null);
});

test("the index answers as reading every rule does", () => {
  const text = [
    "||ads.example^", "||cdn.track.io/pixel", "/banner/*.gif", "beacon^", "-advert-", "*/adx/*",
    "@@||ads.example/ok^", "||important.io^$important", "@@||important.io^", "/promo$image",
    "||only3p.net^$third-party", "|https://start.", "end.js|", "track$domain=news.com|~sub.news.com",
  ].join("\n");
  const parsed = parse(text);
  const urls = [
    "https://ads.example/x.js", "https://cdn.ads.example/y", "https://ads.example/ok/1", "https://ads.example.org/x",
    "https://cdn.track.io/pixel.gif", "https://cdn.track.io/pixels", "https://a.com/banner/top.gif", "https://a.com/banners/top.gif",
    "https://a.com/beacon?x=1", "https://a.com/beacons", "https://a.com/x-advert-y.js", "https://a.com/adx/1",
    "https://important.io/a", "https://a.com/promo.png", "https://only3p.net/a", "https://start.io/x",
    "https://a.com/end.js", "https://a.com/end.json", "https://a.com/track.js", "https://a.com/nothing",
  ];
  for (const url of urls) {
    for (const [type, top, thirdParty] of [["script", "news.com", true], ["image", "sub.news.com", false], ["xhr", null, true]]) {
      const req = { url, type, top, thirdParty };
      assert.equal(match(parsed, req), decide(parsed.network, req), `${url} ${type} ${top}`);
    }
  }
});

test("a list is due a day after it was last tried, and a new one at once", () => {
  const now = 10 * DAY;
  assert.deepEqual(dueLists(["a", "b", "c"], { a: now - DAY - 1, b: now - 60, c: undefined }, now), ["a", "c"]);
  assert.deepEqual(dueLists(["a"], { a: now - 60 }, now, true), ["a"]);
});
