"""Search's motion curves as CSS and JavaScript easings for Tranduil's Zen layer.

Search's springs are SwiftUI springs (Design.swift:557-705): `spring(response:dampingFraction:)`,
where response is the period of the undamped spring. Firefox can't run a SwiftUI spring, but CSS
`linear()` can trace one: this computes the points, settled to within 0.1% of the way.

Search's space slide (SpaceSwipe.swift:1340-1406) is critically damped at 34 rad/s, set off at
half its own pace (the "kick"): what's left of the way at time t is (1 + 17t)e^(-34t).

Run: python scripts/zmotion.py   (prints the CSS custom properties tranduil-look.css carries)
"""
from __future__ import annotations

import math
import sys

# Design.swift: glide spring(response: 0.34, dampingFraction: 0.82); settle (0.30, 0.86).
GLIDE = (0.34, 0.82)
SETTLE = (0.30, 0.86)
SPACE_PULL, SPACE_KICK = 34.0, 0.5  # SpaceSwipe.swift: defaultPull, defaultKick
SPACE_DURATION = 0.25  # within a point of its place in a fifth of a second; 0.1% left at 0.25 s
POINTS = 32


def spring_progress(t: float, response: float, damping: float) -> float:
    """How far along an underdamped SwiftUI spring is at t seconds (0 to 1, may overshoot)."""
    w0 = 2 * math.pi / response
    if damping >= 1:
        return 1 - (1 + w0 * t) * math.exp(-w0 * t)
    wd = w0 * math.sqrt(1 - damping * damping)
    decay = math.exp(-damping * w0 * t)
    return 1 - decay * (math.cos(wd * t) + (damping * w0 / wd) * math.sin(wd * t))


def settle_time(response: float, damping: float, within: float = 0.001) -> float:
    """When the spring's envelope comes within `within` of the end, rounded up to 10 ms."""
    w0 = 2 * math.pi / response
    t = math.log(1 / within) / (min(damping, 1) * w0)
    return math.ceil(t * 100) / 100


def css_linear(response: float, damping: float, points: int = POINTS) -> tuple[float, str]:
    """(duration in seconds, a CSS linear() easing) for a SwiftUI spring."""
    duration = settle_time(response, damping)
    stops = []
    for i in range(points + 1):
        p = i / points
        v = 1.0 if i == points else spring_progress(p * duration, response, damping)
        stops.append(f"{v:.4f}".rstrip("0").rstrip(".") if v not in (0.0, 1.0) else str(int(v)))
    return duration, "linear(" + ", ".join(stops) + ")"


def space_left(t: float) -> float:
    """What's left of Search's space slide at t seconds (SpaceSwipe.offset, as a fraction)."""
    return (1 + SPACE_KICK * SPACE_PULL * t) * math.exp(-SPACE_PULL * t)


def space_ease_js(duration: float = SPACE_DURATION) -> str:
    """The space slide as a JavaScript easing for Motion, scaled to end exactly at 1."""
    end = 1 - space_left(duration)
    k = SPACE_KICK * SPACE_PULL
    return (f"(p) => p >= 1 ? 1 : (1 - (1 + {k:g} * p * {duration:g}) * Math.exp(-{SPACE_PULL:g} * p * {duration:g}))"
            f" / {end:.6f}")


def css_block() -> str:
    lines = []
    for name, (response, damping) in (("glide", GLIDE), ("settle", SETTLE)):
        duration, easing = css_linear(response, damping)
        lines.append(f"  --tr-{name}-duration: {int(round(duration * 1000))}ms;")
        lines.append(f"  --tr-{name}: {easing};")
    return "\n".join(lines)


def main() -> int:
    print(css_block())
    print(space_ease_js())
    return 0


if __name__ == "__main__":
    sys.exit(main())
