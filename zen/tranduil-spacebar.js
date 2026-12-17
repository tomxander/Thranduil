/* Tranduil: the spaces at the column's foot, as Search draws them (Spaces.swift:1364-1900); the
 * rules are in spacebar/tranduil-spacebar.sys.mjs, the look in tranduil-look.css.
 *
 * Zen already keeps a button per space in the foot (zen-workspace-icons, ZenSpaceIcons.mjs) and hides
 * the row with one space. Tranduil keeps Zen's buttons, so its switching, reordering by drag and
 * right-click menu stay, and only says how they are drawn:
 *
 *   tranduil-spacebar="dot"      Search's default: the space you're in alone, on a wash of its
 *                                colour; a click opens its menu.
 *   tranduil-spacebar="buttons"  One button per space (tranduil.spaces.buttons), centred under the
 *                                column with the bookmarks; a click on the one you're in opens its
 *                                menu. tranduil-dots: the others as dots (tranduil.spaces.dots). A +
 *                                at the foot's far corner makes a new space (tranduil.spaces.plus).
 *
 * Each button carries its space's colour as --tr-button-colour; a space without an icon shows its
 * name's first letter, as a pin without one does, where Zen drew a grey dot. Zen's own "too many
 * to fit" look, which turns the other spaces into dots, is kept off: the dots are Search's, here,
 * and only when asked for.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

(() => {
  const { footMode, spaceColour } = ChromeUtils.importESModule(
    "chrome://browser/content/zen-styles/tranduil-spacebar.sys.mjs");
  const PREFS = ["tranduil.spaces.on", "tranduil.spaces.buttons", "tranduil.spaces.dots", "tranduil.spaces.plus"];

  const row = () => document.getElementById("zen-workspaces-button");
  const foot = () => document.getElementById("zen-sidebar-foot-buttons");

  function plusButton() {
    let plus = document.getElementById("tranduil-space-plus");
    if (!plus) {
      plus = document.createXULElement("toolbarbutton");
      plus.id = "tranduil-space-plus";
      plus.className = "toolbarbutton-1 chromeclass-toolbar-additional";
      plus.setAttribute("tooltiptext", "New Space");
      plus.setAttribute("aria-label", "New Space");
      plus.addEventListener("command", () => gZenWorkspaces.openWorkspaceCreation());
      foot()?.append(plus);
    }
    return plus;
  }

  function draw() {
    const icons = row();
    if (!icons || !window.gZenWorkspaces) {
      return;
    }
    const spaces = gZenWorkspaces.getWorkspaces?.() ?? [];
    const mode = footMode({
      on: Services.prefs.getBoolPref("tranduil.spaces.on", false),
      buttons: Services.prefs.getBoolPref("tranduil.spaces.buttons", false),
      spaces: spaces.length,
      privateWindow: PrivateBrowsingUtils.isWindowPrivate(window),
    });
    icons.setAttribute("tranduil-spacebar", mode);
    foot()?.setAttribute("tranduil-spacebar", mode);
    icons.toggleAttribute("tranduil-dots", mode == "buttons" && Services.prefs.getBoolPref("tranduil.spaces.dots", false));
    for (const button of icons.querySelectorAll("toolbarbutton[zen-workspace-id]")) {
      const space = spaces.find(s => s.uuid == button.getAttribute("zen-workspace-id"));
      const colour = space && spaceColour(space);
      if (colour) {
        button.style.setProperty("--tr-button-colour", colour);
      } else {
        button.style.removeProperty("--tr-button-colour");
      }
      button.toggleAttribute("tranduil-coloured", !!colour);
      const letter = [...(space?.name ?? "").trim()][0]?.toLocaleUpperCase() ?? "";
      button.querySelector("label.zen-workspace-icon")?.setAttribute("tranduil-letter", letter);
    }
    plusButton().hidden = !(mode == "buttons" && Services.prefs.getBoolPref("tranduil.spaces.plus", true));
  }

  /** A click on the space you're in opens its menu, as Search's does (SpaceButton, SpaceDot); Zen's
   *  own command would only go to where you already are. */
  function onClick(event) {
    if (event.button != 0) {
      return;
    }
    const button = event.target.closest?.("toolbarbutton[zen-workspace-id]");
    if (!button || !button.hasAttribute("active") || row()?.isReorderMode) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    document.getElementById("zenWorkspaceMoreActions")
      ?.openPopup(button, "before_start", 0, 0, true, false, event);
  }

  function start() {
    // After Zen's own handler has rebuilt the buttons (it listens in the capture phase on window).
    window.addEventListener("ZenWorkspacesUIUpdate", () => setTimeout(draw, 0));
    row()?.addEventListener("click", onClick, true);
    const icons = row();
    if (icons) {
      new MutationObserver(() => {
        if (icons.hasAttribute("icons-overflow") && icons.getAttribute("tranduil-spacebar") != "none") {
          icons.removeAttribute("icons-overflow");
        }
      }).observe(icons, { attributes: true, attributeFilter: ["icons-overflow", "tranduil-spacebar"] });
    }
    for (const pref of PREFS) {
      Services.prefs.addObserver(pref, draw);
    }
    window.addEventListener("unload", () => {
      for (const pref of PREFS) {
        Services.prefs.removeObserver(pref, draw);
      }
    }, { once: true });
    draw();
  }

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
