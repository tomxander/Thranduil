// Reading mode, service-worker side (Alt+Shift+R). Runs Search's article finder in the page; a
// second press reloads the page, as leaving reading mode does in Search.
import * as settings from "../lib/settings.js";
import { canScript } from "../lib/site.js";
import { SHEET } from "./sheet.js";

/** Opens or leaves reading mode in a tab. Answers "read", "none", "left" or "off". */
export async function toggleReader(tabId) {
  const tab = await chrome.tabs.get(tabId);
  if (!canScript(tab.url) || !(await settings.get("reader"))) return "off";
  const target = { tabId, frameIds: [0] };
  const [{ result: reading }] = await chrome.scripting.executeScript(
    { target, func: () => !!document.getElementById("office-reader") });
  if (reading) {
    await chrome.tabs.reload(tabId);
    return "left";
  }
  await chrome.scripting.executeScript({ target, files: ["reader/extract.js"] });
  const look = await settings.get("reader.look");
  const [{ result }] = await chrome.scripting.executeScript({
    target, func: (sheet, readerLook) => window.__tranduilRead(sheet, readerLook), args: [SHEET, look],
  });
  return result;
}

export function watchReader() {
  chrome.commands.onCommand.addListener((command, tab) => {
    if (command === "reader" && tab?.id) toggleReader(tab.id);
  });
}
