/* Folder sync, after Search's Sync.swift: a folder you choose that already travels between your
 * machines (OneDrive, Dropbox, a shared disk). Tranduil writes small files into it and whatever moves
 * the folder does the rest. No account, no server, no network of its own.
 *
 * In the folder: "Tranduil Sync/<scope>/<device>.json", one file per machine per scope, written only
 * by that machine. Scopes: "app" (the settings in SETTINGS) and "profile-personal" (spaces, pins, pin
 * folders and splits as Zen's own sync records, and bookmarks). The merge is in
 * tranduil-sync-merge.sys.mjs. Never synced: history, passwords, cookies, open tabs that aren't
 * pinned, extensions, window sizes, the downloads folder.
 *
 * A pass runs 2 s after something synced changes here, every 30 s, and when a window comes forward.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

import * as Merge from "chrome://browser/content/zen-styles/tranduil-sync-merge.sys.mjs";

const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  setTimeout: "resource://gre/modules/Timer.sys.mjs",
  PlacesUtils: "resource://gre/modules/PlacesUtils.sys.mjs",
  SearchService: "moz-src:///toolkit/components/search/SearchService.sys.mjs",
  ZenSessionStore: "resource:///modules/zen/ZenSessionManager.sys.mjs",
  ZenSpacesSyncModel: "resource:///modules/zen/ZenSpacesSyncModel.sys.mjs",
  ZenSpacesSyncApplier: "resource:///modules/zen/ZenSpacesSyncApplier.sys.mjs",
});

export const FOLDER_PREF = "tranduil.sync.folder";
export const DEVICE_PREF = "tranduil.sync.device";
export const STATUS_PREF = "tranduil.sync.status";
const DEVICE_HOST_PREF = "tranduil.sync.device.host";
export const INSIDE = "Tranduil Sync";
const PROFILE_SCOPE = "profile-personal";
const SIDEBAR_COLLECTED_TOPIC = "zen-sidebar-data-collected";
const PERIOD_MS = 30 * 1000;
const SOON_MS = 2 * 1000;
const MAX_TRIES = 5;

/* The settings that follow you: how Tranduil looks and behaves, not what belongs to this machine. */
export const SETTINGS = [
  "zen.view.window.scheme",
  "zen.tabs.vertical",
  "zen.tabs.vertical.right-side",
  "browser.search.suggest.enabled",
  "browser.tabs.insertAfterCurrent",
  "browser.tabs.selectOwnerOnClose",
  "tranduil.tabs.sleep.minutes",
  "tranduil.tabs.closeAfter.hours",
  "tranduil.tabs.highContrast",
  "tranduil.layout.cards",
  "tranduil.helm.back.hidden",
  "tranduil.helm.forward.hidden",
  "tranduil.helm.reload.hidden",
  "browser.contentblocking.category",
  "privacy.query_stripping.enabled",
  "privacy.globalprivacycontrol.enabled",
  "browser.toolbars.bookmarks.visibility",
  "browser.warnOnQuitShortcut",
];

/* The bookmark folders that are the same on every machine. */
const ROOTS = ["toolbar_____", "menu________", "unfiled_____"];

function readPref(name) {
  const p = Services.prefs;
  switch (p.getPrefType(name)) {
    case p.PREF_BOOL:
      return p.getBoolPref(name);
    case p.PREF_INT:
      return p.getIntPref(name);
    case p.PREF_STRING:
      return p.getStringPref(name);
  }
  return undefined;
}

function writePref(name, value) {
  const p = Services.prefs;
  if (typeof value == "boolean") {
    p.setBoolPref(name, value);
  } else if (typeof value == "number" && Number.isInteger(value)) {
    p.setIntPref(name, value);
  } else if (typeof value == "string") {
    p.setStringPref(name, value);
  }
}

function parse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

class TranduilSyncImpl {
  #timer = null;
  #soon = null;
  /* The pass under way, if any. */
  #current = null;
  #started = false;
  /* The sidebar collection Zen records were last applied against: until Zen collects again, its
     projections don't yet show them, and reading them would look like deletions. */
  #zenAppliedAt = null;
  /* Kinds the reset guard held back this pass, for the status line. */
  #held = [];
  /* Moves on when sync is turned on or off: a pass from before never writes after. */
  #gen = 0;

