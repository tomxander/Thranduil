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


# --- look.patch --------------------------------------------------------------------------------
# M3b-1: Search's look with tabs on the side. Chromium 159 already draws an inset, rounded,
# shadowed page (the shadow box) while a side panel is open; with vertical tabs it is always on,
# with Search's numbers (Design.swift: card inset 8, radius 10), on Search's frame grey. Tab rows
# are 28 px with radius 9 and a close cross only on hover. A swipe back on a tab a link opened
# returns to the opener.

def look_card_layout(text: str) -> str:
    """chrome/browser/ui/views/frame/layout/browser_view_tabbed_layout_impl.cc: the card is on in
    vertical mode, inset 8 on the top, trailing and bottom edges, and the page is clipped to it."""
    ns = "namespace {\n"
    text = _replace_once(text, "\n" + ns,
        "\n" + ns + "\n"
        "// Tranduil: Search's card (Design.swift): the page inset 8 from the frame, corners of 10.\n"
        "constexpr int kTranduilCardInset = 8;\n"
        "constexpr int kTranduilCardRadius = 10;\n", "first anonymous namespace")
    sep = ("      info.adjust_for_missing_separator =\n"
           "          suppress_separator && would_have_separator;\n"
           "      break;\n"
           "    }\n"
           "    case WindowState::kFullscreen:\n")
    text = _replace_once(text, sep,
        "      info.adjust_for_missing_separator =\n"
        "          suppress_separator && would_have_separator;\n"
        "      // Tranduil: with tabs on the side the page is always a card on the frame.\n"
        "      if (layout_data_->tab_strip_type == TabStripType::kVertical) {\n"
        "        info.shadow_box = true;\n"
        "        info.multi_contents_separator = false;\n"
        "        info.top_container_separator = has_infobar;\n"
        "        info.side_panel_top_padding = true;\n"
        "        info.adjust_for_missing_separator = false;\n"
        "      }\n"
        "      break;\n"
        "    }\n"
        "    case WindowState::kFullscreen:\n", "normal/maximized separator info")
    insets = ("    shadow_overlay_insets = gfx::Insets::TLBR(\n"
              "        scaled_top_padding, side_panel_leading ? 0 : scaled_main_area_padding,\n"
              "        scaled_main_area_padding,\n"
              "        side_panel_leading ? scaled_main_area_padding : 0);\n")
    text = _replace_once(text, insets, insets +
        "    // Tranduil: the card sits 8 in from the frame, flush with the tab column on its leading\n"
        "    // edge; a side panel on the trailing edge brings its own gap.\n"
        "    if (layout_data_->tab_strip_type == TabStripType::kVertical &&\n"
        "        !is_fullscreen(layout_data_->window_state)) {\n"
        "      const bool panel_trailing =\n"
        "          horizontal_layout.has_side_panel() && !side_panel_leading;\n"
        "      shadow_overlay_insets = gfx::Insets::TLBR(\n"
        "          kTranduilCardInset, 0, kTranduilCardInset,\n"
        "          panel_trailing ? 0 : kTranduilCardInset);\n"
        "    }\n", "shadow overlay insets")
    radii = ("    views().multi_contents_view->SetBackgroundRadii(content_corners);\n"
             "  }\n")
    return _replace_once(text, radii, radii +
        "  // Tranduil: with tabs on the side the page itself is clipped to the card.\n"
        "  if (!in_glass_mode()) {\n"
        "    if (layout_data_->tab_strip_type == TabStripType::kVertical &&\n"
        "        !is_fullscreen(layout_data_->window_state)) {\n"
        "      views().multi_contents_view->SetBackgroundRadii(\n"
        "          gfx::RoundedCornersF(kTranduilCardRadius));\n"
        "    } else {\n"
        "      views().multi_contents_view->SetBackgroundRadii(gfx::RoundedCornersF());\n"
        "    }\n"
        "  }\n", "glass mode content radii")


