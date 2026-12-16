import re
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

import workdir
import zapply  # noqa: E402
from zedits import FieldNotFound  # noqa: E402


def zen_tree(tmp_path: Path) -> Path:
    z = tmp_path / "zen"
    (z / "prefs" / "zen").mkdir(parents=True)
    (z / "prefs" / "zen" / "theme.yaml").write_text(
        "# MPL header\n\n"
        "- name: zen.theme.acrylic-urlbar\n  value: true\n  cpptype: bool\n  mirror: once\n\n"
        "- name: zen.theme.border-radius\n  value: -1\n", encoding="utf-8")
    (z / "src" / "zen" / "common").mkdir(parents=True)
    (z / "src" / "zen" / "common" / "jar.inc.mn").write_text(
        "        content/browser/zen-styles/zen-browser-ui.css                           "
        "(../../zen/common/styles/zen-browser-ui.css)\n", encoding="utf-8")
    (z / "src" / "browser" / "base" / "content").mkdir(parents=True)
    (z / "src" / "browser" / "base" / "content" / "zen-assets.inc.xhtml").write_text(
        '<link rel="stylesheet" type="text/css" href="chrome://browser/content/zen-styles/zen-browser-ui.css" />\n',
        encoding="utf-8")
    return z


def test_existing_pref_value_changes_in_place(tmp_path):
    z = zen_tree(tmp_path)
    zapply.set_prefs(z, {"zen.theme.acrylic-urlbar": False, "zen.theme.border-radius": 16})
    text = (z / "prefs" / "zen" / "theme.yaml").read_text(encoding="utf-8")
    assert "- name: zen.theme.acrylic-urlbar\n  value: false\n  cpptype: bool\n  mirror: once" in text
    assert "- name: zen.theme.border-radius\n  value: 16\n" in text
    assert not (z / "prefs" / "tranduil").exists()


def test_new_pref_goes_to_tranduil_yaml_once(tmp_path):
    z = zen_tree(tmp_path)
    prefs = {"identity.fxaccounts.enabled": False, "app.update.url": "https://x/update.xml"}
    zapply.set_prefs(z, prefs)
    zapply.set_prefs(z, prefs)  # applying twice changes nothing: the file is regenerated whole
    text = (z / "prefs" / "tranduil" / "tranduil.yaml").read_text(encoding="utf-8")
    assert text.count("- name: identity.fxaccounts.enabled\n  value: false\n") == 1
    assert '- name: app.update.url\n  value: "https://x/update.xml"\n' in text


def test_locked_prefs_say_so(tmp_path):
    z = zen_tree(tmp_path)
    zapply.set_prefs(z, {"toolkit.telemetry.enabled": zapply.Locked(False)})
    text = (z / "prefs" / "tranduil" / "tranduil.yaml").read_text(encoding="utf-8")
    assert "- name: toolkit.telemetry.enabled\n  value: false\n  locked: true\n" in text


def test_a_pref_defined_twice_in_zen_is_refused(tmp_path):
    z = zen_tree(tmp_path)
    (z / "prefs" / "zen" / "other.yaml").write_text("- name: zen.theme.border-radius\n  value: 4\n",
                                                    encoding="utf-8")
    with pytest.raises(FieldNotFound, match="2 places"):
        zapply.set_prefs(z, {"zen.theme.border-radius": 16})


def test_stylesheet_is_shipped_and_linked_last(tmp_path):
    z = zen_tree(tmp_path)
    zapply.add_stylesheet(z, "tranduil-look.css", "/* look */")
    assert (z / "src" / "zen" / "tranduil" / "tranduil-look.css").read_text(encoding="utf-8") == "/* look */"
    jar = (z / "src" / "zen" / "common" / "jar.inc.mn").read_text(encoding="utf-8")
    assert "content/browser/zen-styles/tranduil-look.css" in jar and "(../../zen/tranduil/tranduil-look.css)" in jar
    xhtml = (z / "src" / "browser" / "base" / "content" / "zen-assets.inc.xhtml").read_text(encoding="utf-8")
    assert xhtml.index("zen-browser-ui.css") < xhtml.index("tranduil-look.css")
    zapply.add_stylesheet(z, "tranduil-look.css", "/* look */")  # idempotent
    assert (z / "src" / "zen" / "common" / "jar.inc.mn").read_text(encoding="utf-8").count("tranduil-look.css") == 2


