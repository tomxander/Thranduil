/* Tranduil's Settings: Search's sections and rows (SettingsIndex.swift, mapped in
 * docs/search-map/settings.md), each over the Firefox or Zen setting that does the same thing. Rows
 * Search has with no equivalent here (iCloud, Handoff, Apple Passwords and so on) are left out.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  AppConstants: "resource://gre/modules/AppConstants.sys.mjs",
  BrowserWindowTracker: "resource:///modules/BrowserWindowTracker.sys.mjs",
  Downloads: "resource://gre/modules/Downloads.sys.mjs",
  MigrationUtils: "moz-src:///browser/components/migration/MigrationUtils.sys.mjs",
  Sanitizer: "resource:///modules/Sanitizer.sys.mjs",
  SearchService: "moz-src:///toolkit/components/search/SearchService.sys.mjs",
  ShellService: "moz-src:///browser/components/shell/ShellService.sys.mjs",
  UpdateUtils: "resource://gre/modules/UpdateUtils.sys.mjs",
  gZenSpaceRoutingManager: "resource:///modules/zen/spacerouting/ZenSpaceRoutingManager.sys.mjs",
  gZenBoostsManager: "resource:///modules/zen/boosts/ZenBoostsManager.sys.mjs",
});

const ISSUES = "https://github.com/tomxander/Thranduil/issues";
const G = "chrome://global/skin/icons/";
const B = "chrome://browser/skin/";

/* ---------- prefs ---------- */

function getPref(name, fallback) {
  const p = Services.prefs;
  switch (p.getPrefType(name)) {
    case p.PREF_BOOL:
      return p.getBoolPref(name);
    case p.PREF_INT:
      return p.getIntPref(name);
    case p.PREF_STRING:
      return p.getStringPref(name);
  }
  return fallback;
}

function setPref(name, value) {
  const p = Services.prefs;
  if (value === null) {
    p.clearUserPref(name);
  } else if (typeof value == "boolean") {
    p.setBoolPref(name, value);
  } else if (typeof value == "number") {
    p.setIntPref(name, value);
  } else {
    p.setStringPref(name, value);
  }
}

/** The browser window Settings was opened from, or the last one used. */
function browserWindow() {
  return lazy.BrowserWindowTracker.getTopWindow();
}

function openInBrowser(url) {
  const win = browserWindow();
  if (!win) {
    return;
  }
  win.switchToTabHavingURI(url, true, { ignoreFragment: "whenComparingAndReplace" });
  win.focus();
}

/* Row helpers. A row: { label, detail?, icon?, type, ...}. Types: switch, pick, seg, pics, button,
   stepper. Each reads with get() and writes with set(v); pref rows build those from a pref name. */

function sw(label, pref, opts = {}) {
  const on = opts.on ?? true;
  const off = opts.off ?? false;
  return {
    type: "switch",
    label,
    ...opts,
    prefs: [pref, ...(opts.prefs ?? [])],
    get: opts.get ?? (() => getPref(pref, opts.def ?? off) === on),
    set: opts.set ?? (v => setPref(pref, v ? on : off)),
  };
}

function pick(label, pref, options, opts = {}) {
  return {
    type: opts.seg ? "seg" : "pick",
    label,
    options,
    ...opts,
    prefs: [pref, ...(opts.prefs ?? [])],
    get: opts.get ?? (() => getPref(pref, opts.def)),
    set: opts.set ?? (v => setPref(pref, v)),
  };
}

/** The address bar's own options show only while it is on (Search: parent address.shown). */
const addressShown = () => getPref("tranduil.address.shown", false);

const AGENTS_SWITCH = sw("Let coding agents use Tranduil", "tranduil.agents.enabled", {
  detail: "Claude Code or Codex can ask to browse in tabs of its own, while you watch",
});

/** The coding agents you said to always allow, each with who signed the program that starts it, when it was
 * last let in, and Forget. */
function rememberedAgents() {
  if (!getPref("tranduil.agents.enabled", false)) {
    return [];
  }
  const { TranduilAgents } = ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-agents.sys.mjs");
  const { Trust } = ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-agent-rules.sys.mjs");
  const day = when => new Date(when).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  return TranduilAgents.trust.remembered.map(entry => button(entry.client, "Forget", () => {
    TranduilAgents.trust.forget(entry.id);
    render();
  }, {
    icon: G + "security.svg",
    detail: `${entry.suspended ? "Asked again since you stopped it" : "Allowed without asking"} · signed by ${entry.signer}` +
      ` · last used ${day(entry.used)} · until ${day(Trust.expires(entry))}`,
  }));
}

function button(label, text, action, opts = {}) {
  return { type: "button", label, text, action, ...opts };
}

/** A profile command, run in the browser window in front (Firefox's gProfiles answers it there). */
function profileCommand(id) {
  const { BrowserWindowTracker } = ChromeUtils.importESModule("resource:///modules/BrowserWindowTracker.sys.mjs");
  BrowserWindowTracker.getTopWindow()?.document.getElementById(id)?.doCommand();
}

function likeArc() {
  return ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-arc-prefs.sys.mjs").LikeArc;
}

/** "12 rules" and how many lines it couldn't follow, as Search's count under My filters. */
function filtersCount() {
  const { parse } = ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-filters.sys.mjs");
  const { count, skipped } = parse(getPref("tranduil.shield.myFilters", ""));
  const rules = count == 1 ? "1 rule" : `${count} rules`;
  return skipped ? `${rules}, ${skipped} skipped. Open pages change when reloaded.` : `${rules}. Open pages change when reloaded.`;
}

/** The filter subscriptions (tranduil-lists.sys.mjs). */
function filterLists() {
  return ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-lists.sys.mjs").TranduilLists;
}

/** Search's line under the subscriptions: every rule in use, your own and the lists', and what the
 *  lists are doing (ShieldSettings.customSettings). */
function allFiltersCount() {
  const { TranduilShield } = ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-shield.sys.mjs");
  const { count = 0, skipped = 0 } = TranduilShield.custom ?? {};
  const line = `${count == 1 ? "1 rule" : `${count} rules`}, ${skipped} skipped`;
  return filterLists().refreshing ? `${line}. Updating subscriptions…` : line;
}

function shieldPaused() {
  try {
    const list = JSON.parse(getPref("tranduil.shield.paused", "[]"));
    return Array.isArray(list) ? list.filter(s => typeof s == "string") : [];
  } catch (e) {
    return [];
  }
}

/* The wall's knobs live in one line of JSON (tranduil.home.tuning), as Search's home.tuning. */
function homeTheme() {
  const theme = getPref("tranduil.home.theme", "off");
  return ["solid", "gradient", "custom"].includes(theme) ? theme : "off";
}

function tuning() {
  const { readTuning } = ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-wall.sys.mjs");
  return readTuning(getPref("tranduil.home.tuning", ""));
}

function setTuning(key, value) {
  setPref("tranduil.home.tuning", JSON.stringify({ ...tuning(), [key]: value }));
}

function colour(label, key, opts = {}) {
  return {
    type: "colour",
    label,
    ...opts,
    prefs: ["tranduil.home.tuning"],
    get: () => tuning()[key],
    set: v => setTuning(key, v.toUpperCase()),
  };
}

/** A choice of the wall's tuning, as a segmented row. */
function tuned(label, key, options) {
  return {
    type: "seg",
    label,
    options,
    when: () => homeTheme() != "off",
    prefs: ["tranduil.home.tuning", "tranduil.home.theme"],
    get: () => tuning()[key],
    set: v => setTuning(key, v),
  };
}

