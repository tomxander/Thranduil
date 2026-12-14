"""Writes every Tranduil patch in patches/tranduil/ from the Chromium version upstream is pinned to.

On a Chromium update, run this instead of rebasing patches by hand:
  python scripts/make_patches.py
It fails loudly if an edit's anchor has moved, if a patch comes out empty, or if the input is
already branded (meaning it was read from a tree Tranduil's patches had already touched).
version.patch is not here: prepare_tree.py makes it at build time.
"""
from __future__ import annotations

import difflib
import json
import sys
from pathlib import Path

import edits
import pristine
import rebrand

ROOT = Path(__file__).resolve().parents[1]

# In patches/series order: a patch that edits a file another patch also edits is diffed against
# the file as the earlier patches leave it.
PATCHES = {
    "branding.patch": {
        "chrome/app/chromium_strings.grd": lambda t, ids: rebrand.rebrand_strings(t),
        "chrome/app/settings_chromium_strings.grdp": lambda t, ids: rebrand.rebrand_strings(t),
        "chrome/app/theme/chromium/BRANDING": lambda t, ids: rebrand.rebrand_branding(t),
        "chrome/install_static/chromium_install_modes.h": lambda t, ids: rebrand.rebrand_install_modes(t, ids),
    },
    "coexist.patch": {
        "chrome/installer/util/shell_util.cc": lambda t, ids: edits.coexist_shell_util(t),
        "chrome/installer/setup/uninstall.cc": lambda t, ids: edits.coexist_uninstall(t),
    },
    "crlset.patch": {
        "chrome/browser/component_updater/registration.cc": lambda t, ids: edits.crlset_registration(t),
        "components/update_client/update_checker.cc": lambda t, ids: edits.crlset_update_checker(t),
    },
    "update-launch.patch": {
        "chrome/browser/chrome_browser_main_win.cc": lambda t, ids: edits.update_launch_main_win(t),
        "chrome/installer/mini_installer/chrome.release": lambda t, ids: edits.update_launch_release(t),
    },
    "extension.patch": {
        "chrome/browser/extensions/component_loader.cc": lambda t, ids: edits.extension_component_loader(t),
        "chrome/installer/mini_installer/chrome.release":
            lambda t, ids: edits.extension_release(t, extension_dirs(ROOT / "extension")),
    },
    "window.patch": {
        "chrome/browser/ui/tabs/tab_strip_prefs.cc": lambda t, ids: edits.window_vertical_default(t),
        "chrome/browser/ui/accelerator_table.cc": lambda t, ids: edits.window_side_top_key(t),
        "chrome/browser/ui/views/toolbar/toolbar_view.cc": lambda t, ids: edits.window_one_field(t),
        "chrome/browser/ui/tabs/features.cc": lambda t, ids: edits.window_back_to_opener(t),
        "chrome/browser/ui/views/tabs/tab/tab_icon.cc": lambda t, ids: edits.window_pin_letter_cc(t),
        "chrome/browser/ui/views/tabs/tab/tab_icon.h": lambda t, ids: edits.window_pin_letter_h(t),
    },
    "look.patch": {
        "chrome/browser/ui/views/frame/layout/browser_view_tabbed_layout_impl.cc":
            lambda t, ids: edits.look_card_layout(t),
        "chrome/browser/ui/views/frame/shadow_overlay_view.cc": lambda t, ids: edits.look_card_shadow(t),
        "chrome/browser/ui/color/chrome_color_mixers.cc": lambda t, ids: edits.look_greys(t),
        "chrome/browser/ui/layout_constants.cc": lambda t, ids: edits.look_rows_constants(t),
        "chrome/browser/ui/views/tabs/common/tab_view_vertical_layout.cc": lambda t, ids: edits.look_rows_close(t),
        "chrome/browser/ui/views/tabs/common/vertical_tab_style_views.cc": lambda t, ids: edits.look_rows_fill(t),
        "content/public/browser/web_contents_delegate.h": lambda t, ids: edits.swipe_delegate_h(t),
        "content/public/browser/web_contents_delegate.cc": lambda t, ids: edits.swipe_delegate_cc(t),
        "content/browser/web_contents/aura/gesture_nav_simple.cc": lambda t, ids: edits.swipe_gesture(t),
        "chrome/browser/ui/browser_web_contents_delegate/browser_web_contents_delegate.h":
            lambda t, ids: edits.swipe_browser_h(t),
        "chrome/browser/ui/browser_web_contents_delegate/browser_web_contents_delegate.cc":
            lambda t, ids: edits.swipe_browser_cc(t),
    },
}


def extension_dirs(root: Path) -> list[str]:
    """The extension's folders, relative and with backslashes ("" for the top), as the installer
    lists them. Its tests and the caches Chromium writes into an unpacked extension stay out."""
    out = [""]
    for d in sorted(p for p in root.rglob("*") if p.is_dir()):
        rel = d.relative_to(root)
        if rel.parts[0] in ("test", "_metadata"):
            continue
        out.append("\\".join(rel.parts))
    return out


def make_all(version: str, ucw: Path, ids: dict, fetch=pristine.fetch_googlesource) -> dict[str, str]:
    rels = [rel for files in PATCHES.values() for rel in files]
    texts = pristine.post_upstream(version, rels, ucw, fetch=fetch)
    for rel, text in texts.items():
        if "Tranduil" in text:
            raise ValueError(f"{rel} already mentions Tranduil: read from a tree our patches touched?")
    made = {}
    for name, files in PATCHES.items():
        out = []
        for rel, edit in files.items():
            old = texts[rel]
            texts[rel] = edit(old, ids)
            out.extend(difflib.unified_diff(old.splitlines(True), texts[rel].splitlines(True),
                                            f"a/{rel}", f"b/{rel}"))
        if not out:
            raise ValueError(f"{name} came out empty")
        made[name] = "".join(out)
    return made


def main() -> int:
    ucw = ROOT / "upstream" / "ucw"
    version = (ucw / "ungoogled-chromium" / "chromium_version.txt").read_text().strip()
    ids = json.loads((ROOT / "branding" / "install_modes.json").read_text())
    for name, text in make_all(version, ucw, ids).items():
        (ROOT / "patches" / "tranduil" / name).write_text(text, encoding="utf-8", newline="\n")
        print(f"wrote patches/tranduil/{name} ({text.count(chr(10))} lines)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
