/* Tranduil: what the window shows of a coding agent (tranduil-agents.sys.mjs), as Search's
 * AgentBanner.swift.
 *
 * When one connects, the question rises from the foot of the page, in the window it asked in only:
 * "“Claude Code” wants to use Tranduil", Let it see my open tabs, and Don't Allow All, Don't Allow,
 * Allow. Nothing takes the keys: Return never allows, and only a click of the mouse (or a pen or a
 * finger) answers; anything else is ignored. After that nothing over the page: the tab it works in
 * wears a dot on its icon while it works; a card at the foot of the column, and File › Stop Agent,
 * stop it while it is connected. Stop leaves its tabs where they are.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const { TranduilAgents, TranduilAgentActor } =
    ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-agents.sys.mjs");
  const { settled } = ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-agent-rules.sys.mjs");
  TranduilAgentActor.register();
  TranduilAgents.init();
  if (PrivateBrowsingUtils.isWindowPrivate(window)) {
    // A private window is never an agent's, nor asked in.
    return;
  }

  let question = null;
  let card = null;
  let tabsTicked = false;
  let alwaysTicked = false;

  /** A real press of a hand: a mouse, a pen or a finger, never a key or a made-up event; and on the
   *  question, not in its first half second, when a click already on its way would land on it. */
  function byHand(event) {
    const sources = [MouseEvent.MOZ_SOURCE_MOUSE, MouseEvent.MOZ_SOURCE_PEN, MouseEvent.MOZ_SOURCE_TOUCH];
    const onQuestion = question?.contains(event.target);
    return event.isTrusted && event.detail > 0 && sources.includes(event.mozInputSource) &&
      (!onQuestion || settled(question.shownAt, Date.now()));
  }

  function make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) {
      el.className = className;
    }
    if (text != null) {
      el.textContent = text;
    }
    return el;
  }

  /** A button only a hand presses: out of the keyboard's way. */
  function handButton(className, text, act, help) {
    const el = make("button", className, text);
    el.tabIndex = -1;
    if (help) {
      el.title = help;
    }
    el.addEventListener("mousedown", event => event.preventDefault());
    el.addEventListener("keydown", event => event.preventDefault(), true);
    el.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      if (byHand(event)) {
        act(event);
      }
    });
    return el;
  }

  function cursorMark() {
    const mark = make("span", "tranduil-agent-mark");
    mark.setAttribute("aria-hidden", "true");
    return mark;
  }

  /* ---------- the question ---------- */

  function drawQuestion() {
    const session = TranduilAgents.asking;
    const here = session && session.window == window;
    if (!here) {
      question?.remove();
      question = null;
      tabsTicked = false;
      alwaysTicked = false;
      return;
    }
    if (question?.session == session) {
      place();
      return;
    }
    question?.remove();
    tabsTicked = false;
    alwaysTicked = false;
    question = make("div", "tranduil-agent-question");
    question.session = session;
    question.shownAt = Date.now();
    question.setAttribute("role", "alertdialog");
    question.setAttribute("aria-label", `“${session.client}” wants to use Tranduil`);

    const head = make("div", "tranduil-agent-question-head");
    const words = make("div", "tranduil-agent-question-words");
    words.append(make("div", "tranduil-agent-question-title", `“${session.client}” wants to use Tranduil`),
      make("div", "tranduil-agent-question-detail",
        // AgentQuestion.detail: where it works, and what it never sees.
        "It works in this window, in tabs of its own while you watch, until you press Stop. " +
        "It never sees passwords, card numbers, private tabs or Settings."));
    head.append(cursorMark(), words);

    const box = make("div", "tranduil-agent-tick");
    box.setAttribute("role", "checkbox");
    box.setAttribute("aria-checked", "false");
    box.append(make("span", "tranduil-agent-tick-box"), make("span", null, "Let it see my open tabs"));
    box.addEventListener("click", event => {
      if (!byHand(event)) {
        return;
      }
      tabsTicked = !tabsTicked;
      box.setAttribute("aria-checked", String(tabsTicked));
    });

    // Offered only for a program its signature names (AgentTrust); otherwise, why not.
    let always;
    if (session.noAlways) {
      always = make("div", "tranduil-agent-question-why", `Can't be remembered: ${session.noAlways}.`);
    } else {
      always = make("div", "tranduil-agent-tick");
      always.setAttribute("role", "checkbox");
      always.setAttribute("aria-checked", "false");
      always.title = alwaysHelp(session);
      always.append(make("span", "tranduil-agent-tick-box"), make("span", null, `Always allow ${session.client}`));
      always.addEventListener("click", event => {
        if (!byHand(event)) {
          return;
        }
        alwaysTicked = !alwaysTicked;
        always.setAttribute("aria-checked", String(alwaysTicked));
      });
    }

    const row = make("div", "tranduil-agent-question-buttons");
    row.append(
      handButton("tranduil-agent-quiet", "Don't Allow All",
        () => TranduilAgents.answer(session, false, { all: true }),
        "Refuse this agent and every one waiting to ask, and take no new ones for a few seconds."),
      handButton("tranduil-agent-quiet", "Don't Allow", () => TranduilAgents.answer(session, false)),
      handButton("tranduil-agent-allow", "Allow",
        () => TranduilAgents.answer(session, true, { seesTabs: tabsTicked, always: alwaysTicked })),
    );
    question.append(head, box, always, row);
    document.body.append(question);
    place();
  }

  /** What ticking "Always allow" means, as Search's alwaysHelp. */
  function alwaysHelp(session) {
    const launcher = session.launcher;
    const name = String(launcher?.path ?? "").split(/[\\/]/).pop();
    return `Next time, if it is started by ${name}, signed by ${launcher?.signer}, and calls itself “${session.client}”, ` +
      "it is let in without asking, for 30 days at most and 7 after it was last used, seeing only its own tabs. " +
      "Stop shows as ever, and stopping it asks again next time. Forget it in Settings › About › Developer.";
  }

  /** At the foot of the page, in its middle. */
  function place() {
    if (!question) {
      return;
    }
    const rect = (gBrowser.selectedBrowser.closest(".browserStack") ?? gBrowser.selectedBrowser).getBoundingClientRect();
    question.style.left = `${Math.round(rect.left + rect.width / 2)}px`;
    question.style.top = `${Math.round(rect.bottom - 16)}px`;
  }

  /* ---------- the Stop card and the dots ---------- */

  function drawCard() {
    const mine = TranduilAgents.allowed.filter(s => s.window == window);
    if (!mine.length) {
      card?.remove();
      card = null;
      return;
    }
    const foot = document.getElementById("zen-sidebar-foot-buttons");
    if (!card && foot) {
      card = make("div");
      card.id = "tranduil-agents";
      foot.before(card);
    }
    card?.replaceChildren(...mine.map(session => {
      const row = make("div", "tranduil-agent-card");
      row.toggleAttribute("busy", session.busy);
      row.title = `${session.client} is using Tranduil. Stop disconnects it; its tabs stay.`;
      const name = make("span", "tranduil-agent-name", session.client);
      if (session.auto) {
        // Let in without asking: always said.
        const words = make("span", "tranduil-agent-words");
        words.append(name, make("span", "tranduil-agent-always", "Always allowed"));
        row.title = `${session.client} is using Tranduil, allowed automatically. Stop disconnects it; its tabs stay.`;
        row.append(cursorMark(), words, handButton("tranduil-agent-stop", "Stop", () => TranduilAgents.stop(session),
          "Disconnect it. Its tabs stay where they are."));
        return row;
      }
      row.append(cursorMark(), name, handButton("tranduil-agent-stop", "Stop", () => TranduilAgents.stop(session),
        "Disconnect it. Its tabs stay where they are."));
      return row;
    }));
  }

  function drawDots() {
    const live = new Set(TranduilAgents.allowed.map(s => String(s.id)));
    for (const tab of gBrowser.tabs) {
      if (tab.hasAttribute("tranduil-agent") && !live.has(tab.getAttribute("tranduil-agent"))) {
        tab.removeAttribute("tranduil-agent");
        tab.removeAttribute("tranduil-agent-busy");
      }
      const session = TranduilAgents.allowed.find(s => String(s.id) == tab.getAttribute("tranduil-agent"));
      if (session && !session.busy) {
        tab.removeAttribute("tranduil-agent-busy");
      }
    }
  }

  function draw() {
    drawQuestion();
    drawCard();
    drawDots();
  }


  /** For tranduil-menu.js: File › Stop Agent. */
  window.TranduilAgentsUI = {
    any: () => TranduilAgents.allowed.some(s => s.window == window),
    stopAll() {
      for (const session of TranduilAgents.allowed.filter(s => s.window == window)) {
        TranduilAgents.stop(session);
      }
    },
  };
  function start() {
    const observer = () => draw();
    Services.obs.addObserver(observer, "tranduil-agents-changed");
    window.addEventListener("unload", () => Services.obs.removeObserver(observer, "tranduil-agents-changed"), { once: true });
    window.addEventListener("resize", place);
    gBrowser.tabContainer.addEventListener("TabSelect", place);
    draw();
  }

  // gBrowser comes with the window's load.
  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