function slider(label, key, min, max, unit, opts = {}) {
  const scale = opts.scale ?? 1;
  return {
    type: "slider",
    label,
    min,
    max,
    unit,
    ...opts,
    prefs: ["tranduil.home.tuning"],
    get: () => Math.round(tuning()[key] * scale),
    set: v => setTuning(key, v / scale),
  };
}

/** Asks for a picture and keeps a copy in the profile's Theme folder, one at a time, so moving or
 *  deleting the original never leaves the wall bare (HomeTheme.keep). */
async function choosePicture() {
  const picker = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
  picker.init(window.browsingContext, "Choose a picture", Ci.nsIFilePicker.modeOpen);
  picker.appendFilters(Ci.nsIFilePicker.filterImages);
  const result = await new Promise(resolve => picker.open(resolve));
  if (result != Ci.nsIFilePicker.returnOK || !picker.file) {
    return;
  }
  const folder = PathUtils.join(PathUtils.profileDir, "Theme");
  const source = picker.file.path;
  let target = source;
  if (!source.toLowerCase().startsWith(folder.toLowerCase())) {
    try {
      await IOUtils.makeDirectory(folder, { ignoreExisting: true });
      for (const old of await IOUtils.getChildren(folder)) {
        if (PathUtils.filename(old).startsWith("home.")) {
          await IOUtils.remove(old);
        }
      }
      const name = picker.file.leafName;
      const ext = name.includes(".") ? name.split(".").pop() : "img";
      target = PathUtils.join(folder, `home.${ext}`);
      await IOUtils.copy(source, target);
    } catch (e) {
      console.error("Settings: couldn't keep the picture", e);
      return;
    }
  }
  setPref("tranduil.home.image", target);
  render();
}

/* ---------- the sections ---------- */

