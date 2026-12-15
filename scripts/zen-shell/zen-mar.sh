set -e
# MozillaBuild's own msys tools first: Git for Windows' sed and find on the system PATH mangle
# arguments when called from this msys2 shell.
export PATH="/usr/bin:/bin:$PATH"
. /e/tw/zen-mar.env   # OUT_MAR, VERSION
export MAR=/e/tw/zen/engine/obj-x86_64-pc-windows-msvc/dist/host/bin/mar.exe
export MOZ_PRODUCT_VERSION="$VERSION" MAR_CHANNEL_ID=tranduil
cd /e/tw/zen/engine
"$BASH" tools/update-packaging/make_full_update.sh "$OUT_MAR" obj-x86_64-pc-windows-msvc/dist/tranduil tranduil
echo "MAR-DONE $(ls -la "$OUT_MAR")"
