"""A fresh Tranduil left idle may only contact hosts the network rule allows (design §4)."""
import os
import subprocess
import time
from dataclasses import dataclass
from datetime import datetime, timedelta
from pathlib import Path

import pytest

import bits
import netlog
from conftest import close

pytestmark = pytest.mark.e2e

IDLE_SECONDS = int(os.environ.get("TRANDUIL_IDLE_SECONDS", "180"))
# The update feed host is Tom's site (not chosen yet; tests use a local feed, which netlog skips).
# CRLSets: the component updater asks Chromium's update service, then downloads the CRLSet through
# Windows BITS from Google's download CDN (*.gvt1.com). BITS traffic is not in the NetLog, so the
# audit also reads the BITS jobs Tranduil created.
UPDATE_FEED_HOST = os.environ.get("TRANDUIL_FEED_HOST", "")
ALLOWED = {h for h in (UPDATE_FEED_HOST, "update.googleapis.com", "redirector.gvt1.com", "dl.google.com") if h}
DOWNLOAD_DOMAINS = ("gvt1.com",)
GOOGLE = ("google.com", "googleapis.com", "gstatic.com", "gvt1.com")
CRLSET_ID = "hfnkpimlhhgieaddgfemjhofmfblmnib"
CRLSET_SECONDS = int(os.environ.get("TRANDUIL_CRLSET_SECONDS", "600"))


def allowed(host: str) -> bool:
    return host in ALLOWED or any(host == d or host.endswith("." + d) for d in DOWNLOAD_DOMAINS)


@dataclass
class IdleRun:
    profile: Path
    hosts: set[str]
    bits_urls: list[str]


@pytest.fixture(scope="module")
def idle_run(tmp_path_factory, installed_tranduil_module):
    d = tmp_path_factory.mktemp("idle")
    profile, log = d / "profile", d / "net.json"
    started = datetime.now() - timedelta(seconds=5)
    proc = subprocess.Popen([str(installed_tranduil_module), f"--user-data-dir={profile}",
                             f"--log-net-log={log}", "--no-first-run", "about:blank"])
    time.sleep(IDLE_SECONDS)
    close(proc)
    time.sleep(3)
    app = str(installed_tranduil_module.parent)
    events = bits.read_events(started)
    yield IdleRun(profile, netlog.hosts(log) | bits.hosts_started_by(events, app), bits.urls_started_by(events, app))
    bits.cancel(bits.jobs_created_by(events, app))


def test_idle_fresh_profile_contacts_only_allowed_hosts(idle_run):
    assert {h for h in idle_run.hosts if not allowed(h)} == set()


def test_no_google_hosts_beyond_crlset(idle_run):
    google = {h for h in idle_run.hosts if h.endswith(GOOGLE)}
    assert all(allowed(h) for h in google), google


@pytest.fixture(scope="module")
def crlset_run(tmp_path_factory, installed_tranduil_module, idle_run):
    """A second session that waits until the CRLSet download starts or the CRLSet lands."""
    d = tmp_path_factory.mktemp("crlset")
    profile = d / "profile"
    app = str(installed_tranduil_module.parent)
    started = datetime.now() - timedelta(seconds=5)
    proc = subprocess.Popen([str(installed_tranduil_module), f"--user-data-dir={profile}", "--no-first-run",
                             "about:blank"])
    deadline, found, events = time.time() + CRLSET_SECONDS, None, []
    while time.time() < deadline and not found:
        time.sleep(10)
        events = bits.read_events(started)
        crl = [c for c in profile.glob("CertificateRevocation/*/crl-set") if c.stat().st_size > 0]
        asked = [u for u in bits.urls_started_by(events, app) if CRLSET_ID in u]
        found = crl or asked
    elapsed = int(time.time() - (deadline - CRLSET_SECONDS))
    close(proc)
    print(f"CRLSet: {'found ' + str(found[0]) if found else 'nothing'} after {elapsed} s")
    yield found
    bits.cancel(bits.jobs_created_by(bits.read_events(started), app))


def test_crlset_component_updates(crlset_run):
    # The CRLSet is about 10 MB and BITS throttles it, so the test accepts either the file itself
    # or Tranduil's BITS request for it.
    assert crlset_run, f"no CRLSet downloaded or requested within {CRLSET_SECONDS} s"