const SECTIONS = [
  {
    id: "general",
    title: "General",
    icon: G + "settings.svg",
    groups: [
      {
        rows: [
          button("Open links from other apps", "Make default", () => {
            lazy.ShellService.setDefaultBrowser(false);
          }, {
            icon: G + "link.svg",
            detail: () => isDefault() ? "Tranduil opens your links." : "Another browser opens links from other apps.",
          }),
          // Opened from here with this page's own window, Firefox's wizard threw; on its own it opens.
          button("Bring things over", "Bring Things Over…", () => {
            lazy.MigrationUtils.showMigrationWizard(null, {
              entrypoint: lazy.MigrationUtils.MIGRATION_ENTRYPOINTS.PREFERENCES,
            });
          }, { icon: B + "import.svg", detail: "Bookmarks, history and passwords from another browser." }),
        ],
      },
      {
        title: "Downloads",
        rows: [
          {
            type: "button",
            label: "Save to",
            icon: G + "folder.svg",
            text: "Change…",
            prefs: ["browser.download.dir", "browser.download.folderList"],
            detail: () => downloadsFolder(),
            action: chooseDownloadsFolder,
          },
          sw("Ask where to save each file", "browser.download.useDownloadDir", { on: false, off: true, def: true }),
          // Search's Open Downloads (Settings.swift:987; Prefs.swift:177-192).
          pick("Open Downloads", "tranduil.downloads.open",
            [["In a tab", "tab"], ["Floating by the button", "float"], ["In the side panel", "panel"]], { def: "tab" }),
        ],
      },
    ],
    advanced: [
      sw("Confirm before quitting", "browser.warnOnQuitShortcut", { def: true }),
      sw("Always show the downloads button", "browser.download.autohideButton", { on: false, off: true, def: true }),
      // Search's two ends of the same choice (Prefs.swift:978-998): turning one on turns the other off.
      sw("Close the window with its last page", "browser.tabs.closeWindowWithLastTab", {
        detail: "Instead of leaving a blank tab. Only when the page is the window's only tab.",
        prefs: ["tranduil.tabs.keepWindow"],
        set: v => {
          setPref("browser.tabs.closeWindowWithLastTab", v);
          if (v) {
            setPref("tranduil.tabs.keepWindow", false);
          }
        },
      }),
      sw("Keep the window when its last tab closes", "tranduil.tabs.keepWindow", {
        detail: "Ctrl+W on the last, blank tab leaves it",
        prefs: ["browser.tabs.closeWindowWithLastTab"],
        set: v => {
          setPref("tranduil.tabs.keepWindow", v);
          if (v) {
            setPref("browser.tabs.closeWindowWithLastTab", false);
          }
        },
      }),
      // Search's sitesInPanel (Prefs.swift:1935; SidePanel.swift:16-22).
      sw("Websites in the side panel", "tranduil.sidepanel.sites", {
        def: true,
        detail: "Claude, ChatGPT or any page kept beside the page, from View › Side Panel",
      }),
      {
        type: "switch",
        label: "Sync through a folder",
        icon: G + "folder.svg",
        prefs: ["tranduil.sync.folder", "tranduil.sync.status"],
        detail: () => syncDetail(),
        get: () => !!getPref("tranduil.sync.folder", ""),
        set: v => (v ? chooseSyncFolder() : sync().turnOff()),
      },
    ],
  },
  {
    id: "appearance",
    title: "Appearance",
    icon: G + "sun.svg",
    groups: [
      {
        rows: [
          {
            type: "pics",
            label: "Appearance",
            // Zen's own light/dark switch, which also sets the pages' (0 dark, 1 light, 2 auto).
            prefs: ["zen.view.window.scheme"],
            options: [["Light", 1, "light"], ["Dark", 0, "dark"], ["Auto", 2, "auto"]],
            get: () => getPref("zen.view.window.scheme", 2),
            set: v => setPref("zen.view.window.scheme", v),
          },
          {
            type: "pics",
            label: "Tabs",
            prefs: ["zen.tabs.vertical", "zen.tabs.vertical.right-side", "zen.view.sidebar-expanded", "tranduil.sidebar.narrowed"],
            options: [["Left", "left", "light"], ["Right", "right", "light right"], ["Top", "top", "light top"], ["Icons only", "icons", "light icons"]],
            get: () => {
              if (!getPref("zen.tabs.vertical", true)) {
                return "top";
              }
              // The strip (dragged narrow) is the titled column made narrow, not Icons only.
              if (!getPref("zen.view.sidebar-expanded", true) && !getPref("tranduil.sidebar.narrowed", false)) {
                return "icons";
              }
              return getPref("zen.tabs.vertical.right-side", false) ? "right" : "left";
            },
            set: v => {
              setPref("zen.tabs.vertical", v != "top");
              setPref("zen.tabs.vertical.right-side", v == "right");
              setPref("tranduil.sidebar.narrowed", false);
              setPref("zen.view.sidebar-expanded", v != "icons");
            },
          },
          sw("Hide the column until the pointer reaches the edge", "zen.view.compact.enable-at-startup", {
            set: v => {
              const ui = browserWindow()?.gZenCompactModeManager;
              if (ui && ui.preference != v && typeof ui.toggle == "function") {
                ui.toggle();
              } else {
                setPref("zen.view.compact.enable-at-startup", v);
              }
            },
          }),
          {
            type: "pics",
            label: "The page as a card",
            prefs: ["tranduil.layout.cards"],
            options: [["As a card", true, "light"], ["Edge to edge", false, "light edge"]],
            get: () => getPref("tranduil.layout.cards", true),
            set: v => setPref("tranduil.layout.cards", v),
          },
          // Search's address.shown and its own options (SettingsIndex.swift:332-347; AddressLine.swift).
          sw("Always show the address bar", "tranduil.address.shown", {
            icon: G + "link.svg",
            detail: "The page's full address, always in sight to type in",
          }),
          sw("Ctrl+L opens the floating address field", "tranduil.address.floatingOnCommand", {
            detail: "Click the address bar to type in it",
            when: addressShown,
          }),
          sw("A click on the address bar opens the floating field", "tranduil.address.floatingOnClick", {
            detail: "The whole address over the page to type in, as Arc's",
            when: addressShown,
          }),
          sw("Show only the site in the address bar", "tranduil.address.siteOnly", {
            detail: "searchbrowser.app, with a link before it that copies the whole address",
            when: addressShown,
          }),
          // Search's "Darken pages that stay light" (SettingsIndex.swift:230; Dusk.swift).
          sw("Darken pages that stay light", "tranduil.dusk.on", {
            icon: B + "zen-icons/selectable/moon.svg",
            detail: () => getPref("zen.view.window.scheme", 2) == 1
              ? "Only while Tranduil isn't set to Light"
              : "Pages with no dark look of their own are darkened too. Ctrl+Shift+D for the site you're on, Ctrl+Alt+Shift+D to pause everywhere.",
            prefs: ["zen.view.window.scheme"],
          }),
          sw("Glass", "widget.windows.mica", { detail: "The frame lets the desktop show through. Takes effect after a restart." }),
          sw("High contrast text", "tranduil.tabs.highContrast", { detail: "Tab titles in full ink." }),
          // Set through Firefox's own setToolbarVisibility, so every window shows it at once.
          pick("Show the bookmarks bar", "browser.toolbars.bookmarks.visibility",
            [["Never", "never"], ["On new tabs", "newtab"], ["Always", "always"]], {
              def: "never",
              set: v => {
                setPref("browser.toolbars.bookmarks.visibility", v);
                for (const win of Services.wm.getEnumerator("navigator:browser")) {
                  const bar = win.document.getElementById("PersonalToolbar");
                  if (bar && typeof win.setToolbarVisibility == "function") {
                    win.setToolbarVisibility(bar, v, false);
                  }
                }
              },
            }),
          // Search's bookmarks.side (SettingsIndex.swift:476-480).
          sw("Show the bookmarks bar in the sidebar", "tranduil.bookmarks.side", {
            detail: "At the top of the sidebar in every space, its folders opening inline",
          }),
        ],
      },
    ],
    advanced: [
      sw("Narrow to icons", "tranduil.sidebar.narrowIcons", { def: true, detail: "Dragging the column narrower than 96 turns it into icons." }),
      // Search's sidebar.foldButton (SettingsIndex.swift:434-437).
      sw("Sidebar button", "tranduil.sidebar.foldButton", {
        detail: "Beside the window's buttons, to hide the sidebar as the key does. Only with titles in the column.",
      }),
      sw("Back button", "tranduil.helm.back.hidden", { on: false, off: true, def: false }),
      sw("Forward button", "tranduil.helm.forward.hidden", { on: false, off: true, def: false }),
      sw("Reload button", "tranduil.helm.reload.hidden", { on: false, off: true, def: false }),
      // Search's address.place (SettingsIndex.swift:356-360): with the tabs down a side.
      pick("Address bar position", "tranduil.address.place", [["Sidebar", "side"], ["Above the page", "page"]], {
        seg: true,
        def: "side",
        detail: "Above the page, the address has a row of its own across the top of the page, back, forward and reload before it. The sidebar gives those up while the row has them.",
        when: addressShown,
        prefs: ["tranduil.address.shown"],
      }),
      // Tabs across the top (SettingsIndex: toolbar.left, tabs.compact).
      sw("Back, forward and reload on the left", "tranduil.strip.helmLeft", { detail: "With the tabs across the top: by the window's buttons." }),
      sw("Shorter tab bar", "tranduil.strip.short", { detail: "With the tabs across the top: 36 high instead of 52." }),
      // Search's Bookmarks bar extras (SettingsIndex.swift:425-427).
      sw("Show icons only on the bookmarks bar", "tranduil.bookmarks.iconsOnly", { detail: "Each bookmark as its site's icon, its name on hover" }),
      {
        type: "switch",
        label: "Reduce animations",
        prefs: ["ui.prefersReducedMotion"],
        get: () => getPref("ui.prefersReducedMotion", 0) == 1,
        set: v => setPref("ui.prefersReducedMotion", v ? 1 : null),
      },
    ],
  },
  {
    // Search's Settings › Themes (ThemesPage.swift, HomeTheme.swift): a wall behind the blank tab.
    id: "themes",
    title: "Themes",
    icon: G + "color-picker-20.svg",
    groups: [
      {
        rows: [
          pick("Behind the blank tab", "tranduil.home.theme",
            [["Off", "off"], ["Solid colour", "solid"], ["Gradient", "gradient"], ["Image", "custom"]], {
              seg: true,
              def: "off",
              get: () => homeTheme(),
              detail: () => homeTheme() == "off" ? "The blank tab stays plain." : null,
            }),
          colour("Colour", "solid", { when: () => homeTheme() == "solid" }),
          colour("From", "gradientA", { when: () => homeTheme() == "gradient" }),
          colour("To", "gradientB", { when: () => homeTheme() == "gradient" }),
          slider("Angle", "angle", 0, 360, "°", { when: () => homeTheme() == "gradient" }),
          button("Picture", "Choose…", () => choosePicture(), {
            when: () => homeTheme() == "custom",
            detail: () => getPref("tranduil.home.image", "") ? "A copy is kept inside Tranduil." : "None chosen yet.",
          }),
          slider("Intensity", "intensity", 0, 100, "%", { scale: 100, when: () => homeTheme() != "off" }),
          // Search's Field line (ThemesPage.swift:290-320): where the field stands over the wall, its
          // size, and how much of the wall shows through it.
          tuned("Field position", "fieldPosition", [["Centre", "centre"], ["Upper", "upper"]]),
          tuned("Field size", "fieldSize", [["S", "small"], ["M", "medium"], ["L", "large"]]),
          slider("Field transparency", "fieldClarity", 0, 100, "%", { scale: 100, when: () => homeTheme() != "off" }),
          // Search's home.theme.behindSidebar (ThemesPage.swift:324-335).
          sw("Show behind the tabs", "tranduil.home.behindTabs", {
            when: () => homeTheme() != "off",
            detail: "Extends the background behind the sidebar or tab bar on a blank tab.",
          }),
        ],
      },
    ],
  },
  {
    id: "tabs",
    title: "Tabs",
    icon: B + "tab.svg",
    groups: [
      {
        rows: [
          // Search's next, top and end (Prefs.swift:122). Zen's own switch puts new tabs, and the New
          // tab row, at the top; Firefox's puts them after the one you're on.
          pick("New tab position", "browser.tabs.insertAfterCurrent",
            [["After current", "next"], ["Top", "top"], ["Bottom", "end"]], {
              prefs: ["zen.view.show-newtab-button-top"],
              get: () => {
                if (getPref("browser.tabs.insertAfterCurrent", false)) {
                  return "next";
                }
                return getPref("zen.view.show-newtab-button-top", false) ? "top" : "end";
              },
              set: v => {
                setPref("browser.tabs.insertAfterCurrent", v == "next");
                setPref("zen.view.show-newtab-button-top", v == "top");
              },
            }),
          // Zen's own choice is checked before Firefox's (Tabbrowser.sys.mjs:7572), so both are set.
          sw("Closing a tab goes back to the one before", "zen.tabs.select-recently-used-on-close", {
            def: true,
            prefs: ["browser.tabs.selectOwnerOnClose"],
            set: v => {
              setPref("zen.tabs.select-recently-used-on-close", v);
              setPref("browser.tabs.selectOwnerOnClose", v);
            },
          }),
          pick("Sleep tabs you aren't using", "tranduil.tabs.sleep.minutes",
            [["Never", 0], ["Later", 120], ["Normal", 30], ["Sooner", 10]], { seg: true, def: 30,
              detail: "A sleeping tab keeps its place and wakes when you go back to it." }),
          pick("Close tabs you leave alone", "tranduil.tabs.closeAfter.hours",
            [["Never", 0], ["After 12 hours", 12], ["After a day", 24], ["After a week", 168], ["After a month", 720]],
            { def: 0, detail: "Not pinned tabs, tabs in a folder, or tabs playing sound." }),
          // Search's tabs.address, on unless turned off (SettingsIndex.swift:666-669; tranduil-rest.js).
          sw("Show the address on the tab you're on", "tranduil.tabs.address", {
            def: true,
            detail: "Its site in place of its title; the title comes back under the pointer",
          }),
        ],
      },
    ],
    advanced: [
      // Search's tabs.undoReopens (SettingsIndex.swift:581).
      sw("Ctrl+Z reopens a closed tab", "tranduil.tabs.undoReopens", {
        def: true,
        detail: "Right after closing it, as Ctrl+Shift+T would",
      }),
      // Search's tabs.swipeBackCloses (SettingsIndex.swift:568-571).
      sw("Swipe back closes a tab a link opened", "tranduil.tabs.swipeBackCloses", {
        def: true,
        detail: "Back to the tab you were on, as Safari and Arc do",
      }),
      // Search's swipe.history, off unless asked for (SettingsIndex.swift:1192-1195; tranduil-swipe.js).
      sw("Hold a swipe to pick from history", "tranduil.swipe.history", {
        def: false,
        detail: "Keep your fingers down after a swipe back: the pages that way appear to pick from",
      }),
      // Search's tabs.clickRenames (SettingsIndex.swift:683; tranduil-tabclicks.js).
      sw("Double click to rename", "tranduil.tabs.clickRenames", {
        def: false,
        detail: "A double-click on a tab opens its name to type over",
      }),
      // Search's tabs.sleep.dim (SettingsIndex.swift:627; tranduil-look.css).
      sw("Dim sleeping tabs", "tranduil.tabs.dimSleeping", {
        def: false,
        detail: "A resting tab's title and icon fade until you go to it",
      }),
      // Search's tabs.shortcuts (SettingsIndex.swift:578-580; tranduil-numbers.js).
      sw("Show tab numbers while Ctrl is held", "tranduil.tabs.numbers", {
        def: false,
        detail: "Which tab each Ctrl+1–9 selects",
      }),
      sw("Ctrl+Tab goes through recent tabs", "browser.ctrlTab.sortByRecentlyUsed"),
      sw("Warn before closing several tabs", "browser.tabs.warnOnClose"),
    ],
  },
  {
    id: "browsing",
    title: "Browsing",
    icon: G + "search-glass.svg",
    groups: [
      {
        rows: [
          {
            type: "pick",
            label: "Search with",
            icon: G + "search-glass.svg",
            options: [],
            prefs: [],
            async load() {
              const engines = await lazy.SearchService.getVisibleEngines();
              this.options = engines.map(e => [e.name, e.id]);
              this.value = (await lazy.SearchService.getDefault())?.id;
            },
            get() {
              return this.value;
            },
            async set(v) {
              const engine = lazy.SearchService.getEngineById(v);
              if (engine) {
                await lazy.SearchService.setDefault(engine, lazy.SearchService.CHANGE_REASON.USER);
                this.value = v;
              }
            },
          },
          sw("Suggestions from your search engine", "browser.search.suggest.enabled",
            { detail: "What you type in the address field goes to your search engine as you type." }),
          {
            type: "pick",
            label: "Open links from other apps in",
            prefs: [],
            options: [["Browser tab", "most-recent-space"], ["Small window", "little-window"]],
            get: () => lazy.gZenSpaceRoutingManager.getDefaultExternalRoute(),
            set: v => {
              lazy.gZenSpaceRoutingManager.setDefaultExternalRoute(v);
              lazy.gZenSpaceRoutingManager.saveRoutes();
            },
          },
          // Search's Float the video on its own (SettingsIndex.swift:745), on Firefox's own
          // picture in picture. Search's third choice, leaving the app too, Firefox doesn't have.
          pick("Float the video on its own", "media.videocontrols.picture-in-picture.enable-when-switching-tabs.enabled",
            [["Never", false], ["Switching tabs", true]], {
              seg: true,
              def: false,
              detail: "A playing video comes out when you leave its tab, and goes back when you return",
            }),
          pick("Auto-play", "media.autoplay.default",
            [["Allow All Auto-Play", 0], ["Stop Media with Sound", 1], ["Never Auto-Play", 5]], { def: 1 }),
          button("Change how a site looks", "Open…", boostCurrentSite, {
            icon: G + "highlights.svg",
            detail: "For the site you're on: darken it, hide parts of it, or give it your own style.",
          }),
          sw("Offer to translate pages", "browser.translations.enable",
            { def: true, detail: "Translation runs on your PC. The list of languages, and each language the first time you use it, come from Mozilla." }),
          {
            type: "stepper",
            label: "Page zoom",
            prefs: [],
            min: 50,
            max: 300,
            step: 10,
            async load() {
              this.value = Math.round((await getGlobalZoom()) * 100);
            },
            get() {
              return this.value;
            },
            async set(v) {
              this.value = v;
              await setGlobalZoom(v / 100);
            },
          },
        ],
      },
    ],
    advanced: [
      sw("Fill in the rest of an address as you type", "browser.urlbar.autoFill", { def: true }),
      // Search's hiding.shapes (SettingsIndex.swift:705).
      sw("Move and resize with Hide Elements", "tranduil.hiding.shapes", {
        detail: "Drag what is outlined to move it, its right or bottom edge to resize it",
      }),
    ],
  },
  {
    id: "spaces",
    title: "Spaces & Pins",
    icon: B + "tabs.svg",
    groups: [
      {
        // Search's Arc rows (SettingsIndex.swift:811-816, Settings.swift:1286-1300).
        rows: [
          {
            type: "button",
            label: "Set Up Like Arc",
            detail: "Tabs on the left, spaces, a floating field for new tabs, Shift-click to peek, the video that floats on its own, and tabs that close after 12 hours",
            prefs: ["tranduil.arc.before", "tranduil.spaces.on", "media.videocontrols.picture-in-picture.enable-when-switching-tabs.enabled", "zen.tabs.vertical", "zen.tabs.vertical.right-side", "zen.view.sidebar-expanded",
              "zen.urlbar.replace-newtab", "tranduil.tabs.closeAfter.hours", "zen.glance.activation-modifiers",
              "zen.glance.open-essential-external-links"],
            text: () => likeArc().undoable ? "Undo" : likeArc().set ? "Set up" : "Set Up",
            disabled: () => !likeArc().undoable && likeArc().set,
            action: () => {
              likeArc().undoable ? likeArc().undo() : likeArc().setUp();
              render();
            },
          },
          // Search's Profiles (SettingsIndex.swift:865-868), on Firefox's own profiles.
          button("Profiles", "New Profile…", () => profileCommand("Profiles:CreateProfile"), {
            detail: "Spaces with their own sign-ins, history and bookmarks, each in windows of its own",
          }),
          button("Manage profiles", "Manage…", () => profileCommand("Profiles:ManageProfiles"), {
            detail: "Rename, change the look of, or delete a profile",
          }),
          button("Bring Arc's spaces and pins over", "Bring Over…", () => {
            lazy.MigrationUtils.showMigrationWizard(null, {
              entrypoint: lazy.MigrationUtils.MIGRATION_ENTRYPOINTS.PREFERENCES,
              migratorKey: "arc",
            });
          }, { icon: B + "import.svg", detail: "Your spaces, pinned tabs and folders, read from Arc on this PC" }),
        ],
      },
      {
        rows: [
          // Search's Spaces switch (SettingsIndex.swift:818); Tranduil's spaces are Zen's.
          sw("Spaces", "tranduil.spaces.on", {
            detail: "Separate sets of tabs, switched from the foot of the column or with a swipe. While you have more than one space, they stay shown.",
          }),
        ],
      },
      {
        title: "Opening and starting",
        rows: [
          pick("When Tranduil opens", "browser.startup.page",
            [["Continue where you left off", 3], ["Open a New Tab page", 1]], { def: 3 }),
        ],
      },
    ],
    advanced: [
      sw("Go back to the pinned page when a pin is opened again", "zen.pinned-tab-manager.restore-pinned-tabs-to-pinned-url"),
      // Search's More for spaces (SettingsIndex.swift:829-845).
      sw("One button per space", "tranduil.spaces.buttons", {
        detail: "Every space beside the bookmarks, one click away",
      }),
      sw("Other spaces as dots", "tranduil.spaces.dots", {
        detail: "The space you're in keeps its icon",
      }),
      sw("A + after the last space", "tranduil.spaces.plus", {
        def: true,
        detail: "Makes a new space, as New Space… in the space's menu does",
      }),
      // Search's spaces.heading and spaces.wrap, off unless turned on (SettingsIndex.swift:860-869).
      sw("Space name above the tabs", "tranduil.spaces.heading", {
        def: false,
        detail: "The space's icon and name, as Arc shows it",
      }),
      sw("Wrap spaces at the ends", "zen.workspaces.wrap-around-navigation", {
        def: false,
        detail: "Past the last space comes the first, and before the first the last",
      }),
      // Search's tabs.pinCounts (Prefs.swift:305, 1156-1161; UnreadBadge.swift).
      sw("Show counts on pins", "tranduil.pins.counts", {
        def: true,
        detail: "What a site counts as waiting, as \"(3) WhatsApp\" in its title says it",
      }),
      // Search's pins.folderPeek (SettingsIndex.swift:824-828, FolderPeek.swift).
      sw("Peek into folded folders and groups", "tranduil.groups.peek", {
        detail: "Rest the pointer on a folded folder or tab group for a list of its pages",
      }),
      // Search's tabs.preview (SettingsIndex.swift:829-835, PinPreview.swift); pins always show it.
      sw("Preview every tab on hover", "tranduil.tabs.preview", {
        detail: "The card pins show, for any tab in the column too",
      }),
    ],
  },
  { separator: true },
  {
    id: "passwords",
    title: "Passwords",
    icon: B + "login.svg",
    groups: [
      {
        rows: [
          button("Your passwords", "Open…", () => openInBrowser("about:logins"), { icon: B + "login.svg" }),
          sw("Offer to save passwords", "signon.rememberSignons", { def: true }),
          // Search's passwords.generate (SettingsIndex.swift:1052-1058), by Firefox's own maker.
          sw("Suggest strong passwords", "signon.generation.enabled", {
            def: true,
            detail: "Offers a new password when you sign up or change one",
          }),
          // Search's Fill in sign-ins is the list under the field, which Firefox always offers; filling
          // in on its own as the page opens is Firefox's, off as Search never does it.
          sw("Fill in sign-ins as the page opens", "signon.autofillForms", {
            def: false,
            detail: "Off, a click on a sign-in box shows your accounts for the site under it",
            // Never with Windows Hello asked first: a page that fills itself is asked nothing.
            prefs: ["tranduil.passwords.askBeforeFill"],
            when: () => !getPref("tranduil.passwords.askBeforeFill", false),
          }),
          // Search's passwords.fill.prove (SettingsIndex.swift:1019-1022; tranduil-fillproof.sys.mjs).
          sw("Ask for Windows Hello before filling", "tranduil.passwords.askBeforeFill", {
            detail: "Or your PIN or password, before a saved password goes into a page. A yes holds a minute for the site.",
            set: v => {
              setPref("tranduil.passwords.askBeforeFill", v);
              if (v) {
                setPref("signon.autofillForms", false);
              }
            },
          }),
          sw("Fill in your contact details", "extensions.formautofill.addresses.enabled"),
          sw("Cards saved in Tranduil", "extensions.formautofill.creditCards.enabled"),
        ],
      },
    ],
  },
  {
    id: "privacy",
    title: "Privacy",
    icon: G + "security.svg",
    groups: [
      {
        title: "Blocking",
        rows: [
          // Search's Shield (SettingsIndex.swift:1059, ShieldSettings.swift), with its own list.
          sw("Block ads and trackers", "tranduil.shield.on", {
            def: true,
            detail: "Stops companies that only track you, before the page asks for them",
          }),
          {
            type: "sites",
            label: "Sites it's off for",
            detail: "Includes subdomains. Open pages change when reloaded.",
            prefs: ["tranduil.shield.paused"],
            when: () => getPref("tranduil.shield.on", true),
            get: () => shieldPaused(),
            set: list => setPref("tranduil.shield.paused", JSON.stringify([...new Set(list)].sort())),
          },
          // Search's custom filters (CustomFilters.swift, ShieldSettings.swift): your own rules, in the
          // language every ad blocker reads. Lists from the web aren't here: nothing is downloaded.
          sw("Your own filters", "tranduil.shield.custom", {
            when: () => getPref("tranduil.shield.on", true),
            detail: "Rules you write, as in any ad blocker: ||example.com^ to block a site, ##.box to hide a box",
          }),
          {
            type: "text",
            label: "My filters",
            placeholder: "! A comment\n||ads.example.com^\nexample.com##.promo",
            prefs: ["tranduil.shield.myFilters", "tranduil.shield.custom"],
            when: () => getPref("tranduil.shield.on", true) && getPref("tranduil.shield.custom", false),
            detail: () => filtersCount(),
            get: () => getPref("tranduil.shield.myFilters", ""),
            set: text => setPref("tranduil.shield.myFilters", text),
          },
          // Search's filter subscriptions (CustomFilters.swift, ShieldSettings.swift): https lists you
          // add, fetched when added and once a day after. None is there to begin with.
          {
            type: "lists",
            label: "Filter subscriptions",
            detail: "Add an HTTPS filter list URL.",
            prefs: ["tranduil.shield.lists", "tranduil.shield.custom", "tranduil.shield.on"],
            when: () => getPref("tranduil.shield.on", true) && getPref("tranduil.shield.custom", false),
            get: () => filterLists().lists,
            set: () => {},
            add: text => filterLists().add(text),
            remove: list => filterLists().remove(list),
            status: list => filterLists().status(list),
          },
          button("Filters in use", "Update now", () => filterLists().updateNow(), {
            prefs: ["tranduil.shield.lists", "tranduil.shield.custom", "tranduil.shield.myFilters"],
            when: () => getPref("tranduil.shield.on", true) && getPref("tranduil.shield.custom", false),
            detail: () => allFiltersCount(),
            disabled: () => !filterLists().lists.length || filterLists().refreshing,
          }),
          pick("Block trackers", "browser.contentblocking.category",
            [["Standard", "standard"], ["Strict", "strict"]], { seg: true, def: "standard",
              detail: "Strict also blocks trackers inside pages and fingerprinting. A few sites may break." }),
          sw("Remove click trackers from links", "privacy.query_stripping.enabled", { def: false }),
          sw("Tell sites not to sell or share your data", "privacy.globalprivacycontrol.enabled"),
          sw("HTTPS first", "dom.security.https_first", { def: false,
            detail: "Asks every site for its secure version first." }),
          sw("Wi-Fi sign-in", "network.captive-portal-service.enabled",
            { detail: "Notices a hotel or café sign-in page. Checks a Mozilla address now and then." }),
        ],
      },
      {
        title: "Site permissions",
        rows: [
          sw("Let sites ask to send notifications", "permissions.default.desktop-notification", { on: 0, off: 2, def: 0 }),
          button("Camera, microphone, location and notifications", "Manage…",
            () => openInBrowser("about:preferences#privacy-permissions")),
        ],
      },
      {
        title: "Clear",
        rows: [
          button("History", "Clear…", () => lazy.Sanitizer.showUI(browserWindow()), { icon: B + "history.svg" }),
          button("Cookies and sign-ins", "Sign out of everything", clearCookies, { icon: B + "forget.svg" }),
          button("Cache", "Clear", clearCache, { icon: G + "delete.svg" }),
        ],
      },
      {
        title: "Proxy",
        rows: [
          pick("Send everything through a proxy", "network.proxy.type",
            [["Off", 0], ["Windows' own", 5], ["Manual", 1], ["Automatic", 4]], { def: 5 }),
          button("Proxy details", "Settings…", () => openInBrowser("about:preferences#connectionSecurity"),
            { detail: "Host, port and the rest, in the full connection settings." }),
        ],
      },
    ],
  },
  {
    id: "keyboard",
    title: "Keyboard & Mouse",
    icon: G + "highlights.svg",
    groups: [
      {
        rows: [
          pick("Peek at a link", "zen.glance.activation-modifiers",
            [["Off", "none"], ["Shift-click", "shift"], ["Alt-Shift-click", "alt+shift"], ["Ctrl-Alt-click", "ctrl+alt"]],
            { def: "shift" }),
        ],
      },
    ],
    advanced: [
      sw("Alt-click a link opens it in Split View", "zen.splitView.link-activation-method",
        { on: "alt", off: "none", def: "alt" }),
      sw("Drop a tab onto another to split them", "zen.splitView.enable-tab-drop", { def: true, detail: "Takes effect after a restart." }),
      // Search's menu.goToSelection, on unless turned off (Prefs.swift:1865-1868; tranduil-pagemenu.js).
      sw("Go to a selected address from the right-click menu", "tranduil.menu.goToSelection", { def: true }),
      sw("Backspace goes back", "browser.backspace_action", { on: 0, off: 2, def: 2 }),
      sw("Scroll with the middle button", "general.autoScroll", { def: true }),
      sw("Smooth scrolling", "general.smoothScroll", { def: true }),
    ],
  },
  { separator: true },
  {
    id: "about",
    title: "About",
    icon: G + "info.svg",
    about: true,
    groups: [
      {
        rows: [
          button("Updates", "Check Now", () => browserWindow()?.openAboutDialog(),
            { icon: G + "update-icon.svg", detail: "Updates come from Tranduil's own site and are signed." }),
          {
            type: "switch",
            label: "Install updates on its own",
            prefs: [],
            async load() {
              this.value = await lazy.UpdateUtils.getAppUpdateAutoEnabled();
            },
            get() {
              return this.value;
            },
            async set(v) {
              this.value = v;
              await lazy.UpdateUtils.setAppUpdateAutoEnabled(v);
            },
          },
          button("Found something wrong?", "Report…", () => openInBrowser(ISSUES), { icon: G + "warning.svg" }),
        ],
      },
      {
        title: "Developer",
        // Search's About › Developer (SettingsIndex.swift; docs/agents.md), and under the switch the agents
        // you said to always allow, each with Forget (Settings.swift RememberedAgents).
        get rows() {
          return [AGENTS_SWITCH, ...rememberedAgents()];
        },
      },
    ],
    advanced: [
      button("Every setting", "Open…", () => openInBrowser("about:preferences"),
        { detail: "Settings Tranduil doesn't show itself." }),
      button("Developer Tools", "Open…", () => browserWindow()?.document.getElementById("key_toggleToolbox")?.doCommand()),
    ],
  },
];

