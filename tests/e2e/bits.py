"""Reads the downloads Tranduil handed to Windows BITS.

Chromium's component updater (CRLSets) downloads through BITS, so that traffic never appears in the
browser's NetLog. Windows logs each job in Microsoft-Windows-Bits-Client/Operational: event 3 names
the job and the program that created it, event 59 names the job and its URL.
"""
from __future__ import annotations

import json
import os
import subprocess
from datetime import datetime
from urllib.parse import urlsplit

JOB_CREATED, TRANSFER_STARTED = 3, 59

_READ = r"""
$since = [datetime]::Parse($env:T_SINCE)
$out = @(Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Bits-Client/Operational'; Id=3,59; StartTime=$since} -ErrorAction SilentlyContinue |
  ForEach-Object { $d = @{}; ([xml]$_.ToXml()).Event.EventData.Data | ForEach-Object { $d[$_.Name] = $_.'#text' }; @{id = $_.Id; data = $d} })
ConvertTo-Json -InputObject $out -Depth 4 -Compress
"""


def read_events(since: datetime) -> list[dict]:
    out = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", _READ], check=True,
                         capture_output=True, text=True, env={**os.environ, "T_SINCE": since.isoformat()})
    return json.loads(out.stdout or "[]") or []


def jobs_created_by(events: list[dict], app_dir: str) -> set[str]:
    prefix = app_dir.rstrip("\\").lower() + "\\"
    return {e["data"]["jobId"].lower() for e in events
            if e.get("id") == JOB_CREATED and (e["data"].get("processPath") or "").lower().startswith(prefix)}


def urls_started_by(events: list[dict], app_dir: str) -> list[str]:
    ours = jobs_created_by(events, app_dir)
    return [e["data"]["url"] for e in events
            if e.get("id") == TRANSFER_STARTED and (e["data"].get("Id") or "").lower() in ours and e["data"].get("url")]


def hosts_started_by(events: list[dict], app_dir: str) -> set[str]:
    return {urlsplit(u).hostname.lower() for u in urls_started_by(events, app_dir) if urlsplit(u).hostname}


def cancel(job_ids: set[str]) -> None:
    """Drops jobs a test browser left behind; BITS keeps them after the browser is closed."""
    for job in job_ids:
        subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command",
                        "Get-BitsTransfer -JobId $env:T_JOB -ErrorAction SilentlyContinue | Remove-BitsTransfer"],
                       capture_output=True, env={**os.environ, "T_JOB": job.strip("{}")})
