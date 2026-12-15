export TMP=/e/tw/tmp TEMP=/e/tw/tmp TMPDIR=/e/tw/tmp
cd /e/tw/zen/engine
python3 ./mach --no-interactive bootstrap --application-choice browser
echo "boot-exit=$?"
