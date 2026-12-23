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


SECURITY_LISTS = ("security-state/onecrl", "security-state/intermediates", "security-state/cert-revocations",
                  "blocklists/addons", "blocklists/addons-bloomfilters")


def _rs_edits(name):
    return [e for e in zapply.ENGINE_EDITS if e[0].endswith(name)]


def test_remote_settings_syncs_only_the_security_lists():
    # Design section 4: Remote Settings keeps only CRLite, OneCRL, intermediate certificates and the
    # add-on blocklist. Every other list keeps the copy built into Firefox.
    edits = _rs_edits("services/settings/RemoteSettingsClient.sys.mjs")
    text = " ".join(new for _, old, new, *_ in edits)
    for name in SECURITY_LISTS:
        assert f'"{name}"' in text
    # Both ways a client fetches: a forced sync, and a sync after the poll.
    assert text.count("tranduilSecurityList(") >= 3
    assert "async sync(options) {" in text and "async maybeSync(expectedTimestamp, options = {}) {" in text


def test_remote_settings_startup_bundle_is_not_downloaded():
    edits = _rs_edits("services/settings/remote-settings.sys.mjs")
    text = " ".join(new for _, old, new, *_ in edits)
    assert "remoteSettings.pullStartupBundle = async () => {" in text
    assert "return [];" in text


def test_folder_sync_carries_the_default_search_engine():
    # Search syncs "search.engine" with its settings (Sync.swift SyncSettings). Firefox keeps the
    # default engine in the search service, not a pref.
    sync = (zapply.ROOT / "zen" / "sync" / "tranduil-sync.sys.mjs").read_text(encoding="utf-8")
    assert '"search:default"' in sync
    assert "SearchService.setDefault(" in sync
    assert '"browser-search-engine-modified"' in sync


def test_an_edit_that_keeps_firefoxs_text_is_applied_once(tmp_path):
    # An edit whose new text starts with Firefox's (an insertion after an anchor) must not be applied
    # again on the next run: a second copy of a const broke Remote Settings (17 Dec 2026).
    z = tmp_path / "zen"
    f = z / "engine" / "x" / "a.sys.mjs"
    f.parent.mkdir(parents=True)
    f.write_text("const lazy = {};\nrest\n", encoding="utf-8")
    edit = (("x/a.sys.mjs", "const lazy = {};\n", "const lazy = {};\nconst ADDED = 1;\n"),)
    zapply.apply_engine_edits(z, edit)
    zapply.apply_engine_edits(z, edit)
    assert f.read_text(encoding="utf-8").count("const ADDED = 1;") == 1


def test_a_source_edit_that_keeps_zens_text_is_applied_once(tmp_path):
    z = tmp_path / "zen"
    f = z / "src" / "a.mjs"
    f.parent.mkdir(parents=True)
    f.write_text("anchor\n", encoding="utf-8")
    edit = (("src/a.mjs", "anchor\n", "anchor\nadded\n"),)
    zapply.apply_source_edits(z, edit)
    zapply.apply_source_edits(z, edit)
    assert f.read_text(encoding="utf-8").count("added") == 1


def _edits_text(name):
    return " ".join(new for rel, old, new, *_ in zapply.SOURCE_EDITS if rel.endswith(name))


def test_the_column_turns_into_the_strip_under_96():
    # Search: pulled under 96 (Metrics.narrowLine = sideMin - 24), the titled column becomes the
    # strip, and remembers it (sidebar.narrowed; Side.swift:224-233, Prefs.swift:527-532).
    text = _edits_text("ZenCustomizableUI.sys.mjs")
    assert "const kCollapseSidebarWidth = 96;" in text
    assert 'setBoolPref("tranduil.sidebar.narrowed", true)' in text


def test_the_strip_can_be_pulled_back_out_and_double_clicked():
    # Its edge stays; the drag starts as if at 96 - 24 = 72, so 24 of pull gives titles again
    # (Side.swift:222, 643-646); a double-click on the edge gives titles at 232 (674-679).
    text = _edits_text("ZenCustomizableUI.sys.mjs")
    assert "fromStrip" in text and "startWidth: fromStrip ? 72" in text
    assert '"dblclick"' in text and "setWidth(232)" in text
    assert 'setBoolPref("tranduil.sidebar.narrowed", false)' in text


def test_the_strip_keeps_its_edge_and_has_no_helm():
    css = LOOK_TEXT()
    assert ':root:not([zen-sidebar-expanded="true"]) #zen-sidebar-splitter' in css
    assert ':root[tranduil-narrowed]:not([zen-sidebar-expanded="true"]) :is(#back-button, #forward-button, #reload-button, #stop-button)' in css
    options = (zapply.ROOT / "zen" / "tranduil-options.js").read_text(encoding="utf-8")
    assert '["tranduil.sidebar.narrowed", "tranduil-narrowed", true, false]' in options


