/* Tranduil: what a page says when it doesn't load, in place of Firefox's network error page. The
 * failure in two tones (what failed in grey, what became of it in ink), a sentence with the site's
 * address in mono, Try again and Go back. A site whose name couldn't be found is asked for again by
 * itself after 1, 3 and 8 seconds while its tab is on screen, and at once when the network comes
 * back. Firefox's certificate warning page stays as it is.
 * As Search's Trouble and DNSRetry (Trouble.swift; DNSRetry.swift).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

const KINDS = {
  dnsNotFound: "notFound",
  connectionFailure: "refused",
  netOffline: "offline",
  netTimeout: "timeout",
  nssFailure2: "insecure",
  nssBadCert: "insecure",
  sslv3Used: "insecure",
  inadequateSecurityError: "insecure",
};

/** Search's kind of failure for Firefox's error code. */
export function kindOf(code) {
  return KINDS[code] ?? "other";
}

/** The waits before each try at a failed lookup, then none. */
const DELAYS = [1000, 3000, 8000];
export function delay(done) {
  return DELAYS[done] ?? null;
}

/** Only a web address with a dot in its name: "intranet" is a machine on some network, not a site
 * that was down a moment. */
export function mayRetry(url) {
  try {
    const u = new URL(url);
    return (u.protocol === "http:" || u.protocol === "https:") && u.hostname.split(".").filter(Boolean).length >= 2;
  } catch (e) {
    return false;
  }
}

/** The host and port the failure was for, and whether it is on this PC or its own network. */
export function siteLabel(url) {
  let u;
  try {
    u = new URL(url);
  } catch (e) {
    return null;
  }
  if (!u.hostname || !/^https?:$|^ftp:$/.test(u.protocol)) {
    return null;
  }
  const host = u.hostname.toLowerCase();
  const local = host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host.endsWith(".local");
  return { text: u.port ? `${u.hostname}:${u.port}` : u.hostname, local };
}

const HEAD = {
  refused: ["The site refused", "the connection."],
  offline: ["No", "connection."],
  timeout: ["The site took", "too long to answer."],
  insecure: ["The connection isn't", "secure."],
  notFound: ["Couldn't find", "this site."],
  retrying: ["Couldn't find", "this site."],
  other: ["The page didn't", "load."],
};

/** The heading's two tones and the sentence under it, as parts: { text } or { text, code: true }
 * for the address in mono. */
export function wording(kind, site = null) {
  const [lead, tail] = HEAD[kind] ?? HEAD.other;
  const withSite = (before, after, fallback) =>
    site ? [{ text: before }, { text: site.text, code: true }, { text: after }] : [{ text: fallback }];
  let detail;
  switch (kind) {
    case "refused":
      detail = site?.local
        ? withSite("Nothing answered at ", ". If it's your own server, make sure it's running, then try again.",
          "Nothing answered at this address. If it's your own server, make sure it's running, then try again.")
        : withSite("The server at ", " refused the connection. It may be down or not accepting requests right now.",
          "The server refused the connection. It may be down or not accepting requests right now.");
      break;
    case "offline":
      detail = [{ text: "Your PC isn't connected to the internet. Check your Wi-Fi or network connection, then try again." }];
      break;
    case "timeout":
      detail = withSite("The site at ", " didn't answer in time. It may be busy or temporarily unreachable.",
        "The site didn't answer in time. It may be busy or temporarily unreachable.");
      break;
    case "insecure":
      detail = withSite("Tranduil couldn't make a secure connection to ", ". The site's certificate may be invalid, expired, or not trusted.",
        "Tranduil couldn't make a secure connection. The site's certificate may be invalid, expired, or not trusted.");
      break;
    case "notFound":
      detail = withSite("Tranduil couldn't find a site at ", ". Check the address for typos, or make sure you're connected to the internet.",
        "Tranduil couldn't find this site. Check the address for typos, or make sure you're connected to the internet.");
      break;
    case "retrying":
      detail = withSite("Tranduil couldn't find a site at ", ". It's trying again on its own, and this page will load as soon as the site answers.",
        "Tranduil couldn't find this site. It's trying again on its own, and this page will load as soon as the site answers.");
      break;
    default:
      detail = [{ text: "Something went wrong while loading this page. Try again, or check the address." }];
  }
  return { lead, tail, detail };
}
