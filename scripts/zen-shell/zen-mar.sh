set -e
W=$(cygpath -u "${TRANDUIL_WORK:-E:\\tw}")
R=$(cygpath -u "${TRANDUIL_REPO:-E:\\Claude\\Thranduil}")
PY=${TRANDUIL_PYTHON:-/c/Python315/python.exe}
# MozillaBuild's own msys tools first: Git for Windows' sed and find on the system PATH mangle
# arguments when called from this msys2 shell.
export PATH="/usr/bin:/bin:$PATH"
# TRANDUIL_RELEASE=1 (zbuild.py's default): Zen's release build, in obj-release (mozconfig-release).
OBJ=obj-x86_64-pc-windows-msvc
if [ "$TRANDUIL_RELEASE" = 1 ]; then export MOZCONFIG=$(cygpath -m "$W/mozconfig-release"); OBJ=obj-release; fi
. $W/zen-mar.env   # OUT_MAR, VERSION
export MAR=$W/zen/engine/$OBJ/dist/host/bin/mar.exe
export MOZ_PRODUCT_VERSION="$VERSION" MAR_CHANNEL_ID=tranduil
cd $W/zen/engine
"$BASH" tools/update-packaging/make_full_update.sh "$OUT_MAR" $OBJ/dist/tranduil tranduil
echo "MAR-DONE $(ls -la "$OUT_MAR")"