/* Zen's own pane names, for openers that ask for one. */
const ZEN_PANES = { links: "browsing", search: "browsing", appearance: "appearance", tabs: "tabs", shortcuts: "keyboard", advanced: "about" };
/* Firefox's and Zen's pane names, by their start, to Search's sections: openPreferences("privacy-…")
   and the like come here now, not to Firefox's page. */
const PANE_STARTS = [
  ["general", "general"], ["paneGeneral", "general"], ["sync", "general"], ["paneSync", "general"],
  ["privacy", "privacy"], ["panePrivacy", "privacy"], ["search", "browsing"], ["paneSearch", "browsing"],
  ["home", "spaces"], ["paneHome", "spaces"], ["paneAbout", "about"], ["about", "about"],
  ["zenLooks", "appearance"], ["zenTabs", "tabs"], ["zenCKS", "keyboard"], ["zenWorkspaces", "spaces"],
];

/** The section a pane name asks for. */
function paneFor(asked) {
  if (!asked) {
    return null;
  }
  if (SECTIONS.some(s => s.id == asked)) {
    return asked;
  }
  if (ZEN_PANES[asked]) {
    return ZEN_PANES[asked];
  }
  return PANE_STARTS.find(([start]) => asked.startsWith(start))?.[1] ?? "general";
}

