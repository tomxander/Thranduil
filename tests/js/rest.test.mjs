// The site in place of the tab's title, as Search's AtRest (AtRest.swift:44-120).
// Run: node --test tests/js/rest.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { atRest, said, text } from "../../zen/tabs/tranduil-rest.sys.mjs";

// Registrable domains for the hosts these tests use, as Firefox's eTLD service gives them.
const base = host => {
  const parts = host.split(".");
  if (parts.length < 2) {
    return null;
  }
  return host.endsWith(".co.uk") ? parts.slice(-3).join(".") : parts.slice(-2).join(".");
};
const web = (url, displayHost) => {
  const u = new URL(url);
  return atRest({ scheme: u.protocol.slice(0, -1), asciiHost: u.hostname, displayHost: displayHost ?? u.hostname,
    port: u.port ? Number(u.port) : -1, path: u.pathname, baseDomain: base });
};

test("the registrable domain, with what comes before it dim and never www", () => {
  assert.deepEqual(web("https://gist.github.com/x"), { kind: "secure", lead: "gist.", name: "github.com", tail: "" });
  assert.deepEqual(web("https://www.bbc.co.uk/news"), { kind: "secure", lead: "", name: "bbc.co.uk", tail: "" });
  assert.deepEqual(web("https://a.b.bbc.co.uk/"), { kind: "secure", lead: "a.b.", name: "bbc.co.uk", tail: "" });
});

test("a port that isn't the scheme's own comes after, dim", () => {
  assert.equal(web("https://example.com:8443/").tail, ":8443");
  assert.equal(web("http://localhost:3000/").tail, ":3000");
});

test("plain http is not secure, except on this PC", () => {
  assert.equal(web("http://example.com/").kind, "notSecure");
  assert.equal(web("http://localhost/").kind, "secure");
  assert.equal(web("http://127.0.0.1:8080/").kind, "secure");
  assert.equal(web("http://dev.localhost/").kind, "secure");
});

test("an address stays an address", () => {
  assert.deepEqual(web("https://192.168.1.4/"), { kind: "secure", lead: "", name: "192.168.1.4", tail: "" });
  assert.equal(web("http://[::1]:5000/").name, "[::1]");
});

test("a file says its name; not a website says so; new tabs say nothing", () => {
  assert.deepEqual(atRest({ scheme: "file", path: "/C:/Users/me/notes.md" }), { kind: "file", lead: "", name: "notes.md", tail: "" });
  assert.equal(atRest({ scheme: "file", path: "/" }).name, "File");
  assert.equal(atRest({ scheme: "about", path: "newtab" }), null);
  assert.equal(atRest({ scheme: "moz-extension", path: "/x.html" }).name, "Extension page");
  assert.equal(atRest({ scheme: "data", path: "text/html,hi" }).name, "Not a website");
});

test("with the setting off only a warning is said: plain http, or a look-alike name shown as punycode", () => {
  assert.equal(said(web("https://github.com/"), false), null);
  assert.ok(said(web("https://github.com/"), true));
  assert.ok(said(web("http://example.com/"), false));
  // Firefox shows an unsafe name as its punycode.
  assert.ok(said(web("https://xn--pple-43d.com/", "xn--pple-43d.com"), false));
  // A safe name in its own alphabet is not a warning.
  assert.equal(said(web("https://xn--bcher-kva.de/", "bücher.de"), false), null);
});

test("read aloud as one line", () => {
  assert.equal(text(web("http://shop.example.com:81/")), "Not secure — shop.example.com:81");
});
