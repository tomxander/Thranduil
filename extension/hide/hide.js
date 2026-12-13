// "Hide anything" and "Your own style for a site", service-worker side: stores what the picker
// picks, starts the picker (Ctrl+Shift+H), opens the list of what's hidden (Ctrl+Shift+U) and the
// style editor (right-click, "Edit site style…").
import * as settings from "../lib/settings.js";
import { canScript, siteKey } from "../lib/site.js";
import { saveVeils, veilsFor } from "./store.js";
import { addVeil, veilCss } from "./veil.js";

/** Starts the picker in a tab. */
export async function startPicker(tabId) {
  const tab = await chrome.tabs.get(tabId);
  if (!canScript(tab.url) || !(await settings.get("hiding"))) return false;
  await chrome.tabs.sendMessage(tabId, { type: "veil-on", shapes: await settings.get("hiding.shapes") },
    { frameId: 0 });
  return true;
}

/** A small window beside the browser, for a page of this extension about one site. */
export async function openPanel(page, tab, size) {
  const site = siteKey(tab.url);
  if (!site) return;
  const url = chrome.runtime.getURL(`${page}?site=${encodeURIComponent(site)}&tab=${tab.id}`);
  await chrome.windows.create({ url, type: "popup", ...size });
}

/** Stores what the picker picked for the site; in a private tab, hides it in that tab only. */
export async function onVeil(message, sender) {
  if (!message?.selector || !sender.tab || sender.frameId !== 0) return;
  const site = siteKey(sender.tab.url);
  if (!site) return;
  const veil = { selector: message.selector, label: message.label || message.selector, date: Date.now() };
  if (message.note) veil.note = message.note;
  if (message.print) veil.print = message.print;
  if (message.family) veil.family = message.family;
  if (message.shape && Object.keys(message.shape).length) veil.shape = message.shape;
  if (sender.tab.incognito) {
    // As Search does for private tabs: this page only, kept nowhere.
    await chrome.scripting.insertCSS({ target: { tabId: sender.tab.id, frameIds: [0] }, css: veilCss([veil]),
      origin: "USER" }).catch(() => {});
    return;
  }
  const list = addVeil(await veilsFor(site), veil);
  if (list) await saveVeils(site, list);
}

export function watchHiding() {
  chrome.runtime.onMessage.addListener((msg, sender) => {
    if (msg?.type === "veil") onVeil(msg.message, sender);
  });
  chrome.commands.onCommand.addListener(async (command, tab) => {
    if (!tab?.id) return;
    if (command === "hide-pick") startPicker(tab.id);
    else if (command === "hide-list") openPanel("hide/hidden.html", tab, { width: 420, height: 520 });
  });
  chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.create({ id: "site-style", title: "Edit site style…", contexts: ["page"],
      documentUrlPatterns: ["http://*/*", "https://*/*"] });
    chrome.contextMenus.create({ id: "hide-pick", title: "Hide elements…", contexts: ["page"],
      documentUrlPatterns: ["http://*/*", "https://*/*"] });
  });
  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (!tab?.id) return;
    if (info.menuItemId === "site-style") openPanel("styles/editor.html", tab, { width: 520, height: 420 });
    else if (info.menuItemId === "hide-pick") startPicker(tab.id);
  });
}