/* ---------- actions ---------- */

function isDefault() {
  try {
    return lazy.ShellService.isDefaultBrowser(false, false);
  } catch (e) {
    return false;
  }
}

function downloadsFolder() {
  try {
    if (getPref("browser.download.folderList", 1) == 2) {
      return Services.prefs.getComplexValue("browser.download.dir", Ci.nsIFile).path;
    }
  } catch (e) {}
  return "Downloads";
}

function chooseDownloadsFolder() {
  const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
  fp.init(window.browsingContext, "Save downloads to", Ci.nsIFilePicker.modeGetFolder);
  fp.open(result => {
    if (result == Ci.nsIFilePicker.returnOK && fp.file) {
      Services.prefs.setComplexValue("browser.download.dir", Ci.nsIFile, fp.file);
      setPref("browser.download.folderList", 2);
      render();
    }
  });
}

/* Folder sync (zen/sync): spaces, pins, bookmarks and settings through a folder the user's
   computers already share. Search: Sync.swift. */
function sync() {
  return ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-sync.sys.mjs").TranduilSync;
}

function syncDetail() {
  const folder = getPref("tranduil.sync.folder", "");
  if (!folder) {
    return "Spaces, pins, bookmarks and settings, through a folder your computers share, in OneDrive or Dropbox for example. Turn it on with the same folder in Tranduil on each computer.";
  }
  const status = getPref("tranduil.sync.status", "");
  if (status.startsWith("problem:")) {
    return `${folder}. ${status.slice(8)}.`;
  }
  if (status.startsWith("ok:")) {
    const when = new Date(Number(status.slice(3)));
    const time = when.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    return `${folder}. Last synced at ${time}.`;
  }
  return `${folder}.`;
}

