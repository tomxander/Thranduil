import json
import shutil
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

import zbrand  # noqa: E402
from zedits import FieldNotFound  # noqa: E402

FIXTURES = ROOT / "tests" / "fixtures" / "zen-1.26b"


def zen_tree(tmp_path: Path) -> Path:
    z = tmp_path / "zen"
    (z / "configs" / "common").mkdir(parents=True)
    shutil.copy(FIXTURES / "surfer.json", z / "surfer.json")
    shutil.copy(FIXTURES / "common-mozconfig", z / "configs" / "common" / "mozconfig")
    (z / "src" / "build").mkdir(parents=True)
    shutil.copy(FIXTURES / "build-moz-build.patch", z / "src" / "build" / "moz-build.patch")
    (z / "src" / "toolkit").mkdir(parents=True)
    shutil.copy(FIXTURES / "toolkit-moz-configure.patch", z / "src" / "toolkit" / "moz-configure.patch")
    release = z / "configs" / "branding" / "release"
    (release / "content").mkdir(parents=True)
    for name in ("logo16.png", "logo256.png", "firefox.ico", "content/about-logo.png", "content/about-logo.svg"):
        (release / name).write_bytes(b"zen-logo")
    return z


def test_surfer_json_names_tranduil(tmp_path):
    z = zen_tree(tmp_path)
    zbrand.apply(z)
    cfg = json.loads((z / "surfer.json").read_text(encoding="utf-8"))
    assert (cfg["name"], cfg["vendor"], cfg["appId"], cfg["binaryName"]) == (
        "Tranduil", "Tranduil", "tranduil", "tranduil")
    brand = cfg["brands"]["tranduil"]
    assert brand["brandShortName"] == brand["brandFullName"] == brand["brandShorterName"] == "Tranduil"
    assert brand["release"]["displayVersion"] == zbrand.DISPLAY_VERSION
    assert brand["release"]["github"]["repo"] == "tomxander/Thranduil"
    # Nothing may ask Zen's update server: .invalid never resolves (RFC 2606).
    assert cfg["updateHostname"].endswith(".invalid")
    assert cfg["version"]["version"] == "162.0"  # untouched


def test_mozconfig_basename_and_ids(tmp_path):
    z = zen_tree(tmp_path)
    zbrand.apply(z)
    text = (z / "configs" / "common" / "mozconfig").read_text(encoding="utf-8")
    assert "ac_add_options --with-app-basename=Tranduil\n" in text
    assert "export MOZ_APP_BASENAME=Tranduil\n" in text
    assert "ac_add_options --with-distribution-id=app.tranduil\n" in text
    assert "export MOZ_SOURCE_REPO=https://github.com/tomxander/Thranduil\n" in text
    # Configure refuses these from a mozconfig ("values are accepted from: implied").
    assert "MOZ_APP_PROFILE" not in text and "MOZ_APP_VENDOR" not in text
    assert "Zen" not in "".join(l for l in text.splitlines(True) if "basename" in l.lower())


def test_profile_folder_and_vendor_are_tranduil(tmp_path):
    # Zen's own patch defaults them to "zen" / "Zen Team", which would put our profiles in
    # %APPDATA%\zen beside a real Zen install's.
    z = zen_tree(tmp_path)
    zbrand.apply(z)
    patch = (z / "src" / "toolkit" / "moz-configure.patch").read_text(encoding="utf-8")
    assert '+    default="Tranduil",\n     nargs=1,\n     help=\'Used for application.ini\\\'s "Profile"' in patch
    assert '+    default="Tranduil",\n     nargs=1,\n     help=\'Used for application.ini\\\'s "Vendor"' in patch
    assert '+        return "tranduil"' in patch
    assert '"zen"' not in patch and "Zen Team" not in patch


def test_branding_folder_has_no_zen_logo(tmp_path):
    z = zen_tree(tmp_path)
    zbrand.apply(z)
    brand = z / "configs" / "branding" / "tranduil"
    assert (brand / "logo256.png").read_bytes()[:8] == b"\x89PNG\r\n\x1a\n"
    assert (brand / "firefox.ico").read_bytes()[:4] == b"\x00\x00\x01\x00"
    for f in brand.rglob("*"):
        if f.is_file():
            assert f.read_bytes() != b"zen-logo", f"{f} is still Zen's logo"


def test_apply_twice_is_the_same(tmp_path):
    z = zen_tree(tmp_path)
    zbrand.apply(z)
    first = (z / "surfer.json").read_bytes(), (z / "configs" / "common" / "mozconfig").read_bytes()
    zbrand.apply(z)
    assert ((z / "surfer.json").read_bytes(), (z / "configs" / "common" / "mozconfig").read_bytes()) == first


def test_a_moved_anchor_fails_loudly(tmp_path):
    z = zen_tree(tmp_path)
    m = z / "configs" / "common" / "mozconfig"
    m.write_text(m.read_text(encoding="utf-8").replace("--with-app-basename=Zen", "--with-app-basename=Moved"),
                 encoding="utf-8")
    with pytest.raises(FieldNotFound, match="app-basename"):
        zbrand.apply(z)


def test_logo_mark_matches_the_svg_geometry():
    mark = zbrand.render_mark(1024)
    alpha = mark.getchannel("A")
    assert alpha.getpixel((512, 182)) > 200   # top of the rim (r=330, band 52)
    assert alpha.getpixel((512, 512)) == 0    # the middle is open
    assert alpha.getpixel((40, 40)) == 0      # outside the sphere
    # Fourfold rotational symmetry, as the SVG's description says.
    from PIL import ImageChops
    diff = ImageChops.difference(alpha, alpha.rotate(90))
    assert diff.point(lambda v: 255 if v > 128 else 0).histogram()[255] < 0.002 * 1024 * 1024


