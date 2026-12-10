"""Turns Chromium's branding into Tranduil's in a Chromium source tree.

Each function rewrites one file's text and fails loudly when a field it expects is missing, so a
Chromium update that moves something stops the build instead of shipping half-branded.
make_branding_patch.py runs these over a source tree and saves the diff as branding.patch.
"""
from __future__ import annotations

import re

NAME = "Tranduil"

# "Chromium" stays where it names the engine or the project, not the product.
_WORD = re.compile(r"\bChromium\b(?! open source project)(?! Authors)(?! OS)(?! project)")
_URL = re.compile(r"\S+://\S+|\S*chromium\.org\S*")
_MESSAGE = re.compile(r"(<message\b[^>]*>)(.*?)(</message>)", re.DOTALL)
_TAG = re.compile(r"(<[^>]+>)")


class FieldNotFound(ValueError):
    pass


def _rebrand_text(text: str) -> tuple[str, int]:
    count = 0
    out = []
    pos = 0
    for url in _URL.finditer(text):
        part, n = _WORD.subn(NAME, text[pos:url.start()])
        out.append(part)
        out.append(url.group(0))
        count += n
        pos = url.end()
    part, n = _WORD.subn(NAME, text[pos:])
    out.append(part)
    return "".join(out), count + n


def _rebrand_messages(text: str) -> tuple[str, int]:
    total = 0

    def body(m: re.Match) -> str:
        nonlocal total
        pieces = _TAG.split(m.group(2))
        for i in range(0, len(pieces), 2):  # even indexes are text, odd are tags
            pieces[i], n = _rebrand_text(pieces[i])
            total += n
        return m.group(1) + "".join(pieces) + m.group(3)

    return _MESSAGE.sub(body, text), total


def rebrand_strings(text: str) -> str:
    """Chromium -> Tranduil in the text of <message> elements of a .grd/.grdp file."""
    return _rebrand_messages(text)[0]


def count_replacements(text: str) -> int:
    return _rebrand_messages(text)[1]


def _guid_struct(guid: str) -> str:
    g = guid.replace("-", "")
    tail = ", ".join(f"0x{g[i:i + 2]}" for i in range(16, 32, 2))
    return f"{{0x{g[0:8]}, 0x{g[8:12]}, 0x{g[12:16]}, {{{tail}}}}}"


def _sub_field(text: str, pattern: str, repl, field: str) -> str:
    new, n = re.subn(pattern, repl, text, count=1, flags=re.DOTALL)
    if n != 1:
        raise FieldNotFound(f"{field} not found: Chromium may have moved it")
    return new


def rebrand_install_modes(text: str, ids: dict) -> str:
    """New names and class IDs in chrome/install_static/chromium_install_modes.h.

    Interface IDs (IIDs) stay as they are: Tranduil implements the same interfaces.
    """
    strings = {
        "kProductPathName": (r'(kProductPathName\[\]\s*=\s*)L"[^"]*"', NAME),
        "base_app_name": (r'(\.base_app_name\s*=\s*)L"[^"]*"', NAME),
        "base_app_id": (r'(\.base_app_id\s*=\s*)L"[^"]*"', NAME),
        "browser_prog_id_prefix": (r'(\.browser_prog_id_prefix\s*=\s*)L"[^"]*"', f"{NAME}HTM"),
        "browser_prog_id_description": (r'(\.browser_prog_id_description\s*=\s*)L"[^"]*"', f"{NAME} HTML Document"),
        "pdf_prog_id_prefix": (r'(\.pdf_prog_id_prefix\s*=\s*)L"[^"]*"', f"{NAME}PDF"),
        "pdf_prog_id_description": (r'(\.pdf_prog_id_description\s*=\s*)L"[^"]*"', f"{NAME} PDF Document"),
    }
    for field, (pattern, value) in strings.items():
        text = _sub_field(text, pattern, lambda m, v=value: f'{m.group(1)}L"{v}"', field)
    # Its own URL scheme: Chromium's "chromium" would take over chromium:// links, and Tranduil's
    # uninstall deletes the scheme's key.
    text = _sub_field(text, r'(\.direct_launch_url_scheme\s*=\s*)"[^"]*"',
                      lambda m: f'{m.group(1)}"{NAME.lower()}"', "direct_launch_url_scheme")

    text = _sub_field(text, r'(\.active_setup_guid\s*=\s*)L"\{[0-9A-Fa-f-]+\}"',
                      lambda m: f'{m.group(1)}L"{{{ids["active_setup_guid"]}}}"', "active_setup_guid")
    for field in ("toast_activator_clsid", "elevator_clsid", "tracing_service_clsid"):
        text = _sub_field(text, rf"(\.{field}\s*=\s*)\{{[^{{}}]*\{{[^{{}}]*\}}\}}",
                          lambda m, f=field: m.group(1) + _guid_struct(ids[f]), field)
    text = _sub_field(text, r'(\.sandbox_sid_prefix\s*=\s*)(?:L"[^"]*"\s*)+',
                      lambda m: f'{m.group(1)}L"{ids["sandbox_sid_prefix"]}"', "sandbox_sid_prefix")
    return text


def rebrand_branding(text: str) -> str:
    """chrome/app/theme/chromium/BRANDING."""
    values = {
        "COMPANY_FULLNAME": NAME,
        "COMPANY_SHORTNAME": NAME,
        "PRODUCT_FULLNAME": NAME,
        "PRODUCT_SHORTNAME": NAME,
        "PRODUCT_INSTALLER_FULLNAME": f"{NAME} Installer",
        "PRODUCT_INSTALLER_SHORTNAME": f"{NAME} Installer",
        "COPYRIGHT": "Copyright @LASTCHANGE_YEAR@ Tom Alexander and the Chromium Authors. All rights reserved.",
    }
    lines = []
    seen = set()
    for line in text.splitlines():
        key = line.split("=", 1)[0]
        if key in values:
            lines.append(f"{key}={values[key]}")
            seen.add(key)
        else:
            lines.append(line)
    missing = set(values) - seen
    if missing:
        raise FieldNotFound(f"BRANDING has no {', '.join(sorted(missing))}")
    return "\n".join(lines) + "\n"
