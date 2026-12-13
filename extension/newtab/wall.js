// The new-tab wall, as Search's Home background (HomeTheme.swift): off, a colour, a gradient
// between two colours, or your own picture. Search's paintings were removed on 27 Nov 2026.

/** Search's gradient presets: two colours and Search's angle. */
export const PRESETS = Object.freeze({
  Dusk: ["#E9B8A0", "#8E86B8", 150],
  Sea: ["#BFE0DC", "#5E8FA8", 160],
  Peach: ["#FBE0C8", "#F0A58F", 135],
  Mint: ["#DDF0DC", "#8FC7AA", 140],
  Mono: ["#F1EFEB", "#B9B5AE", 90],
});

/** Search measures angles from the right, clockwise (y down); CSS from the top, clockwise. */
export function cssAngle(searchAngle) {
  return (((searchAngle + 90) % 360) + 360) % 360;
}

const HEX = /^#[0-9a-f]{6}$/i;

/** The CSS background value for the page, or "" for the browser's plain page. */
export function background({ theme, colour, gradient, image }) {
  if (theme === "colour") return HEX.test(colour ?? "") ? colour : "";
  if (theme === "gradient") {
    const [a, b, angle] = gradient ?? [];
    if (!HEX.test(a ?? "") || !HEX.test(b ?? "") || typeof angle !== "number") return "";
    return `linear-gradient(${cssAngle(angle)}deg, ${a}, ${b})`;
  }
  if (theme === "image" && typeof image === "string" && image.startsWith("data:image/")) {
    return `url(${JSON.stringify(image)}) center / cover no-repeat`;
  }
  return "";
}
