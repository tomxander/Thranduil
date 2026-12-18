/* Tranduil: profiles (zen/profiles/tranduil-profiles.sys.mjs), on Firefox's own profile service.
 * Once there is a second profile, the column's foot shows this window's profile as a badge, its first
 * letter in a ring (Search's ProfileBadge, Profiles.swift:314-344), which opens the list: each
 * profile, this one ticked (another opens in its own window, or comes forward), New Profile… and
 * Manage Profiles…. The File menu has the same list (tranduil-menu.js).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const { several, letter, entries } = ChromeUtils.importESModule(
    "chrome://browser/content/zen-styles/tranduil-profiles.sys.mjs");
  const { SelectableProfileService: SPS } = ChromeUtils.importESModule(
    "resource:///modules/profiles/SelectableProfileService.sys.mjs");

  const state = { list: [], current: null };
  let badge = null;
  let popup = null;

  function run(entry) {
    if (entry.action == "open") {
      if (entry.profile.id != state.current) {
        SPS.launchInstance(entry.profile);
      }
    } else if (entry.action == "new") {
      document.getElementById("Profiles:CreateProfile")?.doCommand();
    } else if (entry.action == "manage") {
      document.getElementById("Profiles:ManageProfiles")?.doCommand();
    }
  }

  /** The list as menu items, for the badge's menu and File › Profile. */
  function fill(menu) {
    const made = entries(state.list, state.current).map(entry => {
      if (entry.label == "-") {
        return document.createXULElement("menuseparator");
      }
      const item = document.createXULElement("menuitem");
      item.setAttribute("label", entry.label);
      if (entry.action == "open") {
        item.setAttribute("type", "checkbox");
        item.toggleAttribute("checked", !!entry.checked);
      }
      item.addEventListener("command", () => run(entry));
      return item;
    });
    menu.replaceChildren(...made);
  }

  function draw() {
    const foot = document.getElementById("zen-sidebar-foot-buttons");
    if (!foot) {
      return;
    }
    if (!badge) {
      badge = document.createXULElement("toolbarbutton");
      badge.id = "tranduil-profile-button";
      badge.className = "toolbarbutton-1 chromeclass-toolbar-additional";
      const ring = document.createXULElement("label");
      ring.className = "tranduil-profile-letter";
      badge.append(ring);
      popup = document.createXULElement("menupopup");
      popup.id = "tranduil-profile-menu";
      popup.addEventListener("popupshowing", () => fill(popup));
      document.getElementById("mainPopupSet").append(popup);
      badge.addEventListener("command", () => popup.openPopup(badge, "before_start", 0, -4));
      foot.prepend(badge);
    }
    const mine = state.list.find(p => p.id == state.current);
    badge.hidden = !several(state.list);
    badge.querySelector(".tranduil-profile-letter").setAttribute("value", letter(mine?.name));
    badge.setAttribute("tooltiptext", `Profile: ${mine?.name ?? ""}`);
    badge.setAttribute("aria-label", `Profile ${mine?.name ?? ""}`);
  }

  async function refresh() {
    try {
      state.list = SPS.isEnabled ? await SPS.getAllProfiles() : [];
      state.current = SPS.currentProfile?.id ?? null;
    } catch (e) {
      state.list = [];
    }
    draw();
  }

  function start() {
    const observer = { observe: () => refresh() };
    Services.obs.addObserver(observer, "sps-profiles-updated");
    window.addEventListener("unload", () => Services.obs.removeObserver(observer, "sps-profiles-updated"), { once: true });
    window.TranduilProfiles = { state, several: () => several(state.list), fill, refresh };
    refresh();
  }

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