def test_overrides_are_valid():
    # Every pref Tranduil sets, from the plan's privacy table and the look.
    prefs = zapply.PREFS
    assert prefs["toolkit.telemetry.enabled"] == zapply.Locked(False)
    assert prefs["app.normandy.enabled"] == zapply.Locked(False)
    assert prefs["identity.fxaccounts.enabled"] == zapply.Locked(False)
    assert prefs["network.captive-portal-service.enabled"] is False
    assert prefs["network.trr.mode"] == 5
    assert prefs["browser.safebrowsing.malware.enabled"] is False
    assert prefs["media.eme.enabled"] is True  # DRM allowed (spec 9a)
    assert prefs["widget.windows.mica"] is False
    assert prefs["zen.urlbar.behavior"] == "float"
    assert prefs["zen.view.experimental-force-window-controls-left"] is True


def test_files_without_our_prefs_are_left_byte_for_byte(tmp_path):
    z = zen_tree(tmp_path)
    other = z / "prefs" / "zen" / "pip.yaml"
    other.write_bytes(b"- name: zen.pip.enabled\r\n  value: true\r\n")
    zapply.set_prefs(z, {"zen.theme.border-radius": 16})
    assert other.read_bytes() == b"- name: zen.pip.enabled\r\n  value: true\r\n"


def test_crlf_files_keep_crlf_when_changed(tmp_path):
    z = zen_tree(tmp_path)
    f = z / "prefs" / "zen" / "theme.yaml"
    f.write_bytes(b"- name: zen.theme.border-radius\r\n  value: -1\r\n")
    zapply.set_prefs(z, {"zen.theme.border-radius": 16})
    assert f.read_bytes() == b"- name: zen.theme.border-radius\r\n  value: 16\r\n"


WIDTH_EDIT = tuple(e for e in zapply.SOURCE_EDITS if e[0].endswith("ZenCustomizableUI.sys.mjs") and "186px" in e[1])


def test_every_source_edit_finds_zen_1_26b_once():
    zen = workdir.ZEN
    if not (zen / "src").exists():
        pytest.skip("no Zen checkout on this PC")
    import subprocess
    for rel, old, new, *count in zapply.SOURCE_EDITS:
        text = subprocess.run(["git", "-C", str(zen), "show", f"HEAD:{rel}"], capture_output=True,
                              text=True, encoding="utf-8", check=True).stdout.replace("\r\n", "\n")
        assert text.count(old) == (count[0] if count else 1), rel


def _js_tree(tmp_path):
    z = zen_tree(tmp_path)
    rel = Path("zen") / "common" / "sys" / "ZenCustomizableUI.sys.mjs"
    body = 'const kDefaultSidebarWidth =\n      AppConstants.platform === "macosx" ? "230px" : "186px";\n'
    for base in (z / "src", z / "engine"):
        (base / rel).parent.mkdir(parents=True, exist_ok=True)
        (base / rel).write_text(body, encoding="utf-8")
    return z, rel


def test_source_edit_changes_src_and_the_build_copy(tmp_path):
    z, rel = _js_tree(tmp_path)
    zapply.apply_source_edits(z, WIDTH_EDIT)
    for base in ("src", "engine"):
        assert '"230px" : "232px"' in (z / base / rel).read_text(encoding="utf-8")
    zapply.apply_source_edits(z, WIDTH_EDIT)  # applying again changes nothing
    assert (z / "src" / rel).read_text(encoding="utf-8").count("232px") == 1


def test_source_edit_with_a_moved_anchor_fails_loudly(tmp_path):
    z, rel = _js_tree(tmp_path)
    (z / "src" / rel).write_text("// Zen rewrote this\n", encoding="utf-8")
    with pytest.raises(FieldNotFound, match="ZenCustomizableUI"):
        zapply.apply_source_edits(z, WIDTH_EDIT)


