// "Edit site style…": the site's own CSS. Open pages change as you type (a quarter second after
// the last key), as in Search. CSS only; no script.
import { saveStyle, styleFor } from "../hide/store.js";

const site = new URLSearchParams(location.search).get("site");
const box = document.getElementById("css");
document.getElementById("title").textContent = `Style for ${site}`;
box.value = await styleFor(site);

let timer;
box.addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(() => saveStyle(site, box.value), 250);
});
document.getElementById("clear").addEventListener("click", async () => {
  box.value = "";
  await saveStyle(site, "");
});
document.getElementById("done").addEventListener("click", async () => {
  clearTimeout(timer);
  await saveStyle(site, box.value);
  window.close();
});
