// "Hidden on this site": what Hide anything has taken off a site, each with Restore.
import { saveVeils, veilsFor } from "./store.js";

const params = new URLSearchParams(location.search);
const site = params.get("site");
const tabId = Number(params.get("tab"));
document.getElementById("title").textContent = `Hidden on ${site}`;

async function render() {
  const veils = await veilsFor(site);
  const list = document.getElementById("list");
  list.replaceChildren();
  document.getElementById("empty").hidden = veils.length > 0;
  document.getElementById("all").disabled = veils.length === 0;
  for (const veil of veils) {
    const row = document.createElement("div");
    row.className = "row";
    const text = document.createElement("span");
    text.className = "text";
    text.innerHTML = `<span class="label"></span><span class="hint"></span>`;
    text.querySelector(".label").textContent = veil.label;
    text.querySelector(".hint").textContent = veil.note ?? veil.selector;
    const restore = document.createElement("button");
    restore.textContent = "Restore";
    restore.addEventListener("click", async () => {
      await saveVeils(site, (await veilsFor(site)).filter((v) => v.selector !== veil.selector));
      render();
    });
    row.append(text, restore);
    list.append(row);
  }
}

document.getElementById("all").addEventListener("click", async () => {
  await saveVeils(site, []);
  render();
});
document.getElementById("pick").addEventListener("click", async () => {
  await chrome.tabs.sendMessage(tabId, { type: "veil-on", shapes: false }, { frameId: 0 });
  window.close();
});
chrome.storage.onChanged.addListener((changes) => { if (`hidden.${site}` in changes) render(); });
render();
