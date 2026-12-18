/* Tranduil: a Markdown file shown as a page in the reading look, not as its raw text, as Search's
 * local and remote Markdown (LocalMarkdownView.swift, RemoteMarkdown.swift; Reader.swift's sheet):
 * one opened from this PC (file:, ending .md or .markdown), or one a site serves as Markdown (said so
 * in its type, or plain text at an address ending .md). The text Firefox shows is read, rendered by tranduil-markdown.sys.mjs, and
 * put in its place. Search can edit and save the file there too; Tranduil only shows it.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

import { render, isMarkdown } from "chrome://browser/content/zen-styles/tranduil-markdown.sys.mjs";

/** The most text drawn: a larger file is left as text (Search's LocalText.largest). */
const LARGEST = 4000000;

// Reading mode's look (Reader.swift:18-80): a 38em column, 18 serif on 1.72, 30 semibold headings.
const SHEET = `
:root { color-scheme: light; --r-ground: #fff; --r-ink: #171717; --r-quiet: #a3a3a3; --r-aside: #555; --r-rule: #e8e8e8; --r-code: #f5f5f5; }
@media (prefers-color-scheme: dark) {
  :root { color-scheme: dark; --r-ground: #1c1c1c; --r-ink: #e0e0e0; --r-quiet: #8a8a8a; --r-aside: #a8a8a8; --r-rule: #333; --r-code: #2a2a2a; }
}
html, body { background: var(--r-ground) !important; margin: 0 !important; padding: 0 !important; }
#tranduil-reader { max-width: 38em; margin: 0 auto; padding: 72px 24px 160px; font: 400 18px/1.72 Georgia, "Times New Roman", serif; color: var(--r-ink); }
#tranduil-reader h1 { font: 600 30px/1.24 "Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif; margin: 0 0 8px; letter-spacing: -0.01em; }
#tranduil-reader .from { font: 400 12px/1 "Segoe UI", system-ui, sans-serif; color: var(--r-quiet); margin: 0 0 40px; text-transform: uppercase; letter-spacing: .06em; }
#tranduil-reader p { margin: 0 0 1.35em; }
#tranduil-reader img { max-width: 100%; height: auto; border-radius: 6px; margin: 1.6em 0; display: block; }
#tranduil-reader a { color: var(--r-ink); text-underline-offset: 3px; }
#tranduil-reader h2, #tranduil-reader h3 { font: 600 20px/1.3 "Segoe UI", system-ui, sans-serif; margin: 2em 0 .6em; }
#tranduil-reader h4, #tranduil-reader h5, #tranduil-reader h6 { font: 600 16px/1.4 "Segoe UI", system-ui, sans-serif; margin: 1.8em 0 .5em; }
#tranduil-reader pre, #tranduil-reader code { font-family: "Cascadia Mono", Consolas, monospace; font-size: 14px; }
#tranduil-reader pre { background: var(--r-code); padding: 14px; border-radius: 8px; overflow: auto; }
#tranduil-reader blockquote { margin: 1.6em 0; padding-left: 1.2em; border-left: 2px solid var(--r-rule); color: var(--r-aside); }
#tranduil-reader ul, #tranduil-reader ol { margin: 0 0 1.35em; padding-left: 1.4em; }
#tranduil-reader ul { list-style: disc outside; }
#tranduil-reader ol { list-style: decimal outside; }
#tranduil-reader li > ul { list-style-type: circle; }
#tranduil-reader :not(pre) > code { background: var(--r-code); padding: .1em .35em; border-radius: 4px; }
#tranduil-reader li { margin: .3em 0; }
#tranduil-reader li > ul, #tranduil-reader li > ol { margin-bottom: 0; }
#tranduil-reader hr { border: 0; border-top: 1px solid var(--r-rule); margin: 2.4em 0; }
#tranduil-reader .wide { overflow-x: auto; margin: 1.6em 0; }
#tranduil-reader table { border-collapse: collapse; font: 400 15px/1.5 "Segoe UI", system-ui, sans-serif; }
#tranduil-reader th, #tranduil-reader td { border-bottom: 1px solid var(--r-rule); padding: 8px 12px 8px 0; text-align: left; vertical-align: top; }
#tranduil-reader th { font-weight: 600; }
`;

export class TranduilMarkdownChild extends JSWindowActorChild {
  handleEvent(event) {
    if (event.type == "DOMContentLoaded") {
      this.show();
    }
  }

  show() {
    const doc = this.document;
    const win = this.contentWindow;
    let path = doc.location?.pathname ?? "";
    try {
      path = decodeURIComponent(path);
    } catch (e) {
      // Left as it came.
    }
    const protocol = doc.location?.protocol;
    if (!isMarkdown(protocol, doc.contentType, path) || !doc.body || doc.getElementById("tranduil-reader")) {
      return;
    }
    const text = doc.body.textContent ?? "";
    if (text.length > LARGEST) {
      return;
    }
    const web = protocol != "file:";
    const name = path.split("/").pop() || doc.location.hostname;
    const page = render(text, name, { web });
    try {
      win.windowUtils.loadSheetUsingURIString("data:text/css," + encodeURIComponent(SHEET), win.windowUtils.AUTHOR_SHEET);
    } catch (e) {
      return;
    }
    const root = doc.createElement("article");
    root.id = "tranduil-reader";
    // The renderer escapes every piece of the file's text; only its own tags are markup.
    root.innerHTML = page.html;
    const from = doc.createElement("p");
    from.className = "from";
    // Where it is from: the site, for a page from the web (Reader.swift's `from`); the file's name.
    from.textContent = web ? doc.location.hostname.replace(/^www\./, "") : name;
    root.firstElementChild?.localName == "h1" ? root.firstElementChild.after(from) : root.prepend(from);
    doc.body.replaceChildren(root);
    doc.title = page.title || name;
  }
}

/** The window side: nothing to do. */
export class TranduilMarkdownParent extends JSWindowActorParent {}

export const TranduilMarkdown = {
  register() {
    try {
      ChromeUtils.registerWindowActor("TranduilMarkdown", {
        parent: { esModuleURI: "chrome://browser/content/zen-styles/tranduil-markdown-child.sys.mjs" },
        child: {
          esModuleURI: "chrome://browser/content/zen-styles/tranduil-markdown-child.sys.mjs",
          events: { DOMContentLoaded: {} },
        },
        matches: ["file:///*", "http://*/*", "https://*/*"],
        messageManagerGroups: ["browsers"],
        safeForUntrustedWebProcess: true,
      });
    } catch (e) {
      // Registered already.
    }
  },
};
