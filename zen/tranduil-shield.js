/* Tranduil: starts the ad blocker (shield/tranduil-shield.sys.mjs) with the first window. Its
 * per-site switch is in the tab's right-click menu (tranduil-tabmenu.js), its settings in
 * Settings › Privacy.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const { TranduilShield } = ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-shield.sys.mjs");
  TranduilShield.register();
})();
