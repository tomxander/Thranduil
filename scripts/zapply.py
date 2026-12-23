"""Applies Tranduil's layer to a Zen checkout: preferences, and the stylesheet that gives the
window Search's look.

Prefs Zen already defines (prefs/**/*.yaml) get their value changed in place, so no pref is ever
defined twice; prefs Zen doesn't define go to prefs/tranduil/tranduil.yaml. Zen's ffprefs tool
turns all of them into the browser's defaults at `npm run import`.

Run: python scripts/zapply.py   (applies to E:\\tw\\zen; then `npm run import` and `npm run build`)
"""
from __future__ import annotations

import re
import sys
from dataclasses import dataclass
from pathlib import Path

import workdir

from zedits import FieldNotFound

ROOT = Path(__file__).resolve().parents[1]
ZEN = workdir.ZEN
LOOK = ROOT / "zen" / "tranduil-look.css"


@dataclass(frozen=True)
class Locked:
    """A pref the user can't change (shown greyed out in about:config)."""
    value: object


# The network rule (spec 7a, 9a) and Search's look (Z2 first pass). See docs/network.md.
PREFS: dict[str, object] = {
    # Search's tab groups (TabGroups.swift) ride on Firefox's own, which Zen leaves off.
    "browser.tabs.groups.enabled": True,
    # Telemetry, studies, Pocket and recommendations: off for good.
    "toolkit.telemetry.enabled": Locked(False),
    "toolkit.telemetry.unified": Locked(False),
    "datareporting.healthreport.uploadEnabled": Locked(False),
    "datareporting.policy.dataSubmissionEnabled": Locked(False),
    # Release builds are official (MOZILLA_OFFICIAL), and an official build uploads Glean pings for
    # real (gkrust-features.mozbuild). The usage-reporting ping follows this pref, not the one above,
    # and would go to incoming.telemetry.mozilla.org.
    "datareporting.usage.uploadEnabled": Locked(False),
    # zen.js and firefox.js turn these on in official builds only; keep the dev build's behaviour:
    # no start-up fade-in, and no OS-level "pin to taskbar" or "make default" prompts shown unasked.
    "zen.watermark.enabled": False,
    "browser.bypassAutoTriggerActions": True,
    "app.shield.optoutstudies.enabled": Locked(False),
    "app.normandy.enabled": Locked(False),
    "extensions.pocket.enabled": Locked(False),
    "browser.newtabpage.activity-stream.feeds.topsites": False,
    # Ctrl+T makes a real blank tab at once, as Search's launch() does (Browser.swift:5919-5971):
    # its tile shows, the field floats over it, the address loads into it. Zen's field with no tab
    # is Search's "floating new tab", off by default. The blank tab is blank, not Firefox's page.
    "zen.urlbar.replace-newtab": False,
    "browser.newtabpage.enabled": False,
    # A start brings back the tab you were on (Browser.swift:4550). Zen went to its own empty tab, which
    # is off here, and so opened one more blank tab at every start.
    "zen.workspaces.continue-where-left-off": True,
    # The last page closed beside pins leaves a blank tab, not a pin you hadn't asked for (Prefs.swift:972).
    "zen.workspaces.open-new-tab-if-last-unpinned-tab-is-closed": True,
    # Ctrl+Tab is Search's recent-tabs switcher with pictures of the pages (Shortcuts.swift:318).
    "browser.ctrlTab.sortByRecentlyUsed": True,
    # Saved passwords are offered under a sign-in box when it is clicked, never filled in as the
    # page opens (Search's Vault: "never filling anything on its own"). A switch in Settings.
    "signon.autofillForms": False,
    # Ctrl+Return opens what is typed in a new tab behind, Ctrl+Shift+Return in front, as Search's
    # Cmd+Return (App.swift:2550-2556); Firefox added .com with it.
    "browser.urlbar.ctrlCanonizesURLs": False,
    # Firefox Accounts and Sync are removed in favour of folder sync (later).
    "identity.fxaccounts.enabled": Locked(False),
    # No background connectivity or captive-portal checks; DoH off unless the user turns it on.
    "network.captive-portal-service.enabled": False,
    "network.connectivity-service.enabled": False,
    "network.trr.mode": 5,
    # Safe Browsing off, but a switch the user can turn on.
    "browser.safebrowsing.malware.enabled": False,
    "browser.safebrowsing.phishing.enabled": False,
    "browser.safebrowsing.downloads.remote.enabled": False,
    # Per-user installs update without Mozilla's maintenance service (Z1 Task 7).
    "app.update.service.enabled": False,
    # Found by the network audit (15 Dec 2026): nothing fetched on first run or in the background.
    # Zen's welcome and privacy pages opened as tabs on first run (with Cloudflare's analytics);
    # Firefox's privacy notice tab; the region lookup; web push connecting at startup (a switch).
    "startup.homepage_welcome_url": "",
    "startup.homepage_welcome_url.additional": "",
    "startup.homepage_override_url": "",
    "datareporting.policy.firstRunURL": "",
    "browser.region.network.url": "",
    "browser.region.update.enabled": False,
    # Find on page as Search shows it (PageFind.swift:709-710): every match marked, the current one
    # in orange with black text. ("black", not "#000000": Zen's pref tool leaves a value with no
    # letters in it unquoted, which breaks the line.) The other matches' colours don't follow
    # ui.textHighlight* in this build, so those are left alone.
    "findbar.highlightAll": True,
    # Find on page as Search paints it (PageFind.swift:709-710): every match yellow, the current one
    # orange, both with black text. Zen's own is magenta (#ef0fff).
    "ui.textHighlightBackground": "#ffff00",
    "ui.textHighlightForeground": "black",
    "ui.textSelectAttentionBackground": "#ff9632",
    "ui.textSelectAttentionForeground": "black",
    "dom.push.connection.enabled": False,
    # Zen's share feature uploads to Zen's own server; Search has no such feature.
    "zen.share.base-url": "",
    # Links the user may follow (About, update failure): Tranduil's, not Zen's.
    "app.update.url.manual": "https://github.com/tomxander/Thranduil/releases",
    "app.update.url.details": "https://github.com/tomxander/Thranduil/releases",
    "app.releaseNotesURL": "https://github.com/tomxander/Thranduil/releases",
    "app.releaseNotesURL.aboutDialog": "https://github.com/tomxander/Thranduil/releases",
    "app.releaseNotesURL.prompt": "https://github.com/tomxander/Thranduil/releases",
    # DRM video allowed (Tom, 15 Dec 2026).
    "media.eme.enabled": True,
    "media.gmp-widevinecdm.enabled": True,
    # Search's look: a flat frame, no Mica, no acrylic, the page as a card.
    # Firefox's branding sets this and BrowserGlue reads it with no fallback; without it a
    # startup step threw and took the content blocking switcher with it (Settings > Strict).
    "app.update.checkInstallTime.days": 63,
    # Settings > Remove click trackers: Firefox's list comes only over Remote Settings, which the
    # network rule keeps closed. Search's own list (CleanLink.swift:12-15).
    "privacy.query_stripping.strip_list": "fbclid gclid dclid gbraid wbraid msclkid yclid twclid "
                                          "ttclid mc_eid igshid igsh _hsenc _hsmi mkt_tok",
    "widget.windows.mica": False,
    # Settings › Glass: when it is on, a blur of what is behind the window, as Search's glass
    # (Glass.swift:19): acrylic (2), not Mica's wallpaper tint.
    "widget.windows.mica.toplevel-backdrop": 2,
    "zen.view.grey-out-inactive-windows": False,
    "zen.theme.border-radius": 16,
    "zen.theme.acrylic-urlbar": False,
    "zen.theme.acrylic-sidebar": False,
    "zen.theme.essentials-favicon-bg": False,
    # No toolbar: the address field floats over the page on Ctrl+L, as Search's.
    "zen.urlbar.behavior": "float",
    "zen.urlbar.single-toolbar-show-copy-url": False,
    # The window buttons at the top of the column, where Search has its traffic lights.
    "zen.view.experimental-force-window-controls-left": True,
    "zen.view.sidebar-expanded.max-width": 440,
    # Search's "+ New tab" row sits under the tabs.
    "zen.view.show-newtab-button-top": False,
    # Only the swipe closes a tab a link opened, as in Search (tranduil-swipe.js); Zen's own also
    # closed it on the back button, Alt+Left and a mouse's back button.
    "zen.tabs.close-on-back-with-no-history": False,
    # Zen extras Search doesn't have.
    # The downloads door only while files come in, unless Settings says always (Search's
    # alwaysShowsDownloads, off unless asked for; tranduil-downloads.js).
    "browser.download.autohideButton": True,
    # Profiles, as Search's: Firefox's own (tranduil-profiles.js). Zen had them off.
    "browser.profiles.enabled": True,
    # Coding agents using Tranduil, off until switched on (Settings › About › Developer; docs/agents.md).
    "tranduil.agents.enabled": False,
    "zen.downloads.download-animation": False,  # Search's flight is off unless asked for (DownloadFlight.swift)
    "zen.mediacontrols.enabled": False,  # Search's own rows stand there (tranduil-player.js)
    "zen.view.show-clear-tabs-button": False,
    "zen.view.show-scroll-to-selected-tab": False,
    # Search's timings (docs/search-map/interactions.md): the peek on the settle spring (0.30 s); the
    # column out over the page hides 65 ms after the pointer leaves, and up to 48 px past the
    # window's side still counts as on it (Fold.swift:603, :611); spaces don't wrap at the ends.
    "zen.glance.animation-duration": 300,
    "zen.view.compact.sidebar-keep-hover.duration": 65,
    "zen.view.compact.outside-window-edge-offset.horizontal": 48,
    "zen.workspaces.wrap-around-navigation": False,
    # Zen's first-run wizard (themes, import, a tour) isn't Search's: Tranduil opens straight to
    # its window. Zen only skips it when run headless, so a fresh profile on screen got it.
    "zen.welcome-screen.seen": True,
    # Search's glide (response 0.34 s) for switching spaces.
    "zen.workspaces.switch-animation-duration": 283,
}


