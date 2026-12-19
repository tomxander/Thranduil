import hashlib
import json
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

import zrelease  # noqa: E402


def test_update_xml_lists_the_mar_url_size_and_sha512(tmp_path):
    mar = tmp_path / "tranduil-1.26b-t2.complete.mar"
    mar.write_bytes(b"a mar" * 1000)
    xml = zrelease.update_xml(mar, version="1.26b-t2", app_version="162.0", build_id="20261215190000",
                              base_url="https://example.test/tranduil/update")
    root = ET.fromstring(xml)
    assert root.tag == "updates"
    update = root.find("update")
    assert update.get("displayVersion") == "1.26b-t2"
    assert update.get("appVersion") == "162.0"
    assert update.get("buildID") == "20261215190000"
    patch = update.find("patch")
    assert patch.get("type") == "complete"
    assert patch.get("URL") == "https://example.test/tranduil/update/tranduil-1.26b-t2.complete.mar"
    assert patch.get("hashFunction") == "sha512"
    assert patch.get("hashValue") == hashlib.sha512(mar.read_bytes()).hexdigest()
    assert patch.get("size") == str(mar.stat().st_size)


def test_release_folder_with_key_material_is_refused(tmp_path):
    (tmp_path / "update.xml").write_text("<updates/>")
    zrelease.assert_no_secrets(tmp_path)
    (tmp_path / "private_key.pem").write_text("-----BEGIN PRIVATE KEY-----\nxx\n")
    with pytest.raises(zrelease.SecretInRelease):
        zrelease.assert_no_secrets(tmp_path)


def test_sha256sums_lists_every_file(tmp_path):
    (tmp_path / "a.mar").write_bytes(b"a")
    (tmp_path / "update.xml").write_bytes(b"x")
    zrelease.write_sha256sums(tmp_path)
    lines = (tmp_path / "SHA256SUMS").read_text().splitlines()
    assert f"{hashlib.sha256(b'a').hexdigest()}  a.mar" in lines
    assert len(lines) == 2


@pytest.mark.skipif(not zrelease.tools_available(), reason="needs a built Zen (signmar, certutil, mar)")
def test_a_mar_signed_with_another_key_does_not_verify(tmp_path):
    ours = zrelease.make_key(tmp_path / "ours")
    theirs = zrelease.make_key(tmp_path / "theirs")
    payload = tmp_path / "payload"
    payload.mkdir()
    (payload / "hello.txt").write_text("hello")
    unsigned = tmp_path / "plain.mar"
    zrelease.create_mar(payload, unsigned, version="1.0")
    signed = tmp_path / "signed.mar"
    zrelease.sign_mar(unsigned, signed, ours)
    assert zrelease.verify_mar(signed, ours / "public_key.der")
    assert not zrelease.verify_mar(signed, theirs / "public_key.der")
    assert not zrelease.verify_mar(unsigned, ours / "public_key.der")


def test_make_key_never_overwrites(tmp_path):
    if not zrelease.tools_available():
        pytest.skip("needs certutil from a built Zen")
    zrelease.make_key(tmp_path / "k")
    with pytest.raises(FileExistsError):
        zrelease.make_key(tmp_path / "k")


@pytest.mark.skipif(not zrelease.tools_available(), reason="needs a built Zen (signmar, certutil, mar)")
def test_relative_paths_verify_too(tmp_path, monkeypatch):
    # signmar runs from the build's bin folder: a relative path must still mean the caller's.
    keys = zrelease.make_key(tmp_path / "k")
    payload = tmp_path / "p"
    payload.mkdir()
    (payload / "a.txt").write_text("a")
    zrelease.create_mar(payload, tmp_path / "u.mar", version="1.0")
    zrelease.sign_mar(tmp_path / "u.mar", tmp_path / "s.mar", keys)
    monkeypatch.chdir(tmp_path)
    assert zrelease.verify_mar(Path("s.mar"), Path("k") / "public_key.der")


def test_the_feed_sits_where_the_browser_asks_for_it():
    # application.ini: https://HOST/updates/browser/%BUILD_TARGET%/%CHANNEL%/update.xml
    assert zrelease.FEED_PATH == "updates/browser/WINNT_x86_64-msvc-x64/tranduil/update.xml"

def test_the_scoop_manifest_names_the_zip_its_hash_and_turns_tranduils_own_updates_off(tmp_path):
    z = tmp_path / "tranduil-1.26b-t2.en-US.win64.zip"
    z.write_bytes(b"a zip" * 100)
    m = zrelease.scoop_manifest("1.26b-t2", "https://example.test/tranduil/tranduil-1.26b-t2.en-US.win64.zip", z)
    assert m["version"] == "1.26b-t2"
    assert m["url"] == "https://example.test/tranduil/tranduil-1.26b-t2.en-US.win64.zip"
    assert m["hash"] == hashlib.sha256(z.read_bytes()).hexdigest()
    assert m["extract_dir"] == "tranduil"
    assert m["bin"] == "tranduil.exe"
    assert m["shortcuts"] == [["tranduil.exe", "Tranduil"]]
    assert m["license"] == "MIT"
    assert "Search" not in json.dumps(m)
    # Scoop updates it: Tranduil's own updater stays out of Scoop's folder (Firefox's policies file).
    assert any("DisableAppUpdate" in line for line in m["post_install"])


def test_the_scoop_manifest_only_takes_an_https_address(tmp_path):
    z = tmp_path / "t.zip"
    z.write_bytes(b"x")
    with pytest.raises(ValueError):
        zrelease.scoop_manifest("1.26b-t2", "http://example.test/t.zip", z)


def test_the_bucket_holds_no_manifest_until_a_release_is_out():
    assert (ROOT / "bucket" / "README.md").exists()
    assert not (ROOT / "bucket" / "tranduil.json").exists()

