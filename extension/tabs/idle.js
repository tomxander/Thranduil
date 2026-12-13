// Close tabs you leave alone, as Search's Closing.swift: a tab you haven't been to for the chosen
// time closes (Ctrl+Shift+T brings it back). Pinned, grouped, playing, private and blank tabs, and
// the tab on screen, stay. Off by default. An alarm checks every five minutes; nothing is kept in
// the worker's memory, so a restarted worker carries on.
import * as settings from "../lib/settings.js";

const HOUR = 3600 * 1000;
const ALARM = "idle-close";

function blank(url) {
  return !url || url === "about:blank" || url.startsWith("chrome://newtab") ||
    /^chrome-extension:\/\/[^/]+\/newtab\//.test(url);
}

/** The ids of the tabs to close now. */
export function toClose(tabs, now, afterHours) {
  if (!afterHours) return [];
  return tabs
    .filter((t) => !t.active && !t.pinned && (t.groupId ?? -1) === -1 && !t.audible && !t.incognito &&
      !blank(t.url) && typeof t.lastAccessed === "number" && now - t.lastAccessed >= afterHours * HOUR)
    .map((t) => t.id);
}

/** Closes what has been left alone long enough. `now` is for tests. */
export async function closeIdle(now = Date.now()) {
  const ids = toClose(await chrome.tabs.query({}), now, await settings.get("tabs.close.after"));
  if (ids.length) await chrome.tabs.remove(ids);
  return ids;
}

async function arm() {
  const after = await settings.get("tabs.close.after");
  if (after) {
    if (!(await chrome.alarms.get(ALARM))) await chrome.alarms.create(ALARM, { periodInMinutes: 5 });
  } else {
    await chrome.alarms.clear(ALARM);
  }
}

export function watchIdle() {
  chrome.alarms.onAlarm.addListener((alarm) => { if (alarm.name === ALARM) closeIdle(); });
  settings.onChange("tabs.close.after", arm);
  arm();
}