def look_card_shadow(text: str) -> str:
    """chrome/browser/ui/views/frame/shadow_overlay_view.cc: the card's shadow is always on with tabs
    on the side, and its corners are 10."""
    inc = '#include "chrome/browser/ui/views/frame/themed_background.h"\n'
    text = _replace_once(text, inc,
        '#include "chrome/browser/ui/tabs/vertical_tab_strip_state_controller.h"\n' + inc,
        "themed_background.h include")
    inc = '#include "ui/views/view.h"\n'
    text = _replace_once(text, inc, inc +
        "\nnamespace {\n"
        "// Tranduil: Search's card corners (Design.swift).\n"
        "constexpr int kTranduilCardRadius = 10;\n"
        "}  // namespace\n", "ui/views/view.h include")
    metric = "GetLayoutProvider()->GetCornerRadiusMetric(views::Emphasis::kHigh)"
    if text.count(metric) != 2:
        raise FieldNotFound(f"corner radius metric: expected 2 matches, found {text.count(metric)}")
    text = text.replace(metric, "kTranduilCardRadius")
    fn = "double ShadowOverlayView::GetShadowValue() const {\n"
    return _replace_once(text, fn, fn +
        "  // Tranduil: with tabs on the side the card's shadow is always there. Asked from the\n"
        "  // constructor too, before the view has a widget, so check for one first.\n"
        "  if (const auto* vertical = tabs::VerticalTabStripStateController::From(\n"
        "          browser_view_->browser());\n"
        "      vertical && vertical->ShouldDisplayVerticalTabs() &&\n"
        "      browser_view_->GetWidget() && !browser_view_->IsFullscreen()) {\n"
        "    return 1.0;\n"
        "  }\n", "GetShadowValue")


GREYS = '''
namespace {

// Tranduil: Search's greys (Design.swift). The frame, the tab column and the address field sit on
// one flat grey, white 0.955 or 0.075. Chromium's own colours stay for incognito (keyed as the
// grayscale source), for a colour the user picked, for a custom theme (it runs after this) and for
// high contrast. The rows' fills are the vertical tab style's (vertical_tab_style_views.cc).
void AddTranduilColorMixer(ui::ColorProvider* provider,
                           const ui::ColorProviderKey& key) {
  if (key.forced_colors != ui::ColorProviderKey::ForcedColors::kNone ||
      key.user_color_source == ui::ColorProviderKey::UserColorSource::kGrayscale ||
      key.user_color.has_value()) {
    return;
  }
  const bool dark = key.color_mode == ui::ColorProviderKey::ColorMode::kDark;
  const SkColor ground = dark ? SkColorSetRGB(19, 19, 19) : SkColorSetRGB(244, 244, 244);
  ui::ColorMixer& mixer = provider->AddMixer();
  mixer[ui::kColorFrameActive] = ui::ColorTransform(ground);
  mixer[ui::kColorFrameInactive] = ui::ColorTransform(ground);
  mixer[kColorToolbar] = ui::ColorTransform(ground);
}

}  // namespace

'''


def look_greys(text: str) -> str:
    """chrome/browser/ui/color/chrome_color_mixers.cc: Search's greys, after Chromium's own mixers
    (the native one included) and before a custom theme's."""
    inc = '#include "ui/color/color_provider_utils.h"\n'
    text = _replace_once(text, inc,
        '#include "chrome/browser/ui/color/chrome_color_id.h"\n'
        '#include "third_party/skia/include/core/SkColor.h"\n'
        '#include "ui/color/color_id.h"\n'
        '#include "ui/color/color_mixer.h"\n'
        '#include "ui/color/color_provider.h"\n'
        '#include "ui/color/color_provider_key.h"\n'
        '#include "ui/color/color_recipe.h"\n'
        '#include "ui/color/color_transform.h"\n' + inc, "color_provider_utils.h include")
    fn = "void AddChromeColorMixers(ui::ColorProvider* provider,\n"
    text = _replace_once(text, fn, GREYS.lstrip("\n") + fn, "AddChromeColorMixers")
    native = "  AddNativeChromeColorMixer(provider, key);\n"
    return _replace_once(text, native, native + "  AddTranduilColorMixer(provider, key);\n",
                         "AddNativeChromeColorMixer call")


