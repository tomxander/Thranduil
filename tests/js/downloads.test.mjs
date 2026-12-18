// The downloads door's gauge and card, as Search's FetchGauge, FetchDoor and DownloadsFloat
// (Fetching.swift:363-379, 742-770, 876-878; DownloadsFloat.swift:236-279).
// Run: node --test tests/js/downloads.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { gauge, doorShows, cardBox, opening, LINGER } from "../../zen/downloads/tranduil-downloads.sys.mjs";

const run = (current, total) => ({ stopped: false, succeeded: false, error: null, hasPartialData: false, hasProgress: total > 0, currentBytes: current, totalBytes: total });
const done = () => ({ stopped: true, succeeded: true, error: null, hasPartialData: false, hasProgress: true, currentBytes: 10, totalBytes: 10 });

test("running: up, with how far they are together", () => {
  const g = gauge([run(25, 100), run(25, 100)], null, 0);
  assert.deepEqual([g.showing, g.done, g.fraction], [true, false, 0.25]);
});

test("one without a size: no fraction, the ring turns", () => {
  assert.equal(gauge([run(5, 0), run(25, 100)], null, 0).fraction, null);
});

test("the last one in: done for five seconds, then gone", () => {
  assert.equal(LINGER, 5000);
  const g = gauge([done()], 1000, 1000 + 4999);
  assert.deepEqual([g.showing, g.done, g.fraction], [true, true, 1]);
  assert.equal(gauge([done()], 1000, 1000 + 5000).showing, false);
});

test("a paused or failed one keeps the door; a finished or cancelled one doesn't", () => {
  const paused = { ...run(5, 10), stopped: true, hasPartialData: true };
  const failed = { ...run(0, 0), stopped: true, error: {} };
  const cancelled = { ...run(0, 0), stopped: true };
  assert.equal(gauge([paused], null, 0).listed, true);
  assert.equal(gauge([failed], null, 0).listed, true);
  assert.equal(gauge([cancelled, done()], null, 0).listed, false);
});

test("the door: while showing, listed, always asked for, or its card up", () => {
  assert.equal(doorShows({ showing: false, listed: false }, { always: false, hanging: false }), false);
  assert.equal(doorShows({ showing: true, listed: false }, { always: false, hanging: false }), true);
  assert.equal(doorShows({ showing: false, listed: true }, { always: false, hanging: false }), true);
  assert.equal(doorShows({ showing: false, listed: false }, { always: true, hanging: false }), true);
  assert.equal(doorShows({ showing: false, listed: false }, { always: false, hanging: true }), true);
});

test("where Downloads opens: a tab unless chosen", () => {
  assert.equal(opening(""), "tab");
  assert.equal(opening("float"), "float");
  assert.equal(opening("panel"), "panel");
  assert.equal(opening("sideways"), "tab");
});

test("the card beside the column's door: as wide as the side panel, as tall as its list, up to half the window", () => {
  // Door at x 300-326, y 700-726 in a 1200 by 800 window, column on the left.
  const room = { left: 8, top: 8, right: 1192, bottom: 792 };
  const box = cardBox({ button: { left: 300, top: 700, right: 326, bottom: 726 }, room, width: 380, windowHeight: 800, content: 260, onLeft: false });
  assert.deepEqual(box, { left: 344, top: 466, width: 380, height: 260 });
  // A long list stops at half the window.
  assert.equal(cardBox({ button: { left: 300, top: 700, right: 326, bottom: 726 }, room, width: 380, windowHeight: 800, content: 900, onLeft: false }).height, 400);
  // Column on the right: the card stands to the door's left.
  assert.equal(cardBox({ button: { left: 900, top: 700, right: 926, bottom: 726 }, room, width: 380, windowHeight: 800, content: 200, onLeft: true }).left, 900 - 18 - 380);
});
