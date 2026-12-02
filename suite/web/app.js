/* Blackbeard — client-side app. No build step, no server. */
(function () {
  "use strict";
  const DATA = (window.CHEATSHEET_INDEX || { entries: [] });
  const entries = DATA.entries || [];
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, props = {}, kids = []) => {
    const n = Object.assign(document.createElement(tag), props);
    for (const k of [].concat(kids)) if (k) n.append(k);
    return n;
  };
  const esc = (s) => (s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ---------------- theme: sprites, ambiance, bursts ----------------
     Purely cosmetic. If theme.js is missing, everything still works. */
  const THEME = window.BB_THEME || { sections: {}, sprites: {}, size: 16 };
  const BASE = THEME.base || { text: "#e8edf3", dark: "#1a2230" };
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // 16x16 pixel grid -> SVG. Same-colour horizontal runs merge into one <rect> to keep the DOM tiny.
  function spriteSVG(name, section) {
    const rows = THEME.sprites[name]; if (!rows) return "";
    const t = section && THEME.sections[section];
    const color = (ch) => {
      if (ch === "w") return BASE.text;
      if (ch === "k") return BASE.dark;
      const key = { a: "accent", b: "accent2", s: "shade", h: "highlight" }[ch];
      if (t) return t[key];                                    // fixed colours (tabs, headers)
      return `var(--${key})`;                                  // follows the active section (logo)
    };
    let rects = "";
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length;) {
        const ch = row[x]; let run = 1;
        while (x + run < row.length && row[x + run] === ch) run++;
        if (ch !== ".") rects += `<rect x="${x}" y="${y}" width="${run}" height="1" style="fill:${color(ch)}"/>`;
        x += run;
      }
    });
    const n = THEME.size || 16;
    return `<svg viewBox="0 0 ${n} ${n}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${rects}</svg>`;
  }
  document.querySelectorAll(".sprite[data-sprite]").forEach((n) => { n.innerHTML = spriteSVG(n.dataset.sprite, n.dataset.section); });

  function applyTheme(v) {
    if (!THEME.sections[v]) return;
    document.body.dataset.theme = v;
    const s = document.querySelector(`#view-${v} .head-sprite`);
    if (s && !reduceMotion) {                 // villain "powers up" on entry
      s.classList.remove("power"); void s.offsetWidth; s.classList.add("power");
      setTimeout(() => s.classList.remove("power"), 650);
    }
  }

  // Signature click effect per villain. pointer-events:none + auto-removal = never blocks a click.
  let bursts = 0;
  document.addEventListener("pointerdown", (e) => {
    if (reduceMotion || bursts >= 6 || !e.target.closest("button, .btn, .chip, .card")) return;
    const b = document.createElement("span");
    b.className = "burst burst-" + (document.body.dataset.theme || "reference");
    b.style.left = e.clientX + "px"; b.style.top = e.clientY + "px";
    document.body.appendChild(b); bursts++;
    setTimeout(() => { b.remove(); bursts--; }, 800);
  }, { passive: true });

  /* ---------------- tabs ---------------- */
  function showView(v) {
    const b = document.querySelector(`#tabs button[data-view="${v}"]`); if (!b) return;
    document.querySelectorAll("#tabs button").forEach((x) => x.classList.toggle("active", x === b));
    document.querySelectorAll(".view").forEach((x) => x.classList.toggle("active", x.id === "view-" + v));
    applyTheme(v);
  }
  $("#tabs").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    showView(b.dataset.view);
    history.replaceState(null, "", "#" + b.dataset.view);
  });
  // Deep links: index.html#builder, #llm, #cyd
  window.addEventListener("hashchange", () => showView(location.hash.slice(1)));
  if (location.hash) showView(location.hash.slice(1));

  /* ---------------- copy (delegated) ---------------- */
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".copy"); if (!b) return;
    const label = b.dataset.label || (b.dataset.label = b.textContent);   // remember the real label once
    const t = THEME.sections[document.body.dataset.theme];
    const reset = (ms) => { clearTimeout(b._t); b._t = setTimeout(() => { b.textContent = label; b.classList.remove("done"); }, ms); };
    navigator.clipboard.writeText(b.dataset.copy).then(() => {
      b.textContent = (t ? t.laugh + "! " : "Copied ") + "✓"; b.classList.add("done"); reset(1200);
    }, () => { b.textContent = "Copy failed"; reset(1500); });
  });

  /* ---------------- reference ---------------- */
  const cats = [...new Set(entries.map((e) => e.category))].sort();
  let activeCat = "all", query = "";

  function renderChips() {
    const wrap = $("#chips"); wrap.innerHTML = "";
    ["all", ...cats].forEach((c) => {
      const chip = el("div", { className: "chip" + (c === activeCat ? " active" : "") , textContent: c === "all" ? "All" : c });
      chip.onclick = () => { activeCat = c; renderChips(); renderResults(); };
      wrap.append(chip);
    });
  }

  function match(e) {
    if (activeCat !== "all" && e.category !== activeCat) return false;
    if (!query) return true;
    const q = query.toLowerCase();
    return (e.title + " " + e.category + " " + e.search + " " + (e.snippets || []).join(" ").toLowerCase()).includes(q);
  }

  function renderResults() {
    const box = $("#results"), det = $("#detail");
    det.innerHTML = ""; box.style.display = "grid";
    const list = entries.filter(match).slice(0, 120);
    box.innerHTML = "";
    if (!list.length) { box.style.display = "block"; box.innerHTML = '<div class="empty">No matches.</div>'; return; }
    list.forEach((e) => {
      const card = el("div", { className: "card" });
      card.innerHTML =
        `<span class="count">${(e.snippets || []).length} cmds</span>` +
        `<div class="cat">${esc(e.category)}</div>` +
        `<h3>${esc(e.title)}</h3>` +
        `<p>${esc(e.preview)}</p>`;
      card.onclick = () => showDetail(e);
      box.append(card);
    });
  }

  function showDetail(e) {
    $("#results").style.display = "none";
    const det = $("#detail");
    let html = `<div class="detail">`;
    html += `<button class="back">← Back</button>`;
    html += `<div class="cat" style="color:var(--accent2);font-size:11px;text-transform:uppercase">${esc(e.category)}</div>`;
    html += `<h2>${esc(e.title)}</h2>`;
    html += `<div class="meta">${esc(e.path)} · <a class="link" href="../../${esc(e.path)}" target="_blank" rel="noopener">open source .md ↗</a></div>`;
    if (e.preview) html += `<p style="color:var(--dim)">${esc(e.preview)}</p>`;
    (e.snippets || []).forEach((s) => {
      html += `<div class="snip"><pre>${esc(s)}</pre><div class="bar"><button class="copy" data-copy="${esc(s)}">Copy</button></div></div>`;
    });
    if (!(e.snippets || []).length) html += `<p class="note">No command blocks in this sheet — open the source .md for the full write-up.</p>`;
    html += `</div>`;
    det.innerHTML = html;
    det.querySelector(".back").onclick = renderResults;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  $("#q").addEventListener("input", (e) => { query = e.target.value.trim(); renderResults(); });

  /* ---------------- command builder ---------------- */
  const TOOLS = [
    { id: "nmap", name: "Nmap", desc: "Host & service discovery",
      fields: [
        { k: "target", label: "Target (IP/CIDR/host)", def: "10.0.0.0/24" },
        { k: "scan", label: "Scan type", type: "select", opts: [["-sS", "SYN stealth"], ["-sT", "TCP connect"], ["-sn", "Ping sweep (no ports)"], ["-sU", "UDP"]], def: "-sS" },
        { k: "ports", label: "Ports", def: "--top-ports 1000" },
        { k: "sv", label: "Service/version detect", type: "check", flag: "-sV", def: true },
        { k: "os", label: "OS detection", type: "check", flag: "-O" },
        { k: "scripts", label: "Default scripts (-sC)", type: "check", flag: "-sC", def: true },
      ],
      build: (v) => `nmap ${v.scan} ${v.sv} ${v.os} ${v.scripts} ${v.ports} ${v.target}` },

    { id: "ffuf", name: "ffuf", desc: "Web fuzzing / content discovery",
      fields: [
        { k: "url", label: "URL (FUZZ marks the spot)", def: "https://target/FUZZ" },
        { k: "wordlist", label: "Wordlist path", def: "/usr/share/wordlists/dirb/common.txt" },
        { k: "mc", label: "Match codes", def: "200,204,301,302,307,401,403" },
        { k: "ext", label: "Extensions (optional)", def: "" },
      ],
      build: (v) => `ffuf -u ${v.url} -w ${v.wordlist} -mc ${v.mc}${v.ext ? ` -e ${v.ext}` : ""}` },

    { id: "gobuster", name: "Gobuster", desc: "Directory / DNS brute force",
      fields: [
        { k: "mode", label: "Mode", type: "select", opts: [["dir", "dir"], ["dns", "dns"], ["vhost", "vhost"]], def: "dir" },
        { k: "url", label: "URL / domain", def: "https://target" },
        { k: "wordlist", label: "Wordlist", def: "/usr/share/wordlists/dirbuster/directory-list-2.3-medium.txt" },
        { k: "threads", label: "Threads", def: "40" },
      ],
      build: (v) => `gobuster ${v.mode} -u ${v.url} -w ${v.wordlist} -t ${v.threads}` },

    { id: "nuclei", name: "Nuclei", desc: "Template-based vuln scanning",
      fields: [
        { k: "target", label: "Target URL", def: "https://target" },
        { k: "severity", label: "Severity", type: "select", opts: [["", "all"], ["low,medium,high,critical", "low→critical"], ["high,critical", "high+critical"]], def: "high,critical" },
        { k: "tags", label: "Tags (optional)", def: "" },
      ],
      build: (v) => `nuclei -u ${v.target}${v.severity ? ` -severity ${v.severity}` : ""}${v.tags ? ` -tags ${v.tags}` : ""}` },

    { id: "hashcat", name: "Hashcat", desc: "Password hash cracking",
      fields: [
        { k: "mode", label: "Hash mode (-m)", type: "select", opts: [["0", "0 · MD5"], ["100", "100 · SHA1"], ["1000", "1000 · NTLM"], ["1800", "1800 · sha512crypt"], ["22000", "22000 · WPA-PBKDF2"]], def: "1000" },
        { k: "hashfile", label: "Hash file", def: "hashes.txt" },
        { k: "attack", label: "Attack", type: "select", opts: [["-a 0", "0 · wordlist"], ["-a 3", "3 · brute/mask"]], def: "-a 0" },
        { k: "dict", label: "Wordlist / mask", def: "/usr/share/wordlists/rockyou.txt" },
      ],
      build: (v) => `hashcat ${v.attack} -m ${v.mode} ${v.hashfile} ${v.dict}` },

    { id: "hydra", name: "Hydra", desc: "Online credential testing",
      fields: [
        { k: "service", label: "Service", type: "select", opts: [["ssh", "ssh"], ["ftp", "ftp"], ["rdp", "rdp"], ["http-post-form", "http-post-form"]], def: "ssh" },
        { k: "target", label: "Target host", def: "10.0.0.5" },
        { k: "user", label: "User / -L userlist", def: "-l admin" },
        { k: "pass", label: "-P passlist", def: "-P /usr/share/wordlists/rockyou.txt" },
      ],
      build: (v) => `hydra ${v.user} ${v.pass} ${v.target} ${v.service}` },

    { id: "sqlmap", name: "SQLMap", desc: "SQL injection testing",
      fields: [
        { k: "url", label: "URL (with param)", def: "https://target/item?id=1" },
        { k: "level", label: "Level", type: "select", opts: [["1", "1"], ["3", "3"], ["5", "5"]], def: "1" },
        { k: "risk", label: "Risk", type: "select", opts: [["1", "1"], ["2", "2"], ["3", "3"]], def: "1" },
        { k: "batch", label: "Non-interactive (--batch)", type: "check", flag: "--batch", def: true },
        { k: "dbs", label: "Enumerate databases (--dbs)", type: "check", flag: "--dbs" },
      ],
      build: (v) => `sqlmap -u "${v.url}" --level ${v.level} --risk ${v.risk} ${v.batch} ${v.dbs}`.replace(/\s+/g, " ").trim() },
  ];

  let activeTool = TOOLS[0];
  function renderToolList() {
    const box = $("#toollist"); box.innerHTML = "";
    TOOLS.forEach((t) => {
      const b = el("button", { className: activeTool.id === t.id ? "active" : "" });
      b.innerHTML = `${t.name}<small>${t.desc}</small>`;
      b.onclick = () => { activeTool = t; renderToolList(); renderBuilder(); };
      box.append(b);
    });
  }

  function renderBuilder() {
    const form = $("#builderForm"); form.innerHTML = "";
    form.append(el("h2", { textContent: activeTool.name, style: "margin:0 0 2px" }));
    form.append(el("p", { textContent: activeTool.desc, style: "color:var(--dim);margin:0 0 14px" }));
    activeTool.fields.forEach((f) => {
      const field = el("div", { className: "field" });
      if (f.type === "check") {
        const row = el("div", { className: "checkrow" });
        const inp = el("input", { type: "checkbox", id: "f_" + f.k, checked: !!f.def });
        inp.dataset.flag = f.flag;
        inp.onchange = compute;
        row.append(inp, el("label", { htmlFor: "f_" + f.k, textContent: f.label, style: "margin:0" }));
        field.append(row);
      } else if (f.type === "select") {
        field.append(el("label", { textContent: f.label }));
        const sel = el("select", { id: "f_" + f.k }); sel.onchange = compute;
        f.opts.forEach(([val, lab]) => sel.append(el("option", { value: val, textContent: lab, selected: val === f.def })));
        field.append(sel);
      } else {
        field.append(el("label", { textContent: f.label }));
        field.append(el("input", { id: "f_" + f.k, value: f.def || "", oninput: compute }));
      }
      form.append(field);
    });
    compute();
  }

  function compute() {
    const v = {};
    activeTool.fields.forEach((f) => {
      const node = $("#f_" + f.k);
      if (!node) { v[f.k] = ""; return; }
      if (f.type === "check") v[f.k] = node.checked ? f.flag : "";
      else v[f.k] = node.value;
    });
    const cmd = activeTool.build(v).replace(/\s+/g, " ").trim();
    $("#builderOut").innerHTML =
      `<div class="snip"><pre>${esc(cmd)}</pre><div class="bar"><button class="copy" data-copy="${esc(cmd)}">Copy</button></div></div>` +
      `<p class="note">Review every flag before running. Confirm the target is in scope.</p>`;
  }

  /* ---------------- boot ---------------- */
  renderChips(); renderResults(); renderToolList(); renderBuilder();
  $(".brand .sub").textContent = entries.length + " cheatsheets · Yami Yami toolkit · authorized testing";
  document.querySelectorAll(".sheet-count").forEach((n) => (n.textContent = `all ${entries.length} cheatsheets`));
  $("#q").placeholder = `Search ${entries.length} cheatsheets — tools, commands, techniques…`;
})();
