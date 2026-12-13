// Tranduil's Settings page. Every feature that starts off has a switch here (spec section 8).
// Labels follow Search's wording where Search has one.
import * as settings from "../lib/settings.js";
import { cleanSites } from "../lib/site.js";
import { PRESETS } from "../newtab/wall.js";

const SECTIONS = [
  ["Blocking", [
    { key: "shield", label: "Block ads and trackers",
      hint: "Stops companies that only track you, and YouTube's ads" },
    { key: "shield.paused", kind: "sites", label: "Sites it's off for",
      hint: "One per line. Includes subdomains. Open pages change when reloaded." },
  ]],
  ["Pages", [
    { key: "hiding", label: "Hide anything", hint: "Ctrl+Shift+H to pick, Ctrl+Shift+U to see what's hidden" },
    { key: "hiding.shapes", label: "Move and resize with Hide Elements" },
    { key: "styles", label: "Your own style for a site", hint: "CSS for every page of a site" },
    { key: "reader", label: "Reading mode", hint: "Alt+R" },
    { key: "reader.look", kind: "choice", label: "Reading mode look",
      choices: [["system", "Follow the window"], ["light", "Light"], ["dark", "Dark"]] },
    { key: "pages.dusk", label: "Darken pages that stay light",
      hint: "Only while Windows is in dark mode" },
    { key: "pages.capture", label: "Capture pages", hint: "An area, an element or the whole page, as an image" },
    { key: "pages.capture.copyOnly", label: "Copy captures only",
      hint: "Put captures on the clipboard without saving them to Downloads" },
  ]],
  ["Tabs", [
    { key: "tabs.search", label: "Search tabs by name", hint: "Alt+K" },
    { key: "tabs.close.after", kind: "choice", label: "Close tabs you leave alone",
      hint: "Pinned, grouped and playing tabs stay. Ctrl+Shift+T brings one back",
      choices: [[0, "Never"], [12, "After 12 hours"], [24, "After a day"], [168, "After a week"],
                [720, "After a month"]] },
    { key: "commands", label: "Address bar commands",
      hint: "Type > then a space, then settings, history, downloads…" },
  ]],
  ["New tab", [
    { key: "home.theme", kind: "choice", label: "Home background",
      hint: "Paint the blank tab: a colour, a gradient or your own picture",
      choices: [["off", "Off"], ["colour", "Colour"], ["gradient", "Gradient"], ["image", "Picture"]] },
    { key: "home.colour", kind: "colour", label: "Colour" },
    { key: "home.gradient", kind: "gradient", label: "Gradient" },
    { key: "home.image", kind: "image", label: "Picture", hint: "Kept in Tranduil; never uploaded" },
  ]],
];

function row(item, value) {
  const el = document.createElement("label");
  el.className = "row";
  const text = document.createElement("span");
  text.className = "text";
  text.innerHTML = `<span class="label"></span><span class="hint"></span>`;
  text.querySelector(".label").textContent = item.label;
  text.querySelector(".hint").textContent = item.hint ?? "";
  let input;
  if (item.kind === "choice") {
    input = document.createElement("select");
    for (const [v, name] of item.choices) {
      const opt = new Option(name, String(v));
      opt.selected = v === value;
      input.append(opt);
    }
    input.addEventListener("change", () => {
      const pick = item.choices.find(([v]) => String(v) === input.value)[0];
      settings.set(item.key, pick);
    });
    el.append(text, input);
  } else if (item.kind === "colour") {
    input = document.createElement("input");
    input.type = "color";
    input.value = value;
    input.addEventListener("change", () => settings.set(item.key, input.value.toUpperCase()));
    el.append(text, input);
  } else if (item.kind === "gradient") {
    input = document.createElement("select");
    for (const [name, preset] of Object.entries(PRESETS)) {
      const opt = new Option(name, name);
      opt.selected = JSON.stringify(preset) === JSON.stringify(value);
      input.append(opt);
    }
    input.addEventListener("change", () => settings.set(item.key, PRESETS[input.value]));
    el.append(text, input);
  } else if (item.kind === "image") {
    input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.addEventListener("change", () => {
      const file = input.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => chrome.storage.local.set({ "home.image": reader.result });
      reader.readAsDataURL(file);
    });
    el.append(text, input);
  } else if (item.kind === "sites") {
    input = document.createElement("textarea");
    input.value = value.join("\n");
    input.addEventListener("change", () => {
      const sites = cleanSites(input.value.split(/\s+/));
      input.value = sites.join("\n");  // show what was kept: a pasted address becomes its site
      settings.set(item.key, sites);
    });
    el.style.flexDirection = "column";
    el.style.alignItems = "stretch";
    el.append(text, input);
  } else {
    input = document.createElement("input");
    input.type = "checkbox";
    input.checked = value;
    input.addEventListener("change", () => settings.set(item.key, input.checked));
    el.append(text, input);
  }
  input.dataset.key = item.key;
  return el;
}

const values = await settings.getAll();
const root = document.getElementById("sections");
for (const [title, items] of SECTIONS) {
  const h = document.createElement("h2");
  h.textContent = title;
  root.append(h);
  for (const item of items) root.append(row(item, values[item.key]));
}

// Show the wall's own controls only for the wall chosen.
function showWall(theme) {
  for (const [kind, key] of [["colour", "home.colour"], ["gradient", "home.gradient"], ["image", "home.image"]]) {
    document.querySelector(`[data-key="${key}"]`).closest(".row").hidden = theme !== kind;
  }
}
showWall(values["home.theme"]);
document.querySelector('[data-key="home.theme"]').addEventListener("change", (e) => showWall(e.target.value));
