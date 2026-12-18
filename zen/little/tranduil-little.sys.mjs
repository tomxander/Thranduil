/* Tranduil: the small window a link from another app opens in (Zen's Little Window) takes its own
 * keys, as Search's does: Ctrl+O keeps it, its page moving into the main window's tabs in the space
 * on screen, and Escape closes it, a link's way out, unless the page used Escape for itself.
 * Ctrl+W already closes it with its tab. In the main window Ctrl+O stays Open File.
 * As Search's LittleWindow.take (Little.swift:445-548).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

/** "keep", "close" or null for a key in the small window. */
export function littleKey({ key, ctrlKey, altKey, shiftKey, metaKey, defaultPrevented, tabs }) {
  if (ctrlKey && !altKey && !shiftKey && !metaKey && String(key).toLowerCase() == "o") {
    return "keep";
  }
  if (key == "Escape" && !ctrlKey && !altKey && !shiftKey && !metaKey && !defaultPrevented && tabs <= 1) {
    return "close";
  }
  return null;
}
