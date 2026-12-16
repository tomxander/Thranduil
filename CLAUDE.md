# Tranduil: notes for Claude

Read this before working here. It holds the project's standing rules, so they travel to every
machine with the repository.

## What this is

Tranduil is Tom's personal, public Windows browser. It's built on Zen Browser (pinned in
`upstream/zen.pin`), with Tranduil's layer applied by `scripts/zapply.py` and `scripts/zbrand.py`.
It looks and behaves exactly like Search (driceroland/Search, a Mac browser, MIT), in every
detail. The look's numbers come from Search's own source; measure, don't eyeball.

The old ungoogled-chromium Tranduil is gone for good. Don't bring any of it back.

## Rules

- **No private keys in git**: not the MAR key, not `test-codesign.pfx`. Only public keys are
  committed. Never add the test signing certificate to the Windows trust store.
- **Commits** use `479010+tomxander@users.noreply.github.com`; no personal email anywhere in the
  repository. Commit messages end with the Co-Authored-By line for Claude.
- **Naming**: never use "Search" or its icon in the product. Mention Search only in credits and
  as the design followed. No contact with Office Commun.
- **Other browsers**: never touch another browser's profile, install or registry entries.
- **Network**: a closed allowlist; every connection a fresh copy makes is listed in
  `docs/network.md`. Follow Firefox security releases within 7 days.
- **Checks are headless.** Never open windows, steal focus or send keystrokes on Tom's PC while
  he may be using it. Use `scripts/zshot.py`, `scripts/zalign.py` and Marionette probes. Open the
  app on screen only when Tom asks to see it.
- **Every edit to Zen must find Zen's exact text once**, or stop and say so. New edits get a
  failing test first (`python -m pytest tests/unit`).
- **Deleting**: user data goes to the Recycle Bin, and only with Tom's say-so.
- **Writing for Tom**: plain words, short sentences, no em dashes.

## Where things are

- The work folder (Zen's checkout, builds, toolchains): `TRANDUIL_WORK`, `E:\tw` on Tom's PC.
  Paths come from `scripts/workdir.py`; never hard-code a machine's path.
- Rebuilding the look after a change: `zapply.py`, then `zen-ui.cmd` in the work folder.
- Other machines, keys and what a Mac can do: `docs/other-machines.md`.
- Build snags and fixes: `docs/build-notes.md`. Releasing and keys: `docs/RELEASING.md`.
