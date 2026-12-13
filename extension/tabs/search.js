// Tab search by name, as Search's ⌘K (Browser.swift, openPages): a plain, case-insensitive
// substring of a tab's title or address, most recently used first; six with nothing typed, three
// once something is. The current tab and blank tabs are never offered.

export function prettyUrl(url) {
  return (url ?? "").replace(/^[a-z-]+:\/\//i, "").replace(/^www\./i, "");
}

function blank(url) {
  return !url || url === "about:blank" || url.startsWith("chrome://newtab") ||
    /^chrome-extension:\/\/[^/]+\/newtab\//.test(url);
}

/** Tabs matching query. Private tabs are found only from a private window, normal ones only from
 * a normal one: the extension sees both kinds, and neither may show up in the other. */
export function findTabs(tabs, query, currentId, incognito = false) {
  const q = query.trim().toLowerCase();
  return tabs
    .filter((t) => t.id !== currentId && !blank(t.url) && !!t.incognito === !!incognito)
    .filter((t) => !q || (t.title ?? "").toLowerCase().includes(q) || prettyUrl(t.url).toLowerCase().includes(q))
    .sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0))
    .slice(0, q ? 3 : 6);
}

/** A page's icon from the browser's own favicon cache: nothing is fetched from the site. */
export function faviconUrl(pageUrl) {
  return chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(pageUrl)}&size=16`);
}
