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
  // Works on https, localhost AND file:// (phones block navigator.clipboard off secure origins).
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise((res, rej) => {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:-1000px;opacity:0";
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
      let ok = false; try { ok = document.execCommand("copy"); } catch (_) {}
      ta.remove(); ok ? res() : rej();
    });
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".copy"); if (!b) return;
    const label = b.dataset.label || (b.dataset.label = b.textContent);   // remember the real label once
    const t = THEME.sections[document.body.dataset.theme];
    const reset = (ms) => { clearTimeout(b._t); b._t = setTimeout(() => { b.textContent = label; b.classList.remove("done"); }, ms); };
    copyText(b.dataset.copy).then(() => {
      b.textContent = (t ? t.laugh + "! " : "Copied ") + "✓"; b.classList.add("done"); reset(1200);
    }, () => { b.textContent = "Select & copy ✕"; reset(1800); });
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
    // The source-.md link only resolves when served from the repo, not in the offline standalone.
    const srcLink = location.protocol === "file:" ? "" : ` · <a class="link" href="../../${esc(e.path)}" target="_blank" rel="noopener">open source .md ↗</a>`;
    html += `<div class="meta">${esc(e.path)}${srcLink}</div>`;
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

    { id: "nikto", name: "Nikto", desc: "Web server vulnerability scan",
      fields: [
        { k: "host", label: "Target host / URL", def: "https://target" },
        { k: "port", label: "Port", def: "443" },
        { k: "ssl", label: "Force SSL (-ssl)", type: "check", flag: "-ssl", def: true },
        { k: "tuning", label: "Tuning classes (-Tuning, optional)", def: "" },
        { k: "out", label: "Output file (optional)", def: "" },
      ],
      build: (v) => `nikto -h ${v.host} -p ${v.port} ${v.ssl}${v.tuning ? ` -Tuning ${v.tuning}` : ""}${v.out ? ` -o ${v.out} -Format txt` : ""}`,
      note: "Noisy active scan — authorized targets only. -Tuning limits test classes, e.g. 1,2,3,9 (see the Nikto sheet)." },

    { id: "dirsearch", name: "dirsearch", desc: "Web content / path discovery",
      fields: [
        { k: "url", label: "Target URL", def: "https://target/" },
        { k: "ext", label: "Extensions (-e)", def: "php,html,js,txt,json" },
        { k: "wordlist", label: "Wordlist (-w, blank = built-in)", def: "" },
        { k: "threads", label: "Threads (-t)", def: "30" },
        { k: "exclude", label: "Exclude status (-x, optional)", def: "403,404" },
        { k: "recursive", label: "Recursive (-r)", type: "check", flag: "-r" },
      ],
      build: (v) => `dirsearch -u ${v.url} -e ${v.ext} -t ${v.threads}${v.wordlist ? ` -w ${v.wordlist}` : ""}${v.exclude ? ` -x ${v.exclude}` : ""} ${v.recursive}` },

    { id: "arjun", name: "Arjun", desc: "Hidden HTTP parameter discovery",
      fields: [
        { k: "url", label: "Target URL", def: "https://target/endpoint" },
        { k: "method", label: "Method (-m)", type: "select", opts: [["GET", "GET"], ["POST", "POST"], ["JSON", "JSON"], ["XML", "XML"]], def: "GET" },
        { k: "wordlist", label: "Wordlist (-w)", type: "select", opts: [["", "default (~26k)"], ["small", "small"], ["medium", "medium"], ["large", "large"]], def: "" },
        { k: "threads", label: "Threads (-t)", def: "10" },
        { k: "stable", label: "Stable mode (--stable)", type: "check", flag: "--stable" },
        { k: "out", label: "Output text (-oT, optional)", def: "" },
      ],
      build: (v) => `arjun -u ${v.url} -m ${v.method} -t ${v.threads}${v.wordlist ? ` -w ${v.wordlist}` : ""} ${v.stable}${v.out ? ` -oT ${v.out}` : ""}`,
      note: "Finds unlinked GET/POST/JSON/XML params. --stable slows to one thread with jitter for flaky targets." },

    { id: "katana", name: "Katana", desc: "Fast crawler / endpoint discovery",
      fields: [
        { k: "url", label: "Target URL (-u)", def: "https://target" },
        { k: "depth", label: "Crawl depth (-d)", def: "3" },
        { k: "conc", label: "Concurrency (-c)", def: "10" },
        { k: "jc", label: "Crawl JS endpoints (-jc)", type: "check", flag: "-jc", def: true },
        { k: "headless", label: "Headless browser (-headless)", type: "check", flag: "-headless" },
        { k: "kf", label: "Known files (-kf)", type: "select", opts: [["", "none"], ["all", "all"], ["robotstxt", "robots.txt"], ["sitemapxml", "sitemap.xml"]], def: "" },
        { k: "out", label: "Output file (-o, optional)", def: "" },
      ],
      build: (v) => `katana -u ${v.url} -d ${v.depth} -c ${v.conc} ${v.jc} ${v.headless}${v.kf ? ` -kf ${v.kf}` : ""}${v.out ? ` -o ${v.out}` : ""}`,
      note: "-headless renders JS-heavy apps (needs Chrome). Pipe output into Dalfox/Arjun to chain recon." },

    { id: "dalfox", name: "Dalfox", desc: "XSS scanning & param analysis",
      fields: [
        { k: "mode", label: "Input mode", type: "select", opts: [["url", "single URL"], ["file", "file of URLs"], ["pipe", "pipe (stdin)"]], def: "url" },
        { k: "target", label: "Target URL / file", def: "https://target/?q=1" },
        { k: "blind", label: "Blind XSS callback (-b, optional)", def: "" },
        { k: "workers", label: "Workers (--workers)", def: "100" },
        { k: "custom", label: "Custom payloads (--custom-payload, optional)", def: "" },
        { k: "deepdom", label: "Deep DOM XSS (--deep-domxss)", type: "check", flag: "--deep-domxss" },
        { k: "out", label: "Output file (-o, optional)", def: "" },
      ],
      build: (v) => `dalfox ${v.mode}${v.mode !== "pipe" ? ` ${v.target}` : ""} --workers ${v.workers}${v.blind ? ` -b ${v.blind}` : ""}${v.custom ? ` --custom-payload ${v.custom}` : ""} ${v.deepdom}${v.out ? ` -o ${v.out}` : ""}`,
      note: "XSS testing only on apps you're authorized to test. -b sends blind payloads to YOUR OWN callback host (e.g. interactsh/XSS Hunter)." },
  ];

  // Wireless tools (Scratchmen Apoo). Standard authorized-pentest tools; own network / lab only.
  const WIRELESS_TOOLS = [
    { id: "airodump", name: "airodump-ng", desc: "Scan & capture WiFi",
      fields: [
        { k: "iface", label: "Monitor interface", def: "wlan0mon" },
        { k: "ch", label: "Channel (optional)", def: "" },
        { k: "bssid", label: "Target BSSID (optional)", def: "" },
        { k: "write", label: "Write capture prefix", def: "capture" },
      ],
      build: (v) => `airodump-ng${v.ch ? ` -c ${v.ch}` : ""}${v.bssid ? ` --bssid ${v.bssid}` : ""}${v.write ? ` -w ${v.write}` : ""} ${v.iface}` },

    { id: "deauth", name: "aireplay-ng (deauth)", desc: "Deauth to force a handshake",
      fields: [
        { k: "count", label: "Deauth count (0 = continuous)", def: "5" },
        { k: "bssid", label: "AP BSSID", def: "AA:BB:CC:DD:EE:FF" },
        { k: "client", label: "Client MAC (blank = broadcast)", def: "" },
        { k: "iface", label: "Monitor interface", def: "wlan0mon" },
      ],
      build: (v) => `aireplay-ng --deauth ${v.count} -a ${v.bssid}${v.client ? ` -c ${v.client}` : ""} ${v.iface}`,
      note: "Deauth disconnects clients — only on a network you own or are explicitly authorized to test. Target a specific client rather than broadcast to limit impact." },

    { id: "wifite", name: "wifite", desc: "Automated WPA/WPS auditing",
      fields: [
        { k: "iface", label: "Interface", def: "wlan0" },
        { k: "kind", label: "Attack set", type: "select", opts: [["", "all"], ["--wpa", "WPA only"], ["--wps", "WPS only"], ["--pmkid", "PMKID only"]], def: "--wpa" },
        { k: "ch", label: "Channel (optional)", def: "" },
      ],
      build: (v) => `wifite -i ${v.iface}${v.kind ? ` ${v.kind}` : ""}${v.ch ? ` -c ${v.ch}` : ""}` },

    { id: "hcxdump", name: "hcxdumptool", desc: "Capture handshakes / PMKID",
      fields: [
        { k: "iface", label: "Interface", def: "wlan0" },
        { k: "out", label: "Output (.pcapng)", def: "capture.pcapng" },
      ],
      build: (v) => `hcxdumptool -i ${v.iface} -w ${v.out} --enable_status=1` },

    { id: "kismet", name: "kismet", desc: "Wardriving / passive recon",
      fields: [
        { k: "iface", label: "Capture source", def: "wlan0" },
        { k: "gps", label: "Use GPS (gpsd)", type: "check", flag: "--use-gpsd-gps", def: true },
      ],
      build: (v) => `kismet -c ${v.iface} ${v.gps}` },

    { id: "bettercap", name: "bettercap (wifi)", desc: "Recon & handshake capture",
      fields: [
        { k: "iface", label: "Interface", def: "wlan0" },
        { k: "handshakes", label: "Record handshakes", type: "check", flag: 'wifi.handshakes.aggregate true', def: true },
      ],
      build: (v) => `bettercap -iface ${v.iface} -eval "set ${v.handshakes || 'wifi.show'}; wifi.recon on"` },
  ];

  // Builder factory — powers both Caesar (general) and Apoo (wireless).
  function makeBuilder(tools, listSel, formSel, outSel, prefix) {
    let active = tools[0];
    const pid = (k) => prefix + "_" + k;
    function renderList() {
      const box = $(listSel); box.innerHTML = "";
      tools.forEach((t) => {
        const b = el("button", { className: active.id === t.id ? "active" : "" });
        b.innerHTML = `${esc(t.name)}<small>${esc(t.desc)}</small>`;
        b.onclick = () => { active = t; renderList(); renderForm(); };
        box.append(b);
      });
    }
    function renderForm() {
      const form = $(formSel); form.innerHTML = "";
      form.append(el("h2", { textContent: active.name, style: "margin:0 0 2px" }));
      form.append(el("p", { textContent: active.desc, style: "color:var(--dim);margin:0 0 14px" }));
      active.fields.forEach((f) => {
        const field = el("div", { className: "field" });
        if (f.type === "check") {
          const row = el("div", { className: "checkrow" });
          const inp = el("input", { type: "checkbox", id: pid(f.k), checked: !!f.def });
          inp.dataset.flag = f.flag; inp.onchange = compute;
          row.append(inp, el("label", { htmlFor: pid(f.k), textContent: f.label, style: "margin:0" }));
          field.append(row);
        } else if (f.type === "select") {
          field.append(el("label", { textContent: f.label }));
          const sel = el("select", { id: pid(f.k) }); sel.onchange = compute;
          f.opts.forEach(([val, lab]) => sel.append(el("option", { value: val, textContent: lab, selected: val === f.def })));
          field.append(sel);
        } else {
          field.append(el("label", { textContent: f.label }));
          field.append(el("input", { id: pid(f.k), value: f.def || "", oninput: compute }));
        }
        form.append(field);
      });
      compute();
    }
    function compute() {
      const v = {};
      active.fields.forEach((f) => {
        const node = document.getElementById(pid(f.k));
        if (!node) { v[f.k] = ""; return; }
        v[f.k] = f.type === "check" ? (node.checked ? f.flag : "") : node.value;
      });
      const cmd = active.build(v).replace(/\s+/g, " ").trim();
      $(outSel).innerHTML =
        `<div class="snip"><pre>${esc(cmd)}</pre><div class="bar"><button class="copy" data-copy="${esc(cmd)}">Copy</button></div></div>` +
        `<p class="note">${esc(active.note || "Review every flag before running. Confirm the target is in scope.")}</p>`;
    }
    return { render() { renderList(); renderForm(); } };
  }

  /* ---------------- Pwnagotchi-style mascot ---------------- */
  const MOODS = {
    hunt:   ["Sniffing the air...", "On the hunt.", "I hear packets nearby...", "Listening on all channels."],
    caught: ["Gotcha! Handshake bagged.", "Dohdohdoh! Another one.", "Captured! Nice.", "That's a keeper."],
    bored:  ["...nothing yet.", "Quiet out here.", "Spin up a scan?", "*taps foot*"],
    sleep:  ["zzz...", "Napping between scans.", "Wake me for a handshake.", "zZz"],
  };
  let mascotTimer = null;
  function setMood(mood) {
    const face = $("#mascotFace"), line = $("#mascotLine");
    if (!face) return;
    face.innerHTML = spriteSVG("mascot_" + mood, "wireless");
    const lines = MOODS[mood] || MOODS.bored;
    line.textContent = lines[Math.floor(Math.random() * lines.length)];
  }
  function initMascot() {
    if (!$("#mascotFace")) return;
    setMood("bored");
    if (reduceMotion) return;                       // static if motion is reduced
    const cycle = () => {
      const pool = ["hunt", "bored", "bored", "sleep", "hunt"];
      setMood(pool[Math.floor(Math.random() * pool.length)]);
    };
    mascotTimer = setInterval(cycle, 4200);
    // React to activity in the wireless section.
    $("#view-wireless").addEventListener("pointerdown", (e) => {
      if (e.target.closest(".copy")) setMood("caught");
      else if (e.target.closest("button, input, select")) setMood("hunt");
    });
  }

  /* ---------------- wardriving log viewer ---------------- */
  function parseCSV(text) {
    const rows = []; let row = [], cur = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; }
        else if (c === '"') q = false;
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(cur); cur = ""; }
      else if (c === "\n" || c === "\r") { if (cur !== "" || row.length) { row.push(cur); rows.push(row); row = []; cur = ""; } if (c === "\r" && text[i + 1] === "\n") i++; }
      else cur += c;
    }
    if (cur !== "" || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }
  function col(header, names) {
    const low = header.map((h) => h.trim().toLowerCase());
    for (const n of names) { const i = low.indexOf(n); if (i >= 0) return i; }
    for (let i = 0; i < low.length; i++) if (names.some((n) => low[i].includes(n))) return i;
    return -1;
  }
  function renderWardrive(text) {
    let rows = parseCSV(text).filter((r) => r.length > 1);
    if (rows.length && /wiglewifi/i.test(rows[0][0])) rows = rows.slice(1);   // Wigle pre-header line
    if (rows.length < 2) { $("#wardriveOut").innerHTML = `<p class="empty">Couldn't read any rows from that file.</p>`; return; }
    const header = rows[0], data = rows.slice(1);
    const ci = {
      ssid: col(header, ["ssid"]), mac: col(header, ["mac", "bssid"]),
      lat: col(header, ["currentlatitude", "lat"]), lon: col(header, ["currentlongitude", "lon", "lng"]),
      rssi: col(header, ["rssi", "signal", "bestlevel"]), auth: col(header, ["authmode", "encryption", "crypt", "security"]),
      ch: col(header, ["channel", "chan"]),
    };
    const get = (r, i) => (i >= 0 && i < r.length ? r[i].trim() : "");
    const nets = data.map((r) => ({
      ssid: get(r, ci.ssid) || "(hidden)", mac: get(r, ci.mac),
      lat: parseFloat(get(r, ci.lat)), lon: parseFloat(get(r, ci.lon)),
      rssi: parseFloat(get(r, ci.rssi)), auth: get(r, ci.auth), ch: get(r, ci.ch),
    })).filter((n) => n.mac || n.ssid !== "(hidden)");
    if (!nets.length) { $("#wardriveOut").innerHTML = `<p class="empty">No access points found. Expected columns like SSID, MAC, latitude, longitude, RSSI.</p>`; return; }

    const open = nets.filter((n) => /open|none|^\s*$/i.test(n.auth) && n.auth !== "").length;
    const wep = nets.filter((n) => /wep/i.test(n.auth)).length;
    const uniq = new Set(nets.map((n) => n.mac || n.ssid)).size;
    const chCount = {};
    nets.forEach((n) => { if (n.ch) chCount[n.ch] = (chCount[n.ch] || 0) + 1; });
    const geo = nets.filter((n) => isFinite(n.lat) && isFinite(n.lon) && (n.lat || n.lon));

    const stat = (n, l) => `<div class="stat"><b>${n}</b><span>${l}</span></div>`;
    let html = `<div class="stats">${stat(nets.length, "access points")}${stat(uniq, "unique")}` +
      `${stat(open, "open")}${stat(wep, "WEP")}${stat(geo.length, "geo-tagged")}</div>`;

    // channel histogram
    const chans = Object.keys(chCount).sort((a, b) => (+a) - (+b));
    if (chans.length) {
      const max = Math.max(...Object.values(chCount));
      html += `<h3>Channels</h3><div class="hist">` +
        chans.map((c) => `<div class="bar" title="ch ${esc(c)}: ${chCount[c]}"><i style="height:${Math.round(chCount[c] / max * 100)}%"></i><span>${esc(c)}</span></div>`).join("") +
        `</div>`;
    }
    html += geo.length ? `<h3>Map (${geo.length} geo-tagged)</h3><canvas id="wardriveMap" width="760" height="300"></canvas>` : "";
    html += `<p class="note">Open = ${open}, WEP = ${wep}. Harden or report open/WEP networks you own. Parsed locally — nothing leaves your device.</p>`;
    $("#wardriveOut").innerHTML = html;

    if (geo.length) drawMap(geo);
  }
  function drawMap(geo) {
    const cv = $("#wardriveMap"); if (!cv) return;
    const ctx = cv.getContext("2d");
    const lats = geo.map((g) => g.lat), lons = geo.map((g) => g.lon);
    const [la0, la1, lo0, lo1] = [Math.min(...lats), Math.max(...lats), Math.min(...lons), Math.max(...lons)];
    const pad = 16, W = cv.width, H = cv.height;
    const sx = (lo) => pad + (lo1 === lo0 ? W / 2 : (lo - lo0) / (lo1 - lo0) * (W - 2 * pad));
    const sy = (la) => H - pad - (la1 === la0 ? H / 2 : (la - la0) / (la1 - la0) * (H - 2 * pad));
    const css = getComputedStyle(document.body);
    const open = css.getPropertyValue("--accent2").trim() || "#6ff0ff";
    const sec = css.getPropertyValue("--dim").trim() || "#8a99ad";
    ctx.fillStyle = "#0a0e13"; ctx.fillRect(0, 0, W, H);
    geo.forEach((g) => {
      ctx.beginPath(); ctx.arc(sx(g.lon), sy(g.lat), 3, 0, 7);
      ctx.fillStyle = /open|none/i.test(g.auth) && g.auth ? open : sec;
      ctx.globalAlpha = 0.8; ctx.fill();
    });
    ctx.globalAlpha = 1;
  }
  const WARDRIVE_SAMPLE =