def test_window_script_is_shipped_and_loaded_after_zens(tmp_path):
    z = zen_tree(tmp_path)
    xhtml = z / "src" / "browser" / "base" / "content" / "zen-assets.inc.xhtml"
    xhtml.write_text(xhtml.read_text(encoding="utf-8") +
                     '<script type="text/javascript" src="chrome://browser/content/ZenPreloadedScripts.js"></script>\n',
                     encoding="utf-8")
    zapply.add_window_script(z, "tranduil-glide.js", "/* glide */")
    zapply.add_window_script(z, "tranduil-glide.js", "/* glide */")  # idempotent
    assert (z / "src" / "zen" / "tranduil" / "tranduil-glide.js").read_text(encoding="utf-8") == "/* glide */"
    jar = (z / "src" / "zen" / "common" / "jar.inc.mn").read_text(encoding="utf-8")
    assert jar.count("content/browser/zen-styles/tranduil-glide.js") == 1
    text = xhtml.read_text(encoding="utf-8")
    tag = '<script type="text/javascript" src="chrome://browser/content/zen-styles/tranduil-glide.js"></script>'
    assert text.count(tag) == 1
    assert text.index("ZenPreloadedScripts.js") < text.index(tag)


def test_updater_takes_tranduils_mar_certificate_in_all_five_places(tmp_path):
    z = zen_tree(tmp_path)
    certs = z / "engine" / "toolkit" / "mozapps" / "update" / "updater"
    certs.mkdir(parents=True)
    for name in zapply.UPDATER_CERTS:
        (certs / name).write_bytes(b"mozilla's")
    der = tmp_path / "ours.der"
    der.write_bytes(b"\x30\x82ours")
    zapply.install_updater_cert(z, der)
    assert all((certs / n).read_bytes() == b"\x30\x82ours" for n in zapply.UPDATER_CERTS)


def test_updater_certificate_must_exist_where_firefox_keeps_it(tmp_path):
    z = zen_tree(tmp_path)
    (z / "engine" / "toolkit" / "mozapps" / "update" / "updater").mkdir(parents=True)
    der = tmp_path / "ours.der"
    der.write_bytes(b"\x30\x82ours")
    with pytest.raises(FieldNotFound, match="release_primary.der"):
        zapply.install_updater_cert(z, der)


def test_the_committed_mar_certificate_is_public_only():
    der = (ROOT / "branding" / "mar" / "tranduil-mar.der").read_bytes()
    assert der[:1] == b"\x30" and b"PRIVATE" not in der
    assert zapply.PREFS["app.update.service.enabled"] is False


def test_every_source_edit_applies_twice_to_zen_1_26b(tmp_path):
    zen = workdir.ZEN
    if not (zen / "src").exists():
        pytest.skip("no Zen checkout on this PC")
    import subprocess
    for rel in {e[0] for e in zapply.SOURCE_EDITS}:
        text = subprocess.run(["git", "-C", str(zen), "show", f"HEAD:{rel}"], capture_output=True,
                              text=True, encoding="utf-8", check=True).stdout
        (tmp_path / rel).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / rel).write_text(text, encoding="utf-8")
    zapply.apply_source_edits(tmp_path)
    zapply.apply_source_edits(tmp_path)  # a second run must find every edit applied, not fail


def test_nothing_is_fetched_on_first_run_or_in_the_background():
    # Measured by the network audit (15 Dec 2026): Zen's welcome and privacy pages on first run
    # (with Cloudflare analytics), Firefox's region lookup, web push, and Zen's share server.
    p = zapply.PREFS
    for pref in ("startup.homepage_welcome_url", "startup.homepage_welcome_url.additional",
                 "startup.homepage_override_url", "datareporting.policy.firstRunURL",
                 "browser.region.network.url", "zen.share.base-url"):
        assert p[pref] == "", pref
    assert p["browser.region.update.enabled"] is False
    assert p["dom.push.connection.enabled"] is False
    for pref in ("app.update.url.manual", "app.update.url.details", "app.releaseNotesURL",
                 "app.releaseNotesURL.aboutDialog", "app.releaseNotesURL.prompt"):
        assert "zen-browser.app" not in p[pref], pref


def test_set_prefs_refuses_strings_ffprefs_would_leave_unquoted(tmp_path):
    with pytest.raises(ValueError):
        zapply.set_prefs(tmp_path, {"ui.textHighlightForeground": "#000000"})


