// Content script, document start, after veiling.js (which defines window.__officeSheet,
// __officeGuard and __officeVeil). Puts the site's hidden-element rules and its own CSS in
// adopted stylesheets, which a page's Content-Security-Policy can't refuse, keeps them current as
// they change, and starts or stops the picker when the service worker asks.
(() => {
  if (window.__tranduilPage) return;
  window.__tranduilPage = true;

  let site = location.hostname.toLowerCase();
  if (site.startsWith("www.")) site = site.slice(4);
  const keys = [`hidecss.${site}`, `style.${site}`, "setting.hiding", "setting.styles"];

  async function apply() {
    const got = await chrome.storage.local.get(keys);
    const hiding = got["setting.hiding"] ?? true;
    const styles = got["setting.styles"] ?? true;
    const veil = hiding ? got[`hidecss.${site}`] ?? "" : "";
    window.__officeSheet("office-veil", veil);
    window.__officeGuard?.(veil);
    window.__officeSheet("office-style", styles ? got[`style.${site}`] ?? "" : "");
  }

  apply();
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && keys.some((k) => k in changes)) apply();
  });

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === "veil-on") window.__officeVeil?.on(msg.shapes);
    else if (msg?.type === "veil-off") window.__officeVeil?.off();
  });
})();
