# ☠ Blackbeard — Tutorial Video Kit

Three deliverables, one source of truth. The in-console **guided tour** is the
storyboard; the **video** is a recording of it; the **narration script** is timed
to match. Change the tour once and all three stay in sync.

---

## 1. In-console guided tour (live)

A self-running, Blackbeard-themed walkthrough built into the console.

- **Manual:** click the **☠ Take the tour** button (bottom-right) on any page.
- **Auto-play:** open with `?tour=1` → `http://localhost:8787/?tour=1`
- **Controls:** Next / Back, arrow keys, `Esc` to close, hover to pause auto-advance.
- **Tuning:** `?dur=6000` sets ms-per-step; `?loop=1` repeats (good for a kiosk/booth).

Files: `tour.js`, `tour.css` (also inlined into the offline `blackbeard.html` by
`build-standalone.ps1`).

## 2. The video

- **Full tour (with intro):** [`media/blackbeard-tour-intro.mp4`](media/blackbeard-tour-intro.mp4) — 1366×768, ~83s, H.264. This is the headline video: an 8s cinematic Jolly Roger title card + the full guided tour, ominous score throughout.
- **Cinematic intro only:** [`media/blackbeard-intro.mp4`](media/blackbeard-intro.mp4) — 8.2s storm + animated Jolly Roger + "BLACKBEARD" title reveal. Rebuild/splice with `python tools/make_intro.py` (pure canvas, no paid AI — see below).
- **Tour without intro:** [`media/blackbeard-tour.mp4`](media/blackbeard-tour.mp4) — ~75s, H.264 (source used by `make_intro.py`).
- **Teaser:** [`media/blackbeard-teaser.mp4`](media/blackbeard-teaser.mp4) — ~23s, the four highlight steps (Welcome, Katakuri, Doflamingo report, Enel flash).
- **Re-record anytime** (needs the local server running + Playwright):
  ```powershell
  # one-time setup:
  python -m pip install --user playwright ; python -m playwright install chromium
  # record (server must be serving the console, e.g. on :8787):
  python tools/record_tour.py --url http://127.0.0.1:8787/ --out media --dur 7000
  ```
  Writes `.webm` (native) and, if `ffmpeg` is on PATH, `.mp4`. Bump `--dur` for a
  slower pace; `--width/--height` for resolution (e.g. `1920 1080`).
- **Cinematic intro + splice** (no server, no paid AI — pure HTML-canvas storm +
  Jolly Roger, recorded with Playwright and scored with the local synth):
  ```powershell
  python tools/make_intro.py   # -> media/blackbeard-intro.mp4 + media/blackbeard-tour-intro.mp4
  ```
  Edit the animation in `tools/intro/intro.html`; re-run to re-render and re-splice.

## 3. Narration script (voiceover)

Timed to the default `--dur 7000` recording. Record over the muted video, or feed
to a TTS tool. Keep it calm and confident; the visuals do the work.

| Time | On screen | Voiceover |
|---|---|---|
| 0:00 | Welcome card | "Meet Blackbeard — an all-in-one, One-Piece-themed toolkit for *authorized* security testing, CTFs, and blue-team work. Five crew members, five jobs." |
| 0:07 | Katakuri · search box | "Katakuri is your reference deck. One search box covers every cheatsheet in the repo — tools, commands, techniques. Find it, and lift the exact command." |
| 0:14 | Category chips | "Filter by category — recon, web, wireless, cloud — and click any result to open the full sheet." |
| 0:21 | Caesar Clown · tool list | "Caesar Clown is the command builder. Pick a tool — nmap, ffuf, nikto, katana, dalfox and more." |
| 0:28 | Built command output | "Fill in the form and he forges a copy-paste-ready command with the right flags. No memorizing syntax." |
| 0:35 | Doflamingo · probe pills | "Doflamingo is the LLM lab — prompt-injection and jailbreak testing for chatbots, mapped to the OWASP LLM Top Ten." |
| 0:42 | Run-it snippet | "One command fires the probe corpus and writes a shareable HTML report: a risk grade A to F, per-category findings, and remediation. Drop it in CI." |
| 0:49 | Enel · flash buttons | "Enel flashes the Blackbeard-CYD firmware onto the Cheap Yellow Display — one click from the browser, no toolchain." |
| 0:56 | Apoo · wireless tools | "Scratchmen Apoo handles wireless — recon, handshake capture, and a wardrive log viewer that maps Kismet and Wigle files, all in your browser." |
| 1:03 | Closing card | "That's the crew. Everything here is for authorized testing and education only — your own gear, labs, CTFs, or targets you have written permission to assess. Now go make some noise — legally." |

### Shot list / storyboard notes
- Each row = one auto-advancing tour step; the spotlight + caption are already on screen, so no extra editing is required.
- For a **short teaser** (~20s): pick highlight steps by index with `--only` —
  ```powershell
  python tools/record_tour.py --only 0,1,6,7 --dur 4800 --name blackbeard-teaser
  ```
  (Step indices are the row order above, 0-based. `?only=0,1,6,7` also works live
  in the browser.)
- For **captions-only** (no voice): the tour cards already read as subtitles —
  publish the raw video as-is.
- The CYD *flashing in action* needs the hardware on camera; record that as a
  separate B-roll clip and cut it in after the Enel step.

> Authorized security testing & education only.
