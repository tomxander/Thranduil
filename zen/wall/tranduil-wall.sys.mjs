/* Tranduil: the wall behind a blank tab, as Search's HomeTheme (HomeTheme.swift). Off unless asked
 * for, in Settings › Themes: a solid colour, a gradient, or a picture of your own, blended toward the
 * plain ground by Intensity. Search's ten paintings and its stickers were taken out of Search on
 * 27 Nov 2026; their names, met in a setting, read as Off, as in Search.
 *
 * The pure parts, so node can test them (tests/js/wall.test.mjs); tranduil-wall.js puts the wall up.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

/** HomeTuning's defaults, the knobs Tranduil has. */
export const DEFAULT_TUNING = Object.freeze({
  intensity: 1,
  solid: "#E8DFD0",
  gradientA: "#E9B8A0",
  gradientB: "#8E86B8",
  angle: 150,
  // The blank tab's field over the wall (HomeTuning.fieldPosition, fieldSize, fieldClarity).
  fieldPosition: "centre",
  fieldSize: "medium",
  fieldClarity: 0,
});

const POSITIONS = ["centre", "upper"];
const SIZES = { small: 0.85, medium: 1, large: 1.25 };

/** One line of JSON, read as far as it goes: a knob that's missing or the wrong kind is the default. */
export function readTuning(text) {
  let raw = {};
  try {
    raw = JSON.parse(text || "{}") ?? {};
  } catch (e) {
    raw = {};
  }
  const out = { ...DEFAULT_TUNING };
  for (const [key, value] of Object.entries(DEFAULT_TUNING)) {
    if (typeof raw[key] == typeof value) {
      out[key] = raw[key];
    }
  }
  if (!POSITIONS.includes(out.fieldPosition)) {
    out.fieldPosition = DEFAULT_TUNING.fieldPosition;
  }
  if (!(out.fieldSize in SIZES)) {
    out.fieldSize = DEFAULT_TUNING.fieldSize;
  }
  out.fieldClarity = Math.min(1, Math.max(0, out.fieldClarity));
  return out;
}

/** The field over the wall: a quarter of the way down the page when upper, its size, and how much of
 *  the ground is left in its box (1 − 0.7 × transparency, ThemesPage.swift:104; Omnibox.swift:96-98). */
export function fieldLook(tuning) {
  return {
    upper: tuning.fieldPosition == "upper",
    scale: SIZES[tuning.fieldSize] ?? 1,
    ground: Math.round((1 - tuning.fieldClarity * 0.7) * 1000) / 1000,
  };
}

/** Which family a stored name is: "off", "solid", "gradient" or "image" (HomeTheme.family). */
export function family(name) {
  switch (name) {
    case "solid":
      return "solid";
    case "gradient":
      return "gradient";
    case "custom":
      return "image";
    default:
      return "off";
  }
}

/** "#RRGGBB" as 0...1 channels; anything else a mid grey (HomeBackground.channels). */
function channels(hex) {
  const digits = String(hex).replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(digits)) {
    return [0.53, 0.53, 0.53];
  }
  const n = parseInt(digits, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => v / 255);
}

/** A pigment for the light or dark look: the dark wall is the same pigment at 42% (Pen). */
export function pen(hex, dark) {
  const k = dark ? 0.42 : 1;
  const [r, g, b] = channels(hex).map(c => Math.round(c * k * 255));
  return `rgb(${r}, ${g}, ${b})`;
}

/** Search's angle runs from +x toward +y (down); CSS's from up, clockwise. */
export function cssAngle(degrees) {
  return (((degrees + 90) % 360) + 360) % 360;
}

/** The wall as CSS backgrounds for the light and dark looks, and how much of the plain ground lies
 *  over it (1 − Intensity); null when there is no wall. */
export function wallLayers(name, tuning, imageURL) {
  const t = { ...DEFAULT_TUNING, ...tuning };
  const veil = t.intensity >= 0.999 ? 0 : Math.min(1, 1 - Math.max(0, t.intensity));
  const both = (f) => ({ light: f(false), dark: f(true), veil });
  switch (family(name)) {
    case "solid":
      return both(dark => {
        const c = pen(t.solid, dark);
        return `linear-gradient(${c}, ${c})`;
      });
    case "gradient":
      return both(dark => `linear-gradient(${cssAngle(t.angle)}deg, ${pen(t.gradientA, dark)}, ${pen(t.gradientB, dark)})`);
    case "image":
      return imageURL ? both(() => `url("${imageURL}")`) : null;
    default:
      return null;
  }
}
