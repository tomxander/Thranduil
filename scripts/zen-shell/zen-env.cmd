@echo off
rem Environment for every Zen/Firefox command: all toolchains and temp files on E:.
set USE_MINTTY=0
set MOZBUILD_STATE_PATH=E:\tw\mozbuild
set RUSTUP_HOME=E:\tw\rustup
set CARGO_HOME=E:\tw\cargo
set PATH=E:\tw\cargo\bin;%PATH%
set TEMP=E:\tw\tmp
set TMP=E:\tw\tmp
set MOZ_PARALLEL_BUILD=
set UV_CACHE_DIR=E:\tw\cache\uv
set PIP_CACHE_DIR=E:\tw\cache\pip
set npm_config_cache=E:\tw\cache\npm
