import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

import fetch_upstream  # noqa: E402
import fetch_zen  # noqa: E402
import check_zen_env  # noqa: E402


def test_zen_pin_is_1_26b():
    pin = fetch_upstream.read_pin(ROOT / "upstream" / "zen.pin")
    assert pin.url == "https://github.com/zen-browser/desktop.git"
    assert pin.tag == "1.26b"
    assert pin.commit == "a9b6d24f890de22ec0ea6b547d278431a2c02ed1"


def test_fetch_zen_checks_out_the_pin_on_e(monkeypatch):
    seen = []
    monkeypatch.setattr(fetch_upstream, "fetch", lambda pin, dest: seen.append((pin.tag, dest)))
    assert fetch_zen.main() == 0
    assert seen == [("1.26b", Path(r"E:\tw\zen"))]


class Probe:
    def __init__(self, **kw):
        self.free = kw.get("free", {"E": 200})
        self.exes = kw.get("exes", {"node": "v24.21.0", "python": "3.12", "git": "2", "cargo": "1",
                                    "rustc": "1", "7z": "x", "sccache": "x"})
        self.files = kw.get("files", {r"E:\mozilla-build\start-shell.bat"})
        self.env = kw.get("env", {"MOZBUILD_STATE_PATH": r"E:\tw\mozbuild", "TEMP": r"E:\tw\tmp",
                                  "RUSTUP_HOME": r"E:\tw\rustup", "CARGO_HOME": r"E:\tw\cargo"})
        self.vs = kw.get("vs", True)

    def free_gb(self, drive):
        return self.free.get(drive, 0)

    def version(self, exe):
        return self.exes.get(exe)

    def exists(self, path):
        return path in self.files

    def getenv(self, name):
        return self.env.get(name)

    def has_vs_cpp(self):
        return self.vs


def names_failing(probe):
    return {r.name for r in check_zen_env.run_checks(probe) if not r.ok}


def test_everything_present_passes():
    assert names_failing(Probe()) == set()


def test_disk_needs_60_gb_on_e():
    assert "disk_e" in names_failing(Probe(free={"E": 59}))
    assert "disk_e" not in names_failing(Probe(free={"E": 60}))


def test_toolchain_state_on_c_fails():
    env = {"MOZBUILD_STATE_PATH": r"C:\Users\USER\.mozbuild", "TEMP": r"E:\tw\tmp",
           "RUSTUP_HOME": r"E:\tw\rustup", "CARGO_HOME": r"E:\tw\cargo"}
    assert "MOZBUILD_STATE_PATH" in names_failing(Probe(env=env))


def test_missing_tools_are_named():
    exes = {"node": "v20.0.0", "python": "3.12", "git": "2", "cargo": "1", "rustc": "1", "7z": "x"}
    failing = names_failing(Probe(exes=exes, files=set(), vs=False))
    assert {"node", "sccache", "mozillabuild", "vs_cpp"} <= failing
