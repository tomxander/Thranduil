set -e
W=$(cygpath -u "${TRANDUIL_WORK:-E:\\tw}")
R=$(cygpath -u "${TRANDUIL_REPO:-E:\\Claude\\Thranduil}")
PY=${TRANDUIL_PYTHON:-/c/Python315/python.exe}
export TMP=$W/tmp TEMP=$W/tmp MACH_HIDE_DEV_DRIVE_SUGGESTION=1
cd $W/zen
node node_modules/@zen-browser/surfer/dist/index.js import 2>&1 | grep -E "ERROR|FINISH\] Apply [0-9]" | head
cmp engine/browser/branding/tranduil/logo256.png configs/branding/tranduil/logo256.png && echo "logo in engine"
cd engine
set +e
MAR_CHANNEL_ID=tranduil ACCEPTED_MAR_CHANNEL_IDS=tranduil python3 ./mach build
echo "BUILD-EXIT=$? $(date +%T)"