function chooseSyncFolder() {
  const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
  fp.init(window.browsingContext, "Choose a folder your computers share", Ci.nsIFilePicker.modeGetFolder);
  fp.open(result => {
    if (result == Ci.nsIFilePicker.returnOK && fp.file) {
      sync().turnOn(fp.file.path);
    }
    render();
  });
}

/** Zen's Boosts for the page in the browser window: Search's darken, hide elements and site CSS. */
function boostCurrentSite() {
  const win = browserWindow();
  const uri = win?.gBrowser.currentURI;
  let domain = "";
  try {
    domain = uri.host;
  } catch (e) {}
  if (!domain) {
    Services.prompt.alert(window, "Change how a site looks", "Open the site in a tab first, then come back here.");
    return;
  }
  const boost = lazy.gZenBoostsManager.createNewBoost(domain);
  if (boost) {
    lazy.gZenBoostsManager.openBoostWindow(win, boost, uri);
  }
}

function confirm(title, text) {
  return Services.prompt.confirm(window, title, text);
}

function clearCookies() {
  if (!confirm("Sign out of everything?", "Cookies and site data are deleted, so you are signed out of every site.")) {
    return;
  }
  Services.clearData.deleteData(
    Ci.nsIClearDataService.CLEAR_COOKIES_AND_SITE_DATA,
    () => {}
  );
}