# Edits to Zen's own source, for what prefs and CSS can't reach: (file, Zen's text, ours[, how
# many times]). Each must find Zen 1.26b's text exactly that often (once unless given), or ours
# applied already, or fail loudly.
SOURCE_EDITS: tuple[tuple, ...] = (
    # Search's address-bar commands (AddressCommands.swift:36-57), by Search's words: New Tab, New Private
    # Tab, Bookmarks, History, Downloads, Passwords and Toggle Sidebar. Zen's quick actions had none of
    # the first five and named the other two Open Private Window and Toggle Compact Mode. Each runs the
    # command Tranduil's menu and keys run for it.
    ("src/zen/urlbar/ZenUBGlobalActions.sys.mjs",
     """const globalActionsTemplate = [
  {
    l10nId: "zen-action-toggle-compact-mode",
""",
     """const globalActionsTemplate = [
  {
    tranduilLabel: "New Tab",
    command: "cmd_newNavigatorTab",
    icon: "chrome://browser/skin/zen-icons/plus.svg",
  },
  {
    tranduilLabel: "Bookmarks",
    command: "Browser:ShowAllBookmarks",
    icon: "chrome://browser/skin/zen-icons/bookmark.svg",
  },
  {
    tranduilLabel: "History",
    command: "Browser:ShowAllHistory",
    icon: "chrome://browser/skin/zen-icons/history.svg",
  },
  {
    tranduilLabel: "Downloads",
    command: "Tools:Downloads",
    icon: "chrome://browser/skin/zen-icons/downloads.svg",
  },
  {
    tranduilLabel: "Passwords",
    command: "Tranduil:Passwords",
    icon: "chrome://browser/skin/zen-icons/passwords.svg",
  },
  {
    tranduilLabel: "Toggle Sidebar",
    l10nId: "zen-action-toggle-compact-mode",
"""),
    ("src/zen/urlbar/ZenUBGlobalActions.sys.mjs",
     """    l10nId: "zen-action-open-private-window",
""",
     """    tranduilLabel: "New Private Tab",
    l10nId: "zen-action-open-private-window",
"""),
    ("src/zen/urlbar/ZenUBGlobalActions.sys.mjs",
     """  get label() {
    return labelFor(action.l10nId);
  },
""",
     """  get label() {
    return action.tranduilLabel ?? labelFor(action.l10nId);
  },
"""),
    # Zen's Alt+L opened a little window from any app (found 19 Dec); Tranduil's keys work in its own
    # windows only. Zen defines the switch as a static pref, on for Windows, which PREFS can't reach.
    ("prefs/zen/static.yaml",
     """- name: zen.keyboard.global-shortcuts.enabled
  cpptype: bool
  value: true
""",
     """- name: zen.keyboard.global-shortcuts.enabled
  cpptype: bool
  value: false
"""),
    # Zen's library footer asks for donations to Zen. Search has no such button.
    ("src/zen/library/ZenLibrary.mjs",
     """      {
        image: "chrome://browser/skin/zen-icons/heart-circle-fill.svg",
        l10nId: "library-footer-donate-button",
        command: () => {
          window.openTrustedLinkIn("https://www.zen-browser.app/donate", "tab");
          ZenLibrary.animateProgress(0);
        },
      },
""",
     """      // Tranduil: no donate button; Search's library has none.
"""),
    # Zen's Mods store is not offered (design 7a): mods come from Zen's servers. Hidden in Firefox's
    # settings page; Tranduil's own Settings never shows it. An attribute on an added line keeps
    # the patch's line counts.
    ("src/browser/components/preferences/preferences-xhtml.patch",
     '+      <html:moz-page-nav-button id="category-zen-marketplace"\n',
     '+      <html:moz-page-nav-button id="category-zen-marketplace" hidden="true"\n'),
    # Dragged narrow, Search's column turns into its icon strip (Side.swift:230-233, "Narrow to
    # icons", on by default); Zen hides it into compact mode. Settings › Appearance can turn it off.
    ("src/zen/common/sys/ZenCustomizableUI.sys.mjs",
     """        setWidth(drag.startWidth);
        drag.reveal = true;
        this.#collapseSidebarIntoCompactMode(window);
        return;""",
     """        setWidth(drag.startWidth);
        if (Services.prefs.getBoolPref("tranduil.sidebar.narrowIcons", true)) {
          // Tranduil: Search's strip (Side.swift:224-233): icons, its edge kept to pull back out.
          Services.prefs.setBoolPref("tranduil.sidebar.narrowed", true);
          Services.prefs.setBoolPref("zen.view.sidebar-expanded", false);
          endDrag(false);
          return;
        }
        drag.reveal = true;
        this.#collapseSidebarIntoCompactMode(window);
        return;"""),
    # The column's least width is Search's 120 (Metrics.sideMin, Design.swift:343). Zen measured its
    # caption buttons for it before Tranduil's sheet shrank them and wrote 254 inline, which the edge
    # drag obeys: any drag snapped the column to 254, wider than its own 232.
    # Settings > Tabs: Right. With Search's buttons (not Windows'), Zen moves the window's buttons into
    # the bar above the page, which Tranduil keeps 8 high: they vanished. Search keeps them in the
    # column, at its own left (App.swift:1821-1825).
    ("src/zen/common/modules/ZenVerticalTabsManager.mjs",
     """      if (shouldHide) {
        appContentNavbarContaienr.append(windowButtons);
      }
""",
     """      // Tranduil: on the right the window's buttons stay in the column, at its left, as Search's.
      if (isRightSide && isSingleToolbar && !isCompactMode && !this.isWindowsStyledButtons) {
        topButtons.prepend(windowButtons);
      } else if (shouldHide) {
        appContentNavbarContaienr.append(windowButtons);
      }
"""),
    ("src/zen/common/modules/ZenVerticalTabsManager.mjs",
     """  getSidebarMinWidth() {
    if (AppConstants.platform === "macosx") {""",
     """  getSidebarMinWidth() {
    // Tranduil: Search's least width (Metrics.sideMin, Design.swift:343); the helm moves under the
    // lights when the row doesn't fit (tranduil-look.css).
    if (Services.prefs.getBoolPref("tranduil.layout.searchWidths", true)) {
      return 120;
    }
    if (AppConstants.platform === "macosx") {"""),
    # Search's top row never overflows. Firefox summed its doors side by side and, as the column
    # narrowed, moved reload into a hidden menu behind a chevron, and didn't bring it back when the
    # column widened. The row isn't overflowable, as Zen's foot row isn't.
    ("src/zen/common/sys/ZenCustomizableUI.sys.mjs",
     """        defaultPlacements: ["zen-toggle-compact-mode"],
        defaultCollapsed: null,
        overflowable: true,""",
     """        defaultPlacements: ["zen-toggle-compact-mode"],
        defaultCollapsed: null,
        overflowable: false,"""),
    ("src/zen/common/sys/ZenCustomizableUI.sys.mjs",
     """        overflowable="true"
        default-overflowbutton="nav-bar-overflow-button"
        default-overflowtarget="widget-overflow-list"
        default-overflowpanel="widget-overflow"
        addon-webext-overflowbutton=""",
     """        addon-webext-overflowbutton="""),
    # Ctrl+O is Search's Open File and Ctrl+Shift+N its private window (Shortcuts.swift:244, 247);
    # Zen had them for opening a peek fully and an unsynced window, which keep their menu items.
    ("src/browser/base/content/zen-keysets.inc.xhtml",
     '<key id="zen-glance-expand" key="O" modifiers="accel" command="cmd_zenExpand"/>',
     '<key id="zen-glance-expand" command="cmd_zenExpand"/>'),
    ("src/browser/base/content/zen-keysets.inc.xhtml",
     '<key id="zen-new-unsynced-window" key="N" modifiers="accel,shift" command="cmd_zenNewNavigatorUnsynced"/>',
     '<key id="zen-new-unsynced-window" command="cmd_zenNewNavigatorUnsynced"/>'),
    # Search's Settings is a tab of its own (Browser.swift:242-256), and every way in opens it, a pane
    # asked for included. Zen sent those to Firefox's own settings page, so two showed at once.
    ("src/zen/settings/ZenSettings.sys.mjs",
     """    if (paneID || extraArgs?.urlParams) {
      return false;
    }
    this.open();
    return true;""",
     """    // Tranduil: every way in opens Search's Settings; Firefox's own page only from its About.
    this.open(paneID || undefined);
    return true;"""),
    ("src/zen/settings/ZenSettings.sys.mjs",
     """  open(pane) {
    const existing = this.window;""",
     """  open(pane) {
    // Tranduil: in a tab of its own, as Search's; one tab, brought forward when open.
    const browserWindow = lazy.BrowserWindowTracker.getTopWindow();
    if (browserWindow) {
      browserWindow.switchToTabHavingURI(SETTINGS_WINDOW_URL + (pane ? `#${pane}` : ""), true, {
        ignoreFragment: "whenComparingAndReplace",
        triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
      });
      browserWindow.focus();
      return browserWindow;
    }
    const existing = this.window;"""),
    # Search's strip: pulled under 96 (Metrics.narrowLine = sideMin - 24, Design.swift:348) the
    # titled column becomes the strip; Zen collapsed at 60.
    ("src/zen/common/sys/ZenCustomizableUI.sys.mjs",
     "const kCollapseSidebarWidth = 60;",
     "const kCollapseSidebarWidth = 96; // Tranduil: Search's narrow line (Design.swift:348)"),
    # The strip's edge pulls back out: the drag starts as if at 96 - 24 = 72, so 24 of pull gives
    # titles again (Side.swift:222, 643-646).
    ("src/zen/common/sys/ZenCustomizableUI.sys.mjs",
     """      drag = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startWidth: toolboxRect.width,""",
     """      // Tranduil: from Search's strip, or from icons only (Tom couldn't get back from those), the
      // pull starts as if at 96 - 24 (Side.swift:643-646).
      const fromStrip =
        window.document.documentElement.getAttribute("zen-sidebar-expanded") != "true";
      drag = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startWidth: fromStrip ? 72 : toolboxRect.width,
        fromStrip,"""),
    ("src/zen/common/sys/ZenCustomizableUI.sys.mjs",
     """      const width = drag.startWidth + drag.direction * (pointerX - drag.startX);
      if (drag.reveal) {""",
     """      const width = drag.startWidth + drag.direction * (pointerX - drag.startX);
      if (drag.fromStrip) {
        // Tranduil: titles again once the pull passes the narrow line (Side.swift:224-233).
        if (width < kCollapseSidebarWidth) {
          return;
        }
        drag.fromStrip = false;
        Services.prefs.setBoolPref("tranduil.sidebar.narrowed", false);
        Services.prefs.setBoolPref("zen.view.sidebar-expanded", true);
      }
      if (drag.reveal) {"""),
    # A double-click on the edge gives titles at 232, from the strip or any width (Side.swift:674-679).
    ("src/zen/common/sys/ZenCustomizableUI.sys.mjs",
     """    splitter.addEventListener("pointerup", () => endDrag(true));
""",
     """    splitter.addEventListener("pointerup", () => endDrag(true));
    // Tranduil: a double-click on the edge gives titles at 232 (Side.swift:674-679).
    splitter.addEventListener("dblclick", () => {
      Services.prefs.setBoolPref("tranduil.sidebar.narrowed", false);
      Services.prefs.setBoolPref("zen.view.sidebar-expanded", true);
      setWidth(232);
    });
"""),
    # Search opens a page beside the current one with Ctrl+Alt+N (Browser.swift:5488; Cmd+Opt+N).
    ("src/browser/base/content/zen-keysets.inc.xhtml",
     'id="zen-new-empty-split-view" key="*" modifiers="accel,shift"',
     'id="zen-new-empty-split-view" key="N" modifiers="accel,alt"'),
    # Settings as Search's: Tranduil's own page (zen/settings), opened where Zen opens its settings
    # window, in Search's 720 x 540 panel (Settings.swift:130).
    ("src/zen/settings/ZenSettings.sys.mjs",
     """const SETTINGS_WINDOW_URL =
  "chrome://browser/content/zen-components/windows/zen-settings-window.xhtml";""",
     """const SETTINGS_WINDOW_URL =
  "chrome://browser/content/zen-styles/tranduil-settings.xhtml";"""),
    ("src/zen/settings/ZenSettings.sys.mjs",
     'const features = "chrome,centerscreen,dialog,resizable=no";',
     'const features = "chrome,centerscreen,dialog,resizable=no,width=720,height=540";'),
    # Links from other apps open as a tab, as in Search; Zen sends them to its "Little Zen" window.
    ('src/zen/space-routing/ZenSpaceRoutingManager.sys.mjs',
     '?? LITTLE_WINDOW_ROUTE;',
     '?? "most-recent-space";'),
    # Interface strings that call the browser Zen. Zen's donate link and mod store keep its name.
    ('locales/en-US/browser/browser/zen-general.ftl',
     'Zen now syncs windows',
     'Tranduil now syncs windows'),
    ('locales/en-US/browser/browser/zen-general.ftl',
     'zen-little-window-title = Little Zen',
     'zen-little-window-title = Little window'),
    ('locales/en-US/browser/browser/zen-general.ftl',
     'Opened in <i data-l10n-name="name">Little Zen</i>',
     'Opened in a <i data-l10n-name="name">little window</i>'),
    ('locales/en-US/browser/browser/zen-library.ftl',
     '-library-space-routing-little-window-name = Little Zen',
     '-library-space-routing-little-window-name = Little window'),
    ('locales/en-US/browser/browser/zen-library.ftl',
     'by showing them in the Zen Library.',
     'by showing them in the Library.'),
    ('locales/en-US/browser/browser/zen-library.ftl',
     '    .label = Hide from Zen',
     '    .label = Hide from Tranduil'),
    ('locales/en-US/browser/browser/zen-boosts.ftl',
     'Add this Boost to Zen?',
     'Add this Boost to Tranduil?'),
    ('locales/en-US/browser/browser/zen-share.ftl',
     'Add Space to Zen',
     'Add Space to Tranduil'),
    ('locales/en-US/browser/browser/zen-share.ftl',
     'Add Folder to Zen',
     'Add Folder to Tranduil'),
    ('locales/en-US/browser/browser/zen-share.ftl',
     'Zen uploads a copy of these tabs',
     'Tranduil uploads a copy of these tabs'),
    # The column's default width: Search's side = 232 (Design.swift:336). Zen: 186 off macOS.
    ("src/zen/common/sys/ZenCustomizableUI.sys.mjs",
     'AppConstants.platform === "macosx" ? "230px" : "186px";',
     'AppConstants.platform === "macosx" ? "230px" : "232px";'),
    # A space's own colour, for Search's wash (tranduil-look.css). Zen exposes only an accent
    # adjusted for UI, not the colour itself.
    ("src/zen/spaces/ZenGradientGenerator.mjs",
     """          docElement.style.setProperty(
            "--zen-primary-color",
            this.getAccentColorForUI(dominantColor, isDarkMode)
          );
""",
     """          docElement.style.setProperty(
            "--zen-primary-color",
            this.getAccentColorForUI(dominantColor, isDarkMode)
          );
          docElement.style.setProperty("--tr-space-colour", `rgb(${dominantColor.join(", ")})`);
"""),
    # Search's fold (Design.swift: fold out spring 0.14/0.86, in 0.13/1.0), timed against Arc and
    # Dia: 90% of the way out in about 95 ms, back in about 70 ms, damped all the way going in.
    # Calibrated headless against those (frame-sampled margin, 90% of the travel): 0.06 s
    # gives about 70 ms going in, 0.13 s with its 0.14 bounce about 95 ms coming out.
    ("src/zen/compact-mode/ZenCompactMode.mjs",
     """              ease: "easeIn",
              type: "spring",
              bounce: 0,
              duration: 0.1,
""",
     """              ease: "easeIn",
              type: "spring",
              bounce: 0,
              visualDuration: 0.06,
"""),
    ("src/zen/compact-mode/ZenCompactMode.mjs",
     """              ease: "easeOut",
              type: "spring",
              bounce: 0,
              duration: 0.1,
""",
     """              ease: "easeOut",
              type: "spring",
              bounce: 0.14,
              visualDuration: 0.13,
"""),
    # Search's peek (Peek.swift:291-356), on Zen's glance: a panel 82% of the page wide and 86%
    # high, over the page left where it is and dimmed with 22% black (tranduil-look.css), not
    # shrunk to 97% and faded to 30% as Zen does.
    ("src/zen/glance/ZenGlanceManager.mjs", "const widthPercent = 0.8;", "const widthPercent = 0.82;"),
    ("src/zen/glance/ZenGlanceManager.mjs", "const refHeight = tabPanelsRect.height;", "const refHeight = tabPanelsRect.height * 0.86;"),
    ("src/zen/glance/ZenGlanceManager.mjs", "height: tabPanelsRect.height,\n", "height: tabPanelsRect.height * 0.86,\n", 2),
    ("src/zen/glance/ZenGlanceManager.mjs", 'this.browserWrapper.style.height = "100%";\n    this.browserWrapper.style.width = "80%";',
     'this.browserWrapper.style.height = "86%";\n    this.browserWrapper.style.width = "82%";'),
    ("src/zen/glance/ZenGlanceManager.mjs", "const GLANCE_BACKGROUND_SCALE = 0.97;", "const GLANCE_BACKGROUND_SCALE = 1;"),
    ("src/zen/glance/ZenGlanceManager.mjs", "parentSidebarContainer.style.opacity = 0.3;", "parentSidebarContainer.style.opacity = 1;"),
    ("src/zen/glance/ZenGlanceManager.mjs", "opacity: [1, 0.3],", "opacity: [1, 1], // Tranduil: the page stays as it is (open)"),
    ("src/zen/glance/ZenGlanceManager.mjs", "opacity: [0.3, 1],", "opacity: [1, 1], // Tranduil: the page stays as it is (close)"),
    # Search's peek opens where it ends up, fading in from 98% on the settle spring, and leaves
    # the same way in 0.14 s (Peek.swift:308, :194). Zen's grows out of the link along an arc.
    ('src/zen/glance/ZenGlanceManager.mjs',
     'const imageDataElement = this.#handleElementPreview(data);',
     '// Tranduil: no snapshot of the link; the peek fades in where it ends up (Peek.swift:308).\n    data = { ...data, elementData: null };\n    const imageDataElement = this.#handleElementPreview(data);'),
    ('src/zen/glance/ZenGlanceManager.mjs',
     '      startPosition = {\n        x: clientX + width / 2,\n        y: clientY + height / 2,\n        width,\n        height,\n      };',
     "      // Tranduil: from the panel's own place at 98% (Peek.swift:308), not out of the link.\n      startPosition = {\n        x: tabPanelsRect.width / 2,\n        y: tabPanelsRect.height / 2,\n        width: tabPanelsRect.width * widthPercent * 0.98,\n        height: tabPanelsRect.height * 0.86 * 0.98,\n      };"),
    ('src/zen/glance/ZenGlanceManager.mjs',
     '      endPosition = {\n        x: Math.floor(clientX + width / 2),\n        y: Math.floor(clientY + height / 2),\n        width,\n        height,\n      };',
     '      // Tranduil: back to 98% where it is, fading (Peek.swift:194), not into the link.\n      endPosition = {\n        x: tabPanelsRect.width / 2,\n        y: tabPanelsRect.height / 2,\n        width: tabPanelsRect.width * widthPercent * 0.98,\n        height: tabPanelsRect.height * 0.86 * 0.98,\n      };'),
    ('src/zen/glance/ZenGlanceManager.mjs',
     '      sequence.scaleY.push(scaleY);\n    }\n\n    return sequence;',
     '      sequence.scaleY.push(scaleY);\n    }\n\n    // Tranduil: Search\'s peek fades as it scales (Peek.swift:308, :194).\n    sequence.opacity = sequence.x.map((_, i) =>\n      direction === "opening" ? Math.min(1, (i / steps) * 2.5) : 1 - i / steps\n    );\n\n    return sequence;'),
    ('src/zen/glance/ZenGlanceManager.mjs',
     '          duration: this.#GLANCE_ANIMATION_DURATION,\n          easing: "ease-out",',
     '          duration: 140, // Tranduil: Search\'s quick (Peek.swift:194)\n          easing: "ease-out",'),
    # Search's folded column (SideIcons.swift) keeps the window buttons and the doors at its top
    # and still has no toolbar; Zen left its single-toolbar layout when the column folded, and
    # brought back a toolbar across the window with a docked address bar.
    # And folding the column switched Zen's single-toolbar layout off for good (the pref stayed off
    # after unfolding): one fold, and the window had a full toolbar from then on.
    ("src/zen/common/modules/ZenVerticalTabsManager.mjs",
     """    Services.prefs.setBoolPref("zen.view.sidebar-expanded", newVal);
    Services.prefs.setBoolPref("zen.view.use-single-toolbar", false);
""",
     """    Services.prefs.setBoolPref("zen.view.sidebar-expanded", newVal);
"""),
    ("src/zen/common/modules/ZenVerticalTabsManager.mjs",
     "((this._prefsUseSingleToolbar && isVerticalTabs && isSidebarExpanded) ||",
     "((this._prefsUseSingleToolbar && isVerticalTabs) ||"),
    # Search's space slide (SpaceSwipe.swift:1340-1406): critically damped at 34 rad/s, set off at
    # half its own pace; most of the way in a tenth of a second, in place in a fifth. Zen's spring
    # set off from rest. The easing is generated by scripts/zmotion.py (a test keeps them equal).
    # Twice: the rows, and their container.
    ("src/zen/spaces/ZenSpaceManager.mjs",
     """                type: "spring",
                bounce: 0,
                duration: kGlobalAnimationDuration,
""",
     """                type: "tween",
                duration: 0.25,
                ease: (p) => p >= 1 ? 1 : (1 - (1 + 17 * p * 0.25) * Math.exp(-34 * p * 0.25)) / 0.998932,
""", 2),
    # A blank tab is never brought back at a start (Search's restoreRow: "an empty page is never
    # written"), and the tab you were on is found by its own id: Zen counted places, which moved.
    ("src/zen/sessionstore/ZenSessionManager.sys.mjs",
     """    const sidebar = this.#sidebar;
    if (!sidebar) {
      return;
    }
    // If we should only sync""",
     """    const sidebar = this.#sidebar;
    if (!sidebar) {
      return;
    }
    const tranduilSelected =
      aWindowData.tabs?.[(aWindowData.selected || 0) - 1]?.zenSyncId;
    // If we should only sync"""),
    ("src/zen/sessionstore/ZenSessionManager.sys.mjs",
     """    // Folders are always pinned, so we dont need to check for the pinned state here.
    aWindowData.folders = sidebar.folders;
""",
     """    aWindowData.tabs = aWindowData.tabs.filter(
      tab =>
        tab.pinned ||
        tab.groupId ||
        tab.splitViewId ||
        !this.#isBlankTabData(tab)
    );
    aWindowData.tranduilSelected = aWindowData.tabs.some(
      tab => tab.zenSyncId === tranduilSelected
    )
      ? tranduilSelected
      : null;

    // Folders are always pinned, so we dont need to check for the pinned state here.
    aWindowData.folders = sidebar.folders;
"""),
    ("src/zen/spaces/ZenSpaceManager.mjs",
     """      this._sessionSelected = aWinData.selected;
""",
     """      this._sessionSelected = aWinData.selected;
      this._tranduilSelected = aWinData.tranduilSelected;
"""),
    # With "Open a New Tab page" the start is on a blank tab, whatever was in front before.
    ("src/zen/spaces/ZenSpaceManager.mjs",
     """        this._tabToSelect = this._sessionSelected - 1;
""",
     """        this._tabToSelect =
          this._tranduilSelected &&
          Services.prefs.getIntPref("browser.startup.page") == 3
            ? tabs.findIndex(tab => tab.id === this._tranduilSelected)
            : -1;
"""),
)


