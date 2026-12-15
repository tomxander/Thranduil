set -e
export TMP=/e/tw/tmp TEMP=/e/tw/tmp MACH_HIDE_DEV_DRIVE_SUGGESTION=1
cd /e/tw/zen

# Zen's build patch changes once zbrand edits it: restore the Firefox file so it applies cleanly.
git -C engine checkout -- build/moz.build

SURFER="node node_modules/@zen-browser/surfer/dist/index.js"
echo "== brand"; $SURFER set brand tranduil; $SURFER get brand
echo "== ffprefs"; (cd tools/ffprefs && cargo run -q --bin ffprefs -- ../../)
echo "== import $(date +%T)"; $SURFER import 2>&1 | grep -E "branding|Branding|ERROR|error|FINISH\] Apply [0-9]" | head -20
/c/Python315/python.exe /e/Claude/Thranduil/scripts/zbrand.py --after-import
ls engine/browser/branding/tranduil | head -5
echo "== mozconfig"; $SURFER build 2>&1 | tail -2 || true
grep -n "basename\|BRANDING\|app-name" engine/mozconfig
cd engine
echo "== mach build $(date +%T)"
set +e
MAR_CHANNEL_ID=tranduil ACCEPTED_MAR_CHANNEL_IDS=tranduil python3 ./mach build
rc=$?
echo "BUILD-EXIT=$rc $(date +%T)"
exit $rc
