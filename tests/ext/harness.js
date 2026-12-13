// Drives a headless Tranduil (or any Chromium) with the built-in extension loaded unpacked, over
// the DevTools protocol. No dependencies: Node's own WebSocket, http and child_process.
//
// The browser is TRANDUIL_CHROME, or the local build's out\Default\chrome.exe. Every host name
// resolves to 127.0.0.1, so a test page on "site.test" and a tracker on "doubleclick.net" are both
// served by serve(). Each launch gets a fresh profile in a temporary folder.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

export const ROOT = resolve(import.meta.dirname, "..", "..");
export const EXTENSION = join(ROOT, "extension");
export const CHROME = process.env.TRANDUIL_CHROME ||
  "E:\\tw\\ucw\\build\\src\\out\\Default\\chrome.exe";

/** Skip reason for node:test, or false when the browser is there. */
export const skip = existsSync(CHROME) ? false : `no browser at ${CHROME}`;

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.next = 1;
    this.pending = new Map();
    this.listeners = new Set();
    ws.addEventListener("message", (e) => {
      const msg = JSON.parse(e.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { ok, fail } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) fail(new Error(`${msg.error.message} ${msg.error.data ?? ""}`.trim()));
        else ok(msg.result);
      } else if (msg.method) {
        for (const fn of this.listeners) fn(msg);
      }
    });
  }

  send(method, params = {}, sessionId) {
    const id = this.next++;
    this.ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    return new Promise((ok, fail) => this.pending.set(id, { ok, fail }));
  }

  /** Resolves with the first event matching method (and sessionId, if given). */
  once(method, sessionId, timeout = 15000) {
    return new Promise((ok, fail) => {
      const timer = setTimeout(() => {
        this.listeners.delete(fn);
        fail(new Error(`timed out waiting for ${method}`));
      }, timeout);
      const fn = (msg) => {
        if (msg.method === method && (!sessionId || msg.sessionId === sessionId)) {
          clearTimeout(timer);
          this.listeners.delete(fn);
          ok(msg.params);
        }
      };
      this.listeners.add(fn);
    });
  }
}

export class Browser {
  constructor(proc, cdp, profile, keepProfile = false) {
    this.proc = proc;
    this.cdp = cdp;
    this.profile = profile;
    this.keepProfile = keepProfile;
  }

  /** Opens a tab at url and waits for its load event. Returns {targetId, sessionId}. */
  async newPage(url, { wait = true } = {}) {
    const { targetId } = await this.cdp.send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await this.cdp.send("Target.attachToTarget", { targetId, flatten: true });
    await this.cdp.send("Page.enable", {}, sessionId);
    await this.cdp.send("Runtime.enable", {}, sessionId);
    const page = { targetId, sessionId };
    if (url) await this.goto(page, url, { wait });
    return page;
  }

  async goto(page, url, { wait = true } = {}) {
    const loaded = wait ? this.cdp.once("Page.loadEventFired", page.sessionId) : null;
    const res = await this.cdp.send("Page.navigate", { url }, page.sessionId);
    if (res.errorText && wait) throw new Error(`${url}: ${res.errorText}`);
    if (loaded) await loaded;
  }

  async reload(page) {
    const loaded = this.cdp.once("Page.loadEventFired", page.sessionId);
    await this.cdp.send("Page.reload", {}, page.sessionId);
    await loaded;
  }

  /** Evaluates expr in the page (or worker) session; awaits promises; returns the value. */
  async evaluate(target, expr) {
    const res = await this.cdp.send("Runtime.evaluate",
      { expression: expr, awaitPromise: true, returnByValue: true }, target.sessionId);
    if (res.exceptionDetails) {
      const d = res.exceptionDetails;
      throw new Error(`evaluate failed: ${d.exception?.description ?? d.text}`);
    }
    return res.result.value;
  }

