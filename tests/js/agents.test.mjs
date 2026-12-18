// Coding agents using Tranduil, as Search's AgentControl (AgentControlTests.swift).
// Run: node --test tests/js/agents.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  Consent, address, mayLoad, key, secretField, Gate, LIMITS, clientName, sameSecret, redactAddress, scrubbed,
  typeable, settled, shotWidth, paintedBoxes, TRUST, AGENT_PROGRAMS, launcherRefusal, requirementOf, Trust,
} from "../../zen/agents/tranduil-agent-rules.sys.mjs";

test("a connection says hello once, then waits for your answer", () => {
  const c = new Consent();
  assert.deepEqual(c.verdict("open"), { refuse: "hello_first" });
  assert.deepEqual(c.verdict("hello"), { go: true });
  assert.equal(c.hello(), true);
  assert.equal(c.hello(), false);
  assert.deepEqual(c.verdict("open"), { wait: true });
  c.answer(true, false);
  assert.deepEqual(c.verdict("open"), { go: true });
  assert.deepEqual(c.verdict("hello"), { refuse: "said_hello" });
  c.end();
  assert.deepEqual(c.verdict("open"), { refuse: "stopped" });
});

test("Don't Allow refuses, and an answer counts only while the question is up", () => {
  const c = new Consent();
  c.answer(true, true);
  assert.equal(c.state, "connected");
  c.hello();
  c.answer(false, true);
  assert.deepEqual(c.verdict("tabs"), { refuse: "not_allowed" });
  assert.equal(c.seesTabs, false);
});

test("its own tabs it reads and drives; yours only read, and only if you said so", () => {
  const c = new Consent();
  c.hello();
  c.answer(true, false);
  assert.equal(c.may("drive", true), true);
  assert.equal(c.may("read", false), false);
  const d = new Consent();
  d.hello();
  d.answer(true, true);
  assert.equal(d.may("read", false), true);
  assert.equal(d.may("drive", false), false);
});

test("addresses: http and https with a host, no name or password; a bare host is https", () => {
  assert.equal(address("example.com"), "https://example.com/");
  assert.equal(address(" https://a.org/x?y=1 "), "https://a.org/x?y=1");
  assert.equal(address("http://localhost:8080/"), "http://localhost:8080/");
  for (const bad of ["", "file:///C:/x", "about:config", "chrome://browser/content/browser.xhtml",
    "javascript:alert(1)", "https://user:pw@a.com/", "a b.com", "moz-extension://x/y", "ftp://a.com"]) {
    assert.equal(address(bad), null, bad);
  }
});

test("a page in an agent's tab goes only to the web and the pages the web makes", () => {
  for (const ok of ["https://a.com/", "http://a.com/", "about:blank", "blob:https://a.com/1", "data:text/html,x"]) {
    assert.equal(mayLoad(ok), true, ok);
  }
  for (const bad of ["about:preferences", "file:///C:/", "chrome://x/", "mailto:a@b.c", "ms-settings:", "resource://x"]) {
    assert.equal(mayLoad(bad), false, bad);
  }
});

test("keys: named keys and characters, shift and alt; ctrl only before a named key; never the Windows key", () => {
  assert.deepEqual(key("Enter"), { key: "Enter", code: "Enter", shift: false, alt: false, ctrl: false });
  assert.deepEqual(key("shift+Tab"), { key: "Tab", code: "Tab", shift: true, alt: false, ctrl: false });
  assert.deepEqual(key("ctrl+ArrowLeft").ctrl, true);
  assert.equal(key("a").key, "a");
  assert.equal(key("shift++").key, "+");
  assert.equal(key("space").key, " ");
  for (const bad of ["ctrl+a", "ctrl+v", "meta+a", "win+r", "cmd+w", "", "ab", "\n", "hyper+a"]) {
    assert.equal(key(bad), null, bad);
  }
});

test("password, card and one-time-code fields are secret", () => {
  assert.equal(secretField({ type: "password" }), true);
  assert.equal(secretField({ type: "text", autocomplete: "cc-number" }), true);
  assert.equal(secretField({ type: "text", autocomplete: "one-time-code" }), true);
  assert.equal(secretField({ type: "tel", autocomplete: "cc-csc" }), true);
  assert.equal(secretField({ type: "text", autocomplete: "email" }), false);
  assert.equal(secretField({ type: "text" }), false);
});

