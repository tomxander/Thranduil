W=$(cygpath -u "${TRANDUIL_WORK:-E:\\tw}")
R=$(cygpath -u "${TRANDUIL_REPO:-E:\\Claude\\Thranduil}")
PY=${TRANDUIL_PYTHON:-/c/Python315/python.exe}
export TMP=$W/tmp TEMP=$W/tmp TMPDIR=$W/tmp
cd $W/zen/engine
python3 ./mach --no-interactive bootstrap --application-choice browser
echo "boot-exit=$?"