def test_string_edit_changes_zens_english_and_the_build_copy(tmp_path):
    z = zen_tree(tmp_path)
    rel = "locales/en-US/browser/browser/zen-general.ftl"
    build = z / "engine" / "browser" / "locales" / "en-US" / "browser" / "zen-general.ftl"
    for f in (z / rel, build):
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text("zen-little-window-title = Little Zen\n", encoding="utf-8")
    edit = ((rel, "zen-little-window-title = Little Zen\n", "zen-little-window-title = Little window\n"),)
    zapply.apply_source_edits(z, edit)
    zapply.apply_source_edits(z, edit)
    for f in (z / rel, build):
        assert f.read_text(encoding="utf-8") == "zen-little-window-title = Little window\n"


def test_no_interface_string_calls_the_browser_zen():
    zen = workdir.ZEN
    if not (zen / "src").exists():
        pytest.skip("no Zen checkout on this PC")
    import re
    kept = ("Donate to Zen", "Zen Mods")  # Zen's own project and its mod store, named as such
    left = []
    for f in (zen / "locales" / "en-US").rglob("*.ftl"):
        text = f.read_text(encoding="utf-8")
        for rel, old, new, *_ in zapply.SOURCE_EDITS:
            if Path(rel).name == f.name:
                text = text.replace(old, new)
        for line in text.splitlines():
            if not line.startswith("#") and re.search(r"\bZen\b", line) and not any(k in line for k in kept):
                left.append(f"{f.name}: {line.strip()}")
    assert left == []


def test_links_from_other_apps_open_as_tabs_not_little_windows():
    edits = [e for e in zapply.SOURCE_EDITS if e[0].endswith("ZenSpaceRoutingManager.sys.mjs")]
    assert any("?? LITTLE_WINDOW_ROUTE;" in old and '"most-recent-space"' in new for _, old, new, *_ in edits)


def test_engine_edit_changes_firefoxs_file_once(tmp_path):
    z = zen_tree(tmp_path)
    f = z / "engine" / "toolkit" / "x.ftl"
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text("a = { $current } of { $total } matches\n", encoding="utf-8")
    edit = (("toolkit/x.ftl", "{ $total } matches\n", "{ $total }\n"),)
    zapply.apply_engine_edits(z, edit)
    zapply.apply_engine_edits(z, edit)
    assert f.read_text(encoding="utf-8") == "a = { $current } of { $total }\n"


def test_engine_edit_with_a_moved_anchor_fails_loudly(tmp_path):
    z = zen_tree(tmp_path)
    f = z / "engine" / "toolkit" / "x.ftl"
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text("something else\n", encoding="utf-8")
    with pytest.raises(FieldNotFound):
        zapply.apply_engine_edits(z, (("toolkit/x.ftl", "matches", "counted"),))


def test_every_engine_edit_finds_firefox_162_once():
    zen = workdir.ZEN
    if not (zen / "engine" / "toolkit").exists():
        pytest.skip("no Firefox source on this PC")
    for rel, old, new, *count in zapply.ENGINE_EDITS:
        text = (zen / "engine" / rel).read_text(encoding="utf-8").replace("\r\n", "\n")
        assert text.count(old) == (count[0] if count else 1) or text.count(new) == (count[0] if count else 1), rel


def test_find_matches_are_searchs_yellow_and_orange():
    assert zapply.PREFS["ui.textHighlightBackground"] == "#ffff00"
    assert zapply.PREFS["ui.textHighlightForeground"] == "black"
    assert zapply.PREFS["ui.textSelectAttentionBackground"] == "#ff9632"


def test_peek_fades_in_where_it_ends_up_like_searchs():
    # Peek.swift:308 (opacity and scale from 0.98 on the settle spring) and :194 (0.14 s exit).
    text = " ".join(new for rel, old, new, *_ in zapply.SOURCE_EDITS if rel.endswith("ZenGlanceManager.mjs"))
    assert "* 0.98" in text and "sequence.opacity" in text and "duration: 140" in text
    assert zapply.PREFS["zen.glance.animation-duration"] == 300


def test_find_matches_keep_searchs_colours_on_light_pages():
    # Firefox swaps a highlight's colours when they're close to the page's background
    # (nsTextPaintStyle::EnsureSufficientContrast), which turned Search's yellow into black.
    text = " ".join(new for rel, old, new, *_ in zapply.ENGINE_EDITS if rel.endswith("FinderHighlighter.sys.mjs"))
    assert 'setColors("black", "#ffff00", "black", "#ffff00")' in text


