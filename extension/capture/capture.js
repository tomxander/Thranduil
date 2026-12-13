// Capture a page as an image (Search's Snap): an area, an element or the whole page, copied to
// the clipboard and saved to Downloads (or only copied, with "Copy captures only"). The layer that
// asks is Search's own (overlay.js); the picture is Chromium's.
import * as settings from "../lib/settings.js";
import { canScript } from "../lib/site.js";
import { captureName, cropRect, savesFile } from "./name.js";

const MAX_HEIGHT = 30000;  // CSS px, as Search caps whole pages

async function blobToDataUrl(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${blob.type};base64,${btoa(bin)}`;
}

async function visible(tab, choice, ratio) {
  const url = await chrome.tabs.captureVisibleTab(tab.windowId, { format: "png" });
  const bitmap = await createImageBitmap(await (await fetch(url)).blob());
  const rect = cropRect(choice, ratio, bitmap.width, bitmap.height);
  if (!rect) return null;
  const canvas = new OffscreenCanvas(rect.w, rect.h);
  canvas.getContext("2d").drawImage(bitmap, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w, rect.h);
  return canvas.convertToBlob({ type: "image/png" });
}

async function whole(tab, choice) {
  const target = { tabId: tab.id };
  await chrome.debugger.attach(target, "1.3");
  try {
    const height = Math.min(choice.dh, MAX_HEIGHT);
    const { data } = await chrome.debugger.sendCommand(target, "Page.captureScreenshot", {
      format: "png", captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: choice.dw, height, scale: 1 },
    });
    return await (await fetch(`data:image/png;base64,${data}`)).blob();
  } finally {
    await chrome.debugger.detach(target).catch(() => {});
  }
}

/** Takes the picture for a choice from the overlay; answers {width, height, file} or {error}. */
export async function capture(tabId, choice) {
  const tab = await chrome.tabs.get(tabId);
  const [{ result: ratio }] = await chrome.scripting.executeScript(
    { target: { tabId, frameIds: [0] }, func: () => window.devicePixelRatio });
  const blob = choice.kind === "page" ? await whole(tab, choice) : await visible(tab, choice, ratio);
  if (!blob) return { error: "nothing there" };
  const dataUrl = await blobToDataUrl(blob);
  const bitmap = await createImageBitmap(blob);
  // Onto the clipboard, from the page the capture was asked in.
  await chrome.scripting.executeScript({
    target: { tabId, frameIds: [0] },
    func: async (url) => {
      try {
        const png = await (await fetch(url)).blob();
        await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
      } catch { /* no focus or no permission: the file still has it */ }
    },
    args: [dataUrl],
  }).catch(() => {});
  let file = null;
  if (savesFile(tab, await settings.get("pages.capture.copyOnly"))) {
    file = captureName(new Date());
    await chrome.downloads.download({ url: dataUrl, filename: file, conflictAction: "uniquify" });
  }
  return { width: bitmap.width, height: bitmap.height, file };
}

/** Raises the layer that asks what to capture, then captures it. */
export async function startCapture(tabId) {
  const tab = await chrome.tabs.get(tabId);
  if (!canScript(tab.url) || !(await settings.get("pages.capture"))) return { error: "off" };
  const target = { tabId, frameIds: [0] };
  await chrome.scripting.executeScript({ target, files: ["capture/overlay.js"] });
  const [{ result: choice }] = await chrome.scripting.executeScript({
    target, func: () => new Promise((answer) => window.__officeCapture.on(answer)),
  });
  if (!choice) return { error: "put away" };
  // Let the layer leave the screen before the picture is taken.
  await new Promise((r) => setTimeout(r, 120));
  return capture(tabId, choice);
}

export function watchCapture() {
  chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.create({ id: "capture", title: "Capture…", contexts: ["page"],
      documentUrlPatterns: ["http://*/*", "https://*/*"] });
  });
  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === "capture" && tab?.id) startCapture(tab.id);
  });
}