test("the gate: 16 at most, and quiet for 10 seconds after a refusal", () => {
  assert.deepEqual(LIMITS, { most: 16, quiet: 10000, idle: 8000, letGo: 300000 });
  const g = new Gate();
  assert.equal(g.mayConnect(0, 0), true);
  assert.equal(g.mayConnect(16, 0), false);
  g.refused(1000);
  assert.equal(g.mayConnect(0, 5000), false);
  assert.equal(g.mayConnect(0, 11000), true);
});

test("a client's name is short plain text", () => {
  assert.equal(clientName("Claude Code"), "Claude Code");
  assert.equal(clientName("  x\u202Ey\n "), "xy");
  assert.equal(clientName('“Claude” "Code"'), "Claude Code");
  assert.equal(clientName(""), "A program");
  assert.equal(clientName("a".repeat(80)).length, 40);
});

test("the secret is compared whole", () => {
  assert.equal(sameSecret("abc123", "abc123"), true);
  assert.equal(sameSecret("abc123", "abc124"), false);
  assert.equal(sameSecret("abc", "abc123"), false);
  assert.equal(sameSecret(undefined, "abc"), false);
});

test("an address as an agent is given it: passwords, codes and tokens redacted, as Search's", () => {
  assert.equal(redactAddress("https://a.com/done?who=Ada&pw=hunter2&news=on"),
    "https://a.com/done?who=Ada&pw=redacted&news=on");
  assert.equal(redactAddress("https://a.com/cb#access_token=abc&state=1"), "https://a.com/cb#access_token=redacted&state=1");
  assert.equal(redactAddress("https://a.com/?q=cats&page=2"), "https://a.com/?q=cats&page=2");
  assert.equal(redactAddress("https://a.com/?password="), "https://a.com/?password=");
  assert.equal(scrubbed("Went to https://a.com/x?otp=123456. Then on."), "Went to https://a.com/x?otp=redacted. Then on.");
});

test("text an agent types has no control characters but tab and newline", () => {
  assert.equal(typeable("hello\tworld\n"), true);
  assert.equal(typeable("cut\u000b"), false);
  assert.equal(typeable("yank\u0019"), false);
});

test("a click counts only once the question has been up half a second", () => {
  assert.equal(settled(1000, 1400), false);
  assert.equal(settled(1000, 1500), true);
});

test("a picture is 200 to 2560 wide, as Search's shot", () => {
  assert.equal(shotWidth(undefined), null);
  assert.equal(shotWidth(50), 200);
  assert.equal(shotWidth(900), 900);
  assert.equal(shotWidth(9000), 2560);
  assert.equal(shotWidth("wide"), null);
});

test("what a picture blacks out: each box scaled to its pixels and kept inside it", () => {
  assert.deepEqual(paintedBoxes([[10, 20, 30, 40]], 2, 1000, 1000), [[20, 40, 60, 80]]);
  // Half off the left and top: what is inside is still covered.
  assert.deepEqual(paintedBoxes([[-5, -5, 20, 20]], 1, 100, 100), [[0, 0, 15, 15]]);
  // Outside the picture, or not a box: nothing.
  assert.deepEqual(paintedBoxes([[200, 200, 10, 10], [1, 2, 3], "x"], 1, 100, 100), []);
  // Rounded outwards, so no sliver of a field shows.
  assert.deepEqual(paintedBoxes([[1.5, 1.5, 2, 2]], 1, 100, 100), [[1, 1, 3, 3]]);
});


// AgentTrust.swift (AgentTrustTests.swift): "Always allow", by the program that started the client.
const DAY = 86400000;
const CLAUDE = { path: "C:\\Users\\a\\.local\\bin\\claude.exe", signed: true, signer: "Anthropic, PBC" };

