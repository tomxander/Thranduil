"""Fixtures for tests that install and run a real Tranduil build.

They need TRANDUIL_INSTALLER (a built mini_installer.exe) and are skipped without it. They install
per-user into %LOCALAPPDATA%\\Tranduil and uninstall afterwards. They never touch a Chromium that
was already installed, or its profile.
"""
from __future__ import annotations

import json
import os
import subprocess
import time
from pathlib import Path

import pytest

LOCAL = Path(os.environ.get("LOCALAPPDATA", ""))
TRANDUIL_APP = LOCAL / "Tranduil" / "Application"
CHROMIUM_APP = LOCAL / "Chromium" / "Application"


def pytest_configure(config):
    config.addinivalue_line("markers", "e2e: needs a built Tranduil installer (TRANDUIL_INSTALLER)")


def exe_info(path: Path) -> dict:
    ps = ("$v = (Get-Item -LiteralPath $env:T_EXE).VersionInfo; "
          "@{name = $v.ProductName; version = $v.ProductVersion} | ConvertTo-Json -Compress")
    out = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", ps], check=True,
                         capture_output=True, text=True, env={**os.environ, "T_EXE": str(path)})
    return json.loads(out.stdout)


def installed_version_dirs(app: Path) -> list[str]:
    return sorted(p.name for p in app.glob("*.*.*.*") if p.is_dir())


def run_installer(installer: Path, *args: str, timeout: int = 300) -> None:
    subprocess.run([str(installer), "--do-not-launch-chrome", *args], check=True, timeout=timeout)


def uninstall(app: Path) -> None:
    for v in installed_version_dirs(app):
        setup = app / v / "Installer" / "setup.exe"
        if setup.exists():
            subprocess.run([str(setup), "--uninstall", "--force-uninstall"], timeout=300)
    deadline = time.time() + 60
    while (app / "chrome.exe").exists() and time.time() < deadline:
        time.sleep(1)


def launch(exe: Path, *args: str) -> subprocess.Popen:
    return subprocess.Popen([str(exe), "--no-first-run", "--no-default-browser-check", *args, "about:blank"])


def close(proc: subprocess.Popen) -> None:
    subprocess.run(["taskkill", "/PID", str(proc.pid), "/T", "/F"], capture_output=True)


def installer_from_env(var: str) -> Path:
    value = os.environ.get(var)
    if not value or not Path(value).exists():
        pytest.skip(f"{var} not set to an installer")
    return Path(value)


@pytest.fixture
def tranduil_installer() -> Path:
    return installer_from_env("TRANDUIL_INSTALLER")


@pytest.fixture
def installed_tranduil(tranduil_installer):
    if (TRANDUIL_APP / "chrome.exe").exists():
        pytest.skip("Tranduil is already installed for this user; uninstall it before running e2e tests")
    run_installer(tranduil_installer)
    yield TRANDUIL_APP / "chrome.exe"
    uninstall(TRANDUIL_APP)


@pytest.fixture(scope="module")
def installed_tranduil_module():
    installer = installer_from_env("TRANDUIL_INSTALLER")
    if (TRANDUIL_APP / "chrome.exe").exists():
        pytest.skip("Tranduil is already installed for this user; uninstall it before running e2e tests")
    run_installer(installer)
    yield TRANDUIL_APP / "chrome.exe"
    uninstall(TRANDUIL_APP)
