import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

import znetaudit  # noqa: E402

# Real lines from the first audit's MOZ_LOG (15 Dec 2026), shortened.
LOOKUP = ("2026-12-15 17:19:06.258000 UTC - [Parent 58184: Main Thread]: D/nsHostResolver Resolving host "
          "[zen-browser.app]<^partitionKey=%28https%2Czen-browser.app%29> type 65. [this=26a6afb4b30]")
CSP_HEADER = ("2026-12-15 17:19:26.059000 UTC - [Parent 58184: Socket Thread]: E/nsHttp "
              "nsHttpTransaction::ParseLine [content-security-policy: script-src 'report-sample' 'none';"
              "report-uri https://csp.withgoogle.com/csp/clientupdate-aus")
NEL_HEADER = ("2026-12-15 17:19:06.456000 UTC - [Parent 58184: Socket Thread]: E/nsHttp "
              "nsHttpTransaction::ParseLine [report-to: {\"group\":\"cf-nel\",\"endpoints\":"
              "[{\"url\":\"https://a.nel.cloudflare.com/report\"}]}]")


def test_a_lookup_counts():
    assert znetaudit.hosts(LOOKUP) == {"zen-browser.app"}


def test_a_host_named_only_inside_a_response_header_does_not():
    assert znetaudit.hosts(CSP_HEADER + "\n" + NEL_HEADER) == set()


def test_thread_names_and_local_names_do_not():
    log = LOOKUP.replace("zen-browser.app", "localhost") + "\n[Parent 1: Socket Thread]: D/nsHostResolver x"
    assert znetaudit.hosts(log) == set()


def test_hosts_are_checked_against_the_allowlist():
    allowed = {"firefox.settings.services.mozilla.com", "*.cdn.mozilla.net"}
    found = {"firefox.settings.services.mozilla.com", "content-signature-2.cdn.mozilla.net", "zen-browser.app"}
    assert znetaudit.not_allowed(found, allowed) == {"zen-browser.app"}


def test_widevine_from_googles_second_download_host_is_allowed():
    # 17 Dec 2026: Google's update server sent the Widevine download to
    # www.google.com/dl/release2/chrome_component/... instead of dl.google.com.
    assert "www.google.com" in znetaudit.ALLOWED
    assert "Widevine" in znetaudit.ALLOWED["www.google.com"]
    table = (ROOT / "docs" / "network.md").read_text(encoding="utf-8")
    assert "`www.google.com`" in table


def test_widevine_from_googles_redirect_host_is_allowed():
    # 17 Dec 2026: the Widevine download was also redirected to edgedl.me.gvt1.com. Tom allowed it.
    assert "Widevine" in znetaudit.ALLOWED.get("edgedl.me.gvt1.com", "")
    table = (ROOT / "docs" / "network.md").read_text(encoding="utf-8")
    assert "`edgedl.me.gvt1.com`" in table
