/* Tranduil: Search's hover card (PinPreview.swift; Side.swift:2869-2873 and 3297-3301;
 * SideIcons.swift:231 and 323-327; FolderPeek.swift:271; SettingsIndex.swift:810-814 and 829-835).
 *
 * A glance at a tab: rest the pointer on a tab in the column, a pinned square or a row, and after a
 * moment a small card beside it shows a picture of its page, its title and, for a mailbox, how many
 * are unread, without going to it. Moving along the tabs while one is up shows the next at once.
 *
 * Only what is already there is shown: a page that is loaded is pictured as it is, one asleep by the
 * picture kept as it was left, and one with neither by its name alone. Nothing is loaded or woken to
 * be shown, and nothing in a private window is pictured.
 *
 * The card is drawn only: clicks go through it, and it goes as the pointer leaves the tab, at a click,
 * a key or a scroll, and as the window goes to the back. Pins always show it; every other tab with
 * Settings › Spaces & Pins › Advanced › Preview every tab on hover, off unless turned on. A row in a
 * folded group's peek list (tranduil-folderpeek.js) shows it too. Not on the tabs along the top. */
(function () {
  const PREF = "tranduil.tabs.preview";
  const FIRST = 600; // PinPreview.firstDelay
  const NEXT = 80; // PinPreview.nextDelay: the next tab's, while one is up
  const LEAVING = 120; // the grace going from one tab to the next
  const WIDTH = 260; // PinPreviewCard.width
  const HIGH = Math.round(WIDTH * 0.62);
  const HTML = "http://www.w3.org/1999/xhtml";
  const { waiting, site } = ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-unread.sys.mjs");
  const { PageThumbs } = ChromeUtils.importESModule("resource://gre/modules/PageThumbs.sys.mjs");
  const { PrivateBrowsingUtils } = ChromeUtils.importESModule("resource://gre/modules/PrivateBrowsingUtils.sys.mjs");

  let card = null; // the card on screen
  let shownTab = null;
  let shownFrom = null; // what it hangs from
  let waitingFor = null; // the timer before it comes
  let leaving = null; // the timer before it goes
  let asked = null; // the tab a picture is on its way for
  let pendingFrom = null;
  let buttons = 0;
  // The picture of each page as it was left, for when it sleeps.
  const kept = new WeakMap();

  const asleep = tab => tab.hasAttribute("pending") || !tab.linkedPanel;
  const shy = () => PrivateBrowsingUtils.isWindowPrivate(window);
  const pageTitle = tab => {
    try {
      return tab.linkedBrowser?.contentTitle || tab.label || "";
    } catch (e) {
      return tab.label || "";
    }
  };
  const address = tab => {
    try {
      return tab.linkedBrowser?.currentURI?.spec || "";
    } catch (e) {
      return "";
    }
  };
  const host = tab => {
    try {
      return tab.linkedBrowser?.currentURI?.host || null;
    } catch (e) {
      return null;
    }
  };
  /** What the page says is waiting, awake: asleep, the title it last had may be long out of date. */
  const glance = tab => (asleep(tab) ? null : waiting(pageTitle(tab), host(tab)));

  /** The tab in front: the selected one, and the others of a split it is in. */
  function inFront(tab) {
    const selected = gBrowser.selectedTab;
    if (tab === selected) {
      return true;
    }
    const split = selected?.group;
    return !!split?.hasAttribute?.("split-view-group") && tab.group === split;
  }

  /** Why a card for `tab` would not be shown now, null when it would. `anchor` is the place it
   * hangs from: the tab's own row or square, or a peek list's row. */
  function refusal(tab, anchor) {
    if (!tab?.isConnected || tab.closing) {
      return "gone";
    }
    if (!tab.pinned && !Services.prefs.getBoolPref(PREF, false)) {
      return "not a pin";
    }
    if (inFront(tab)) {
      return "the tab in front";
    }
    if (tab.querySelector("input")) {
      return "being renamed";
    }
    if (buttons) {
      return "a button is down";
    }
    if (Services.focus.activeWindow !== window) {
      return "window not in front";
    }
    const rect = anchor?.isConnected ? anchor.getBoundingClientRect() : null;
    if (!rect || !rect.width || !rect.height) {
      return "no place";
    }
    return null;
  }

  /** The pointer onto a tab (`on`) or off it, `anchor` being what the card hangs from. */
  function hover(on, tab, anchor) {
    clearTimeout(waitingFor);
    waitingFor = null;
    pendingFrom = null;
    if (!on) {
      // A moment's grace, for the pointer going from one tab to the next: the card is taken by the
      // next one, not put away first.
      clearTimeout(leaving);
      leaving = setTimeout(hide, LEAVING);
      return;
    }
    // Onto a tab that shows none: the card for the last one still goes.
    if (refusal(tab, anchor)) {
      return;
    }
    clearTimeout(leaving);
    leaving = null;
    pendingFrom = anchor;
    waitingFor = setTimeout(() => {
      waitingFor = null;
      show(tab, anchor);
    }, card ? NEXT : FIRST);
  }

  function capture(tab) {
    const canvas = document.createElementNS(HTML, "canvas");
    canvas.width = Math.round(WIDTH * window.devicePixelRatio);
    canvas.height = Math.round(HIGH * window.devicePixelRatio);
    return PageThumbs.captureTabPreviewThumbnail(tab.linkedBrowser, canvas)
      .then(done => (done ? canvas : null), () => null);
  }

  function show(tab, anchor) {
    if (refusal(tab, anchor)) {
      return;
    }
    if (shownTab === tab && card) {
      return;
    }
    // The picture first, so the card comes in at its size: the page as it is, or the one kept as a
    // sleeping page was left. A private window's pages are never pictured.
    asked = tab;
    if (shy()) {
      return present(tab, null, anchor);
    }
    if (asleep(tab)) {
      return present(tab, kept.get(tab) ?? null, anchor);
    }
    capture(tab).then(picture => {
      if (asked !== tab) {
        return;
      }
      if (picture) {
        kept.set(tab, picture);
      }
      present(tab, picture, anchor);
    });
  }

  function present(tab, picture, anchor) {
    // Still on it, and still nothing in the way.
    if (refusal(tab, anchor)) {
      return;
    }
    close();
    const el = document.createElementNS(HTML, "div");
    el.id = "tranduil-card";
    el.style.width = `${WIDTH}px`;
    if (picture) {
      const frame = document.createElementNS(HTML, "div");
      frame.className = "tranduil-card-picture";
      frame.style.height = `${HIGH}px`;
      frame.append(picture);
      el.append(frame);
    }
    const words = document.createElementNS(HTML, "div");
    words.className = "tranduil-card-words";
    const title = document.createElementNS(HTML, "div");
    title.className = "tranduil-card-title";
    title.textContent = pageTitle(tab);
    const line = document.createElementNS(HTML, "div");
    line.className = "tranduil-card-line";
    const parts = [];
    const name = site(address(tab));
    if (name) {
      parts.push([name]);
    }
    const unread = glance(tab);
    if (unread) {
      parts.push([`${unread} unread`, "tranduil-card-unread"]);
    } else if (asleep(tab)) {
      parts.push(["Asleep"]);
    }
    parts.forEach(([text, cls], at) => {
      if (at) {
        line.append(Object.assign(document.createElementNS(HTML, "span"), { textContent: "·" }));
      }
      const span = document.createElementNS(HTML, "span");
      span.textContent = text;
      if (cls) {
        span.className = cls;
      }
      line.append(span);
    });
    words.append(title, line);
    el.append(words);
    (document.getElementById("zen-main-app-wrapper") || document.documentElement).append(el);

    // Beside its place, on the page's side of it, its top 4 above the place's; kept in the window.
    const rect = anchor.getBoundingClientRect();
    const size = el.getBoundingClientRect();
    const pageOnRight = rect.left + rect.width / 2 < window.innerWidth / 2;
    let x = pageOnRight ? rect.right + 10 : rect.left - 10 - size.width;
    let y = rect.top - 4;
    x = Math.max(4, Math.min(x, window.innerWidth - size.width - 4));
    y = Math.max(4, Math.min(y, window.innerHeight - size.height - 4));
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    requestAnimationFrame(() => el.setAttribute("shown", "true"));
    card = el;
    shownTab = tab;
    shownFrom = anchor;
  }

  function close() {
    card?.remove();
    card = null;
    shownTab = null;
    shownFrom = null;
  }

  /** Away, or with `within`, only a card that hangs from inside it (a peek list closing), shown or
   * waiting; a column row's card is left alone. */
  function hide(within = null) {
    if (within) {
      if (pendingFrom && within.contains(pendingFrom)) {
        clearTimeout(waitingFor);
        waitingFor = null;
        asked = null;
        pendingFrom = null;
      }
      if (shownFrom && within.contains(shownFrom)) {
        close();
      }
      return;
    }
    clearTimeout(waitingFor);
    waitingFor = null;
    clearTimeout(leaving);
    leaving = null;
    asked = null;
    pendingFrom = null;
    close();
  }

  /** A tab under the pointer in the column, not the tabs along the top. */
  function columnTab(target) {
    if (!Services.prefs.getBoolPref("zen.tabs.vertical", true)) {
      return null;
    }
    const tab = target?.closest?.(".tabbrowser-tab");
    return tab && !tab.hasAttribute("zen-glance-tab") ? tab : null;
  }

  window.addEventListener("mouseover", event => {
    buttons = event.buttons;
    const tab = columnTab(event.target);
    if (tab && columnTab(event.relatedTarget) !== tab) {
      hover(true, tab, tab);
    }
  }, true);
  window.addEventListener("mouseout", event => {
    buttons = event.buttons;
    const tab = columnTab(event.target);
    if (tab && columnTab(event.relatedTarget) !== tab) {
      hover(false, tab, tab);
    }
  }, true);
  window.addEventListener("mouseup", event => {
    buttons = event.buttons;
  }, true);
  // Away at any click, key or scroll, and as the window goes to the back.
  for (const type of ["mousedown", "keydown", "wheel"]) {
    window.addEventListener(type, event => {
      if (type == "mousedown") {
        buttons = event.buttons;
      }
      hide();
    }, true);
  }
  window.addEventListener("deactivate", () => hide());
  // The page you leave is kept pictured as it was, for when it sleeps; and a card for the tab now in
  // front, or one closing, goes.
  window.addEventListener("TabSelect", event => {
    const left = event.detail?.previousTab;
    if (left && !asleep(left) && !shy() && (left.pinned || Services.prefs.getBoolPref(PREF, false))) {
      capture(left).then(picture => picture && kept.set(left, picture));
    }
    if (shownTab && inFront(shownTab)) {
      hide();
    }
  });
  window.addEventListener("TabClose", event => {
    kept.delete(event.target);
    if (event.target === shownTab || event.target === asked) {
      hide();
    }
  });

  window.TranduilCard = { hover, hide, refusal, get shown() { return card; } };
})();
