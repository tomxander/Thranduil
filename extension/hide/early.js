// The early path for hidden elements and site CSS: as soon as a page commits, before it parses,
// the worker puts the site's sheets in with insertCSS. The page script (page.js) still adopts
// the same rules, keeps them current and marks print-matched elements; this only makes sure
// nothing hidden is ever seen arriving. Sheets inserted here are taken out again, exactly, when
// the site's rules or the switches change while the page is open.
import { canScript, siteKey } from "../lib/site.js";

const SHEETS = [
  { prefix: "hidecss.", setting: "setting.hiding", origin: "USER" },
  { prefix: "style.", setting: "setting.styles", origin: "AUTHOR" },
];

async function wanted(site) {
  const keys = SHEETS.flatMap((s) => [s.prefix + site, s.setting]);
  const got = await chrome.storage.local.get(keys);
  return SHEETS.map((s) => ({ ...s, css: (got[s.setting] ?? true) ? got[s.prefix + site] ?? "" : "" }));
}

async function insert(tabId, sheets) {
  for (const s of sheets) {
    if (!s.css) continue;
    await chrome.scripting.insertCSS({ target: { tabId, frameIds: [0] }, css: s.css, origin: s.origin })
      .catch(() => {});
  }
}

async function remove(tabId, css, origin) {
  if (!css) return;
  await chrome.scripting.removeCSS({ target: { tabId, frameIds: [0] }, css, origin }).catch(() => {});
}

async function tabsOn(site) {
  const tabs = await chrome.tabs.query({});
  return tabs.filter((t) => t.url && canScript(t.url) && (site == null || siteKey(t.url) === site));
}

export function watchEarly() {
  chrome.webNavigation.onCommitted.addListener(async ({ tabId, frameId, url }) => {
    if (frameId !== 0 || !canScript(url)) return;
    const site = siteKey(url);
    if (site) await insert(tabId, await wanted(site));
  });

  chrome.storage.onChanged.addListener(async (changes, area) => {
    if (area !== "local") return;
    for (const [key, { oldValue, newValue }] of Object.entries(changes)) {
      const sheet = SHEETS.find((s) => key.startsWith(s.prefix));
      if (sheet) {
        const site = key.slice(sheet.prefix.length);
        const enabled = (await chrome.storage.local.get(sheet.setting))[sheet.setting] ?? true;
        for (const tab of await tabsOn(site)) {
          await remove(tab.id, oldValue, sheet.origin);
          if (enabled && newValue) await insert(tab.id, [{ ...sheet, css: newValue }]);
        }
      }
      const switched = SHEETS.find((s) => s.setting === key);
      if (switched) {
        for (const tab of await tabsOn(null)) {
          const css = (await chrome.storage.local.get(switched.prefix + siteKey(tab.url)))[switched.prefix + siteKey(tab.url)];
          if (newValue === false) await remove(tab.id, css, switched.origin);
          else if (css) await insert(tab.id, [{ ...switched, css }]);
        }
      }
    }
  });
}
