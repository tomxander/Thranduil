import hashlib
import json
import shutil
import subprocess
import sys
from pathlib import Path

import pytest
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))

import keys  # noqa: E402
import make_release  # noqa: E402
import signer  # noqa: E402

BASE = "https://example.invalid/tranduil/update"
VERSION = "159.0.8154.5801"


@pytest.fixture(scope="module")
def certs(tmp_path_factory):
    d = tmp_path_factory.mktemp("certs")
    signer.make_test_cert(d)
    return d


@pytest.fixture
def keypair(tmp_path):
    priv, pub = tmp_path / "keys" / "update_priv.key", tmp_path / "pub" / "update_pub.key"
    keys.new_keypair(priv, pub)
    return priv, pub


@pytest.fixture
def signed_installer(tmp_path, certs):
    exe = tmp_path / "mini_installer.exe"
    shutil.copyfile(sys.executable, exe)
    subprocess.run([str(signer.signtool()), "remove", "/s", str(exe)], capture_output=True)
    signer.sign([exe], "test", keys_dir=certs)
    return exe


def make(tmp_path, installer, keypair, certs, **kw):
    out = tmp_path / "release"
    kw.setdefault("pub_key", keypair[1])
    make_release.make(installer, VERSION, BASE, out, keypair[0],
                      expect_thumbprint=signer.test_thumbprint(certs), **kw)
    return out


def test_new_keypair_writes_raw_keys(keypair):
    priv, pub = keypair
    assert len(priv.read_bytes()) == 32 and len(pub.read_bytes()) == 32


def test_new_keypair_refuses_to_overwrite(keypair):
    with pytest.raises(FileExistsError):
        keys.new_keypair(*keypair)


def test_manifest_matches_installer(tmp_path, signed_installer, keypair, certs):
    out = make(tmp_path, signed_installer, keypair, certs)
    m = json.loads((out / "stable.json").read_bytes())
    data = signed_installer.read_bytes()
    name = f"Tranduil_{VERSION}_installer_x64.exe"
    assert m == {"version": VERSION, "url": f"{BASE}/{name}",
                 "sha256": hashlib.sha256(data).hexdigest(), "size": len(data)}
    assert (out / name).read_bytes() == data


def test_signature_verifies(tmp_path, signed_installer, keypair, certs):
    out = make(tmp_path, signed_installer, keypair, certs)
    pub = Ed25519PublicKey.from_public_bytes(keypair[1].read_bytes())
    pub.verify((out / "stable.json.sig").read_bytes(), (out / "stable.json").read_bytes())  # raises if bad


def test_sha256sums(tmp_path, signed_installer, keypair, certs):
    out = make(tmp_path, signed_installer, keypair, certs)
    sums = (out / "SHA256SUMS").read_text().splitlines()
    names = {line.split("  ", 1)[1] for line in sums}
    assert names == {f"Tranduil_{VERSION}_installer_x64.exe", "stable.json", "stable.json.sig"}


def test_refuses_unsigned_installer(tmp_path, keypair, certs):
    exe = tmp_path / "unsigned.exe"
    shutil.copyfile(sys.executable, exe)
    subprocess.run([str(signer.signtool()), "remove", "/s", str(exe)], capture_output=True)
    with pytest.raises(ValueError, match="not signed"):
        make(tmp_path, exe, keypair, certs)


def test_copies_licences_under_distinct_names(tmp_path, signed_installer, keypair, certs):
    # Review I6: several projects ship a file called LICENSE; none may overwrite another.
    credits = tmp_path / "about_credits.html"
    credits.write_text("<html>credits</html>")
    (tmp_path / "a").mkdir()
    (tmp_path / "b").mkdir()
    (tmp_path / "a" / "LICENSE").write_text("BSD ungoogled")
    (tmp_path / "b" / "LICENSE").write_text("MIT Tranduil")
    out = make(tmp_path, signed_installer, keypair, certs, licences={
        "about_credits.html": credits,
        "LICENSE.ungoogled-chromium.txt": tmp_path / "a" / "LICENSE",
        "LICENSE.Tranduil.txt": tmp_path / "b" / "LICENSE",
    })
    assert (out / "LICENSES" / "LICENSE.ungoogled-chromium.txt").read_text() == "BSD ungoogled"
    assert (out / "LICENSES" / "LICENSE.Tranduil.txt").read_text() == "MIT Tranduil"
    assert (out / "LICENSES" / "about_credits.html").read_text() == "<html>credits</html>"


def test_refuses_key_the_updater_does_not_embed(tmp_path, signed_installer, keypair, certs):
    # Review I5: the feed must verify against the public key the updater was built with.
    import keys
    keys.new_keypair(tmp_path / "other_priv.key", tmp_path / "other_pub.key")
    with pytest.raises(ValueError, match="embedded"):
        make(tmp_path, signed_installer, keypair, certs, pub_key=tmp_path / "other_pub.key")


def test_refuses_bad_version(tmp_path, signed_installer, keypair, certs):
    with pytest.raises(ValueError):
        make_release.make(signed_installer, "159.0.8154", BASE, tmp_path / "r", keypair[0],
                          expect_thumbprint=signer.test_thumbprint(certs), pub_key=keypair[1])