# Edits to Firefox's own files, which Zen doesn't carry in src/: surfer's import writes them fresh, so
# they are made after every import (zbrand.py --after-import) and by apply().
ENGINE_EDITS: tuple[tuple, ...] = (
    # Search's Clear History spans (History.swift:480-527): the last hour, today, today and yesterday,
    # last 24 hours, last 7 days, last 30 days, all history, and a custom start. Firefox's dialog had the
    # last 1, 2 and 4 hours, today and everything. Custom… keeps its day in tranduil.sanitize.since (the
    # local midnight it starts at, in milliseconds), set by the dialog's date box.
    ("browser/modules/Sanitizer.sys.mjs",
     """  TIMESPAN_24HOURS: 6,
""",
     """  TIMESPAN_24HOURS: 6,
  TIMESPAN_TODAY_AND_YESTERDAY: 7,
  TIMESPAN_7DAYS: 8,
  TIMESPAN_30DAYS: 9,
  TIMESPAN_CUSTOM: 10,
  PREF_TRANDUIL_SINCE: "tranduil.sanitize.since",

  /** Custom…'s start, in milliseconds, or null while it has none or it is still to come. */
  get tranduilSince() {
    const since = parseInt(Services.prefs.getStringPref("tranduil.sanitize.since", ""));
    return Number.isFinite(since) && since <= Date.now() ? since : null;
  },
"""),
    ("browser/modules/Sanitizer.sys.mjs",
     """    get TIMESPAN_TODAY() {
      return Date.now() - new Date().setHours(0, 0, 0, 0);
    }, // time spent today
""",
     """    get TIMESPAN_TODAY() {
      return Date.now() - new Date().setHours(0, 0, 0, 0);
    }, // time spent today
    get TIMESPAN_TODAY_AND_YESTERDAY() {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() - 1);
      return Date.now() - start.valueOf();
    },
    TIMESPAN_7DAYS: 604800000, // 7*24*60*60*1000
    TIMESPAN_30DAYS: 2592000000, // 30*24*60*60*1000
    get TIMESPAN_CUSTOM() {
      const since = Sanitizer.tranduilSince;
      return since === null ? 0 : Date.now() - since;
    },
"""),
    ("browser/modules/Sanitizer.sys.mjs",
     """      case Sanitizer.TIMESPAN_24HOURS:
        startDate = endDate - 86400000000; // 24*60*60*1000000
        break;
""",
     """      case Sanitizer.TIMESPAN_24HOURS:
        startDate = endDate - 86400000000; // 24*60*60*1000000
        break;
      case Sanitizer.TIMESPAN_TODAY_AND_YESTERDAY:
      case Sanitizer.TIMESPAN_7DAYS:
      case Sanitizer.TIMESPAN_30DAYS:
        startDate = endDate - 1000 * Sanitizer.timeSpanMsMap[{
          [Sanitizer.TIMESPAN_TODAY_AND_YESTERDAY]: "TIMESPAN_TODAY_AND_YESTERDAY",
          [Sanitizer.TIMESPAN_7DAYS]: "TIMESPAN_7DAYS",
          [Sanitizer.TIMESPAN_30DAYS]: "TIMESPAN_30DAYS",
        }[ts]];
        break;
      case Sanitizer.TIMESPAN_CUSTOM: {
        // Nothing to clear without a day, or from a day still to come (Browser.clearHistory).
        const since = Sanitizer.tranduilSince;
        startDate = since === null ? endDate : since * 1000;
        break;
      }
"""),
    ("browser/base/content/sanitizeDialog.js",
     """    const ALL_TIMESPANS = [
      "TIMESPAN_HOUR",
      "TIMESPAN_2HOURS",
      "TIMESPAN_4HOURS",
      "TIMESPAN_TODAY",
      "TIMESPAN_EVERYTHING",
    ];
""",
     """    const ALL_TIMESPANS = [
      "TIMESPAN_HOUR",
      "TIMESPAN_TODAY",
      "TIMESPAN_TODAY_AND_YESTERDAY",
      "TIMESPAN_24HOURS",
      "TIMESPAN_7DAYS",
      "TIMESPAN_30DAYS",
      "TIMESPAN_CUSTOM",
      "TIMESPAN_EVERYTHING",
    ];
"""),
    ("browser/base/content/sanitizeDialog.js",
     """      6: "TIMESPAN_24HOURS",
    };
""",
     """      6: "TIMESPAN_24HOURS",
      7: "TIMESPAN_TODAY_AND_YESTERDAY",
      8: "TIMESPAN_7DAYS",
      9: "TIMESPAN_30DAYS",
      10: "TIMESPAN_CUSTOM",
    };
"""),
    ("browser/base/content/sanitizeDialog.js",
     """    document
      .getElementById("sanitizeDurationChoice")
      .addEventListener("select", () => this.selectByTimespan());
""",
     """    document
      .getElementById("sanitizeDurationChoice")
      .addEventListener("select", () => this.selectByTimespan());

    // Tranduil: Custom… asks for the day to clear from (Search's History.Span.custom), today at first
    // and never a day still to come. Its local midnight is kept for Sanitizer.getClearRange.
    const since = document.getElementById("tranduilSince");
    if (since) {
      const day = date => {
        const d = new Date(date);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      };
      const keep = () => {
        const [y, m, d] = (since.value || day(Date.now())).split("-").map(Number);
        Services.prefs.setStringPref(Sanitizer.PREF_TRANDUIL_SINCE, String(new Date(y, m - 1, d).valueOf()));
        this.updateDataSizesInUI();
      };
      const show = () => {
        const custom = this.selectedTimespan === Sanitizer.TIMESPAN_CUSTOM;
        since.hidden = !custom;
        if (custom) {
          since.max = day(Date.now());
          if (!since.value) {
            since.value = day(Sanitizer.tranduilSince ?? Date.now());
          }
          keep();
        }
      };
      since.addEventListener("change", keep);
      document.getElementById("sanitizeDurationChoice").addEventListener("select", show);
      show();
    }
"""),
    ("browser/base/content/sanitize_v2.xhtml",
     """          <menuitem
            data-l10n-id="clear-time-duration-value-last-hour"
            value="1"
          />
          <menuitem
            data-l10n-id="clear-time-duration-value-last-2-hours"
            value="2"
          />
          <menuitem
            data-l10n-id="clear-time-duration-value-last-4-hours"
            value="3"
          />
          <menuitem
            data-l10n-id="clear-time-duration-value-today"
            value="4"
            id="sanitizeSinceMidnight"
          />
          <menuseparator />
          <menuitem
            data-l10n-id="clear-time-duration-value-all-time"
            value="0"
          />
        </menupopup>
      </menulist>
""",
     """          <menuitem label="The last hour" value="1" />
          <menuitem label="Today" value="4" />
          <menuitem label="Today and yesterday" value="7" />
          <menuitem label="Last 24 hours" value="6" />
          <menuitem label="Last 7 days" value="8" />
          <menuitem label="Last 30 days" value="9" />
          <menuitem label="All history" value="0" />
          <menuseparator />
          <menuitem label="Custom…" value="10" />
        </menupopup>
      </menulist>
      <html:input type="date" id="tranduilSince" hidden="hidden" aria-label="Clear from" />
      <!-- Firefox names its Today item "Since midnight" by this id: a stand-in keeps Search's word. -->
      <html:span id="sanitizeSinceMidnight" hidden="hidden" />
"""),
    # Search's Ask for Touch ID before filling (Vault.FillProof): a saved password picked from the list
    # goes into the page only once Windows Hello says yes (zen/passwords/tranduil-fillproof.sys.mjs).
    ("toolkit/components/passwordmgr/LoginManagerParent.sys.mjs",
     """      case "PasswordManager:FillGeneratedPassword":
      case "PasswordManager:OnFieldAutoComplete": {
        this.sendAsyncMessage(message, data);
        break;
      }
""",
     """      case "PasswordManager:FillGeneratedPassword": {
        this.sendAsyncMessage(message, data);
        break;
      }
      case "PasswordManager:OnFieldAutoComplete": {
        // Tranduil: Settings › Passwords › Ask for Windows Hello before filling.
        const { TranduilFillProof } = ChromeUtils.importESModule(
          "chrome://browser/content/zen-styles/tranduil-fillproof.sys.mjs"
        );
        if (await TranduilFillProof.allow(this.browsingContext)) {
          this.sendAsyncMessage(message, data);
        }
        break;
      }
"""),
    # Settings > Show the bookmarks bar: On new tabs. Tranduil's new tab is about:blank, which Firefox
    # doesn't count as a new-tab page (a link opening in a new tab passes through it too). A blank
    # tab that has stopped loading is one.
    ("browser/base/content/browser-places.js",
     """  isOnNewTabPage(uri) {
    if (!uri) {
      return false;
    }
""",
     """  isOnNewTabPage(uri) {
    if (!uri) {
      return false;
    }
    // Tranduil: the blank tab is the new tab, once it has stopped loading.
    if (uri.spec == "about:blank" && !gBrowser?.selectedBrowser?.webProgress?.isLoadingDocument) {
      return true;
    }
"""),
    # Search's find colours on every page (PageFind.swift:709): Firefox swaps a highlight whose colour
    # is close to the page's background (yellow on white turned black), unless the selection carries
    # its own colours and the same ones for the swap.
    ("toolkit/modules/FinderHighlighter.sys.mjs",
     """      findSelection.addRange(range);
      // Check if the range is inside an (i)frame.""",
     """      findSelection.addRange(range);
      // Tranduil: Search's yellow with black text, which Firefox's contrast swap can't turn round.
      try {
        findSelection.setColors("black", "#ffff00", "black", "#ffff00");
      } catch (e) {}
      // Check if the range is inside an (i)frame."""),
    # Search's find count is "1 of 3" (Browser.swift findStatus), not "1 of 3 matches".
    ("toolkit/locales/en-US/toolkit/main-window/findbar.ftl",
     """            [one] { $current } of { $total } match
           *[other] { $current } of { $total } matches
""",
     """            [one] { $current } of { $total }
           *[other] { $current } of { $total }
"""),
    # ... and "1000+" past the counting limit ("\(count)+").
    ("toolkit/locales/en-US/toolkit/main-window/findbar.ftl",
     """            [one] More than { $limit } match
           *[other] More than { $limit } matches
""",
     """            [one] { $limit }+
           *[other] { $limit }+
"""),
    # Design section 4: Remote Settings keeps only the security lists (CRLite, OneCRL, intermediate
    # certificates, the add-on blocklist). Every other list (search engines, tracking-protection
    # tweaks, suggestions and so on) keeps the copy built into Firefox and is never fetched.
    ("services/settings/RemoteSettingsClient.sys.mjs",
     """const lazy = {};
""",
     """const lazy = {};

// Tranduil: the only lists fetched from Remote Settings (design section 4, docs/network.md).
const TRANDUIL_SECURITY_LISTS = new Set([
  "security-state/onecrl",
  "security-state/intermediates",
  "security-state/cert-revocations",
  "blocklists/addons",
  "blocklists/addons-bloomfilters",
  // Translation's language list and engine, fetched only once you turn translation on and a page
  // asks (Settings > Offer to translate pages): the copy built into Firefox is too old to use.
  "main/translations-models-v2",
  "main/translations-wasm-v2",
]);
function tranduilSecurityList(client) {
  return TRANDUIL_SECURITY_LISTS.has(`${client.bucketName}/${client.collectionName}`);
}
"""),
    ("services/settings/RemoteSettingsClient.sys.mjs",
     """  async sync(options) {
    if (lazy.Utils.shouldSkipRemoteActivity) {""",
     """  async sync(options) {
    if (lazy.Utils.shouldSkipRemoteActivity || !tranduilSecurityList(this)) {"""),
    ("services/settings/RemoteSettingsClient.sys.mjs",
     """  async maybeSync(expectedTimestamp, options = {}) {
""",
     """  async maybeSync(expectedTimestamp, options = {}) {
    // Tranduil: a list other than the security ones keeps the copy built into Firefox.
    if (!tranduilSecurityList(this)) {
      if ((await this.db.getLastModified()) === null && lazy.Utils.LOAD_DUMPS) {
        await this._importJSONDump();
      }
      return;
    }
"""),
    # The startup bundle holds the non-security lists a new profile would otherwise download.
    ("services/settings/remote-settings.sys.mjs",
     """  remoteSettings.pullStartupBundle = async () => {
    if (lazy.Utils.shouldSkipRemoteActivity) {
      return [];
    }""",
     """  remoteSettings.pullStartupBundle = async () => {
    // Tranduil: never downloaded (design section 4); the security lists sync on their own.
    if (lazy.Utils.shouldSkipRemoteActivity || true) {
      return [];
    }"""),
    # Search's keys with Cmd as Ctrl (Shortcuts.swift; docs/search-map/actions.md): Ctrl+K searches
    # the open tabs (327) rather than focusing a web search (Ctrl+E still does), and Ctrl+O opens a
    # file (247).
    ("browser/base/content/browser-sets.inc.xhtml",
     '<key id="key_search" data-l10n-id="search-focus-shortcut" command="Tools:Search" modifiers="accel"/>',
     '<key id="key_search" data-l10n-id="search-focus-shortcut" command="Browser:SearchTabs" modifiers="accel"/>'),
    ("browser/base/content/browser-sets.inc.xhtml",
     '<key id="openFileKb" command="Browser:OpenFile"/>',
     '<key id="openFileKb" key="O" modifiers="accel" command="Browser:OpenFile"/>'),
    # A build that isn't marked official binds Ctrl+Alt+R to restarting the whole browser. Search's
    # Ctrl+Alt+R reloads without the cache (tranduil-keys.js).
    ("browser/base/content/browser-development-helpers.js",
     """    this.quickRestart = this.quickRestart.bind(this);
    this.addRestartShortcut();""",
     """    this.quickRestart = this.quickRestart.bind(this);
    // Tranduil: no Ctrl+Alt+R restart; that key reloads without the cache, as Search's."""),
    # Names people meet that aren't Tranduil's (docs/search-map/actions.md): Firefox's starter
    # bookmarks folder, Firefox View in the Tools menu, a theme called "Firefox Alpenglow", and
    # the badge on recommended extensions. Search has no starter bookmarks.
    ("browser/base/content/default-bookmarks.html",
     """    <dt><h3 data-l10n-id="default-bookmarks-firefox-heading">default-bookmarks-firefox-heading</h3></dt>
        <dl><p>
            <dt><a href="https://support.mozilla.org/products/firefox" icon="@firefox_icon@" data-l10n-id="default-bookmarks-firefox-get-help">default-bookmarks-firefox-get-help</a></dt>
            <dt><a href="https://support.mozilla.org/kb/customize-firefox-controls-buttons-and-toolbars?utm_source=firefox-browser&utm_medium=default-bookmarks&utm_campaign=customize" icon="@firefox_icon@" data-l10n-id="default-bookmarks-firefox-customize">default-bookmarks-firefox-customize</a></dt>
            <dt><a href="https://www.mozilla.org/contribute/" icon="@mozilla_icon@" data-l10n-id="default-bookmarks-firefox-community">default-bookmarks-firefox-community</a></dt>
            <dt><a href="https://www.mozilla.org/about/" icon="@mozilla_icon@" data-l10n-id="default-bookmarks-firefox-about">default-bookmarks-firefox-about</a></dt>
        </dl><p>
""",
     """    <!-- Tranduil: no starter bookmarks. -->
"""),
    ("browser/base/content/browser-menubar.inc.xhtml",
     """      <menuitem id="menu_openFirefoxView"
                data-l10n-id="menu-tools-firefox-view"/>""",
     """      <menuitem id="menu_openFirefoxView" hidden="true"
                data-l10n-id="menu-tools-firefox-view"/>"""),
    ("browser/locales/en-US/browser/appExtensionFields.ftl",
     "extension-firefox-alpenglow-name=Firefox Alpenglow",
     "extension-firefox-alpenglow-name = Alpenglow"),
    ("toolkit/locales/en-US/toolkit/about/aboutAddons.ftl",
     "  .title = Firefox only recommends extensions that meet standards for security and performance",
     "  .title = Mozilla only recommends extensions that meet standards for security and performance"),
    # AgentControl.swift: an agent works in tabs of its own, "never in your session". While a tab carries
    # tranduil-agent it is left out of the session file and of the closed tabs; Stop gives it back, and then
    # it is yours like any other.
    ("browser/components/sessionstore/TabState.sys.mjs",
     """    tabData.zenLiveFolderItemId = tab.getAttribute("zen-live-folder-item-id");
""",
     """    tabData.zenLiveFolderItemId = tab.getAttribute("zen-live-folder-item-id");
    // Tranduil: a coding agent's tab, kept out of the session.
    tabData.tranduilAgent = tab.hasAttribute("tranduil-agent");
"""),
    ("browser/components/sessionstore/SessionStore.sys.mjs",
     """  #shouldSaveTabState(aTabState) {
""",
     """  #shouldSaveTabState(aTabState) {
    // Tranduil: never a coding agent's tab.
    if (aTabState.tranduilAgent) {
      return false;
    }
"""),
    ("browser/components/sessionstore/SessionStore.sys.mjs",
     """  #shouldSaveTab(aTabState) {
""",
     """  #shouldSaveTab(aTabState) {
    // Tranduil: never a coding agent's tab.
    if (aTabState.tranduilAgent) {
      return false;
    }
"""),
)


