set -e
W=$(cygpath -u "${TRANDUIL_WORK:-E:\\tw}")
R=$(cygpath -u "${TRANDUIL_REPO:-E:\\Claude\\Thranduil}")
PY=${TRANDUIL_PYTHON:-/c/Python315/python.exe}
export TMP=$W/tmp TEMP=$W/tmp MACH_HIDE_DEV_DRIVE_SUGGESTION=1
cd $W/zen
(cd tools/ffprefs && cargo run -q --bin ffprefs -- ../../)
node node_modules/@zen-browser/surfer/dist/index.js import 2>&1 | grep -E "ERROR|FINISH\] Apply [0-9]" | head
"$PY" $R/scripts/zbrand.py --after-import
grep -c "tranduil-glide" engine/browser/base/content/zen-assets.inc.xhtml
cd engine
set +e
MAR_CHANNEL_ID=tranduil ACCEPTED_MAR_CHANNEL_IDS=tranduil python3 ./mach build faster
rc=$?
# A sandboxed media process can't follow a link out of dist/bin (zdevlinks.py).
"$PY" $R/scripts/zdevlinks.py
echo "BUILD-EXIT=$rc $(date +%T)"
