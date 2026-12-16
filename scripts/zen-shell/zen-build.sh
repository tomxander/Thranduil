W=$(cygpath -u "${TRANDUIL_WORK:-E:\\tw}")
R=$(cygpath -u "${TRANDUIL_REPO:-E:\\Claude\\Thranduil}")
PY=${TRANDUIL_PYTHON:-/c/Python315/python.exe}
export TMP=$W/tmp TEMP=$W/tmp MACH_HIDE_DEV_DRIVE_SUGGESTION=1
cd $W/zen
echo "== surfer writes mozconfig"
node node_modules/@zen-browser/surfer/dist/index.js build 2>&1 | tail -5
[ -f engine/mozconfig ] || { echo "NO MOZCONFIG"; exit 2; }
echo "== mozconfig"; cat engine/mozconfig
cd engine
echo "== mach build $(date +%T)"
MAR_CHANNEL_ID=unofficial ACCEPTED_MAR_CHANNEL_IDS=unofficial python3 ./mach build
rc=$?
# A sandboxed media process can't follow a link out of dist/bin (zdevlinks.py).
"$PY" $R/scripts/zdevlinks.py
echo "BUILD-EXIT=$rc $(date +%T)"
exit $rc
