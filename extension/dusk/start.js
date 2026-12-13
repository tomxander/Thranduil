// Content script, document start, every frame, after dusk.js. Starts Search's Dusk at once, so a
// light page is darkened before it is drawn, with what this browser already knows of the site
// following a moment later. Dusk only darkens while the window is dark (prefers-color-scheme),
// and leaves Google Docs alone, as Search does.
(() => {
  if (window.__tranduilDuskStarted || typeof window.__tranduilDusk !== "function") return;
  window.__tranduilDuskStarted = true;
  const host = location.hostname.toLowerCase().replace(/^www\./, "");
  if (host === "docs.google.com") return;
  const base = { on: true, host, mode: "colours", filter: true, choice: null, known: null };
  window.__tranduilDusk(base);
  chrome.storage.local.get(["dusk.sites", "dusk.seen"]).then((got) => {
    const choice = got["dusk.sites"]?.[host];
    const known = got["dusk.seen"]?.[host];
    if (choice === undefined && known === undefined) return;
    window.__officeDusk?.update({ ...base, choice: choice ?? null, known: known ?? null });
  });
})();
