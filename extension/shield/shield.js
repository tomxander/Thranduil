// The blocker at run time: turns the static ruleset on or off, keeps one allow rule per paused
// site, and registers the hiding CSS and page scripts with paused sites left out. Everything it
// needs is in storage, so it can run again from scratch whenever the worker starts.
import * as settings from "../lib/settings.js";
import { contentScripts, pausedRules } from "./rules.js";

const PAUSED_IDS = [1000, 2000];  // dynamic rule ids this module owns

let queue = Promise.resolve();

/** Brings Chromium's rules and scripts in line with the settings. Calls are run one at a time. */
export function applyShield() {
  queue = queue.then(apply, apply);
  return queue;
}

async function apply() {
  const on = await settings.get("shield");
  const paused = await settings.get("shield.paused");
  const dnr = chrome.declarativeNetRequest;
  await dnr.updateEnabledRulesets(on ? { enableRulesetIds: ["shield"] } : { disableRulesetIds: ["shield"] });
  const old = (await dnr.getDynamicRules()).map((r) => r.id)
    .filter((id) => id >= PAUSED_IDS[0] && id < PAUSED_IDS[1]);
  await dnr.updateDynamicRules({ removeRuleIds: old, addRules: on ? pausedRules(paused, PAUSED_IDS[0]) : [] });

  const ids = contentScripts([]).map((s) => s.id);
  const registered = (await chrome.scripting.getRegisteredContentScripts({ ids })).map((s) => s.id);
  if (registered.length) await chrome.scripting.unregisterContentScripts({ ids: registered });
  if (on) {
    const scripts = contentScripts(paused).map((s) => {
      if (!s.excludeMatches.length) {
        const { excludeMatches, ...rest } = s;
        return rest;
      }
      return s;
    });
    await chrome.scripting.registerContentScripts(scripts);
  }
  self.shieldApplied = true;
}

export function watchShield() {
  settings.onChange("shield", applyShield);
  settings.onChange("shield.paused", applyShield);
}
