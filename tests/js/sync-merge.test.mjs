// The folder-sync merge, as Search's SyncMerge.swift has it. Run: node --test tests/js/sync-merge.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  wins, merge, stamp, pass, live, prune, decode, dropDuplicateBookmarks, TOMBSTONE_LIFE, FORMAT,
} from "../../zen/sync/tranduil-sync-merge.sys.mjs";

const e = (v, t, d = "a") => ({ v, t, d });

test("a later stamp wins", () => {
  assert.equal(wins(e("x", 2), e("y", 1)), true);
  assert.equal(wins(e("x", 1), e("y", 2)), false);
});

test("on equal stamps the larger device wins, then a tombstone, then the larger text", () => {
  assert.equal(wins(e("x", 1, "b"), e("y", 1, "a")), true);
  assert.equal(wins(e(null, 1), e("y", 1)), true);
  assert.equal(wins(e("y", 1), e(null, 1)), false);
  assert.equal(wins(e("z", 1), e("y", 1)), true);
  assert.equal(wins(e(null, 1), e(null, 1)), false);
});

test("merge gives the same answer whatever the order", () => {
  const a = { k: e("x", 1, "a"), j: e("1", 5, "a") };
  const b = { k: e("y", 1, "b"), j: e(null, 6, "b") };
  assert.deepEqual(merge([a, b]), merge([b, a]));
  assert.deepEqual(merge([a, b]), { k: e("y", 1, "b"), j: e(null, 6, "b") });
});

test("an edit is stamped later than anything already seen, even with a clock behind", () => {
  const base = { k: e("old", 100, "b") };
  const out = stamp({ current: { k: "new" }, base, device: "a", now: 50 });
  assert.equal(out.k.v, "new");
  assert.ok(out.k.t > 100);
  assert.equal(out.k.d, "a");
});

test("an unchanged item keeps its stamp", () => {
  const base = { k: e("same", 7, "b") };
  assert.deepEqual(stamp({ current: { k: "same" }, base, device: "a", now: 50 }), base);
});

test("an item agreed and now gone becomes a tombstone", () => {
  const base = { k: e("x", 1, "b"), j: e("y", 1, "b") };
  const out = stamp({ current: { j: "y" }, base, device: "a", now: 10 });
  assert.equal(out.k.v, null);
  assert.equal(out.k.t, 10);
});

test("an item this build can't read is never turned into a tombstone", () => {
  const base = { "new:x": e("x", 1, "b") };
  const out = stamp({ current: {}, base, device: "a", now: 10, understood: k => !k.startsWith("new:") });
  assert.deepEqual(out, base);
});

test("a whole kind gone at once is not deleted everywhere", () => {
  const base = {};
  for (let i = 0; i < 5; i++) base[`bm:${i}`] = e("b", 1, "b");
  base["pref:x"] = e("1", 1, "b");
  const out = stamp({ current: { "pref:x": "1" }, base, device: "a", now: 10 });
  for (let i = 0; i < 5; i++) assert.equal(out[`bm:${i}`].v, "b");
});

test("a few of a kind gone are deleted", () => {
  const base = { "bm:1": e("b", 1, "b"), "bm:2": e("b", 1, "b") };
  const out = stamp({ current: { "bm:2": "b" }, base, device: "a", now: 10 });
  assert.equal(out["bm:1"].v, null);
});

test("when every bookmark vanishes, folder orders go with them", () => {
  const base = { "kids:menu": e("[]", 1, "b") };
  for (let i = 0; i < 5; i++) base[`bm:${i}`] = e("b", 1, "b");
  const out = stamp({ current: {}, base, device: "a", now: 10 });
  assert.equal(out["kids:menu"].v, "[]");
});

test("a machine joining a used folder loses to theirs but keeps its own", () => {
  const theirs = [{ k: e("theirs", 5, "b") }];
  const out = pass({ current: { k: "mine", m: "only mine" }, base: null, theirs, device: "a", now: 100 });
  assert.equal(out.k.v, "theirs");
  assert.equal(out.m.v, "only mine");
});

test("the first machine in an empty folder stamps now", () => {
  const out = pass({ current: { k: "mine" }, base: null, theirs: [], device: "a", now: 100 });
  assert.equal(out.k.t, 100);
});

test("a deletion on another machine travels", () => {
  const base = { k: e("x", 1, "a") };
  const out = pass({ current: { k: "x" }, base, theirs: [{ k: e(null, 2, "b") }], device: "a", now: 3 });
  assert.deepEqual(live(out), {});
});

