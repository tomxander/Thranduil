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
