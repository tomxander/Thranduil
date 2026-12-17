/* Tranduil: Search's keys, with Cmd as Ctrl and Option as Alt (Shortcuts.swift;
 * docs/search-map/actions.md). Where Search's key meant something else on Windows or in Firefox,
 * Search's wins (Tom, 17 Dec 2026): the other binding is switched off here. Hard reload stays on
 * Ctrl+F5 and Ctrl+Alt+R.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  // [key, modifiers, command id]. With Shift, a bracket arrives as a brace on most layouts, so
  // both are bound.
  const KEYS = [
    ["N", "accel,shift", "Tools:PrivateBrowsing"], // New Private Tab (Shortcuts.swift:244)
    ["R", "accel,alt", "Browser:ReloadSkipCache"], // Reload From Origin (281)
    ["D", "accel", "Browser:DuplicateTab"], // Duplicate Tab (378)
    ["B", "accel,shift", "Browser:AddBookmarkAs"], // Add This Page (397)
    ["R", "accel,shift", "View:ReaderView"], // Reading Mode (283)
    ["P", "accel,shift", "View:PictureInPicture"], // Float Video (284)
    ["Y", "accel", "Browser:ShowAllHistory"], // Show History (403)
    ["S", "accel,shift", "Tranduil:TabsInSidebar"], // Show Tabs in Sidebar (271)
    ["M", "accel,shift", "cmd_toggleMute"], // Stop Sound in Tab (395)
    ["]", "accel,shift", "Browser:NextTab"], // Next Tab (313)
    ["}", "accel,shift", "Browser:NextTab"],
    ["[", "accel,shift", "Browser:PrevTab"], // Previous Tab (321)
    ["{", "accel,shift", "Browser:PrevTab"],
    ["[", "accel", "Browser:Back"], // Back (311)
    ["]", "accel", "Browser:Forward"], // Forward (312)
    ["C", "accel,alt,shift", "Tranduil:CopyCleanLink"], // Copy Clean Link (269)
    ["J", "accel,shift", "Tools:Downloads"], // Downloads (404)
    ["VK_BACK", "accel,shift", "Tools:Sanitize"], // Clear Browsing Data (409)
  ];
  // [key, modifiers, id, what it does]: commands of Tranduil's own.
  const OWN = [
    // Passwords (Shortcuts.swift:240).
    ["L", "accel,alt", "Tranduil:Passwords", () => LoginHelper.openPasswordManager(window, { entryPoint: "mainmenu" })],
  ];
  const COMMANDS = {
    // Tabs down the side, or across the top (View › Show Tabs in Sidebar).
    "Tranduil:TabsInSidebar": () => Services.prefs.setBoolPref("zen.tabs.vertical", !Services.prefs.getBoolPref("zen.tabs.vertical", true)),
    // The page's address without tracking parameters (Edit › Copy Clean Link, CleanLink.swift).
    "Tranduil:CopyCleanLink": () => {
      const uri = gBrowser.selectedBrowser.currentURI;
      let clean = uri;
      try {
        clean = Cc["@mozilla.org/url-query-string-stripper;1"].getService(Ci.nsIURLQueryStringStripper).stripForCopyOrShare(uri) ?? uri;
      } catch (e) {}
      Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(clean.displaySpec);
    },
  };
  // Firefox's and Zen's keys that Search's take over.
  const OFF = [
    "addBookmarkAsKb", // Ctrl+D: bookmark
    "viewBookmarksToolbarKb", // Ctrl+Shift+B: bookmarks bar
    "key_reload_skip_cache", // Ctrl+Shift+R: hard reload (Ctrl+F5 and Ctrl+Alt+R remain)
    "key_privatebrowsing", // Ctrl+Shift+P: private window (Ctrl+Shift+N remains)
    "key_redo", // Ctrl+Y: redo (Ctrl+Shift+Z remains)
    "key_screenshot", // Ctrl+Shift+S: screenshot
    "zen-toggle-pin-tab", // Ctrl+Shift+D: pin
    "showAllHistoryKb", // Ctrl+Shift+H: history library (Ctrl+Y now)
    "key_responsiveDesignMode", // Ctrl+Shift+M: responsive design
    "key_togglePictureInPicture", // Ctrl+Shift+]: video picture-in-picture (Ctrl+Shift+P now)
    "zen-copy-url-markdown", // Ctrl+Alt+Shift+C: copy as Markdown
    "key_browserConsole", // Ctrl+Shift+J: browser console
  ];

  function switchOff() {
    for (const id of OFF) {
      const key = document.getElementById(id);
      if (key && key.getAttribute("disabled") != "true") {
        key.setAttribute("disabled", "true");
      }
    }
  }

  function start() {
    switchOff();
    // Developer tools add their keys later in startup; switched off as they come.
    const watch = new MutationObserver(switchOff);
    watch.observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener("unload", () => watch.disconnect(), { once: true });
    // Firefox's second picture-in-picture key (Ctrl+Shift+}) has no id.
    for (const key of document.querySelectorAll('key[command="View:PictureInPicture"]')) {
      key.setAttribute("disabled", "true");
    }
    const commands = document.getElementById("mainCommandSet");
    const own = { ...COMMANDS };
    for (const [key, modifiers, id, run] of OWN) {
      own[id] = run;
      KEYS.push([key, modifiers, id]);
    }
    for (const [id, run] of Object.entries(own)) {
      const command = document.createXULElement("command");
      command.id = id;
      command.addEventListener("command", run);
      commands.append(command);
    }
    const keyset = document.createXULElement("keyset");
    keyset.id = "tranduil-keyset";
    for (const [key, modifiers, command] of KEYS) {
      const el = document.createXULElement("key");
      el.id = `tranduil-key-${modifiers.replace(/,/g, "-")}-${key.replace(/\W/g, c => c.charCodeAt(0))}`;
      el.setAttribute(key.startsWith("VK_") ? "keycode" : "key", key);
      el.setAttribute("modifiers", modifiers);
      el.setAttribute("command", command);
      keyset.append(el);
    }
    // A keyset added to the document is listened to from then on.
    document.documentElement.append(keyset);
  }

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
