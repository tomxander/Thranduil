/* Tranduil: Set Up Like Arc (Search's setUpLikeArc, restore and LikeArc; SettingsIndex.swift). One
 * button turns on Arc's way, only what is off, with Arc's own choices; a choice already made stays.
 * Undo puts back what was there, writing only what differs.
 *
 * Search's list, as far as Tranduil has the pieces: tabs on the left, Spaces, pins keep their site (a link
 * to another site opens in a peek over the pin), the floating new tab, tabs that close after 12
 * hours, the video that floats on its own, swipe back closes a link's tab, Shift-click peeks at a
 * link. Search's pinned rows have no step: a space's own pins are always rows in Tranduil (Zen's
 * pinned tabs), under the squares kept in every space.
 *
 * Pure, over a plain state object, so node can test it (tests/js/arc.test.mjs).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

const STEPS = [
  { key: "layout", off: s => s.layout != "left", on: () => "left", said: "tabs on the left" },
  { key: "spaces", off: s => !s.spaces, on: () => true, said: "Spaces" },
  { key: "pinsKeep", off: s => !s.pinsKeep, on: () => true, said: "pins keep their site" },
  { key: "floating", off: s => !s.floating, on: () => true, said: "the floating new tab" },
  { key: "closeAfter", off: s => !s.closeAfter, on: () => 12, said: "tabs close after 12 hours" },
  { key: "float", off: s => !s.float, on: () => true, said: "the video floats on its own" },
  { key: "swipeCloses", off: s => !s.swipeCloses, on: () => true, said: "swipe back closes a link's tab" },
  { key: "peek", off: s => !s.peek || s.peek == "none", on: () => "shift", said: "Shift-click peeks at a link" },
];

/** Whether it is set up like Arc already: any duration or peek someone chose counts. */
export function looksLikeArc(state) {
  return STEPS.every(step => !step.off(state));
}

/** Arc's way on: the state after, and what changed, in Search's words. */
export function setUp(state) {
  const next = { ...state };
  const changed = [];
  for (const step of STEPS) {
    if (step.off(state)) {
      next[step.key] = step.on();
      changed.push(step.said);
    }
  }
  return { next, changed };
}

/** What Undo writes: the keys that differ from before, with their old values. */
export function restore(now, before) {
  const out = {};
  for (const { key } of STEPS) {
    if (now[key] !== before[key]) {
      out[key] = before[key];
    }
  }
  return out;
}

/** The line under the button once it's pressed (LikeArc.said). */
export function said(changed) {
  return changed.length ? "Turned on: " + changed.join(", ") : "Already set up like Arc";
}
