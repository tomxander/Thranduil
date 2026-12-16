import importlib
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
import workdir  # noqa: E402

import pytest

windows_paths = pytest.mark.skipif(sys.platform != "win32", reason="Windows paths")


@windows_paths
def test_work_folder_follows_tranduil_work(monkeypatch):
    monkeypatch.setenv("TRANDUIL_WORK", r"D:\build\tw")
    w = importlib.reload(workdir)
    try:
        assert w.ZEN == Path(r"D:\build\tw\zen")
        assert w.BIN == Path(r"D:\build\tw\zen\engine\obj-x86_64-pc-windows-msvc\dist\bin")
        assert w.DRIVE == "D"
    finally:
        monkeypatch.delenv("TRANDUIL_WORK")
        importlib.reload(workdir)


@windows_paths
def test_default_is_toms_e_drive(monkeypatch):
    monkeypatch.delenv("TRANDUIL_WORK", raising=False)
    w = importlib.reload(workdir)
    assert w.WORK == Path(r"E:\tw") and w.DRIVE == "E"


def test_no_script_names_this_pcs_folders():
    root = Path(__file__).resolve().parents[2] / "scripts"
    bad = [f.name for f in root.rglob("*.py") if f.name != "workdir.py"
           and any(p in f.read_text(encoding="utf-8") for p in ('r"E:\\tw', "C:\\Users\\USER", 'r"E:\\Claude'))]
    assert bad == []
