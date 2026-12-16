"""Prepares Z1 Task 8's rehearsal: N's signed installer, N+1's release folder (our key) and the
same N+1 signed with a throwaway key (which N must refuse). Installs nothing."""
import shutil
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / "scripts"))
import zbuild  # noqa: E402
import zrelease  # noqa: E402

import workdir  # noqa: E402
OUT = workdir.WORK / "release"
py = [sys.executable]


def step(msg, *cmd):
    print("==", msg, flush=True)
    subprocess.run([*py, *cmd], check=True, cwd=REPO)


# N: 1.26b-t1, already built with the updater certificate.
step("sign and package N", "scripts/zbuild.py", "sign")
n_dir = OUT / "n-1.26b-t1"
n_dir.mkdir(parents=True, exist_ok=True)
shutil.copy2(zbuild.installer(zbuild.DIST), n_dir)

# N+1: 1.26b-t2, a version-only change.
step("brand N+1", "scripts/zbrand.py", "--version", "1.26b-t2")
step("build N+1", "scripts/zbuild.py", "build")
step("sign and package N+1", "scripts/zbuild.py", "sign")
step("release N+1", "scripts/zrelease.py", "make", "1.26b-t2", "http://127.0.0.1:8765", str(OUT / "n1-1.26b-t2"))

# The same N+1, signed with a throwaway key: N must refuse it.
print("== release N+1 signed with another key", flush=True)
other = OUT / "throwaway-mar-key"
if not (other / "nss").exists():
    zrelease.make_key(other)
zrelease.make("1.26b-t2", "http://127.0.0.1:8765", OUT / "n1-1.26b-t2-wrong-key", keys=other,
              cert=other / "public_key.der")
print("REHEARSAL-PREP-DONE", flush=True)
