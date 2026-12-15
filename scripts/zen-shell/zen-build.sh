export TMP=/e/tw/tmp TEMP=/e/tw/tmp MACH_HIDE_DEV_DRIVE_SUGGESTION=1
cd /e/tw/zen
echo "== surfer writes mozconfig"
node node_modules/@zen-browser/surfer/dist/index.js build 2>&1 | tail -5
[ -f engine/mozconfig ] || { echo "NO MOZCONFIG"; exit 2; }
echo "== mozconfig"; cat engine/mozconfig
cd engine
echo "== mach build $(date +%T)"
MAR_CHANNEL_ID=unofficial ACCEPTED_MAR_CHANNEL_IDS=unofficial python3 ./mach build
rc=$?
echo "BUILD-EXIT=$rc $(date +%T)"
exit $rc
