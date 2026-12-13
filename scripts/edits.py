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


# --- coexist.patch -----------------------------------------------------------------------------
# Chromium registers App Paths\chrome.exe (keyed on the exe name, so shared with Chromium and a
# per-user Chrome) and deletes it, plus Classes\Applications\chrome.exe, on uninstall. Tranduil
# does neither, so installing or removing it never touches another browser's keys.

def coexist_shell_util(text: str) -> str:
    r"""chrome/installer/util/shell_util.cc: don't register App Paths\chrome.exe."""
    block = (
        "  std::wstring app_path_key =\n"
        "      base::StrCat({ShellUtil::kAppPathsRegistryKey, kFilePathSeparator,\n"
        "                    chrome_exe.BaseName().value()});\n"
        "  entries->push_back(\n"
        "      std::make_unique<RegistryEntry>(app_path_key, chrome_exe.value()));\n"
        "  entries->push_back(std::make_unique<RegistryEntry>(\n"
        "      app_path_key, ShellUtil::kAppPathsRegistryPathName,\n"
        "      chrome_exe.DirName().value()));\n")
    return _replace_once(text, block,
        "  // Tranduil: no App Paths entry. It is keyed on the exe name, which Chromium and Chrome share.\n",
        "App Paths registration")


def coexist_uninstall(text: str) -> str:
    r"""chrome/installer/setup/uninstall.cc: leave the shared App Paths and Applications keys."""
    start_marker = "  // Delete the App Paths and Applications keys that let Explorer find Chrome:\n"
    end_marker = "  DeleteRegistryKey(root, app_path_key, WorkItem::kWow64Default);\n"
    if text.count(start_marker) != 1 or text.count(end_marker) != 1:
        raise FieldNotFound("App Paths/Applications deletion in uninstall.cc")
    start = text.index(start_marker)
    end = text.index(end_marker, start) + len(end_marker)
    return (text[:start] +
            "  // Tranduil: App Paths\\chrome.exe and Classes\\Applications\\chrome.exe are keyed on the exe\n"
            "  // name, which Chromium and Chrome share; Tranduil never writes them, so it leaves them alone.\n" +
            text[end:])


# --- extension.patch ---------------------------------------------------------------------------
# Tranduil's built-in extension ships in <version folder>\resources\tranduil and loads as a
# component extension: it can't be removed or turned off, and updates with the browser.

def extension_component_loader(text: str) -> str:
    """chrome/browser/extensions/component_loader.cc: load the built-in extension with Chromium's
    own component extensions, after the early return that keeps them out of tests."""
    anchor = "  AddContextualTasksExtension();\n"
    return _replace_once(text, anchor, anchor +
        "\n"
        "  // Tranduil: its built-in extension, shipped in <version>\\resources\\tranduil. Read once\n"
        "  // at startup; a missing or broken folder logs an error and the browser carries on.\n"
        "  {\n"
        "    base::FilePath resources;\n"
        "    if (base::PathService::Get(chrome::DIR_RESOURCES, &resources)) {\n"
        "      AddOrReplace(resources.AppendASCII(\"tranduil\"));\n"
        "    }\n"
        "  }\n", "AddContextualTasksExtension call")


def extension_release(text: str, dirs: list[str]) -> str:
    """chrome/installer/mini_installer/chrome.release: ship every folder of the extension, and the
    first-run preferences beside chrome.exe. Applied after update-launch.patch."""
    anchor = "tranduil_update.exe: %(VersionDir)s\\\n"
    lines = []
    for d in dirs:
        sub = "resources\\tranduil" + (f"\\{d}" if d else "")
        lines.append(f"{sub}\\*.*: %(VersionDir)s\\{sub}\\\n")
    lines.append("initial_preferences: %(ChromeDir)s\\\n")
    return _replace_once(text, anchor, anchor + "".join(lines), "tranduil_update.exe entry")


# --- window.patch ------------------------------------------------------------------------------
# M3a: Search's window on Chromium 159's own vertical tab strip. Tabs on the side by default,
# Ctrl+Shift+S between side and top, a toolbar that is only the address field, and Back from a
# tab a link opened going back to where you were.

def window_vertical_default(text: str) -> str:
    """chrome/browser/ui/tabs/tab_strip_prefs.cc: tabs on the side unless the user chose top."""
    old = "  registry->RegisterBooleanPref(prefs::kVerticalTabsEnabled, false);\n"
    return _replace_once(text, old,
        "  // Tranduil: tabs in a column on the side, as Search. Only the default changes.\n"
        "  registry->RegisterBooleanPref(prefs::kVerticalTabsEnabled, true);\n",
        "kVerticalTabsEnabled registration")


