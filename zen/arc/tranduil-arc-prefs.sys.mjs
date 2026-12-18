/* Tranduil: Set Up Like Arc over Tranduil's own settings (the rules are in tranduil-arc.sys.mjs).
 * Shared by Settings › Spaces & Pins and the welcome, with one Undo between them, as Search's
 * LikeArc.shared: what was there before is kept in tranduil.arc.before until Undo or a change by
 * hand makes it moot.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

import { setUp, looksLikeArc, restore, said } from "chrome://browser/content/zen-styles/tranduil-arc.sys.mjs";

const P = Services.prefs;
const BEFORE = "tranduil.arc.before";

/** Where the tabs are, as Settings › Appearance › Tabs reads it. */
function layout() {
  if (!P.getBoolPref("zen.tabs.vertical", true)) {
    return "top";
  }
  if (!P.getBoolPref("zen.view.sidebar-expanded", true) && !P.getBoolPref("tranduil.sidebar.narrowed", false)) {
    return "icons";
  }
  return P.getBoolPref("zen.tabs.vertical.right-side", false) ? "right" : "left";
}

export function readState() {
  return {
    layout: layout(),
    spaces: P.getBoolPref("tranduil.spaces.on", false),
    floating: P.getBoolPref("zen.urlbar.replace-newtab", false),
    closeAfter: P.getIntPref("tranduil.tabs.closeAfter.hours", 0),
    float: P.getBoolPref("media.videocontrols.picture-in-picture.enable-when-switching-tabs.enabled", false),
    peek: P.getStringPref("zen.glance.activation-modifiers", "shift"),
    pinsKeep: P.getBoolPref("zen.glance.open-essential-external-links", true),
    swipeCloses: P.getBoolPref("tranduil.tabs.swipeBackCloses", true),
  };
}

function write(changes) {
  if ("layout" in changes) {
    const v = changes.layout;
    P.setBoolPref("zen.tabs.vertical", v != "top");
    P.setBoolPref("zen.tabs.vertical.right-side", v == "right");
    P.setBoolPref("tranduil.sidebar.narrowed", false);
    P.setBoolPref("zen.view.sidebar-expanded", v != "icons");
  }
  if ("spaces" in changes) {
    P.setBoolPref("tranduil.spaces.on", changes.spaces);
  }
  if ("floating" in changes) {
    P.setBoolPref("zen.urlbar.replace-newtab", changes.floating);
  }
  if ("closeAfter" in changes) {
    P.setIntPref("tranduil.tabs.closeAfter.hours", changes.closeAfter);
  }
  if ("float" in changes) {
    P.setBoolPref("media.videocontrols.picture-in-picture.enable-when-switching-tabs.enabled", changes.float);
  }
  if ("peek" in changes) {
    P.setStringPref("zen.glance.activation-modifiers", changes.peek);
  }
  if ("swipeCloses" in changes) {
    P.setBoolPref("tranduil.tabs.swipeBackCloses", changes.swipeCloses);
  }
  if ("pinsKeep" in changes) {
    P.setBoolPref("zen.glance.open-essential-external-links", changes.pinsKeep);
  }
}

function before() {
  try {
    return JSON.parse(P.getStringPref(BEFORE, "")) || null;
  } catch (e) {
    return null;
  }
}

export const LikeArc = {
  get set() {
    return looksLikeArc(readState());
  },

  /** Sets it up, keeps what was there, and says what changed. */
  setUp() {
    const was = readState();
    const { next, changed } = setUp(was);
    if (changed.length) {
      P.setStringPref(BEFORE, JSON.stringify(was));
      write(restore(was, next));
    }
    return said(changed);
  },

  /** Undo is there while it is still set up like Arc: changed by hand since, there's nothing to undo. */
  get undoable() {
    return !!before() && looksLikeArc(readState());
  },

  undo() {
    const was = before();
    if (was) {
      write(restore(readState(), was));
    }
    P.clearUserPref(BEFORE);
  },
};