test("tombstones older than a year are forgotten", () => {
  const now = TOMBSTONE_LIFE + 100;
  const out = prune({ old: e(null, 50), fresh: e(null, now - 10), kept: e("x", 1) }, now);
  assert.deepEqual(Object.keys(out).sort(), ["fresh", "kept"]);
});

test("decode reads only files of this format and scope", () => {
  const good = { format: FORMAT, device: "b", scope: "app", written: 1, items: { k: e("x", 1, "b") } };
  assert.deepEqual(decode(JSON.stringify(good), "app").items, good.items);
  assert.equal(decode(JSON.stringify(good), "profile-personal"), null);
  assert.equal(decode(JSON.stringify({ ...good, format: 99 }), "app"), null);
  assert.equal(decode(JSON.stringify({ ...good, device: "" }), "app"), null);
  assert.equal(decode("{not json", "app"), null);
});

test("decode leaves out entries with a bad stamp or no device", () => {
  const file = { format: FORMAT, device: "b", scope: "app", written: 1,
    items: { ok: e("x", 1, "b"), neg: e("x", -1, "b"), nan: { v: "x", t: "1", d: "b" }, nod: e("x", 1, "") } };
  assert.deepEqual(Object.keys(decode(JSON.stringify(file), "app").items), ["ok"]);
});

test("the same bookmark from two machines in one folder: every machine drops the same copy", () => {
  const bm = JSON.stringify({ title: "Wiki", url: "https://wikipedia.org/" });
  const merged = {
    "kids:menu": e(JSON.stringify(["x2", "x1"]), 0, "b"),
    "bm:x1": e(bm, 0, "a"),
    "bm:x2": e(bm, 5, "b"),
  };
  const out = dropDuplicateBookmarks(merged);
  assert.equal(out["bm:x1"].v, bm);
  assert.equal(out["bm:x2"].v, null);
  assert.equal(out["bm:x2"].t, 5);
  assert.equal(out["bm:x2"].d, "b");
});

test("duplicates made on one machine are kept", () => {
  const bm = JSON.stringify({ title: "Wiki", url: "https://wikipedia.org/" });
  const merged = { "kids:menu": e(JSON.stringify(["x1", "x2"]), 0), "bm:x1": e(bm, 1), "bm:x2": e(bm, 2) };
  assert.deepEqual(dropDuplicateBookmarks(merged), merged);
});

test("folders with the same name are not merged", () => {
  const f = JSON.stringify({ title: "Work" });
  const merged = { "kids:menu": e(JSON.stringify(["f1", "f2"]), 0), "bm:f1": e(f, 1, "a"), "bm:f2": e(f, 2, "b") };
  assert.deepEqual(dropDuplicateBookmarks(merged), merged);
});

test("a pass drops a joining machine's duplicate", () => {
  const bm = JSON.stringify({ title: "Wiki", url: "https://wikipedia.org/" });
  const theirs = [{ "kids:menu": e(JSON.stringify(["x2"]), 5, "b"), "bm:x2": e(bm, 5, "b") }];
  const out = pass({ current: { "kids:menu": JSON.stringify(["x1"]), "bm:x1": bm }, base: null, theirs, device: "a", now: 9 });
  const kept = ["bm:x1", "bm:x2"].filter(k => out[k].v != null);
  assert.equal(kept.length, 1);
});

test("joining: a folder with the same name in the same place becomes the other machine's, contents and all", () => {
  const folder = JSON.stringify({ title: "Mozilla Firefox" });
  const getting = JSON.stringify({ title: "Get Help", url: "https://support.mozilla.org/" });
  const mine = JSON.stringify({ title: "Mine only", url: "https://example.com/mine" });
  const theirs = [{
    "kids:menu": e(JSON.stringify(["fa"]), 5, "b"),
    "bm:fa": e(folder, 5, "b"),
    "kids:fa": e(JSON.stringify(["a1"]), 5, "b"),
    "bm:a1": e(getting, 5, "b"),
  }];
  const current = {
    "kids:menu": JSON.stringify(["fb"]),
    "bm:fb": folder,
    "kids:fb": JSON.stringify(["b1", "b2"]),
    "bm:b1": getting,
    "bm:b2": mine,
  };
  const out = live(pass({ current, base: null, theirs, device: "a", now: 9 }));
  assert.equal(out["bm:fb"], undefined);
  assert.deepEqual(JSON.parse(out["kids:menu"]), ["fa"]);
  assert.deepEqual(JSON.parse(out["kids:fa"]), ["a1", "b1", "b2"]);
  assert.equal(out["bm:a1"], getting);
  assert.equal(out["bm:b1"], undefined);
  assert.equal(out["bm:b2"], mine);
});