`WigleWifi-1.4,appRelease=2,model=sample,release=1,device=blackbeard,display=demo,board=demo,brand=demo
MAC,SSID,AuthMode,FirstSeen,Channel,RSSI,CurrentLatitude,CurrentLongitude,AltitudeMeters,AccuracyMeters,Type
AA:11:22:33:44:01,HomeNet,[WPA2-PSK-CCMP][ESS],2026-12-02 10:00:00,6,-48,47.6062,-122.3321,30,5,WIFI
AA:11:22:33:44:02,CoffeeShop,[OPEN][ESS],2026-12-02 10:01:00,11,-61,47.6065,-122.3318,31,5,WIFI
AA:11:22:33:44:03,Linksys,[WEP][ESS],2026-12-02 10:02:00,1,-72,47.6068,-122.3325,30,6,WIFI
AA:11:22:33:44:04,,[WPA2-PSK-CCMP][ESS],2026-12-02 10:03:00,6,-55,47.6071,-122.3319,29,5,WIFI
AA:11:22:33:44:05,Office5G,[WPA3-SAE][ESS],2026-12-02 10:04:00,36,-58,47.6060,-122.3330,30,5,WIFI
AA:11:22:33:44:06,GuestWiFi,[OPEN][ESS],2026-12-02 10:05:00,11,-67,47.6075,-122.3312,32,8,WIFI
AA:11:22:33:44:07,NETGEAR22,[WPA2-PSK-CCMP][ESS],2026-12-02 10:06:00,6,-70,47.6058,-122.3335,30,5,WIFI
AA:11:22:33:44:08,xfinitywifi,[OPEN][ESS],2026-12-02 10:07:00,1,-74,47.6080,-122.3308,33,9,WIFI
AA:11:22:33:44:09,TP-Link_8821,[WPA2-PSK-CCMP][ESS],2026-12-02 10:08:00,11,-63,47.6053,-122.3340,29,5,WIFI
AA:11:22:33:44:0A,Starlink,[WPA2-PSK-CCMP][ESS],2026-12-02 10:09:00,36,-59,47.6085,-122.3304,34,6,WIFI
AA:11:22:33:44:0B,OldRouter,[WEP][ESS],2026-12-02 10:10:00,1,-78,47.6050,-122.3345,28,7,WIFI
AA:11:22:33:44:0C,CafeFree,[OPEN][ESS],2026-12-02 10:11:00,6,-66,47.6090,-122.3300,35,8,WIFI`;

  function initWardrive() {
    const inp = $("#wardriveInput");
    const fail = (err) => { $("#wardriveOut").innerHTML = `<p class="empty">Parse error: ${esc(String(err))}</p>`; };
    const load = (text) => { try { renderWardrive(text); setMood("caught"); } catch (err) { fail(err); } };
    if (inp) inp.addEventListener("change", (e) => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => load(String(r.result));
      r.readAsText(f);
    });
    const samp = $("#wardriveSample");
    if (samp) samp.addEventListener("click", () => load(WARDRIVE_SAMPLE));
  }

  /* ---------------- boot ---------------- */
  renderChips(); renderResults();
  makeBuilder(TOOLS, "#toollist", "#builderForm", "#builderOut", "f").render();
  makeBuilder(WIRELESS_TOOLS, "#wToollist", "#wBuilderForm", "#wBuilderOut", "w").render();
  initMascot();
  initWardrive();
  $(".brand .sub").textContent = entries.length + " cheatsheets · Yami Yami toolkit · authorized testing";
  document.querySelectorAll(".sheet-count").forEach((n) => (n.textContent = `all ${entries.length} cheatsheets`));
  $("#q").placeholder = `Search ${entries.length} cheatsheets — tools, commands, techniques…`;
})();
