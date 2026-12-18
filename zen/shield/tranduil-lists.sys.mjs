/* Tranduil: filter subscriptions for your own filters (Settings › Privacy › Blocking), as Search's
 * (CustomFilters.swift: add, remove, update, scheduleRefresh). Only the https lists you add are ever
 * fetched: none is there to begin with, so a fresh copy makes no connection for this. Each is fetched
 * without cookies, kept in the profile's "Shield Filters" folder, and fetched again a day after it
 * was last tried; Update now fetches every one at once. At most 50 MB, and only UTF-8 text. What went
 * wrong with a list is said beside it until it comes in again.
 *
 *   tranduil.shield.lists         the lists' addresses, as a JSON array
 *   tranduil.shield.listAttempts  when each was last tried (ms), as a JSON object
 *
 * The blocker reads them with your own filters (tranduil-shield.sys.mjs, text()).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

import { subscriptionURL, dueLists, DAY } from "chrome://browser/content/zen-styles/tranduil-filters.sys.mjs";
import { setTimeout, clearTimeout } from "resource://gre/modules/Timer.sys.mjs";

const LISTS = "tranduil.shield.lists";
const ATTEMPTS = "tranduil.shield.listAttempts";
const CUSTOM = "tranduil.shield.custom";
const SIZE_LIMIT = 50_000_000;
const CHANGED = "tranduil-lists-changed";

function readJSON(pref, fallback) {
  try {
    const v = JSON.parse(Services.prefs.getStringPref(pref, ""));
    return v && typeof v == "object" ? v : fallback;
  } catch (e) {
    return fallback;
  }
}

function sha256(text) {
  const hash = Cc["@mozilla.org/security/hash;1"].createInstance(Ci.nsICryptoHash);
  hash.init(Ci.nsICryptoHash.SHA256);
  const bytes = new TextEncoder().encode(text);
  hash.update(bytes, bytes.length);
  return [...hash.finish(false)].map(c => c.charCodeAt(0).toString(16).padStart(2, "0")).join("");
}

// The lists' text as last fetched, by address; when each came in; what went wrong.
const texts = new Map();
const updated = new Map();
const trouble = new Map();
let started = false;
let refreshing = false;
let next = null;

function folder() {
  return PathUtils.join(PathUtils.profileDir, "Shield Filters");
}

function file(list) {
  return PathUtils.join(folder(), sha256(list) + ".txt");
}

function changed() {
  Services.obs.notifyObservers(null, CHANGED);
}

export const TranduilLists = {
  CHANGED,

  get lists() {
    const lists = readJSON(LISTS, []);
    return Array.isArray(lists) ? lists.filter(l => typeof l == "string" && subscriptionURL(l) == l) : [];
  },

  get on() {
    return Services.prefs.getBoolPref(CUSTOM, false);
  },

  get refreshing() {
    return refreshing;
  },

  /** Every list's text, one after another, for the blocker to read with your own filters. */
  text() {
    return this.lists.map(l => texts.get(l) ?? "").join("\n");
  },

  /** What Settings says under a list (ShieldSettings.listStatus). */
  status(list) {
    const when = updated.get(list);
    const date = when ? new Date(when).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : null;
    const wrong = trouble.get(list);
    if (wrong) {
      return date ? `${wrong}. Last updated ${date}` : wrong;
    }
    return date ? `Last updated ${date}` : (refreshing ? "Fetching…" : null);
  },

  /** The cached lists read in, then any that are due fetched (CustomFilters.start). */
  async start() {
    if (started) {
      return;
    }
    started = true;
    Services.prefs.addObserver(CUSTOM, () => this.on && this.update(false));
    await this.load();
    if (this.on) {
      this.update(false);
    }
  },

  async load() {
    for (const list of this.lists) {
      const path = file(list);
      try {
        texts.set(list, await IOUtils.readUTF8(path));
        updated.set(list, (await IOUtils.stat(path)).lastModified);
      } catch (e) {
        // Not fetched yet.
      }
    }
    changed();
  },

  /** A list added (CustomFilters.add): fetched now. Returns false for an address it won't take. */
  add(text) {
    const list = subscriptionURL(text);
    const lists = this.lists;
    if (!list || lists.includes(list)) {
      return false;
    }
    Services.prefs.setStringPref(LISTS, JSON.stringify([...lists, list]));
    this.update(false);
    return true;
  },

  async remove(list) {
    Services.prefs.setStringPref(LISTS, JSON.stringify(this.lists.filter(l => l != list)));
    const attempts = readJSON(ATTEMPTS, {});
    delete attempts[list];
    Services.prefs.setStringPref(ATTEMPTS, JSON.stringify(attempts));
    texts.delete(list);
    updated.delete(list);
    trouble.delete(list);
    try {
      await IOUtils.remove(file(list));
    } catch (e) {}
    changed();
  },

  updateNow() {
    return this.update(true);
  },

  async update(force) {
    if (!this.on || refreshing) {
      return;
    }
    const attempts = readJSON(ATTEMPTS, {});
    const due = dueLists(this.lists, attempts, Date.now(), force);
    if (!due.length) {
      this.schedule();
      return;
    }
    clearTimeout(next);
    refreshing = true;
    changed();
    for (const list of due) {
      attempts[list] = Date.now();
      Services.prefs.setStringPref(ATTEMPTS, JSON.stringify(attempts));
      try {
        const response = await fetch(list, { credentials: "omit", cache: "no-store", redirect: "follow" });
        if (!response.ok) {
          throw new Error(`The server answered ${response.status}`);
        }
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (bytes.length > SIZE_LIMIT) {
          throw new Error("The list is larger than 50 MB");
        }
        let text;
        try {
          text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        } catch (e) {
          throw new Error("The list isn't UTF-8 text");
        }
        if (!this.lists.includes(list)) {
          continue;
        }
        await IOUtils.makeDirectory(folder(), { ignoreExisting: true });
        const path = file(list);
        await IOUtils.writeUTF8(path, text, { tmpPath: path + ".tmp" });
        texts.set(list, text);
        updated.set(list, Date.now());
        trouble.delete(list);
      } catch (e) {
        if (this.lists.includes(list)) {
          trouble.set(list, String(e?.message || e).replace(/\.$/, "") || "It couldn't be fetched");
        }
      }
    }
    refreshing = false;
    changed();
    this.schedule();
  },

  /** The next fetch, a day after the list tried longest ago (CustomFilters.scheduleRefresh). */
  schedule() {
    clearTimeout(next);
    const attempts = readJSON(ATTEMPTS, {});
    const times = this.lists.map(l => attempts[l] ?? 0);
    if (!this.on || !times.length) {
      return;
    }
    const wait = Math.max(0, Math.min(...times) + DAY - Date.now());
    next = setTimeout(() => this.update(false), Math.min(DAY, wait) + 1000);
  },
};
