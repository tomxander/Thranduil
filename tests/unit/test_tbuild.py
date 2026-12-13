import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))

import tbuild  # noqa: E402


def args(*extra):
    return tbuild.parse_args(["--rev", "1", "--sign", "test", "--base-url", "http://127.0.0.1:8765", *extra])


def test_stage_order():
    assert tbuild.plan_stages(args()) == [
        "preflight", "check_env", "fetch_upstream", "prepare_tree", "clean_source", "upstream_build",
        "build_updater", "copy_extension", "sign_binaries", "repack_installer", "sign_installer",
        "make_release",
    ]


def test_skip_upstream_build_for_repack_only():
    stages = tbuild.plan_stages(args("--no-chromium-build"))
    assert "upstream_build" not in stages and "prepare_tree" not in stages
    assert stages[-4:] == ["sign_binaries", "repack_installer", "sign_installer", "make_release"]


def test_resume_keeps_the_tree_and_compiles():
    stages = tbuild.plan_stages(args("--resume"))
    assert not {"fetch_upstream", "prepare_tree", "clean_source"} & set(stages)
    assert stages[stages.index("upstream_build") + 1] == "build_updater"


def test_fresh_build_runs_upstream_build_py():
    cmd, cwd = tbuild.upstream_build_cmd(args())
    assert cmd[1:] == ["build.py", "--tarball"] and cwd == tbuild.UCW


def test_resume_runs_ninja_in_the_existing_tree():
    cmd, cwd = tbuild.upstream_build_cmd(args("--resume"))
    assert cwd == tbuild.UCW / "build" / "src"
    assert cmd == [str(cwd / "third_party" / "ninja" / "ninja.exe"), "-C", r"out\Default",
                   "chrome", "chromedriver", "mini_installer"]


def test_resume_and_no_chromium_build_conflict():
    with pytest.raises(SystemExit):
        args("--resume", "--no-chromium-build")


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


def test_clean_source_keeps_download_cache(tmp_path):
    # Review I3: upstream build.py can't build into an existing source tree.
    ucw = tmp_path / "ucw"
    (ucw / "build" / "src" / "out" / "Default").mkdir(parents=True)
    (ucw / "build" / "download_cache").mkdir(parents=True)
    (ucw / "build" / "download_cache" / "chromium.tar.xz").write_text("big")
    tbuild.clean_source(ucw)
    assert not (ucw / "build" / "src").exists()
    assert (ucw / "build" / "download_cache" / "chromium.tar.xz").read_text() == "big"


def test_clean_source_removes_read_only_files(tmp_path):
    # Git marks pack files read-only on Windows; the 159 build stopped on one in a vendored repo.
    import os
    import stat
    ucw = tmp_path / "ucw"
    pack = ucw / "build" / "src" / "third_party" / "x" / ".git" / "objects" / "pack" / "pack-1.idx"
    pack.parent.mkdir(parents=True)
    pack.write_text("idx")
    os.chmod(pack, stat.S_IREAD)
    tbuild.clean_source(ucw)
    assert not (ucw / "build" / "src").exists()


def test_clean_source_without_tree_is_fine(tmp_path):
    tbuild.clean_source(tmp_path / "ucw")


def test_preflight_rejects_mismatched_update_key(tmp_path):
    # Review I5: an updater built with the wrong public key rejects every future update.
    import keys
    priv, pub = tmp_path / "priv.key", tmp_path / "pub.key"
    keys.new_keypair(priv, pub)
    tbuild.check_update_key(priv, pub)  # matching pair: fine
    keys.new_keypair(tmp_path / "other_priv.key", tmp_path / "other_pub.key")
    with pytest.raises(RuntimeError, match="doesn't match"):
        tbuild.check_update_key(priv, tmp_path / "other_pub.key")


def test_preflight_rejects_placeholder_public_key(tmp_path):
    import keys
    priv, pub = tmp_path / "priv.key", tmp_path / "pub.key"
    keys.new_keypair(priv, pub)
    pub.write_bytes(b"PLACEHOLDER: run python scripts/keys.py new\n")
    with pytest.raises(RuntimeError, match="doesn't match"):
        tbuild.check_update_key(priv, pub)


def test_pub_key_is_binary_in_git():
    attrs = (Path(__file__).resolve().parents[2] / ".gitattributes").read_text()
    assert "updater/cmd/tranduil_update/update_pub.key binary" in attrs.splitlines()


