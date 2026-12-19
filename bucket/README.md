# Tranduil's Scoop bucket

Once a release is out, Tranduil installs with [Scoop](https://scoop.sh):

```powershell
scoop bucket add tranduil https://github.com/tomxander/Thranduil
scoop install tranduil/tranduil
```

Scoop puts the portable build in its own folder, adds a Start menu shortcut and a `tranduil`
command, and updates it with `scoop update tranduil`. Tranduil's own updater is turned off in that
copy, so the two never fight over the folder.

The manifest, `tranduil.json`, is written for each release by
`python scripts/zrelease.py scoop VERSION ZIP_URL ZIP` once the release's zip is up
(`docs/RELEASING.md`). There is none here until the first release.
