/* Tranduil: what a page says when it doesn't load, in place of Firefox's network error page. The
 * failure in two tones (what failed in grey, what became of it in ink), a sentence with the site's
 * address in mono, Try again and Go back. A site whose name couldn't be found is asked for again by
 * itself after 1, 3 and 8 seconds while its tab is on screen, and at once when the network comes
 * back. A certificate Windows can't hold up is Search's question instead of Firefox's warning: the
 * site can't prove who it is, Go Back or Continue Anyway, a yes kept only until Tranduil quits; this
 * PC's own addresses are taken on trust (Dialogs.untrusted, Dialogs.swift:305-400).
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

/* The drawing beside the words on a wide page (Trouble.swift:291-420): on a 320 × 248 canvas, the
 * mark, hatched inside and outlined round, and two dashed arcs on a squircle round it, each ten whole
 * dash periods long so no dash is cut short. Search's mark is its own; Tranduil's is drawn in its
 * place, its rim and two crossing ellipses as bands. It stands still: a failed page can stay up for
 * hours, and a drawing redrawn sixty times a second costs the PC as long as it shows. */

/** The squircle |x/116|^5 + |y/116|^5 = 1 round (160, 124), sampled at even distances along it. */
function squircle() {
  const centre = [160, 124];
  const half = 116;
  const exponent = 2 / 5;
  const samples = 1024;
  const raw = [];
  for (let i = 0; i <= samples; i++) {
    const a = (2 * Math.PI * (i % samples)) / samples;
    const c = Math.cos(a);
    const s = Math.sin(a);
    raw.push([centre[0] + Math.sign(c) * Math.abs(c) ** exponent * half, centre[1] + Math.sign(s) * Math.abs(s) ** exponent * half]);
  }
  const lengths = [0];
  for (let i = 1; i < raw.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  }
  const perimeter = lengths.at(-1);
  const at = distance => {
    let d = distance % perimeter;
    if (d < 0) {
      d += perimeter;
    }
    let i = 0;
    while (i + 1 < raw.length && lengths[i + 1] < d) {
      i++;
    }
    const f = (d - lengths[i]) / (lengths[i + 1] - lengths[i] || 1);
    return [raw[i][0] + (raw[i + 1][0] - raw[i][0]) * f, raw[i][1] + (raw[i + 1][1] - raw[i][1]) * f];
  };
  return { perimeter, at };
}

/** The two arcs' paths: 140 long, centred an eighth and five eighths of the way round. */
export function artArcs() {
  const { perimeter, at } = squircle();
  return [0.125, 0.625].map(where => {
    const start = perimeter * where - 70;
    const steps = 70;
    const points = [];
    for (let i = 0; i <= steps; i++) {
      points.push(at(start + (140 * i) / steps).map(n => n.toFixed(2)).join(" "));
    }
    return "M" + points.join("L");
  });
}

/** The drawing as SVG markup (Tranduil's own, nothing from the page). */
export function artSvg() {
  const k = 0.21; // The mark, 712 across in its own 1024, at about 150 on the canvas.
  const mark = `translate(160 124) scale(${k}) translate(-512 -512)`;
  const bands = `<circle cx="512" cy="512" r="330"/><ellipse cx="512" cy="512" rx="330" ry="137" transform="rotate(45 512 512)"/><ellipse cx="512" cy="512" rx="330" ry="137" transform="rotate(-45 512 512)"/>`;
  const edges = [-26, 26].map(o =>
    `<circle cx="512" cy="512" r="${330 + o}"/><ellipse cx="512" cy="512" rx="${330 + o}" ry="${137 + o}" transform="rotate(45 512 512)"/><ellipse cx="512" cy="512" rx="${330 + o}" ry="${137 + o}" transform="rotate(-45 512 512)"/>`).join("");
  let hatch = "";
  for (let x = 160 - 75 - 160; x < 160 + 75 + 12; x += 8.5) {
    hatch += `M${x.toFixed(1)} 210L${(x + 160).toFixed(1)} 38`;
  }
  const arcs = artArcs().map(d => `<path d="${d}"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 248" class="art" aria-hidden="true">` +
    `<defs><mask id="tr-bands" maskUnits="userSpaceOnUse" x="0" y="0" width="320" height="248">` +
    `<g transform="${mark}" fill="none" stroke="white" stroke-width="52">${bands}</g></mask></defs>` +
    `<g fill="none" stroke="currentColor" stroke-opacity="0.22" stroke-width="2" stroke-linecap="round" stroke-dasharray="4 10">${arcs}</g>` +
    `<path d="${hatch}" fill="none" stroke="currentColor" stroke-opacity="0.20" stroke-width="1" mask="url(#tr-bands)"/>` +
    `<g transform="${mark}" fill="none" stroke="currentColor" stroke-opacity="0.33" stroke-width="1.25" vector-effect="non-scaling-stroke">${edges}</g>` +
    `</svg>`;
}

/** This PC itself, which nothing on the network can stand in for (Dialogs.isLoopback): localhost,
 *  ::1 and 127.x.x.x. A .local name or a private address on the same network is not. */
export function loopback(host) {
  const h = String(host ?? "").toLowerCase();
  if (h == "localhost" || h == "::1" || h == "[::1]") {
    return true;
  }
  const parts = h.split(".");
  return parts.length == 4 && parts.every(p => /^\d{1,3}$/.test(p) && Number(p) <= 255) && parts[0] == "127";
}

/** Search's question for a certificate it can't hold up (Dialogs.untrusted), with this PC for this
 *  Mac. `canContinue` false: Firefox won't let the site be opened this way (it asked to only ever be
 *  reached securely, or the error can't be passed over), so there is only Go Back. */
export function certWording(host, canContinue) {
  return {
    lead: host,
    tail: "can't prove who it is",
    detail: canContinue
      ? "Its certificate isn't trusted by this PC. Someone could be reading what you send. Continue only if you know why it looks like this."
      : "Its certificate isn't trusted by this PC, and the site has asked to only ever be reached securely, so it can't be opened like this.",
    buttons: canContinue ? ["Go Back", "Continue Anyway"] : ["Go Back"],
  };
}