test("joining: an empty space with the same name as one of theirs is dropped", () => {
  const space = (uuid, name, children = []) => JSON.stringify({ kind: "space", data: { uuid, name, children } });
  const theirs = [{ "zen:sa": e(space("sa", "Space"), 5, "b") }];
  const out = live(pass({ current: { "zen:sb": space("sb", "Space") }, base: null, theirs, device: "a", now: 9 }));
  assert.equal(out["zen:sb"], undefined);
  assert.ok(out["zen:sa"]);
});

test("joining: a space with pins of its own is kept, whatever its name", () => {
  const space = (uuid, name, children = []) => JSON.stringify({ kind: "space", data: { uuid, name, children } });
  const theirs = [{ "zen:sa": e(space("sa", "Space"), 5, "b") }];
  const out = live(pass({ current: { "zen:sb": space("sb", "Space", ["t1"]) }, base: null, theirs, device: "a", now: 9 }));
  assert.ok(out["zen:sb"]);
});

test("not joining: nothing is merged by name", () => {
  const space = (uuid, name) => JSON.stringify({ kind: "space", data: { uuid, name, children: [] } });
  const base = { "zen:sb": e(space("sb", "Space"), 1, "a") };
  const theirs = [{ "zen:sa": e(space("sa", "Space"), 5, "b") }];
  const out = live(pass({ current: { "zen:sb": space("sb", "Space") }, base, theirs, device: "a", now: 9 }));
  assert.ok(out["zen:sb"] && out["zen:sa"]);
});

test("a reset: every bookmark this machine had is gone but fresh defaults are there, nothing is deleted", () => {
  const base = {};
  for (let i = 0; i < 6; i++) base[`bm:old${i}`] = e("b", 1, "b");
  const out = stamp({ current: { "bm:new1": "default" }, base, device: "a", now: 10 });
  for (let i = 0; i < 6; i++) assert.equal(out[`bm:old${i}`].v, "b");
});

test("a reset of Zen: every space and pin gone, a fresh space there, nothing is deleted", () => {
  const z = (kind, extra = {}) => JSON.stringify({ kind, data: extra });
  const base = { "zen:layout": e(z("layout"), 1, "b"), "zen:builtin-1": e(z("container"), 1, "b") };
  for (let i = 0; i < 5; i++) base[`zen:s${i}`] = e(z("space"), 1, "b");
  for (let i = 0; i < 3; i++) base[`zen:t${i}`] = e(z("tab"), 1, "b");
  const current = { "zen:layout": z("layout", { x: 1 }), "zen:builtin-1": z("container"), "zen:fresh": z("space") };
  const out = stamp({ current, base, device: "a", now: 10 });
  for (let i = 0; i < 5; i++) assert.equal(out[`zen:s${i}`].v, z("space"));
  for (let i = 0; i < 3; i++) assert.equal(out[`zen:t${i}`].v, z("tab"));
});

test("keys this machine never had don't count as still there", () => {
  const base = {};
  for (let i = 0; i < 6; i++) base[`bm:old${i}`] = e("b", 1, "b");
  base["bm:remote"] = e("r", 1, "b");
  const current = { "bm:remote": "r" };
  const out = stamp({ current, base, device: "a", now: 10, had: k => k != "bm:remote" });
  for (let i = 0; i < 6; i++) assert.equal(out[`bm:old${i}`].v, "b");
});

test("deleting most bookmarks while some stay is a real deletion", () => {
  const base = {};
  for (let i = 0; i < 8; i++) base[`bm:${i}`] = e("b", 1, "b");
  const out = stamp({ current: { "bm:0": "b" }, base, device: "a", now: 10 });
  for (let i = 1; i < 8; i++) assert.equal(out[`bm:${i}`].v, null);
});

test("the reset guard says which kinds it held back", () => {
  const base = {};
  for (let i = 0; i < 5; i++) base[`bm:${i}`] = e("b", 1, "b");
  const lost = [];
  pass({ current: {}, base, theirs: [], device: "a", now: 10, onLost: kinds => lost.push(...kinds) });
  assert.deepEqual(lost, ["bm:"]);
});

test("the reset guard says nothing when nothing is held back", () => {
  let called = false;
  pass({ current: { "bm:1": "b" }, base: { "bm:1": e("b", 1) }, theirs: [], device: "a", now: 10, onLost: () => { called = true; } });
  assert.equal(called, false);
});
