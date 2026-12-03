# ☠️ BLACKBEARD — Security Suite

> *Yami Yami no Mi — the darkness that swallows every power into one.*

An easy-to-use console built on top of the **Hacking-Cheatsheets** repo. It turns
130 markdown cheatsheets into a searchable app, adds a **command builder**, an
**LLM prompt-injection test lab**, and a smooth **Cheap Yellow Display (CYD)**
firmware-flash workflow — each section named for the One Piece villain whose
power matches what it does.

> ⚠️ **Authorized use only.** Everything here is for security testing on systems
> you own or have **written permission** to test, CTFs, lab environments, and
> education. You are responsible for staying in scope and within the law.

---

## Modules

| Module | Villain | Power → why it fits | Runtime |
|---|---|---|---|
| **Reference** (`web/`) | **Katakuri** | Kenbunshoku foresight — *sees everything*; look up any command across 130 sheets | Browser only |
| **Command Builder** (`web/`) | **Caesar Clown** | Mad scientist — *forges custom weapons*; builds the exact `nmap`/`ffuf`/`hashcat`/… command | Browser only |
| **LLM Lab** (`llm-pentest/`) | **Doflamingo** | Ito Ito strings — *puppet-controls anyone*; prompt-injection/jailbreak probes that score a chatbot | PowerShell 7 (or Python) |
| **CYD Flash** (`web/flash/`, `firmware/`) | **Enel** | Goro Goro lightning — *El Thor*; one-click flashes **Blackbeard-CYD** (our MIT reskin of ESP32-DIV) onto an ESP32 CYD | Browser (Web Serial) |
| **Wireless** (`web/`) | **Scratchmen Apoo** | Oto Oto sound-waves; WiFi command builder (airodump/aireplay/wifite/hcxdumptool/kismet/bettercap), Pwnagotchi-style mascot, and a Kismet/Wigle wardriving-log viewer | Browser only |

---

## Quick start

### 1. Katakuri + Caesar Clown — Reference & Command Builder (no install)
Double-click **`web/index.html`** (Chrome/Edge). That's it. If search looks empty,
regenerate the index:

```powershell
pwsh ./build-index.ps1
```

### 2. Doflamingo — LLM prompt-injection lab (no install — PowerShell 7)
```powershell
cd llm-pentest
cp config.example.json config.json       # defaults to offline "echo" self-test
pwsh ./llm_probe.ps1 -Config config.json
```
Point it at a real chatbot by editing `config.json` (`mode:"openai"`, `base_url`,
`model`) and setting `$env:LLM_API_KEY`. See [`llm-pentest/README.md`](llm-pentest/README.md).

### 3. Enel — Flash a CYD (one click)
**Blackbeard-CYD** is our cosmetic One-Piece reskin of the open-source **ESP32-DIV**
(CiferTech, MIT) — the forkable framework HaleHound was built on. ESP Web Tools needs
a secure context, so serve the flasher on localhost:
```powershell
cd web/flash
pwsh ./serve-flasher.ps1     # http://localhost:8766/  (loopback only)
```
Open it in desktop **Chrome/Edge**, plug in the CYD, click **Connect & Flash**.
Firmware source + build notes: [`firmware/blackbeard-cyd/README.md`](firmware/blackbeard-cyd/README.md).

---

### Viewing the app
Safest: just **double-click `suite/web/index.html`** — no network at all.

**On a phone (offline, no server):** build the single-file bundle and copy it over:
```powershell
pwsh ./web/build-standalone.ps1   # -> suite/web/blackbeard.html (one file)
```
Transfer `blackbeard.html` to the phone (USB, email-to-self, cloud drive) and
open it. Everything — 130 cheatsheets, sprites, themes, the wardriving viewer —
is embedded; it never touches the network. Copy-to-clipboard falls back to a
manual select on browsers that block it over `file://`.

If you prefer a server, `serve.ps1` runs **loopback-only** (reachable only from
this PC, not the LAN or internet) and serves page files only:
```powershell
pwsh ./serve.ps1      # http://localhost:8765/   (CYD preview: /cyd)
```
**Do not tunnel or port-forward this port.** This is a security tool — keep it on
your own machine. To use it on another device, copy the static `suite/web`
folder there and open `index.html` locally.

## Theme
Each section has its own villain color, a pixel-art sprite, an ambient backdrop,
and a click effect. The copy button answers with the villain's laugh. Colors and
sprites live in [`theme/`](theme/README.md) and also export as an RGB565 header
for CYD firmware. All motion respects reduced-motion and never blocks a click.

## Design notes
- **Zero new dependencies.** The app is plain HTML/CSS/JS; the harness and
  helpers are PowerShell 7 (a portable Python harness ships alongside).
- The search index (`web/data/index.js`) is generated from the repo's `.md`
  files by `build-index.ps1` — re-run it whenever cheatsheets change.
- Keep it in scope. The command builder and LLM lab both surface an
  authorized-use banner by design.