def _applied(text: str, old: str, new: str, times: int) -> bool:
    """Whether an edit is already in text. An insertion's new text holds the old, so the old one
    still being there means nothing; any other edit is done when the old text has gone."""
    if old in new:
        return text.count(new) == times
    return old not in text and text.count(new) == times


# Blocks an insertion leaves behind. When an insertion's own text changes, an older copy of it is
# still in the file and Firefox's anchor still there, so the new copy went in beside it: a build from
# an older checkout and then a newer one left two Remote Settings list blocks ("redeclaration of
# const"). An edit whose new text has the block's first line replaces the older copy first.
STALE_BLOCKS = {
    "services/settings/RemoteSettingsClient.sys.mjs": re.compile(
        r"\n// Tranduil: the only lists fetched from Remote Settings[^\n]*\n.*?"
        r"\nfunction tranduilSecurityList\(client\) \{\n.*?\n\}\n", re.S),
}


def _drop_stale(rel: str, text: str, new: str) -> str:
    stale = STALE_BLOCKS.get(rel)
    if not stale or new in text:
        return text
    first = stale.pattern.split("[^")[0].replace("\\n", "").lstrip("\n")
    if first not in new:
        return text
    return stale.sub("", text)


def apply_engine_edits(zen: Path, edits=ENGINE_EDITS) -> None:
    """Edits Firefox's files under engine/; each must find Firefox's text once, or ours already."""
    for rel, old, new, *count in edits:
        times = count[0] if count else 1
        path = zen / "engine" / rel
        text, crlf = _read(path)
        text = _drop_stale(rel, text, new)
        if _applied(text, old, new, times):
            continue
        if text.count(old) != times:
            raise FieldNotFound(f"{Path(rel).name}: expected Firefox's text {times}x, found {text.count(old)}")
        _write_if_changed(path, text.replace(old, new), crlf)


