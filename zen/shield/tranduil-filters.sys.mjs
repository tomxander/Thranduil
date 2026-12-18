/* Tranduil: your own filters for the ad blocker (Settings › Privacy › Blocking › My filters), in the
 * rule language every ad blocker reads, as Search's custom filters (CustomFilters.swift,
 * FilterRules.swift). What Search takes and Tranduil does too:
 *   ||example.com^          requests to that host and under it; |https://… and plain text with * and ^
 *   $third-party, $3p, $~third-party, $1p, $domain=a.com|~b.com, $match-case, $important,
 *   $script, $image, $stylesheet, $font, $media, $xmlhttprequest, $xhr, $subdocument, $websocket,
 *   $ping, $other, and the same with ~ in front
 *   @@…                     an exception: those requests go through
 *   ##.selector             hidden on every site; a.com,~b.a.com##.selector on those sites only
 * A rule in any other form (#?#, #$#, #@#, a $ option it doesn't know, a regex) is counted as
 * skipped, never half-applied. Comments start with !. The lists you subscribe to are read the same
 * way (tranduil-lists.sys.mjs fetches them); with tens of thousands of rules, a request is checked
 * only against the rules that could match it (match: each rule filed under a word of its own that
 * any address it matches must hold whole, as every ad blocker does).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

const TYPES = {
  script: ["script"], image: ["image"], stylesheet: ["stylesheet"], font: ["font"], media: ["media"],
  xmlhttprequest: ["xhr"], xhr: ["xhr"], subdocument: ["subdocument"], websocket: ["websocket"],
  ping: ["ping"], other: ["other"],
};

function validDomain(host) {
  return /^[a-z0-9._-]+$/i.test(host) && /[a-z0-9]/i.test(host);
}

function under(site, host) {
  return host == site || host.endsWith("." + site);
}

/** "a.com|~b.com" or "a.com,~b.com" into what it includes and leaves out; null if malformed. */
function domainList(text, separator) {
  const include = [];
  const exclude = [];
  for (const part of text.split(separator).map(s => s.trim().toLowerCase()).filter(Boolean)) {
    const not = part.startsWith("~");
    const host = not ? part.slice(1) : part;
    if (!validDomain(host)) {
      return null;
    }
    (not ? exclude : include).push(host);
  }
  return { include, exclude };
}

/** Whether `host` is one a rule's domains cover. */
function covers(domains, host) {
  if (!domains) {
    return true;
  }
  const h = String(host ?? "").toLowerCase();
  if (domains.exclude.some(d => under(d, h))) {
    return false;
  }
  return !domains.include.length || domains.include.some(d => under(d, h));
}

/** A filter's pattern as a regular expression's source, as FilterRules.patterns does: || anchors to
 *  a host and its subdomains, | to the start or end, * is anything, ^ a separator or the end. */
export function patternSource(filter) {
  if (!filter || /[^\x20-\x7e]/.test(filter)) {
    return null;
  }
  let rest = filter;
  let start = "";
  if (rest.startsWith("||")) {
    rest = rest.slice(2);
    start = "^[a-z][a-z0-9+.-]*:\\/\\/(?:[^\\/?#]*\\.)?";
    if (!/^[a-z0-9.*_-]*[a-z0-9]/i.test(rest)) {
      return null;
    }
  } else if (rest.startsWith("|")) {
    rest = rest.slice(1);
    start = "^";
  }
  let end = "";
  if (rest.endsWith("|")) {
    rest = rest.slice(0, -1);
    end = "$";
  }
  if (!/[^*^]/.test(rest)) {
    return null;
  }
  let source = "";
  for (const ch of rest) {
    if (ch == "*") {
      source += ".*";
    } else if (ch == "^") {
      source += "(?:[^A-Za-z0-9_.%-]|$)";
    } else {
      source += /[\\.[\]{}()+?$|/]/.test(ch) ? "\\" + ch : ch;
    }
  }
  return start + source + end;
}

