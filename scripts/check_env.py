"""Checks this PC has what ungoogled-chromium-windows needs to build Tranduil.

Run: python scripts/check_env.py   (exit 0 when every check passes)
"""
from __future__ import annotations

import importlib.metadata
import shutil
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

MIN_FREE_GB = 110
BUILD_DRIVE = "E"
MIN_FREE_GB_C = 15
SDK_VERSION = "10.0.26100.0"
PINNED_MODULES = {"httplib2": "0.22.0", "clang": "21.1.7"}
VS_COMPONENTS = (
    "Microsoft.VisualStudio.Component.VC.Tools.x86.x64",
    "Microsoft.VisualStudio.Component.VC.ATLMFC",
    "Microsoft.VisualStudio.Component.Windows11SDK.26100",
)
EXES = ("7z", "git", "python3", "go")


@dataclass(frozen=True)
class CheckResult:
    name: str
    ok: bool
    detail: str


def run_checks(probe) -> list[CheckResult]:
    results = []

    free = probe.free_gb(BUILD_DRIVE)
    results.append(CheckResult(
        "disk_e", free >= MIN_FREE_GB,
        f"{BUILD_DRIVE}: has {free} GB free, needs {MIN_FREE_GB} GB"
        + ("" if free >= MIN_FREE_GB else f" ({MIN_FREE_GB - free} GB short)")))

    free_c = probe.free_gb("C")
    results.append(CheckResult(
        "disk_c", free_c >= MIN_FREE_GB_C,
        f"C: has {free_c} GB free, needs {MIN_FREE_GB_C} GB for Visual Studio and temp files"))

    lp = probe.long_paths_enabled()
    results.append(CheckResult("long_paths", lp, "LongPathsEnabled is " + ("1" if lp else "0, must be 1")))

    have = probe.vs_components()
    missing = [c for c in VS_COMPONENTS if c not in have]
    results.append(CheckResult(
        "vs_components", not missing,
        "all present" if not missing else "missing: " + ", ".join(missing)))

    sdks = probe.sdk_versions()
    results.append(CheckResult("windows_sdk", SDK_VERSION in sdks, f"need {SDK_VERSION}, have {', '.join(sdks) or 'none'}"))

    dbg = probe.sdk_debuggers_installed()
    results.append(CheckResult("sdk_debuggers", dbg, "Debugging Tools for Windows " + ("present" if dbg else "missing")))

    for mod, want in PINNED_MODULES.items():
        got = probe.python_module_version(mod)
        results.append(CheckResult(mod, got == want, f"need {want}, have {got or 'none'}"))

    for exe in EXES:
        found = probe.which(exe)
        results.append(CheckResult(f"exe_{exe}", found, f"{exe} " + ("on PATH" if found else "not on PATH")))

    return results


class Probe:
    """Reads the real machine."""

    def free_gb(self, drive: str) -> int:
        try:
            return shutil.disk_usage(f"{drive}:\\").free // (1024 ** 3)
        except OSError:
            return 0

    def long_paths_enabled(self) -> bool:
        import winreg
        try:
            with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"SYSTEM\CurrentControlSet\Control\FileSystem") as k:
                return winreg.QueryValueEx(k, "LongPathsEnabled")[0] == 1
        except OSError:
            return False

    def _vswhere(self) -> Path | None:
        p = Path(r"C:\Program Files (x86)\Microsoft Visual Studio\Installer\vswhere.exe")
        return p if p.exists() else None

    def vs_components(self) -> set[str]:
        vswhere = self._vswhere()
        if not vswhere:
            return set()
        found = set()
        for comp in VS_COMPONENTS:
            out = subprocess.run(
                [str(vswhere), "-products", "*", "-version", "[17.0,18.0)", "-requires", comp,
                 "-property", "installationPath"],
                capture_output=True, text=True)
            if out.stdout.strip():
                found.add(comp)
        return found

    def _kits(self) -> Path:
        return Path(r"C:\Program Files (x86)\Windows Kits\10")

    def sdk_versions(self) -> list[str]:
        inc = self._kits() / "Include"
        return sorted(p.name for p in inc.iterdir()) if inc.exists() else []

    def sdk_debuggers_installed(self) -> bool:
        return (self._kits() / "Debuggers" / "x64" / "cdb.exe").exists()

    def python_module_version(self, name: str) -> str | None:
        try:
            return importlib.metadata.version(name)
        except importlib.metadata.PackageNotFoundError:
            return None

    def which(self, exe: str) -> bool:
        path = shutil.which(exe)
        if exe == "7z" and not path:
            return Path(r"C:\Program Files\7-Zip\7z.exe").exists()
        if exe == "go" and not path:
            return Path(r"E:\tw\tools\go\bin\go.exe").exists()  # upstream's hash-checked Go, used by tbuild.py
        if exe == "python3" and path and "WindowsApps" in path:
            return False  # the Microsoft Store alias, which upstream says to disable
        return path is not None


def main() -> int:
    results = run_checks(Probe())
    for r in results:
        print(f"{'OK  ' if r.ok else 'FAIL'} {r.name:14} {r.detail}")
    return 0 if all(r.ok for r in results) else 1


if __name__ == "__main__":
    sys.exit(main())