function clearCache() {
  Services.clearData.deleteData(Ci.nsIClearDataService.CLEAR_ALL_CACHES, () => {});
}

function contentPrefs() {
  return Cc["@mozilla.org/content-pref/service;1"].getService(Ci.nsIContentPrefService2);
}

function getGlobalZoom() {
  return new Promise(resolve => {
    contentPrefs().getGlobal("browser.content.full-zoom", null, {
      handleResult(pref) {
        this.value = pref.value;
      },
      handleCompletion() {
        resolve(this.value || 1);
      },
      handleError() {
        resolve(1);
      },
    });
  });
}

function setGlobalZoom(value) {
  return new Promise(resolve => {
    contentPrefs().setGlobal("browser.content.full-zoom", value, null, { handleCompletion: resolve });
  });
}

/* ---------- drawing ---------- */

const $ = id => document.getElementById(id);
const h = (tag, props = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k == "class") {
      el.className = v;
    } else if (k == "style") {
      el.setAttribute("style", v);
    } else if (k.startsWith("on")) {
      el.addEventListener(k.slice(2), v);
    } else if (v === true) {
      el.setAttribute(k, "");
    } else if (v !== false && v != null) {
      el.setAttribute(k, v);
    }
  }
  el.append(...kids.flat().filter(k => k != null));
  return el;
};
const icon = src => h("span", { class: "icon", style: `--src: url("${src}")` });

let current = "general";
const openAdvanced = new Set();

function control(row) {
  const v = row.get?.();
  const change = async value => {
    await row.set(value);
    render();
  };
  switch (row.type) {
    case "switch": {
      const input = h("input", { type: "checkbox", class: "switch", "aria-label": row.label });
      input.checked = !!v;
      input.addEventListener("change", () => change(input.checked));
      return input;
    }
    case "pick": {
      const select = h("select", { class: "pick", "aria-label": row.label },
        row.options.map(([label, value]) => {
          const o = h("option", {}, label);
          o.value = JSON.stringify(value);
          o.selected = value === v;
          return o;
        }));
      select.addEventListener("change", () => change(JSON.parse(select.value)));
      return select;
    }
    case "seg":
      return h("div", { class: "seg", role: "radiogroup", "aria-label": row.label },
        row.options.map(([label, value]) =>
          h("button", { selected: value === v, role: "radio", "aria-checked": String(value === v), onclick: () => change(value) }, label)));
    case "pics":
      return h("div", { class: "pics", role: "radiogroup", "aria-label": row.label },
        row.options.map(([label, value, art]) =>
          h("button", { class: "pic", selected: value === v, role: "radio", "aria-checked": String(value === v), onclick: () => change(value) },
            h("span", { class: `art ${art}` }, h("span", { class: "col" }), h("span", { class: "card-art" })),
            label)));
    case "button": {
      const text = typeof row.text == "function" ? row.text() : row.text;
      const disabled = typeof row.disabled == "function" ? row.disabled() : !!row.disabled;
      return h("button", { class: "pill", disabled, onclick: () => row.action() }, text);
    }
    case "sites": {
      // Search's "Sites it's off for": a site typed and added, each listed with Remove.
      const { normalizedHost } = ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-shield-rules.sys.mjs");
      const field = h("input", { type: "text", class: "site-field", placeholder: "example.com", "aria-label": "Site" });
      const add = h("button", { class: "pill" }, "Add");
      const adding = () => {
        const host = normalizedHost(field.value);
        add.disabled = !host || v.includes(host);
        return add.disabled ? null : host;
      };
      field.addEventListener("input", adding);
      const commit = () => {
        const host = adding();
        if (host) {
          change([...v, host]);
        }
      };
      field.addEventListener("keydown", e => e.key == "Enter" && commit());
      add.addEventListener("click", commit);
      add.disabled = true;
      return h("div", { class: "sites" },
        h("div", { class: "site-add" }, field, add),
        v.map(host => h("div", { class: "site" }, h("span", {}, host),
          h("button", { class: "pill", onclick: () => change(v.filter(x => x != host)) }, "Remove"))));
    }
    case "lists": {
      // Search's Filter subscriptions: an address typed and added, each list with how it last came
      // in and Remove.
      const { subscriptionURL } = ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-filters.sys.mjs");
      const field = h("input", { type: "url", class: "site-field list-field", placeholder: "https://example.com/filters.txt",
        "aria-label": "Filter list URL" });
      const add = h("button", { class: "pill" }, "Add");
      const adding = () => {
        const list = subscriptionURL(field.value);
        add.disabled = !list || v.includes(list);
        return add.disabled ? null : list;
      };
      field.addEventListener("input", adding);
      const commit = () => {
        if (adding()) {
          row.add(field.value);
          render();
        }
      };
      field.addEventListener("keydown", e => e.key == "Enter" && commit());
      add.addEventListener("click", commit);
      add.disabled = true;
      return h("div", { class: "sites" },
        h("div", { class: "site-add" }, field, add),
        v.map(list => {
          const status = row.status(list);
          return h("div", { class: "site list" },
            h("span", { class: "list-words" }, h("span", { class: "list-url" }, list),
              status ? h("span", { class: "list-status" }, status) : null),
            h("button", { class: "pill", "aria-label": `Remove subscription ${list}`,
              onclick: async () => { await row.remove(list); render(); } }, "Remove"));
        }));
    }
    case "text": {
      // Typed freely, kept when the box is left.
      const area = h("textarea", { class: "filters", rows: "8", spellcheck: "false", placeholder: row.placeholder ?? "",
        "aria-label": row.label });
      area.value = v;
      area.addEventListener("change", () => change(area.value));
      return area;
    }
    case "colour": {
      const input = h("input", { type: "color", class: "colour", "aria-label": row.label });
      input.value = String(v).toLowerCase();
      input.addEventListener("change", () => change(input.value));
      return input;
    }
    case "slider": {
      // Moved freely, kept when let go, as Search's ThemeSlider.
      const input = h("input", { type: "range", class: "slider", min: row.min, max: row.max, "aria-label": row.label });
      input.value = v;
      const value = h("span", { class: "slider-value" }, `${v}${row.unit}`);
      input.addEventListener("input", () => (value.textContent = `${input.value}${row.unit}`));
      input.addEventListener("change", () => change(Number(input.value)));
      return h("div", { class: "slider-row" }, input, value);
    }
    case "stepper":
      return h("div", { class: "stepper" },
        h("button", { "aria-label": "Smaller", onclick: () => change(Math.max(row.min, v - row.step)) }, "−"),
        h("span", { class: "value", title: "Back to 100%", onclick: () => change(100) }, `${v}%`),
        h("button", { "aria-label": "Bigger", onclick: () => change(Math.min(row.max, v + row.step)) }, "+"));
  }
  return null;
}

