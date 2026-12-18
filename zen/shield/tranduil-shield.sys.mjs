/* Tranduil: the ad blocker (Search's Shield, Shield.swift), on unless turned off in Settings ›
 * Privacy, and off for the sites it breaks.
 *
 * Search compiles its list into WebKit's networking; Tranduil watches every request a page makes as
 * it is about to go, in the parent process, and cancels the third-party ones to a host on Search's
 * list before anything is sent. A site's own requests, and the page itself, are untouched. The
 * slots that are reliably an ad are hidden in the page (tranduil-shield-child.sys.mjs). The list
 * is Tranduil's own; nothing is downloaded.
 *
 *   tranduil.shield.on       true unless turned off
 *   tranduil.shield.paused   the sites it is off for, as a JSON list (Search's shield.paused)
 *   tranduil.shield.custom   your own filters on (Search's shield.custom), off unless turned on
 *   tranduil.shield.myFilters  your own filters' text (Search's shield.myFilters; tranduil-filters.sys.mjs)
 *   tranduil.shield.youtubeAsk  false turns off asking YouTube for videos with no ad schedule alone
 *                               (Search's shield.youtubeAsk; tranduil-youtube.sys.mjs)
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

import { unwanted, isPaused, normalizedHost, siteBlocked } from "chrome://browser/content/zen-styles/tranduil-shield-rules.sys.mjs";
import { parse, match, typeOf } from "chrome://browser/content/zen-styles/tranduil-filters.sys.mjs";
import { TranduilLists } from "chrome://browser/content/zen-styles/tranduil-lists.sys.mjs";
import { YT_HOSTS, youtubeAllowed } from "chrome://browser/content/zen-styles/tranduil-youtube.sys.mjs";

const ON = "tranduil.shield.on";
const PAUSED = "tranduil.shield.paused";
const CUSTOM = "tranduil.shield.custom";
const MINE = "tranduil.shield.myFilters";
const ASK = "tranduil.shield.youtubeAsk";
const CHILD = "resource://tranduil/tranduil-shield-child.sys.mjs";
const YOUTUBE_CHILD = "resource://tranduil/tranduil-youtube-child.sys.mjs";
const PARENT = "chrome://browser/content/zen-styles/tranduil-shield.sys.mjs";

let registered = false;
let on = true;
let paused = [];
let custom = null;

function read() {
  on = Services.prefs.getBoolPref(ON, true);
  try {
    const list = JSON.parse(Services.prefs.getStringPref(PAUSED, "[]"));
    paused = Array.isArray(list) ? list.filter(s => typeof s == "string") : [];
  } catch (e) {
    paused = [];
  }
  // Your own filters, then the lists you subscribe to (tranduil-lists.sys.mjs), read as one.
  custom = Services.prefs.getBoolPref(CUSTOM, false)
    ? parse(Services.prefs.getStringPref(MINE, "") + "\n" + TranduilLists.text()) : null;
  // The page side needs only the hiding rules, as plain data.
  Services.ppmm.sharedData.set("tranduil-shield", {
    on, paused, cosmetic: custom?.cosmetic ?? [], youtubeAsk: Services.prefs.getBoolPref(ASK, true),
  });
  Services.ppmm.sharedData.flush();
}

/** The site a request is made for: the top page of the tab it comes from. */
function topHost(channel) {
  try {
    return channel.loadInfo.browsingContext?.top?.currentURI?.host || null;
  } catch (e) {
    return null;
  }
}

function baseDomain(host) {
  try {
    return Services.eTLD.getBaseDomainFromHost(host);
  } catch (e) {
    return host;
  }
}

