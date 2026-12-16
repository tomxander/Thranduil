set -e
W=$(cygpath -u "${TRANDUIL_WORK:-E:\\tw}")
R=$(cygpath -u "${TRANDUIL_REPO:-E:\\Claude\\Thranduil}")
PY=${TRANDUIL_PYTHON:-/c/Python315/python.exe}
export TMP=$W/tmp TEMP=$W/tmp TMPDIR=$W/tmp
cd $W/zen
SURFER="node node_modules/@zen-browser/surfer/dist/index.js"
echo "== ffprefs"; (cd tools/ffprefs && cargo run --bin ffprefs -- ../../)
echo "== dumps"; python3 scripts/update_service_dumps.py
echo "== import"; $SURFER import
echo "== bootstrap"; $SURFER bootstrap
echo "== en-US"; python3 ./scripts/update_en_US_packs.py
echo ZEN-PREP-DONE
