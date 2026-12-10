"""Tranduil's changes to Chromium source files, as text edits.

Each edit takes a file's text as upstream's patches leave it and returns the changed text. An edit
fails with FieldNotFound when its anchor is missing or appears more than once, so a Chromium update
that moves code stops make_patches.py instead of producing a patch that half applies.
"""
from __future__ import annotations

from rebrand import FieldNotFound

CRLSET_ID = "hfnkpimlhhgieaddgfemjhofmfblmnib"


def _replace_once(text: str, old: str, new: str, what: str) -> str:
    n = text.count(old)
    if n != 1:
        raise FieldNotFound(f"{what}: expected 1 match, found {n}")
    return text.replace(old, new)


# --- crlset.patch ------------------------------------------------------------------------------

def crlset_registration(text: str) -> str:
    """chrome/browser/component_updater/registration.cc: register only the CRLSet component."""
    anchor = "void RegisterComponentsForUpdate() {\n  auto* const cus = g_browser_process->component_updater();\n"
    return _replace_once(text, anchor,
        "// Tranduil: certificate revocation lists are the only component it fetches. A function rather\n"
        "// than a constant, so the registrations below don't trip -Wunreachable-code.\n"
        "namespace {\n"
        "bool TranduilCrlSetOnly() {\n"
        "  return true;\n"
        "}\n"
        "}  // namespace\n"
        "\n" + anchor +
        "\n"
        "  if (TranduilCrlSetOnly()) {\n"
        "    component_updater::RegisterCRLSetComponent(cus);\n"
        "    return;\n"
        "  }\n", "RegisterComponentsForUpdate")


def crlset_update_checker(text: str) -> str:
    """components/update_client/update_checker.cc: ungoogled-chromium returns at the top of every
    update check. Let through only checks that ask for the CRLSet component and nothing else."""
    block = "    UpdateCheckCallback update_check_callback) {\n  return;\n"
    text = _replace_once(text, block,
        "    UpdateCheckCallback update_check_callback) {\n"
        "  // Tranduil: ungoogled-chromium blocks every update check. Only a check for the CRLSet\n"
        "  // component alone goes through, so revocation lists arrive and nothing else is fetched.\n"
        "  if (!TranduilOnlyCrlSet(context->components_to_check_for_updates)) {\n"
        "    return;\n"
        "  }\n", "ungoogled-chromium's update-check block")
    fn = "void UpdateCheckerImpl::CheckForUpdates(\n"
    return _replace_once(text, fn,
        "namespace {\n"
        f'constexpr char kTranduilCrlSetId[] = "{CRLSET_ID}";\n'
        "\n"
        "bool TranduilOnlyCrlSet(const std::vector<std::string>& ids) {\n"
        "  if (ids.empty()) {\n"
        "    return false;\n"
        "  }\n"
        "  for (const std::string& id : ids) {\n"
        "    if (id != kTranduilCrlSetId) {\n"
        "      return false;\n"
        "    }\n"
        "  }\n"
        "  return true;\n"
        "}\n"
        "}  // namespace\n"
        "\n" + fn, "UpdateCheckerImpl::CheckForUpdates")


# --- update-launch.patch -----------------------------------------------------------------------

LAUNCH_FN = '''
// Tranduil: tranduil_update.exe sits beside chrome.dll and checks for an update at most once a
// day (it keeps its own clock). The browser asks it every few hours, so a browser left open for
// weeks still updates. It runs hidden and detached; nothing here waits for it.
constexpr base::TimeDelta kTranduilUpdateFirstDelay = base::Seconds(60);
constexpr base::TimeDelta kTranduilUpdateInterval = base::Hours(4);

void LaunchTranduilUpdater() {
  base::FilePath dir;
  if (base::PathService::Get(base::DIR_MODULE, &dir)) {
    base::CommandLine cmd(dir.Append(FILE_PATH_LITERAL("tranduil_update.exe")));
    cmd.AppendSwitch("check");
    base::LaunchOptions options;
    options.start_hidden = true;
    options.force_breakaway_from_job_ = true;
    base::LaunchProcess(cmd, options);
  }
  base::ThreadPool::PostDelayedTask(
      FROM_HERE, {base::MayBlock(), base::TaskPriority::BEST_EFFORT},
      base::BindOnce(&LaunchTranduilUpdater), kTranduilUpdateInterval);
}'''


def update_launch_main_win(text: str) -> str:
    """chrome/browser/chrome_browser_main_win.cc: start the updater after launch, then every 4 h."""
    inc = '#include "base/command_line.h"\n'
    text = _replace_once(text, inc, '#include "base/base_paths.h"\n' + inc, "base/command_line.h include")
    inc = '#include "base/path_service.h"\n'
    text = _replace_once(text, inc, inc + '#include "base/process/launch.h"\n', "base/path_service.h include")
    start = text.find("namespace {\n")
    end = text.find("\n}  // namespace\n", start)
    if start < 0 or end < 0:
        raise FieldNotFound("anonymous namespace in chrome_browser_main_win.cc")
    text = text[:end] + "\n" + LAUNCH_FN + text[end:]
    anchor = "  base::ImportantFileWriterCleaner::GetInstance().Start();\n}\n"
    return _replace_once(text, anchor,
        "  base::ImportantFileWriterCleaner::GetInstance().Start();\n"
        "\n"
        "  // Tranduil: check for an update a minute after launch, off the UI thread.\n"
        "  base::ThreadPool::PostDelayedTask(\n"
        "      FROM_HERE, {base::MayBlock(), base::TaskPriority::BEST_EFFORT},\n"
        "      base::BindOnce(&LaunchTranduilUpdater), kTranduilUpdateFirstDelay);\n"
        "}\n", "end of PostBrowserStart")


def update_launch_release(text: str) -> str:
    """chrome/installer/mini_installer/chrome.release: ship the updater beside chrome.dll."""
    line = "resources.pak: %(VersionDir)s\\\n"
    return _replace_once(text, line, line + "tranduil_update.exe: %(VersionDir)s\\\n", "resources.pak entry")
