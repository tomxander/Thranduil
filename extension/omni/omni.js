// Address bar commands, service-worker side: type ">" then a space in the address field, then a
// command (settings, history, downloads…). A whole command word runs on Return; anything else is
// searched for, as it would have been without the ">".
import { startCapture } from "../capture/capture.js";
import { openPanel, startPicker } from "../hide/hide.js";
import * as settings from "../lib/settings.js";
import { toggleReader } from "../reader/reader.js";
import { COMMANDS, exact, suggest } from "./commands.js";

const PREFIX = "tranduil:";
const escapeXml = (s) => s.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab;
}

/** Runs a command by id. */
export async function runCommand(id, disposition = "currentTab") {
  const command = COMMANDS.find((c) => c.id === id);
  if (!command) return false;
  const { url, action } = command.run;
  const tab = await activeTab();
  if (url) {
    if (disposition === "currentTab" && tab) await chrome.tabs.update(tab.id, { url });
    else await chrome.tabs.create({ url });
  } else if (action === "newTab") await chrome.tabs.create({});
  else if (action === "private") await chrome.windows.create({ incognito: true });
  else if (action === "options") await chrome.runtime.openOptionsPage();
  else if (!tab) return false;
  else if (action === "reader") await toggleReader(tab.id);
  else if (action === "hide") await startPicker(tab.id);
  else if (action === "style") await openPanel("styles/editor.html", tab, { width: 520, height: 420 });
  else if (action === "capture") await startCapture(tab.id);
  else if (action === "mute") await chrome.tabs.update(tab.id, { muted: !tab.mutedInfo?.muted });
  return true;
}

/** What Return does with what was typed after ">". */
export async function enter(text, disposition) {
  if (text.startsWith(PREFIX)) return runCommand(text.slice(PREFIX.length), disposition);
  const command = (await settings.get("commands")) ? exact(text) : null;
  if (command) return runCommand(command.id, disposition);
  const where = disposition === "currentTab" ? "CURRENT_TAB" : "NEW_TAB";
  await chrome.search.query({ text, disposition: where });
  return false;
}

export function watchOmnibox() {
  chrome.omnibox.setDefaultSuggestion({ description: "Tranduil command, or search for <match>%s</match>" });
  chrome.omnibox.onInputChanged.addListener(async (text, suggestions) => {
    if (!(await settings.get("commands"))) return suggestions([]);
    suggestions(suggest(text).map((c) => ({
      content: PREFIX + c.id,
      description: `<match>${escapeXml(c.title)}</match> <dim>${escapeXml(c.words?.[0] ?? c.also ?? "")}</dim>`,
    })));
  });
  chrome.omnibox.onInputEntered.addListener((text, disposition) => enter(text, disposition));
}