/** One network rule, or null when it isn't one Tranduil can follow exactly. */
function network(line) {
  const exception = line.startsWith("@@");
  const body = exception ? line.slice(2) : line;
  const dollar = body.lastIndexOf("$");
  const filter = dollar >= 0 ? body.slice(0, dollar) : body;
  if (filter.length > 2 && filter.startsWith("/") && filter.endsWith("/")) {
    return null; // A regex: skipped.
  }
  const options = dollar >= 0 ? body.slice(dollar + 1).split(",").map(o => o.trim().toLowerCase()).filter(Boolean) : [];
  const rule = { exception, thirdParty: null, types: null, notTypes: null, domains: null, matchCase: false, important: false };
  for (const option of options) {
    if (option == "third-party" || option == "3p") {
      rule.thirdParty = true;
    } else if (option == "~third-party" || option == "1p" || option == "first-party") {
      rule.thirdParty = false;
    } else if (option == "match-case") {
      rule.matchCase = true;
    } else if (option == "important") {
      rule.important = true;
    } else if (option.startsWith("domain=")) {
      rule.domains = domainList(option.slice(7), "|");
      if (!rule.domains) {
        return null;
      }
    } else if (TYPES[option.replace(/^~/, "")]) {
      const not = option.startsWith("~");
      const set = not ? (rule.notTypes ??= new Set()) : (rule.types ??= new Set());
      for (const t of TYPES[option.replace(/^~/, "")]) {
        set.add(t);
      }
    } else {
      return null; // An option it doesn't know: skipped, never half-applied.
    }
  }
  const source = patternSource(filter);
  if (!source) {
    return null;
  }
  rule.regex = new RegExp(source, rule.matchCase ? "" : "i");
  rule.token = tokenOf(filter);
  return rule;
}

/** The word a rule is filed under: the longest run of three or more letters, digits or % that any
 *  address it matches holds whole, so not up against a * or an unanchored end. Null when it has
 *  none; it is then checked against every request. */
function tokenOf(filter) {
  let f = filter.toLowerCase();
  let fromStart = false;
  let toEnd = false;
  if (f.startsWith("||")) {
    f = f.slice(2);
    fromStart = true;
  } else if (f.startsWith("|")) {
    f = f.slice(1);
    fromStart = true;
  }
  if (f.endsWith("|")) {
    f = f.slice(0, -1);
    toEnd = true;
  }
  let best = null;
  for (const m of f.matchAll(/[a-z0-9%]{3,}/g)) {
    const at = m.index;
    const after = at + m[0].length;
    const before = at == 0 ? fromStart : f[at - 1] != "*";
    const beyond = after == f.length ? toEnd : f[after] != "*";
    if (before && beyond && (!best || m[0].length > best.length)) {
      best = m[0];
    }
  }
  return best;
}

/** Filed by word, for match. */
function index(rules) {
  const byToken = new Map();
  const everywhere = [];
  for (const rule of rules) {
    if (!rule.token) {
      everywhere.push(rule);
      continue;
    }
    let list = byToken.get(rule.token);
    if (!list) {
      byToken.set(rule.token, (list = []));
    }
    list.push(rule);
  }
  return { byToken, everywhere };
}

/** What a parsed set of filters says of a request, as decide does, reading only the rules filed under
 *  the address's own words and those filed under none. */
export function match(parsed, request) {
  parsed.index ??= index(parsed.network);
  const { byToken, everywhere } = parsed.index;
  const candidates = everywhere.slice();
  const seen = new Set();
  for (const word of String(request.url).toLowerCase().match(/[a-z0-9%]{3,}/g) ?? []) {
    if (seen.has(word)) {
      continue;
    }
    seen.add(word);
    const filed = byToken.get(word);
    if (filed) {
      candidates.push(...filed);
    }
  }
  return candidates.length ? decide(candidates, request) : null;
}

/** A day, as Search refreshes a list once a day. */
export const DAY = 24 * 60 * 60 * 1000;

/** A filter list's address as Search takes it (CustomFilters.subscriptionURL): https only, no name or
 *  password, the host in lower case, no fragment, no :443, a / for an empty path. Null otherwise. */
