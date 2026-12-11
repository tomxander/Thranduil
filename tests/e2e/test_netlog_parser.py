"""Unit tests for netlog.hosts(); they need no build, so they're not marked e2e."""
import json

import netlog

TYPES = {"HOST_RESOLVER_MANAGER_REQUEST": 1, "URL_REQUEST_START_JOB": 2, "TCP_CONNECT": 3,
         "HOST_RESOLVER_DNS_TASK": 4, "SOCKET_ALIVE": 5}


def write(tmp_path, events):
    path = tmp_path / "net.json"
    path.write_text(json.dumps({"constants": {"logEventTypes": TYPES}, "events": events}))
    return path


def ev(kind, **params):
    return {"type": TYPES[kind], "source": {"id": 1, "type": 1}, "phase": 1, "params": params}


def test_hosts_from_resolver_and_requests(tmp_path):
    p = write(tmp_path, [
        ev("HOST_RESOLVER_MANAGER_REQUEST", host="https://update.googleapis.com:443"),
        ev("HOST_RESOLVER_DNS_TASK", host="dl.google.com"),
        ev("URL_REQUEST_START_JOB", url="https://example.org/path?q=1", method="GET"),
    ])
    assert netlog.hosts(p) == {"update.googleapis.com", "dl.google.com", "example.org"}


def test_ip_literal_connects_are_reported(tmp_path):
    p = write(tmp_path, [ev("TCP_CONNECT", address_list=["203.0.113.9:443"])])
    assert netlog.hosts(p) == {"203.0.113.9"}


def test_ignores_local_and_internal_schemes(tmp_path):
    p = write(tmp_path, [
        ev("URL_REQUEST_START_JOB", url="chrome://newtab/"),
        ev("URL_REQUEST_START_JOB", url="http://127.0.0.1:8765/stable.json"),
        ev("HOST_RESOLVER_MANAGER_REQUEST", host="localhost"),
        ev("TCP_CONNECT", address_list=["[::1]:8765"]),
        ev("URL_REQUEST_START_JOB", url="data:text/plain,hi"),
    ])
    assert netlog.hosts(p) == set()


def test_truncated_log_still_parses(tmp_path):
    # Chromium leaves the closing brackets off when the browser is killed mid-write.
    path = tmp_path / "net.json"
    path.write_text(json.dumps({"constants": {"logEventTypes": TYPES}, "events": [
        ev("URL_REQUEST_START_JOB", url="https://a.example/")]})[:-2] + ",\n")
    assert netlog.hosts(path) == {"a.example"}


def test_connects_to_resolved_addresses_count_as_the_resolved_host(tmp_path):
    # Chromium connects to the addresses DNS gave it for a name; those are the name, not new hosts.
    p = write(tmp_path, [
        ev("HOST_RESOLVER_MANAGER_REQUEST", host="https://update.googleapis.com"),
        {**ev("HOST_RESOLVER_DNS_TASK", results=[{"domain_name": "update.googleapis.com", "endpoints": [
            {"address": "142.250.146.113", "port": 0}, {"address": "2404:6800:4000:100e::66", "port": 0}]}]),
         "phase": 2},
        ev("TCP_CONNECT", address_list=["[2404:6800:4000:100e::66]:443"]),
        ev("TCP_CONNECT", address_list=["142.250.146.113:443"]),
        ev("TCP_CONNECT", address_list=["203.0.113.9:443"]),
    ])
    assert netlog.hosts(p) == {"update.googleapis.com", "203.0.113.9"}
