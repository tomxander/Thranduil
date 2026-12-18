/* Tranduil: History › Archived Tabs…. The tabs Tranduil closed by itself, newest first, under each
 * day's name, with a search. A click opens one again in a tab of its own in the space on screen and
 * takes it out of the list; Remove under the pointer takes it out; Clear empties it.
 * As Search's ArchivePanel (Archive.swift:183-335).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

const { TranduilArchive, listed, days, siteOf } = ChromeUtils.importESModule(
  "chrome://browser/content/zen-styles/tranduil-archive.sys.mjs");

const $ = id => document.getElementById(id);
let tabs = [];

function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith("on")) {
      el.addEventListener(k.slice(2), v);
    } else {
      el.setAttribute(k, v);
    }
  }
  el.append(...children.filter(c => c != null));
  return el;
}

// "Today", "Yesterday", a weekday this week, else the date (Search's When.day).
function dayName(start, now) {
  const today = new Date(now);
  const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const ago = Math.round((midnight - start) / 86_400_000);
  if (ago <= 0) {
    return "Today";
  }
  if (ago == 1) {
    return "Yesterday";
  }
  const d = new Date(start);
  if (ago < 7) {
    return d.toLocaleDateString(undefined, { weekday: "long" });
  }
  return d.toLocaleDateString(undefined, { day: "numeric", month: "long",
    year: d.getFullYear() == today.getFullYear() ? undefined : "numeric" });
}

function clock(time) {
  return new Date(time).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function mark(tab) {
  const site = siteOf(tab.url);
  const letter = h("span", { class: "letter" }, (site[0] || "•").toUpperCase());
  const img = h("img", { class: "mark", alt: "", src: "page-icon:" + tab.url });
  img.addEventListener("error", () => img.replaceWith(letter), { once: true });
  return img;
}

function reopen(tab) {
  const win = window.browsingContext.topChromeWindow;
  TranduilArchive.remove(tab.id);
  win.openTrustedLinkIn(tab.url, "tab", {
    triggeringPrincipal: Services.scriptSecurityManager.createNullPrincipal({}),
  });
}

function row(tab) {
  const site = siteOf(tab.url);
  return h("div", { class: "row", title: "Open again in this space", onclick: () => reopen(tab) },
    mark(tab),
    h("span", { class: "words" },
      h("span", { class: "title" }, tab.title || site),
      h("span", { class: "site" }, site)),
    h("span", { class: "when" }, clock(tab.closed)),
    h("button", { class: "remove", type: "button", onclick: e => {
      e.stopPropagation();
      TranduilArchive.remove(tab.id);
    } }, "Remove"));
}

function draw() {
  const now = Date.now();
  const hunt = $("find").value;
  const shown = listed(tabs, hunt, now);
  const list = $("list");
  if (!shown.length) {
    const closing = Services.prefs.getIntPref("tranduil.tabs.closeAfter.hours", 0) > 0;
    const empty = hunt.trim() ? "Nothing matches." :
      closing ? "Nothing yet. Tabs Tranduil closes for you land here." : "Tabs never close by themselves (Settings › Tabs).";
    list.replaceChildren(h("div", { class: "nothing" }, empty));
  } else {
    list.replaceChildren(...days(shown, dayName, now).flatMap(group => [
      h("div", { class: "day" }, group.day),
      h("div", { class: "card" }, ...group.tabs.map(row)),
    ]));
  }
  $("count").textContent = shown.length == 1 ? "1 tab" : `${shown.length} tabs`;
  $("clear").hidden = !tabs.length;
}

async function start() {
  tabs = await TranduilArchive.load();
  const stop = TranduilArchive.watch(next => {
    tabs = next;
    draw();
  });
  window.addEventListener("unload", stop, { once: true });
  $("find").addEventListener("input", draw);
  $("clear").addEventListener("click", () => TranduilArchive.clear());
  draw();
  $("find").focus();
}

start();
