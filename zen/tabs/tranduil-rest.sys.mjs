/* Tranduil: what the tab you're on says in place of its title, as Search's AtRest
 * (AtRest.swift:15-120). Settings › Tabs › Show the address on the tab you're on: its site, with
 * what comes before the registrable domain dim and never "www.", and a port that isn't the scheme's
 * own after it, dim. Plain http away from this PC says Not secure. A file says its name; a page that
 * isn't a website says so; a new tab says nothing. Off, only a warning is said: plain http, or a
 * look-alike name shown as the punycode it is.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

/** An IPv4 or IPv6 address rather than a name. */
function isAddress(host) {
  if (host.includes(":")) {
    return true;
  }
  const parts = host.split(".");
  return parts.length == 4 && parts.every(p => /^\d{1,3}$/.test(p) && Number(p) < 256);
}

/** This PC, where plain http is the rule rather than a risk. */
function isLoopback(host) {
  const bare = host.replace(/^\[|\]$/g, "");
  return bare == "localhost" || bare.endsWith(".localhost") || bare == "::1" || (isAddress(bare) && bare.startsWith("127."));
}

/**
 * What the page says at rest, or null for nowhere to say (a new tab, about: pages).
 *
 * @param {object} page
 * @param {string} page.scheme - "https", "file", …
 * @param {string} [page.asciiHost] - The host in ASCII, punycode for other alphabets.
 * @param {string} [page.displayHost] - The host as Firefox shows it: its own alphabet when safe.
 * @param {number} [page.port] - -1 for the scheme's own.
 * @param {string} [page.path]
 * @param {(host: string) => string|null} [page.baseDomain] - The registrable domain, or null.
 * @returns {{kind: string, lead: string, name: string, tail: string}|null}
 */
export function atRest({ scheme, asciiHost = "", displayHost = "", port = -1, path = "", baseDomain = () => null }) {
  switch (scheme) {
    case "http":
    case "https": {
      const ascii = asciiHost.toLowerCase().replace(/^\.+|\.+$/g, "").replace(/^\[|\]$/g, "");
      if (!ascii) {
        return null;
      }
      const ip = isAddress(ascii);
      const dropWww = h => !ip && h.startsWith("www.") && h.split(".").length > 2 ? h.slice(4) : h;
      const bare = dropWww(ascii);
      let domain = bare;
      if (!ip) {
        try {
          domain = baseDomain(bare) || bare;
        } catch (e) {
          domain = bare;
        }
      }
      const shown = dropWww((displayHost || ascii).toLowerCase().replace(/^\.+|\.+$/g, ""));
      const count = domain.split(".").length;
      const labels = shown.split(".");
      let name = shown;
      let lead = "";
      if (ip) {
        name = ascii.includes(":") ? `[${ascii}]` : ascii;
      } else if (labels.length > count) {
        name = labels.slice(-count).join(".");
        lead = labels.slice(0, -count).join(".") + ".";
      }
      const standard = scheme == "https" ? 443 : 80;
      const tail = port > 0 && port != standard ? `:${port}` : "";
      const kind = scheme == "https" || isLoopback(ascii) ? "secure" : "notSecure";
      return { kind, lead, name, tail };
    }
    case "file": {
      const file = decodeURIComponent(path.split("/").filter(Boolean).pop() || "");
      return { kind: "file", lead: "", name: !file || /^[A-Za-z]:$/.test(file) ? "File" : file, tail: "" };
    }
    case "about":
    case "":
    case undefined:
      return null;
    case "moz-extension":
      return { kind: "other", lead: "", name: "Extension page", tail: "" };
    default:
      return { kind: "other", lead: "", name: "Not a website", tail: "" };
  }
}

/** Worth saying with the setting off: plain http, or a name shown as punycode. */
export function warns(rest) {
  return !!rest && (rest.kind == "notSecure" ||
    (rest.kind == "secure" && (rest.lead + rest.name).split(".").some(l => l.startsWith("xn--"))));
}

/** What the tab you're on says: everything with the setting on, only a warning with it off. */
export function said(rest, always) {
  return rest && (always || warns(rest)) ? rest : null;
}

/** All of it as one line, as read aloud. */
export function text(rest) {
  return (rest.kind == "notSecure" ? "Not secure — " : "") + rest.lead + rest.name + rest.tail;
}
