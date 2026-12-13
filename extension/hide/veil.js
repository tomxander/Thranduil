// What "Hide anything" stores and the CSS it becomes, ported from Search's Curtain.swift (the Veil
// model and Curtain.rule/shapeRule/css). Copyright (c) 2026 Office Commun, MIT License (see
// LICENSES/search.txt). The "office" names are kept: the lifted page scripts (veiling.js) read them.
//
// A veil is {selector, label, note?, date?, print?, family?, shape?}. With a print, the selector
// names a thing by where it sat; the page script marks the element that still matches the print
// with data-office-veiled, and only that is hidden.

const NOT = ":not(#office-veiled):not(#office-veiled):not(#office-veiled)";

export function rule(selector) {
  return `:is(${selector})${NOT} { display: none !important; }`;
}

const px = (v) => `${Math.round(v)}px`;

export function shapeRule(selector, shape) {
  const parts = [];
  const resized = shape.width != null || shape.height != null;
  const moved = shape.dx != null || shape.dy != null;
  if (resized) parts.push("box-sizing: border-box !important");
  if (shape.width != null) {
    parts.push(`width: ${px(shape.width)} !important`, "max-width: none !important",
      "min-width: 0 !important", "flex: none !important");
  }
  if (shape.height != null) {
    parts.push(`height: ${px(shape.height)} !important`, "max-height: none !important",
      "min-height: 0 !important");
  }
  if (moved) parts.push(`translate: ${px(shape.dx ?? 0)} ${px(shape.dy ?? 0)} !important`);
  return `:is(${selector})${NOT} { ${parts.join("; ")}; }`;
}

/** Search's key for a veil: FNV-1a (32-bit) over selector, newline, print; base 36. */
export function veilKey(veil) {
  let hash = 2166136261;
  for (const byte of new TextEncoder().encode(`${veil.selector}\n${veil.print ?? ""}`)) {
    hash = Math.imul(hash ^ byte, 16777619) >>> 0;
  }
  return "v" + hash.toString(36);
}

const hasPrint = (veil) => typeof veil.print === "string" && veil.print !== "";

export function veilRule(veil) {
  const one = (sel) => (veil.shape ? shapeRule(sel, veil.shape) : rule(sel));
  if (!hasPrint(veil)) return one(veil.selector);
  const key = veilKey(veil);
  // Escape "/" as Swift's JSONEncoder does, so no "*/" in a print ends the comment early.
  const json = JSON.stringify({ k: key, s: veil.selector, p: veil.print, f: veil.family ?? "" })
    .replaceAll("/", "\\/");
  return `/*office-guard ${json}*/\n` + one(`[data-office-veiled~="${key}"]`);
}

/** The stylesheet for a site's veils, leaving out one selector (shown while peeking). */
export function veilCss(veils, spared = null) {
  return veils.filter((v) => v.selector !== spared).map(veilRule).join("\n");
}

function done(shape) {
  const moved = shape.dx != null || shape.dy != null;
  const resized = shape.width != null || shape.height != null;
  return moved && resized ? "Moved and resized" : moved ? "Moved" : "Resized";
}

/**
 * The list with veil added, or null when nothing changes. A plain hide of a selector already
 * hidden changes nothing; a move or resize merges into the shape the selector already has.
 */
export function addVeil(list, veil) {
  const old = list.find((v) => v.selector === veil.selector);
  if (!veil.shape) {
    if (old) return null;
    return [...list, veil];
  }
  if (old && !old.shape) return null;
  const shape = {};
  for (const k of ["width", "height", "dx", "dy"]) {
    const v = veil.shape[k] ?? old?.shape?.[k];
    if (v != null) shape[k] = v;
  }
  const made = { ...veil, shape, label: `${done(shape)} · ${veil.label}` };
  return [...list.filter((v) => v.selector !== veil.selector), made];
}
