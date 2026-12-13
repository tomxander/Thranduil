// The tab search window (Alt+K). Return goes to the chosen tab; with nothing matching, the last
// row searches for what was typed in a new tab, so the page the search started from stays as it
// was. Escape, or leaving the window, closes it.
import { faviconUrl, findTabs, prettyUrl } from "./search.js";

const params = new URLSearchParams(location.search);
const currentId = Number(params.get("current"));
const box = document.getElementById("q");
const list = document.getElementById("list");
let rows = [];
let picked = 0;

function looksLikeAddress(text) {
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(text) || /^[^\s]+\.[a-z]{2,}(\/\S*)?$/i.test(text);
}

const incognito = await chrome.tabs.get(currentId).then((t) => t.incognito, () => false);

async function render() {
  const tabs = await chrome.tabs.query({});
  const q = box.value.trim();
  rows = findTabs(tabs, q, currentId, incognito).map((t) => ({ kind: "tab", tab: t }));
  if (q) rows.push({ kind: "open", text: q });
  picked = 0;
  list.replaceChildren(...rows.map((row, i) => {
    const li = document.createElement("li");
    li.className = i === picked ? "on" : "";
    const t = document.createElement("span");
    t.className = "t";
    const u = document.createElement("span");
    u.className = "u";
    if (row.kind === "tab") {
      const img = document.createElement("img");
      img.src = faviconUrl(row.tab.url);
      li.append(img);
      t.textContent = row.tab.title || prettyUrl(row.tab.url);
      u.textContent = prettyUrl(row.tab.url);
    } else {
      t.textContent = `Open “${row.text}”`;
    }
    li.append(t, u);
    li.addEventListener("click", () => go(i));
    return li;
  }));
}

function mark() {
  [...list.children].forEach((li, i) => { li.className = i === picked ? "on" : ""; });
}

async function go(i) {
  const row = rows[i];
  if (!row) return;
  if (row.kind === "tab") {
    await chrome.tabs.update(row.tab.id, { active: true });
    await chrome.windows.update(row.tab.windowId, { focused: true });
  } else if (looksLikeAddress(row.text)) {
    const url = /^[a-z][a-z0-9+.-]*:\/\//i.test(row.text) ? row.text : `https://${row.text}`;
    await chrome.tabs.create({ url });
  } else {
    await chrome.search.query({ text: row.text, disposition: "NEW_TAB" });
  }
  window.close();
}

box.addEventListener("input", render);
box.addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown" || (e.key === "k" && e.altKey)) {
    picked = Math.min(picked + 1, rows.length - 1);
    mark();
  } else if (e.key === "ArrowUp") {
    picked = Math.max(picked - 1, 0);
    mark();
  } else if (e.key === "Enter") {
    go(picked);
  } else if (e.key === "Escape") {
    window.close();
  } else {
    return;
  }
  e.preventDefault();
});
window.addEventListener("blur", () => { if (!params.has("stay")) window.close(); });
render();