  get folder() {
    return Services.prefs.getStringPref(FOLDER_PREF, "");
  }

  get on() {
    return !!this.folder;
  }

  /* This machine's id in the folder. A profile copied to another computer makes a new one there, so
     two computers never write the same file. */
  get device() {
    let id = Services.prefs.getStringPref(DEVICE_PREF, "");
    const host = Services.prefs.getStringPref(DEVICE_HOST_PREF, "");
    if (!id || (host && host != this.name)) {
      const old = id;
      id = Services.uuid.generateUUID().toString().slice(1, -1);
      Services.prefs.setStringPref(DEVICE_PREF, id);
      // The old id's files would never change again: they go, so they can't bring anything back.
      // On a copied profile they belong to the other computer, which writes them again next pass.
      const folder = this.folder;
      if (old && folder) {
        for (const scope of ["app", PROFILE_SCOPE]) {
          IOUtils.remove(PathUtils.join(folder, INSIDE, scope, old + ".json"), { ignoreAbsent: true }).catch(() => {});
        }
      }
    }
    if (host != this.name) {
      Services.prefs.setStringPref(DEVICE_HOST_PREF, this.name);
    }
    return id;
  }

  get name() {
    try {
      return Services.env.get("COMPUTERNAME") || "";
    } catch {
      return "";
    }
  }

  /** Called from every browser window; only the first call does anything. */
  start() {
    if (this.#started) {
      return;
    }
    this.#started = true;
    Services.obs.addObserver(this, SIDEBAR_COLLECTED_TOPIC);
    Services.obs.addObserver(this, "quit-application");
    Services.obs.addObserver(this, "browser-search-engine-modified");
    for (const name of SETTINGS) {
      Services.prefs.addObserver(name, this);
    }
    this.#placesListener = () => this.soon();
    lazy.PlacesUtils.observers.addListener(
      ["bookmark-added", "bookmark-removed", "bookmark-moved", "bookmark-title-changed", "bookmark-url-changed"],
      this.#placesListener);
    if (this.on) {
      this.#begin();
    }
  }

  #placesListener = null;

  observe(_subject, topic, data) {
    if (topic == "quit-application") {
      this.#stop();
      return;
    }
    if (topic == "browser-search-engine-modified" && data != "engine-default") {
      return;
    }
    this.soon();
  }

  /** The switch turned on with a folder: the first pass, as a machine joining. */
  async turnOn(path) {
    this.#gen++;
    await this.#settled();
    Services.prefs.setStringPref(FOLDER_PREF, path);
    for (const scope of ["app", PROFILE_SCOPE]) {
      await IOUtils.remove(this.#stateFile(scope), { ignoreAbsent: true });
    }
    this.#begin();
  }

  /** Off: this machine's own files leave the folder and what it had agreed is forgotten. Nothing
      else in the folder or in the browser is touched. */
  async turnOff() {
    const folder = this.folder;
    this.#gen++;
    this.#stop();
    Services.prefs.clearUserPref(FOLDER_PREF);
    await this.#settled();
    if (folder) {
      for (const scope of ["app", PROFILE_SCOPE]) {
        try {
          await IOUtils.remove(PathUtils.join(folder, INSIDE, scope, this.device + ".json"), { ignoreAbsent: true });
        } catch (e) {
          console.error("Tranduil sync:", e);
        }
      }
    }
    for (const scope of ["app", PROFILE_SCOPE]) {
      await IOUtils.remove(this.#stateFile(scope), { ignoreAbsent: true });
    }
    this.#status("");
  }

  /** Waits (up to 10 s) for a pass under way to finish. */
  async #settled() {
    for (let i = 0; this.#running && i < 100; i++) {
      await new Promise(r => lazy.setTimeout(r, 100));
    }
  }

  #begin() {
    this.#stop();
    this.#timer = Cc["@mozilla.org/timer;1"].createInstance(Ci.nsITimer);
    this.#timer.initWithCallback(() => this.pass(), PERIOD_MS, Ci.nsITimer.TYPE_REPEATING_SLACK);
    this.soon(500);
  }

  #stop() {
    this.#timer?.cancel();
    this.#timer = null;
    this.#soon?.cancel();
    this.#soon = null;
  }