def test_choosing_icons_only_in_settings_is_not_the_strip():
    settings = (zapply.ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert 'setPref("tranduil.sidebar.narrowed", false)' in settings


def LOOK_TEXT():
    return (zapply.ROOT / "zen" / "tranduil-look.css").read_text(encoding="utf-8")


def test_the_column_menu_is_searchs():
    # ColumnMenu.swift:18-67: New Tab, Reopen Closed Tab, New Folder, New Live Folder…, Paste and Go
    # (with an address on the clipboard), then Hide or Show Sidebar, then Sidebar Settings…
    js = (zapply.ROOT / "zen" / "tranduil-column.js").read_text(encoding="utf-8")
    for label in ('"Reopen Closed Tab"', '"Paste and Go"', '"Hide Sidebar"', '"Show Sidebar"', '"Sidebar Settings…"'):
        assert label in js
    for keep in ("toolbar-context-openANewTab", "zen-context-menu-new-folder-toolbar", "zen-panel-ui-live-folder-create"):
        assert keep in js
    css = LOOK_TEXT()
    assert "#toolbar-context-menu[tranduil-column] > :not([tranduil-keep])" in css
    assert "tranduil-column.js" in " ".join(zapply.WINDOW_SCRIPTS)
    # New Tab anywhere on the column, not only on the tab strip as Firefox has it.
    assert "newTab.hidden = false" in js


def test_folded_tiles_start_where_searchs_do():
    # Icons only: 80 + 86 + 8 = 174 above the first tile; the strip: the lights' 80 only
    # (Side.swift:156-160). Tiles at 174 + 34n: the ground at the row's top, the 2 gap under it.
    css = LOOK_TEXT()
    assert ':root[zen-single-toolbar="true"][tranduil-narrowed]:not([zen-sidebar-expanded="true"]) #nav-bar#nav-bar' in css
    assert "height: 80px !important;" in css
    assert ':root:not([zen-sidebar-expanded="true"]) #tabbrowser-tabs zen-workspace' in css
    assert "margin-block: 0 2px !important;" in css


def test_a_folded_tile_shows_the_ring_in_place_of_its_mark():
    # Icons only: loading, the ring replaces the mark, centred (SideIcons.swift:245-268, 254-255);
    # in a titled row the icon stays and the ring sits at the end (Side.swift:3186-3201).
    css = LOOK_TEXT()
    assert ':root:not([zen-sidebar-expanded="true"]) #tabbrowser-tabs .tabbrowser-tab:not([zen-essential])[busy] .tab-icon-stack {\n  display: none !important;' in css
    assert ':root:not([zen-sidebar-expanded="true"]) #tabbrowser-tabs .tabbrowser-tab:not([zen-essential])[busy] .tab-content::after' in css


def test_a_folded_letter_tile_is_searchs_16():
    # Icons.swift:829-839 at 16: radius 16 x 0.22 = 3.52, the letter 16 x 0.56 = 8.96 medium.
    css = LOOK_TEXT()
    assert "font-size: 8.96px !important;" in css
    assert "border-radius: 3.52px !important;" in css


def test_no_loading_messages_at_the_bottom():
    # Search shows a link's address under the pointer (AtRest.swift), never "Transferring data from…".
    assert '#statuspanel[type="status"]' in LOOK_TEXT()


def test_folded_new_tab_row_and_foot_are_searchs():
    # The plus is a 32 x 32 tile (Side.swift:2328-2350); the foot's doors are 26, stacked 2 apart,
    # centred, 8 from the bottom (Side.swift:2404-2417).
    css = LOOK_TEXT()
    assert ':root:not([zen-sidebar-expanded="true"]) #tabbrowser-tabs #tabs-newtab-button {\n  height: 32px !important;' in css
    assert ':root:not([zen-sidebar-expanded="true"]) #zen-sidebar-foot-buttons#zen-sidebar-foot-buttons' in css


def test_folded_close_cross_is_searchs():
    # SideIcons.swift:223-241, 384-396: only on the live, unpinned tile, after 500 ms of rest; a 13 px
    # ground disc with a 0.5 hairline at the tile's top corner (-3, -3).
    css = LOOK_TEXT()
    assert ":not([pinned])[visuallyselected]:hover .tab-close-button" in css
    assert "transition: opacity var(--tr-quick) 0.5s, visibility 0s linear 0.5s !important;" in css
    assert "width: 13px !important;" in css


def test_ctrl_t_makes_a_blank_tab_at_once():
    # Search's launch(): a real blank tab at the end, its tile showing, the field over its page,
    # the address loading into that tab (Browser.swift:5919-5971, 6029-6093). Zen's floating field
    # with no tab is Search's "floating new tab", off by default.
    assert zapply.PREFS["zen.urlbar.replace-newtab"] is False
    assert zapply.PREFS["browser.newtabpage.enabled"] is False
    field = (zapply.ROOT / "zen" / "tranduil-field.js").read_text(encoding="utf-8")
    assert "BrowserCommands.openTab" in field and '"Browser:OpenLocation"' in field


def test_a_blank_tab_keeps_its_field_as_searchs():
    # Browser.swift:704: the field shows while editing or while the tab is blank, so a blank tab never
    # leaves you with nowhere to type (Tom, 19 Dec 2026). Selecting a blank tab puts the cursor in it
    # (Browser.swift:6120). Escape on an empty blank tab takes it away, back to the tab touched last,
    # unless it is the only tab (App.swift:2497-2502). No dim over a blank tab (App.swift:1315).
    field = (zapply.ROOT / "zen" / "tranduil-field.js").read_text(encoding="utf-8")
    assert "function keepField()" in field
    assert 'gBrowser.tabContainer.addEventListener("TabSelect", soon)' in field
    assert "function escapeBlank(event)" in field and "lastAccessed" in field
    assert "busy" in field and "sent" in field
    css = LOOK_TEXT()
    assert ':root:has(#urlbar[open][zen-floating-urlbar="true"]):not(:has(.tabbrowser-tab[selected]:is([zen-empty-tab], [tranduil-blank]))) #tabbrowser-tabbox::after' in css


def test_the_address_bar_can_always_be_in_sight_as_searchs():
    # Search's Settings > Appearance > Window > Always show the address bar (AddressLine.swift,
    # Toolbar.swift, SettingsIndex.swift:332-360). Off by default; on, a 28 px line at the top of the
    # column, or a row above the page with back, forward and reload before it. A click edits in place,
    # its suggestions under the line; Ctrl+L uses the line unless the floating field is chosen.
    assert "tranduil-address.js" in zapply.WINDOW_SCRIPTS
    js = (zapply.ROOT / "zen" / "tranduil-address.js").read_text(encoding="utf-8")
    assert '"tranduil.address.shown"' in js and '"tranduil.address.place"' in js
    assert '"Search or enter address"' in js
    assert "window.openLocation = " in js
    assert "floatingOnCommand" in js and "floatingOnClick" in js and "siteOnly" in js
    assert "window.TranduilAddress = " in js
    settings = (zapply.ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    for words in ('"Always show the address bar"', '"Ctrl+L opens the floating address field"',
                  '"A click on the address bar opens the floating field"', '"Show only the site in the address bar"',
                  '"Address bar position"', '"Above the page"'):
        assert words in settings, words
    css = LOOK_TEXT()
    assert "#tranduil-address-line" in css and "#tranduil-address-row" in css
    assert "#urlbar#urlbar[tranduil-at-line][open]" in css
    # A blank tab's field and Ctrl+T's stay floating in the middle, as Search's (App.swift:1315).
    field = (zapply.ROOT / "zen" / "tranduil-field.js").read_text(encoding="utf-8")
    assert "openFloating()" in field


def test_a_blank_tile_shows_searchs_search_plus_mark():
    # SideIcons.swift:245-268: a blank tab's tile shows plus.magnifyingglass, 11 pt, ink when live.
    css = LOOK_TEXT()
    assert '[tranduil-blank]:is(:not([image]), [image^="chrome://branding/"]) .tab-content::before' in css


def test_the_live_grey_glides_to_a_new_tab():
    # Search glides the live fill to a new tab (LiveMatch, Side.swift:605); the follow that opening
    # starts must not jump it there first.
    glide = (zapply.ROOT / "zen" / "tranduil-glide.js").read_text(encoding="utf-8")
    assert "glidePending" in glide and "if (!glidePending)" in glide
    # Its own transition events don't count as rows moving.
    assert "e.target !== glide" in glide
    # Rows around a new tab nudge its target by a pixel or two each frame; those wait for the landing.
    assert "const NUDGE = 4;" in glide


def test_folded_tile_tooltips_are_searchs():
    # SideIcons.swift:74-87, AtRest.swift:58-110: the title ("New Tab" if none); where the page is
    # (host without www., a port that isn't the scheme's, "Not secure — " over http); then marks
    # joined " · " (Private, Recording, Muted or Playing sound).
    js = (zapply.ROOT / "zen" / "tranduil-column.js").read_text(encoding="utf-8")
    for word in ('"New Tab"', '"Not secure — "', '" · "', '"Muted"', '"Playing sound"', '"Private"', '"Recording"'):
        assert word in js
    assert "gBrowser.createTooltip" in js


def test_the_titled_column_narrows_to_120_with_the_helm_below():
    # Search's least titled width is 120 (Metrics.sideMin); too narrow for the helm beside the
    # lights, it gets a 32 high row of its own under them (Side.swift:247-250, 389-397).
    css = LOOK_TEXT()
    assert "--zen-toolbox-min-width: 120px !important;" in css
    assert ':root[tranduil-helm-below][zen-sidebar-expanded="true"] #zen-sidebar-top-buttons' in css
    options = (zapply.ROOT / "zen" / "tranduil-options.js").read_text(encoding="utf-8")
    assert '"tranduil-helm-below"' in options and "ResizeObserver" in options


def test_zens_least_width_is_searchs_120():
    # Zen measured its caption buttons for the least width and wrote 254 inline; the edge drag obeys
    # that, so any drag snapped the column to 254. Search's least is 120 (Design.swift:343).
    text = _edits_text("ZenVerticalTabsManager.mjs")
    assert "getSidebarMinWidth() {\n    // Tranduil: Search's least width" in text and "return 120;" in text


def test_reload_never_goes_into_the_overflow_menu():
    # Firefox's overflow sums the top row's buttons side by side; narrowing the titled column moved
    # reload into a hidden menu and showed a chevron, and widening didn't bring it back. Buttons that
    # aren't static or relative are left out of the sum, at every width.
    # Search's top row never overflows: the row isn't overflowable at all, as Zen's foot row isn't.
    text = _edits_text("ZenCustomizableUI.sys.mjs")
    assert "overflowable: false," in text
    olds = " ".join(old for rel, old, new, *_ in zapply.SOURCE_EDITS if rel.endswith("ZenCustomizableUI.sys.mjs"))
    assert 'overflowable="true"' in olds


def test_an_edit_that_deletes_lines_is_applied(tmp_path):
    # A deletion's new text is part of the old one: finding it doesn't mean the edit is done.
    z = tmp_path / "zen"
    f = z / "engine" / "x" / "a.sys.mjs"
    f.parent.mkdir(parents=True)
    f.write_text('a="1"\n  drop="me"\n  keep=\n', encoding="utf-8")
    edit = (("x/a.sys.mjs", '  drop="me"\n  keep=', "  keep="),)
    zapply.apply_engine_edits(z, edit)
    zapply.apply_engine_edits(z, edit)
    assert f.read_text(encoding="utf-8") == 'a="1"\n  keep=\n'


def test_a_narrow_column_can_always_be_unfolded():
    # Tom couldn't find the way back from icons only (17 Dec 2026). Search's own words for it,
    # "Show Sidebar Titles" (Fold.swift:57-75), in the column menu whenever it is narrow, and the edge
    # pulls titles back from icons only as well as from the strip.
    js = (zapply.ROOT / "zen" / "tranduil-column.js").read_text(encoding="utf-8")
    assert '"Show Sidebar Titles"' in js
    css = LOOK_TEXT()
    assert ':root:not([zen-sidebar-expanded="true"]) #zen-sidebar-splitter {\n  display: flex !important;' in css
    text = _edits_text("ZenCustomizableUI.sys.mjs")
    assert 'getAttribute("zen-sidebar-expanded") != "true";\n      drag = {' in text


def test_a_badged_door_paints_one_box():
    # The Library door is a badged button: the hover grey painted on its badge holder (26 x 36, at the
    # button's left) and on its icon, two boxes off each other (Tom, 17 Dec 2026). One 26 box, centred.
    css = LOOK_TEXT()
    assert "#zen-sidebar-foot-buttons#zen-sidebar-foot-buttons .toolbarbutton-1 > .toolbarbutton-badge-stack {" in css
    assert "  background: none !important;\n  pointer-events: none !important;" in css
    assert "#zen-sidebar-foot-buttons .toolbarbutton-1 {\n  width: 26px !important;" in css


def _engine_text(name):
    return " ".join(new for rel, old, new, *_ in zapply.ENGINE_EDITS if rel.endswith(name))


def test_searchs_keys_where_windows_has_no_other_meaning():
    # Search's Shortcuts.swift with Cmd as Ctrl, Option as Alt (docs/search-map/actions.md):
    # Ctrl+K searches tabs (327), Ctrl+O opens a file (247), Ctrl+Shift+N a private window (244),
    # Ctrl+Alt+L Passwords (240); Ctrl+Tab is the recent-tabs switcher with pictures (318).
    assert 'id="key_search" data-l10n-id="search-focus-shortcut" command="Browser:SearchTabs"' in _engine_text("browser-sets.inc.xhtml")
    assert '<key id="openFileKb" key="O" modifiers="accel" command="Browser:OpenFile"/>' in _engine_text("browser-sets.inc.xhtml")
    zk = _edits_text("zen-keysets.inc.xhtml")
    assert '<key id="zen-glance-expand" command="cmd_zenExpand"/>' in zk
    assert '<key id="zen-new-unsynced-window" command="cmd_zenNewNavigatorUnsynced"/>' in zk
    keys = (zapply.ROOT / "zen" / "tranduil-keys.js").read_text(encoding="utf-8")
    assert '["N", "accel,shift", "Tools:PrivateBrowsing"]' in keys
    assert '"L", "accel,alt"' in keys and "openPasswordManager" in keys
    assert "tranduil-keys.js" in zapply.WINDOW_SCRIPTS
    assert zapply.PREFS["browser.ctrlTab.sortByRecentlyUsed"] is True


def test_searchs_developer_keys_and_paste_and_go():
    # Search's Option keys for the developer tools (Shortcuts.swift:303; Inspector.swift:23-54):
    # Ctrl+Alt+I the tools, Ctrl+Alt+J the console, Ctrl+Alt+C the element picker; they run
    # Firefox's own devtools keys. Ctrl+Shift+V is Paste and Go when nothing is being typed, and
    # paste as plain text in a text box (App.swift:2624-2637).
    keys = (zapply.ROOT / "zen" / "tranduil-keys.js").read_text(encoding="utf-8")
    for letter, firefox in (("I", "key_toggleToolbox"), ("J", "key_webconsole"), ("C", "key_inspector")):
        assert f'["{letter}", "accel,alt", "Tranduil:' in keys, letter
        assert f'"{firefox}"' in keys, firefox
    assert '["V", "accel,shift", "Tranduil:PasteAndGo"' in keys
    assert "cmd_pasteNoFormatting" in keys and "getFixupURIInfo" in keys
    # Firefox's page bindings take Ctrl+Shift+V on every page, so the window catches it first,
    # only when no text box in the page has focus (the keyboard's input state says so).
    assert "windowUtils.IMEStatus" in keys and "IME_STATUS_DISABLED" in keys


def test_ctrl_alt_r_never_restarts_the_browser():
    # A development build binds Ctrl+Alt+R to restarting the whole browser; Search's is reload
    # without the cache (Shortcuts.swift:281).
    assert "this.addRestartShortcut();" not in _engine_text("browser-development-helpers.js")
    keys = (zapply.ROOT / "zen" / "tranduil-keys.js").read_text(encoding="utf-8")
    assert '["R", "accel,alt", "Browser:ReloadSkipCache"]' in keys


def test_the_tab_menu_is_searchs():
    # TabBar.swift:2212-2428, in order: Pin, Move to New Window, —, Rename, Duplicate, Site
    # Information…, Copy Address, Copy as Markdown Link, Copy Clean Link, Share…, Mute, Put to
    # Sleep, —, Close Tab, Close Other Tabs, Close Tabs Above, Close Tabs Below, Reopen Closed Tab.
    js = (zapply.ROOT / "zen" / "tranduil-tabmenu.js").read_text(encoding="utf-8")
    for label in ('"Rename"', '"Duplicate"', '"Site Information…"', '"Copy Address"', '"Copy as Markdown Link"',
                  '"Copy Clean Link"', '"Put to Sleep"', '"Close Other Tabs"', '"Close Tabs Above"',
                  '"Close Tabs Below"', '"Move to New Window"', '"Back to Pinned Page"'):
        assert label in js, label
    # Firefox's and Zen's extras Search's menu doesn't have.
    for hidden in ("context_reloadTab", "context_zen-edit-tab-icon", "context_reopenInContainer",
                   "context_selectAllTabs", "context_closeDuplicateTabs", "context_zenShareSplitView"):
        assert hidden in js
    assert "stripForCopyOrShare" in js and '"Share…"' in js
    assert "tranduil-tabmenu.js" in zapply.WINDOW_SCRIPTS


def test_searchs_keys_win_where_they_clash():
    # Tom, 17 Dec 2026: Search's keys everywhere, Cmd as Ctrl. Shortcuts.swift: Duplicate Cmd+D (378),
    # Add Bookmark Shift+Cmd+B (397), Reading Mode Shift+Cmd+R (283), Float Video Shift+Cmd+P (284),
    # Show History Cmd+Y (403), Show Tabs in Sidebar Shift+Cmd+S (271), Stop Sound Shift+Cmd+M (395),
    # Next/Previous Tab Shift+Cmd+]/[ (313, 321), Back/Forward Cmd+[/] (311-312), Copy Clean Link
    # Option+Shift+Cmd+C (269), Downloads Shift+Cmd+J (404), Clear Browsing Data Shift+Cmd+Delete (409).
    keys = (zapply.ROOT / "zen" / "tranduil-keys.js").read_text(encoding="utf-8")
    for binding in ('["D", "accel", "Browser:DuplicateTab"]', '["B", "accel,shift", "Browser:AddBookmarkAs"]',
                    '["R", "accel,shift", "View:ReaderView"]', '["P", "accel,shift", "View:PictureInPicture"]',
                    '["Y", "accel", "Browser:ShowAllHistory"]', '["S", "accel,shift", "Tranduil:TabsInSidebar"]',
                    '["M", "accel,shift", "cmd_toggleMute"]', '["]", "accel,shift", "Browser:NextTab"]',
                    '["[", "accel,shift", "Browser:PrevTab"]', '["[", "accel", "Browser:Back"]',
                    '["]", "accel", "Browser:Forward"]', '["C", "accel,alt,shift", "Tranduil:CopyCleanLink"]',
                    '["J", "accel,shift", "Tools:Downloads"]', '["VK_BACK", "accel,shift", "Tools:Sanitize"]'):
        assert binding in keys, binding
    for off in ("addBookmarkAsKb", "viewBookmarksToolbarKb", "key_reload_skip_cache", "key_privatebrowsing",
                "key_redo", "key_screenshot", "zen-toggle-pin-tab", "showAllHistoryKb", "key_responsiveDesignMode",
                "key_togglePictureInPicture", "zen-copy-url-markdown", "key_browserConsole"):
        assert f'"{off}"' in keys, off


def test_ctrl_return_opens_in_a_new_tab_as_searchs():
    # Search: Cmd+Return opens what is typed in a new tab behind, Shift+Cmd+Return in front
    # (App.swift:2550-2556). Firefox used Ctrl+Return to add .com instead.
    assert zapply.PREFS["browser.urlbar.ctrlCanonizesURLs"] is False


def test_settings_is_a_tab_of_its_own_and_the_only_one():
    # Search's Settings is "in its own tab" (Browser.swift:242-256). Every way in opens it, a pane
    # asked for included: Zen sent those to Firefox's own settings page, so two showed (Tom,
    # 17 Dec 2026). Firefox's page opens only from About › Every setting Firefox has.
    text = _edits_text("ZenSettings.sys.mjs")
    assert "switchToTabHavingURI(" in text
    assert "this.open(paneID || undefined);\n    return true;" in text
    mjs = (zapply.ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert "function paneFor(" in mjs and '"hashchange"' in mjs
    for firefox, ours in (("privacy", "privacy"), ("search", "browsing"), ("home", "spaces"), ("paneAbout", "about")):
        assert f'["{firefox}", "{ours}"]' in mjs, firefox
    css = (zapply.ROOT / "zen" / "settings" / "tranduil-settings.css").read_text(encoding="utf-8")
    assert "max-width: 600px;" in css  # SettingsPanel.column
    xhtml = (zapply.ROOT / "zen" / "settings" / "tranduil-settings.xhtml").read_text(encoding="utf-8")
    assert 'rel="icon"' in xhtml


def test_ctrl_return_stays_on_the_tab_and_ctrl_shift_return_goes():
    # Measured: Firefox opened Ctrl+Return in front and Ctrl+Shift+Return behind; Search does the
    # opposite (App.swift:2550-2556).
    field = (zapply.ROOT / "zen" / "tranduil-field.js").read_text(encoding="utf-8")
    assert "shiftKey: !event.shiftKey" in field and "gURLBar.handleCommand(" in field


def test_window_scripts_never_touch_gurlbar_while_the_window_is_built():
    # gURLBar is made the first time it is asked for: asked during the window's build, before the
    # field exists, it stays empty and the window never finishes starting (17 Dec 2026). Window
    # scripts ask for it only after load.
    for name in zapply.WINDOW_SCRIPTS:
        js = (zapply.ROOT / "zen" / name).read_text(encoding="utf-8")
        assert "window.gURLBar?" not in js, name
    field = (zapply.ROOT / "zen" / "tranduil-field.js").read_text(encoding="utf-8")
    assert 'window.addEventListener("load", () => gURLBar.inputField.addEventListener("keydown", turnShift, true), { once: true })' in field


def test_the_page_menu_is_searchs():
    # Tab.swift:3829-3996, ImageMenu.swift:261-286: back, forward, reload; a link's Open Link in New
    # Tab, in Split View, in Private Tab, Copy Link, Copy Clean Link, Download Linked File; an
    # image's Open Image in New Tab, Copy Image, Copy Image Address, Download Image; Search with;
    # Translate; Inspect Element. Firefox's others are hidden by name.
    js = (zapply.ROOT / "zen" / "tranduil-pagemenu.js").read_text(encoding="utf-8")
    for words in ('"Open Link in Private Tab"', '"Download Linked File"', '"Copy Clean Link"', '"Copy Image Address"',
                  '"Download Image"', '"Open Link in Split View"', '"Inspect Element"'):
        assert words in js, words
    for hidden in ("context-savepage", "context-take-screenshot", "context-viewsource", "context-sendpagetodevice",
                   "context-ask-chat", "context-openlink", "context-setDesktopBackground", "context-bookmarklink",
                   "context-zenOpenLinkInGlance"):
        assert f'"{hidden}"' in js, hidden
    assert "tranduil-pagemenu.js" in zapply.WINDOW_SCRIPTS
    # Select All only in a text box, as WebKit's menu has it.
    assert 'document.getElementById("context-selectall")' in js and "gContextMenu.onTextInput" in js

def test_no_firefox_or_zen_names_where_people_look():
    """Leftover names a person meets in normal use: Firefox's starter bookmarks, Zen's donate
    button, Firefox View in the Tools menu, the Firefox Alpenglow theme, and our own Settings."""
    def edited(name):
        return [(old, new) for rel, old, new, *_ in zapply.ENGINE_EDITS + zapply.SOURCE_EDITS if rel.endswith(name)]
    bookmarks = edited("default-bookmarks.html")
    assert bookmarks and all("default-bookmarks-firefox-get-help" in old and "default-bookmarks-firefox" not in new
                             for old, new in bookmarks)
    library = edited("ZenLibrary.mjs")
    assert any("library-footer-donate-button" in old and "library-footer-donate-button" not in new for old, new in library)
    menubar = edited("browser-menubar.inc.xhtml")
    assert any('id="menu_openFirefoxView"' in new and 'hidden="true"' in new for old, new in menubar)
    themes = edited("appExtensionFields.ftl")
    assert any(new.strip() == "extension-firefox-alpenglow-name = Alpenglow" for old, new in themes)
    addons = edited("aboutAddons.ftl")
    assert any("Firefox only recommends" in old and "Firefox" not in new for old, new in addons)
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert "Firefox" not in "".join(line for line in settings.splitlines() if not line.lstrip().startswith(("/*", "*", "//")) and '"' in line)

def test_dark_pages_are_searchs():
    """Search's Darken (Dusk.swift, DuskColours.swift): its page script, names changed, loaded per
    page into a sandbox by a window actor; Ctrl+Shift+D for the site, Ctrl+Alt+Shift+D to pause;
    a switch in Settings › Appearance."""
    assert "tranduil-dusk.js" in zapply.WINDOW_SCRIPTS
    assert set(zapply.DUSK_FILES) == {"tranduil-dusk-page.sys.mjs", "tranduil-dusk-child.sys.mjs", "tranduil-dusk.sys.mjs"}
    page = (ROOT / "zen" / "dusk" / "tranduil-dusk-page.sys.mjs").read_text(encoding="utf-8")
    assert "html { filter: invert(1) hue-rotate(180deg) contrast(.85) !important;" in page
    assert "'oklch(from ' + v + ' calc(" in page
    assert "var tranduilDuskPage = function (config)" in page and "(tranduilDuskColours)(doc, [sheet])" in page
    body = page.split("*/", 1)[1]  # after the credit line
    assert "office" not in body.lower() and "webkit.messageHandlers" not in body
    child = (ROOT / "zen" / "dusk" / "tranduil-dusk-child.sys.mjs").read_text(encoding="utf-8")
    assert "wantXrays: false" in child and "DOMDocElementInserted" in child
    keys = (ROOT / "zen" / "tranduil-keys.js").read_text(encoding="utf-8")
    assert '["D", "accel,shift", "Tranduil:Darken"' in keys
    assert '["D", "accel,alt,shift", "Tranduil:PauseDarkening"' in keys
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert 'sw("Darken pages that stay light", "tranduil.dusk.on"' in settings
    assert "Only while Tranduil isn't set to Light" in settings

def test_hide_elements_are_searchs():
    """Search's Hide Elements (Curtain.swift, Hidden.swift): its page scripts carried over, a list
    kept per site in hidden.json, Ctrl+Shift+H to point, Ctrl+Shift+U for the list, and the move
    and resize setting."""
    assert "tranduil-veil.js" in zapply.WINDOW_SCRIPTS
    assert set(zapply.VEIL_FILES) == {"tranduil-veil-page.sys.mjs", "tranduil-veil-child.sys.mjs", "tranduil-veil.sys.mjs"}
    page = (ROOT / "zen" / "veil" / "tranduil-veil-page.sys.mjs").read_text(encoding="utf-8")
    body = page.split("*/", 1)[1]
    assert "export const STYLE = String.raw`" in body and "export const PICKER = String.raw`" in body
    assert "office" not in body.lower() and "webkit" not in body.lower()
    assert "var text = (el.textContent || '').replace(/\\s+/g, ' ')" in body  # Swift's escapes undone once
    assert "it has no name of its own on this page" in body
    store = (ROOT / "zen" / "veil" / "tranduil-veil.sys.mjs").read_text(encoding="utf-8")
    assert ':not(#tranduil-veiled):not(#tranduil-veiled):not(#tranduil-veiled) { display: none !important; }' in store
    assert '"hidden.json"' in store and "safeForUntrustedWebProcess: true" in store
    ui = (ROOT / "zen" / "tranduil-veil.js").read_text(encoding="utf-8")
    assert "Click anything to hide it   Alt-click all like it" in ui
    assert "Hidden on this site — rest on a line to see it" in ui and "Nothing is hidden here." in ui
    keys = (ROOT / "zen" / "tranduil-keys.js").read_text(encoding="utf-8")
    assert '["H", "accel,shift", "Tranduil:HideElements"' in keys
    assert '["U", "accel,shift", "Tranduil:HiddenOnThisSite"' in keys
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert 'sw("Move and resize with Hide Elements", "tranduil.hiding.shapes"' in settings


def test_the_menu_button_opens_searchs_menu_bar():
    # Windows has no menu bar: the column's menu button opens Search's (App.swift:103-640) as one
    # menu, File, Edit, View, Tabs, Bookmarks and History each a submenu, then Search's app menu's
    # Settings…, Passwords… and Quit. Firefox's own panel stays for update notices only.
    js = (zapply.ROOT / "zen" / "tranduil-menu.js").read_text(encoding="utf-8")
    for menu in ('"File"', '"Edit"', '"View"', '"Tabs"', '"Bookmarks"', '"History"'):
        assert menu in js, menu
    for words in ('"New Private Tab"', '"Open Address…"', '"Open File…"', '"Bring Things Over…"',
                  '"Save Page As…"', '"Print…"', '"Paste and Match Style"', '"Copy Clean Link"',
                  '"Find on Page…"', '"Show Tabs in Sidebar"', '"Reload Page From Origin"', '"Reading Mode"',
                  '"Float Video"', '"Hide Elements…"', '"Hidden on This Site…"', '"Web Inspector"',
                  '"JavaScript Console"', '"Inspect Element"', '"Search Tabs…"', '"Rename Tab"',
                  '"Copy as Markdown Link"', '"Paste and Go"', '"Put Tab to Sleep"', '"Stop Sound in Tab"',
                  '"Bookmark All Tabs…"', '"Show Bookmarks…"', '"Show History…"', '"Downloads…"',
                  '"Clear Browsing Data…"', '"Recently Closed"', '"About Tranduil"', '"Settings…"',
                  '"Passwords…"', '"Quit Tranduil"', '"Darken This Site"', '"Pause Darkening"'):
        assert words in js, words
    # The button opens ours; Firefox's toggle is what its mousedown and Enter call (panelUI.js:330).
    assert "PanelUI.toggle = " in js
    # Never Search's name for the product: Tranduil's About and Quit.
    assert "About Search" not in js and "Quit Search" not in js
    assert "tranduil-menu.js" in zapply.WINDOW_SCRIPTS


def test_the_tabs_menu_has_searchs_split_view_items():
    # App.swift:395-427 and Browser.swift:5488-5830: Split Current Page (which says Separate Split
    # Tabs on a split), Add Page to Split View on a split with room, Focus Left and Right Page, Swap
    # Pages, Separate Split Tabs, Close Both (or All) Pages. Ctrl+Alt+N is Search's Option+Cmd+N,
    # and on a split it separates it, as Search's does: Zen's own key there only added a page.
    menu = (zapply.ROOT / "zen" / "tranduil-menu.js").read_text(encoding="utf-8")
    for words in ('"Split Current Page"', '"Separate Split Tabs"', '"Add Page to Split View"', '"Focus Left Page"',
                  '"Focus Right Page"', '"Swap Pages"', '"Close Both Pages"', '"Close All Pages"'):
        assert words in menu, words
    split = (zapply.ROOT / "zen" / "tranduil-split.js").read_text(encoding="utf-8")
    for part in ("window.TranduilSplit = ", "key()", "addPage()", "focus(onLeft)", "swap()", "separate()", "closeAll()",
                 "window.gZenViewSplitter", ".createEmptySplit(", ".unsplitCurrentView()", "MAX_TABS"):
        assert part in split, part
    keys = (zapply.ROOT / "zen" / "tranduil-keys.js").read_text(encoding="utf-8")
    assert '["N", "accel,alt", "Tranduil:SplitPage"' in keys and '"zen-new-empty-split-view"' in keys
    assert "tranduil-split.js" in zapply.WINDOW_SCRIPTS
def test_the_spaces_at_the_foot_are_searchs():
    """Search's SpaceDot and SpaceButtons (Spaces.swift:1364-1900): Zen's row of space buttons drawn
    Search's way, the dot by default, a button per space, dots and the + as switches in Settings."""
    assert "tranduil-spacebar.js" in zapply.WINDOW_SCRIPTS
    assert zapply.SPACEBAR_FILES == ("tranduil-spacebar.sys.mjs",)
    script = (ROOT / "zen" / "tranduil-spacebar.js").read_text(encoding="utf-8")
    assert "chrome://browser/content/zen-styles/tranduil-spacebar.sys.mjs" in script
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    for row in ('sw("One button per space", "tranduil.spaces.buttons"',
                'sw("Other spaces as dots", "tranduil.spaces.dots"',
                'sw("A + after the last space", "tranduil.spaces.plus"'):
        assert row in settings
    look = (ROOT / "zen" / "tranduil-look.css").read_text(encoding="utf-8")
    assert '#zen-workspaces-button[tranduil-spacebar="dot"]' in look
    assert "#zen-workspaces-button[tranduil-dots]" in look


def test_spacebar_files_are_shipped(tmp_path):
    zen = tmp_path / "zen"
    (zen / "src" / "zen" / "common").mkdir(parents=True)
    (zen / "src" / "zen" / "common" / "jar.inc.mn").write_text(
        "        content/browser/zen-styles/zen-browser-ui.css    (x)\n", encoding="utf-8")
    for name in zapply.SPACEBAR_FILES:
        zapply.add_content_file(zen, name, (ROOT / "zen" / "spacebar" / name).read_text(encoding="utf-8"))
    jar = (zen / "src" / "zen" / "common" / "jar.inc.mn").read_text(encoding="utf-8")
    assert "content/browser/zen-styles/tranduil-spacebar.sys.mjs" in jar


def test_the_wall_behind_a_blank_tab_is_searchs():
    """Search's HomeTheme (HomeTheme.swift, ThemesPage.swift): off, a solid colour, a gradient or a
    picture behind a blank tab, with Intensity, from a Themes section in Settings."""
    assert "tranduil-wall.js" in zapply.WINDOW_SCRIPTS
    assert zapply.WALL_FILES == ("tranduil-wall.sys.mjs",)
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert 'id: "themes"' in settings
    assert 'pick("Behind the blank tab", "tranduil.home.theme"' in settings
    assert "The blank tab stays plain." in settings
    assert "chrome://browser/content/zen-styles/tranduil-wall.sys.mjs" in settings
    look = (ROOT / "zen" / "tranduil-look.css").read_text(encoding="utf-8")
    assert ".browserStack > .tranduil-wall[shown]" in look
    script = (ROOT / "zen" / "tranduil-wall.js").read_text(encoding="utf-8")
    # Nothing loads behind the wall: it is drawn in the window, over the empty page.
    assert "isBlankPageURL" in script


def test_the_ad_blocker_is_searchs_with_its_own_list():
    """Search's Shield (Shield.swift): its own list, part of the browser, nothing downloaded; third
    parties stopped before a request goes; off per site from the tab menu and Settings."""
    assert "tranduil-shield.js" in zapply.WINDOW_SCRIPTS
    assert set(zapply.SHIELD_FILES) == {"tranduil-filters.sys.mjs", "tranduil-shield-rules.sys.mjs", "tranduil-shield-child.sys.mjs",
                                        "tranduil-shield.sys.mjs", "tranduil-youtube.sys.mjs", "tranduil-youtube-child.sys.mjs",
                                        "tranduil-lists.sys.mjs"}
    parent = (ROOT / "zen" / "shield" / "tranduil-shield.sys.mjs").read_text(encoding="utf-8")
    assert '"http-on-modify-request"' in parent
    # The network rule: the blocker never fetches a list.
    for code in (parent, (ROOT / "zen" / "shield" / "tranduil-shield-rules.sys.mjs").read_text(encoding="utf-8")):
        body = code.split("*/", 1)[1]
        assert "fetch(" not in body and "XMLHttpRequest" not in body and "newChannel" not in body
    menu = (ROOT / "zen" / "tranduil-tabmenu.js").read_text(encoding="utf-8")
    assert '"tranduil-tab-info", "tranduil-tab-shield"' in menu
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert 'sw("Block ads and trackers", "tranduil.shield.on"' in settings
    assert "Sites it's off for" in settings


def test_the_welcome_and_set_up_like_arc_are_searchs():
    """Search's WelcomePanel (Welcome.swift) over the window on first start, and Set Up Like Arc
    (SettingsIndex.swift) in the welcome and in Settings › Spaces & Pins, with one Undo."""
    assert "tranduil-welcome.js" in zapply.WINDOW_SCRIPTS
    assert zapply.ARC_FILES == ("tranduil-arc.sys.mjs", "tranduil-arc-prefs.sys.mjs")
    assert zapply.WELCOME_FILES == ("tranduil-welcome.xhtml", "tranduil-welcome.css", "tranduil-welcome.mjs")
    page = (ROOT / "zen" / "welcome" / "tranduil-welcome.xhtml").read_text(encoding="utf-8")
    for words in ("Bring things over.", "Two ways to hold it.", "Coming from Arc?", "Links from other apps."):
        assert words in page
    script = (ROOT / "zen" / "tranduil-welcome.js").read_text(encoding="utf-8")
    assert '"tranduil.welcomed"' in script
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert 'label: "Set Up Like Arc"' in settings
    assert 'migratorKey: "arc"' in settings


def test_headless_profiles_skip_the_welcome():
    import zshot
    assert 'user_pref("tranduil.welcomed", true);' in zshot.user_js(1, None)


def test_the_welcome_is_for_a_new_profile_only():
    # Search shows its welcome on first launch only (browser.welcoming). A profile that was in use
    # before the welcome came in never gets it: it is marked welcomed and nothing covers the window.
    script = (ROOT / "zen" / "tranduil-welcome.js").read_text(encoding="utf-8")
    assert "resource://gre/modules/ProfileAge.sys.mjs" in script
    assert ".created" in script
    assert 'Services.prefs.setBoolPref(PREF, true)' in script


def test_second_batch_of_searchs_gaps():
    """Ctrl+Z reopens a closed tab (Search's tabs.undoReopens); a pin's Keep in Every Space; saved
    passwords offered under the field, not filled as the page opens; Capture… and Edit Site Style…
    in View (App.swift:316-333)."""
    assert "tranduil-undoclose.js" in zapply.WINDOW_SCRIPTS
    assert zapply.PREFS["signon.autofillForms"] is False
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert 'sw("Ctrl+Z reopens a closed tab", "tranduil.tabs.undoReopens"' in settings
    assert 'sw("Fill in sign-ins as the page opens", "signon.autofillForms"' in settings
    menu = (ROOT / "zen" / "tranduil-tabmenu.js").read_text(encoding="utf-8")
    assert '"context_zen-add-essential": "Keep in Every Space"' in menu
    assert '"context_zen-remove-essential": "Only in This Space"' in menu
    view = (ROOT / "zen" / "tranduil-menu.js").read_text(encoding="utf-8")
    assert 'item("Capture…", "Browser:Screenshot"' in view
    assert 'item("Edit Site Style…", editSiteStyle' in view


def test_third_batch_of_searchs_gaps():
    """What plays in other tabs at the column's foot (Player.swift); Keep This Site Awake in the tab
    menu, never slept or closed on its own (Sleep.swift); the video floating out of a tab you leave,
    also in Set Up Like Arc."""
    assert "tranduil-player.js" in zapply.WINDOW_SCRIPTS
    player = (ROOT / "zen" / "tranduil-player.js").read_text(encoding="utf-8")
    assert "mediaController" in player
    menu = (ROOT / "zen" / "tranduil-tabmenu.js").read_text(encoding="utf-8")
    assert '"tranduil-tab-awake", "Keep This Site Awake"' in menu
    options = (ROOT / "zen" / "tranduil-options.js").read_text(encoding="utf-8")
    assert "window.TranduilAwake.keeps(tab)" in options
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert 'pick("Float the video on its own", "media.videocontrols.picture-in-picture.enable-when-switching-tabs.enabled"' in settings


def test_an_empty_split_page_offers_open_tabs_as_searchs():
    """Search's OpenTabs (SplitView.swift:424-523): "Or bring in an open tab" under the field on the
    empty page of a split, picked as a result of the field is, so Zen fills the page with it."""
    assert "tranduil-splitpick.js" in zapply.WINDOW_SCRIPTS
    assert zapply.SPLITPICK_FILES == ("tranduil-splitpick.sys.mjs",)
    script = (ROOT / "zen" / "tranduil-splitpick.js").read_text(encoding="utf-8")
    assert '"Or bring in an open tab"' in script
    assert "gURLBar._zenHandleUrlbarClose?.(true, true);" in script
    # The pick is told to the field before the tab changes, or Zen reads the switch as leaving.
    assert script.index("_zenHandleUrlbarClose?.(true, true)") < script.index("gBrowser.selectedTab = tab;")


def test_the_bookmarks_menu_lists_the_bookmarks():
    # Bookmarks.swift:1856-2120 (BookmarkMenu): after the Bookmarks menu's own items, a line, then
    # the bookmarks. A folder opens as a submenu, filled as it opens: "Empty" when it holds nothing,
    # and "Open All in New Tabs" at its foot when it holds two bookmarks or more. A bookmark wears its
    # site's icon, or its first letter when the icon isn't kept. Firefox keeps three roots (the bar,
    # the menu, other bookmarks); Search keeps one list, so they read as one, the bar's first.
    menu = (zapply.ROOT / "zen" / "tranduil-menu.js").read_text(encoding="utf-8")
    for part in ('"Empty"', '"Open All in New Tabs"', "PlacesUtils.getFolderContents(",
                 "PlacesUtils.bookmarks.toolbarGuid", "PlacesUtils.bookmarks.menuGuid",
                 "PlacesUtils.bookmarks.unfiledGuid", "getFaviconForPage", "folder:"):
        assert part in menu, part


def test_pins_show_the_count_a_page_puts_in_its_title_as_searchs():
    """Search's UnreadBadge (UnreadBadge.swift; Side.swift:3172-3176): "(3) WhatsApp" hangs a red 3
    from the pin's icon; not while it sleeps; Settings turns it off."""
    assert "tranduil-unread.js" in zapply.WINDOW_SCRIPTS
    assert zapply.UNREAD_FILES == ("tranduil-unread.sys.mjs",)
    script = (ROOT / "zen" / "tranduil-unread.js").read_text(encoding="utf-8")
    assert '"tranduil.pins.counts"' in script
    assert 'tab.hasAttribute("zen-essential") && !tab.hasAttribute("pending")' in script
    look = zapply.LOOK.read_text(encoding="utf-8")
    assert '.tabbrowser-tab[zen-essential="true"][tranduil-unread] .tab-icon-stack::after' in look
    assert "content: var(--tr-unread);" in look
    assert "pointer-events: none;" in look
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert 'sw("Show counts on pins", "tranduil.pins.counts"' in settings


def test_a_swipe_back_closes_a_tab_a_link_opened_as_searchs():
    """Search's armSwipeClose (Browser.swift:6886-6910): only the swipe closes it, with a cross in
    the disc, and lands on the tab viewed before; Zen's close on every kind of back is off."""
    assert "tranduil-swipe.js" in zapply.WINDOW_SCRIPTS
    assert zapply.SWIPE_FILES == ("tranduil-swipe.sys.mjs",)
    assert zapply.PREFS["zen.tabs.close-on-back-with-no-history"] is False
    script = (ROOT / "zen" / "tranduil-swipe.js").read_text(encoding="utf-8")
    assert "animation.canGoBack = function" in script
    assert "gestures.processSwipeEvent = function" in script
    assert 'setAttribute("d", CROSS)' in script
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert 'sw("Swipe back closes a tab a link opened", "tranduil.tabs.swipeBackCloses"' in settings


def test_downloads_open_as_searchs_from_a_door_at_the_foot():
    """Search's FetchDoor and DownloadsFloat (Fetching.swift:831-1000; DownloadsFloat.swift): a door
    while files come in, and Downloads in a tab, floating by the button, or in the side panel."""
    assert "tranduil-downloads.js" in zapply.WINDOW_SCRIPTS
    assert zapply.DOWNLOADS_FILES == ("tranduil-downloads.sys.mjs",)
    assert zapply.PREFS["zen.downloads.download-animation"] is False
    assert zapply.PREFS["browser.download.autohideButton"] is True
    script = (ROOT / "zen" / "tranduil-downloads.js").read_text(encoding="utf-8")
    # Ctrl+Shift+J and Downloads… in the menu run Tools:Downloads, which runs this.
    assert "BrowserCommands.downloadsUI = () => show();" in script
    # Zen's Library takes Tools:Downloads on the way down (zen-sets.js): the window hears it first.
    assert 'window.addEventListener("command", event => {' in script
    assert 'switchToTabHavingURI("about:downloads", true' in script
    look = zapply.LOOK.read_text(encoding="utf-8")
    assert "#tranduil-downloads-button {" in look
    assert "#zen-library-download-list {" in look
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert 'pick("Open Downloads", "tranduil.downloads.open"' in settings


def test_websites_open_in_a_side_panel_as_searchs():
    """Search's SidePanel (SidePanel.swift; App.swift:276-289; TabBar.swift:2622-2624): View › Side
    Panel and Open in Side Panel put a site beside the page, signed in as the space is."""
    assert "tranduil-sidepanel.js" in zapply.WINDOW_SCRIPTS
    assert zapply.SIDEPANEL_FILES == ("tranduil-sidepanel.sys.mjs",)
    script = (ROOT / "zen" / "tranduil-sidepanel.js").read_text(encoding="utf-8")
    assert 'b.setAttribute("remote", "true");' in script
    assert 'b.setAttribute("usercontextid", String(userContextId));' in script
    assert "tabbox.after(outer);" in script
    menu = (ROOT / "zen" / "tranduil-menu.js").read_text(encoding="utf-8")
    assert 'menu("Side Panel", [' in menu
    tabmenu = (ROOT / "zen" / "tranduil-tabmenu.js").read_text(encoding="utf-8")
    assert 'item("tranduil-tab-sidepanel", "Open in Side Panel"' in tabmenu
    assert '"tranduil-tab-sidepanel"' in tabmenu.split("const ORDER = [")[1].split("];")[0]
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert 'sw("Websites in the side panel", "tranduil.sidepanel.sites"' in settings
    look = zapply.LOOK.read_text(encoding="utf-8")
    assert "#tranduil-sidepanel-card {" in look


def test_tabs_across_the_top_are_searchs_strip():
    # TabBar.swift and Design.swift (Metrics): with Show Tabs in Sidebar off (zen.tabs.vertical
    # false) the tabs run across the top in a 52-high strip, after 100 kept for the window's
    # buttons, each 186 wide down to 36, 28 high, radius 9, 2 apart; the plus right after them,
    # seen only while the pointer is in the strip; back, forward, reload and the rest at the far
    # end; the page under it edge to edge, not a card (Browser.asCards needs the sidebar). Zen no
    # longer lays tabs out on top itself: left alone the tab list was 0 wide and the window empty.
    look = (ROOT / "zen" / "tranduil-look.css").read_text(encoding="utf-8")
    assert '@media not -moz-pref("zen.tabs.vertical")' in look
    block = look.split('@media not -moz-pref("zen.tabs.vertical")', 1)[1]
    for part in ("#browser", "flex-direction: column", "--tr-strip: 52px", "--tr-lights: 100px",
                 "--tr-tab-width: 186px", "--tr-tab-least: 36px", "#tabs-newtab-button",
                 "--zen-element-separation: 0px", "#zen-tabs-wrapper", "toolbarspring"):
        assert part in block, part
    for part in ("--tr-pin-width: 30px", "::part(items-wrapper)", ':root[zen-compact-mode="true"] #navigator-toolbox',
                 "zen-has-hover"):
        assert part in block, part
    column = (ROOT / "zen" / "tranduil-column.js").read_text(encoding="utf-8")
    assert ".workspace-arrowscrollbox" in column and 'setAttribute("orient", orient)' in column
    assert "ensureElementIsVisible" in column


def test_the_strip_is_polished_as_searchs():
    # TabBar.swift and the strip inventory: the empty strip moves the window (DragStrip); tabs closed
    # from the row keep their width until 0.5 s passes with no other close (TabBar.hold); the plus
    # grows in from 0.7 at its left; Shorter tab bar is 36 high; back, forward and reload can sit by
    # the window's buttons (Settings › Appearance › Advanced); the strip's right-click menu says
    # "Tab Settings…" and has no folder or fold items (ColumnMenu.make(strip: true)).
    look = (ROOT / "zen" / "tranduil-look.css").read_text(encoding="utf-8")
    block = look.split('@media not -moz-pref("zen.tabs.vertical")', 1)[1]
    for part in ("-moz-window-dragging: drag", "[tranduil-held]", "--tr-held", "scale: 0.7",
                 '-moz-pref("tranduil.strip.short")', "--tr-strip: 36px", '-moz-pref("tranduil.strip.helmLeft")'):
        assert part in block, part
    column = (ROOT / "zen" / "tranduil-column.js").read_text(encoding="utf-8")
    for part in ("tranduil-held", "--tr-held", "500", '"Tab Settings…"'):
        assert part in column, part
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert 'sw("Shorter tab bar", "tranduil.strip.short"' in settings
    assert 'sw("Back, forward and reload on the left", "tranduil.strip.helmLeft"' in settings


def test_glass_lets_the_desktop_through_as_searchs_does():
    # Settings › Glass turns on Windows' backdrop. Search's glass is a blur of what is behind the
    # window (Glass.swift:19, BehindWindow), which on Windows is acrylic, not Mica (backdrop 2).
    assert zapply.PREFS["widget.windows.mica"] is False  # off unless asked for
    assert zapply.PREFS["widget.windows.mica.toplevel-backdrop"] == 2
    look = zapply.LOOK.read_text(encoding="utf-8")
    glass = look[look.index("@media (-moz-windows-mica)"):]
    # The frame stops painting solid grey: the glass wears it at (1 - clear 0.5) * mostTint 0.31
    # (Glass.swift:112-129, Prefs.swift:2115), and the page's card stays opaque.
    assert "#zen-main-app-wrapper" in glass
    # Dark: Search's tint, the frame at 15.5%. Light: Windows' acrylic is mid-grey where the Mac's
    # light glass is near-white, so the frame's white goes on at 70% to read as Search's (Tom, 18 Dec).
    assert "light-dark(rgb(244 244 244 / 0.7), rgb(19 19 19 / 0.155))" in glass


def test_a_tab_is_carried_along_the_strip_as_searchs():
    # TabBar.swift:1435-1837 (Carried): past 5 of travel the tab follows the hand, raised with a shadow
    # of black 14%, radius 12, 4 down; the others make way on settle as it passes half of a step; every
    # tab wears the tile grey while one is carried; Escape puts it back; more than 8 above or below the
    # strip lifts it (40%), and let go there it becomes a window of its own. Pins stay in the strip.
    column = (ROOT / "zen" / "tranduil-column.js").read_text(encoding="utf-8")
    for part in ("tranduil-carrying", "tranduil-lifted", "moveTabBefore", "moveTabAfter",
                 "replaceTabWithWindow", '"Escape"', "TRAVEL = 5", "SLACK = 8"):
        assert part in column, part
    look = (ROOT / "zen" / "tranduil-look.css").read_text(encoding="utf-8")
    block = look.split('@media not -moz-pref("zen.tabs.vertical")', 1)[1]
    for part in ("[tranduil-carrying]", "[tranduil-carried]", "[tranduil-lifted]", "0 4px 12px rgba(0, 0, 0, 0.14)",
                 "opacity: 0.4"):
        assert part in block, part


def test_tabs_closed_by_themselves_are_kept_as_searchs_archive():
    """Search's Archive (Archive.swift): a tab Tranduil closes for being left alone goes into History ›
    Archived Tabs… first; never a private window's; the item only while tabs close by themselves."""
    assert zapply.ARCHIVE_FILES == ("tranduil-archive.sys.mjs", "tranduil-archive.xhtml", "tranduil-archive.css", "tranduil-archive.mjs")
    options = (ROOT / "zen" / "tranduil-options.js").read_text(encoding="utf-8")
    assert options.index("archive(tab);") < options.index("gBrowser.removeTab(tab, { animate: false });")
    assert "if (PrivateBrowsingUtils.isWindowPrivate(window)) {" in options
    menu = (ROOT / "zen" / "tranduil-menu.js").read_text(encoding="utf-8")
    assert 'item("Archived Tabs…", () => switchToTabHavingURI(ARCHIVE, true), {' in menu
    module = (ROOT / "zen" / "archive" / "tranduil-archive.sys.mjs").read_text(encoding="utf-8")
    assert '"browser:purge-session-history"' in module


def test_the_bookmarks_bar_can_live_in_the_column_as_searchs():
    """Search's SideBookmarks (BookmarksBar.swift:328-560): the bar's bookmarks and folders as rows
    under the pins, folders opening in place; the bar across the top goes while they're there."""
    assert "tranduil-sidemarks.js" in zapply.WINDOW_SCRIPTS
    assert zapply.SIDEMARKS_FILES == ("tranduil-sidemarks.sys.mjs",)
    script = (ROOT / "zen" / "tranduil-sidemarks.js").read_text(encoding="utf-8")
    assert "PlacesUtils.bookmarks.toolbarGuid" in script
    assert "essentials.after(el);" in script
    look = zapply.LOOK.read_text(encoding="utf-8")
    assert ":root[tranduil-sidemarks] #PersonalToolbar {" in look
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert 'sw("Show the bookmarks bar in the sidebar", "tranduil.bookmarks.side"' in settings


def test_the_look_has_every_block_closed():
    """A merge that drops a closing brace nests every rule after it inside the block left open, and
    they all stop applying without a word (18 Dec 2026: the strip's block took the sidebar bookmarks
    and Glass with it)."""
    import re
    text = re.sub(r"/\*.*?\*/", "", zapply.LOOK.read_text(encoding="utf-8"), flags=re.S)
    depth = 0
    for ch in text:
        depth += {"{": 1, "}": -1}.get(ch, 0)
        assert depth >= 0
    assert depth == 0


def test_tab_groups_are_searchs():
    # TabGroup.swift, TabGroups.swift, Side.swift, TabBar.swift:2091-2113, Browser.swift:7824-7860:
    # ordinary tabs gather in named groups, above the tabs in none. A new group is "Group N", without
    # a colour, its name ready to type. Its heading folds it; its menu: New Tab in Group, Rename
    # Group, Expand or Collapse Group, Colour, Ungroup Tabs, Close Group. A tab's menu: Move to Group,
    # with New Group, the groups, Remove from Group. Colours None, Blue, Green, Orange, Red, Violet,
    # at 7% (11% dark). Ctrl+Alt+[ and ] fold and unfold them all. Firefox's own tab groups carry them.
    assert zapply.PREFS["browser.tabs.groups.enabled"] is True
    assert "tranduil-groups.js" in zapply.WINDOW_SCRIPTS
    groups = (ROOT / "zen" / "tranduil-groups.js").read_text(encoding="utf-8")
    for part in ('"Move to Group"', '"New Group"', '"Remove from Group"', '"New Tab in Group"', '"Rename Group"',
                 '"Expand Group"', '"Collapse Group"', '"Colour"', '"Ungroup Tabs"', '"Close Group"',
                 "`Group ${", '["None", "gray"]', '["Violet", "purple"]', "window.TranduilGroups = ", "split-view-group"):
        assert part in groups, part
    keys = (ROOT / "zen" / "tranduil-keys.js").read_text(encoding="utf-8")
    assert '"Tranduil:FoldAllGroups"' in keys and '"Tranduil:UnfoldAllGroups"' in keys
    tabmenu = (ROOT / "zen" / "tranduil-tabmenu.js").read_text(encoding="utf-8")
    assert '"tranduil-tab-group"' in tabmenu and '"context_moveTabToGroup"' in tabmenu
    menu = (ROOT / "zen" / "tranduil-menu.js").read_text(encoding="utf-8")
    assert '"Fold All Groups"' in menu and '"Unfold All Groups"' in menu
    look = (ROOT / "zen" / "tranduil-look.css").read_text(encoding="utf-8")
    assert "tab-group:not([split-view-group])" in look
    strip = look.split('@media not -moz-pref("zen.tabs.vertical")', 1)[1]
    assert "tab-group:not([split-view-group])" in strip


SETTINGS = ROOT / "zen" / "settings" / "tranduil-settings.mjs"


def test_firefox_startup_finds_the_install_time_pref():
    # BrowserGlue.sys.mjs:475 reads app.update.checkInstallTime.days with no fallback. Firefox's
    # branding sets it; Tranduil's didn't, so that startup step threw and took Firefox's content
    # blocking switcher (Settings > Block trackers: Strict) down with it.
    assert zapply.PREFS["app.update.checkInstallTime.days"] == 63


def test_click_trackers_have_a_list_to_remove():
    # Settings > Remove click trackers: Firefox's list only comes over Remote Settings, which
    # Tranduil's network rule keeps closed, so it was empty. Search's own list (CleanLink.swift:12-15).
    names = set(zapply.PREFS["privacy.query_stripping.strip_list"].split(" "))
    assert names == {"fbclid", "gclid", "dclid", "gbraid", "wbraid", "msclkid", "yclid", "twclid",
                     "ttclid", "mc_eid", "igshid", "igsh", "_hsenc", "_hsmi", "mkt_tok"}


def test_settings_buttons_reach_what_they_say():
    settings = SETTINGS.read_text(encoding="utf-8")
    # Proxy details: the pane with the connection settings, not Account and sync.
    assert 'openInBrowser("about:preferences#connectionSecurity")' in settings
    # Developer Tools: gDevToolsBrowser isn't a window global; the window's own command is.
    assert "gDevToolsBrowser" not in settings
    assert 'getElementById("key_toggleToolbox")' in settings
    # Zen reads the tab-drop pref once, when the window opens (ZenViewSplitter.mjs:154).
    drop = settings[settings.index('"zen.splitView.enable-tab-drop"'):]
    assert "after a restart" in drop[:200]


def test_closing_a_tab_switch_sets_zens_own_choice_too():
    # Zen's zen.tabs.select-recently-used-on-close (zen.yaml, on) is checked before Firefox's
    # selectOwnerOnClose (Tabbrowser.sys.mjs:7572), so the row has to set both or it does nothing.
    settings = SETTINGS.read_text(encoding="utf-8")
    row = settings[settings.index('sw("Closing a tab goes back to the one before"'):]
    row = row[:row.index("}),") + 3]
    assert '"browser.tabs.selectOwnerOnClose"' in row
    assert '"zen.tabs.select-recently-used-on-close"' in row


def test_translation_can_fetch_its_language_list():
    # Settings > Offer to translate pages: the copy built into Firefox has only version 1 and 2
    # models; Firefox 162 needs 3 (TranslationsParent.sys.mjs:791), so the lists must be fetched.
    edits = "".join(new for _, _, new in zapply.ENGINE_EDITS if "TRANDUIL_SECURITY_LISTS" in new)
    assert '"main/translations-models-v2"' in edits
    assert '"main/translations-wasm-v2"' in edits
    network = (ROOT / "docs" / "network.md").read_text(encoding="utf-8")
    assert "main/translations-models-v2" in network


def test_spaces_switch_says_when_it_stays_on():
    settings = SETTINGS.read_text(encoding="utf-8")
    row = settings[settings.index('sw("Spaces", "tranduil.spaces.on"'):]
    assert "more than one space" in row[:400]


def test_bring_things_over_opens_from_settings():
    # Opened with the Settings page's own window, Firefox's wizard threw NS_ERROR_ILLEGAL_VALUE.
    settings = SETTINGS.read_text(encoding="utf-8")
    assert "showMigrationWizard(window," not in settings
    assert settings.count("showMigrationWizard(null,") == 2


def test_dark_follows_tranduils_appearance_not_windows():
    # Ctrl+Shift+D and the home wall asked Windows whether it's dark; Tranduil's Appearance
    # (zen.view.window.scheme: 0 dark, 1 light, 2 as Windows) is what decides.
    for name in ("tranduil-dusk.js", "tranduil-wall.js"):
        text = (ROOT / "zen" / name).read_text(encoding="utf-8")
        assert "zen.view.window.scheme" in text, name


def test_glass_tints_the_frame_once():
    # The tint lay on the wrapper and again on Zen's background layers under it: 28.6%, not 15.5%.
    look = zapply.LOOK.read_text(encoding="utf-8")
    glass = look[look.index("@media (-moz-windows-mica)"):]
    glass = glass[:glass.index("\n}\n") + 3] if "\n}\n" in glass else glass
    assert glass.count("light-dark(rgb(244 244 244 / 0.7)") == 1
    assert "background: transparent !important" in glass


def test_bookmarks_bar_row_shows_at_once_and_on_blank_tabs():
    settings = SETTINGS.read_text(encoding="utf-8")
    row = settings[settings.index('"Show the bookmarks bar"'):]
    row = row[:row.index("}),") + 3]
    assert "setToolbarVisibility" in row
    # Tranduil's new tab is about:blank, which Firefox doesn't count as a new-tab page.
    edits = [new for rel, old, new, *_ in zapply.ENGINE_EDITS if rel.endswith("browser-places.js")]
    assert any('"about:blank"' in new and "isOnNewTabPage" in new for new in edits)


def test_window_buttons_stay_in_the_column_on_the_right():
    # Settings > Tabs: Right. Zen moves the window's buttons into the bar above the page, which
    # Tranduil keeps 8 high, so they vanished. Search keeps them in the column, at its own left
    # (App.swift:1821-1825).
    new = "".join(n for rel, _, n, *_ in zapply.SOURCE_EDITS if rel.endswith("ZenVerticalTabsManager.mjs"))
    assert "Tranduil: on the right the window's buttons stay in the column" in new
    assert "topButtons.prepend(windowButtons)" in new


def test_remote_settings_lists_replace_an_older_copy(tmp_path):
    # An older Tranduil's list block (5 lists) already in the file, as a build from an older
    # checkout leaves it: applying today's must leave one block, today's, not two side by side
    # ("redeclaration of const" stopped Remote Settings and the add-on manager at startup).
    z = zen_tree(tmp_path)
    f = z / "engine" / "services" / "settings" / "RemoteSettingsClient.sys.mjs"
    f.parent.mkdir(parents=True, exist_ok=True)
    older = (
        "const lazy = {};\n\n"
        "// Tranduil: the only lists fetched from Remote Settings (design section 4, docs/network.md).\n"
        "const TRANDUIL_SECURITY_LISTS = new Set([\n"
        '  "security-state/onecrl",\n'
        "]);\n"
        "function tranduilSecurityList(client) {\n"
        "  return TRANDUIL_SECURITY_LISTS.has(`${client.bucketName}/${client.collectionName}`);\n"
        "}\n"
        "\nmore();\n")
    f.write_text(older, encoding="utf-8")
    edit = tuple(e for e in zapply.ENGINE_EDITS
                 if e[0] == "services/settings/RemoteSettingsClient.sys.mjs" and "TRANDUIL_SECURITY_LISTS = " in e[2])
    zapply.apply_engine_edits(z, edit)
    zapply.apply_engine_edits(z, edit)
    text = f.read_text(encoding="utf-8")
    assert text.count("const TRANDUIL_SECURITY_LISTS") == 1
    assert '"main/translations-models-v2"' in text
    assert text.endswith("\nmore();\n")


def test_a_pref_zen_sets_only_sometimes_is_set_always(tmp_path):
    # Zen defines app.update.checkInstallTime.days only "defined(MOZILLA_OFFICIAL)"; changing its
    # value in place kept the condition, so a dev build had no such pref and Firefox's startup threw.
    z = zen_tree(tmp_path)
    f = z / "prefs" / "firefox" / "browser.yaml"
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text("- name: app.update.checkInstallTime.days\n  value: 63\n"
                 "  condition: \"defined(MOZILLA_OFFICIAL)\"\n\n- name: other\n  value: 1\n"
                 "  condition: \"defined(X)\"\n", encoding="utf-8")
    zapply.set_prefs(z, {"app.update.checkInstallTime.days": 63})
    text = f.read_text(encoding="utf-8")
    assert text.startswith("- name: app.update.checkInstallTime.days\n  value: 63\n\n")
    assert '  condition: "defined(X)"' in text  # others keep theirs


def test_a_page_that_does_not_load_says_so_as_searchs():
    """Search's Trouble and DNSRetry (Trouble.swift; DNSRetry.swift): Tranduil's page over Firefox's
    network error page, a failed lookup tried again on its own; over the certificate warning page,
    Search's question (Dialogs.untrusted): Go Back or Continue Anyway, a temporary exception only, never
    where Firefox forbids one, and this PC's own addresses let through."""
    assert "tranduil-trouble.js" in zapply.WINDOW_SCRIPTS
    assert zapply.TROUBLE_FILES == ("tranduil-trouble.sys.mjs", "tranduil-trouble-child.sys.mjs")
    child = (ROOT / "zen" / "trouble" / "tranduil-trouble-child.sys.mjs").read_text(encoding="utf-8")
    assert 'matches: ["about:neterror?*", "about:certerror?*"],' in child
    assert "doc.addCertException(true)" in child and "addCertException(false)" not in child
    assert 'query.get("s") != "badStsCert"' in child and "errorIsOverridable" in child
    assert "safeForUntrustedWebProcess: true," in child


def test_soundcloud_ads_are_stopped_as_searchs():
    """Search's SoundCloudAds (SoundCloudAds.swift): its own audio-ads address, its ad scripts on its
    pages only, its empty banner box."""
    shield = (ROOT / "zen" / "shield" / "tranduil-shield.sys.mjs").read_text(encoding="utf-8")
    assert "siteBlocked(host, channel.URI.pathQueryRef, topHost(channel))" in shield


def test_the_bookmarks_bar_is_searchs():
    # BookmarksBar.swift, Shortcuts.swift:399, SettingsIndex.swift:422-432: Bookmarks › Show Bookmarks
    # Bar turns the bar on and off; the bar is 30 high, its bookmarks 22 high, radius 6, 2 apart, 10 in
    # from its ends, titles at 12 up to 150 wide, a folder with its muted mark and a faint chevron;
    # what doesn't fit goes in a » menu; a right-click on the bar gives New Folder…, Show Icons Only,
    # Show Bookmarks… and Hide Bookmarks Bar; Settings › Appearance › Advanced has Show icons only.
    menu = (ROOT / "zen" / "tranduil-menu.js").read_text(encoding="utf-8")
    assert '"Show Bookmarks Bar"' in menu
    assert "tranduil-bar.js" in zapply.WINDOW_SCRIPTS
    bar = (ROOT / "zen" / "tranduil-bar.js").read_text(encoding="utf-8")
    for part in ('"New Folder…"', '"Show Icons Only"', '"Show Bookmarks…"', '"Hide Bookmarks Bar"',
                 '"tranduil.bookmarks.iconsOnly"', "window.TranduilBar = ", '"browser.toolbars.bookmarks.visibility"'):
        assert part in bar, part
    look = (ROOT / "zen" / "tranduil-look.css").read_text(encoding="utf-8")
    for part in ("#PersonalToolbar", "--tr-bar: 30px", "#PlacesChevron", ':root[tranduil-bar-icons]'):
        assert part in look, part
    assert ':root[tranduil-sidemarks] #PersonalToolbar' in look
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert 'sw("Show icons only on the bookmarks bar", "tranduil.bookmarks.iconsOnly"' in settings


def test_the_small_window_takes_its_own_keys_as_searchs():
    """Search's LittleWindow.take (Little.swift:445-548): Ctrl+O keeps it, Escape closes it; Open File
    keeps Ctrl+O in the main window."""
    assert "tranduil-little.js" in zapply.WINDOW_SCRIPTS
    assert zapply.LITTLE_FILES == ("tranduil-little.sys.mjs",)
    script = (ROOT / "zen" / "tranduil-little.js").read_text(encoding="utf-8")
    assert 'document.documentElement.hasAttribute("zen-little-window")' in script
    assert "little.openInSpace();" in script


def test_markdown_files_are_shown_as_pages_as_searchs():
    """Search's local Markdown (LocalMarkdownView.swift): a .md file from this PC in the reading look."""
    assert "tranduil-markdown.js" in zapply.WINDOW_SCRIPTS
    assert zapply.MARKDOWN_FILES == ("tranduil-markdown.sys.mjs", "tranduil-markdown-child.sys.mjs")
    child = (ROOT / "zen" / "markdown" / "tranduil-markdown-child.sys.mjs").read_text(encoding="utf-8")
    assert '"file:///*"' in child


def test_your_own_filters_as_searchs_custom_filters():
    """Search's custom filters (CustomFilters.swift, FilterRules.swift): your rules, off unless turned
    on, applied by the blocker's request watcher and the page's hiding sheet, with the lists you
    subscribe to; only those lists are fetched, without cookies, and none is there to begin with."""
    assert "tranduil-filters.sys.mjs" in zapply.SHIELD_FILES and "tranduil-lists.sys.mjs" in zapply.SHIELD_FILES
    shield = (ROOT / "zen" / "shield" / "tranduil-shield.sys.mjs").read_text(encoding="utf-8")
    assert 'Services.prefs.getStringPref(MINE, "") + "\\n" + TranduilLists.text()' in shield
    assert "match(custom, {" in shield
    lists = (ROOT / "zen" / "shield" / "tranduil-lists.sys.mjs").read_text(encoding="utf-8")
    assert 'fetch(list, { credentials: "omit", cache: "no-store"' in lists
    assert "SIZE_LIMIT = 50_000_000" in lists
    assert "tranduil.shield.lists" not in (ROOT / "scripts" / "zapply.py").read_text(encoding="utf-8")
    settings_text = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert 'label: "Filter subscriptions"' in settings_text and '"Update now"' in settings_text
    child = (ROOT / "zen" / "shield" / "tranduil-shield-child.sys.mjs").read_text(encoding="utf-8")
    assert "hidingSheet(shared.cosmetic, location.hostname)" in child
    filters = (ROOT / "zen" / "shield" / "tranduil-filters.sys.mjs").read_text(encoding="utf-8")
    assert "fetch(" not in filters and "XMLHttpRequest" not in filters
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert 'sw("Your own filters", "tranduil.shield.custom"' in settings


def test_the_field_over_the_wall_and_behind_the_tabs_as_searchs():
    """Search's Field line and Show behind the tabs (ThemesPage.swift:290-335; Omnibox.swift:89-135)."""
    wall = (ROOT / "zen" / "tranduil-wall.js").read_text(encoding="utf-8")
    assert 'root.toggleAttribute("tranduil-wall-here", shown);' in wall
    assert '"tranduil.home.behindTabs"' in wall
    look = zapply.LOOK.read_text(encoding="utf-8")
    assert ":root[tranduil-wall-here][tranduil-field-upper] #urlbar#urlbar[open]" in look
    assert ":root[tranduil-wall-behind] #zen-main-app-wrapper {" in look
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert 'tuned("Field position", "fieldPosition"' in settings
    assert 'sw("Show behind the tabs", "tranduil.home.behindTabs"' in settings


def test_a_bookmark_on_the_bar_has_searchs_menu():
    # BookmarksBar.swift:245-330 (BookmarkActions): a bookmark's menu and a folder's, in Search's order
    # and words; a site whose icon isn't kept wears its first letter (Item, Mark); the » is a double
    # chevron (More, chevron.right.2).
    bar = (ROOT / "zen" / "tranduil-bar.js").read_text(encoding="utf-8")
    for words in ('"Open in New Tab"', '"Open in New Window"', '"Open in Split View"', '"Open in Private Tab"',
                  '"Rename…"', '"Edit Address…"', '"Copy Link"', '"Move to"', '"Top Level"', '"Remove"',
                  '"Open All in New Tabs"', '"Open All in New Window"', '"Open All in Tab Group"',
                  '"New Folder Inside…"', "getFaviconForPage", "_placesNode"):
        assert words in bar, words
    look = (ROOT / "zen" / "tranduil-look.css").read_text(encoding="utf-8")
    assert "#PersonalToolbar #PlacesChevron" in look and "tranduil-double-chevron" in look


def test_private_tabs_go_to_one_private_window_as_searchs():
    """Search's Open private tabs in a separate window (Browser.swift:9252-9300): New Private Tab and
    Open Link in Private Tab put a tab in the private window, opening one only when none is open."""
    assert "tranduil-private.js" in zapply.WINDOW_SCRIPTS
    assert zapply.PRIVATE_FILES == ("tranduil-private.sys.mjs",)
    script = (ROOT / "zen" / "tranduil-private.js").read_text(encoding="utf-8")
    assert 'id == "Tools:PrivateBrowsing"' in script
    assert 'id == "context-openlinkprivate"' in script
    assert "OpenBrowserWindow({ private: true });" in script
    assert "createNullPrincipal({ privateBrowsingId: 1 })" in script


def test_a_tab_is_carried_into_and_out_of_groups_along_the_strip():
    # TabGroups.swift:18-97 (GroupDropFrames.resolve, leaving): let go on a group's name, or a folded
    # or empty group, a tab joins it at its end; among its tabs, it joins it there; let go along its own
    # group's run it stays in it; elsewhere in the row it leaves its group and lands among the tabs in
    # none, before the one it is let go before.
    column = (ROOT / "zen" / "tranduil-column.js").read_text(encoding="utf-8")
    for part in ("function frames(", "function resolve(", "TranduilGroups?.moveToGroup", "TranduilGroups?.removeFromGroup",
                 "labelContainerElement", "collapsed"):
        assert part in column, part


def test_profiles_as_searchs_on_firefoxs_own():
    """Search's Profiles (Profiles.swift; App.swift:106-118): Firefox's profile service back on; a
    badge at the foot and File › Profile once there's a second; Settings' New Profile and Manage."""
    assert zapply.PREFS["browser.profiles.enabled"] is True
    assert "tranduil-profiles.js" in zapply.WINDOW_SCRIPTS
    assert zapply.PROFILES_FILES == ("tranduil-profiles.sys.mjs",)
    script = (ROOT / "zen" / "tranduil-profiles.js").read_text(encoding="utf-8")
    assert "SPS.launchInstance(entry.profile);" in script
    assert '"sps-profiles-updated"' in script
    menu = (ROOT / "zen" / "tranduil-menu.js").read_text(encoding="utf-8")
    assert '{ label: "Profile", items: [], profiles: true' in menu
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert 'button("Profiles", "New Profile…", () => profileCommand("Profiles:CreateProfile")' in settings


def test_a_group_moves_to_another_space_as_searchs():
    # TabGroups.swift:303-313 (Move Group to Space): with spaces on and more than one, a heading's menu
    # lists the other spaces; the whole group goes there, still a group.
    groups = (ROOT / "zen" / "tranduil-groups.js").read_text(encoding="utf-8")
    for part in ('"Move Group to Space"', "gZenWorkspaces.getWorkspaces()", "zenHandleTabMove", '"tranduil.spaces.on"',
                 "function moveToSpace("):
        assert part in groups, part


def test_a_group_is_dragged_by_its_name_as_searchs():
    # TabGroups.swift:280-294 and Browser.moveTabGroup (7998): a group's name is picked up and let go on
    # another group's name, which lights with the live grey while it is over it (dropping: greys.wash);
    # the group takes that one's place among the groups. The same in the column and across the top.
    groups = (ROOT / "zen" / "tranduil-groups.js").read_text(encoding="utf-8")
    for part in ("function moveGroup(", "function pickUp(", "tranduil-dropping", "tranduil-carried", "zenHandleTabMove",
                 '"Escape"', "dragstart"):
        assert part in groups, part
    look = (ROOT / "zen" / "tranduil-look.css").read_text(encoding="utf-8")
    assert "[tranduil-dropping]" in look


def test_youtube_ads_as_searchs():
    """Search's YouTube ads (YouTubeAds.swift): its rules and page script, and the page side that
    runs it in YouTube's frames, are part of the shield."""
    assert "tranduil-youtube.sys.mjs" in zapply.SHIELD_FILES
    assert "tranduil-youtube-child.sys.mjs" in zapply.SHIELD_FILES
    shield = (ROOT / "zen" / "shield" / "tranduil-shield.sys.mjs").read_text(encoding="utf-8")
    assert 'ChromeUtils.registerWindowActor("TranduilYouTube"' in shield
    assert "siteBlocked(host, channel.URI.pathQueryRef, topHost(channel))" in shield
    child = (ROOT / "zen" / "shield" / "tranduil-youtube-child.sys.mjs").read_text(encoding="utf-8")
    assert "script.executeInGlobal(win);" in child
    assert "doc.blockParsing(" in child


def test_tab_numbers_show_while_ctrl_is_held_as_searchs():
    # SettingsIndex.swift:578-580, Browser.swift:8096-8160, TabShortcutHint.swift, Shortcuts.swift:149-164:
    # Settings > Tabs > Advanced has Show tab numbers while Ctrl is held, off at first. While Ctrl alone is
    # held each place Ctrl+1-9 goes to shows its number: 1-8 the first eight, 9 the last. Pins count, a
    # folded group counts once (its heading is numbered) and is passed over when none of its tabs holds a
    # page, an open group's sleeping tabs are passed over but the tab you're on, and a split counts once.
    # Ctrl+1-9 go where the numbers say, with the setting on or off.
    assert "tranduil-numbers.js" in zapply.WINDOW_SCRIPTS
    numbers = (ROOT / "zen" / "tranduil-numbers.js").read_text(encoding="utf-8")
    for part in ('"tranduil.tabs.numbers"', "function targets(", "selectTabAtIndex", "lastAccessed", "collapsed",
                 "split-view-group", '"pending"', "window.TranduilNumbers = "):
        assert part in numbers, part
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert '"Show tab numbers while Ctrl is held"' in settings
    look = (ROOT / "zen" / "tranduil-look.css").read_text(encoding="utf-8")
    assert ".tranduil-number" in look


def test_a_sites_own_markdown_is_shown_as_searchs():
    """Search's remote Markdown (RemoteMarkdown.swift): a page a site serves as Markdown is drawn too."""
    child = (ROOT / "zen" / "markdown" / "tranduil-markdown-child.sys.mjs").read_text(encoding="utf-8")
    assert 'matches: ["file:///*", "http://*/*", "https://*/*"]' in child
    assert "isMarkdown(protocol, doc.contentType, path)" in child


def test_every_pin_across_the_top_is_a_square_as_searchs():
    # TabBar.swift:131-137, 1101-1105 and 794-806: across the top every pin is a 30 square (Metrics.pinWidth),
    # a pinned tab in a space as much as one kept in every space, all in one run 2 apart, with one line
    # after the last of them.
    look = (ROOT / "zen" / "tranduil-look.css").read_text(encoding="utf-8")
    block = look[look.index("/* Every pin a square"):]
    for part in (".zen-workspace-pinned-tabs-section > .tabbrowser-tab", "var(--tr-pin-width)", "var(--tr-pin-live)",
                 ".zen-workspace-pinned-tabs-section:has(> .tabbrowser-tab:not([hidden]))::after"):
        assert part in block, part
    assert "#tabbrowser-tabs .zen-workspace-pinned-tabs-section .tabbrowser-tab:not([zen-essential]) {\n    flex: 0 0 var(--tr-tab-width)" not in look.replace("\r\n", "\n")


def test_reading_mode_draws_a_pages_own_markdown_as_searchs():
    """Search's reading mode (Reader.swift's twin): a page's own Markdown first, else Reader View."""
    script = (ROOT / "zen" / "tranduil-markdown.js").read_text(encoding="utf-8")
    assert 'event.target?.id != "View:ReaderView"' in script
    assert 'sendQuery("Markdown:Twin")' in script
    assert "AboutReaderParent.toggleReaderMode(" in script
    child = (ROOT / "zen" / "markdown" / "tranduil-markdown-child.sys.mjs").read_text(encoding="utf-8")
    assert 'credentials: "same-origin"' in child


def test_a_group_in_the_column_of_icons_is_searchs():
    # SideIcons.swift:504-519, TabGroups.swift:120-160, Side.swift:1999-2010, 2080-2087 and 2114-2119: with the
    # column down to icons a group's heading is 18 high, its first letter at 9.5 semibold and a 6.5 fold
    # mark 2 beside it, on the tile grey with radius 6; its tiles are not set in, and a 2 wide bracket of
    # ink at 18% runs 6 out from their leading edge while it is open; its colour's wash has radius 6.
    groups = (ROOT / "zen" / "tranduil-groups.js").read_text(encoding="utf-8")
    assert "tranduil-initial" in groups
    look = (ROOT / "zen" / "tranduil-look.css").read_text(encoding="utf-8")
    block = look[look.index("A group in the column of icons (SideIcons"):]
    for part in ("attr(tranduil-initial)", "height: 18px", "9.5px", "radius: 6px", "18%", "::before", "[collapsed]"):
        assert part in block, part


def test_a_markdown_file_is_edited_and_saved_as_searchs():
    """LocalMarkdownView.swift and MarkdownDocument.swift: Preview and Edit, Save and Save As, in the tab."""
    child = (ROOT / "zen" / "markdown" / "tranduil-markdown-child.sys.mjs").read_text(encoding="utf-8")
    for part in ('"Preview"', '"Edit"', '"Full Width"', '"Edited"', '"Unsaved changes"', '"Save As…"',
                 '"Markdown source"', "beforeunload", '"Markdown:Open"', '"Markdown:Save"', '"Markdown:State"'):
        assert part in child, part
    # The parent writes, and only to the file the tab shows unless Save As chose another.
    for part in ("IOUtils.write(", "tmpPath", "nsIFilePicker", "modeSave", "documentURI",
                 "The file changed on disk. Use Save As to keep your edits in another file.",
                 "Your edits are still in the tab. Use Save As… to keep another copy."):
        assert part in child, part
    menu = (ROOT / "zen" / "tranduil-menu.js").read_text(encoding="utf-8")
    for part in ('item("Save"', 'item("Save As…"', 'item("Edit Markdown"', "TranduilMarkdown"):
        assert part in menu, part


def test_a_folded_group_is_peeked_into_as_searchs():
    # FolderPeek.swift, TabGroups.swift:107-110 and 160-169, PinFolders.swift:230-252, SettingsIndex.swift:824-828:
    # with Peek into folded folders and groups on (off at first), the pointer resting half a second on a
    # folded group's or folder's heading shows a 240 wide list beside it, below it with the tabs on top: the
    # name at 11 medium, then a 26 high row a page, the one looked at last first, twelve before it scrolls.
    # A click goes to the page and the group stays folded; it goes 0.3 after the pointer leaves both, at a key
    # or a click elsewhere, as the window loses focus, and as the group opens or its pages change.
    assert "tranduil-folderpeek.js" in zapply.WINDOW_SCRIPTS
    peek = (ROOT / "zen" / "tranduil-folderpeek.js").read_text(encoding="utf-8")
    for part in ('"tranduil.groups.peek"', "DELAY = 500", "GRACE = 300", "WIDTH = 240", "ROW = 26", "MOST = 12",
                 "function refusal(", "function listed(", "lastAccessed", "zen-folder", "split-view-group",
                 "tranduil-renaming", "window.TranduilPeek = "):
        assert part in peek, part
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert '"Peek into folded folders and groups"' in settings
    look = (ROOT / "zen" / "tranduil-look.css").read_text(encoding="utf-8")
    assert "#tranduil-peek" in look
    # It runs before the window has its tabs: nothing at the top reaches for gBrowser, or it stops there.
    top = "\n".join(line for line in peek.splitlines() if line.startswith("  ") and not line.startswith("   "))
    assert "gBrowser" not in top


def test_a_hover_card_shows_a_tabs_page_as_searchs():
    # PinPreview.swift, Side.swift:2869-2873 and 3297-3301, SideIcons.swift:231 and 323-327, FolderPeek.swift:271,
    # SettingsIndex.swift:810-814 and 829-835: in the column, resting 0.6 on a pin (0.08 while one is up) shows a
    # 260 wide card beside it, its page's picture 0.62 as high, its title at 12 medium, then its site and what
    # is waiting or that it is asleep at 11. Pins always; any tab with Preview every tab on hover, off at first.
    # Never the tab in front, never a private page's picture, nothing loaded or woken; drawn only, gone at a
    # click, a key, a scroll or the window going to the back. Peek rows show it too.
    assert "tranduil-tabcard.js" in zapply.WINDOW_SCRIPTS
    card = (ROOT / "zen" / "tranduil-tabcard.js").read_text(encoding="utf-8")
    for part in ('"tranduil.tabs.preview"', "FIRST = 600", "NEXT = 80", "WIDTH = 260", "0.62", "function refusal(",
                 "captureTabPreviewThumbnail", "isWindowPrivate", '"pending"', "waiting(", "site(",
                 "window.TranduilCard = "):
        assert part in card, part
    top = "\n".join(line for line in card.splitlines() if line.startswith("  ") and not line.startswith("   "))
    assert "gBrowser" not in top
    peek = (ROOT / "zen" / "tranduil-folderpeek.js").read_text(encoding="utf-8")
    assert "TranduilCard?.hover(" in peek
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert '"Preview every tab on hover"' in settings
    look = (ROOT / "zen" / "tranduil-look.css").read_text(encoding="utf-8")
    assert "#tranduil-card" in look
    # Onto a tab that shows none, from one that does: the card still goes (the grace is kept).
    on = card[card.index("function hover("):card.index("function capture(")]
    assert on.index("refusal(tab, anchor)") < on.index("clearTimeout(leaving);\n    leaving = null;")


def test_coding_agents_may_use_tranduil_as_searchs():
    """AgentControl.swift, AgentBanner.swift and search-mcp: off until switched on; each connection asks."""
    assert zapply.AGENTS_FILES[:3] == ("tranduil-agent-rules.sys.mjs", "tranduil-agents.sys.mjs", "tranduil-agent-child.sys.mjs")
    assert "tranduil-agents.js" in zapply.WINDOW_SCRIPTS
    assert zapply.PREFS["tranduil.agents.enabled"] is False
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert '"Let coding agents use Tranduil"' in settings and '"tranduil.agents.enabled"' in settings
    service = (ROOT / "zen" / "agents" / "tranduil-agents.sys.mjs").read_text(encoding="utf-8")
    # Loopback only, a secret first, and the file in the user's own folder.
    for part in ("server.init(-1, true", "sameSecret(", '"Agent"', "mayLoad(", "LIMITS.letGo", "onDownloadAdded"):
        assert part in service, part
    window = (ROOT / "zen" / "tranduil-agents.js").read_text(encoding="utf-8")
    for part in ("wants to use Tranduil", '"Let it see my open tabs"', '"Don\'t Allow All"', '"Don\'t Allow"',
                 '"Allow"', '"Stop"', "MOZ_SOURCE_MOUSE"):
        assert part in window, part
    menu = (ROOT / "zen" / "tranduil-menu.js").read_text(encoding="utf-8")
    assert 'item("Stop Agent"' in menu
    network = (ROOT / "docs" / "network.md").read_text(encoding="utf-8")
    assert "127.0.0.1" in network and "coding agent" in network.lower()
    client = (ROOT / "tranduil-mcp").read_text(encoding="utf-8")
    for tool in ('"open_tab"', '"outline_page"', '"read_section"', '"find_in_page"', '"fill"', '"click"', '"type"',
                 '"press"', '"wait_for"', '"navigate"', '"back"', '"forward"', '"read_page"', '"scroll"',
                 '"list_tabs"', '"close_tab"', '"disconnect"'):
        assert tool in client, tool


def test_a_narrow_live_tab_across_the_top_shows_its_cross_after_a_rest_as_searchs():
    # TabBar.swift:1034-1061, 1195-1201 and 1224-1253, SideIcons.swift:236: a tab across the top too narrow for a
    # title is its mark alone; the tab you're on, once the pointer has rested 0.5 on it, shows the 15 cross in
    # the mark's place, its 22 wide reach armed only then. Other narrow tabs never show one.
    look = (ROOT / "zen" / "tranduil-look.css").read_text(encoding="utf-8").replace("\r\n", "\n")
    block = look[look.index("/* A narrow tab's cross"):]
    block = block[:block.index("\n  }\n\n") + 4]
    for part in ("[selected]:hover .tab-close-button", "0.5s", "width: 22px", "var(--tr-ink) 7%", ".tab-icon-stack"):
        assert part in block, part


def test_a_carried_tab_let_go_over_another_window_goes_into_it_as_searchs():
    # Browser.swift:7596-7679 and 7809-7820 (dragOut, moveToWindow, receive): a tab carried out of the row and let
    # go over another window goes into that window, picked there, and that window comes to the front; over this
    # window's own page, or over no window, it becomes a window of its own as before. Never a pin; never between
    # a private window and one that isn't.
    column = (ROOT / "zen" / "tranduil-column.js").read_text(encoding="utf-8")
    for part in ("function windowAt(", "BrowserWindowTracker", "adoptTab(", "isWindowPrivate", "screenX", "outerWidth"):
        assert part in column, part
    let_go = column[column.index("function letGo("):column.index("function escape(")]
    assert let_go.index("windowAt(") < let_go.index("replaceTabWithWindow")


def test_a_split_across_the_top_is_one_wider_item_as_searchs():
    # TabBar.swift:530-560 and 749-771, SplitTabItem.swift:23-175 and 176-400, Design.swift:116: across the top a
    # split is one item, half again as wide as a tab and a little more (136 to 210 for two pages), 28 high on the
    # tile grey with radius 9 and a hairline round it; each page a half with its 13 mark and 12 title, 9 in, a
    # line between halves; the page in focus on the wash over the tile, one under the pointer a step lighter,
    # its cross at its end.
    look = (ROOT / "zen" / "tranduil-look.css").read_text(encoding="utf-8")
    block = look[look.index("/* A split across the top"):]
    for part in ("tab-group[split-view-group]", "210px", "136px", "var(--tr-tile)", "var(--tr-hairline)",
                 "[selected]", ":hover", ".tab-label-container", "12px", "13px"):
        assert part in block, part
    narrow = look[look.index("/* A narrow tab's cross"):]
    assert "[split-view]" in narrow[:narrow.index("transition")]


def test_the_address_is_edited_in_the_live_tab_across_the_top_as_searchs():
    # TabBar.swift:1166-1176, 1084-1088 and 1262-1266, Browser.swift:3136-3165, SplitTabItem.swift:236-242: across the
    # top a click on the tab you're on (not one the press just picked, not a pin, not a carry) puts its address
    # in a field in the tab itself, the tab growing to 340 (or the room there is); the field's list opens under
    # it. Enter goes, Escape leaves it; the tab is as before once the field closes. A split's page in focus the same.
    column = (ROOT / "zen" / "tranduil-column.js").read_text(encoding="utf-8")
    for part in ("function editInTab(", '"tranduil-in-tab"', '"tranduil-editing"', "Browser:OpenLocation",
                 "zen-floating-urlbar", "wasLive"):
        assert part in column, part
    look = (ROOT / "zen" / "tranduil-look.css").read_text(encoding="utf-8")
    block = look[look.index("/* The address in the tab you're on"):]
    for part in ("#urlbar[tranduil-in-tab]", "[tranduil-editing]", "340px", "12.5px", "--tr-intab-left"):
        assert part in block, part

def test_the_shade_past_a_filtered_page_is_searchs():
    """Search's underPageBackgroundColor (Dusk.swift:205, 772): a scroll past a darkened page's end
    shows #171717, not the white the page left there. Firefox fills that place with the page's
    canvas colour, which the root's filter doesn't reach, so under the filter the root is given
    #171717 with the page's ground drawn over it, lightened, as a picture that covers it."""
    page = (ROOT / "zen" / "dusk" / "tranduil-dusk-page.sys.mjs").read_text(encoding="utf-8")
    assert "var UNDER = '#171717'," in page
    assert "background-color: ' + UNDER + ' !important; background-image: linear-gradient(' + ground + ', ' + ground + ') !important;" in page
    assert "background-blend-mode: lighten !important;" in page
    # A root with a picture of its own keeps it: only its colour is set, as before.
    assert "pictured = getComputedStyle(root).backgroundImage !== 'none';" in page

def test_a_page_moved_by_push_state_is_watched_again_as_searchs():
    """Search's Tab.swift:1866-1870: a darkened page that moves to another address of its own
    (history.pushState) has what it draws for it looked at again, for a while."""
    window = (ROOT / "zen" / "tranduil-dusk.js").read_text(encoding="utf-8")
    assert "addTabsProgressListener" in window and "LOCATION_CHANGE_SAME_DOCUMENT" in window
    assert 'sendAsyncMessage("Dusk:Again")' in window
    # Window scripts run before gBrowser exists.
    top = window.split('window.addEventListener("load"', 1)[0]
    assert "gBrowser.add" not in top
    child = (ROOT / "zen" / "dusk" / "tranduil-dusk-child.sys.mjs").read_text(encoding="utf-8")
    assert 'case "Dusk:Again":' in child and "__tranduilHold.dusk.again()" in child

def test_darken_this_site_is_a_switch_on_the_tab_as_searchs():
    """Search's site card switch, Darken This Site with its key (SiteCard.swift:531-537, 694-718),
    here on the tab's menu with the card's other switches until Tranduil has a site card."""
    menu = (ROOT / "zen" / "tranduil-tabmenu.js").read_text(encoding="utf-8")
    assert 'item("tranduil-tab-dusk", "Darken This Site"' in menu
    assert '"tranduil-tab-awake", "tranduil-tab-dusk", "tranduil-tab-copy"' in menu
    assert 'dusk.setAttribute("acceltext", "Ctrl+Shift+D")' in menu
    assert "TranduilDuskUI?.can(browser)" in menu

def test_an_agents_tabs_stay_out_of_your_session_as_searchs():
    """AgentControl.swift: an agent works in tabs of its own, never in your session. While a tab is an agent's, it
    isn't written to the session file, nor kept among closed tabs; once Stop gives it back, it is yours."""
    edits = {rel.rsplit("/", 1)[-1]: new for rel, old, new, *_ in zapply.ENGINE_EDITS
             if rel.endswith(("TabState.sys.mjs", "SessionStore.sys.mjs"))}
    assert 'tabData.tranduilAgent = tab.hasAttribute("tranduil-agent")' in edits["TabState.sys.mjs"]
    store = [new for rel, old, new, *_ in zapply.ENGINE_EDITS if rel.endswith("SessionStore.sys.mjs")]
    assert len(store) == 2
    assert all("if (aTabState.tranduilAgent) {" in new for new in store)
    service = (ROOT / "zen" / "agents" / "tranduil-agents.sys.mjs").read_text(encoding="utf-8")
    assert "skipSessionStore: true" in service


def test_an_agent_takes_pictures_with_secrets_blacked_out_as_searchs():
    """AgentControl.swift shot and PageHands.swift hidden/shown: secret fields, frames and what can't be read are
    hidden for the picture and painted over too; only its own tabs."""
    service = (ROOT / "zen" / "agents" / "tranduil-agents.sys.mjs").read_text(encoding="utf-8")
    for part in ('case "shot":', "drawSnapshot(", "paintedBoxes(", '"hide"', '"unhide"', "shotWidth("):
        assert part in service, part
    child = (ROOT / "zen" / "agents" / "tranduil-agent-child.sys.mjs").read_text(encoding="utf-8")
    for part in ("IFRAME|FRAME|EMBED|OBJECT", "opacity", 'case "Agent:hide"', 'case "Agent:unhide"',
                 'case "Agent:find"'):
        assert part in child, part

def test_the_sidebar_button_folds_the_column_as_searchs():
    """Search's Sidebar button (Prefs.foldButton, SettingsIndex.swift:434-437; Side.swift:295-318,
    4176-4191): off unless asked for; a 26 door between the window's buttons and Back that hides
    the sidebar as the key does, only with titles, and gone where the row has no room for it."""
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert 'sw("Sidebar button", "tranduil.sidebar.foldButton"' in settings
    assert "Beside the window's buttons, to hide the sidebar" in settings
    column = (ROOT / "zen" / "tranduil-column.js").read_text(encoding="utf-8")
    assert 'door.id = "tranduil-fold-door"' in column
    assert '"cmd_toggleCompactModeIgnoreHover"' in column
    assert '"Keep the Sidebar Out"' in column and '"Hide Sidebar"' in column
    assert "FOLD_ROOM = 232" in column and "FOLD_SNUG = 240" in column and "FOLD_EASY = 246" in column
    look = zapply.LOOK.read_text(encoding="utf-8")
    assert "#tranduil-fold-door" in look
    assert ':root:not([tranduil-fold-door]) #tranduil-fold-door' in look

def test_windows_hello_is_asked_before_a_password_fills_as_searchs():
    """Search's Ask for Touch ID before filling (Vault.FillProof, SettingsIndex.swift:1019-1022): off
    unless turned on; a saved password picked from the list goes into the page only after Windows
    Hello (or the PIN or password) says yes, which holds a minute for that site; never on page load."""
    edits = [e for e in zapply.ENGINE_EDITS if e[0] == "toolkit/components/passwordmgr/LoginManagerParent.sys.mjs"]
    assert len(edits) == 1
    _, old, new = edits[0][:3]
    assert 'case "PasswordManager:OnFieldAutoComplete": {\n        this.sendAsyncMessage(message, data);' in old
    assert "await TranduilFillProof.allow(this.browsingContext)" in new
    assert "tranduil-fillproof.sys.mjs" in zapply.PASSWORD_FILES
    proof = (ROOT / "zen" / "passwords" / "tranduil-fillproof.sys.mjs").read_text(encoding="utf-8")
    assert "GRACE = 60 * 1000" in proof and "ensureLoggedIn(" in proof
    assert '"sleep_notification"' in proof
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert 'sw("Ask for Windows Hello before filling", "tranduil.passwords.askBeforeFill"' in settings

def test_an_agent_can_be_always_allowed_by_the_program_that_started_it_as_searchs():
    """AgentTrust.swift, AgentBanner.swift and Settings.swift RememberedAgents: offered only for Claude Code's own
    claude.exe, signed by Anthropic, as Windows checks it; 30 days at most, 7 after last use; never with your tabs;
    Stop asks again; forgotten in Settings, and when the switch is turned."""
    assert "tranduil-agent-launcher.js" in zapply.AGENTS_FILES
    worker = (ROOT / "zen" / "agents" / "tranduil-agent-launcher.js").read_text(encoding="utf-8")
    for part in ("GetExtendedTcpTable", "CreateToolhelp32Snapshot", "GetProcessTimes", "QueryFullProcessImageNameW",
                 "WinVerifyTrust", "WTD_REVOKE_NONE", "WTD_CACHE_ONLY_URL_RETRIEVAL", "CertGetNameStringW"):
        assert part in worker, part
    service = (ROOT / "zen" / "agents" / "tranduil-agents.sys.mjs").read_text(encoding="utf-8")
    for part in ("new Trust(", ".suspend(", ".match(", "forgetAll()", "ChromeWorker", "seesTabs: false"):
        assert part in service, part
    window = (ROOT / "zen" / "tranduil-agents.js").read_text(encoding="utf-8")
    for part in ("Always allow ", "Can't be remembered: ", '"Always allowed"', "30 days at most"):
        assert part in window, part
    settings = (ROOT / "zen" / "settings" / "tranduil-settings.mjs").read_text(encoding="utf-8")
    assert '"Forget"' in settings and "Allowed without asking" in settings
    network = (ROOT / "docs" / "network.md").read_text(encoding="utf-8")
    assert "WinVerifyTrust" in network

def test_zens_keys_that_close_every_tab_or_fire_from_any_app_are_off():
    """Found in the 19 Dec audit: Zen's Ctrl+Shift+K closes every unpinned tab, which Search has no
    key for (its Cmd+K is Search Tabs), and Zen's Alt+L opens a little window from any app."""
    keys = (ROOT / "zen" / "tranduil-keys.js").read_text(encoding="utf-8")
    assert '"zen-close-all-unpinned-tabs"' in keys
    edits = [e for e in zapply.SOURCE_EDITS if e[0] == "prefs/zen/static.yaml"]
    assert any("zen.keyboard.global-shortcuts.enabled" in old and "value: false" in new for _, old, new, *rest in edits)
    assert "zen.keyboard.global-shortcuts.enabled" not in zapply.PREFS


def test_a_split_tabs_menu_says_what_the_item_does_as_searchs():
    """On a tab in a split, Zen's split item takes the tab out (Zen: Split Out Tab). Search's words
    for that (TabBar.swift:2542-2556): Remove from Split View with more than two pages, else
    Separate Split Tabs. Never Open in Split View there."""
    menu = (ROOT / "zen" / "tranduil-tabmenu.js").read_text(encoding="utf-8")
    assert '"Remove from Split View"' in menu and '"Separate Split Tabs"' in menu
    assert 'tab()?.group?.hasAttribute("split-view-group")' in menu


def _read(*parts):
    return (ROOT.joinpath(*parts)).read_text(encoding="utf-8")


def test_a_pin_folders_delete_keeps_its_tabs_as_searchs():
    """Search's Delete Folder moves what the folder held up into its parent and closes nothing;
    Delete Folder and Pins closes them, offered only when it holds some and isn't live
    (BrowserPinFolders.swift:197-230, PinFolderViews.swift:247-251). Zen's Delete closes them."""
    assert "tranduil-folders.js" in zapply.WINDOW_SCRIPTS
    folders = _read("zen", "tranduil-folders.js")
    assert '"Delete Folder"' in folders and '"Delete Folder and Pins"' in folders
    assert '"context_zenFolderDelete"' in folders and '"context_zenFolderUnpack"' in folders


def test_the_tab_youre_on_says_its_site_in_place_of_its_title_as_searchs():
    """Search's tabs.address, on unless turned off (Prefs.swift:2498; AtRest.swift)."""
    assert "tranduil-rest.js" in zapply.WINDOW_SCRIPTS
    assert "tranduil-rest.sys.mjs" in zapply.TABS_FILES
    rest = _read("zen", "tranduil-rest.js")
    assert '"tranduil.tabs.address"' in rest
    settings = _read("zen", "settings", "tranduil-settings.mjs")
    assert 'sw("Show the address on the tab you\'re on", "tranduil.tabs.address"' in settings
    assert "tr-rest" in _read("zen", "tranduil-look.css")


def test_the_address_fields_commands_have_searchs_words():
    """Search's address-bar commands (AddressCommands.swift:36-57): new tab, private tab, bookmarks,
    history, downloads, passwords and sidebar, which Zen's quick actions lacked or named otherwise."""
    edits = [e for e in zapply.SOURCE_EDITS if e[0] == "src/zen/urlbar/ZenUBGlobalActions.sys.mjs"]
    added = "".join(new for _, old, new, *rest in edits)
    for words in ("New Tab", "New Private Tab", "Bookmarks", "History", "Downloads", "Passwords", "Toggle Sidebar"):
        assert f'tranduilLabel: "{words}"' in added
    assert any("action.tranduilLabel ??" in new for _, old, new, *rest in edits)


def test_a_split_tabs_menu_has_searchs_split_items():
    """TabBar.swift:2442-2556: Pin Split View, Swap Pages, Remove from Split View (more than two),
    Separate Split Tabs, Close Both Pages or Close All Pages."""
    menu = _read("zen", "tranduil-tabmenu.js")
    for words in ("Swap Pages", "Close Both Pages", "Close All Pages", "Pin Split View", "Separate Split Tabs"):
        assert f'"{words}"' in menu


def test_clear_history_offers_searchs_spans_and_a_custom_start():
    """History.swift:480-503: the last hour, today, today and yesterday, last 24 hours, last 7 days,
    last 30 days, all history, custom. Firefox's dialog had 1, 2 and 4 hours, today, everything."""
    edits = {e[0]: e for e in zapply.ENGINE_EDITS}
    san = [e for e in zapply.ENGINE_EDITS if e[0] == "browser/modules/Sanitizer.sys.mjs"]
    joined = "".join(new for _, old, new, *rest in san)
    for name in ("TIMESPAN_TODAY_AND_YESTERDAY", "TIMESPAN_7DAYS", "TIMESPAN_30DAYS", "TIMESPAN_CUSTOM"):
        assert name in joined
    dialog = "".join(e[2] for e in zapply.ENGINE_EDITS if e[0] == "browser/base/content/sanitize_v2.xhtml")
    for words in ("The last hour", "Today and yesterday", "Last 24 hours", "Last 7 days", "Last 30 days", "All history", "Custom…"):
        assert f'label="{words}"' in dialog
    assert "browser/base/content/sanitizeDialog.js" in edits


def test_clear_site_data_and_reload_asks_then_clears_the_site():
    """SiteDataReload.swift: View › Clear Site Data and Reload…, and the reload button's menu
    (TabBar.swift:958-970)."""
    assert "tranduil-sitedata.js" in zapply.WINDOW_SCRIPTS
    data = _read("zen", "tranduil-sitedata.js")
    assert '"Clear Site Data and Reload…"' in data and '"Clear and Reload"' in data
    assert "deleteDataFromSite" in data
    assert '"Tranduil:ClearSiteAndReload"' in _read("zen", "tranduil-menu.js")


def test_a_held_swipe_offers_the_pages_that_way_as_searchs():
    """Search's swipe.history, off unless asked for (Tab.swift:5179-5181)."""
    swipe = _read("zen", "tranduil-swipe.js")
    assert '"tranduil.swipe.history"' in swipe and "stopsThatWay" in swipe
    settings = _read("zen", "settings", "tranduil-settings.mjs")
    assert 'sw("Hold a swipe to pick from history", "tranduil.swipe.history"' in settings


def test_the_space_name_above_the_tabs_and_wrapping_spaces_are_switches():
    """Search's spaces.heading and spaces.wrap, both off unless turned on (SettingsIndex.swift:860-869)."""
    settings = _read("zen", "settings", "tranduil-settings.mjs")
    assert 'sw("Space name above the tabs", "tranduil.spaces.heading"' in settings
    assert 'sw("Wrap spaces at the ends", "zen.workspaces.wrap-around-navigation"' in settings
    assert '"tranduil.spaces.heading"' in _read("zen", "tranduil-spacebar.js")
    assert "tranduil-heading" in _read("zen", "tranduil-look.css")


def test_double_click_to_rename_is_a_switch_off_at_first_as_searchs():
    """Search's tabs.clickRenames (SettingsIndex.swift:683), off unless asked for. Zen always renames
    on a double-click, and its own switch would take Rename out of the menu too."""
    assert "tranduil-tabclicks.js" in zapply.WINDOW_SCRIPTS
    clicks = _read("zen", "tranduil-tabclicks.js")
    assert '"tranduil.tabs.clickRenames"' in clicks and '"dblclick"' in clicks
    settings = _read("zen", "settings", "tranduil-settings.mjs")
    assert 'sw("Double click to rename", "tranduil.tabs.clickRenames"' in settings
    assert "zen.tabs.rename-tabs" not in zapply.PREFS


def test_alt_shift_click_puts_a_tab_to_sleep_as_searchs():
    """Sleep.swift:371-385, TabBar.swift:2784: the tab, or every picked one when it is among them."""
    clicks = _read("zen", "tranduil-tabclicks.js")
    assert "explicitUnloadTabs" in clicks and "multiselected" in clicks
    assert "altKey" in clicks and "shiftKey" in clicks


def test_several_picked_tabs_have_searchs_counted_words():
    """TabBar.swift:2339-2415."""
    menu = _read("zen", "tranduil-tabmenu.js")
    for words in ("Pin ${n} Tabs", "Unpin ${n} Tabs", "Open ${n} Tabs in Split View", "Put ${n} Tabs to Sleep",
                  "Copy Addresses"):
        assert words in menu
    order = menu[menu.index("const ORDER"):menu.index("];", menu.index("const ORDER"))]
    for item in ("context_pinSelectedTabs", "context_unpinSelectedTabs", "context_toggleMuteSelectedTabs"):
        assert f'"{item}"' in order


def test_the_page_menu_goes_to_a_link_or_a_selected_address_as_searchs():
    """Tab.swift:4285-4302 and 4394-4408, GoToSelection.swift."""
    assert "tranduil-goto.sys.mjs" in zapply.TABS_FILES
    menu = _read("zen", "tranduil-pagemenu.js")
    assert '"Open Link in New Tab and Go to It"' in menu
    assert '"tranduil.menu.goToSelection"' in menu and "tranduil-goto.sys.mjs" in menu
    settings = _read("zen", "settings", "tranduil-settings.mjs")
    assert '"tranduil.menu.goToSelection"' in settings


def test_strong_passwords_dimmed_sleepers_and_the_new_tabs_place_have_rows():
    """SettingsIndex.swift:1053, 627 and 519; Prefs.swift:122 (next, top, end)."""
    settings = _read("zen", "settings", "tranduil-settings.mjs")
    assert 'sw("Suggest strong passwords", "signon.generation.enabled"' in settings
    assert 'sw("Dim sleeping tabs", "tranduil.tabs.dimSleeping"' in settings
    assert '["After current", "next"], ["Top", "top"], ["Bottom", "end"]' in settings
    assert '"zen.view.show-newtab-button-top"' in settings
    look = _read("zen", "tranduil-look.css")
    assert '-moz-pref("tranduil.tabs.dimSleeping")' in look


def test_the_last_tab_closes_as_searchs():
    """Browser.swift:7131-7234; Prefs.swift:972-998. Closing the last tab made a new one for ever."""
    assert "tranduil-lasttab.js" in zapply.WINDOW_SCRIPTS and "tranduil-lasttab.sys.mjs" in zapply.TABS_FILES
    assert zapply.PREFS["zen.workspaces.open-new-tab-if-last-unpinned-tab-is-closed"] is True
    last = _read("zen", "tranduil-lasttab.js")
    # Zen closes tabs of its own too (syncing windows, folders): only what the user closes counts.
    assert "isUserTriggered" in last or "metricsContext" in last
    settings = _read("zen", "settings", "tranduil-settings.mjs")
    assert '"Close the window with its last page"' in settings
    assert '"Keep the window when its last tab closes", "tranduil.tabs.keepWindow"' in settings


def test_a_start_brings_back_the_tab_you_were_on_and_no_blank_ones():
    """Browser.swift:4550-4590 and restoreRow. Each start added a blank tab beside the saved ones."""
    assert zapply.PREFS["zen.workspaces.continue-where-left-off"] is True
    edits = [e for e in zapply.SOURCE_EDITS if "tranduilSelected" in e[2]]
    assert {e[0] for e in edits} == {"src/zen/sessionstore/ZenSessionManager.sys.mjs",
                                     "src/zen/spaces/ZenSpaceManager.mjs"}


def test_the_rows_stay_hidden_until_the_window_has_settled():
    assert "tranduil-starting.js" in zapply.WINDOW_SCRIPTS
    assert ":root[tranduil-starting]" in _read("zen", "tranduil-look.css")
    # A blank tab that is loading a blank page keeps its wall: taking it off flashed white.
    assert "TranduilBlank" in _read("zen", "tranduil-wall.js")
