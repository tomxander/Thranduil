// The address in the words selected on a page, as Search's GoToSelection.swift reads it.
import test from "node:test";
import assert from "node:assert/strict";
import { addressIn, goToTitle, onThatLink, trimmed } from "../../zen/tabs/tranduil-goto.sys.mjs";

const SUFFIXES = new Set(["com", "org", "dev", "uk"]);
const known = host => SUFFIXES.has(host.split(".").pop());
const at = text => addressIn(text, known);

test("a selection that is an address, whole", () => {
  assert.equal(at("example.com"), "https://example.com/");
  assert.equal(at("  https://a.org/b?c=1#d "), "https://a.org/b?c=1#d");
  assert.equal(at("localhost:3000/x"), "http://localhost:3000/x");
  assert.equal(at("192.168.1.20/admin"), "http://192.168.1.20/admin");
  assert.equal(at("8.8.8.8"), "https://8.8.8.8/");
  assert.equal(at("printer.local"), "http://printer.local/");
  assert.equal(at("[::1]:3000"), "http://[::1]:3000/");
});

test("what prose puts round it goes, an address broken over two lines is joined", () => {
  assert.equal(at("(example.com)."), "https://example.com/");
  assert.equal(at("“example.com/docs”,"), "https://example.com/docs");
  assert.equal(at("https://example.com/a/\nlong/path"), "https://example.com/a/long/path");
  assert.equal(trimmed("en.wikipedia.org/wiki/Swift_(language)"), "en.wikipedia.org/wiki/Swift_(language)");
});

test("one address among words is taken; two different ones, or none, give nothing", () => {
  assert.equal(at("see example.com/docs for more"), "https://example.com/docs");
  assert.equal(at("run it at localhost:3000 then"), "http://localhost:3000/");
  assert.equal(at("example.com or example.org"), null);
  assert.equal(at("example.com and again example.com"), "https://example.com/");
  assert.equal(at("I like Node.js a lot"), null);
  assert.equal(at("hello world"), null);
  assert.equal(at(""), null);
  assert.equal(at("x".repeat(3000)), null);
});

test("never mail, scripts, files, version numbers", () => {
  for (const text of ["me@example.com", "mailto:me@example.com", "write to me@example.com today",
    "javascript:alert(1)", "file:///C:/x", "ftp://example.com", "1.2.3", "todo", "about:config"]) {
    assert.equal(at(text), null, text);
  }
});

test("the item's name: no scheme, no lone slash, cut in the middle past 40", () => {
  assert.equal(goToTitle("https://example.com/"), "Go to example.com");
  assert.equal(goToTitle("https://example.com/docs/"), "Go to example.com/docs/");
  const long = goToTitle("https://example.com/" + "a".repeat(30) + "b".repeat(30));
  assert.equal(long, "Go to example.com/aaaaaaaa…" + "b".repeat(19));
});

test("on a link, only words selected on that link count", () => {
  assert.equal(onThatLink("example.com", "Visit example.com now"), true);
  assert.equal(onThatLink("Read Visit example.com now and", "Visit example.com now"), true);
  assert.equal(onThatLink("other.org", "Visit example.com now"), false);
  assert.equal(onThatLink("example.com", ""), false);
});
