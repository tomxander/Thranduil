/* The merge behind folder sync, after Search's SyncMerge.swift: plain values in, plain values out,
 * nothing read or written here, so every rule can be tested on its own (tests/js).
 *
 * What syncs is a flat map of items, key -> a small JSON text. Each machine keeps, for every item,
 * the value it last agreed with a stamp (seconds) and the device that set it. A deletion is the same
 * entry with no value, a tombstone, so "gone" travels as surely as "changed".
 *
 * A pass: stamp this machine's items over what it last agreed (its base), merge with every other
 * machine's file item by item (latest stamp, then device id, then a tombstone, then the larger text,
 * the same answer everywhere), forget old tombstones. The result is the new base and this machine's
 * file; its live items are what this machine should now have. */

export const FORMAT = 1;
/* How long a deletion is remembered: a machine away longer may bring back what was deleted. */
export const TOMBSTONE_LIFE = 365 * 24 * 60 * 60;
/* Kinds whose vanishing all at once is a file that didn't read or a reset, not a choice: every one
 * this machine had is gone, at least WHOLE_KIND_FLOOR of them, even if fresh ones (Firefox's default
 * bookmarks, Zen's first space) are there. Zen's records are grouped by their kind; its layout and
 * containers have fixed ids that outlive a reset, so they don't count. */
export const WHOLE_KINDS = ["bm:", "zen:space", "zen:tab", "zen:folder"];
export const WHOLE_KIND_FLOOR = 5;
/* Kinds that go with another: with every bookmark, the folders' orders stay; with every space,
 * its pins, folders and splits. */
export const LOST_WITH = { "kids:": "bm:", "zen:tab": "zen:space", "zen:folder": "zen:space", "zen:split": "zen:space" };

/* An item's kind for the rule above. */
export function kindOf(key, value) {
  if (key.startsWith("zen:")) {
    try {
      const kind = JSON.parse(value)?.kind;
      return typeof kind == "string" ? "zen:" + kind : null;
    } catch {
      return null;
    }
  }
  const colon = key.indexOf(":");
  return colon > 0 ? key.slice(0, colon + 1) : null;
}

export function wins(a, b) {
  if (a.t !== b.t) return a.t > b.t;
  if (a.d !== b.d) return a.d > b.d;
  const av = a.v ?? null, bv = b.v ?? null;
  if (av === null && bv === null) return false;
  if (av === null) return true;
  if (bv === null) return false;
  return av > bv;
}

export function merge(maps) {
  const out = {};
  for (const map of maps) {
    for (const [key, entry] of Object.entries(map)) {
      const held = out[key];
      if (held && !wins(entry, held)) continue;
      out[key] = entry;
    }
  }
  return out;
}

export function stamp({ current, base, device, now, joining = false, understood = () => true, had = () => true, onLost = null }) {
  let seen = 0;
  for (const entry of Object.values(base)) seen = Math.max(seen, entry.t);
  const clock = joining ? 0 : Math.max(now, seen + 0.001);
  const out = { ...base };
  for (const [key, value] of Object.entries(current)) {
    if ((base[key]?.v ?? null) !== value) out[key] = { v: value, t: clock, d: device };
  }
  // `had`: whether this machine ever had the item (a remote one it never made doesn't count).
  const had_ = {}, kept = {};
  for (const [key, entry] of Object.entries(base)) {
    if (entry.v == null || !had(key)) continue;
    const kind = kindOf(key, entry.v);
    if (!kind) continue;
    had_[kind] = (had_[kind] ?? 0) + 1;
    if (key in current) kept[kind] = true;
  }
  const lost = new Set(WHOLE_KINDS.filter(kind => (had_[kind] ?? 0) >= WHOLE_KIND_FLOOR && !kept[kind]));
  if (lost.size && onLost) onLost([...lost]);
  for (const [kind, withKind] of Object.entries(LOST_WITH)) {
    if (lost.has(withKind)) lost.add(kind);
  }
  for (const [key, entry] of Object.entries(base)) {
    if (entry.v == null || key in current || !understood(key, entry.v)) continue;
    if (lost.has(kindOf(key, entry.v))) continue;
    out[key] = { v: null, t: clock, d: device };
  }
  return out;
}

export function pass({ current, base, theirs, device, now, understood = () => true, had = () => true, onLost = null }) {
  const mine = stamp({ current, base: base ?? {}, device, now,
    joining: base == null && theirs.length > 0, understood, had, onLost });
  const joining = base == null && theirs.length > 0;
  const merged = prune(merge([mine, ...theirs]), now);
  if (joining) {
    joinFolders(merged, current, device, now);
  }
  return dropDuplicateBookmarks(merged);
}