def test_build_temp_files_go_to_the_work_drive(tmp_path):
    env = tbuild.build_env({"PATH": "x", "TEMP": r"C:\Users\u\AppData\Local\Temp"}, work=tmp_path)
    assert env["TEMP"] == env["TMP"] == str(tmp_path / "tmp")
    assert (tmp_path / "tmp").is_dir()


def test_build_puts_bootstrapped_gn_on_path(tmp_path):
    # V8's metagen looks for gn under buildtools\win or on PATH; build.py bootstraps it into out\Default.
    out = str(tmp_path / "ucw" / "build" / "src" / "out" / "Default")
    env = tbuild.build_env({"PATH": r"C:\x;C:\y"}, work=tmp_path)
    assert env["PATH"] == out + r";C:\x;C:\y"


def test_build_path_keeps_one_path_key_whatever_its_case(tmp_path):
    env = tbuild.build_env({"Path": r"C:\x"}, work=tmp_path)
    assert [k for k in env if k.upper() == "PATH"] == ["PATH"]
    assert env["PATH"].endswith(r";C:\x")


def test_copy_extension_mirrors_it_without_tests_or_caches(tmp_path, monkeypatch):
    src = tmp_path / "extension"
    for rel, text in {"manifest.json": "{}", "sw.js": "x", "shield/rules.json": "[]",
                      "test/a.test.js": "t", "_metadata/x": "c"}.items():
        (src / rel).parent.mkdir(parents=True, exist_ok=True)
        (src / rel).write_text(text)
    out = tmp_path / "out"
    stale = out / "resources" / "tranduil" / "old.js"
    stale.parent.mkdir(parents=True)
    stale.write_text("gone")
    (tmp_path / "LICENSES").mkdir()
    (tmp_path / "LICENSES" / "search.txt").write_text("MIT")
    (tmp_path / "branding").mkdir()
    (tmp_path / "branding" / "initial_preferences.json").write_text('{"a": 1}')
    checks = []
    monkeypatch.setattr(tbuild, "_run", lambda cmd, cwd=None, env=None: checks.append(cmd))
    tbuild.copy_extension(src, out, tmp_path)
    copied = out / "resources" / "tranduil"
    assert (copied / "manifest.json").exists() and (copied / "shield" / "rules.json").exists()
    assert not (copied / "test").exists() and not (copied / "_metadata").exists()
    assert not stale.exists()
    assert (copied / "LICENSE.Search.txt").read_text() == "MIT"
    assert (out / "initial_preferences").read_text() == '{"a": 1}'
    assert any("build.mjs" in str(c) for cmd in checks for c in cmd)
    assert any("lift_search.py" in str(c) for cmd in checks for c in cmd)


def test_initial_preferences_keep_typing_on_the_pc():
    # Spec 6.4: address-field suggestions come from local history only; nothing typed is sent to
    # the search engine before Enter. The only Chromium default M2 changes.
    import json
    prefs = json.loads((tbuild.ROOT / "branding" / "initial_preferences.json").read_text())
    assert prefs == {"search": {"suggest_enabled": False}}


def test_empty_midl_placeholders_are_cleared(tmp_path):
    # ungoogled-chromium strips the checked-in .tlb files; midl.py leaves empty placeholders on
    # the first build and fails on them when a version bump regenerates the GUIDs.
    win = tmp_path / "third_party" / "win_build_output" / "midl" / "chrome" / "x64"
    win.mkdir(parents=True)
    (win / "empty.tlb").write_bytes(b"")
    (win / "real.tlb").write_bytes(b"MSFT\x02\x00\x01\x00rest")
    (win / "empty.h").write_bytes(b"")
    assert tbuild.clear_empty_midl_placeholders(tmp_path) == [win / "empty.tlb"]
    assert not (win / "empty.tlb").exists()
    assert (win / "real.tlb").exists() and (win / "empty.h").exists()


def test_resume_clears_midl_placeholders_before_compiling(monkeypatch):
    calls = []
    monkeypatch.setattr(tbuild, "clear_empty_midl_placeholders", lambda src: calls.append(("clear", src)) or [])
    monkeypatch.setattr(tbuild, "_run", lambda cmd, cwd=None, env=None: calls.append(("run", cmd[0])))
    tbuild.stage_upstream_build(args("--resume"))
    assert calls[0] == ("clear", tbuild.UCW / "build" / "src")
    assert calls[1][0] == "run"
