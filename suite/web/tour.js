/* Blackbeard guided tour. Self-contained, no deps. Drives the real UI so it
   doubles as the storyboard the tutorial video records (load ?tour=1 to auto-play).
   Query params: ?tour=1 (auto-start), &dur=6000 (ms per step), &loop=1. */
(function () {
  "use strict";
  var qs = new URLSearchParams(location.search);
  var STEP_MS = parseInt(qs.get("dur"), 10) || 6500;
  var AUTO = qs.has("tour") || location.hash === "#tour";
  var LOOP = qs.get("loop") === "1";

  // Each step: view to open, a CSS selector to spotlight (null = centered),
  // title, body lines, and a One-Piece flavor line.
  var STEPS = [
    { view: null, sel: null, title: "☠ Welcome aboard the Blackbeard console",
      body: ["An all-in-one, One-Piece-themed toolkit for <b>authorized</b> security testing, CTFs and blue-team work.",
             "Five crew members, five jobs. Let me show you the ship."],
      flav: "Yami Yami no Mi — the darkness that swallows everything." },
    { view: "reference", sel: "#q", title: "Katakuri · Reference",
      body: ["Search <b>every cheatsheet</b> in the repo at once — tools, commands, techniques.",
             "Type a tool name and lift the exact command you need."],
      flav: "Kenbunshoku foresight — see everything coming." },
    { view: "reference", sel: "#chips", title: "Filter by category",
      body: ["Narrow results with category chips — recon, web, wireless, cloud and more.",
             "Click any result to expand the full sheet."],
      flav: "Mochi Mochi no Mi — bend the search to your will." },
    { view: "builder", sel: "#toollist", title: "Caesar Clown · Command Builder",
      body: ["Pick a tool on the left — nmap, ffuf, nikto, katana, dalfox and friends."],
      flav: "The mad scientist's lab." },
    { view: "builder", sel: "#builderOut", title: "Forge the exact command",
      body: ["Fill in the form; Caesar assembles a copy-paste-ready command with the right flags.",
             "No memorizing syntax — just aim and fire (at systems you own)."],
      flav: "Gastille — mix the gas, light the fuse." },
    { view: "llm", sel: "#probeCats", title: "Doflamingo · LLM Lab",
      body: ["Prompt-injection &amp; jailbreak testing for chatbots, mapped to the <b>OWASP LLM Top 10</b>.",
             "It plants a secret canary token and flags any probe that leaks it."],
      flav: "Ito Ito no Mi — pull the strings and the puppet speaks." },
    { view: "llm", sel: ".snip", title: "Scan → graded report",
      body: ["One command fires the probe corpus and writes a <b>shareable HTML report</b>:",
             "risk grade A–F, per-category findings, and expert remediation. Great for CI."],
      flav: "A little bird told me… now dance." },
    { view: "cyd", sel: ".btnrow", title: "Enel · CYD Flash",
      body: ["One-click web flasher for the <b>Blackbeard-CYD</b> firmware on the Cheap Yellow Display.",
             "Desktop Chrome/Edge + USB writes bootloader, partitions and app together in ~1 min."],
      flav: "Goro Goro no Mi — call down the lightning. El Thor!" },
    { view: "wireless", sel: "#wToollist", title: "Scratchmen Apoo · Wireless",
      body: ["WiFi recon, handshake capture and a <b>wardrive log viewer</b> that maps Kismet/Wigle CSVs.",
             "Everything parses in your browser — nothing is uploaded."],
      flav: "Oto Oto no Mi — it all travels as waves." },
    { view: null, sel: null, title: "⚓ Fair winds",
      body: ["That's the crew. Everything here is for <b>authorized</b> testing and education only —",
             "your own gear, labs, CTFs, or targets you have written permission to assess."],
      flav: "Now go make some noise — legally." }
  ];

  // Optional subset for teasers: ?only=0,6,7 plays just those step indices.
  var PLAY = STEPS;
  var onlyParam = qs.get("only");
  if (onlyParam) {
    var pick = onlyParam.split(",").map(function (x) { return parseInt(x.trim(), 10); })
      .filter(function (x) { return x >= 0 && x < STEPS.length; });
    if (pick.length) PLAY = pick.map(function (x) { return STEPS[x]; });
  }

  var root, ring, card, dotsEl, i = 0, timer = null, paused = false;

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  function build() {
    root = el("div"); root.id = "bb-tour";
    ring = el("div"); ring.id = "bb-tour-ring";
    card = el("div"); card.id = "bb-tour-card";
    root.appendChild(ring); root.appendChild(card);
    document.body.appendChild(root);
    // pause auto-advance while interacting with the card
    card.addEventListener("mouseenter", function () { paused = true; });
    card.addEventListener("mouseleave", function () { if (root.classList.contains("on")) arm(); });
    window.addEventListener("resize", function () { if (root.classList.contains("on")) place(); });
    document.addEventListener("keydown", function (e) {
      if (!root.classList.contains("on")) return;
      if (e.key === "Escape") stop();
      else if (e.key === "ArrowRight") go(i + 1);
      else if (e.key === "ArrowLeft") go(i - 1);
    });
  }

  function showView(v) {
    var b = document.querySelector('#tabs button[data-view="' + v + '"]');
    if (b) b.click();
  }

  function place() {
    var s = PLAY[i], target = s.sel ? document.querySelector(s.sel) : null;
    if (!target) {
      ring.classList.add("center"); card.classList.add("center");
      return;
    }
    ring.classList.remove("center"); card.classList.remove("center");
    // Instant scroll (no smooth-scroll race); the ring's CSS transition still
    // glides it to the measured spot. Measure once layout has settled.
    target.scrollIntoView({ block: "center", behavior: "auto" });
    function measure() {
      var head = document.querySelector(".top");
      var headerH = head ? head.getBoundingClientRect().bottom : 0;
      var r = target.getBoundingClientRect(), pad = 8;
      // Never let the spotlight climb into the sticky header.
      var top0 = Math.max(headerH + 6, r.top - pad);
      var maxH = window.innerHeight - top0 - 6;
      var h = Math.min(r.height + pad * 2, maxH);
      // Cap a very tall target (e.g. the tool-list column) so the spotlight
      // reads as a focused region instead of a full-height bar.
      var cap = Math.min(maxH, Math.round(window.innerHeight * 0.52));
      if (h > cap) h = cap;
      var left = Math.max(6, r.left - pad);
      var w = Math.min(r.width + pad * 2, window.innerWidth - left - 6);
      ring.style.left = left + "px"; ring.style.top = top0 + "px";
      ring.style.width = w + "px"; ring.style.height = h + "px";
      // Caption card: prefer to the right of the ring, else below, else above.
      var cw = Math.min(360, window.innerWidth - 32), ch = card.offsetHeight || 200;
      var cx, cy;
      if (left + w + 16 + cw <= window.innerWidth - 12) {
        cx = left + w + 16;
        cy = Math.min(Math.max(headerH + 8, top0), window.innerHeight - ch - 10);
      } else if (top0 + h + 14 + ch <= window.innerHeight - 8) {
        cx = Math.min(left, window.innerWidth - cw - 12); cy = top0 + h + 14;
      } else {
        cx = Math.min(left, window.innerWidth - cw - 12);
        cy = Math.max(headerH + 8, top0 - ch - 14);
      }
      card.style.left = Math.max(12, cx) + "px"; card.style.top = cy + "px";
    }
    requestAnimationFrame(function () { requestAnimationFrame(measure); });
  }

  function render() {
    var s = PLAY[i];
    var dots = PLAY.map(function (_, k) { return '<i class="' + (k === i ? "on" : "") + '"></i>'; }).join("");
    var last = i === PLAY.length - 1;
    card.innerHTML =
      '<button class="skip" title="Close tour">✕</button>' +
      "<h4>" + s.title + "</h4>" +
      s.body.map(function (b) { return "<p>" + b + "</p>"; }).join("") +
      (s.flav ? '<p class="flav">' + s.flav + "</p>" : "") +
      '<div id="bb-tour-bar"><div id="bb-tour-dots">' + dots + "</div>" +
      (i > 0 ? '<button data-act="prev">Back</button>' : "") +
      '<button class="primary" data-act="next">' + (last ? "Finish" : "Next ▸") + "</button></div>";
    dotsEl = card.querySelector("#bb-tour-dots");
    card.querySelector(".skip").onclick = stop;
    card.querySelectorAll("[data-act]").forEach(function (btn) {
      btn.onclick = function () {
        var a = btn.getAttribute("data-act");
        if (a === "next") go(last ? PLAY.length : i + 1);
        else go(i - 1);
      };
    });
  }

  function arm() {
    clearTimeout(timer); paused = false;
    timer = setTimeout(function () { if (!paused) go(i + 1); }, STEP_MS);
  }

  function go(n) {
    if (n >= PLAY.length) { if (LOOP) { n = 0; } else { return stop(); } }
    if (n < 0) n = 0;
    i = n;
    var s = PLAY[i];
    if (s.view) showView(s.view);
    setTimeout(function () { render(); place(); arm(); }, s.view ? 180 : 0);
  }

  function start() {
    if (!root) build();
    root.classList.add("on");
    try { document.getElementById("fx")?.style && (document.getElementById("fx").style.pointerEvents = "none"); } catch (e) {}
    go(0);
  }

  function stop() {
    clearTimeout(timer);
    if (root) root.classList.remove("on");
    if (LOOP && AUTO) { /* stay stopped on manual close even if loop */ }
  }

  function addFab() {
    var f = el("button", null, '<span class="sk">☠</span> Take the tour');
    f.id = "bb-tour-fab"; f.title = "Guided walkthrough of the console";
    f.onclick = start;
    document.body.appendChild(f);
  }

  function init() {
    addFab();
    if (AUTO) setTimeout(start, 600);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  // expose for the video recorder / console
  window.BBTour = { start: start, stop: stop, go: go, steps: STEPS };
})();