def look_rows_constants(text: str) -> str:
    """chrome/browser/ui/layout_constants.cc: vertical tab rows 28 high with corners of 9."""
    grouped = ("    case LayoutConstant::kToolbarCornerRadius:\n"
               "    case LayoutConstant::kVerticalTabCornerRadius:\n"
               "      return 8;\n"
               "    case LayoutConstant::kVerticalTabHeight:\n"
               "      return 30;\n")
    return _replace_once(text, grouped,
        "    case LayoutConstant::kToolbarCornerRadius:\n"
        "      return 8;\n"
        "    case LayoutConstant::kVerticalTabCornerRadius:  // Tranduil: Search's 9\n"
        "      return 9;\n"
        "    case LayoutConstant::kVerticalTabHeight:  // Tranduil: Search's 28\n"
        "      return 28;\n", "vertical tab radius and height")


def look_rows_close(text: str) -> str:
    """chrome/browser/ui/views/tabs/common/tab_view_vertical_layout.cc: the close cross shows on a
    hovered or focused row only, the live one too, as in Search."""
    old = ("    return TabView().active_ || hovered_or_focused;\n"
           "  }\n")
    return _replace_once(text, old,
        "    return hovered_or_focused;  // Tranduil: the cross on hover only, as Search\n"
        "  }\n", "close button visibility")


def swipe_delegate_h(text: str) -> str:
    """content/public/browser/web_contents_delegate.h: a swipe back with no history of its own can
    ask the browser for another way back."""
    anchor = "  virtual bool CanOverscrollContent();\n"
    return _replace_once(text, anchor, anchor +
        "\n"
        "  // Tranduil: whether a swipe back on a page with no history of its own can go back\n"
        "  // another way (a tab a link opened returns to its opener), and doing it.\n"
        "  virtual bool CanGoBackFromSwipe(WebContents* source);\n"
        "  virtual void GoBackFromSwipe(WebContents* source);\n", "CanOverscrollContent declaration")


def swipe_delegate_cc(text: str) -> str:
    """content/public/browser/web_contents_delegate.cc: by default, no other way back."""
    anchor = "bool WebContentsDelegate::CanOverscrollContent() {\n  return false;\n}\n"
    return _replace_once(text, anchor, anchor +
        "\n"
        "bool WebContentsDelegate::CanGoBackFromSwipe(WebContents* source) {\n"
        "  return false;\n"
        "}\n"
        "\n"
        "void WebContentsDelegate::GoBackFromSwipe(WebContents* source) {}\n",
        "CanOverscrollContent definition")


def swipe_gesture(text: str) -> str:
    """content/browser/web_contents/aura/gesture_nav_simple.cc: a swipe back goes back in history,
    or, with none, the way the browser offers."""
    inc = '#include "content/public/browser/overscroll_configuration.h"\n'
    text = _replace_once(text, inc, inc + '#include "content/public/browser/web_contents_delegate.h"\n',
                         "overscroll_configuration.h include")
    old = ("bool ShouldNavigateBack(NavigationController* controller, OverscrollMode mode) {\n"
           "  return mode == (base::i18n::IsRTL() ? OVERSCROLL_WEST : OVERSCROLL_EAST) &&\n"
           "         controller->CanGoBack();\n"
           "}\n")
    text = _replace_once(text, old,
        "bool ShouldNavigateBack(WebContentsImpl* web_contents, OverscrollMode mode) {\n"
        "  if (mode != (base::i18n::IsRTL() ? OVERSCROLL_WEST : OVERSCROLL_EAST)) {\n"
        "    return false;\n"
        "  }\n"
        "  if (web_contents->GetController().CanGoBack()) {\n"
        "    return true;\n"
        "  }\n"
        "  // Tranduil: no history of its own, but the browser may know a way back (a tab a link\n"
        "  // opened returns to its opener).\n"
        "  return web_contents->GetDelegate() &&\n"
        "         web_contents->GetDelegate()->CanGoBackFromSwipe(web_contents);\n"
        "}\n", "ShouldNavigateBack")
    done = ("  } else if (ShouldNavigateBack(&controller, overscroll_mode)) {\n"
            "    controller.GoBack();\n")
    text = _replace_once(text, done,
        "  } else if (ShouldNavigateBack(web_contents_.get(), overscroll_mode)) {\n"
        "    if (controller.CanGoBack()) {\n"
        "      controller.GoBack();\n"
        "    } else {\n"
        "      web_contents_->GetDelegate()->GoBackFromSwipe(web_contents_.get());\n"
        "    }\n", "back navigation on completion")
    n = text.count("ShouldNavigateBack(&controller, mode_)")
    if n != 2:
        raise FieldNotFound(f"ShouldNavigateBack(&controller, mode_): expected 2, found {n}")
    return text.replace("ShouldNavigateBack(&controller, mode_)",
                        "ShouldNavigateBack(web_contents_.get(), mode_)")


