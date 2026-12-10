import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))

import check_env  # noqa: E402

REQUIRED_COMPONENTS = {
    "Microsoft.VisualStudio.Component.VC.Tools.x86.x64",
    "Microsoft.VisualStudio.Component.VC.ATLMFC",
    "Microsoft.VisualStudio.Component.Windows11SDK.26100",
}


class FakeProbe:
    def __init__(self, **over):
        self.values = {
            "free_gb": {"E": 150, "C": 20},
            "long_paths": True,
            "components": set(REQUIRED_COMPONENTS),
            "sdks": ["10.0.22000.0", "10.0.26100.0", "10.0.28000.0"],
            "debuggers": True,
            "modules": {"httplib2": "0.22.0", "clang": "21.1.7"},
            "exes": {"7z", "git", "python3", "go"},
        }
        self.values.update(over)

    def free_gb(self, drive):
        return self.values["free_gb"].get(drive, 0)

    def long_paths_enabled(self):
        return self.values["long_paths"]

    def vs_components(self):
        return self.values["components"]

    def sdk_versions(self):
        return self.values["sdks"]

    def sdk_debuggers_installed(self):
        return self.values["debuggers"]

    def python_module_version(self, name):
        return self.values["modules"].get(name)

    def which(self, exe):
        return exe in self.values["exes"]


def by_name(results):
    return {r.name: r for r in results}


def test_all_good_passes():
    results = check_env.run_checks(FakeProbe())
    assert results and all(r.ok for r in results), [r for r in results if not r.ok]


def test_low_disk_on_e_fails_and_names_shortfall():
    r = by_name(check_env.run_checks(FakeProbe(free_gb={"E": 80, "C": 20})))["disk_e"]
    assert not r.ok
    assert "80" in r.detail and str(check_env.MIN_FREE_GB) in r.detail


def test_min_free_gb_is_110():
    assert check_env.MIN_FREE_GB == 110


def test_long_paths_disabled_fails():
    assert not by_name(check_env.run_checks(FakeProbe(long_paths=False)))["long_paths"].ok


def test_httplib2_wrong_version_fails():
    mods = {"httplib2": "0.21.0", "clang": "21.1.7"}
    assert not by_name(check_env.run_checks(FakeProbe(modules=mods)))["httplib2"].ok


def test_httplib2_and_clang_pinned_versions_pass():
    r = by_name(check_env.run_checks(FakeProbe()))
    assert r["httplib2"].ok and r["clang"].ok


def test_missing_sdk_fails():
    assert not by_name(check_env.run_checks(FakeProbe(sdks=["10.0.22000.0"])))["windows_sdk"].ok


def test_missing_atlmfc_fails():
    comps = REQUIRED_COMPONENTS - {"Microsoft.VisualStudio.Component.VC.ATLMFC"}
    r = by_name(check_env.run_checks(FakeProbe(components=comps)))["vs_components"]
    assert not r.ok and "ATLMFC" in r.detail


def test_missing_debuggers_fails():
    assert not by_name(check_env.run_checks(FakeProbe(debuggers=False)))["sdk_debuggers"].ok


def test_missing_7zip_fails():
    assert not by_name(check_env.run_checks(FakeProbe(exes={"git", "python3", "go"})))["exe_7z"].ok


def test_needs_sdk_28000_for_chromium_158():
    # Chromium 158's build/vs_toolchain.py: SDK_VERSION = '10.0.28000.0'. 26100 alone fails at gn gen.
    assert check_env.SDK_VERSION == "10.0.28000.0"
    assert not by_name(check_env.run_checks(FakeProbe(sdks=["10.0.26100.0"])))["windows_sdk"].ok


def test_c_needs_8_gb_once_toolchain_installed():
    # Visual Studio and the SDK are installed; the build's temp files go to E:\tw\tmp.
    assert check_env.MIN_FREE_GB_C == 8
    assert by_name(check_env.run_checks(FakeProbe(free_gb={"E": 150, "C": 12})))["disk_c"].ok
    assert not by_name(check_env.run_checks(FakeProbe(free_gb={"E": 150, "C": 5})))["disk_c"].ok
