"""Folder sync, headless: two fresh profiles (two "computers") share one folder in the work folder.
Each makes or deletes things; the other must follow. python scripts/zsynccheck.py
Exits 1 if a check fails. Never opens a window."""
import sys, subprocess, time, os, shutil, json
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import workdir
import zshot

STAMP = int(time.time())
FOLDER = str(workdir.WORK / 'tmp' / f'syncfolder-{STAMP}')
os.makedirs(FOLDER)

IMPORT = 'const { TranduilSync } = ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-sync.sys.mjs");'
WAIT = 'const wait = ms => new Promise(r => setTimeout(r, ms));'
COLLECT = ('{ const { SessionSaver } = ChromeUtils.importESModule("moz-src:///browser/components/sessionstore/SessionSaver.sys.mjs");'
           'await SessionSaver.run(); } await wait(1500);')
STATE = '''
const B = PlacesUtils.bookmarks;
const menu = await PlacesUtils.promiseBookmarksTree("menu________");
const bms = (menu.children||[]).map(c => (c.title||"") + "|" + (c.uri||""));
const pins = gZenWorkspaces.allStoredTabs.filter(t => t.pinned).map(t => (t.linkedBrowser.currentURI?.spec || "") + "|" + (t.getAttribute("zen-workspace-id")||""));
const spaces = gZenWorkspaces.getWorkspaces().map(w => w.name);
const { SearchService } = ChromeUtils.importESModule("moz-src:///toolkit/components/search/SearchService.sys.mjs");
const engine = (await SearchService.getDefault())?.id;
return JSON.stringify({ bms, pins, spaces, engine, cards: Services.prefs.getBoolPref("tranduil.layout.cards", true),
  status: Services.prefs.getStringPref("tranduil.sync.status", ""),
  folder: Services.prefs.getStringPref("tranduil.sync.folder", "") });
'''


def js(body):
    return 'return (async()=>{ ' + IMPORT + WAIT + body + ' })();'


class Box:
    def __init__(self, name):
        self.prof = zshot.PROFILES / f'sync-{name}-{STAMP}'
        self.prof.mkdir(parents=True)
        port = zshot.free_port()
        (self.prof / 'user.js').write_text(zshot.user_js(port, 'light'), encoding='ascii')
        self.p = subprocess.Popen([str(zshot.EXE), '--headless', '--marionette', '-no-remote', '-profile', str(self.prof),
                                   '--window-size=1280,800'],
                                  env={**os.environ, 'MOZ_REMOTE_ALLOW_SYSTEM_ACCESS': '1', 'MOZ_CRASHREPORTER_DISABLE': '1'})
        self.m = zshot.Marionette(port)
        self.m.call('WebDriver:NewSession', {'capabilities': {}})
        self.m.call('Marionette:SetContext', {'value': 'chrome'})
        time.sleep(7)

    def run(self, body):
        out = self.m.chrome_js(js(body))['value']
        return json.loads(out) if isinstance(out, str) and out.startswith('{') else out

    def quit(self):
        try:
            self.m.call('Marionette:Quit', {'flags': ['eForceQuit']})
        except Exception:
            pass
        try:
            self.p.wait(20)
        except Exception:
            self.p.kill()


def show(label, value):
    print(f'--- {label}\n{json.dumps(value, indent=1) if not isinstance(value, str) else value}')


