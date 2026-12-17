set -e
W=$(cygpath -u "${TRANDUIL_WORK:-E:\\tw}")
R=$(cygpath -u "${TRANDUIL_REPO:-E:\\Claude\\Thranduil}")
PY=${TRANDUIL_PYTHON:-/c/Python315/python.exe}
export TMP=$W/tmp TEMP=$W/tmp MACH_HIDE_DEV_DRIVE_SUGGESTION=1
# TRANDUIL_RELEASE=1 (zbuild.py's default): Zen's release build, in obj-release (mozconfig-release).
OBJ=obj-x86_64-pc-windows-msvc
if [ "$TRANDUIL_RELEASE" = 1 ]; then export MOZCONFIG=$(cygpath -m "$W/mozconfig-release"); OBJ=obj-release; fi
cd $W/zen
SURFER="node node_modules/@zen-browser/surfer/dist/index.js"
echo "== brand"; $SURFER set brand tranduil; $SURFER get brand
echo "== ffprefs"; (cd tools/ffprefs && cargo run -q --bin ffprefs -- ../../)
echo "== import $(date +%T)"; $SURFER import 2>&1 | grep -E "branding|Branding|ERROR|error|FINISH\] Apply [0-9]" | head -20
"$PY" $R/scripts/zbrand.py --after-import
ls engine/browser/branding/tranduil | head -5
echo "== mozconfig"; $SURFER build 2>&1 | tail -2 || true
grep -n "basename\|BRANDING\|app-name" engine/mozconfig
cd engine
echo "== mach build ($OBJ) $(date +%T)"
set +e
MAR_CHANNEL_ID=tranduil ACCEPTED_MAR_CHANNEL_IDS=tranduil python3 ./mach build
rc=$?
echo "BUILD-EXIT=$rc $(date +%T)"
exit $rc
