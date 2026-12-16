# Folder sync

Approved by Tom on 16 Dec 2026: Tranduil copies only, built like Search's (Sync.swift, SyncMerge.swift
at 258ef5b).

## What it does

You pick a folder that already travels between your machines (OneDrive, Dropbox, a shared disk).
Tranduil writes small files into it and that service moves them. No account, no server, nothing new
on the network.

- In the folder: `Tranduil Sync/<scope>/<device>.json`. One file per machine per scope, written only
  by that machine. Scopes: `app` (settings) and `profile-personal` (spaces, pins, pin folders,
  bookmarks).
- Each item is stamped when it changed; a deletion is a tombstone kept for a year.
- The merge is Search's: latest stamp wins, then device id, then a tombstone, then the larger text. A
  machine joining a folder others already use stamps its items 0, so theirs win and nothing of its own
  is lost. A whole kind vanishing at once (5 or more) is not taken as deleting them everywhere.
  Items this build can't read are carried along untouched.
- A pass runs 2 s after something synced changes, every 30 s, and when a window comes forward.
- Never synced: history, passwords, cookies, open tabs that aren't pinned, extensions, window sizes,
  the downloads folder.
- Off unless turned on: Settings, General, Advanced, "Sync through a folder".

## Items

| Key | Value | From |
|---|---|---|
| `zen:<id>` | Zen's record `{kind, data}` | ZenSpacesSyncModel.projections(): containers, spaces, pinned tabs, folders, splits, layout |
| `bm:<guid>` | `{title, url}` (no url for a folder) | Places |
| `kids:<folder guid>` | the folder's children, in order | Places; roots are toolbar, menu and other bookmarks |
| `pref:<name>` | the value as JSON | the list in `tranduil-sync.sys.mjs` |

Incoming Zen records go through Zen's own applier (ZenSpacesSyncApplier.applyBatch), which already
handles creation, deletion and order for spaces and pins.

## Files

- `zen/sync/tranduil-sync-merge.mjs`: the merge, plain values in and out. Tested with `node --test`
  (`tests/js/`), run from pytest (`tests/unit/test_sync_merge.py`).
- `zen/sync/tranduil-sync.sys.mjs`: the folder, the pass, gathering and applying items.
- `zen/tranduil-options.js`: starts sync in the first window.
- Settings: the switch, the folder, and a line saying when it last synced or what's wrong.
- `scripts/zapply.py`: ships both modules as content files.

## Checks (headless)

Two profiles share one folder: a pin, a space, a bookmark and a setting made in one show up in the
other; a deletion travels; a profile joining with its own bookmarks keeps them.
