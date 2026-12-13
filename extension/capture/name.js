// Capture's file name and crop, as Search's SnapGeometry: "Capture 2026-12-13 at 09.05.07.png".
const two = (n) => String(n).padStart(2, "0");

export function captureName(date) {
  return `Capture ${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())} at ` +
    `${two(date.getHours())}.${two(date.getMinutes())}.${two(date.getSeconds())}.png`;
}

/** A rectangle in CSS pixels, as device pixels inside a width × height screenshot, or null. */
export function cropRect({ x, y, w, h }, ratio, width, height) {
  const left = Math.max(0, Math.round(x * ratio));
  const top = Math.max(0, Math.round(y * ratio));
  const right = Math.min(width, Math.round((x + w) * ratio));
  const bottom = Math.min(height, Math.round((y + h) * ratio));
  if (right <= left || bottom <= top) return null;
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/** Whether a capture is saved to Downloads: not with "Copy captures only", and never from a
 * private tab, whose captures would otherwise land in the normal Downloads list. */
export function savesFile(tab, copyOnly) {
  return !copyOnly && !tab.incognito;
}