def apply_source_edits(zen: Path, edits=SOURCE_EDITS) -> None:
    """Edits src/, and the import's copy under engine/ when there is one (a dev build links
    to that copy, so a restart picks the change up without a rebuild)."""
    for rel, old, new, *count in edits:
        times = count[0] if count else 1
        src = zen / rel
        targets = [src]
        mirror = _build_copy(zen, rel)
        if mirror.exists():
            targets.append(mirror)
        for path in targets:
            text, crlf = _read(path)
            if _applied(text, old, new, times):
                continue  # applied already
            if text.count(old) != times:
                raise FieldNotFound(f"{Path(rel).name}: expected Zen's text {times}x, found {text.count(old)}")
            _write_if_changed(path, text.replace(old, new), crlf)


def _build_copy(zen: Path, rel: str) -> Path:
    """Where surfer import puts a file of src/ or of Zen's English strings under engine/."""
    parts = Path(rel).parts
    if parts[:4] == ("locales", "en-US", "browser", "browser"):
        return zen.joinpath("engine", "browser", "locales", "en-US", "browser", *parts[4:])
    if parts[:1] != ("src",):
        # Zen's prefs (prefs/*.yaml) have no copy: the prefs build writes them into engine/ anew.
        return zen / "engine" / ".no-copy" / rel
    return zen / "engine" / Path(rel).relative_to("src")


