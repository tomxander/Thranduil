/* Tranduil: the tabs Tranduil closed by itself, as Arc's archive keeps them. With Settings › Tabs ›
 * Close tabs you leave alone on, a tab nobody has looked at for its time closes (tranduil-options.js).
 * Ctrl+Shift+T and Recently Closed hold a few closes, and History has each page among everything
 * else; here they stay together, newest first, for thirty days or the last five hundred. History ›
 * Archived Tabs… lists them, with a search, and a click opens one again in the space on screen.
 * Only what Tranduil closed, never a private window's. Clearing history empties it.
 * As Search's Archive (Archive.swift).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

/** Kept at most, and for how long. */
export const CAP = 500;
export const LASTS = 30 * 86_400_000;

/** Only the web and files: Tranduil's own pages are one click away already. */
export function keeps(url) {
  return /^(https?|file):/i.test(String(url ?? ""));
}

/** Newest first, a month at most, and no more than the cap. */
export function trimmed(list, now) {
  const since = now - LASTS;
  return list.filter(t => t.closed >= since).sort((a, b) => b.closed - a.closed).slice(0, CAP);
}

/** A tab just closed: a page already there moves to the top. */
export function added(list, { url, title, closed }, now) {
  const id = `${closed}-${Math.random().toString(36).slice(2, 10)}`;
  return trimmed([{ id, url, title: title ?? "", closed }, ...list.filter(t => t.url !== url)], now);
}

/** What the list shows: past the month nothing, and with words typed, what has all of them in its
 * title or address. */
export function listed(list, hunt, now) {
  const words = String(hunt ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  const fresh = list.filter(t => t.closed >= now - LASTS);
  if (!words.length) {
    return fresh;
  }
  return fresh.filter(t => {
    const text = `${t.title} ${t.url}`.toLowerCase();
    return words.every(w => text.includes(w));
  });
}

/** The host without www, or a file's path. */
export function siteOf(url) {
  try {
    const u = new URL(url);
    if (u.protocol === "file:") {
      return decodeURIComponent(u.pathname.replace(/^\//, ""));
    }
    return u.hostname.replace(/^www\./, "");
  } catch (e) {
    return String(url ?? "");
  }
}

/** Each day's name, then its tabs, newest first. `name(startOfDay)` says the day. */
export function days(list, name, now) {
  const out = [];
  for (const tab of list) {
    const d = new Date(tab.closed);
    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    if (!out.length || out.at(-1).start !== start) {
      out.push({ start, day: name(start, now), tabs: [] });
    }
    out.at(-1).tabs.push(tab);
  }
  return out;
}

/* ---------- the profile's archive, shared by every window and the list (not run in tests) ---------- */

const FILE = "tranduil-archive.json";
let tabs = null;
const watchers = new Set();

function path() {
  return PathUtils.join(PathUtils.profileDir, FILE);
}

// Clearing history empties it, as History's own list is (Archive.swift:103-114).
let listening = false;
function listen() {
  if (listening) {
    return;
  }
  listening = true;
  Services.obs.addObserver(() => {
    tabs = [];
    save();
  }, "browser:purge-session-history");
}

async function load() {
  listen();
  if (tabs) {
    return tabs;
  }
  try {
    const saved = await IOUtils.readJSON(path());
    tabs = trimmed(Array.isArray(saved) ? saved.filter(t => t && keeps(t.url) && t.closed > 0) : [], Date.now());
  } catch (e) {
    tabs = [];
  }
  return tabs;
}

function save() {
  IOUtils.writeJSON(path(), tabs, { tmpPath: path() + ".tmp" }).catch(console.error);
  for (const watch of watchers) {
    try {
      watch(tabs);
    } catch (e) {
      console.error(e);
    }
  }
}

export const TranduilArchive = {
  load,
  async add(url, title) {
    if (!keeps(url)) {
      return;
    }
    await load();
    tabs = added(tabs, { url, title, closed: Date.now() }, Date.now());
    save();
  },
  async remove(id) {
    await load();
    tabs = tabs.filter(t => t.id !== id);
    save();
  },
  async clear(since = null) {
    await load();
    tabs = since == null ? [] : tabs.filter(t => t.closed < since);
    save();
  },
  watch(fn) {
    watchers.add(fn);
    return () => watchers.delete(fn);
  },
};
