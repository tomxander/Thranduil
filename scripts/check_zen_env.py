"""Checks this PC has what Zen Browser (Firefox 162) needs to build Tranduil on Windows.

From Zen's building guide (docs.zen-browser.app/contribute/desktop/building): MozillaBuild, 7-Zip,
Visual Studio's C++ workload, Git, Python 3, Node 21+, sccache, Rust and Cargo, 30 GB free. Plus
Tranduil's own rule: every toolchain, cache and temp folder on the work folder's drive (TRANDUIL_WORK,
E:\tw on Tom's PC, where C: is nearly full).

Run: python scripts/check_zen_env.py   (exit 0 when every check passes)
"""
from __future__ import annotations

import os
import re
import shutil
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

import workdir

MIN_FREE_GB = 60  # Zen asks for 30; a Firefox objdir plus toolchains needs room to spare
MIN_NODE = 21
MOZILLABUILD = os.environ.get("MOZILLABUILD_START", rf"{workdir.DRIVE}:\mozilla-build\start-shell.bat")
TOOLS = ("python", "git", "cargo", "rustc", "7z", "sccache")
ON_E = ("MOZBUILD_STATE_PATH", "TEMP", "RUSTUP_HOME", "CARGO_HOME")  # on the work drive


@dataclass(frozen=True)
class CheckResult:
    name: str
    ok: bool
    detail: str


def run_checks(probe, drive: str = workdir.DRIVE) -> list[CheckResult]:
    out = []
    free = probe.free_gb(drive)
    out.append(CheckResult("disk_e", free >= MIN_FREE_GB, f"{drive}: has {free} GB free, needs {MIN_FREE_GB}"))
    node = probe.version("node")
    major = int(re.search(r"(\d+)", node).group(1)) if node else 0
    out.append(CheckResult("node", major >= MIN_NODE, f"node {node or 'missing'}, needs {MIN_NODE}+"))
    for tool in TOOLS:
        v = probe.version(tool)
        out.append(CheckResult(tool, v is not None, f"{tool} {v or 'missing'}"))
    out.append(CheckResult("mozillabuild", probe.exists(MOZILLABUILD), MOZILLABUILD))
    out.append(CheckResult("vs_cpp", probe.has_vs_cpp(), "Visual Studio C++ tools"))
    for name in ON_E:
        value = probe.getenv(name) or ""
        out.append(CheckResult(name, value.upper().startswith(f"{drive}:"),
                               f"{name}={value or 'unset'} (must be on {drive}:)"))
    return out


class RealProbe:
    def free_gb(self, drive):
        return shutil.disk_usage(f"{drive}:\\").free // 2**30

    def version(self, exe):
        path = shutil.which(exe) or (r"C:\Program Files\7-Zip\7z.exe" if exe == "7z" and
                                      Path(r"C:\Program Files\7-Zip\7z.exe").exists() else None)
        if not path:
            return None
        try:
            r = subprocess.run([path, "--version" if exe != "7z" else "i"], capture_output=True, text=True,
                               timeout=30)
            return (r.stdout or r.stderr).strip().splitlines()[0] if (r.stdout or r.stderr) else "present"
        except (OSError, subprocess.TimeoutExpired):
            return "present"

    def exists(self, path):
        return Path(path).exists()

    def getenv(self, name):
        return os.environ.get(name)

    def has_vs_cpp(self):
        vswhere = Path(r"C:\Program Files (x86)\Microsoft Visual Studio\Installer\vswhere.exe")
        if not vswhere.exists():
            return False
        r = subprocess.run([str(vswhere), "-products", "*", "-requires",
                            "Microsoft.VisualStudio.Component.VC.Tools.x86.x64", "-property", "installationPath"],
                           capture_output=True, text=True)
        return bool(r.stdout.strip())


def main() -> int:
    results = run_checks(RealProbe())
    for r in results:
        print(f"{'ok  ' if r.ok else 'FAIL'} {r.name}: {r.detail}")
    return 0 if all(r.ok for r in results) else 1


if __name__ == "__main__":
    sys.exit(main())