def _read(path: Path) -> tuple[str, bool]:
    """The file's text with \n line ends, and whether it used \r\n."""
    raw = path.read_bytes().decode("utf-8")
    return raw.replace("\r\n", "\n"), "\r\n" in raw


def _write_if_changed(path: Path, text: str, crlf: bool) -> None:
    data = (text.replace("\n", "\r\n") if crlf else text).encode("utf-8")
    if not path.exists() or path.read_bytes() != data:
        path.write_bytes(data)


def _yaml_value(value: object) -> str:
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float)):
        return str(value)
    return '"' + str(value).replace('"', '\\"') + '"'


def _entry_pattern(name: str) -> re.Pattern:
    # A condition Zen gives the pref (e.g. official builds only) goes with the old value: Tranduil's
    # value holds in every build (app.update.checkInstallTime.days was missing in dev builds).
    return re.compile(r"^- name: " + re.escape(name) + r"\n  value: [^\n]*\n(?:  condition: [^\n]*\n)?", re.M)


def set_prefs(zen: Path, prefs: dict[str, object]) -> None:
    for name, raw in prefs.items():
        value = raw.value if isinstance(raw, Locked) else raw
        if isinstance(value, str) and value and not any(c.isalpha() or c == "." for c in value):
            raise ValueError(f"{name}: Zen's ffprefs writes {value!r} unquoted; give it a letter")
    files = sorted((zen / "prefs").rglob("*.yaml"))
    read = {f: _read(f) for f in files}
    texts = {f: text for f, (text, _) in read.items()}
    ours = zen / "prefs" / "tranduil" / "tranduil.yaml"
    new_entries = []
    for name, raw in prefs.items():
        locked = isinstance(raw, Locked)
        value = raw.value if locked else raw
        hits = [f for f, t in texts.items() if f != ours and _entry_pattern(name).search(t)]
        if len(hits) > 1:
            raise FieldNotFound(f"{name} is defined in {len(hits)} places in Zen's prefs")
        if hits:
            f = hits[0]
            replacement = f"- name: {name}\n  value: {_yaml_value(value)}\n" + ("  locked: true\n" if locked else "")
            text = _entry_pattern(name).sub(replacement, texts[f], count=1)
            if locked:
                text = text.replace("  locked: true\n  locked: true\n", "  locked: true\n")
            texts[f] = text
        else:
            new_entries.append(f"- name: {name}\n  value: {_yaml_value(value)}\n"
                               + ("  locked: true\n" if locked else ""))
    for f, text in texts.items():
        if f != ours and text != read[f][0]:
            _write_if_changed(f, text, read[f][1])
    if new_entries:
        ours.parent.mkdir(parents=True, exist_ok=True)
        ours.write_text("# Tranduil's own prefs (scripts/zapply.py). Generated; edit PREFS there.\n\n"
                        + "\n".join(new_entries), encoding="utf-8", newline="\n")