  /** A pass a moment from now, folding together the changes that come in a burst. */
  soon(delay = SOON_MS) {
    if (!this.on) {
      return;
    }
    this.#soon?.cancel();
    this.#soon = Cc["@mozilla.org/timer;1"].createInstance(Ci.nsITimer);
    this.#soon.initWithCallback(() => this.pass(), delay, Ci.nsITimer.TYPE_ONE_SHOT);
  }

  #stateFile(scope) {
    return PathUtils.join(PathUtils.profileDir, `tranduil-sync-${scope}.json`);
  }

  #status(text) {
    Services.prefs.setStringPref(STATUS_PREF, text);
  }

  /** One pass over both scopes. Asked for while one runs, it waits for that one, then runs; it
      resolves when its own pass is done. */
  async pass() {
    while (this.#current) {
      await this.#current;
    }
    if (!this.on) {
      return;
    }
    this.#current = this.#passOnce();
    try {
      await this.#current;
    } finally {
      this.#current = null;
    }
  }

  get #running() {
    return !!this.#current;
  }

  async #passOnce() {
    const gen = this.#gen;
    this.#held = [];
    try {
      const folder = this.folder;
      // A folder not there (a disk not plugged in, OneDrive not running) is waited for, never made.
      if (!(await IOUtils.exists(folder))) {
        this.#status("problem:The folder isn’t there");
        return;
      }
      await this.#run("app", folder, gen, () => this.#settingsNow(), live => this.#applySettings(live));
      if (this.#sidebarReady()) {
        await this.#run(PROFILE_SCOPE, folder, gen, (base, here) => this.#profileNow(base, here),
          (live, before, merged) => this.#applyProfile(live, before, merged));
      }
      if (gen == this.#gen) {
        if (this.#held.length) {
          const what = this.#held.some(k => k.startsWith("zen:")) ? "spaces and pins" : "bookmarks";
          this.#status(`problem:Every one of this computer’s ${what} vanished at once, so they were kept on your other computers. If you meant it, delete them a few at a time`);
        } else {
          this.#status(`ok:${Date.now()}`);
        }
      }
    } catch (e) {
      console.error("Tranduil sync:", e);
      this.#status(`problem:${e?.name == "NotAllowedError" ? "Tranduil can’t write in that folder" : "Sync stopped on an error"}`);
    }
  }

  async #run(scope, folder, gen, now, apply) {
    const dir = PathUtils.join(folder, INSIDE, scope);
    await IOUtils.makeDirectory(dir, { createAncestors: true, ignoreExisting: true });
    const device = this.device;
    const own = PathUtils.join(dir, device + ".json");

    const theirs = [];
    for (const path of await IOUtils.getChildren(dir)) {
      if (path == own || !path.endsWith(".json")) {
        continue;
      }
      try {
        const file = Merge.decode(await IOUtils.readUTF8(path), scope);
        // A file not written for longer than a deletion is remembered (a computer gone, or an id
        // left behind) is passed over: its old items would bring deleted ones back.
        if (file && file.device != device && !(file.written < Date.now() / 1000 - Merge.TOMBSTONE_LIFE)) {
          theirs.push(file.items);
        }
      } catch (e) {
        // A file mid-copy by the sync service: read next time.
      }
    }

    let state = {};
    try {
      state = await IOUtils.readJSON(this.#stateFile(scope));
    } catch (e) {}
    // Alone in the folder until another machine's file has been read (OneDrive may not have
    // brought them down yet): when one is, this machine joins as it would have at first.
    let base = state.items ?? null;
    if (state.alone && theirs.length) {
      base = null;
    }
    // The spaces, pins and bookmarks that have been on this machine: only those can be deleted
    // here. One that came from another machine and was never made here (Zen couldn't place it, a
    // bookmark that didn't insert) is not taken as deleted, which would delete it everywhere.
    const here = new Set(state.here ?? []);

    // What failed to apply here is tried again, up to MAX_TRIES passes: an edit not made yet keeps
    // the agreed value here (so the old local one doesn't win back), and a deletion that didn't
    // happen stays a deletion (so the item doesn't come back everywhere). Each key: tries so far.
    const tries = list => new Map(Array.isArray(list) ? list.map(k => [k, 1]) : Object.entries(list ?? {}));
    const pendingApply = tries(state.pending?.apply);
    const pendingRemove = tries(state.pending?.remove);

    const current = await now(base ?? {}, here);
    const before = { ...current };
    for (const key of pendingApply.keys()) {
      delete before[key];
      if (base?.[key]?.v != null) {
        current[key] = base[key].v;
      }
    }
    for (const key of pendingRemove.keys()) {
      delete current[key];
      if (!(key in before) && base?.[key]) {
        before[key] = "";
      }
    }
    const had = key => !(key.startsWith("zen:") || key.startsWith("bm:")) || here.has(key);
    let lost = [];
    const merged = Merge.pass({ current, base, theirs, device, now: Date.now() / 1000, had, onLost: kinds => { lost = kinds; } });
    const live = Merge.live(merged);
    const { failed = [], made = [], tried = [] } = (await apply(live, before, merged)) ?? {};
    if (gen != this.#gen) {
      return;
    }
    // What was really made here now has been here, and can be deleted here from now on.
    for (const key of made) {
      here.add(key);
    }
    const pending = { apply: {}, remove: {} };
    const carry = (from, key, into) => {
      const n = (from.get(key) ?? 0) + 1;
      if (n <= MAX_TRIES) {
        into[key] = n;
      } else {
        console.warn("Tranduil sync: gave up on", key);
      }
    };
    for (const key of failed) {
      carry(key in live ? pendingApply : pendingRemove, key, key in live ? pending.apply : pending.remove);
    }
    for (const [key, n] of pendingApply) {
      if (!tried.includes(key) && key in live) {
        pending.apply[key] = n;
      }
    }
    for (const [key, n] of pendingRemove) {
      if (!tried.includes(key) && !(key in live)) {
        pending.remove[key] = n;
      }
    }
    if (lost.length) {
      this.#held = lost;
    }
    const alone = !theirs.length && (base == null || !!state.alone);
    await IOUtils.writeJSON(this.#stateFile(scope), { items: merged, here: [...here], pending, alone });
    let written = null;
    try {
      written = Merge.decode(await IOUtils.readUTF8(own), scope);
    } catch (e) {}
    if (gen != this.#gen) {
      return;
    }
    if (!written || Merge.text(written.items) != Merge.text(merged) || written.name != this.name) {
      const file = { format: Merge.FORMAT, device, name: this.name, scope, written: Date.now() / 1000, items: merged };
      await IOUtils.writeUTF8(own, JSON.stringify(file), { tmpPath: own + ".tmp" });
    }
  }

  /* ---------- settings ---------- */

  async #settingsNow() {
    const out = {};
    // The default search engine: Firefox's own engines have the same id on every computer; one
    // added by hand doesn't, and another computer without it keeps its own.
    try {
      const engine = await lazy.SearchService.getDefault();
      if (engine?.id) {
        out["search:default"] = Merge.text(engine.id);
      }
    } catch (e) {
      console.error("Tranduil sync: search engine", e);
    }
    for (const name of SETTINGS) {
      const value = readPref(name);
      if (value !== undefined) {
        out["pref:" + name] = Merge.text(value);
      }
    }
    return out;
  }

  async #applySettings(live) {
    const id = parse(live["search:default"] ?? "null");
    if (typeof id == "string") {
      try {
        const engine = lazy.SearchService.getEngineById(id);
        if (engine && (await lazy.SearchService.getDefault())?.id != id) {
          await lazy.SearchService.setDefault(engine, lazy.SearchService.CHANGE_REASON.USER);
        }
      } catch (e) {
        console.error("Tranduil sync: search engine", e);
      }
    }
    for (const name of SETTINGS) {
      const text = live["pref:" + name];
      if (text === undefined) {
        continue;
      }
      const value = parse(text);
      if (value !== undefined && value !== readPref(name)) {
        writePref(name, value);
      }
    }
  }

  /* ---------- spaces, pins and bookmarks ---------- */

  #sidebarReady() {
    return !!lazy.ZenSessionStore.getSidebarData()?.spaces?.length;
  }

  #collected() {
    return lazy.ZenSessionStore.getSidebarData()?.lastCollected || 0;
  }

  async #profileNow(base, here) {
    const out = {};
    if (this.#zenAppliedAt !== null && this.#collected() === this.#zenAppliedAt) {
      // Zen hasn't collected since the last apply: its records are as agreed.
      for (const [key, entry] of Object.entries(base)) {
        if (key.startsWith("zen:") && entry.v != null) {
          out[key] = entry.v;
        }
      }
    } else {
      this.#zenAppliedAt = null;
      lazy.ZenSpacesSyncModel.invalidate();
      for (const [id, record] of lazy.ZenSpacesSyncModel.projections()) {
        out["zen:" + id] = Merge.text({ kind: record.kind, data: record.data });
        here.add("zen:" + id);
      }
    }
    const bookmarks = await this.#bookmarksNow();
    Object.assign(out, bookmarks);
    for (const key of Object.keys(bookmarks)) {
      if (key.startsWith("bm:")) {
        here.add(key);
      }
    }
    for (const [key, entry] of Object.entries(base)) {
      if ((key.startsWith("zen:") || key.startsWith("bm:")) && entry.v != null && !(key in out) && !here.has(key)) {
        out[key] = entry.v;
      }
    }
    return out;
  }

  /** Returns the keys that failed to apply, to try again next pass, and the ones made here. */
  async #applyProfile(live, before, merged) {
    const zen = await this.#applyZen(live, before, merged);
    const bookmarks = await this.#applyBookmarks(live, before);
    return { failed: [...zen.failed, ...bookmarks.failed], made: [...zen.made, ...bookmarks.made] };
  }

  async #applyZen(live, before, merged) {
    const records = [];
    const ownSpaces = [];
    for (const [key, text] of Object.entries(live)) {
      if (key.startsWith("zen:") && before[key] !== text) {
        const value = parse(text);
        if (value?.kind) {
          const id = key.slice(4);
          records.push({ id, cleartext: { id, kind: value.kind, data: value.data } });
        }
      }
    }
    for (const key of Object.keys(before)) {
      if (key.startsWith("zen:") && !(key in live)) {
        // A space this machine dropped itself on joining: no question to ask, see #dropOwnSpaces.
        if (merged[key]?.d == this.device && parse(before[key])?.kind == "space") {
          ownSpaces.push(parse(before[key]).data);
        } else {
          records.push({ id: key.slice(4), deleted: true });
        }
      }
    }
    let failed = [];
    let made = [];
    if (records.length) {
      failed = (await lazy.ZenSpacesSyncApplier.applyBatch(records)).map(id => "zen:" + id);
      // Nothing counts as made here until it shows in Zen's own records (#profileNow): Zen skips
      // some records without saying so.
      if (failed.length) {
        console.warn("Tranduil sync: Zen could not apply", failed);
      }
      if (failed.length < records.length) {
        this.#zenAppliedAt = this.#collected();
      }
    }
    if (ownSpaces.length) {
      await this.#dropOwnSpaces(ownSpaces, live);
      this.#zenAppliedAt = this.#collected();
    }
    return { failed, made, tried: records.map(r => "zen:" + r.id) };
  }

  /** Joining, an empty space of this machine's goes in favour of the other machines' one of the
      same name. Its open tabs move there first: Zen closes a removed space's tabs. */
  async #dropOwnSpaces(spaces, live) {
    const win = Services.wm.getMostRecentWindow("navigator:browser");
    const zen = win?.gZenWorkspaces;
    if (!zen) {
      return;
    }
    for (const { uuid, name } of spaces) {
      try {
        const all = zen.getWorkspaces();
        if (!all.some(s => s.uuid == uuid) || all.length <= 1) {
          continue;
        }
        const target = all.find(s => s.uuid != uuid && s.name == name && live["zen:" + s.uuid]);
        if (!target) {
          continue;
        }
        // The tabs Zen would close with the space (ZenSpaceManager #deleteWorkspaceOwnedTabs), pins
        // just synced into it included.
        const tabs = zen.allStoredTabs.filter(t => t.getAttribute("zen-workspace-id") == uuid &&
          !t.hasAttribute("zen-essential") && !(t.hasAttribute("zen-empty-tab") && !t.group));
        if (zen.activeWorkspace == uuid) {
          await zen.changeWorkspaceWithID(target.uuid);
        }
        if (tabs.length) {
          zen.moveTabsToWorkspace(tabs, target.uuid);
        }
        await zen.removeWorkspace(uuid);
      } catch (e) {
        console.error("Tranduil sync: dropping a joined space", e);
      }
    }
  }

  async #bookmarksNow() {
    const out = {};
    const P = lazy.PlacesUtils;
    const walk = node => {
      const kids = [];
      for (const child of node.children ?? []) {
        if (child.type == P.TYPE_X_MOZ_PLACE) {
          out["bm:" + child.guid] = Merge.text({ title: child.title ?? "", url: child.uri });
        } else if (child.type == P.TYPE_X_MOZ_PLACE_CONTAINER) {
          out["bm:" + child.guid] = Merge.text({ title: child.title ?? "" });
          walk(child);
        } else {
          continue;
        }
        kids.push(child.guid);
      }
      out["kids:" + node.guid] = Merge.text(kids);
    };
    for (const root of ROOTS) {
      const tree = await P.promiseBookmarksTree(root);
      if (tree) {
        walk(tree);
      }
    }
    return out;
  }

  async #applyBookmarks(live, before) {
    const P = lazy.PlacesUtils;
    const B = P.bookmarks;
    const failed = [];
    const made = [];
    const tried = [];
    const changed = Object.keys(live).some(k => (k.startsWith("bm:") || k.startsWith("kids:")) && before[k] !== live[k]) ||
      Object.keys(before).some(k => k.startsWith("bm:") && !(k in live));
    if (!changed) {
      return { failed, made, tried };
    }
    // Made, changed or moved elsewhere: each folder from the roots down, in its order. Only the
    // order among synced items is kept to: separators (never synced) stay where they are.
    const place = async parent => {
      const kids = parse(live["kids:" + parent] ?? "[]") ?? [];
      let last = -1;
      for (const guid of kids) {
        const value = parse(live["bm:" + guid] ?? "null");
        if (!value) {
          continue;
        }
        tried.push("bm:" + guid);
        try {
          const have = await B.fetch(guid);
          if (!have) {
            const inserted = await B.insert({
              guid, parentGuid: parent, index: last + 1,
              type: value.url ? B.TYPE_BOOKMARK : B.TYPE_FOLDER,
              title: value.title, ...(value.url ? { url: value.url } : {}),
            });
            last = inserted.index;
          } else {
            const update = { guid };
            const inOrder = have.parentGuid == parent && have.index > last;
            if (!inOrder) {
              update.parentGuid = parent;
              update.index = last + 1;
            }
            if ((have.title ?? "") != value.title) {
              update.title = value.title;
            }
            if (value.url && have.url?.href != value.url) {
              update.url = value.url;
            }
            last = Object.keys(update).length > 1 ? (await B.update(update)).index : have.index;
          }
          made.push("bm:" + guid);
        } catch (e) {
          console.error("Tranduil sync: bookmark", guid, e);
          failed.push("bm:" + guid);
          continue;
        }
        if (!value.url) {
          await place(guid);
        }
      }
    };
    for (const root of ROOTS) {
      await place(root);
    }
    // Deleted elsewhere, after placing. A folder's contents that are still wanted (a bookmark added
    // to it on another machine while it was deleted here, or since) move to Other Bookmarks first,
    // rather than going with the folder.
    for (const key of Object.keys(before)) {
      if (!key.startsWith("bm:") || key in live) {
        continue;
      }
      const guid = key.slice(3);
      tried.push(key);
      try {
        const have = await B.fetch(guid);
        if (!have) {
          continue;
        }
        if (have.type == B.TYPE_FOLDER) {
          const tree = await P.promiseBookmarksTree(guid);
          const keep = [];
          const look = node => {
            for (const child of node.children ?? []) {
              if (live["bm:" + child.guid]) {
                keep.push(child.guid);
              } else {
                look(child);
              }
            }
          };
          look(tree ?? {});
          for (const child of keep) {
            await B.update({ guid: child, parentGuid: B.unfiledGuid, index: B.DEFAULT_INDEX });
          }
        }
        await B.remove(guid);
      } catch (e) {
        console.error("Tranduil sync: bookmark removal", e);
        failed.push(key);
      }
    }
    return { failed, made, tried };
  }
}

export const TranduilSync = new TranduilSyncImpl();