export function subscriptionURL(text) {
  let url;
  try {
    url = new URL(String(text ?? "").trim());
  } catch (e) {
    return null;
  }
  if (url.protocol != "https:" || !url.hostname || url.username || url.password) {
    return null;
  }
  url.hash = "";
  return url.href;
}

/** The lists to fetch now: each tried more than a day ago, or never; every one when asked to. */
export function dueLists(lists, attempts, now, force = false) {
  return lists.filter(list => force || !((attempts?.[list] ?? 0) > now - DAY));
}

/** Your filters, read: the network rules, the hiding rules, and how many lines were rules or were
 *  skipped. */
export function parse(text) {
  const out = { network: [], cosmetic: [], count: 0, skipped: 0 };
  for (const raw of String(text ?? "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("!") || /^\[adblock/i.test(line)) {
      continue;
    }
    if (/#[@?$%]#|#@[?$%]#/.test(line)) {
      out.skipped++;
      continue;
    }
    const at = line.indexOf("##");
    if (at >= 0) {
      const selector = line.slice(at + 2).trim();
      const domains = at > 0 ? domainList(line.slice(0, at), ",") : null;
      if (!selector || (at > 0 && !domains) || /[{}]/.test(selector)) {
        out.skipped++;
        continue;
      }
      out.cosmetic.push({ selector, include: domains?.include ?? [], exclude: domains?.exclude ?? [] });
      out.count++;
      continue;
    }
    const rule = network(line);
    if (rule) {
      out.network.push(rule);
      out.count++;
    } else {
      out.skipped++;
    }
  }
  return out;
}

/** What your filters say of a request: "block", "allow" (an exception matched), or null. An
 *  $important block wins over an exception. `type` is one of the names above; `top` the host of the
 *  page it is for; `thirdParty` whether it goes to another site. */
export function decide(rules, { url, type, top, thirdParty }) {
  let block = null;
  let allow = false;
  for (const rule of rules) {
    if (rule.thirdParty != null && rule.thirdParty != thirdParty) {
      continue;
    }
    if (rule.types && !rule.types.has(type)) {
      continue;
    }
    if (rule.notTypes?.has(type)) {
      continue;
    }
    if (!covers(rule.domains, top)) {
      continue;
    }
    if (!rule.regex.test(url)) {
      continue;
    }
    if (rule.exception) {
      allow = true;
    } else if (!block || rule.important) {
      block = rule;
    }
  }
  if (block?.important) {
    return "block";
  }
  if (allow) {
    return "allow";
  }
  return block ? "block" : null;
}

/** The hiding rules for a page on `host`, as a sheet; empty when none apply. */
export function hidingSheet(cosmetic, host) {
  const h = String(host ?? "").toLowerCase();
  const selectors = (cosmetic ?? []).filter(c =>
    !c.exclude.some(d => under(d, h)) && (!c.include.length || c.include.some(d => under(d, h)))).map(c => c.selector);
  // Each on its own, so one selector a page's engine can't read doesn't take the rest with it.
  return selectors.map(s => `${s} { display: none !important; }`).join("\n");
}

/** Firefox's kind of request as one of the names above (nsIContentPolicy). */
export function typeOf(policy, ci) {
  const P = ci.nsIContentPolicy;
  switch (policy) {
    case P.TYPE_SCRIPT: return "script";
    case P.TYPE_IMAGE: case P.TYPE_IMAGESET: return "image";
    case P.TYPE_STYLESHEET: return "stylesheet";
    case P.TYPE_FONT: return "font";
    case P.TYPE_MEDIA: return "media";
    case P.TYPE_XMLHTTPREQUEST: case P.TYPE_FETCH: return "xhr";
    case P.TYPE_SUBDOCUMENT: return "subdocument";
    case P.TYPE_WEBSOCKET: return "websocket";
    case P.TYPE_PING: case P.TYPE_BEACON: return "ping";
    default: return "other";
  }
}
