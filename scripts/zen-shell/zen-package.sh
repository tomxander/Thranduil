W=$(cygpath -u "${TRANDUIL_WORK:-E:\\tw}")
R=$(cygpath -u "${TRANDUIL_REPO:-E:\\Claude\\Thranduil}")
PY=${TRANDUIL_PYTHON:-/c/Python315/python.exe}
export TMP=$W/tmp TEMP=$W/tmp MACH_HIDE_DEV_DRIVE_SUGGESTION=1
cd $W/zen/engine
MAR_CHANNEL_ID=tranduil ACCEPTED_MAR_CHANNEL_IDS=tranduil python3 ./mach package
echo "PACKAGE-EXIT=$? $(date +%T)"
ls -la obj-x86_64-pc-windows-msvc/dist/*.zip obj-x86_64-pc-windows-msvc/dist/install/sea/*.exe 2>&1 | head