def _insert_after_once(text: str, anchor_line_contains: str, new_line: str, what: str) -> str:
    if new_line.strip() in text:
        return text
    lines = text.splitlines(True)
    hits = [i for i, l in enumerate(lines) if anchor_line_contains in l]
    if len(hits) != 1:
        raise FieldNotFound(f"{what}: expected 1 line with {anchor_line_contains!r}, found {len(hits)}")
    lines.insert(hits[0] + 1, new_line)
    return "".join(lines)


def add_stylesheet(zen: Path, name: str, css: str) -> None:
    """Ships src/zen/tranduil/<name> and links it after zen-browser-ui.css, so it wins."""
    dest = zen / "src" / "zen" / "tranduil" / name
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(css, encoding="utf-8", newline="\n")
    jar = zen / "src" / "zen" / "common" / "jar.inc.mn"
    text, crlf = _read(jar)
    _write_if_changed(jar, _insert_after_once(
        text, "content/browser/zen-styles/zen-browser-ui.css",
        f"        content/browser/zen-styles/{name}                           (../../zen/tranduil/{name})\n",
        "jar.inc.mn"), crlf)
    xhtml = zen / "src" / "browser" / "base" / "content" / "zen-assets.inc.xhtml"
    text, crlf = _read(xhtml)
    _write_if_changed(xhtml, _insert_after_once(
        text, "zen-styles/zen-browser-ui.css",
        f'<link rel="stylesheet" type="text/css" href="chrome://browser/content/zen-styles/{name}" />\n',
        "zen-assets.inc.xhtml"), crlf)


# The updater accepts only MARs signed with a key whose certificate it was built with. These are
# the five Firefox keeps (Zen's scripts/mar_sign.sh replaces the same five).
UPDATER_CERTS = ("release_primary.der", "release_secondary.der", "dep1.der", "dep2.der",
                 "xpcshellCertificate.der")
MAR_CERT = ROOT / "branding" / "mar" / "tranduil-mar.der"


def install_updater_cert(zen: Path, der: Path = MAR_CERT) -> None:
    folder = zen / "engine" / "toolkit" / "mozapps" / "update" / "updater"
    data = der.read_bytes()
    for name in UPDATER_CERTS:
        target = folder / name
        if not target.exists():
            raise FieldNotFound(f"{name} not in {folder}: Firefox may have moved its updater certificates")
        if target.read_bytes() != data:
            target.write_bytes(data)


