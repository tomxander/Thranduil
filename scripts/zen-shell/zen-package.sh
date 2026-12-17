W=$(cygpath -u "${TRANDUIL_WORK:-E:\\tw}")
R=$(cygpath -u "${TRANDUIL_REPO:-E:\\Claude\\Thranduil}")
PY=${TRANDUIL_PYTHON:-/c/Python315/python.exe}
export TMP=$W/tmp TEMP=$W/tmp MACH_HIDE_DEV_DRIVE_SUGGESTION=1
# TRANDUIL_RELEASE=1 (zbuild.py's default): Zen's release build, in obj-release (mozconfig-release).
OBJ=obj-x86_64-pc-windows-msvc
if [ "$TRANDUIL_RELEASE" = 1 ]; then export MOZCONFIG=$(cygpath -m "$W/mozconfig-release"); OBJ=obj-release; fi
cd $W/zen/engine
MAR_CHANNEL_ID=tranduil ACCEPTED_MAR_CHANNEL_IDS=tranduil python3 ./mach package
echo "PACKAGE-EXIT=$? $(date +%T)"
ls -la $OBJ/dist/*.zip $OBJ/dist/install/sea/*.exe 2>&1 | head
