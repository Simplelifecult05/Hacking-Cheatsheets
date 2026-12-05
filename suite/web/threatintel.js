/* Marco · Threat Intel — renders window.BB_THREATINTEL into #view-threatintel.
   Defensive reference only. No exploit code is shipped or generated here. */
(function () {
  "use strict";
  var DATA = window.BB_THREATINTEL || { entries: [], generated: "" };
  var list = document.getElementById("tiList");
  if (!list) return;
  var search = document.getElementById("tiSearch");
  var chips = document.getElementById("tiChips");
  var stats = document.getElementById("tiStats");

  var SEV_ORDER = { critical: 0, high: 1, medium: 2, low: 3 };
  var CLASS_LABEL = {
    all: "All", rce: "RCE", crypto: "Crypto / math", "supply-chain": "Supply chain",
    "info-leak": "Info leak", auth: "Auth", llm: "LLM", kev: "Exploited (KEV)", nvd: "Recent (NVD)"
  };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  var entries = (DATA.entries || []).slice().sort(function (a, b) {
    var s = (SEV_ORDER[a.severity] | 0) - (SEV_ORDER[b.severity] | 0);
    if (s) return s;
    return (b.added || "").localeCompare(a.added || "");
  });

  var classes = ["all"];
  entries.forEach(function (e) { if (classes.indexOf(e.class) < 0) classes.push(e.class); });

  var activeClass = "all", q = "";

  function matches(e) {
    if (activeClass !== "all" && e.class !== activeClass) return false;
    if (!q) return true;
    var hay = (e.id + " " + e.title + " " + e.class + " " + e.summary + " " + e.affected + " " +
      (e.source || "")).toLowerCase();
    return hay.indexOf(q) >= 0;
  }

  function ref(u) {
    if (u && u.charAt(0) === "#") return '<a href="' + esc(u) + '">Open ' + esc(u) + " tab →</a>";
    var host = u;
    try { host = new URL(u).hostname.replace(/^www\./, ""); } catch (_) {}
    return '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(host) + " ↗</a>";
  }

  function card(e) {
    var src = (e.source || "seed");
    var refs = (e.refs || []).map(ref).join("");
    return '<div class="ti-item" data-id="' + esc(e.id) + '">' +
      '<div class="ti-head">' +
        '<span class="sev sev-' + esc(e.severity) + '">' + esc(e.severity) + "</span>" +
        '<span class="ti-title">' + esc(e.title) + "</span>" +
        '<span class="ti-id">' + esc(e.id) + "</span>" +
        '<span class="ti-src src-' + esc(src) + '">' + esc(src) + "</span>" +
        '<span class="ti-chev">▸</span>' +
      "</div>" +
      '<div class="ti-body">' +
        '<div class="ti-meta"><b>Affected:</b> ' + esc(e.affected || "—") +
          "  ·  <b>Added:</b> " + esc(e.added || "—") + "  ·  <b>Class:</b> " + esc(e.class) + "</div>" +
        '<div class="ti-sum">' + esc(e.summary) + "</div>" +
        '<div class="ti-steps">' +
          '<div class="ti-step detect"><b>Detect</b><span>' + esc(e.detect) + "</span></div>" +
          '<div class="ti-step isolate"><b>Isolate</b><span>' + esc(e.isolate) + "</span></div>" +
          '<div class="ti-step mitigate"><b>Mitigate</b><span>' + esc(e.mitigate) + "</span></div>" +
        "</div>" +
        (refs ? '<div class="ti-refs">' + refs + "</div>" : "") +
      "</div></div>";
  }

  function render() {
    var shown = entries.filter(matches);
    list.innerHTML = shown.length
      ? shown.map(card).join("")
      : '<div class="ti-empty">No catalog entries match that filter.</div>';
    if (stats) {
      var crit = entries.filter(function (e) { return e.severity === "critical"; }).length;
      stats.innerHTML = "Showing <b>" + shown.length + "</b> of <b>" + entries.length +
        "</b> entries (" + crit + " critical) · catalog refreshed <b>" + esc(DATA.generated || "—") + "</b>";
    }
  }

  function renderChips() {
    if (!chips) return;
    chips.innerHTML = "";
    classes.forEach(function (c) {
      var n = (c === "all") ? entries.length : entries.filter(function (e) { return e.class === c; }).length;
      var el = document.createElement("div");
      el.className = "chip" + (c === activeClass ? " active" : "");
      el.textContent = (CLASS_LABEL[c] || c) + " (" + n + ")";
      el.onclick = function () { activeClass = c; renderChips(); render(); };
      chips.appendChild(el);
    });
  }

  // expand/collapse (delegated)
  list.addEventListener("click", function (ev) {
    var h = ev.target.closest(".ti-head"); if (!h) return;
    h.parentNode.classList.toggle("open");
  });

  if (search) search.addEventListener("input", function (e) { q = e.target.value.trim().toLowerCase(); render(); });

  renderChips();
  render();
})();