  /** Polls expr until it returns something truthy. */
  async waitFor(target, expr, timeout = 10000) {
    const end = Date.now() + timeout;
    let last;
    while (Date.now() < end) {
      last = await this.evaluate(target, expr).catch((e) => e);
      if (last && !(last instanceof Error)) return last;
      await sleep(100);
    }
    throw new Error(`timed out waiting for ${expr} (last: ${last})`);
  }

  async targets() {
    return (await this.cdp.send("Target.getTargets")).targetInfos;
  }

  /** The built-in extension's id, read from its service worker's URL. */
  async extensionId() {
    return (await this.extensionWorkerInfo()).url.split("/")[2];
  }

  async extensionWorkerInfo(timeout = 15000) {
    const end = Date.now() + timeout;
    let woken = false;
    while (Date.now() < end) {
      const sw = await this.workerTarget();
      if (sw) return sw;
      if (!woken && this.extensionIdCache && Date.now() > end - timeout + 1000) {
        woken = true;
        await this.wakeWorker();
      }
      await sleep(200);
    }
    throw new Error("the extension's service worker never started");
  }

  /** A session in the extension's service worker, where chrome.* APIs can be called. */
  async extensionWorker() {
    const info = await this.extensionWorkerInfo();
    const { sessionId } = await this.cdp.send("Target.attachToTarget",
      { targetId: info.targetId, flatten: true });
    await this.cdp.send("Runtime.enable", {}, sessionId);
    const worker = { targetId: info.targetId, sessionId };
    // Attached before its script has run, a worker has no chrome.* yet: wait for sw.js to finish.
    await this.waitFor(worker, "typeof chrome !== 'undefined' && typeof self.tranduil === 'object'");
    return worker;
  }

  /**
   * Stops the extension's service worker, as Chromium does after 30 s idle, and resolves once a
   * fresh one is running (an event, even this harness closing its own page, may start it again
   * at once). The old worker is marked first, so a worker without the mark is a new one.
   */
  async stopWorker() {
    const old = await this.extensionWorker();
    await this.evaluate(old, "self.__harnessMark = true");
    const id = await this.extensionId();
    this.extensionIdCache = id;
    const page = await this.newPage(`chrome-extension://${id}/settings/settings.html`);
    await this.cdp.send("ServiceWorker.enable", {}, page.sessionId);
    await this.cdp.send("ServiceWorker.stopAllWorkers", {}, page.sessionId);
    await this.cdp.send("Target.closeTarget", { targetId: page.targetId });
    const end = Date.now() + 15000;
    while (Date.now() < end) {
      const sw = await this.extensionWorker().catch(() => null);
      if (sw && !(await this.evaluate(sw, "self.__harnessMark === true").catch(() => true))) return sw;
      await sleep(200);
    }
    throw new Error("the worker didn't restart fresh");
  }

  async workerTarget() {
    return (await this.targets()).find((t) =>
      t.type === "service_worker" && t.url.startsWith("chrome-extension://") && t.url.endsWith("/sw.js"));
  }

  /** Wakes a stopped worker the way an event would: a message from one of the extension's pages. */
  async wakeWorker() {
    const id = this.extensionIdCache ?? await this.extensionId();
    const page = await this.newPage(`chrome-extension://${id}/settings/settings.html`);
    await this.evaluate(page, "chrome.runtime.sendMessage({ type: 'ping' }).catch(() => {})");
    await this.cdp.send("Target.closeTarget", { targetId: page.targetId });
  }

  /** Closes the browser. keepProfile leaves the profile for a later launch({profile}). */
  async close({ keepProfile = this.keepProfile } = {}) {
    try {
      await this.cdp.send("Browser.close");
    } catch { /* already gone */ }
    await Promise.race([new Promise((r) => this.proc.once("exit", r)), sleep(5000)]);
    if (this.proc.exitCode === null) this.proc.kill();
    if (keepProfile) return;
    for (let i = 0; i < 10; i++) {
      try {
        rmSync(this.profile, { recursive: true, force: true });
        break;
      } catch {
        await sleep(300);
      }
    }
  }
}

