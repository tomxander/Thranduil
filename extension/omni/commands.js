// Address bar commands, as Search's AddressCommands.swift: a handful of words that mean "go here
// in the browser" rather than "search for this". Only the whole word runs on Return; from three
// letters, near matches are offered (prefix, then abbreviation, then one typo), never run.
// Chromium only hands an extension what is typed after its keyword, so in Tranduil they are
// typed after "> " (see the M2 rulings).

export const COMMANDS = [
  { id: "settings", title: "Settings", words: ["settings", "preferences"], run: { url: "chrome://settings" } },
  { id: "newtab", title: "New Tab", words: ["new tab"], run: { action: "newTab" } },
  { id: "private", title: "New Private Tab", words: ["new private tab", "private tab"],
    run: { action: "private" } },
  { id: "bookmarks", title: "Bookmarks", words: ["bookmarks"], run: { url: "chrome://bookmarks" } },
  { id: "history", title: "History", words: ["history"], run: { url: "chrome://history" } },
  { id: "downloads", title: "Downloads", words: ["downloads"], run: { url: "chrome://downloads" } },
  { id: "passwords", title: "Passwords", words: ["passwords"], run: { url: "chrome://password-manager" } },
  // Tranduil's own features, offered as Search offers its menu commands (never run as a word).
  { id: "reader", title: "Reading Mode", also: "reader view", run: { action: "reader" } },
  { id: "hide", title: "Hide Elements", also: "zapper", run: { action: "hide" } },
  { id: "style", title: "Edit Site Style", also: "boost css", run: { action: "style" } },
  { id: "capture", title: "Capture Page", also: "screenshot", run: { action: "capture" } },
  { id: "mute", title: "Mute Tab", also: "mute unmute", run: { action: "mute" } },
  { id: "tranduil", title: "Tranduil Settings", also: "blocker ads", run: { action: "options" } },
];

const clean = (text) => text.trim().toLowerCase().replace(/\s+/g, " ");

/** The command whose own word this is, or null. */
export function exact(text) {
  const needle = clean(text);
  return COMMANDS.find((c) => c.words?.includes(needle)) ?? null;
}

/** Every letter of needle in order in word, starting with its first letter (Search's Fuzzy). */
function abbreviates(needle, word) {
  if (needle[0] !== word[0]) return false;
  let i = 0;
  for (const ch of word) if (ch === needle[i]) i++;
  return i === needle.length;
}

/** Optimal string alignment distance, at most 1, as a typo. */
function nearly(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length] <= 1;
}

const names = (c) => [...(c.words ?? []), c.title.toLowerCase()];
const wordsOf = (c) => [...names(c), c.also ?? ""].join(" ").split(" ").filter(Boolean);

/** Up to four commands to offer for what is typed. */
export function suggest(text) {
  const needle = clean(text);
  if (needle.length < 3) return [];
  const asked = needle.split(" ");
  const tiers = [
    (c) => c.words?.includes(needle),
    (c) => names(c).some((n) => n.startsWith(needle) || n.split(" ").some((w) => w.startsWith(needle))),
    (c) => wordsOf(c).some((w) => abbreviates(needle, w)),
    (c) => names(c).some((n) => nearly(needle, n)),
    (c) => asked.every((a) => wordsOf(c).some((w) => w.startsWith(a))),
  ];
  const out = [];
  for (const tier of tiers) {
    for (const c of COMMANDS) if (!out.includes(c) && tier(c)) out.push(c);
  }
  return out.slice(0, 4);
}
