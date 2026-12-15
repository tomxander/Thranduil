set -e
export TMP=/e/tw/tmp TEMP=/e/tw/tmp MACH_HIDE_DEV_DRIVE_SUGGESTION=1
cd /e/tw/zen/engine
G="git -c user.name=Tranduil-build -c user.email=479010+tomxander@users.noreply.github.com -c commit.gpgsign=false -c core.safecrlf=false"
if [ ! -d .git ]; then
  echo "== git init $(date +%T)"
  git init -q
  git checkout -q --orphan 162.0
  git add .            # no -f: keeps the ignored objdir out
  $G commit -qm "Firefox 162.0"
  git checkout -q -b zen_browser
fi
git log --oneline -1
cd /e/tw/zen
echo "== import $(date +%T)"
node node_modules/@zen-browser/surfer/dist/index.js import 2>&1 | grep -v "^\s*\[FINISH\] Apply .*\(\.inc\|\.mjs\|\.css\|\.js\|\.svg\|\.ftl\|\.html\|\.xhtml\|\.json\|\.mn\|\.png\|\.toml\|\.ini\|\.manifest\|\.sys\.mjs\)$" | tail -40
/c/Python315/python.exe /e/Claude/Thranduil/scripts/zbrand.py --after-import
echo "== check $(date +%T)"
grep -c zen engine/browser/base/content/browser.xhtml
cd engine
echo "== mach build $(date +%T)"
set +e
MAR_CHANNEL_ID=unofficial ACCEPTED_MAR_CHANNEL_IDS=unofficial python3 ./mach build
rc=$?
echo "BUILD-EXIT=$rc $(date +%T)"
exit $rc
