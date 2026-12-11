"""Unit tests for bits.hosts_started_by(); they need no build, so they're not marked e2e."""
import bits

APP = r"C:\Users\me\AppData\Local\Tranduil\Application"
URL = "http://edgedl.me.gvt1.com/edgedl/release2/chrome_component/x/hfnkpimlhhgieaddgfemjhofmfblmnib_1_all_y.crx3"


def created(job, path):
    return {"id": 3, "data": {"jobId": job, "processPath": path, "jobTitle": "Chrome Component Updater"}}


def started(job, url):
    return {"id": 59, "data": {"Id": job, "url": url, "name": "Chrome Component Updater"}}


def test_hosts_of_jobs_tranduil_created():
    events = [created("{a}", APP + r"\chrome.exe"), started("{a}", URL)]
    assert bits.hosts_started_by(events, APP) == {"edgedl.me.gvt1.com"}


def test_jobs_from_other_programs_are_ignored():
    events = [created("{b}", r"C:\Program Files\Google\Chrome\Application\chrome.exe"),
              started("{b}", "https://other.example/file")]
    assert bits.hosts_started_by(events, APP) == set()


def test_job_ids_and_paths_match_whatever_their_case():
    events = [created("{ABC}", APP.upper() + r"\CHROME.EXE"), started("{abc}", URL)]
    assert bits.hosts_started_by(events, APP) == {"edgedl.me.gvt1.com"}


def test_urls_started_by_tranduil():
    events = [created("{a}", APP + r"\chrome.exe"), started("{a}", URL), started("{z}", "https://x.example/")]
    assert bits.urls_started_by(events, APP) == [URL]
