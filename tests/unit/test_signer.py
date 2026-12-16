import shutil
import subprocess
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))

import signer  # noqa: E402

pytestmark = pytest.mark.skipif(sys.platform != "win32", reason="signing uses Windows' signtool")


@pytest.fixture(scope="module")
def keys(tmp_path_factory):
    d = tmp_path_factory.mktemp("keys")
    signer.make_test_cert(d)
    return d


@pytest.fixture
def unsigned_exe(tmp_path):
    exe = tmp_path / "tiny.exe"
    shutil.copyfile(sys.executable, exe)  # a real PE file; strip any signature it has
    subprocess.run([str(signer.signtool()), "remove", "/s", str(exe)], capture_output=True)
    return exe


def test_verify_false_for_unsigned(unsigned_exe):
    assert signer.verify(unsigned_exe) is False


def test_test_backend_signs_and_verifies(unsigned_exe, keys):
    signer.sign([unsigned_exe], "test", keys_dir=keys)
    assert signer.verify(unsigned_exe, expect_thumbprint=signer.test_thumbprint(keys)) is True


def test_untrusted_cert_fails_without_pinned_thumbprint(unsigned_exe, keys):
    signer.sign([unsigned_exe], "test", keys_dir=keys)
    assert signer.verify(unsigned_exe) is False  # not in Windows' trust store, and no pin given


def test_wrong_thumbprint_fails(unsigned_exe, keys):
    signer.sign([unsigned_exe], "test", keys_dir=keys)
    assert signer.verify(unsigned_exe, expect_thumbprint="00" * 20) is False


def test_tampered_file_fails(unsigned_exe, keys):
    signer.sign([unsigned_exe], "test", keys_dir=keys)
    data = bytearray(unsigned_exe.read_bytes())
    data[0x200] ^= 0xFF  # inside the signed image
    unsigned_exe.write_bytes(bytes(data))
    assert signer.verify(unsigned_exe, expect_thumbprint=signer.test_thumbprint(keys)) is False


def test_make_test_cert_refuses_to_overwrite(keys):
    with pytest.raises(FileExistsError):
        signer.make_test_cert(keys)


def test_azure_backend_unconfigured_raises(unsigned_exe, monkeypatch):
    monkeypatch.delenv("TRANDUIL_AZURE_METADATA", raising=False)
    with pytest.raises(RuntimeError, match="Azure Trusted Signing not configured"):
        signer.sign([unsigned_exe], "azure")


def test_subject_pin_requires_exact_subject(unsigned_exe, keys):
    signer.sign([unsigned_exe], "test", keys_dir=keys)
    # The test certificate isn't trusted, so a subject pin (release mode) must refuse it even when
    # the subject matches.
    assert signer.verify(unsigned_exe, expect_subject="CN=Tranduil Test Signing (not trusted)") is False


def test_subject_pin_rejects_other_subject():
    import os
    ps = os.path.join(os.environ["SystemRoot"], "System32", "WindowsPowerShell", "v1.0", "powershell.exe")
    assert signer.verify(Path(ps), expect_subject="CN=Someone Else") is False
    subject = signer._signature(Path(ps))["subject"]
    assert signer.verify(Path(ps), expect_subject=subject) is True
