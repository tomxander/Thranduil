/* Tranduil: YouTube's ads, the page's side (see tranduil-youtube.sys.mjs). In every frame on one of
 * YouTube's hosts, as the document starts: Search's page script runs in the page's own world before
 * any of the page's, and an ad that plays all the same goes by muted, its sound put back the moment
 * it is over. Both only while the ad blocker is on and not off for the site the tab is on; YouTube's
 * settings menu stops at its end either way (YouTubeMenus).
 *
 * The script is compiled once in the page's process and run with executeInGlobal, as Firefox runs an
 * add-on's main-world script, so the page's CSP doesn't apply to it; until it is compiled the page's
 * parser waits for it (document.blockParsing), so it is always first.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

import { YT_HOSTS, ASK_PARAMS, MENUS_CSS, pageSource } from "resource://tranduil/tranduil-youtube.sys.mjs";
import { isPaused } from "resource://tranduil/tranduil-shield-rules.sys.mjs";

/** The compiled page script, by whether it asks: a promise, with .script once it is ready. */
const compiled = new Map();

function compile(ask) {
  let promise = compiled.get(ask);
  if (!promise) {
    promise = ChromeUtils.compileScript(
      "data:text/javascript;charset=utf-8," + encodeURIComponent(pageSource({ ask })),
      { filename: "<anonymous code>" });
    promise.then(script => {
      promise.script = script;
    }, () => {});
    compiled.set(ask, promise);
  }
  return promise;
}

export class TranduilYouTubeChild extends JSWindowActorChild {
  #ran = false;

  receiveMessage(message) {
    // Whether the page script ran in this frame: for checks, nothing else.
    return message.name == "YouTube:Ran" ? this.#ran : undefined;
  }

  handleEvent(event) {
    const doc = this.document;
    if (event.type != "DOMDocElementInserted" || event.target != doc) {
      return;
    }
    const win = this.contentWindow;
    const host = win?.location?.hostname;
    if (!host || !YT_HOSTS.includes(host)) {
      return;
    }
    try {
      win.windowUtils.loadSheetUsingURIString("data:text/css;charset=utf-8," + encodeURIComponent(MENUS_CSS),
        Ci.nsIDOMWindowUtils.AUTHOR_SHEET);
    } catch (e) {
      // The document went first.
    }
    const shared = Services.cpmm.sharedData.get("tranduil-shield");
    if (!shared?.on) {
      return;
    }
    const ask = shared.youtubeAsk === false ? null : ASK_PARAMS;
    const run = script => {
      if (!script || win.closed || win.document != doc) {
        return;
      }
      try {
        script.executeInGlobal(win);
        this.#ran = true;
      } catch (e) {
        // The page went before its script could run.
      }
      this.#mute(doc);
    };
    // The tab's own page: off for its site or not is known here. A player inside another site's
    // page: the window side says, from the tab's own address.
    const top = this.browsingContext == this.browsingContext.top;
    if (top) {
      if (isPaused(shared.paused, host)) {
        return;
      }
      const ready = compile(ask);
      if (ready.script) {
        run(ready.script);
        return;
      }
      doc.blockParsing(ready.then(run, () => {}), { blockScriptCreated: false });
      return;
    }
    const decided = this.sendQuery("YouTube:On").then(on => on ? compile(ask).then(run) : null)
      .catch(() => {});
    doc.blockParsing(decided, { blockScriptCreated: false });
  }

  /** While YouTube's player says ad-showing, its video is muted; its sound comes back as it was. */
  #mute(doc) {
    const held = new WeakMap();
    const look = event => {
      const video = event.target;
      if (video?.localName != "video" || typeof video.closest != "function") {
        return;
      }
      const player = video.closest(".html5-video-player");
      const ad = !!player && player.classList.contains("ad-showing");
      const was = held.get(video);
      try {
        if (ad) {
          if (!was) {
            held.set(video, { muted: video.muted });
            video.muted = true;
          }
        } else if (was) {
          held.delete(video);
          video.muted = was.muted;
        }
      } catch (e) {
        // The video went.
      }
    };
    for (const type of ["playing", "timeupdate", "durationchange", "emptied"]) {
      doc.addEventListener(type, look, true);
    }
  }
}