const observer = {
  observe(subject) {
    if (!on) {
      return;
    }
    let channel;
    try {
      channel = subject.QueryInterface(Ci.nsIHttpChannel);
    } catch (e) {
      return;
    }
    const loadInfo = channel.loadInfo;
    const context = loadInfo?.browsingContext;
    // Pages only: not the window, not an add-on, not the page itself.
    if (!context?.isContent || loadInfo.externalContentPolicyType == Ci.nsIContentPolicy.TYPE_DOCUMENT) {
      return;
    }
    let host;
    try {
      host = channel.URI.host;
    } catch (e) {
      return;
    }
    // Your own filters first: their exceptions let a request through, their blocks stop it, first
    // party or not, as the rule says.
    if (custom?.network.length) {
      const top = topHost(channel);
      const verdict = match(custom, {
        url: channel.URI.spec,
        type: typeOf(loadInfo.externalContentPolicyType, Ci),
        top,
        thirdParty: !top || baseDomain(top) != baseDomain(host),
      });
      if (verdict == "allow" || (verdict && top && isPaused(paused, top))) {
        return;
      }
      if (verdict == "block") {
        channel.cancel(Cr.NS_ERROR_ABORT);
        return;
      }
    }
    // A site's own ads that only that site's rules reach (YouTube's, SoundCloud's), first party or not.
    if (siteBlocked(host, channel.URI.pathQueryRef, topHost(channel)) && !isPaused(paused, topHost(channel) ?? "")) {
      channel.cancel(Cr.NS_ERROR_ABORT);
      return;
    }
    if (!unwanted(host)) {
      return;
    }
    // YouTube's blocker test, let through in YouTube's own frames (tranduil-youtube.sys.mjs).
    let frameHost = null;
    try {
      frameHost = context.currentURI?.host ?? null;
    } catch (e) {
      // A frame with no host.
    }
    if (youtubeAllowed(host, channel.URI.filePath, frameHost)) {
      return;
    }
    const top = topHost(channel);
    // Third parties only (WebKit's load-type third-party): a site's own requests are the site.
    if (!top || baseDomain(top) == baseDomain(host) || isPaused(paused, top)) {
      return;
    }
    channel.cancel(Cr.NS_ERROR_ABORT);
  },
};

export const TranduilShield = {
  get on() {
    return on;
  },

  /** How many of your filters are rules, and how many it skipped (Settings shows it). */
  get custom() {
    return custom ? { count: custom.count, skipped: custom.skipped } : null;
  },

  isPaused(host) {
    return isPaused(paused, host);
  },

  /** Off for a site, or back on (Shield.pause, resumeBlocking): resuming clears the site and any of
   *  its parents that cover it. */
  pause(host, off) {
    const site = normalizedHost(host);
    if (!site) {
      return;
    }
    let list = paused.filter(s => s != site);
    if (off) {
      list.push(site);
    } else {
      list = list.filter(s => !isPaused([s], site));
    }
    Services.prefs.setStringPref(PAUSED, JSON.stringify([...new Set(list)].sort()));
  },

  register() {
    if (registered) {
      return;
    }
    registered = true;
    const folder = Cc["@mozilla.org/chrome/chrome-registry;1"].getService(Ci.nsIChromeRegistry)
      .convertChromeURL(Services.io.newURI("chrome://browser/content/zen-styles/"));
    Services.io.getProtocolHandler("resource").QueryInterface(Ci.nsIResProtocolHandler)
      .setSubstitution("tranduil", folder);
    read();
    Services.prefs.addObserver(ON, read);
    Services.prefs.addObserver(PAUSED, read);
    Services.prefs.addObserver(CUSTOM, read);
    Services.prefs.addObserver(MINE, read);
    Services.prefs.addObserver(ASK, read);
    Services.obs.addObserver(read, TranduilLists.CHANGED);
    TranduilLists.start();
    Services.obs.addObserver(observer, "http-on-modify-request");
    try {
      ChromeUtils.registerWindowActor("TranduilShield", {
        parent: { esModuleURI: PARENT },
        child: { esModuleURI: CHILD, events: { DOMDocElementInserted: { capture: true } } },
        matches: ["http://*/*", "https://*/*"],
        messageManagerGroups: ["browsers"],
        // The page's process only ever answers whether its page wears the sheet.
        safeForUntrustedWebProcess: true,
      });
    } catch (e) {
      // Registered already.
    }
    try {
      ChromeUtils.registerWindowActor("TranduilYouTube", {
        parent: { esModuleURI: PARENT },
        child: { esModuleURI: YOUTUBE_CHILD, events: { DOMDocElementInserted: { capture: true } } },
        matches: YT_HOSTS.flatMap(h => [`http://${h}/*`, `https://${h}/*`]),
        allFrames: true,
        messageManagerGroups: ["browsers"],
        // The page's process only ever asks whether blocking is on for the tab's own site, which
        // this side reads from its own record of the tab, and says whether its script ran.
        safeForUntrustedWebProcess: true,
      });
    } catch (e) {
      // Registered already.
    }
  },
};

/** The window side: nothing to do but answer for the checks (Shield:Worn). */
export class TranduilShieldParent extends JSWindowActorParent {}

/** YouTube's side (tranduil-youtube-child.sys.mjs): whether blocking is on for the site the tab is
 *  on, for a YouTube player inside another site's page. */
export class TranduilYouTubeParent extends JSWindowActorParent {
  receiveMessage(message) {
    if (message.name != "YouTube:On") {
      return undefined;
    }
    let host = null;
    try {
      host = this.browsingContext.top?.currentWindowGlobal?.documentURI?.host ?? null;
    } catch (e) {
      // No host.
    }
    return on && !!host && !isPaused(paused, host);
  }
}
