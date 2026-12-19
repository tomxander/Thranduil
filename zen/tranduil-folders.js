/* Tranduil: a pin folder's Delete keeps what it held, as Search's does.
 *
 * Search's folder menu ends with Delete Folder: what the folder held, its pins and subfolders,
 * moves up into the folder around it (or out to the pinned rows) and nothing closes. Delete Folder
 * and Pins closes them too, offered only while the folder holds a page and isn't a live folder
 * (BrowserPinFolders.swift:197-230, PinFolderViews.swift:247-251). Zen's Delete Folder closes every
 * tab inside, and its Unpack does what Search's Delete does, out to the top only. Here Zen's Delete
 * becomes Delete Folder and Pins, Unpack goes, and a Delete Folder of ours goes before it.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const MENU = "zenFolderActions";
  let folder = null;

  /** The folder's own items, its subfolders as one item each, its empty placeholder left out. */
  function contents(f) {
    return [...f.groupContainer.children].filter(el =>
      (el.isZenFolder || gBrowser.isTab(el) || el.hasAttribute?.("split-view-group")) && !el.hasAttribute("zen-empty-tab"));
  }

  /** Whether the folder or one inside it holds a page. */
  function holdsPages(f) {
    return f.allItemsRecursive.some(el => gBrowser.isTab(el) && !el.hasAttribute("zen-empty-tab"));
  }

  /** Search's Delete Folder: everything in it moves up a level, where the folder stood. */
  async function deleteKeeping(f) {
    const parent = f.group?.isZenFolder ? f.group : null;
    if (!parent) {
      // Out to the pinned rows: Zen's Unpack, which keeps every page.
      await f.unpackTabs();
      if (f.isConnected) {
        await f.delete();
      }
      return;
    }
    f.collapsed = false;
    for (const el of contents(f)) {
      gBrowser.moveTabBefore(el, f);
    }
    // Nothing but its placeholder left in it now.
    await f.delete();
  }

  function onShowing(event) {
    const menu = event.target;
    if (menu.id != MENU) {
      return;
    }
    // As Zen finds it: the folder whose heading was right-clicked.
    const target = menu.triggerNode ?? event.explicitOriginalTarget;
    folder = target?.closest?.("zen-folder") ?? null;
    const zenDelete = document.getElementById("context_zenFolderDelete");
    const unpack = document.getElementById("context_zenFolderUnpack");
    if (!zenDelete) {
      return;
    }
    let ours = document.getElementById("tranduil-folder-delete");
    if (!ours) {
      ours = document.createXULElement("menuitem");
      ours.id = "tranduil-folder-delete";
      ours.setAttribute("label", "Delete Folder");
      ours.addEventListener("command", () => folder && deleteKeeping(folder));
      zenDelete.before(ours);
    }
    zenDelete.removeAttribute("data-l10n-id");
    zenDelete.setAttribute("label", "Delete Folder and Pins");
    zenDelete.hidden = !folder || folder.isLiveFolder || !holdsPages(folder);
    if (unpack) {
      unpack.hidden = true;
    }
  }

  document.addEventListener("popupshowing", onShowing);
  window.TranduilFolders = { deleteKeeping };
  window.addEventListener("unload", () => document.removeEventListener("popupshowing", onShowing), { once: true });
})();