def test_logo_crossings_weave_over_and_under():
    # At the east crossing ellipse b passes over a: a's band is cut there, so the
    # mark there is b's band alone, with the 10-unit clearance either side.
    a_only = zbrand.render_mark(1024, parts="a")
    assert a_only.getchannel("A").getpixel((690, 512)) == 0      # a cut at the east crossing
    b_only = zbrand.render_mark(1024, parts="b")
    assert b_only.getchannel("A").getpixel((512, 333)) == 0      # b cut at the north crossing


def test_icon_is_the_mark_on_a_light_tile(tmp_path):
    icon = zbrand.app_icon(256)
    assert icon.size == (256, 256)
    assert icon.getpixel((0, 0))[3] == 0                 # rounded corner
    assert icon.getpixel((128, 20))[:3] == (255, 255, 255)  # the tile
    assert sum(icon.getpixel((128, 128 - 82))[:3]) < 150  # the rim, dark


def test_a_new_build_number_changes_only_the_display_version(tmp_path):
    z = zen_tree(tmp_path)
    zbrand.apply(z)
    before = json.loads((z / "surfer.json").read_text(encoding="utf-8"))
    zbrand.apply(z, version="1.26b-t2")
    after = json.loads((z / "surfer.json").read_text(encoding="utf-8"))
    assert after["brands"]["tranduil"]["release"]["displayVersion"] == "1.26b-t2"
    before["brands"]["tranduil"]["release"]["displayVersion"] = "1.26b-t2"
    assert after == before


def test_the_built_in_update_host_is_never_zens(tmp_path):
    # Zen bakes its own update server into application.ini (src/build/moz-build.patch); until
    # Tom's site is set, Tranduil's is a name that never resolves.
    z = zen_tree(tmp_path)
    zbrand.apply(z)
    zbrand.apply(z)
    patch = (z / "src" / "build" / "moz-build.patch").read_text(encoding="utf-8")
    assert f'appini_defines["MOZ_APPUPDATE_HOST"] = "{zbrand.UPDATE_HOST}"' in patch
    assert "zen-browser.app" not in patch


def test_vendor_is_tranduil_not_mozilla(tmp_path):
    # Firefox's browser/moz.configure implies MOZ_APP_VENDOR "Mozilla" over Zen's default; the
    # vendor names the app's registry keys and shows in its metadata.
    z = zen_tree(tmp_path)
    (z / "engine" / "browser").mkdir(parents=True)
    shutil.copy(FIXTURES / "browser-moz.configure", z / "engine" / "browser" / "moz.configure")
    zbrand.apply(z)
    zbrand.apply(z)
    text = (z / "engine" / "browser" / "moz.configure").read_text(encoding="utf-8")
    assert text.count('imply_option("MOZ_APP_VENDOR", "Tranduil")') == 1
    assert '"Mozilla"' not in text.split("MOZ_APP_VENDOR")[1].split("\n")[0]


def test_after_import_no_zen_address_is_left_in_the_branding(tmp_path):
    # Surfer writes these at every import with Zen's addresses; Firefox loads the branding prefs
    # after the app's own, so they win: a fresh start opened Zen's welcome page (network audit).
    z = tmp_path / "zen"
    brand = z / "engine" / "browser" / "branding" / "tranduil"
    (brand / "pref").mkdir(parents=True)
    shutil.copy(FIXTURES / "generated-firefox-branding.js", brand / "pref" / "firefox-branding.js")
    shutil.copy(FIXTURES / "generated-branding.nsi", brand / "branding.nsi")
    zbrand.after_import(z)
    zbrand.after_import(z)
    prefs = (brand / "pref" / "firefox-branding.js").read_text(encoding="utf-8")
    nsi = (brand / "branding.nsi").read_text(encoding="utf-8")
    assert "zen-browser.app" not in prefs and "zen-browser.app" not in nsi
    assert 'pref("startup.homepage_welcome_url", "");' in prefs
    assert 'pref("startup.homepage_welcome_url.additional", "");' in prefs
    assert 'pref("startup.homepage_override_url", "");' in prefs
    assert "https://github.com/tomxander/Thranduil" in nsi


def test_after_import_names_every_brand_term_firefox_uses(tmp_path):
    # Surfer's brand.ftl lacks Firefox 162's -brand-shortcut-name, so the Start menu got a
    # "{-brand-shortcut-name} Private Browsing" shortcut.
    z = tmp_path / "zen"
    brand = z / "engine" / "browser" / "branding" / "tranduil"
    (brand / "pref").mkdir(parents=True)
    (brand / "locales" / "en-US").mkdir(parents=True)
    shutil.copy(FIXTURES / "generated-firefox-branding.js", brand / "pref" / "firefox-branding.js")
    shutil.copy(FIXTURES / "generated-branding.nsi", brand / "branding.nsi")
    shutil.copy(FIXTURES / "generated-brand.ftl", brand / "locales" / "en-US" / "brand.ftl")
    zbrand.after_import(z)
    zbrand.after_import(z)
    ftl = (brand / "locales" / "en-US" / "brand.ftl").read_text(encoding="utf-8")
    assert ftl.count("-brand-shortcut-name = Tranduil\n") == 1
    assert "-brand-short-name = Tranduil" in ftl
