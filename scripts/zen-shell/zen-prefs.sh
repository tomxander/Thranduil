set -e
export TMP=/e/tw/tmp TEMP=/e/tw/tmp MACH_HIDE_DEV_DRIVE_SUGGESTION=1
cd /e/tw/zen
(cd tools/ffprefs && cargo run -q --bin ffprefs -- ../../)
node node_modules/@zen-browser/surfer/dist/index.js import 2>&1 | grep -E "ERROR|FINISH\] Apply [0-9]" | head
/c/Python315/python.exe /e/Claude/Thranduil/scripts/zbrand.py --after-import
grep -c "tranduil-glide" engine/browser/base/content/zen-assets.inc.xhtml
cd engine
set +e
MAR_CHANNEL_ID=tranduil ACCEPTED_MAR_CHANNEL_IDS=tranduil python3 ./mach build faster
echo "BUILD-EXIT=$? $(date +%T)"