def test_settings_open_tranduils_page_like_searchs_panel(tmp_path):
    # Search's Settings panel is 720 x 540 (Settings.swift:130); Zen's own window is replaced.
    edits = [e for e in zapply.SOURCE_EDITS if e[0].endswith("ZenSettings.sys.mjs")]
    text = " ".join(new for _, old, new, *_ in edits)
    assert "chrome://browser/content/zen-styles/tranduil-settings.xhtml" in text
    assert "width=720,height=540" in text


def test_content_file_is_shipped_in_the_jar(tmp_path):
    z = zen_tree(tmp_path)
    zapply.add_content_file(z, "tranduil-settings.xhtml", "<html/>")
    jar = (z / "src" / "zen" / "common" / "jar.inc.mn").read_text(encoding="utf-8")
    assert jar.count("content/browser/zen-styles/tranduil-settings.xhtml") == 1
    zapply.add_content_file(z, "tranduil-settings.xhtml", "<html/>")
    jar = (z / "src" / "zen" / "common" / "jar.inc.mn").read_text(encoding="utf-8")
    assert jar.count("content/browser/zen-styles/tranduil-settings.xhtml") == 1
    assert (z / "src" / "zen" / "tranduil" / "tranduil-settings.xhtml").read_text(encoding="utf-8") == "<html/>"


def test_dragging_the_column_narrow_turns_it_into_icons():
    # Search narrows the column to icons rather than hiding it (Side.swift:230-233).
    text = " ".join(new for rel, old, new, *_ in zapply.SOURCE_EDITS if rel.endswith("ZenCustomizableUI.sys.mjs"))
    assert 'setBoolPref("zen.view.sidebar-expanded", false)' in text


def test_split_view_is_ctrl_alt_n_as_in_search():
    text = " ".join(new for rel, old, new, *_ in zapply.SOURCE_EDITS if rel.endswith("zen-keysets.inc.xhtml"))
    assert 'id="zen-new-empty-split-view" key="N" modifiers="accel,alt"' in text


def test_the_zen_mods_store_is_not_offered():
    # The design removes Zen's Mods store: it would bring in themes from Zen's servers.
    text = " ".join(new for rel, old, new, *_ in zapply.SOURCE_EDITS if rel.endswith("preferences-xhtml.patch"))
    assert 'id="category-zen-marketplace" hidden="true"' in text


def test_zens_welcome_wizard_never_shows():
    # Search opens straight to its window; Zen's wizard (themes, import, a tour) isn't Tranduil's.
    assert zapply.PREFS["zen.welcome-screen.seen"] is True


def test_folder_sync_modules_are_shipped(tmp_path):
    # Folder sync (docs/plans/2026-12-16-folder-sync.md): both modules ship as chrome content,
    # where tranduil-sync.sys.mjs imports the merge from.
    assert zapply.SYNC_FILES == ("tranduil-sync-merge.sys.mjs", "tranduil-sync.sys.mjs")
    for name in zapply.SYNC_FILES:
        assert (zapply.ROOT / "zen" / "sync" / name).exists()
    sync = (zapply.ROOT / "zen" / "sync" / "tranduil-sync.sys.mjs").read_text(encoding="utf-8")
    assert "chrome://browser/content/zen-styles/tranduil-sync-merge.sys.mjs" in sync


def test_folder_sync_starts_from_the_browser_window():
    options = (zapply.ROOT / "zen" / "tranduil-options.js").read_text(encoding="utf-8")
    assert "chrome://browser/content/zen-styles/tranduil-sync.sys.mjs" in options
    assert "TranduilSync.start()" in options


def test_folder_sync_is_off_until_turned_on_and_adds_no_network():
    # Off unless turned on (Search: Sync.swift:22). It reads and writes files only.
    assert "tranduil.sync.folder" not in zapply.PREFS
    sync = (zapply.ROOT / "zen" / "sync" / "tranduil-sync.sys.mjs").read_text(encoding="utf-8")
    assert not re.search(r"(?<![.\w])fetch\(", sync)
    for word in ("XMLHttpRequest", "WebSocket", "http://", "https://", "newChannel"):
        assert word not in sync


def test_settings_offer_sync_through_a_folder():
    settings = (zapply.ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert "Sync through a folder" in settings
