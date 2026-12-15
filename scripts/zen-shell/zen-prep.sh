set -e
export TMP=/e/tw/tmp TEMP=/e/tw/tmp TMPDIR=/e/tw/tmp
cd /e/tw/zen
SURFER="node node_modules/@zen-browser/surfer/dist/index.js"
echo "== ffprefs"; (cd tools/ffprefs && cargo run --bin ffprefs -- ../../)
echo "== dumps"; python3 scripts/update_service_dumps.py
echo "== import"; $SURFER import
echo "== bootstrap"; $SURFER bootstrap
echo "== en-US"; python3 ./scripts/update_en_US_packs.py
echo ZEN-PREP-DONE
