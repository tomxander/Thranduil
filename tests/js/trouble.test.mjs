// Tranduil's page when a page doesn't load, as Search's Trouble and DNSRetry (Trouble.swift;
// DNSRetry.swift). Run: node --test tests/js/trouble.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { wording, mayRetry, delay, siteLabel, kindOf } from "../../zen/trouble/tranduil-trouble.sys.mjs";

test("Firefox's error codes, as Search's kinds", () => {
  assert.equal(kindOf("dnsNotFound"), "notFound");
  assert.equal(kindOf("connectionFailure"), "refused");
  assert.equal(kindOf("netOffline"), "offline");
  assert.equal(kindOf("netTimeout"), "timeout");
  assert.equal(kindOf("nssFailure2"), "insecure");
  assert.equal(kindOf("somethingElse"), "other");
});

test("two tones: the failure in grey, what became of it in ink", () => {
  assert.deepEqual([wording("notFound").lead, wording("notFound").tail], ["Couldn't find", "this site."]);
  assert.deepEqual([wording("refused").lead, wording("refused").tail], ["The site refused", "the connection."]);
  assert.deepEqual([wording("offline").lead, wording("offline").tail], ["No", "connection."]);
  assert.deepEqual([wording("other").lead, wording("other").tail], ["The page didn't", "load."]);
});

test("the sentence names the site in mono, and says when it's trying again", () => {
  const site = siteLabel("https://www.example.com/a");
  assert.deepEqual(site, { text: "www.example.com", local: false });
  const parts = wording("notFound", site).detail;
  assert.deepEqual(parts.map(p => p.code ?? false), [false, true, false]);
  assert.equal(parts[1].text, "www.example.com");
  assert.match(wording("retrying", site).detail.at(-1).text, /trying again on its own/);
  // A server on this PC gets its own hint.
  const local = siteLabel("http://localhost:2409/");
  assert.deepEqual(local, { text: "localhost:2409", local: true });
  assert.match(wording("refused", local).detail[0].text, /^Nothing answered at /);
  assert.equal(siteLabel("about:blank"), null);
});

test("a failed lookup is asked for again after 1, 3 and 8 seconds, then it stops", () => {
  assert.deepEqual([0, 1, 2, 3].map(delay), [1000, 3000, 8000, null]);
});

test("only a web address with a dot in its name", () => {
  assert.equal(mayRetry("https://example.com/x"), true);
  assert.equal(mayRetry("http://intranet/"), false);
  assert.equal(mayRetry("ftp://example.com/"), false);
  assert.equal(mayRetry("not a url"), false);
});

test("the drawing: two arcs of 140 on the squircle, the mark hatched and outlined", async () => {
  const { artArcs, artSvg } = await import("../../zen/trouble/tranduil-trouble.sys.mjs");
  const arcs = artArcs();
  assert.equal(arcs.length, 2);
  for (const d of arcs) {
    const pts = d.slice(1).split("L").map(p => p.split(" ").map(Number));
    let length = 0;
    for (let i = 1; i < pts.length; i++) {
      length += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    }
    assert.ok(Math.abs(length - 140) < 2, `arc length ${length}`);
    for (const [x, y] of pts) {
      assert.ok(x > 40 && x < 280 && y > 4 && y < 244);
    }
  }
  const svg = artSvg();
  assert.match(svg, /viewBox="0 0 320 248"/);
  assert.match(svg, /stroke-dasharray="4 10"/);
  assert.match(svg, /mask="url\(#tr-bands\)"/);
  assert.doesNotMatch(svg, /<script|on\w+=/i);
});

// The certificate question, as Search's (Dialogs.untrusted, Dialogs.swift:333-400).
import { certWording, loopback } from "../../zen/trouble/tranduil-trouble.sys.mjs";

test("a certificate it can't hold up: Search's question, with this PC", () => {
  const w = certWording("bad.example", true);
  assert.equal(w.lead, "bad.example");
  assert.equal(w.tail, "can't prove who it is");
  assert.equal(w.detail, "Its certificate isn't trusted by this PC. Someone could be reading what you send. Continue only if you know why it looks like this.");
  assert.deepEqual(w.buttons, ["Go Back", "Continue Anyway"]);
});

test("a site that insists on a secure connection can't be continued to", () => {
  const w = certWording("strict.example", false);
  assert.deepEqual(w.buttons, ["Go Back"]);
  assert.match(w.detail, /only ever be reached securely/);
});

test("this PC's own addresses are taken on trust; a .local name or a private address isn't", () => {
  for (const host of ["localhost", "127.0.0.1", "127.8.9.1", "[::1]", "::1"]) {
    assert.equal(loopback(host), true, host);
  }
  for (const host of ["printer.local", "192.168.1.1", "10.0.0.2", "localhost.example.com", "example.com"]) {
    assert.equal(loopback(host), false, host);
  }
});