function rowElement(row) {
  const detail = typeof row.detail == "function" ? row.detail() : row.detail;
  const wide = row.type == "pics";
  return h("div", { class: wide ? "row wide" : "row" },
    h("div", { class: "tile" }, icon(row.icon ?? sectionOf(row)?.icon ?? G + "settings.svg")),
    h("div", { class: "text" }, h("div", { class: "label" }, row.label), detail ? h("div", { class: "detail" }, detail) : null),
    h("div", { class: "control" }, control(row)));
}

function sectionOf(row) {
  return SECTIONS.find(s => s.groups?.some(g => g.rows.includes(row)) || s.advanced?.includes(row));
}

function card(rows) {
  return h("div", { class: "card" }, rows.filter(shown).map(rowElement));
}

/** A row that only applies to one choice (the wall's colours, say) shows with it. */
function shown(row) {
  return !row.when || row.when();
}

async function loadRows(rows) {
  await Promise.all(rows.filter(r => r.load).map(r => r.load().catch(e => console.error("Settings:", r.label, e))));
}

async function render() {
  const query = $("find").value.trim().toLowerCase();
  const groups = $("groups");
  const sections = SECTIONS.filter(s => !s.separator);
  for (const el of document.querySelectorAll(".side-row")) {
    el.toggleAttribute("selected", !query && el.dataset.id == current);
  }
  if (query) {
    $("head-icon").setAttribute("style", `--src: url("${G}search-glass.svg")`);
    $("head-title").textContent = "Results";
    const found = [];
    for (const s of sections) {
      const rows = [...(s.groups ?? []).flatMap(g => g.rows), ...(s.advanced ?? [])]
        .filter(r => r.label.toLowerCase().includes(query) || String(typeof r.detail == "string" ? r.detail : "").toLowerCase().includes(query));
      if (rows.length) {
        await loadRows(rows);
        found.push(h("div", { class: "group" }, h("div", { class: "group-title" }, s.title), card(rows)));
      }
    }
    groups.replaceChildren(...(found.length ? found : [h("div", { class: "empty" }, "No setting has that name.")]));
    return;
  }
  const s = sections.find(x => x.id == current) ?? sections[0];
  $("head-icon").setAttribute("style", `--src: url("${s.icon}")`);
  $("head-title").textContent = s.title;
  await loadRows([...(s.groups ?? []).flatMap(g => g.rows), ...(s.advanced ?? [])]);
  const kids = [];
  if (s.about) {
    kids.push(h("div", { class: "about-head" },
      h("img", { src: "chrome://branding/content/about-logo.png", alt: "" }),
      h("div", {}, h("div", { class: "about-name" }, "Tranduil"),
        h("div", { class: "about-version" }, `Version ${lazy.AppConstants.MOZ_APP_VERSION_DISPLAY}`))));
  }
  for (const g of s.groups ?? []) {
    kids.push(h("div", { class: "group" }, g.title ? h("div", { class: "group-title" }, g.title) : null, card(g.rows)));
  }
  if (s.advanced?.length) {
    const open = openAdvanced.has(s.id);
    kids.push(h("button", {
      class: "advanced-head", open, "aria-expanded": String(open),
      onclick: () => {
        open ? openAdvanced.delete(s.id) : openAdvanced.add(s.id);
        render();
      },
    }, icon(`${G}arrow-right-12.svg`), `ADVANCED (${s.advanced.length})`));
    kids.at(-1).firstChild.classList.add("chev");
    if (open) {
      kids.push(h("div", { class: "group" }, card(s.advanced)));
    }
  }
  groups.replaceChildren(...kids);
}

function show(id) {
  current = paneFor(id) ?? "general";
  $("find").value = "";
  Services.prefs.setStringPref("tranduil.settings.page", current);
  render();
  $("main").scrollTop = 0;
}

function start() {
  const side = $("sections");
  for (const s of SECTIONS) {
    if (s.separator) {
      side.append(h("div", { class: "side-rule" }));
      continue;
    }
    side.append(h("div", { class: "side-row", "data-id": s.id, role: "tab", onclick: () => show(s.id) },
      h("span", { class: "icon-frame" }, icon(s.icon)), s.title));
  }
  $("find").addEventListener("input", () => render());
  document.addEventListener("keydown", e => {
    if ((e.ctrlKey || e.metaKey) && e.key == "f") {
      $("find").focus();
      e.preventDefault();
    } else if (e.key == "Escape") {
      if ($("find").value) {
        $("find").value = "";
        render();
      } else {
        // Opened as a window (no browser around it), Esc closes it; in a tab it stays.
        if (!window.browsingContext.embedderElement) {
          window.close();
        }
      }
    }
  });
  // Settings changed elsewhere (another window, Firefox's own page) show here at once.
  const watched = new Set(SECTIONS.flatMap(s => [...(s.groups ?? []).flatMap(g => g.rows), ...(s.advanced ?? [])]).flatMap(r => r.prefs ?? []));
  const observer = { observe: (_s, _t, name) => watched.has(name) && render() };
  for (const name of watched) {
    Services.prefs.addObserver(name, observer);
  }
  // The filter lists coming in, or failing, show at once too.
  const lists = { observe: () => render() };
  Services.obs.addObserver(lists, "tranduil-lists-changed");
  window.addEventListener("unload", () => {
    for (const name of watched) {
      Services.prefs.removeObserver(name, observer);
    }
    Services.obs.removeObserver(lists, "tranduil-lists-changed");
  });
  // Zen's opener may name a pane, and an open window may be asked for another.
  window.gZenSettingsWindow = { showPane: show };
  // A pane asked for: the tab's #fragment, or a window's argument.
  const asked = location.hash.slice(1) || window.arguments?.[0]?.QueryInterface?.(Ci.nsISupportsString)?.data;
  current = paneFor(asked) ?? getPref("tranduil.settings.page", "general");
  window.addEventListener("hashchange", () => location.hash && show(location.hash.slice(1)));
  render();
}

start();
