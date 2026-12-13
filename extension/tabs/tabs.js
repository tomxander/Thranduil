// Tab search (Alt+K) and closing tabs left alone, service-worker side.
import * as settings from "../lib/settings.js";

/** Opens the tab search window over the browser window the tab is in. */
export async function openSwitcher(tab) {
  if (!(await settings.get("tabs.search"))) return;
  const win = await chrome.windows.get(tab.windowId);
  const width = 560;
  const height = 420;
  const left = Math.round((win.left ?? 0) + ((win.width ?? width) - width) / 2);
  const top = Math.round((win.top ?? 0) + 80);
  await chrome.windows.create({
    url: chrome.runtime.getURL(`tabs/switcher.html?current=${tab.id}`),
    type: "popup", width, height, left, top, focused: true,
  });
}

export function watchTabs() {
  chrome.commands.onCommand.addListener((command, tab) => {
    if (command === "tabs-search" && tab) openSwitcher(tab);
  });
}
