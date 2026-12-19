/* Tranduil: Clear Site Data and Reload…, as Search's (SiteDataReload.swift; App.swift:269; the reload
 * button's right-click menu, TabBar.swift:958-970).
 *
 * For the page in front, on the web: asks first, then clears the site's cookies, storage and cached
 * files (its registrable domain, as Search groups them) and reloads the page. The reload button's
 * right-click menu: Reload Page, Reload Page From Origin and this, while the page isn't loading.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const ID = "Tranduil:ClearSiteAndReload";
  const TITLE = "Clear Site Data and Reload…";
  let asking = false;
  const api = { site, run, ask, TITLE };

  /** The site of the page in front, or null when it isn't a web page. */
  function site(browser = gBrowser.selectedBrowser) {
    const uri = browser?.currentURI;
    if (!uri || !["http", "https"].includes(uri.scheme)) {
      return null;
    }
    try {
      return Services.eTLD.getSchemelessSite(uri);
    } catch (e) {
      try {
        return uri.host || null;
      } catch (e2) {
        return null;
      }
    }
  }

  function clear(name, attrs) {
    const flags = Ci.nsIClearDataService.CLEAR_COOKIES_AND_SITE_DATA | Ci.nsIClearDataService.CLEAR_ALL_CACHES;
    return new Promise(resolve => Services.clearData.deleteDataFromSite(name, attrs, true, flags, resolve));
  }

  /** Search's question, over the page: whether to go ahead. */
  async function ask(browser, name) {
    const ps = Services.prompt;
    const answer = await ps.asyncConfirmEx(browser.browsingContext, ps.MODAL_TYPE_TAB,
      `Clear data for ${name} and reload?`,
      "This clears cookies, storage and cached files. You may lose unsaved work or have to sign in again, even in other tabs.",
      ps.BUTTON_POS_0 * ps.BUTTON_TITLE_IS_STRING + ps.BUTTON_POS_1 * ps.BUTTON_TITLE_CANCEL + ps.BUTTON_POS_1_DEFAULT,
      "Clear and Reload", null, null, null, false);
    return answer.get("buttonNumClicked") == 0;
  }

  async function run() {
    const browser = gBrowser.selectedBrowser;
    const name = site(browser);
    if (!name || asking) {
      return;
    }
    asking = true;
    try {
      if (!(await api.ask(browser, name)) || site(browser) != name) {
        return;
      }
      // This tab's own jar: a private tab's or a container's, as Search clears the store the page uses.
      const { userContextId, privateBrowsingId } = browser.contentPrincipal?.originAttributes ?? {};
      await clear(name, { userContextId: userContextId ?? 0, privateBrowsingId: privateBrowsingId ?? 0 });
      if (browser.isConnected && site(browser) == name) {
        browser.reload();
      }
    } finally {
      asking = false;
    }
  }

  function reloadMenu() {
    const button = document.getElementById("reload-button");
    if (!button || document.getElementById("tranduil-reload-menu")) {
      return;
    }
    const popup = document.createXULElement("menupopup");
    popup.id = "tranduil-reload-menu";
    const add = (label, run) => {
      const el = document.createXULElement("menuitem");
      el.setAttribute("label", label);
      el.addEventListener("command", run);
      popup.append(el);
      return el;
    };
    add("Reload Page", () => goDoCommand("Browser:Reload"));
    const origin = add("Reload Page From Origin", () => goDoCommand("Browser:ReloadSkipCache"));
    const data = add(TITLE, run);
    popup.addEventListener("popupshowing", () => {
      const web = !!site();
      origin.hidden = data.hidden = !web;
    });
    document.getElementById("mainPopupSet").append(popup);
    button.setAttribute("context", "tranduil-reload-menu");
  }

  function start() {
    const commands = document.getElementById("mainCommandSet");
    if (commands && !document.getElementById(ID)) {
      const command = document.createXULElement("command");
      command.id = ID;
      command.addEventListener("command", run);
      commands.append(command);
    }
    reloadMenu();
    window.TranduilSiteData = api;
  }

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
