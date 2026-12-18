// YouTube's ads, as Search's (YouTubeAds.swift). Run: node --test tests/js/youtube.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { YT_HOSTS, ASK_PARAMS, TILES, youtubeBlocked, youtubeAllowed, pageSource } from "../../zen/shield/tranduil-youtube.sys.mjs";
import { siteBlocked, hidingCss } from "../../zen/shield/tranduil-shield-rules.sys.mjs";

test("the hosts: YouTube's own, with a player", () => {
  assert.deepEqual(YT_HOSTS, ["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com",
    "youtube-nocookie.com", "www.youtube-nocookie.com"]);
});

test("YouTube's ad paths are stopped on YouTube's hosts, never the video", () => {
  for (const path of ["/api/stats/ads?ver=2", "/pagead/viewthroughconversion/1", "/ptracking?pltype=ad",
    "/get_midroll_info?ei=x", "/youtubei/v1/player/ad_break", "/pcs/activeview?x"]) {
    assert.equal(youtubeBlocked("www.youtube.com", path, "www.youtube.com"), true, path);
    assert.equal(siteBlocked("www.youtube.com", path, "example.com"), true, path);
  }
  assert.equal(youtubeBlocked("www.youtube.com", "/api/stats/qoe?adformat=15_2&x=1", null), true);
  assert.equal(youtubeBlocked("www.youtube.com", "/api/stats/qoe?docid=abc", null), false);
  assert.equal(youtubeBlocked("www.youtube.com", "/youtubei/v1/player", null), false);
  assert.equal(youtubeBlocked("rr1---sn.googlevideo.com", "/videoplayback", null), false);
  assert.equal(youtubeBlocked("notyoutube.com", "/pagead/x", null), false);
});

test("Google's ad paths and the ads SDK only from YouTube's pages", () => {
  assert.equal(youtubeBlocked("www.google.com", "/pagead/lvz?x", "www.youtube.com"), true);
  assert.equal(youtubeBlocked("imasdk.googleapis.com", "/js/sdkloader/ima3.js", "youtube-nocookie.com"), true);
  assert.equal(youtubeBlocked("imasdk.googleapis.com", "/js/sdkloader/ima3.js", "news.example"), false);
  assert.equal(youtubeBlocked("www.google.com", "/pagead/lvz", "news.example"), false);
});

test("YouTube's blocker test is let through in YouTube's frames alone", () => {
  assert.equal(youtubeAllowed("static.doubleclick.net", "/instream/ad_status.js", "www.youtube.com"), true);
  assert.equal(youtubeAllowed("static.doubleclick.net", "/instream/ad_status.js", "www.youtube-nocookie.com"), true);
  assert.equal(youtubeAllowed("static.doubleclick.net", "/instream/ad_status.js", "news.example"), false);
  assert.equal(youtubeAllowed("static.doubleclick.net", "/instream/other.js", "www.youtube.com"), false);
});

test("the sponsored tiles are hidden on YouTube, and nowhere else", () => {
  assert.ok(TILES.includes("ytd-ad-slot-renderer"));
  assert.ok(hidingCss("www.youtube.com").includes("ytd-rich-item-renderer:has(ytd-ad-slot-renderer)"));
  assert.ok(!hidingCss("example.com").includes("ytd-ad-slot-renderer"));
});

/** The page script, run in a stand-in page on `host`. */
function page(host, { ask = ASK_PARAMS, fetch } = {}) {
  const listeners = {};
  const sandbox = {
    location: { hostname: host, href: `https://${host}/watch?v=abc`, pathname: "/watch", search: "?v=abc" },
    document: { addEventListener: (t, f) => { listeners[t] = f; }, getElementById: () => null },
    navigator: {}, setTimeout: () => 0, URL, URLSearchParams, TextEncoder, TextDecoder,
    atob, btoa, decodeURIComponent, encodeURIComponent,
  };
  if (fetch) {
    sandbox.fetch = fetch;
  }
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(pageSource({ ask }), sandbox);
  return sandbox;
}

test("the ad schedule comes out of YouTube's data before the player reads it", () => {
  const w = page("www.youtube.com");
  const text = JSON.stringify({ responseContext: {}, playabilityStatus: { status: "OK" },
    videoDetails: { videoId: "abc" }, adPlacements: [1], adSlots: [2], playerAds: [3], adBreakHeartbeatParams: "x" });
  const o = vm.runInContext(`JSON.parse(${JSON.stringify(text)})`, w);
  assert.deepEqual(Object.keys(o).sort(), ["playabilityStatus", "responseContext", "videoDetails"]);
  // Carried inside an answer, too.
  const carried = vm.runInContext(`JSON.parse('{"playerResponse":{"streamingData":{},"adSlots":[1]}}')`, w);
  assert.deepEqual(Object.keys(carried.playerResponse), ["streamingData"]);
});

test("data of any other shape is handed on as it came", () => {
  const w = page("www.youtube.com");
  const o = vm.runInContext(`JSON.parse('{"adSlots":[1],"name":"x"}')`, w);
  assert.deepEqual(Object.keys(o), ["adSlots", "name"]);
});

test("the first page's data is cut as the page sets it", () => {
  const w = page("www.youtube.com");
  vm.runInContext(`window.ytInitialPlayerResponse = { videoDetails: { videoId: "abc" }, adPlacements: [1] }`, w);
  assert.deepEqual(Object.keys(w.ytInitialPlayerResponse), ["videoDetails"]);
});

test("nothing is touched on a host that isn't YouTube's", () => {
  const w = page("example.com");
  const o = vm.runInContext(`JSON.parse('{"responseContext":{},"adSlots":[1]}')`, w);
  assert.deepEqual(Object.keys(o), ["responseContext", "adSlots"]);
});

test("the player's request goes out asking for no ad schedule, the rest as it came", async () => {
  const sent = [];
  const w = page("www.youtube.com", {
    fetch: async (u, init) => { sent.push(init.body); return { status: 200, ok: true, clone: () => ({ text: async () => "{}" }) }; },
  });
  const body = JSON.stringify({ context: { client: { clientName: "WEB" } }, videoId: "abc",
    playbackContext: { contentPlaybackContext: { referer: "https://www.youtube.com/" } } });
  await vm.runInContext(`fetch("https://www.youtube.com/youtubei/v1/player?key=k", { method: "POST", body: ${JSON.stringify(body)} })`, w);
  const out = JSON.parse(sent[0]);
  assert.equal(out.params, ASK_PARAMS);
  assert.equal(out.videoId, "abc");
  assert.equal(out.playbackContext.contentPlaybackContext.referer, "https://www.youtube.com/#reloadxhr");
});

test("turned off (tranduil.shield.youtubeAsk false), the request goes as it came", async () => {
  const sent = [];
  const w = page("www.youtube.com", { ask: null, fetch: async (u, init) => { sent.push(init.body); return {}; } });
  const body = JSON.stringify({ context: { client: { clientName: "WEB" } }, videoId: "abc" });
  await vm.runInContext(`fetch("https://www.youtube.com/youtubei/v1/player", { method: "POST", body: ${JSON.stringify(body)} })`, w);
  assert.equal(sent[0], body);
});

test("the ad reports are answered in the page and never sent", async () => {
  const sent = [];
  const w = page("www.youtube.com", { fetch: async u => { sent.push(u); return {}; } });
  w.Response = class { constructor(b, o) { this.status = o.status; } };
  const r = await vm.runInContext(`fetch("https://www.youtube.com/api/stats/ads?x=1")`, w);
  assert.equal(r.status, 200);
  assert.deepEqual(sent, []);
});
