import json
import re
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

import rebrand  # noqa: E402

FIX = Path(__file__).parent / "fixtures"


# --- user-visible strings -------------------------------------------------

def test_replaces_in_message_text():
    src = '<message name="IDS_PRODUCT_NAME" desc="The Chromium name">Chromium</message>'
    assert rebrand.rebrand_strings(src) == '<message name="IDS_PRODUCT_NAME" desc="The Chromium name">Tranduil</message>'


def test_keeps_name_attribute():
    src = '<message name="IDS_CHROMIUM_X">Open Chromium</message>'
    out = rebrand.rebrand_strings(src)
    assert 'name="IDS_CHROMIUM_X"' in out and ">Open Tranduil<" in out


def test_keeps_engine_credit():
    src = "<message name=\"IDS_X\">Made possible by the Chromium open source project.</message>"
    assert rebrand.rebrand_strings(src) == src


def test_keeps_chromium_authors():
    src = "<message name=\"IDS_X\">Copyright 2026 The Chromium Authors.</message>"
    assert rebrand.rebrand_strings(src) == src


def test_keeps_urls():
    src = '<message name="IDS_X">See https://www.chromium.org/x and Chromium</message>'
    out = rebrand.rebrand_strings(src)
    assert "https://www.chromium.org/x" in out and out.endswith("and Tranduil</message>")


def test_keeps_placeholder_tags():
    src = '<message name="IDS_X">Chromium <ph name="CHROMIUM_VERSION">$1<ex>Chromium 1</ex></ph></message>'
    out = rebrand.rebrand_strings(src)
    assert out.startswith('<message name="IDS_X">Tranduil <ph name="CHROMIUM_VERSION">')


def test_leaves_text_outside_messages():
    src = "<!-- Chromium comment -->\n<message name=\"IDS_X\">Chromium</message>"
    assert rebrand.rebrand_strings(src).startswith("<!-- Chromium comment -->")


def test_counts_on_chromium_158_strings():
    text = (FIX / "chromium_strings.grd.158").read_text(encoding="utf-8")
    out = rebrand.rebrand_strings(text)
    assert out.count("Tranduil") == rebrand.count_replacements(text)
    assert rebrand.count_replacements(text) == EXPECTED_158_REPLACEMENTS


EXPECTED_158_REPLACEMENTS = 646  # recorded from the 158 fixture on 11 Dec 2026


# --- install modes ----------------------------------------------------------

IDS = json.loads((ROOT / "branding" / "install_modes.json").read_text())


def test_install_ids_are_new_guids():
    h = (FIX / "chromium_install_modes.h.158").read_text()
    for key in ("active_setup_guid", "toast_activator_clsid", "elevator_clsid", "tracing_service_clsid"):
        g = IDS[key]
        assert re.fullmatch(r"[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}", g), key
        assert f"0x{g[:8]}".lower() not in h.lower(), f"{key} reuses Chromium's"


def test_rebrand_install_modes_sets_names():
    out = rebrand.rebrand_install_modes((FIX / "chromium_install_modes.h.158").read_text(), IDS)
    assert 'kProductPathName[] = L"Tranduil"' in out
    assert '.base_app_name = L"Tranduil"' in out
    assert '.base_app_id = L"Tranduil"' in out
    assert 'L"TranduilHTM"' in out and 'L"TranduilPDF"' in out
    assert 'L"Tranduil HTML Document"' in out and 'L"Tranduil PDF Document"' in out


def test_rebrand_install_modes_sets_guids():
    out = rebrand.rebrand_install_modes((FIX / "chromium_install_modes.h.158").read_text(), IDS)
    assert f'L"{{{IDS["active_setup_guid"]}}}"' in out
    for key in ("toast_activator_clsid", "elevator_clsid", "tracing_service_clsid"):
        assert f"0x{IDS[key][:8]}" in out
    assert "0x635EFA6F" not in out and "0xD133B120" not in out and "0x83f69367" not in out


def test_rebrand_install_modes_keeps_interface_ids():
    out = rebrand.rebrand_install_modes((FIX / "chromium_install_modes.h.158").read_text(), IDS)
    assert "0xbb19a0e5" in out  # IElevator IID: same interface, so unchanged
    assert "0xe0b03e2d" in out  # ISystemTraceSession IID


def test_rebrand_install_modes_sets_sandbox_prefix():
    out = rebrand.rebrand_install_modes((FIX / "chromium_install_modes.h.158").read_text(), IDS)
    assert "3251537155" not in out
    assert IDS["sandbox_sid_prefix"] in out.replace('"\n            L"', "")


def test_rebrand_install_modes_errors_when_field_missing():
    with pytest.raises(rebrand.FieldNotFound, match="base_app_name"):
        rebrand.rebrand_install_modes('kProductPathName[] = L"Chromium";', IDS)


def test_branding_file():
    out = rebrand.rebrand_branding((FIX / "BRANDING.158").read_text())
    assert "PRODUCT_FULLNAME=Tranduil\n" in out
    assert "PRODUCT_INSTALLER_FULLNAME=Tranduil Installer\n" in out
    assert "COMPANY_FULLNAME=Tranduil\n" in out
    assert "COPYRIGHT=Copyright @LASTCHANGE_YEAR@ Tom Alexander and the Chromium Authors. All rights reserved.\n" in out
    for line in out.splitlines():
        if line.startswith(("COMPANY_", "PRODUCT_")):
            assert "Chromium" not in line, line


def test_direct_launch_scheme_is_tranduils():
    # Review I1: "chromium" would take over chromium:// links, and Tranduil's uninstall deletes it.
    out = rebrand.rebrand_install_modes((FIX / "chromium_install_modes.h.158").read_text(), IDS)
    assert '.direct_launch_url_scheme = "tranduil"' in out
    assert '.direct_launch_url_scheme = "chromium"' not in out
