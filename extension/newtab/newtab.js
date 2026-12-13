// The blank tab: the browser's own plain page, or the wall chosen in Settings (Home background).
import * as settings from "../lib/settings.js";
import { background } from "./wall.js";

async function paint() {
  const [theme, colour, gradient] = await Promise.all(
    ["home.theme", "home.colour", "home.gradient"].map((k) => settings.get(k)));
  const image = (await chrome.storage.local.get("home.image"))["home.image"] ?? null;
  document.body.style.background = background({ theme, colour, gradient, image });
}

paint();
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && Object.keys(changes).some((k) => k.startsWith("setting.home.") || k === "home.image")) {
    paint();
  }
});
