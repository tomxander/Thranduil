import os
import subprocess
import sys
import time
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))

import signer  # noqa: E402
from conftest import (CHROMIUM_APP, LOCAL, TRANDUIL_APP, close, exe_info, installed_version_dirs,  # noqa: E402
                      installer_from_env, launch, run_installer, uninstall)

pytestmark = pytest.mark.e2e

EXPECTED_VERSION = os.environ.get("TRANDUIL_EXPECTED_VERSION", "158.0.8127.10701")


def test_version_string(installed_tranduil):
    info = exe_info(installed_tranduil)
    assert (info["name"], info["version"]) == ("Tranduil", EXPECTED_VERSION)


def test_install_paths(installed_tranduil):
    assert installed_tranduil == TRANDUIL_APP / "chrome.exe" and installed_tranduil.exists()
    assert installed_version_dirs(TRANDUIL_APP) == [EXPECTED_VERSION]
    out = subprocess.run(["reg", "query", r"HKCU\Software\Tranduil"], capture_output=True)
    assert out.returncode == 0


def test_signed(installed_tranduil):
    thumb = signer.test_thumbprint() if os.environ.get("TRANDUIL_SIGN", "test") == "test" else None
    assert signer.verify(installed_tranduil, expect_thumbprint=thumb)
    assert signer.verify(TRANDUIL_APP / EXPECTED_VERSION / "chrome.dll", expect_thumbprint=thumb)


def test_coexists_with_ungoogled_chromium(installed_tranduil):
    chromium_preinstalled = (CHROMIUM_APP / "chrome.exe").exists()
    if not chromium_preinstalled:
        run_installer(installer_from_env("UCW_INSTALLER"))
    chromium_profile = LOCAL / "Chromium" / "User Data"
    before = chromium_profile.stat().st_mtime if chromium_profile.exists() else None
    try:
        t = launch(installed_tranduil)
        c = launch(CHROMIUM_APP / "chrome.exe") if not chromium_preinstalled else None
        time.sleep(10)
        assert t.poll() is None, "Tranduil exited"
        if c is not None:
            assert c.poll() is None, "Chromium exited"
        close(t)
        if c is not None:
            close(c)
        assert (LOCAL / "Tranduil" / "User Data").exists()
        if chromium_preinstalled and before is not None:
            assert chromium_profile.stat().st_mtime == before, "Tranduil touched Chromium's profile"

        uninstall(TRANDUIL_APP)
        assert not (TRANDUIL_APP / "chrome.exe").exists()
        assert (CHROMIUM_APP / "chrome.exe").exists(), "uninstalling Tranduil removed Chromium"
        if not chromium_preinstalled:
            c2 = launch(CHROMIUM_APP / "chrome.exe")
            time.sleep(5)
            assert c2.poll() is None, "Chromium no longer launches after Tranduil's uninstall"
            close(c2)
    finally:
        if not chromium_preinstalled:
            uninstall(CHROMIUM_APP)
