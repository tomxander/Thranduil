/* Tranduil: Settings › Passwords › Ask for Windows Hello before filling, as Search's Ask for Touch ID
 * before filling (Vault.FillProof, Vault.swift:384-430). Off unless turned on. A saved password picked
 * from the list under a sign-in box goes into the page only once the PC's owner has said so: Windows
 * Hello, or the PIN or password where there is no Hello. Firefox's own page-load filling is off while
 * this is on, so every fill is a pick, and every pick passes through here (an edit to Firefox's
 * LoginManagerParent, scripts/zapply.py).
 *
 * One yes holds a minute, Chrome's minute as Search's: for that site alone (its registrable domain),
 * and for private tabs or ordinary ones, whichever it was said in, never both. It ends early when the
 * PC sleeps. A second pick while the question is up fills nothing. If Windows can't ask (no sign-in
 * set up at all), there is nothing to prove and it fills, as Search's nothingToProve.
 *
 * The pure part (fillKey, fresh) is node-tested: tests/js/fillproof.test.mjs.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

export const GRACE = 60 * 1000;
const PREF = "tranduil.passwords.askBeforeFill";

/** What a yes covers: the site's registrable domain, in private tabs or ordinary ones. */
export function fillKey(site, privately) {
  return (privately ? "private " : "") + site;
}

/** Whether a yes for this key still holds at `now`. */
export function fresh(proven, key, now) {
  const at = proven.get(key);
  return at != null && now - at >= 0 && now - at < GRACE;
}

const proven = new Map();
let asking = false;
let watching = false;

function site(host) {
  try {
    return Services.eTLD.getBaseDomainFromHost(host);
  } catch (e) {
    return host;
  }
}

function watch() {
  if (watching) {
    return;
  }
  watching = true;
  // Asleep, every yes is forgotten (Search: the screens sleep or lock).
  Services.obs.addObserver(() => proven.clear(), "sleep_notification");
}

export const TranduilFillProof = {
  get on() {
    return Services.prefs.getBoolPref(PREF, false);
  },

  /** Whether the login picked in this frame may go into it now; asks first when it has to. */
  async allow(browsingContext) {
    if (!this.on) {
      return true;
    }
    watch();
    const page = browsingContext?.top?.currentWindowGlobal?.documentURI;
    let host = "";
    try {
      host = page?.host ?? "";
    } catch (e) {}
    if (!host) {
      return false;
    }
    const key = fillKey(site(host), !!browsingContext.usePrivateBrowsing);
    if (fresh(proven, key, Date.now())) {
      return true;
    }
    if (asking) {
      return false;
    }
    const { OSKeyStore } = ChromeUtils.importESModule("resource://gre/modules/OSKeyStore.sys.mjs");
    if (!OSKeyStore.canReauth()) {
      return true;
    }
    asking = true;
    let yes = false;
    try {
      const window = browsingContext.top.embedderElement?.ownerGlobal ?? null;
      yes = (await OSKeyStore.ensureLoggedIn(`fill your password on ${site(host)}`, "Tranduil", window, false)).authenticated;
    } catch (e) {
      // Cancelled: Windows says so with an error.
      yes = false;
    } finally {
      asking = false;
    }
    if (!yes) {
      return false;
    }
    proven.set(key, Date.now());
    // Asking can take a while: still the page it was picked on.
    let now = "";
    try {
      now = browsingContext.top?.currentWindowGlobal?.documentURI?.host ?? "";
    } catch (e) {}
    return now == host;
  },
};
