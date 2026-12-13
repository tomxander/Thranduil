// Every setting of the built-in extension, with its first-launch value. Values follow Search
// (spec section 6, "Default"). Stored in chrome.storage.local as "setting.<key>", so the service
// worker can stop and start without losing anything.

function deepFreeze(value) {
  if (value && typeof value === "object") {
    for (const v of Object.values(value)) deepFreeze(v);
    Object.freeze(value);
  }
  return value;
}

export const DEFAULTS = deepFreeze({
  // Ad and tracker blocker, and the sites it's off for (subdomains included).
  "shield": true,
  "shield.paused": [],
  // Hide anything; "Move and resize with Hide Elements".
  "hiding": true,
  "hiding.shapes": false,
  // Your own style for a site.
  "styles": true,
  // Reading mode, and its look: "system", "light" or "dark".
  "reader": true,
  "reader.look": "system",
  // Tab search by name.
  "tabs.search": true,
  // Close tabs you leave alone, after this many hours: 0 (never), 12, 24, 168 or 720.
  "tabs.close.after": 0,
  // New-tab wall: "off", "colour", "gradient" or "image".
  "home.theme": "off",
  "home.colour": "#E8DFD0",
  "home.gradient": ["#E9B8A0", "#8E86B8", 150],
  // Darken pages that stay light.
  "pages.dusk": false,
  // Address bar commands.
  "commands": true,
  // Capture pages; copy captures only (don't save them to Downloads).
  "pages.capture": true,
  "pages.capture.copyOnly": false,
});

const PREFIX = "setting.";

function check(key) {
  if (!Object.hasOwn(DEFAULTS, key)) throw new Error(`unknown setting: ${key}`);
}

export async function get(key) {
  check(key);
  const stored = await chrome.storage.local.get(PREFIX + key);
  const value = Object.hasOwn(stored, PREFIX + key) ? stored[PREFIX + key] : DEFAULTS[key];
  return structuredClone(value);
}

export async function getAll() {
  const out = {};
  for (const key of Object.keys(DEFAULTS)) out[key] = await get(key);
  return out;
}

export async function set(key, value) {
  check(key);
  await chrome.storage.local.set({ [PREFIX + key]: value });
}

/** Calls fn(newValue) whenever key changes. */
export function onChange(key, fn) {
  check(key);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !Object.hasOwn(changes, PREFIX + key)) return;
    const change = changes[PREFIX + key];
    fn(Object.hasOwn(change, "newValue") ? change.newValue : structuredClone(DEFAULTS[key]));
  });
}
