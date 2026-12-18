/* Tranduil: a coding agent on this PC (Claude Code, Codex) using the Tranduil you have open, when
 * you let it, as Search's AgentControl (AgentControl.swift). docs/agents.md has the whole of it.
 *
 * Off unless Settings › About › Developer › Let coding agents use Tranduil is on. On, Tranduil
 * listens on the loopback address alone (never the network), on a port the system picks, and
 * writes the port and a fresh secret to %APPDATA%\Tranduil\Agent\<profile>.json, which only this
 * Windows account can read. A connection's first line must carry the secret, or it is closed before
 * anything shows. Then it says who it is, and the window asks: "“<name>” wants to use Tranduil",
 * Allow or Don't Allow, answered only by a click (tranduil-agents.js). One question at a time.
 *
 * Allowed, it works in tabs of its own, opened at the end of the row and never selected; it reads
 * your own tabs only if you ticked "Let it see my open tabs", and never drives them; it never sees a
 * private window. What it can do is the list of verbs below, each checked here, not in the client.
 * Its pages go only to the web (mayLoad); a download it starts is cancelled. Values of password,
 * card and one-time-code fields never leave the page (tranduil-agent-child.sys.mjs). Requests are
 * paced to a person's speed. Asked nothing for 8 s it shows as idle; for 5 minutes, it is let go.
 * After Don't Allow or Stop, nobody new for 10 s.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

import {
  Consent, Gate, LIMITS, address, mayLoad, key, clientName, sameSecret, redactAddress, scrubbed, typeable,
  shotWidth, paintedBoxes, Trust, launcherRefusal, AGENT_PROGRAMS,
} from "chrome://browser/content/zen-styles/tranduil-agent-rules.sys.mjs";

const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  BrowserWindowTracker: "resource:///modules/BrowserWindowTracker.sys.mjs",
  Downloads: "resource://gre/modules/Downloads.sys.mjs",
  NetUtil: "resource://gre/modules/NetUtil.sys.mjs",
  PrivateBrowsingUtils: "resource://gre/modules/PrivateBrowsingUtils.sys.mjs",
});
import { setTimeout, setInterval, clearInterval } from "resource://gre/modules/Timer.sys.mjs";

const PREF = "tranduil.agents.enabled";
/** Past this much unsent, a client isn't reading, and is let go (Search's `most`). */
const MOST_UNSENT = 64 << 20;
/** The longest line a client may send. */
const LONGEST_LINE = 1 << 20;
/** The least time between two things it does, about a person's pace. */
const PACE = 250;

const REFUSALS = {
  hello_first: "Say hello first",
  said_hello: "Already said",
  not_allowed: "You were not allowed to use Tranduil",
  stopped: "Stopped in Tranduil",
};

class Refusal extends Error {
  constructor(code, message, hint) {
    super(message);
    this.code = code;
    this.hint = hint;
  }
}

const BAD_ADDRESS = () => new Refusal("refused_address", "Only http and https addresses",
  "Tranduil's own pages, Settings, add-ons and files are not for agents.");

let nextSession = 1;

/** One connection: its consent, its tabs, and its pages' handles. */
class Session {
  constructor(service, transport) {
    this.id = nextSession++;
    this.service = service;
    this.transport = transport;
    this.consent = new Consent();
    this.client = "A coding agent";
    this.window = null;
    /** Its own tabs, by handle; and handles given for tabs of yours it may read. */
    this.pages = new Map();
    this.own = new WeakSet();
    this.nextPage = 1;
    this.last = Date.now();
    this.lastAct = 0;
    this.busy = false;
    this.waiting = null;
    this.unsent = 0;
    this.queue = Promise.resolve();
    this.buffer = "";
    this.decoder = new TextDecoder();
    this.out = transport.openOutputStream(0, 0, 0);
    this.input = transport.openInputStream(0, 0, 0);
    const pump = Cc["@mozilla.org/network/input-stream-pump;1"].createInstance(Ci.nsIInputStreamPump);
    pump.init(this.input, 0, 0, true);
    pump.asyncRead(this);
  }

  get allowed() {
    return this.consent.state == "allowed";
  }

  get asking() {
    return this.consent.state == "asking";
  }