existed = zshot.APPDATA_DIR.exists()
a = b = None
try:
    a = Box('a')
    show('A before', a.run(STATE))
    # On A: a space, a pin in it (not loaded: no network), a bookmark, a setting.
    a.run('''
      const ws = await gZenWorkspaces.createAndSaveWorkspace("Sync space", undefined, true);
      const tab = gBrowser.addTrustedTab("https://example.org/pin-a", { createLazyBrowser: true, skipAnimation: true });
      gZenWorkspaces.moveTabToWorkspace(tab, ws.uuid);
      gBrowser.pinTab(tab);
      await PlacesUtils.bookmarks.insert({ parentGuid: "menu________", url: "https://example.com/sync-a", title: "From A" });
      Services.prefs.setBoolPref("tranduil.layout.cards", false);
      { const { SearchService } = ChromeUtils.importESModule("moz-src:///toolkit/components/search/SearchService.sys.mjs");
        const engines = await SearchService.getVisibleEngines(); const cur = await SearchService.getDefault();
        const other = engines.find(x => x.id != cur.id);
        await SearchService.setDefault(other, SearchService.CHANGE_REASON.USER); }
      ''' + COLLECT + '''
      await TranduilSync.turnOn(''' + json.dumps(FOLDER) + ''');
      await wait(1500); await TranduilSync.pass(); return "ok";''')
    show('A after turning on', a.run(STATE))
    show('folder', sorted(os.path.relpath(os.path.join(d, f), FOLDER) for d, _, fs in os.walk(FOLDER) for f in fs))

    b = Box('b')
    b_before = b.run(STATE)
    show('B before', b_before)
    b.run('''
      ''' + COLLECT + '''
      await TranduilSync.turnOn(''' + json.dumps(FOLDER) + ''');
      await wait(1500); await TranduilSync.pass(); await wait(3000); ''' + COLLECT + ''' await TranduilSync.pass(); return "ok";''')
    sb = b.run(STATE)
    show('B after joining', sb)

    # A sees B's file; then B deletes the bookmark and A follows.
    a.run('await TranduilSync.pass(); return "ok";')
    sa = a.run(STATE)
    show('A after B joined', sa)
    b.run('''
      const found = []; await PlacesUtils.bookmarks.fetch({ url: "https://example.com/sync-a" }, b => found.push(b));
      for (const f of found) await PlacesUtils.bookmarks.remove(f.guid);
      await TranduilSync.pass(); return "ok";''')
    a.run('await TranduilSync.pass(); return "ok";')
    sa2 = a.run(STATE)
    show('A after B deleted the bookmark', sa2)

    # B deletes a folder while A adds a bookmark to it: the new bookmark must survive.
    a.run('''
      const f = await PlacesUtils.bookmarks.insert({ parentGuid: "menu________", type: PlacesUtils.bookmarks.TYPE_FOLDER, title: "Trip" });
      await PlacesUtils.bookmarks.insert({ parentGuid: f.guid, url: "https://example.com/day-1", title: "Day 1" });
      await TranduilSync.pass(); return "ok";''')
    b.run('await TranduilSync.pass(); return "ok";')
    b.run('''
      const menu = await PlacesUtils.promiseBookmarksTree("menu________");
      const trip = (menu.children || []).find(c => c.title == "Trip");
      if (trip) await PlacesUtils.bookmarks.remove(trip.guid);
      await TranduilSync.pass(); return "ok";''')
    a.run('''
      const menu = await PlacesUtils.promiseBookmarksTree("menu________");
      const trip = (menu.children || []).find(c => c.title == "Trip");
      await PlacesUtils.bookmarks.insert({ parentGuid: trip.guid, url: "https://example.com/day-2", title: "Day 2" });
      await TranduilSync.pass(); return "ok";''')
    b.run('await TranduilSync.pass(); return "ok";')
    a.run('await TranduilSync.pass(); return "ok";')
    b.run('await TranduilSync.pass(); return "ok";')
    ALL = 'const urls = []; const walk = n => { for (const c of n.children || []) { if (c.uri) urls.push(c.uri); walk(c); } }; walk(await PlacesUtils.promiseBookmarksTree("")); return JSON.stringify({ urls });'
    fa, fb = a.run(ALL), b.run(ALL)
    show('after the folder race', {'A': fa, 'B': fb})

    checks = {
        'a bookmark added to a folder deleted elsewhere survives on A': 'https://example.com/day-2' in fa['urls'],
        'and on B': 'https://example.com/day-2' in fb['urls'],
        'the deleted folder\'s old bookmark is gone': 'https://example.com/day-1' not in fa['urls'] + fb['urls'],
        'B has A\'s bookmark': any(x == 'From A|https://example.com/sync-a' for x in sb['bms']),
        'B has A\'s setting': sb['cards'] is False,
        'B has A\'s search engine': sb['engine'] == sa['engine'] and sb['engine'] != b_before['engine'],
        'B has A\'s space': 'Sync space' in sb['spaces'],
        'B has A\'s pin': any(x.startswith('https://example.org/pin-a') for x in sb['pins']),
        'no duplicate bookmarks on B': len(sb['bms']) == len(set(sb['bms'])),
        'no duplicate bookmarks on A': len(sa['bms']) == len(set(sa['bms'])),
        'deletion travelled to A': not any('sync-a' in x for x in sa2['bms']),
        'A keeps its pin': any(x.startswith('https://example.org/pin-a') for x in sa2['pins']),
        'no duplicate spaces': len(sb['spaces']) == len(set(sb['spaces'])) and len(sa2['spaces']) == len(set(sa2['spaces'])),
        'status ok on both': sa2['status'].startswith('ok:') and sb['status'].startswith('ok:'),
    }
    show('checks', checks)
    if not all(checks.values()):
        sys.exit(1)
finally:
    for box in (b, a):
        if box:
            box.quit()
    if not existed:
        shutil.rmtree(zshot.APPDATA_DIR, ignore_errors=True)