def window_side_top_key(text: str) -> str:
    """chrome/browser/ui/accelerator_table.cc: Ctrl+Shift+S moves tabs between side and top (Search's
    Shift+Cmd+S). Folding the column to icons stays on Chromium's Ctrl+Shift+L."""
    anchor = ("    {ui::VKEY_L, ui::EF_SHIFT_DOWN | ui::EF_PLATFORM_ACCELERATOR,\n"
              "     IDC_TOGGLE_VERTICAL_TABS_COLLAPSE},\n")
    return _replace_once(text, anchor, anchor +
        "    {ui::VKEY_S, ui::EF_SHIFT_DOWN | ui::EF_PLATFORM_ACCELERATOR,\n"
        "     IDC_TOGGLE_VERTICAL_TABS},\n", "vertical tab collapse accelerator")


def window_one_field(text: str) -> str:
    """chrome/browser/ui/views/toolbar/toolbar_view.cc: the toolbar is the address field. Back,
    forward, reload and home are hidden; their commands and keys still work, and the page's
    right-click menu has them."""
    anchor = "  InitLayout();\n\n  for (auto* button : std::array<views::Button*, 5>{back_, forward_, reload_,\n"
    text = _replace_once(text, anchor,
        "  InitLayout();\n"
        "\n"
        "  // Tranduil: one field. Back, forward, reload and home stay as commands and keys only.\n"
        "  if (back_) {\n"
        "    back_->SetVisible(false);\n"
        "  }\n"
        "  if (reload_) {\n"
        "    reload_->SetVisible(false);\n"
        "  }\n"
        "  if (home_) {\n"
        "    home_->SetVisible(false);\n"
        "  }\n"
        "\n  for (auto* button : std::array<views::Button*, 5>{back_, forward_, reload_,\n",
        "end of ToolbarView::Init")
    fwd = "void ToolbarView::SetForwardButtonVisibility(bool visible) {\n"
    text = _replace_once(text, fwd, fwd + "  visible = false;  // Tranduil: one field\n",
                         "SetForwardButtonVisibility")
    home = ("void ToolbarView::OnShowHomeButtonChanged() {\n"
            "  if (home_) {\n"
            "    home_->SetVisible(show_home_button_.GetValue());\n")
    return _replace_once(text, home,
        "void ToolbarView::OnShowHomeButtonChanged() {\n"
        "  if (home_) {\n"
        "    home_->SetVisible(false);  // Tranduil: one field\n", "OnShowHomeButtonChanged")


def window_back_to_opener(text: str) -> str:
    """chrome/browser/ui/tabs/features.cc: Back on a tab a link opened, with no history of its own,
    closes it and returns to the tab it came from (Search's swipe back; the swipe itself is M3b)."""
    return _replace_once(text, "BASE_FEATURE(kBackToOpener, base::FEATURE_DISABLED_BY_DEFAULT);",
                         "BASE_FEATURE(kBackToOpener, base::FEATURE_ENABLED_BY_DEFAULT);  // Tranduil",
                         "kBackToOpener")


# Pinned tabs without an icon show a letter, as Search's Mark (Icons.swift 797-846): the first
# letter of the host without "www.", else of the title, on a faint rounded square.
PIN_LETTER_FN = '''
namespace {
// Tranduil: the letter a pinned tab shows without an icon, as Search's monogram: the first
// letter of the host without "www.", else of the title.
std::u16string TranduilMonogram(const GURL& url, const std::u16string& title) {
  std::string host = url.has_host() ? std::string(url.host()) : std::string();
  if (base::StartsWith(host, "www.")) {
    host = host.substr(4);
  }
  const std::u16string source = host.empty() ? title : base::UTF8ToUTF16(host);
  for (char16_t c : source) {
    if (!base::IsUnicodeWhitespace(c)) {
      return base::i18n::ToUpper(std::u16string(1, c));
    }
  }
  return std::u16string();
}
}  // namespace

'''

