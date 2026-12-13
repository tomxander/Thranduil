# Keyboard shortcuts

Tranduil follows Search's shortcuts with Ctrl for ⌘, except where Chromium keeps the key for
itself. Chromium refuses some keys to an extension; `tests/ext/tabs.test.js` pins the keys
Chromium actually grants, so a refusal shows up as a test failure, not a silent no-op.

| Feature | Search (Mac) | Tranduil | Why it differs |
|---|---|---|---|
| Hide elements… | ⇧⌘H | Ctrl+Shift+H | |
| Hidden on this site… | ⇧⌘U | Ctrl+Shift+U | |
| Reading mode | ⇧⌘R | Alt+R | Ctrl+Shift+R is Chromium's hard reload; Alt+Shift+R is refused to extensions |
| Search tabs | ⌘K | Alt+K | Ctrl+K is Chromium's "search with the address bar", refused to extensions |
| Darken this site / Pause darkening | ⇧⌘D / ⌥⇧⌘D | Right-click menu | Ctrl+Shift+D is Chromium's "bookmark all tabs" |
| Edit site style… | (none) | Right-click menu | |
| Capture… | (none) | Right-click menu, or `> capture` | |
| Address bar commands | Type in the address field | Type `>` and a space first | Chromium gives an extension only the text after its keyword |

Component extensions don't appear in `chrome://extensions/shortcuts`, so these keys can't be
changed yet. M3 can move them into the browser's own accelerator table.
