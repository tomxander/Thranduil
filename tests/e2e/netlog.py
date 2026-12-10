"""Reads the hosts a Chromium NetLog (--log-net-log=FILE) shows the browser reaching for.

A host counts if it was resolved, requested, or connected to by IP. Local addresses and internal
schemes (chrome://, data:, ...) are left out: they never leave the PC.
"""
from __future__ import annotations

import json
from pathlib import Path
from urllib.parse import urlsplit

LOCAL = {"localhost", "127.0.0.1", "::1"}
NETWORK_SCHEMES = {"http", "https", "ws", "wss"}


def _load(path: Path) -> dict:
    text = path.read_text(encoding="utf-8", errors="replace").rstrip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        # A browser closed mid-write leaves "...events": [ {..}, {..}, with no closing brackets.
        return json.loads(text.rstrip(",") + "]}")


def _host_of(value: str) -> str | None:
    if "://" in value:
        parts = urlsplit(value)
        if parts.scheme not in NETWORK_SCHEMES:
            return None
        return parts.hostname
    if value.startswith("["):  # [::1]:8765
        return value[1:value.index("]")]
    return value.rsplit(":", 1)[0] if value.count(":") == 1 else value


def hosts(path: Path) -> set[str]:
    log = _load(path)
    names = {v: k for k, v in log["constants"]["logEventTypes"].items()}
    found = set()
    for event in log.get("events", []):
        kind = names.get(event.get("type"), "")
        params = event.get("params") or {}
        candidates = []
        if kind.startswith("HOST_RESOLVER") and isinstance(params.get("host"), str):
            candidates.append(_host_of(params["host"]))
        if kind == "URL_REQUEST_START_JOB" and isinstance(params.get("url"), str):
            url = urlsplit(params["url"])  # always a URL, even data: with no "//"
            candidates.append(url.hostname if url.scheme in NETWORK_SCHEMES else None)
        if kind == "TCP_CONNECT":
            candidates.extend(_host_of(a) for a in params.get("address_list", []) if isinstance(a, str))
        for host in candidates:
            if host and host.lower() not in LOCAL:
                found.add(host.lower())
    return found