PIN_LETTER_PAINT = '''
void TabIcon::PaintTranduilMonogram(gfx::Canvas* canvas, const gfx::Rect& bounds) {
  // Tranduil: the letter at 56% of the icon, medium weight, on the text colour at 6%, with
  // corners at 22% of the size (Search's Mark).
  const ui::ColorProvider* colors = GetColorProvider();
  if (!colors) {
    return;
  }
  const SkColor ink = colors->GetColor(kColorTabForegroundActiveFrameActive);
  cc::PaintFlags flags;
  flags.setAntiAlias(true);
  flags.setColor(SkColorSetA(ink, 0x0F));
  canvas->DrawRoundRect(gfx::RectF(bounds), bounds.width() * 0.22f, flags);
  const gfx::FontList base_font;
  const int size = std::max(1, static_cast<int>(std::lround(bounds.height() * 0.56)));
  const gfx::FontList font =
      base_font.DeriveWithSizeDelta(size - base_font.GetFontSize())
          .DeriveWithWeight(gfx::Font::Weight::MEDIUM);
  canvas->DrawStringRectWithFlags(tranduil_monogram_, font, ink, bounds,
                                  gfx::Canvas::TEXT_ALIGN_CENTER);
}
'''


def window_pin_letter_cc(text: str) -> str:
    """chrome/browser/ui/views/tabs/tab/tab_icon.cc: work out and paint a pinned tab's letter."""
    inc = '#include "base/i18n/rtl.h"\n'
    text = _replace_once(text, inc,
        '#include "base/i18n/case_conversion.h"\n' + inc +
        '#include "base/strings/string_util.h"\n'
        '#include "base/strings/utf_string_conversions.h"\n', "base/i18n/rtl.h include")
    inc = '#include "ui/gfx/favicon_size.h"\n'
    text = _replace_once(text, inc, '#include "ui/gfx/font_list.h"\n' + inc, "favicon_size.h include")
    inc = '#include "ui/views/widget/widget.h"\n'
    text = _replace_once(text, inc, inc + '#include "url/gurl.h"\n', "widget.h include")
    setdata = "void TabIcon::SetData(const tabs::TabData& data, bool can_paint_to_layer) {\n"
    text = _replace_once(text, setdata, PIN_LETTER_FN.lstrip("\n") + setdata, "TabIcon::SetData")
    text = _replace_once(text, "  has_tab_data_ = true;\n",
        "  has_tab_data_ = true;\n"
        "  tranduil_monogram_ = data.pinned ? TranduilMonogram(data.visible_url, data.title)\n"
        "                                   : std::u16string();\n", "has_tab_data_ assignment")
    paint = ("  } else if (was_discard_indicator_shown_) {\n"
             "    PaintDiscardRingAndIcon(canvas, GetIconToPaint(), icon_bounds);\n"
             "  } else {\n"
             "    MaybePaintFavicon(canvas, GetIconToPaint(), icon_bounds);\n"
             "  }\n")
    text = _replace_once(text, paint,
        "  } else if (was_discard_indicator_shown_) {\n"
        "    PaintDiscardRingAndIcon(canvas, GetIconToPaint(), icon_bounds);\n"
        "  } else if (!tranduil_monogram_.empty() &&\n"
        "             (favicon_.IsEmpty() || favicon_.IsImageGenerator()) &&\n"
        "             !GetShowingLoadingAnimation() && !should_display_crashed_favicon_) {\n"
        "    // Tranduil: no icon of its own. Chromium's default globe is an image generator; a\n"
        "    // site's icon is an image.\n"
        "    PaintTranduilMonogram(canvas, icon_bounds);\n"
        "  } else {\n"
        "    MaybePaintFavicon(canvas, GetIconToPaint(), icon_bounds);\n"
        "  }\n", "OnPaint favicon branch")
    anchor = "void TabIcon::OnBoundsChanged(const gfx::Rect& previous_bounds) {\n"
    return _replace_once(text, anchor, PIN_LETTER_PAINT.lstrip("\n") + "\n" + anchor,
                         "TabIcon::OnBoundsChanged")


def window_pin_letter_h(text: str) -> str:
    """chrome/browser/ui/views/tabs/tab/tab_icon.h: the letter and its painter."""
    text = _replace_once(text, "  bool has_tab_data_ = false;\n",
        "  bool has_tab_data_ = false;\n\n"
        "  // Tranduil: the letter a pinned tab shows when it has no icon of its own.\n"
        "  std::u16string tranduil_monogram_;\n", "has_tab_data_ member")
    anchor = "  void MaybePaintFavicon(gfx::Canvas* canvas,\n"
    text = _replace_once(text, anchor,
        "  void PaintTranduilMonogram(gfx::Canvas* canvas, const gfx::Rect& bounds);\n" + anchor,
        "MaybePaintFavicon declaration")
    inc = '#include "base/gtest_prod_util.h"\n'
    return _replace_once(text, inc, "#include <string>\n\n" + inc, "gtest_prod_util include")
