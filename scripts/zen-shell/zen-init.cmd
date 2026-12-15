@echo off
call E:\tw\zen-env.cmd
call E:\mozilla-build\start-shell.bat -c "export TMP=/e/tw/tmp TEMP=/e/tw/tmp TMPDIR=/e/tw/tmp; cd /e/tw/zen && cp /c/Users/USER/.cargo/bin/rustup.exe /e/tw/cargo/bin/ 2>/dev/null; mkdir -p /e/tw/cargo/bin; for t in cargo rustc rustup rustdoc rustfmt cargo-clippy clippy-driver; do cp /c/Users/USER/.cargo/bin/rustup.exe /e/tw/cargo/bin/$t.exe; done; rustup show active-toolchain || rustup toolchain install stable; echo == npm i; npm i && echo == init && npm run init && echo == en-US && python3 ./scripts/update_en_US_packs.py && echo ZEN-INIT-DONE"
