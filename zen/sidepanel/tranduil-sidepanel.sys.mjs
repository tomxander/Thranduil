/* Tranduil: websites in the side panel. Claude or ChatGPT kept beside the page without an
 * extension: an ordinary page of the window's space, signed in where that space's tabs are, on the
 * side away from the column, as wide as you last left it. Its address is on the panel's own line,
 * since it stays beside every tab. Downloads can live there too (Settings › General › Open
 * Downloads).
 * As Search's SidePanel (SidePanel.swift; App.swift:1040-1070).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

/** The sites offered in View › Side Panel, as they are typed (SidePanel.swift:41-48). */
export const OFFERED = [
  { name: "Claude", url: "https://claude.ai/new" },
  { name: "ChatGPT", url: "https://chatgpt.com/" },
  { name: "Gemini", url: "https://gemini.google.com/app" },
  { name: "Perplexity", url: "https://www.perplexity.ai/" },
];

/** Its width, as you last left it, within reason; and where it starts. */
export const WIDTHS = [300, 640];
export const START = 380;

/** Only the web: never a file, a script or an extension's page. */
export function allowed(url) {
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(String(url ?? ""))?.[1]?.toLowerCase();
  return scheme === "https" || scheme === "http";
}

/** The panel's line: the host without www, and plain http said not secure (SidePanel.swift:854-857). */
export function hostLine(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch (e) {
    return "";
  }
  if (!allowed(parsed.href) || !parsed.hostname) {
    return "";
  }
  return parsed.hostname.replace(/^www\./, "") + (parsed.protocol === "http:" ? " (not secure)" : "");
}

/** A width kept within reason. */
export function keptWidth(width) {
  return Math.round(Math.min(Math.max(width, WIDTHS[0]), WIDTHS[1]));
}

/** As drawn: as you left it, or narrower in a window too narrow to keep 320 of page beside it. */
export function drawnWidth({ asked, across, column, gap }) {
  const left = across - column - gap * 2 - 320;
  return Math.max(240, Math.min(asked, left));
}
