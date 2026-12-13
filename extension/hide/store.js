// Where "Hide anything" and "Your own style for a site" keep their data, per site key:
//   hidden.<site>    the veils (see veil.js)
//   hidecss.<site>   the stylesheet they make, kept ready so a page reads one value at start
//   style.<site>     the site's own CSS, as typed
import { veilCss } from "./veil.js";

export async function veilsFor(site) {
  const key = `hidden.${site}`;
  return (await chrome.storage.local.get(key))[key] ?? [];
}

export async function saveVeils(site, veils) {
  if (veils.length) {
    await chrome.storage.local.set({ [`hidden.${site}`]: veils, [`hidecss.${site}`]: veilCss(veils) });
  } else {
    await chrome.storage.local.remove([`hidden.${site}`, `hidecss.${site}`]);
  }
}

export async function styleFor(site) {
  const key = `style.${site}`;
  return (await chrome.storage.local.get(key))[key] ?? "";
}

export async function saveStyle(site, css) {
  if (css.trim()) await chrome.storage.local.set({ [`style.${site}`]: css });
  else await chrome.storage.local.remove(`style.${site}`);
}
