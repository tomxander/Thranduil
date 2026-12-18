# Coding agents using Tranduil

As Search's Settings › About › Developer › "Let coding agents use Search" (AgentControl.swift,
AgentBanner.swift, `search-mcp`), made for Windows and Firefox.

## What it is

A coding agent on this PC (Claude Code, Codex) can ask to use the Tranduil you have open: it
browses in tabs of its own while you watch, and you can stop it at any time.

- Off until you turn on Settings › About › Developer › Let coding agents use Tranduil.
- The agent runs `tranduil-mcp` (at the root of this repository), an MCP server over stdio that
  passes its requests to Tranduil. Add it with `claude mcp add tranduil -- python C:\path\to\tranduil-mcp`.
- Each connection asks first: "“Claude Code” wants to use Tranduil", with Let it see my open tabs,
  Don't Allow All, Don't Allow and Allow, at the foot of the window. Only a mouse click answers.
- Allowed, it works in tabs of its own, opened at the end of the row and never selected for you.
  Its tab wears a dot while it works. A card at the foot of the column, and File › Stop Agent, stop
  it; its tabs stay.
- It can read your own tabs only if you ticked Let it see my open tabs, and never clicks or types in
  them. It never sees a private window.

## How it reaches Tranduil on Windows

Search listens on a Unix socket in its own folder and checks that the other end is the same user.
Firefox has no Unix sockets on Windows, so Tranduil listens on the loopback address only
(127.0.0.1, a port the system picks; never reachable from the network) and writes the port and a
fresh random secret to `%APPDATA%\Tranduil\Agent\<profile>.json`. That folder is the user's own:
Windows lets no other account read it. A connection whose first line doesn't carry the secret is
closed before anything is shown. So, as on the Mac, only programs running as you can ask.

No connection goes out. `docs/network.md` lists the listener.

## Limits, as Search's

- At most 16 connections at once; one question up at a time.
- After Don't Allow, Stop, or a question left unanswered, nobody new for 10 seconds.
- Asked nothing for 8 seconds, it shows as idle; for 5 minutes, it is let go.
- Addresses: http and https only, no name or password in them. A page in an agent's tab may go
  only to http, https, about:blank, blob and data, never Tranduil's own pages, a file, or another
  app's link.
- Keys: Enter, Tab, Escape, Backspace, Delete, arrows, Home, End, PageUp, PageDown, Space, or one
  character, after shift+ or alt+; ctrl+ only before a named key. Never Windows' key.
- Values of password, card and one-time-code fields never leave the page.
- Requests are paced to a person's speed.

## Also as Search's

- `run` does a whole task in one call: open, click, fill, press, wait, read, back, forward and
  scroll, each step checked and paced as its own tool would be, stopping at the first that fails
  (then it says which step, and gives the page's outline). An element is named by its handle
  (e12), by `css:selector`, or by the words it says. At most 40 steps.
- `screenshot` takes a picture of one of its own tabs. For the time of the picture, every
  password, card and one-time-code field, every frame, and every empty box that draws itself are
  made invisible in the page, then painted black as well; they are put back afterwards whatever
  happens. Never the person's tabs.
- An agent's tabs are never in your session: while a tab is an agent's, it isn't written to the
  session file and doesn't join your closed tabs. Once Stop gives a tab back, it is yours like any
  other, and saved.

## Not yet, unlike Search

- Always allow. Search remembers an agent by the code signature of the program that started it,
  kept where only Search can write. On Windows any program running as you can write any file you
  can, so this waits on a decision.