function parseOr(text, fallback) {
  try {
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

/* A machine joining a folder other machines already use. Every fresh copy starts with the same
 * things under different ids (Firefox's "Mozilla Firefox" bookmarks folder, an empty space called
 * "Space"), so joining:
 *  - a bookmark folder of this machine's with the same name and place as one of theirs becomes
 *    theirs, its contents going in at the end (duplicates then go, see dropDuplicateBookmarks);
 *  - where their order of a folder won, this machine's own bookmarks go on at the end of it;
 *  - an empty space of this machine's with the same name as one of theirs goes.
 * Each is an edit made now by the joining machine, so every machine ends up the same. */
function joinFolders(merged, current, device, now) {
  let seen = 0;
  for (const entry of Object.values(merged)) seen = Math.max(seen, entry.t);
  const clock = Math.max(now, seen + 0.001);
  const gone = key => {
    merged[key] = { v: null, t: clock, d: device };
  };

  // Bookmarks, from each top folder of this machine's down.
  const children = new Set();
  for (const [key, value] of Object.entries(current)) {
    if (key.startsWith("kids:")) for (const g of parseOr(value, [])) children.add(g);
  }
  const isFolder = text => {
    const v = parseOr(text, null);
    return v && typeof v == "object" && !v.url;
  };
  const into = (mine, theirs) => {
    const held = merged["kids:" + theirs];
    if (!held || held.v == null) return;
    if (held.d == device && mine == theirs) return;
    const their = parseOr(held.v, null);
    const own = parseOr(current["kids:" + mine], null);
    if (!Array.isArray(their) || !Array.isArray(own)) return;
    const extra = [];
    for (const g of own) {
      if (their.includes(g)) continue;
      const value = current["bm:" + g];
      const match = isFolder(value) && their.find(h => {
        const other = merged["bm:" + h];
        return h != g && other?.v != null && other.d != device && isFolder(other.v) &&
          parseOr(other.v, {}).title == parseOr(value, {}).title;
      });
      if (match) {
        gone("bm:" + g);
        into(g, match);
        if (current["kids:" + g] !== undefined) gone("kids:" + g);
      } else {
        extra.push(g);
      }
    }
    if (extra.length || mine != theirs) {
      const now = parseOr(merged["kids:" + theirs].v, their);
      const list = [...now, ...extra.filter(g => !now.includes(g))];
      if (JSON.stringify(list) != merged["kids:" + theirs].v) {
        merged["kids:" + theirs] = { v: JSON.stringify(list), t: clock, d: device };
      }
    }
  };
  for (const key of Object.keys(current)) {
    if (!key.startsWith("kids:")) continue;
    const top = key.slice(5);
    if (!children.has(top)) into(top, top);
  }

  // Spaces.
  const space = text => {
    const v = parseOr(text, null);
    return v?.kind == "space" ? v.data ?? {} : null;
  };
  const theirNames = new Set();
  for (const [key, entry] of Object.entries(merged)) {
    if (key.startsWith("zen:") && entry.v != null && entry.d != device) {
      const s = space(entry.v);
      if (s) theirNames.add(s.name);
    }
  }
  for (const [key, value] of Object.entries(current)) {
    const s = key.startsWith("zen:") && space(value);
    if (!s || merged[key]?.d != device || merged[key]?.v == null) continue;
    if ((s.children ?? []).length == 0 && theirNames.has(s.name)) gone(key);
  }
}

/* The same bookmark (title and address) in the same folder from two machines, as when a machine
 * joins with bookmarks of its own: the copy with the smallest id is kept, with any others made on
 * the same machine, and the rest become tombstones stamped as they were, which beat their values on
 * every machine. Folders are never merged by name. */
export function dropDuplicateBookmarks(map) {
  const out = { ...map };
  for (const [key, entry] of Object.entries(map)) {
    if (!key.startsWith("kids:") || entry.v == null) continue;
    let kids;
    try {
      kids = JSON.parse(entry.v);
    } catch {
      continue;
    }
    if (!Array.isArray(kids)) continue;
    const groups = new Map();
    for (const guid of kids) {
      const bm = out["bm:" + guid];
      if (!bm || bm.v == null) continue;
      let value;
      try {
        value = JSON.parse(bm.v);
      } catch {
        continue;
      }
      if (!value?.url) continue;
      if (!groups.has(bm.v)) groups.set(bm.v, []);
      groups.get(bm.v).push(guid);
    }
    for (const guids of groups.values()) {
      if (new Set(guids.map(g => out["bm:" + g].d)).size < 2) continue;
      const keep = [...guids].sort()[0];
      const device = out["bm:" + keep].d;
      for (const guid of guids) {
        const bm = out["bm:" + guid];
        if (bm.d != device) out["bm:" + guid] = { v: null, t: bm.t, d: bm.d };
      }
    }
  }
  return out;
}

export function live(map) {
  const out = {};
  for (const [key, entry] of Object.entries(map)) {
    if (entry.v != null) out[key] = entry.v;
  }
  return out;
}

export function prune(map, now) {
  const out = {};
  for (const [key, entry] of Object.entries(map)) {
    if (entry.v != null || entry.t >= now - TOMBSTONE_LIFE) out[key] = entry;
  }
  return out;
}

/* Another machine's file, if this build can read it for this scope; null otherwise. */
export function decode(text, scope) {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    return null;
  }
  if (!file || typeof file !== "object" || file.format !== FORMAT || file.scope !== scope ||
      typeof file.device !== "string" || !file.device || !file.items || typeof file.items !== "object") {
    return null;
  }
  const items = {};
  for (const [key, entry] of Object.entries(file.items)) {
    if (!entry || typeof entry.t !== "number" || !Number.isFinite(entry.t) || entry.t < 0) continue;
    if (typeof entry.d !== "string" || !entry.d) continue;
    if (entry.v != null && typeof entry.v !== "string") continue;
    items[key] = { v: entry.v ?? null, t: entry.t, d: entry.d };
  }
  return { ...file, items };
}

/* A value as an item's text: sorted keys, so the same value is always the same text. */
export function text(value) {
  return JSON.stringify(sorted(value));
}

function sorted(value) {
  if (Array.isArray(value)) return value.map(sorted);
  if (value && typeof value === "object") {
    const out = {};
    for (const key of Object.keys(value).sort()) out[key] = sorted(value[key]);
    return out;
  }
  return value;
}
