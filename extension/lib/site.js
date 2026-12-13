// Per-site keys, as Search keeps them: the host, lowercased, without a leading "www.".

/** The site a page belongs to, or null for pages that aren't on the web. */
export function siteKey(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  const host = u.hostname.toLowerCase();
  return host.startsWith("www.") ? host.slice(4) : host;
}

/** True when host is site or one of its subdomains. A single-label site (no dot) matches only
 * itself, as in Search. */
export function matchesSite(host, site) {
  return host === site || (site.includes(".") && host.endsWith("." + site));
}

const STORE = [
  ["chromewebstore.google.com", "/"],
  ["chrome.google.com", "/webstore"],
];

/** Chromium only lets extensions script http(s) pages, and never the Web Store. */
export function canScript(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return false;
  return !STORE.some(([host, path]) => u.hostname === host && u.pathname.startsWith(path));
}

/**
 * Sites as typed or pasted (a host, or a whole address) as site keys: lowercased, without www.,
 * duplicates and anything that isn't a web host dropped.
 */
export function cleanSites(list) {
  const out = [];
  for (const raw of list ?? []) {
    const text = String(raw).trim();
    if (!text || /\s/.test(text)) continue;
    const site = siteKey(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `http://${text}`);
    if (site && /^[a-z0-9.-]+$/.test(site) && !out.includes(site)) out.push(site);
  }
  return out;
}