def swipe_browser_h(text: str) -> str:
    """chrome/browser/ui/browser_web_contents_delegate/browser_web_contents_delegate.h."""
    anchor = "  bool CanOverscrollContent() override;\n"
    return _replace_once(text, anchor, anchor +
        "  bool CanGoBackFromSwipe(content::WebContents* source) override;\n"
        "  void GoBackFromSwipe(content::WebContents* source) override;\n",
        "CanOverscrollContent override")


def swipe_browser_cc(text: str) -> str:
    """chrome/browser/ui/browser_web_contents_delegate/browser_web_contents_delegate.cc: a swipe
    back on a tab a link opened returns to the opener, as Back does (kBackToOpener)."""
    inc = '#include "chrome/browser/ui/tabs/tab_enums.h"\n'
    text = _replace_once(text, inc,
        '#include "chrome/browser/ui/tabs/back_to_opener/back_to_opener_controller.h"\n' + inc,
        "tab_enums.h include")
    anchor = "bool BrowserWebContentsDelegate::CanOverscrollContent() {\n"
    return _replace_once(text, anchor,
        "bool BrowserWebContentsDelegate::CanGoBackFromSwipe(\n"
        "    content::WebContents* source) {\n"
        "  return back_to_opener::BackToOpenerController::CanGoBackToOpener(source);\n"
        "}\n"
        "\n"
        "void BrowserWebContentsDelegate::GoBackFromSwipe(content::WebContents* source) {\n"
        "  chrome::GoBack(source);\n"
        "}\n"
        "\n" + anchor, "CanOverscrollContent definition")


ROW_FILL = '''
namespace {

// Tranduil: Search's rows (Design.swift) while its greys are on (the frame is Search's grey):
// the live row black at 6.3% (white at 7.3% dark), a hovered one 3.5% (4.5%), the rest bare.
// Otherwise nothing, and Chromium's own colours apply (themes, incognito, high contrast).
std::optional<SkColor> TranduilRowFill(const ui::ColorProvider* colors,
                                       TabStyle::TabSelectionState state,
                                       double hover) {
  if (!colors) {
    return std::nullopt;
  }
  const SkColor frame = colors->GetColor(ui::kColorFrameActive);
  const bool dark = frame == SkColorSetRGB(19, 19, 19);
  if (!dark && frame != SkColorSetRGB(244, 244, 244)) {
    return std::nullopt;
  }
  const SkColor ink = dark ? SK_ColorWHITE : SK_ColorBLACK;
  if (state != TabStyle::TabSelectionState::kInactive) {
    return SkColorSetA(ink, dark ? 19 : 16);
  }
  const int alpha = static_cast<int>(std::lround((dark ? 11 : 9) * hover));
  return alpha > 0 ? SkColorSetA(ink, alpha) : SK_ColorTRANSPARENT;
}

}  // namespace

'''


def look_rows_fill(text: str) -> str:
    """chrome/browser/ui/views/tabs/common/vertical_tab_style_views.cc: Search's row fills in the
    tab column only; tabs on top keep Chromium's."""
    inc = '#include "ui/views/widget/widget.h"\n'
    text = _replace_once(text, inc, inc +
        '#include "ui/color/color_id.h"\n'
        '#include "ui/color/color_provider.h"\n', "widget.h include")
    inc = '#include <optional>\n'
    text = _replace_once(text, inc, '#include <cmath>\n' + inc, "<optional> include")
    fn = ("SkColor VerticalTabStyleViews::GetCurrentTabBackgroundColor(\n"
          "    TabStyle::TabSelectionState selection_state) const {\n")
    return _replace_once(text, fn, ROW_FILL.lstrip("\n") + fn +
        "  if (const auto fill = TranduilRowFill(\n"
        "          delegate_->GetView()->GetColorProvider(), selection_state,\n"
        "          delegate_->IsHoverAnimationActive() ? delegate_->GetHoverAnimationValue()\n"
        "                                              : 0.0)) {\n"
        "    return *fill;\n"
        "  }\n", "VerticalTabStyleViews::GetCurrentTabBackgroundColor")