  /** The handle of a tab, given once. */
  handle(tab) {
    for (const [handle, ref] of this.pages) {
      if (ref.deref() == tab) {
        return handle;
      }
    }
    const handle = `p${this.nextPage++}`;
    this.pages.set(handle, new WeakRef(tab));
    return handle;
  }

  onStartRequest() {}

  onDataAvailable(request, stream, offset, count) {
    const bytes = new Uint8Array(lazy.NetUtil.readInputStream(stream, count));
    this.buffer += this.decoder.decode(bytes, { stream: true });
    if (this.buffer.length > LONGEST_LINE && !this.buffer.includes("\n")) {
      this.service.end(this, "it sent too much at once");
      return;
    }
    let at;
    while ((at = this.buffer.indexOf("\n")) >= 0) {
      const line = this.buffer.slice(0, at).trim();
      this.buffer = this.buffer.slice(at + 1);
      if (line) {
        // One request at a time, in order.
        this.queue = this.queue.then(() => this.service.request(this, line)).catch(() => {});
      }
    }
  }

  onStopRequest() {
    this.service.end(this, "it went away");
  }

  send(message) {
    if (this.consent.state == "ended" && !message.bye && !message.error) {
      return;
    }
    const bytes = new TextEncoder().encode(JSON.stringify(message) + "\n");
    this.unsent += bytes.length;
    if (this.unsent > MOST_UNSENT) {
      this.service.end(this, "it wasn't reading");
      return;
    }
    try {
      const binary = Cc["@mozilla.org/binaryoutputstream;1"].createInstance(Ci.nsIBinaryOutputStream);
      binary.setOutputStream(this.out);
      binary.writeByteArray(bytes);
      this.unsent = 0;
    } catch (e) {
      this.service.end(this, "it went away");
    }
  }

  close() {
    try {
      this.input.close();
      this.out.close();
      this.transport.close(Cr.NS_OK);
    } catch (e) {
      // Closed already.
    }
  }
}