/**
 * Starts the browser with the extension loaded unpacked, or with builtIn, as the build ships it:
 * the component copy in <build>\resources\tranduil, nothing loaded from the repo.
 */
export async function launch({ extensionDir = EXTENSION, args = [], builtIn = false, profile = null,
  firstRun = false, windowed = false } = {}) {
  const reuse = profile !== null;
  profile ??= mkdtempSync(join(tmpdir(), "tranduil-ext-"));
  // Headless Chromium never treats a start as a first run, so a first run shows a real window.
  // A first run starts from an empty folder, as a new user's does: Chromium applies
  // initial_preferences only to a profile with no Preferences file yet.
  if (!reuse && !firstRun) {
    // Downloads go to <profile>\dl, never the real Downloads folder.
    mkdirSync(join(profile, "Default"));
    mkdirSync(join(profile, "dl"));
    writeFileSync(join(profile, "Default", "Preferences"), JSON.stringify({
      download: { default_directory: join(profile, "dl"), prompt_for_download: false },
    }));
  }
  rmSync(join(profile, "DevToolsActivePort"), { force: true });
  const proc = spawn(CHROME, [
    ...(firstRun || windowed ? [] : ["--headless=new"]),
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    ...(builtIn ? [] : [`--load-extension=${extensionDir}`]),
    ...(firstRun ? [] : ["--no-first-run"]),
    "--no-default-browser-check",
    "--host-resolver-rules=MAP * 127.0.0.1",
    // A Tranduil build carries the extension built in, with the same id: keep that copy out, so
    // the tests run the working copy loaded above.
    ...(builtIn ? [] : ["--disable-component-extensions-with-background-pages"]),
    "--disable-features=HttpsUpgrades",
    ...args,
    "about:blank",
  ], { stdio: "ignore" });
  const portFile = join(profile, "DevToolsActivePort");
  const end = Date.now() + 30000;
  while (!existsSync(portFile) || readFileSync(portFile, "utf8").split("\n").length < 2) {
    if (Date.now() > end || proc.exitCode !== null) throw new Error("the browser did not start");
    await sleep(100);
  }
  const [port, path] = readFileSync(portFile, "utf8").trim().split("\n");
  const ws = new WebSocket(`ws://127.0.0.1:${port}${path}`);
  await new Promise((ok, fail) => {
    ws.addEventListener("open", ok, { once: true });
    ws.addEventListener("error", fail, { once: true });
  });
  return new Browser(proc, new Cdp(ws), profile, reuse);
}

/**
 * A local HTTP server. routes maps "host/path" or "/path" to {body, type, headers} or a function
 * (req) -> that. Every request is recorded in .requests as "host/path".
 */
export async function serve(routes) {
  const requests = [];
  const server = http.createServer((req, res) => {
    const host = (req.headers.host ?? "").split(":")[0];
    const path = req.url.split("?")[0];
    requests.push(`${host}${path}`);
    let route = routes[`${host}${path}`] ?? routes[path];
    if (typeof route === "function") route = route(req);
    if (!route) {
      res.writeHead(404, { "content-type": "text/plain" });
      res.end("not found");
      return;
    }
    res.writeHead(route.status ?? 200, { "content-type": route.type ?? "text/html", ...route.headers });
    if (!route.chunks) {
      res.end(route.body ?? "");
      return;
    }
    // chunks: strings sent in turn, with numbers between them as pauses in ms (a slow network).
    (async () => {
      for (const c of route.chunks) {
        if (typeof c === "number") await sleep(c);
        else res.write(c);
      }
      res.end();
    })();
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const { port } = server.address();
  return {
    port,
    requests,
    /** A URL on any host name; it reaches this server through the host-resolver rule. */
    url: (host, path = "/") => `http://${host}:${port}${path}`,
    close: () => new Promise((ok) => server.close(ok)),
  };
}
