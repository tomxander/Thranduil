// Darken pages that stay light (Search's Dusk), service-worker side. Off by default. Registers
// the page script while the switch is on, remembers which sites are light or dark by themselves,
// tells a page's frames when the page around them darkens, and keeps "Darken this site" and
// "Stop darkening this site" per site.
import * as settings from "../lib/settings.js";
import { canScript, siteKey } from "../lib/site.js";

const SCRIPT = {
  id: "dusk", js: ["dusk/dusk.js", "dusk/start.js"], matches: ["http://*/*", "https://*/*"],
  allFrames: true, runAt: "document_start", persistAcrossSessions: true,
};

let queue = Promise.resolve();

async function apply() {
  const on = await settings.get("pages.dusk");
  const registered = await chrome.scripting.getRegisteredContentScripts({ ids: [SCRIPT.id] });
  if (on && !registered.length) await chrome.scripting.registerContentScripts([SCRIPT]);
  if (!on && registered.length) {
    await chrome.scripting.unregisterContentScripts({ ids: [SCRIPT.id] });
    for (const tab of await chrome.tabs.query({})) {
      if (!canScript(tab.url)) continue;
      await chrome.scripting.executeScript({
        target: { tabId: tab.id, allFrames: true },
        func: () => window.__officeDusk && window.__officeDusk.update({ on: false }),
      }).catch(() => {});
    }
  }
  self.duskApplied = on;
}

export function applyDusk() {
  queue = queue.then(apply, apply);
  return queue;
}

async function update(key, fn) {
  const got = (await chrome.storage.local.get(key))[key] ?? {};
  fn(got);
  await chrome.storage.local.set({ [key]: got });
}

async function tellFrames(tabId, on) {
  await chrome.scripting.executeScript({
    target: { tabId, allFrames: true },
    func: (dark) => window.top !== window && window.__officeDusk && window.__officeDusk.top(dark),
    args: [on],
  }).catch(() => {});
}

async function onMessage(said, sender) {
  const tabId = sender.tab?.id;
  if (tabId == null) return;
  if (sender.frameId !== 0) {
    if (said.frame) {
      const on = (await chrome.storage.session.get(`dusk.tab.${tabId}`))[`dusk.tab.${tabId}`] ?? false;
      await chrome.scripting.executeScript({
        target: { tabId, frameIds: [sender.frameId] },
        func: (dark) => window.__officeDusk && window.__officeDusk.top(dark), args: [on],
      }).catch(() => {});
    }
    return;
  }
  const host = siteKey(sender.tab.url);
  if (said.known && host && !sender.tab.incognito) {
    await update("dusk.seen", (seen) => { seen[host] = !!said.dark; });
  }
  const key = `dusk.tab.${tabId}`;
  const was = (await chrome.storage.session.get(key))[key] ?? false;
  if (was !== !!said.on) {
    await chrome.storage.session.set({ [key]: !!said.on });
    await tellFrames(tabId, !!said.on);
  }
}

/** "Darken this site" (true) or "Stop darkening this site" (false), kept for the site. */
export async function chooseDusk(tab, on) {
  const host = siteKey(tab.url);
  if (!host) return;
  // A private tab's choice is for this page only, kept nowhere (as Search).
  if (!tab.incognito) await update("dusk.sites", (sites) => { sites[host] = on; });
  await chrome.scripting.executeScript({
    target: { tabId: tab.id, frameIds: [0] },
    func: (dark) => window.__officeDusk && window.__officeDusk.force(dark), args: [on],
  }).catch(() => {});
}

export function watchDusk() {
  settings.onChange("pages.dusk", applyDusk);
  chrome.runtime.onMessage.addListener((msg, sender) => {
    if (msg?.type === "dusk" && msg.message) onMessage(msg.message, sender);
  });
  chrome.runtime.onInstalled.addListener(() => {
    for (const [id, title] of [["dusk-on", "Darken this site"], ["dusk-off", "Stop darkening this site"]]) {
      chrome.contextMenus.create({ id, title, contexts: ["page"],
        documentUrlPatterns: ["http://*/*", "https://*/*"] });
    }
  });
  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (!tab) return;
    if (info.menuItemId === "dusk-on") chooseDusk(tab, true);
    else if (info.menuItemId === "dusk-off") chooseDusk(tab, false);
  });
  chrome.tabs.onRemoved.addListener((tabId) => chrome.storage.session.remove(`dusk.tab.${tabId}`));
}
