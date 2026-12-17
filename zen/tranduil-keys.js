/* Tranduil: Search's keys that Firefox and Zen don't have, with Cmd as Ctrl and Option as Alt
 * (Shortcuts.swift; docs/search-map/actions.md). Keys that clash with long-standing Windows habits
 * are left as Windows has them until Tom decides.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  // [key, modifiers, command id]: Firefox commands that exist already.
  const KEYS = [
    ["N", "accel,shift", "Tools:PrivateBrowsing"], // New Private Tab, Shift+Cmd+N (Shortcuts.swift:244)
    ["R", "accel,alt", "Browser:ReloadSkipCache"], // Reload From Origin, Option+Cmd+R (281)
  ];
  // [key, modifiers, id, what it does]: commands of Tranduil's own.
  const OWN = [
    // Passwords, Option+Cmd+L (Shortcuts.swift:240).
    ["L", "accel,alt", "Tranduil:Passwords", () => LoginHelper.openPasswordManager(window, { entryPoint: "mainmenu" })],
  ];

  function start() {
    const keyset = document.createXULElement("keyset");
    keyset.id = "tranduil-keyset";
    const commands = document.getElementById("mainCommandSet");
    for (const [key, modifiers, id, run] of OWN) {
      const command = document.createXULElement("command");
      command.id = id;
      command.addEventListener("command", run);
      commands.append(command);
      KEYS.push([key, modifiers, id]);
    }
    for (const [key, modifiers, command] of KEYS) {
      const el = document.createXULElement("key");
      el.id = `tranduil-key-${command.replace(/\W/g, "-")}`;
      el.setAttribute("key", key);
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
