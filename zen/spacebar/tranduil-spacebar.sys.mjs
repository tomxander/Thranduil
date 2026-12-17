/* Tranduil: the spaces at the column's foot, as Search draws them (Spaces.swift:1364-1900).
 *
 * Off (Search's default), one button stands for the space you're in: its icon in its colour on a
 * wash of that colour, and a click opens the space's menu (SpaceDot). With Settings › Spaces & Pins ›
 * One button per space, every space has a button beside the bookmarks, the one on screen on a wash
 * of its colour, the others grey; a click on the one you're in opens its menu, on another goes there
 * (SpaceButtons). Other spaces as dots draws the others as 4 px dots in their colour, 14 along the
 * row, their icon back under the pointer. A + after them makes a new space.
 *
 * The pure parts, so node can test them (tests/js/spacebar.test.mjs); tranduil-spacebar.js draws.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

/** What the foot shows: "dot", "buttons", or "none" (a private window, no spaces, or Spaces off).
 *  Spaces are off until turned on, as Search's (Browser.showsSpaces); two or more spaces already
 *  made count as on, so turning nothing on never hides them. */
export function footMode({ on, buttons, spaces, privateWindow }) {
  if (privateWindow || spaces < 1 || (!on && spaces < 2)) {
    return "none";
  }
  return buttons ? "buttons" : "dot";
}

/** How many buttons the row draws: one per space and the +, or none (SpaceButtons.slots). */
export function slots({ shown, spaces, plus = true }) {
  return shown && spaces > 0 ? spaces + (plus ? 1 : 0) : 0;
}

/** How much of the row a button takes along it: a dot's 14, a button's 26 (SpaceButton.slot). */
export function slotWidth({ dots, current }) {
  return dots && !current ? 14 : 26;
}

/** A space's own colour as CSS, the one Zen paints the frame from (ZenGradientGenerator's primary:
 *  the one marked primary, else the middle one); null for none, or for a custom colour, where Zen
 *  falls back to the system's accent. */
export function spaceColour(workspace) {
  const colours = workspace?.theme?.gradientColors ?? [];
  if (!colours.length) {
    return null;
  }
  const primary = colours.find(c => c.isPrimary) ?? colours[Math.floor(colours.length / 2)];
  const c = primary?.c;
  return Array.isArray(c) && c.length >= 3 ? `rgb(${c[0]}, ${c[1]}, ${c[2]})` : null;
}
