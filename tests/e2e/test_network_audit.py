"""A fresh Tranduil left idle may only contact hosts the network rule allows (design §4)."""
import os
import subprocess
import time
from pathlib import Path

import pytest

import netlog
from conftest import close

pytestmark = pytest.mark.e2e

IDLE_SECONDS = int(os.environ.get("TRANDUIL_IDLE_SECONDS", "180"))
# The update feed host is Tom's site (not chosen yet; tests use a local feed, which netlog skips).
# The component updater fetches CRLSets from Chromium's update service.
UPDATE_FEED_HOST = os.environ.get("TRANDUIL_FEED_HOST", "")
ALLOWED = {h for h in (UPDATE_FEED_HOST, "update.googleapis.com", "redirector.gvt1.com", "dl.google.com") if h}
GOOGLE = ("google.com", "googleapis.com", "gstatic.com", "gvt1.com")
CRLSET_HOSTS = {"update.googleapis.com", "redirector.gvt1.com", "dl.google.com"}


@pytest.fixture(scope="module")
def idle_run(tmp_path_factory, installed_tranduil_module):
    d = tmp_path_factory.mktemp("idle")
    profile, log = d / "profile", d / "net.json"
    proc = subprocess.Popen([str(installed_tranduil_module), f"--user-data-dir={profile}",
                             f"--log-net-log={log}", "--no-first-run", "about:blank"])
    time.sleep(IDLE_SECONDS)
    close(proc)
    time.sleep(3)
    return profile, log


def test_idle_fresh_profile_contacts_only_allowed_hosts(idle_run):
    _, log = idle_run
    assert netlog.hosts(log) - ALLOWED == set()


def test_no_google_hosts_beyond_crlset(idle_run):
    _, log = idle_run
    google = {h for h in netlog.hosts(log) if h.endswith(GOOGLE)}
    assert google <= CRLSET_HOSTS, google


def test_crlset_component_updates(idle_run):
    profile, _ = idle_run
    # The component updater stores CRLSets under the user data dir. [VERIFY folder name on first run]
    crl = list(Path(profile).glob("CertificateRevocation/*/crl-set")) + list(Path(profile).glob("**/crl-set"))
    assert crl and crl[0].stat().st_size > 0, "no CRLSet downloaded"