def add_window_script(zen: Path, name: str, js: str) -> None:
    """Ships src/zen/tranduil/<name> and loads it in the browser window after Zen's own scripts."""
    dest = zen / "src" / "zen" / "tranduil" / name
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(js, encoding="utf-8", newline="\n")
    jar = zen / "src" / "zen" / "common" / "jar.inc.mn"
    text, crlf = _read(jar)
    _write_if_changed(jar, _insert_after_once(
        text, "content/browser/zen-styles/zen-browser-ui.css",
        f"        content/browser/zen-styles/{name}                           (../../zen/tranduil/{name})\n",
        "jar.inc.mn"), crlf)
    xhtml = zen / "src" / "browser" / "base" / "content" / "zen-assets.inc.xhtml"
    text, crlf = _read(xhtml)
    _write_if_changed(xhtml, _insert_after_once(
        text, "chrome://browser/content/ZenPreloadedScripts.js",
        f'<script type="text/javascript" src="chrome://browser/content/zen-styles/{name}"></script>\n',
        "zen-assets.inc.xhtml"), crlf)


def add_content_file(zen: Path, name: str, text: str) -> None:
    """Ships src/zen/tranduil/<name> as chrome://browser/content/zen-styles/<name>, without loading it."""
    dest = zen / "src" / "zen" / "tranduil" / name
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(text, encoding="utf-8", newline="\n")
    jar = zen / "src" / "zen" / "common" / "jar.inc.mn"
    text_, crlf = _read(jar)
    _write_if_changed(jar, _insert_after_once(
        text_, "content/browser/zen-styles/zen-browser-ui.css",
        f"        content/browser/zen-styles/{name}                           (../../zen/tranduil/{name})\n",
        "jar.inc.mn"), crlf)


WINDOW_SCRIPTS = ("tranduil-starting.js", "tranduil-lasttab.js", "tranduil-glide.js", "tranduil-pins.js", "tranduil-room.js", "tranduil-field.js",
                  "tranduil-options.js", "tranduil-column.js", "tranduil-keys.js",
                  "tranduil-tabmenu.js", "tranduil-tabclicks.js", "tranduil-pagemenu.js", "tranduil-dusk.js",
                  "tranduil-veil.js", "tranduil-split.js", "tranduil-menu.js", "tranduil-spacebar.js",
                  "tranduil-wall.js", "tranduil-shield.js", "tranduil-welcome.js",
                  "tranduil-splitpick.js", "tranduil-undoclose.js",
                  "tranduil-player.js", "tranduil-unread.js", "tranduil-swipe.js",
                  "tranduil-downloads.js", "tranduil-sidepanel.js",
                  "tranduil-sidemarks.js", "tranduil-groups.js", "tranduil-trouble.js", "tranduil-numbers.js", "tranduil-folderpeek.js", "tranduil-tabcard.js",
                  "tranduil-bar.js", "tranduil-little.js", "tranduil-markdown.js",
                  "tranduil-private.js", "tranduil-profiles.js", "tranduil-agents.js",
                  "tranduil-folders.js", "tranduil-rest.js", "tranduil-sitedata.js", "tranduil-address.js")
SETTINGS_FILES = ("tranduil-settings.xhtml", "tranduil-settings.css", "tranduil-settings.mjs")
SYNC_FILES = ("tranduil-sync-merge.sys.mjs", "tranduil-sync.sys.mjs")
DUSK_FILES = ("tranduil-dusk-page.sys.mjs", "tranduil-dusk-child.sys.mjs", "tranduil-dusk.sys.mjs")
VEIL_FILES = ("tranduil-veil-page.sys.mjs", "tranduil-veil-child.sys.mjs", "tranduil-veil.sys.mjs")
SPACEBAR_FILES = ("tranduil-spacebar.sys.mjs",)
WALL_FILES = ("tranduil-wall.sys.mjs",)
SHIELD_FILES = ("tranduil-shield-rules.sys.mjs", "tranduil-filters.sys.mjs", "tranduil-shield-child.sys.mjs",
                "tranduil-shield.sys.mjs", "tranduil-youtube.sys.mjs", "tranduil-youtube-child.sys.mjs",
                "tranduil-lists.sys.mjs")
ARC_FILES = ("tranduil-arc.sys.mjs", "tranduil-arc-prefs.sys.mjs")
PASSWORD_FILES = ("tranduil-fillproof.sys.mjs",)
WELCOME_FILES = ("tranduil-welcome.xhtml", "tranduil-welcome.css", "tranduil-welcome.mjs")
SPLITPICK_FILES = ("tranduil-splitpick.sys.mjs",)
UNREAD_FILES = ("tranduil-unread.sys.mjs",)
SWIPE_FILES = ("tranduil-swipe.sys.mjs",)
TABS_FILES = ("tranduil-rest.sys.mjs", "tranduil-goto.sys.mjs", "tranduil-lasttab.sys.mjs")
DOWNLOADS_FILES = ("tranduil-downloads.sys.mjs",)
SIDEPANEL_FILES = ("tranduil-sidepanel.sys.mjs",)
SIDEMARKS_FILES = ("tranduil-sidemarks.sys.mjs",)
TROUBLE_FILES = ("tranduil-trouble.sys.mjs", "tranduil-trouble-child.sys.mjs")
LITTLE_FILES = ("tranduil-little.sys.mjs",)
MARKDOWN_FILES = ("tranduil-markdown.sys.mjs", "tranduil-markdown-child.sys.mjs")
PRIVATE_FILES = ("tranduil-private.sys.mjs",)
PROFILES_FILES = ("tranduil-profiles.sys.mjs",)
AGENTS_FILES = ("tranduil-agent-rules.sys.mjs", "tranduil-agents.sys.mjs", "tranduil-agent-child.sys.mjs",
                "tranduil-agent-launcher.js")
ARCHIVE_FILES = ("tranduil-archive.sys.mjs", "tranduil-archive.xhtml", "tranduil-archive.css", "tranduil-archive.mjs")


def apply(zen: Path = ZEN) -> None:
    set_prefs(zen, PREFS)
    if (zen / "engine" / "toolkit").exists():
        install_updater_cert(zen)
    apply_source_edits(zen)
    if (zen / "engine" / "toolkit").exists():
        apply_engine_edits(zen)
    add_stylesheet(zen, "tranduil-look.css", LOOK.read_text(encoding="utf-8"))
    for script in WINDOW_SCRIPTS:
        add_window_script(zen, script, (ROOT / "zen" / script).read_text(encoding="utf-8"))
    for name in SETTINGS_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "settings" / name).read_text(encoding="utf-8"))
    for name in SYNC_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "sync" / name).read_text(encoding="utf-8"))
    for name in DUSK_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "dusk" / name).read_text(encoding="utf-8"))
    for name in VEIL_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "veil" / name).read_text(encoding="utf-8"))
    for name in SPACEBAR_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "spacebar" / name).read_text(encoding="utf-8"))
    for name in WALL_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "wall" / name).read_text(encoding="utf-8"))
    for name in SHIELD_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "shield" / name).read_text(encoding="utf-8"))
    for name in ARC_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "arc" / name).read_text(encoding="utf-8"))
    for name in PASSWORD_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "passwords" / name).read_text(encoding="utf-8"))
    for name in WELCOME_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "welcome" / name).read_text(encoding="utf-8"))
    for name in SPLITPICK_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "splitpick" / name).read_text(encoding="utf-8"))
    for name in UNREAD_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "unread" / name).read_text(encoding="utf-8"))
    for name in SWIPE_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "swipe" / name).read_text(encoding="utf-8"))
    for name in TABS_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "tabs" / name).read_text(encoding="utf-8"))
    for name in DOWNLOADS_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "downloads" / name).read_text(encoding="utf-8"))
    for name in SIDEPANEL_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "sidepanel" / name).read_text(encoding="utf-8"))
    for name in ARCHIVE_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "archive" / name).read_text(encoding="utf-8"))
    for name in SIDEMARKS_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "sidemarks" / name).read_text(encoding="utf-8"))
    for name in TROUBLE_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "trouble" / name).read_text(encoding="utf-8"))
    for name in LITTLE_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "little" / name).read_text(encoding="utf-8"))
    for name in MARKDOWN_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "markdown" / name).read_text(encoding="utf-8"))
    for name in PRIVATE_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "private" / name).read_text(encoding="utf-8"))
    for name in PROFILES_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "profiles" / name).read_text(encoding="utf-8"))
    for name in AGENTS_FILES:
        add_content_file(zen, name, (ROOT / "zen" / "agents" / name).read_text(encoding="utf-8"))


def main() -> int:
    apply()
    print(f"Tranduil layer applied to {ZEN}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
