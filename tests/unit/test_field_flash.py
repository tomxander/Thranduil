import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def test_the_docked_field_never_shows_in_the_column():
    # Tom, 17 Dec 2026: opening a new tab flashed a narrow pill over the green window button. It was
    # the address field, drawn for a frame in its docked place in the column (its popover escapes the
    # row's clip) before Zen marks it floating. Search has no docked field, so only the floating one
    # may ever be seen.
    css = (ROOT / "zen" / "tranduil-look.css").read_text(encoding="utf-8")
    rule = re.search(r':root\[zen-single-toolbar="true"\] #urlbar:not\(\[zen-floating-urlbar="true"\]\)\s*\{([^}]*)\}', css)
    assert rule, "no rule hides the field until it floats"
    assert "opacity: 0 !important" in rule.group(1)
    assert "pointer-events: none !important" in rule.group(1)
