"""Turns the dev build's links that sandboxed processes must read into real files.

A dev build's dist/bin holds links into the build folder (mach links what it doesn't copy). The
media engine's helper process runs in Windows' most locked-down container (an LPAC), which may
read only what dist/bin's own permissions cover: Firefox grants the container dist/bin at runtime
(sandboxBroker.cpp, EnsureLpacPermsissionsOnDir), and a link's target, elsewhere, has no such
grant. Such a process couldn't open dependentlibs.list, the first file it reads, and showed
"Couldn't load XPCOM." (Tom, 16-17 Dec 2026, on YouTube and Google pages with video). An
installed Tranduil has real files, so only dev builds need this. Run after every build.

    python scripts/zdevlinks.py            # dist/bin from the work folder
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


def main() -> int:
    changed = unlink(workdir.BIN)
    print(f"zdevlinks: {', '.join(changed) if changed else 'nothing to change'} in {workdir.BIN}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