test("only an agent's own program, signed by its maker, can be remembered", () => {
  assert.deepEqual(AGENT_PROGRAMS, [{ name: "claude.exe", signer: "Anthropic, PBC" }]);
  assert.equal(launcherRefusal(CLAUDE), null);
  assert.equal(requirementOf(CLAUDE), "claude.exe signed by Anthropic, PBC");
  assert.equal(launcherRefusal({ ...CLAUDE, signed: false }), "claude.exe, which started it, isn't signed");
  assert.equal(launcherRefusal({ ...CLAUDE, signer: "" }), "claude.exe, which started it, isn't signed");
  assert.equal(launcherRefusal({ path: "C:\\Python\\python.exe", signed: true, signer: "Python Software Foundation" }),
    "it was started by python.exe, which isn't an agent's own program Tranduil knows");
  // The name alone is never enough, nor the signer alone.
  assert.match(launcherRefusal({ ...CLAUDE, signer: "Someone Else" }), /isn't an agent's own program/);
  assert.match(launcherRefusal({ path: "C:\\x\\node.exe", signed: true, signer: "Anthropic, PBC" }), /node\.exe/);
  assert.equal(launcherRefusal(null), "Tranduil couldn't tell which program started it");
  assert.equal(requirementOf({ ...CLAUDE, signed: false }), null);
});

test("remembered for 30 days at most, and 7 after it was last let in", () => {
  assert.equal(TRUST.lasts, 30 * DAY);
  assert.equal(TRUST.idleLasts, 7 * DAY);
  const trust = new Trust();
  assert.equal(trust.remember("Claude Code", CLAUDE, 0), true);
  assert.ok(trust.match("Claude Code", CLAUDE, 6 * DAY));
  trust.used(trust.remembered[0].id, CLAUDE.path, 6 * DAY);
  assert.ok(trust.match("Claude Code", CLAUDE, 12 * DAY));
  assert.equal(trust.match("Claude Code", CLAUDE, 13 * DAY + 1), null);
  const again = new Trust();
  again.remember("Claude Code", CLAUDE, 0);
  for (let day = 6; day < 30; day += 6) {
    again.used(again.remembered[0].id, CLAUDE.path, day * DAY);
  }
  assert.equal(again.match("Claude Code", CLAUDE, 30 * DAY), null);
});

test("let in only by the same name and a program that still passes", () => {
  const trust = new Trust();
  trust.remember("Claude Code", CLAUDE, 0);
  assert.equal(trust.match("Codex", CLAUDE, 1), null);
  assert.equal(trust.match("Claude Code", { ...CLAUDE, signed: false }, 1), null);
  assert.equal(trust.match("Claude Code", { ...CLAUDE, signer: "Someone Else" }, 1), null);
  assert.equal(trust.match("Claude Code", null, 1), null);
  // Updated in place: a new folder is still the same program.
  assert.ok(trust.match("Claude Code", { ...CLAUDE, path: "D:\\other\\claude.exe" }, 1));
  // What can't be remembered isn't.
  assert.equal(trust.remember("Python", { path: "C:\\p\\python.exe", signed: true, signer: "Python Software Foundation" }, 0), false);
  assert.equal(trust.remembered.length, 1);
});

test("Stop asks again until Always allow is ticked again; Forget forgets", () => {
  const saved = [];
  const trust = new Trust([], list => saved.push(list));
  trust.remember("Claude Code", CLAUDE, 0);
  trust.suspend("Claude Code");
  assert.equal(trust.match("Claude Code", CLAUDE, 1), null);
  assert.equal(trust.remembered[0].suspended, true);
  trust.resume("Claude Code");
  assert.ok(trust.match("Claude Code", CLAUDE, 1));
  trust.forget(trust.remembered[0].id);
  assert.equal(trust.remembered.length, 0);
  assert.equal(saved.length, 4);
  trust.remember("Claude Code", CLAUDE, 0);
  trust.forgetAll();
  assert.deepEqual(saved.at(-1), []);
});

test("what has run out is forgotten when read back; a list that isn't one is nobody", () => {
  const kept = [{ client: "Claude Code", requirement: "claude.exe signed by Anthropic, PBC", signer: "Anthropic, PBC",
    path: "x", added: 0, used: 0 }];
  assert.equal(new Trust(kept, () => {}, 8 * DAY).remembered.length, 0);
  assert.equal(new Trust(kept, () => {}, DAY).remembered.length, 1);
  assert.equal(new Trust("nonsense").remembered.length, 0);
  assert.equal(new Trust([{ client: 1 }, null]).remembered.length, 0);
});
