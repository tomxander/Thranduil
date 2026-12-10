import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))

import tbuild  # noqa: E402


def args(*extra):
    return tbuild.parse_args(["--rev", "1", "--sign", "test", "--base-url", "http://127.0.0.1:8765", *extra])


def test_stage_order():
    assert tbuild.plan_stages(args()) == [
        "preflight", "check_env", "fetch_upstream", "prepare_tree", "upstream_build",
        "build_updater", "sign_binaries", "repack_installer", "sign_installer", "make_release",
    ]


def test_skip_upstream_build_for_repack_only():
    stages = tbuild.plan_stages(args("--no-chromium-build"))
    assert "upstream_build" not in stages and "prepare_tree" not in stages
    assert stages[-4:] == ["sign_binaries", "repack_installer", "sign_installer", "make_release"]


def test_azure_without_config_stops_before_build(monkeypatch):
    for var in ("TRANDUIL_AZURE_METADATA", "TRANDUIL_AZURE_DLIB", "TRANDUIL_RELEASE_SUBJECT"):
        monkeypatch.delenv(var, raising=False)
    a = tbuild.parse_args(["--rev", "1", "--sign", "azure", "--base-url", "https://x.invalid/u"])
    with pytest.raises(tbuild.StageFailed, match="preflight"):
        tbuild.run(a, only=["preflight"])


def test_test_signing_pins_test_cert(tmp_path, monkeypatch):
    import signer
    signer.make_test_cert(tmp_path)
    monkeypatch.setattr(signer, "KEYS_DIR", tmp_path)
    flags = tbuild.updater_ldflags(args())
    assert f"main.thumbprints={signer.test_thumbprint(tmp_path)}" in flags
    assert "main.allowUntrusted=true" in flags
    assert "main.defaultFeed=http://127.0.0.1:8765/" in flags


SUBJECT = "CN=Tom Alexander, O=Tom Alexander, L=Kochi, S=Kerala, C=IN"


def test_release_signing_pins_subject_not_thumbprint(monkeypatch):
    # Review C3: Azure Trusted Signing renews its certificate about daily.
    monkeypatch.setenv("TRANDUIL_RELEASE_SUBJECT", SUBJECT)
    a = tbuild.parse_args(["--rev", "1", "--sign", "azure", "--base-url", "https://x.invalid/u"])
    flags = tbuild.updater_ldflags(a)
    assert f'-X "main.signerSubject={SUBJECT}"' in flags
    assert "main.thumbprints=" not in flags and "main.allowUntrusted=true" not in flags


def test_azure_preflight_needs_subject(monkeypatch):
    monkeypatch.setenv("TRANDUIL_AZURE_METADATA", "m.json")
    monkeypatch.setenv("TRANDUIL_AZURE_DLIB", "d.dll")
    monkeypatch.delenv("TRANDUIL_RELEASE_SUBJECT", raising=False)
    a = tbuild.parse_args(["--rev", "1", "--sign", "azure", "--base-url", "https://x.invalid/u"])
    with pytest.raises(tbuild.StageFailed, match="TRANDUIL_RELEASE_SUBJECT"):
        tbuild.run(a, only=["preflight"])


def test_rev_required():
    with pytest.raises(SystemExit):
        tbuild.parse_args(["--sign", "test", "--base-url", "http://x"])


def test_inner_binaries_cover_installed_exes_and_dlls():
    names = {p.name for p in tbuild.inner_binaries(Path("out"))}
    assert {"chrome.exe", "chrome.dll", "chrome_elf.dll", "chrome_proxy.exe", "setup.exe",
            "elevation_service.exe", "notification_helper.exe", "tranduil_update.exe"} <= names
