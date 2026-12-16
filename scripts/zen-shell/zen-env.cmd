@echo off
rem Environment for every Zen/Firefox command: all toolchains and temp files in the work folder.
rem TRANDUIL_WORK (default E:\tw), TRANDUIL_REPO and MOZILLABUILD can be set once with setx.
if not defined TRANDUIL_WORK set TRANDUIL_WORK=E:\tw
if not defined TRANDUIL_REPO set TRANDUIL_REPO=E:\Claude\Thranduil
if not defined MOZILLABUILD set MOZILLABUILD=E:\mozilla-build
set USE_MINTTY=0
set MOZBUILD_STATE_PATH=%TRANDUIL_WORK%\mozbuild
set RUSTUP_HOME=%TRANDUIL_WORK%\rustup
set CARGO_HOME=%TRANDUIL_WORK%\cargo
set PATH=%TRANDUIL_WORK%\cargo\bin;%PATH%
set TEMP=%TRANDUIL_WORK%\tmp
set TMP=%TRANDUIL_WORK%\tmp
set MOZ_PARALLEL_BUILD=
set UV_CACHE_DIR=%TRANDUIL_WORK%\cache\uv
set PIP_CACHE_DIR=%TRANDUIL_WORK%\cache\pip
set npm_config_cache=%TRANDUIL_WORK%\cache\npm