class AgentService {
  #server = null;
  #secret = null;
  #file = null;
  #gate = new Gate();
  /** The agents you said to always allow (AgentTrust): in the profile, read once at start. */
  trust = new Trust([], list => this.#saveTrust(list));
  #worker = null;
  #examined = new Map();
  #nextExamine = 1;
  /** For a headless check only, while Marionette drives Tranduil: programs to treat as an agent's own. */
  programsForTest = null;
  #watch = null;
  #downloads = null;
  /** Every connection, in the order they came: asking, waiting their turn, or allowed. */
  sessions = [];

  init() {
    if (this.inited) {
      return;
    }
    this.inited = true;
    // Turning the setting off, or on, forgets everyone (AgentTrust.swift).
    Services.prefs.addObserver(PREF, () => {
      this.trust.forgetAll();
      this.#follow();
    });
    this.#loadTrust();
    Services.obs.addObserver(() => this.#stopListening(), "quit-application-granted");
    this.#follow();
  }

  get on() {
    return Services.prefs.getBoolPref(PREF, false);
  }

  /* ---------- "Always allow" ---------- */

  get #trustFile() {
    return PathUtils.join(PathUtils.profileDir, "tranduil-agents-trusted.json");
  }

  async #loadTrust() {
    try {
      const list = await IOUtils.readJSON(this.#trustFile);
      this.trust = new Trust(list, next => this.#saveTrust(next));
    } catch (e) {
      // None yet.
    }
    this.changed();
  }

  #saveTrust(list) {
    const file = this.#trustFile;
    const write = list.length
      ? IOUtils.writeJSON(file, list.map(({ id, ...entry }) => entry), { tmpPath: file + ".tmp" })
      : IOUtils.remove(file, { ignoreAbsent: true });
    write.catch(e => console.error("Tranduil agents: who to always allow wasn't kept", e));
    this.changed();
  }

  /** The programs an agent can be remembered as started by. */
  get programs() {
    let testing = false;
    try {
      testing = Cc["@mozilla.org/remote/marionette;1"].getService(Ci.nsIMarionette).running;
    } catch (e) {
      // No Marionette in this build.
    }
    return testing && Array.isArray(this.programsForTest) ? this.programsForTest : AGENT_PROGRAMS;
  }

  /** The program that started the client at the other end, by its signature: off the main thread. */
  #examine(session) {
    if (!this.#worker) {
      this.#worker = new ChromeWorker("chrome://browser/content/zen-styles/tranduil-agent-launcher.js");
      this.#worker.onmessage = event => {
        const done = this.#examined.get(event.data?.id);
        this.#examined.delete(event.data?.id);
        done?.(event.data);
      };
      this.#worker.onerror = event => {
        console.error("Tranduil agents: the launcher check failed", event.message);
        for (const done of this.#examined.values()) {
          done({ launcher: null, why: "the check failed" });
        }
        this.#examined.clear();
      };
    }
    const id = this.#nextExamine++;
    return new Promise(resolve => {
      this.#examined.set(id, resolve);
      this.#worker.postMessage({ id, clientPort: session.transport.port, serverPort: this.#server?.port });
    });
  }

  /** The window side draws from this; it is told when anything changes. */
  changed() {
    Services.obs.notifyObservers(null, "tranduil-agents-changed");
  }

  /** The question up, if any: one at a time. */
  get asking() {
    return this.sessions.find(s => s.asking) ?? null;
  }

  get allowed() {
    return this.sessions.filter(s => s.allowed);
  }

  #follow() {
    if (this.on) {
      this.#listen();
    } else {
      this.#stopListening();
    }
  }

  #listen() {
    if (this.#server) {
      return;
    }
    const server = Cc["@mozilla.org/network/server-socket;1"].createInstance(Ci.nsIServerSocket);
    // Loopback only: never reachable from the network.
    server.init(-1, true, -1);
    server.asyncListen({
      onSocketAccepted: (srv, transport) => this.#accept(transport),
      onStopListening: () => {},
    });
    this.#server = server;
    const bytes = Cc["@mozilla.org/security/random-generator;1"].getService(Ci.nsIRandomGenerator).generateRandomBytes(32);
    this.#secret = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
    this.#writeFile(server.port).catch(e => console.error("Tranduil agents: the file wasn't written", e));
    this.#watch = setInterval(() => this.#look(), 2000);
    this.#watchDownloads();
  }

  /** %APPDATA%\Tranduil\Agent\<profile>.json: the user's own folder; the client reads it. */
  async #writeFile(port) {
    const folder = PathUtils.join(Services.dirsvc.get("AppData", Ci.nsIFile).path, "Tranduil", "Agent");
    await IOUtils.makeDirectory(folder, { createAncestors: true, ignoreExisting: true });
    const name = this.#profileName().replace(/[^\w.-]+/g, "_") || "default";
    this.#file = PathUtils.join(folder, `${name}.json`);
    await IOUtils.writeJSON(this.#file, {
      port, secret: this.#secret, pid: Services.appinfo.processID, profile: this.#profileName(),
    }, { tmpPath: this.#file + ".tmp" });
  }

  #profileName() {
    try {
      const service = Cc["@mozilla.org/toolkit/profile-service;1"].getService(Ci.nsIToolkitProfileService);
      if (service.currentProfile?.name) {
        return service.currentProfile.name;
      }
    } catch (e) {
      // A profile given by path.
    }
    return PathUtils.filename(PathUtils.profileDir);
  }

  #stopListening() {
    for (const session of [...this.sessions]) {
      this.end(session, "the setting was turned off");
    }
    this.#server?.close();
    this.#server = null;
    this.#secret = null;
    clearInterval(this.#watch);
    this.#watch = null;
    if (this.#file) {
      IOUtils.remove(this.#file, { ignoreAbsent: true }).catch(() => {});
      this.#file = null;
    }
    this.changed();
  }

  #accept(transport) {
    if (!this.#gate.mayConnect(this.sessions.length, Date.now())) {
      transport.close(Cr.NS_OK);
      return;
    }
    this.sessions.push(new Session(this, transport));
  }

  /** Busy, idle, let go: every two seconds. */
  #look() {
    const now = Date.now();
    let any = false;
    for (const session of [...this.sessions]) {
      if (!session.allowed) {
        continue;
      }
      if (now - session.last > LIMITS.letGo) {
        // Said, so a client still running asks again on its next request rather than taking it for Stop.
        session.send({ id: null, error: { code: "idle", message: "Let go after five minutes asked nothing" } });
        this.end(session, "it asked nothing for five minutes", { quiet: true });
        continue;
      }
      const busy = now - session.last < LIMITS.idle;
      if (busy != session.busy) {
        session.busy = busy;
        any = true;
      }
    }
    any && this.changed();
  }

  /** A download an agent's tab starts is cancelled: no files for agents, as Search's. */
  async #watchDownloads() {
    if (this.#downloads) {
      return;
    }
    const list = await lazy.Downloads.getList(lazy.Downloads.ALL);
    this.#downloads = {
      onDownloadAdded: download => {
        const id = download.source?.browsingContextId;
        if (!id) {
          return;
        }
        for (const session of this.allowed) {
          for (const ref of session.pages.values()) {
            const tab = ref.deref();
            if (tab && session.own.has(tab) && tab.linkedBrowser?.browsingContext?.id == id) {
              download.finalize(true).catch(() => {});
              list.remove(download).catch(() => {});
              return;
            }
          }
        }
      },
    };
    list.addView(this.#downloads);
  }

  /* ---------- the question ---------- */

  /** Your answer, from a click in the window (tranduil-agents.js). */
  answer(session, allow, { seesTabs = false, all = false, always = false } = {}) {
    if (!session?.asking) {
      return;
    }
    session.consent.answer(allow, seesTabs);
    // Remembered only as ticked, only when allowed, and only a program that can be; ticked again,
    // whatever Stop suspended under its name is let in again next time.
    if (allow && always) {
      this.trust.resume(session.client);
      if (!session.noAlways && this.trust.remember(session.client, session.launcher, Date.now(), this.programs)) {
        console.info(`Tranduil agent: always allowed from now on: ${session.client}, started by ${session.launcher.path}, signed by ${session.launcher.signer}`);
      }
    }
    if (allow) {
      session.last = Date.now();
      session.busy = true;
      this.#release(session, { allowed: true, seesTabs: session.consent.seesTabs, client: session.client });
    } else {
      this.#gate.refused(Date.now());
      this.#release(session, null, new Refusal("not_allowed", REFUSALS.not_allowed));
      this.end(session, "you didn't allow it", { quiet: true });
      if (all) {
        for (const other of [...this.sessions]) {
          if (other.consent.state == "connected" && other.helloed) {
            other.consent.hello();
            other.consent.answer(false, false);
            this.#release(other, null, new Refusal("not_allowed", REFUSALS.not_allowed));
            this.end(other, "you didn't allow any", { quiet: true });
          }
        }
      }
    }
    this.#next();
    this.changed();
  }

  /** The next one waiting is asked. */
  #next() {
    if (this.asking) {
      return;
    }
    const waiting = this.sessions.find(s => s.consent.state == "connected" && s.helloed);
    if (waiting) {
      waiting.consent.hello();
      this.changed();
    }
  }

  #release(session, value, refusal) {
    const waiting = session.waiting;
    session.waiting = null;
    waiting?.(value, refusal);
  }

  /** Stop: from the card, File › Stop Agent, or the setting. Its tabs stay. */
  stop(session) {
    this.#gate.refused(Date.now());
    // Stopped, let in without asking or not: asked again next time, until "Always allow" is ticked again.
    if (session.allowed) {
      this.trust.suspend(session.client, session.admittedBy);
    }
    this.end(session, "you stopped it");
  }

  end(session, why, { quiet = false } = {}) {
    if (!this.sessions.includes(session)) {
      return;
    }
    const wasAsking = session.asking;
    if (wasAsking || session.allowed) {
      // A question left up, or an agent stopped: nobody new for a while.
      !quiet && this.#gate.refused(Date.now());
    }
    this.#release(session, null, new Refusal("stopped", REFUSALS.stopped));
    session.consent.end();
    this.sessions = this.sessions.filter(s => s != session);
    for (const ref of session.pages.values()) {
      const tab = ref.deref();
      tab?.removeAttribute("tranduil-agent");
      tab?.removeAttribute("tranduil-agent-busy");
    }
    session.close();
    console.info(`Tranduil agent: ${session.client} ended (${why})`);
    this.#next();
    this.changed();
  }

  /* ---------- requests ---------- */

  async request(session, line) {
    if (!this.sessions.includes(session)) {
      return;
    }
    let message;
    try {
      message = JSON.parse(line);
    } catch (e) {
      session.send({ error: { code: "bad_request", message: "Not JSON" } });
      return;
    }
    const id = message?.id ?? null;
    const verb = String(message?.verb ?? "");
    const reply = (result, refusal) => {
      if (refusal) {
        session.send({ id, error: { code: refusal.code, message: refusal.message, hint: refusal.hint } });
      } else {
        session.send({ id, result });
      }
    };
    const verdict = session.consent.verdict(verb);
    if (verdict.refuse) {
      reply(null, new Refusal(verdict.refuse, REFUSALS[verdict.refuse]));
      if (verdict.refuse == "hello_first") {
        this.end(session, "it didn't say hello", { quiet: true });
      }
      return;
    }
    if (verdict.wait) {
      // Still asking: this request waits for your answer with the first.
      reply(null, new Refusal("asking", "Waiting for the person to answer in Tranduil's window"));
      return;
    }
    if (verb == "hello") {
      this.#hello(session, message, reply);
      return;
    }
    session.last = Date.now();
    if (!session.busy) {
      session.busy = true;
      this.changed();
    }
    // A person's pace.
    const gap = session.lastAct + PACE - Date.now();
    if (gap > 0) {
      await new Promise(r => setTimeout(r, gap));
    }
    session.lastAct = Date.now();
    try {
      reply(await this.#do(session, verb, message));
    } catch (e) {
      reply(null, e instanceof Refusal ? e : new Refusal("internal", String(e?.message ?? e)));
    }
    console.info(`Tranduil agent: ${session.client} ${verb}`);
  }

  /** hello: the secret, then who it is; the answer comes when you give it. */
  #hello(session, message, reply) {
    if (!sameSecret(message.secret, this.#secret)) {
      this.end(session, "wrong secret", { quiet: true });
      return;
    }
    const win = this.#window();
    if (!win) {
      reply(null, new Refusal("no_window", "Tranduil has no window open"));
      this.end(session, "no window", { quiet: true });
      return;
    }
    if (session.examining) {
      reply(null, new Refusal("said_hello", REFUSALS.said_hello));
      return;
    }
    session.client = clientName(message.client);
    session.window = win;
    session.waiting = (value, refusal) => reply(value, refusal);
    session.examining = true;
    // Who started it, by its signature, away from the window; then let in if remembered, or asked.
    this.#examine(session).then(seen => {
      session.examining = false;
      if (!this.sessions.includes(session) || session.consent.state != "connected") {
        return;
      }
      session.launcher = seen?.launcher ?? null;
      session.noAlways = launcherRefusal(session.launcher, this.programs);
      if (!session.launcher && seen?.why) {
        session.noAlways = `Tranduil couldn't tell which program started it (${seen.why})`;
      }
      this.#greet(session);
    });
  }

  /** Let in at once if you said to always allow it and it still is what you said that to, checked afresh on
   * every connection; or the question goes up, in its turn. */
  #greet(session) {
    const entry = this.trust.match(session.client, session.launcher, Date.now(), this.programs);
    if (!entry || session.window.closed) {
      session.helloed = true;
      if (!this.asking) {
        session.consent.hello();
      }
      this.changed();
      return;
    }
    session.consent.hello();
    // Your tabs never without a click of yours in the question.
    session.consent.answer(true, false);
    session.auto = true;
    session.admittedBy = entry.id;
    this.trust.used(entry.id, session.launcher.path);
    console.info(`Tranduil agent: allowed automatically: ${session.client}, started by ${session.launcher.path}`);
    session.last = Date.now();
    session.busy = true;
    this.#release(session, { allowed: true, seesTabs: false, client: session.client, remembered: true });
    this.changed();
  }

  /** The window it works in: the newest that isn't private. */
  #window() {
    return lazy.BrowserWindowTracker.getTopWindow({ private: false, allowPopups: false }) ?? null;
  }

  #windowOf(session) {
    const win = session.window;
    if (!win || win.closed) {
      throw new Refusal("stopped", "Its window was closed");
    }
    return win;
  }

  /** The tab a page handle names, if it may be used that way; a private one is never found. */
  #tab(session, handle, use) {
    const tab = session.pages.get(String(handle ?? ""))?.deref();
    if (!tab || tab.closing || !tab.linkedBrowser || lazy.PrivateBrowsingUtils.isWindowPrivate(tab.ownerDocument?.defaultView)) {
      session.pages.delete(String(handle ?? ""));
      throw new Refusal("stale_page", `No page “${handle ?? ""}”`, "Use list_tabs or open_tab.");
    }
    if (!session.consent.may(use, session.own.has(tab))) {
      throw new Refusal("not_yours", "That tab is the person's own: it can be read, never used",
        "Open the address in a tab of your own with open_tab.");
    }
    if (session.own.has(tab)) {
      this.#working(session, tab);
    }
    return tab;
  }

  #working(session, tab) {
    for (const ref of session.pages.values()) {
      ref.deref()?.removeAttribute("tranduil-agent-busy");
    }
    tab.setAttribute("tranduil-agent-busy", "");
  }

  #actor(tab) {
    const actor = tab.linkedBrowser.browsingContext?.currentWindowGlobal?.getActor("TranduilAgent");
    if (!actor) {
      throw new Refusal("not_ready", "The page isn't ready", "Wait for it with wait_for.");
    }
    return actor;
  }

  async #ask(tab, verb, data) {
    try {
      return await this.#actor(tab).sendQuery(`Agent:${verb}`, data ?? {});
    } catch (e) {
      if (e instanceof Refusal) {
        throw e;
      }
      if (e?.name == "AbortError" || /destroy/i.test(String(e?.message))) {
        throw new Refusal("not_ready", "The page went away meanwhile", "Wait for it with wait_for.");
      }
      throw new Refusal("internal", String(e?.message ?? e));
    }
  }

  #describe(session, tab) {
    const browser = tab.linkedBrowser;
    return {
      page: session.handle(tab), url: redactAddress(browser.currentURI?.spec ?? ""), title: scrubbed(tab.label),
      own: session.own.has(tab), loading: !!browser.webProgress?.isLoadingDocument,
    };
  }

  /** Until the tab has loaded, or for `timeout` seconds; then what it is. */
  async #settled(session, tab, timeout = 20) {
    const until = Date.now() + Math.min(Math.max(Number(timeout) || 20, 1), 120) * 1000;
    await new Promise(r => setTimeout(r, 150));
    while (Date.now() < until && tab.linkedBrowser?.webProgress?.isLoadingDocument) {
      await new Promise(r => setTimeout(r, 150));
    }
    return this.#describe(session, tab);
  }

  async #do(session, verb, m) {
    const win = this.#windowOf(session);
    switch (verb) {
      case "status":
        return { allowed: true, seesTabs: session.consent.seesTabs, client: session.client };
      case "tabs":
        return this.#tabs(session, win);
      case "open": {
        const url = address(m.url);
        if (!url) {
          throw BAD_ADDRESS();
        }
        const tab = this.#open(session, win, url);
        return this.#settled(session, tab, m.timeout);
      }
      case "go": {
        const tab = this.#tab(session, m.page, "drive");
        const url = address(m.url);
        if (!url) {
          throw BAD_ADDRESS();
        }
        tab.linkedBrowser.fixupAndLoadURIString(url, {
          triggeringPrincipal: Services.scriptSecurityManager.createNullPrincipal({}),
        });
        return this.#settled(session, tab, m.timeout);
      }
      case "back":
      case "forward": {
        const tab = this.#tab(session, m.page, "drive");
        const browser = tab.linkedBrowser;
        if (verb == "back" ? !browser.canGoBack : !browser.canGoForward) {
          return { ...this.#describe(session, tab), moved: false };
        }
        verb == "back" ? browser.goBack() : browser.goForward();
        return this.#settled(session, tab, m.timeout);
      }
      case "close": {
        const tab = this.#tab(session, m.page, "drive");
        session.pages.delete(String(m.page));
        // Never among your closed tabs: it was never in your session.
        tab.ownerDocument.defaultView.gBrowser.removeTab(tab, { animate: true, skipSessionStore: true });
        return { closed: String(m.page) };
      }
      case "see":
      case "read":
      case "seek":
      case "controls": {
        const tab = this.#tab(session, m.page, "read");
        const result = await this.#ask(tab, verb, m);
        // Secret-looking values taken out of every address the page's words carry.
        for (const field of ["outline", "text", "found", "controls", "title"]) {
          if (typeof result?.[field] == "string") {
            result[field] = scrubbed(result[field]);
          }
        }
        return { ...this.#describe(session, tab), ...result };
      }
      case "click":
      case "type":
      case "check":
      case "pick":
      case "scroll": {
        const tab = this.#tab(session, m.page, "drive");
        if (verb == "type" && !typeable(m.text)) {
          throw new Refusal("bad_text", "That text has control characters", "Letters, tab and newline only.");
        }
        const before = tab.linkedBrowser.currentURI?.spec;
        const result = await this.#ask(tab, verb, m);
        if (result?.refuse) {
          throw new Refusal(result.refuse, result.message, result.hint);
        }
        const after = await this.#settled(session, tab, m.timeout ?? 10);
        return { ...after, ...result, moved: after.url != before };
      }
      case "press": {
        const tab = this.#tab(session, m.page, "drive");
        const spec = key(m.key);
        if (!spec) {
          throw new Refusal("bad_key", "Not a key this can press",
            "Enter, Tab, Escape, Backspace, an arrow, or one character, after shift+, alt+ or ctrl+. Never the Windows key.");
        }
        const before = tab.linkedBrowser.currentURI?.spec;
        await this.#ask(tab, "press", spec);
        const after = await this.#settled(session, tab, 10);
        return { ...after, moved: after.url != before };
      }
      case "find": {
        // One element by what it says or a CSS selector: its handle, for click, type and the rest.
        const tab = this.#tab(session, m.page, "read");
        const result = await this.#ask(tab, "find", { css: m.css, text: m.text });
        if (result?.refuse) {
          throw new Refusal(result.refuse, result.message, result.hint);
        }
        return { ...this.#describe(session, tab), ...result };
      }
      case "shot": {
        const tab = this.#tab(session, m.page, "drive");
        return this.#shot(session, tab, m);
      }
      case "wait_for":
        return this.#waitFor(session, m);
      case "bye":
        setTimeout(() => this.end(session, "it said goodbye", { quiet: true }), 0);
        return { bye: true };
      default:
        throw new Refusal("no_verb", `Tranduil doesn't do “${verb}” for an agent`);
    }
  }

  /** A picture of its own tab only, as Search's shot: every secret field, every frame and whatever can't be
   * read hidden in the page for the time of the picture, and painted over as well. Put back whatever happens. */
  async #shot(session, tab, m) {
    const width = shotWidth(m.width);
    let found;
    try {
      found = await this.#ask(tab, "hide", {});
      if (!this.sessions.includes(session) || !session.allowed) {
        throw new Refusal("stopped", REFUSALS.stopped);
      }
      const win = tab.ownerDocument.defaultView;
      const across = found?.width || tab.linkedBrowser.clientWidth || 1;
      const scale = (width ? width / across : 1) * (win.devicePixelRatio || 1);
      const global = tab.linkedBrowser.browsingContext?.currentWindowGlobal;
      if (!global) {
        throw new Refusal("not_ready", "The page isn't ready", "Wait for it with wait_for.");
      }
      const bitmap = await global.drawSnapshot(null, scale, "white");
      const canvas = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d");
      context.drawImage(bitmap, 0, 0);
      bitmap.close();
      const boxes = paintedBoxes(found?.boxes, canvas.width / across, canvas.width, canvas.height);
      context.fillStyle = "black";
      for (const [x, y, w, h] of boxes) {
        context.fillRect(x, y, w, h);
      }
      const png = canvas.toDataURL("image/png").replace(/^data:image\/png;base64,/, "");
      return { png, width: canvas.width, height: canvas.height, blackedOut: boxes.length, page: session.handle(tab) };
    } catch (e) {
      if (e instanceof Refusal) {
        throw e;
      }
      throw new Refusal("no_picture", String(e?.message ?? e));
    } finally {
      this.#ask(tab, "unhide", {}).catch(() => {});
    }
  }

  /** Its own tabs, and yours if you said so: never a private window's. */
  #tabs(session, win) {
    const list = [];
    for (const tab of win.gBrowser.tabs) {
      if (session.own.has(tab) || (session.consent.seesTabs && !tab.hasAttribute("tranduil-agent"))) {
        list.push(this.#describe(session, tab));
      }
    }
    return { tabs: list };
  }

  /** A tab of its own, at the end of the row, never selected for you; its pages kept to the web. */
  #open(session, win, url) {
    const gBrowser = win.gBrowser;
    const tab = gBrowser.addTab(url, {
      triggeringPrincipal: Services.scriptSecurityManager.createNullPrincipal({}),
      inBackground: true, skipAnimation: false,
    });
    try {
      if (gBrowser.moveTabToEnd) {
        gBrowser.moveTabToEnd(tab);
      } else {
        gBrowser.moveTabTo(tab, { tabIndex: gBrowser.tabs.length - 1 });
      }
    } catch (e) {
      // Where Zen put it.
    }
    tab.setAttribute("tranduil-agent", String(session.id));
    session.own.add(tab);
    this.#working(session, tab);
    this.#guard(tab);
    return tab;
  }

  /** A page in an agent's tab may go only where mayLoad says: else stopped, and left blank. */
  #guard(tab) {
    const browser = tab.linkedBrowser;
    const listener = {
      QueryInterface: ChromeUtils.generateQI(["nsIWebProgressListener", "nsISupportsWeakReference"]),
      onStateChange(webProgress, request, flags) {
        // Only while it is an agent's: once Stop gives it back, it is yours, to go anywhere.
        if (!tab.hasAttribute("tranduil-agent")) {
          return;
        }
        if (!(flags & Ci.nsIWebProgressListener.STATE_START) || !(flags & Ci.nsIWebProgressListener.STATE_IS_DOCUMENT)) {
          return;
        }
        let spec = "";
        try {
          spec = request.QueryInterface(Ci.nsIChannel).URI.spec;
        } catch (e) {
          return;
        }
        if (!mayLoad(spec)) {
          request.cancel(Cr.NS_BINDING_ABORTED);
        }
      },
      onLocationChange(webProgress, request, location) {
        if (tab.hasAttribute("tranduil-agent") && webProgress.isTopLevel && !mayLoad(location.spec)) {
          browser.stop();
          browser.loadURI(Services.io.newURI("about:blank"), {
            triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
          });
        }
      },
      onProgressChange() {},
      onStatusChange() {},
      onSecurityChange() {},
      onContentBlockingEvent() {},
    };
    tab.tranduilAgentGuard = listener;
    browser.addProgressListener(listener, Ci.nsIWebProgress.NOTIFY_STATE_DOCUMENT | Ci.nsIWebProgress.NOTIFY_LOCATION);
  }

  /** Until text, a control by role and name, the address or the title holds (gone: until not). */
  async #waitFor(session, m) {
    const tab = this.#tab(session, m.page, "read");
    if (!session.own.has(tab) && (m.text != null || m.role != null || m.name != null)) {
      throw new Refusal("bad_condition", "On the person's tab, only url",
        "Open the address in a tab of your own to wait on its content.");
    }
    const until = Date.now() + Math.min(Math.max(Number(m.timeout) || 10, 1), 120) * 1000;
    const gone = !!m.gone;
    const plain = m.text == null && m.url == null && m.role == null && m.name == null;
    for (;;) {
      if (!this.sessions.includes(session)) {
        throw new Refusal("stopped", REFUSALS.stopped);
      }
      const browser = tab.linkedBrowser;
      let holds;
      if (plain) {
        holds = !browser.webProgress?.isLoadingDocument;
      } else {
        holds = true;
        if (m.url != null) {
          holds &&= (browser.currentURI?.spec ?? "").includes(String(m.url));
        }
        if (holds && (m.text != null || m.role != null || m.name != null)) {
          try {
            holds = !!(await this.#actor(tab).sendQuery("Agent:holds", { text: m.text, role: m.role, name: m.name }));
          } catch (e) {
            holds = false;
          }
        }
        if (gone) {
          holds = !holds;
        }
      }
      if (holds) {
        return { ...this.#describe(session, tab), held: true };
      }
      if (Date.now() > until) {
        throw new Refusal("timeout", "It didn't happen in time", "Read the page to see where it is.");
      }
      await new Promise(r => setTimeout(r, 250));
    }
  }
}

export const TranduilAgents = new AgentService();

export const TranduilAgentActor = {
  register() {
    try {
      ChromeUtils.registerWindowActor("TranduilAgent", {
        child: { esModuleURI: "chrome://browser/content/zen-styles/tranduil-agent-child.sys.mjs" },
        matches: ["http://*/*", "https://*/*", "about:blank"],
        messageManagerGroups: ["browsers"],
        safeForUntrustedWebProcess: true,
      });
    } catch (e) {
      // Registered already.
    }
  },
};
