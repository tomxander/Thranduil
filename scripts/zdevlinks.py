"""Turns the dev build's links that sandboxed processes must read into real files.

A dev build's dist/bin holds links into the build folder (mach links what it doesn't copy). The
media engine's helper process runs in Windows' most locked-down container (an LPAC), which may
read only what dist/bin's own permissions cover: Firefox grants the container dist/bin at runtime
(sandboxBroker.cpp, EnsureLpacPermsissionsOnDir), and a link's target, elsewhere, has no such
grant. Such a process couldn't open dependentlibs.list, the first file it reads, and showed
"Couldn't load XPCOM." (Tom, 16-17 Dec 2026, on YouTube and Google pages with video). An
installed Tranduil has real files, so only dev builds need this. Run after every build.

    python scripts/zdevlinks.py            # dist/bin from the work folder

It also marks the build so every profile drops its compiled scripts at the next start (see
mark_for_purge): without that, a profile kept running scripts from before a quick rebuild.
"""
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import workdir  # noqa: E402

# Read by every process before it loads xul.dll (xpcom/glue/standalone/nsXPCOMGlue.cpp).
MUST_BE_REAL = ("dependentlibs.list",)


def unlink(bin_dir: Path, names=MUST_BE_REAL) -> list[str]:
    """Replaces each named link in bin_dir with a copy of what it points to. Returns the names
    changed; real files and missing names are left alone."""
    changed = []
    for name in names:
        path = Path(bin_dir) / name
        if not path.is_symlink():
            continue
        data = path.resolve(strict=True).read_bytes()
        tmp = path.with_name(path.name + ".tranduil-copy")
        tmp.write_bytes(data)
        path.unlink()
        shutil.move(str(tmp), str(path))
        changed.append(name)
    return changed


def mark_for_purge(bin_dir: Path) -> None:
    """Writes .purgecaches in the GRE and app folders: Firefox keeps each profile's compiled scripts
    and drops them at the next start when it finds this file (nsAppRunner.cpp, FILE_INVALIDATE_CACHES).
    A full build writes it; mach build faster doesn't, so a profile kept running scripts from before
    a quick rebuild."""
    for folder in (Path(bin_dir), Path(bin_dir) / "browser"):
        if folder.is_dir():
            (folder / ".purgecaches").write_text("")


def main() -> int:
    changed = unlink(workdir.BIN)
    mark_for_purge(workdir.BIN)
    print(f"zdevlinks: {', '.join(changed) if changed else 'nothing to change'} in {workdir.BIN}; caches marked to purge")
    return 0


if __name__ == "__main__":
    sys.exit(main())
