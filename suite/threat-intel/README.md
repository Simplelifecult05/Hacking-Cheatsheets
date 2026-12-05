# Marco · Threat Intel

Blackbeard's **defensive** module — the blue flames of regeneration. It keeps the
suite current with the exploits actually hitting the world, and tells you how to
**detect**, **isolate/contain**, and **defend** against each one.

> **Scope & boundary.** This module is reference + defense only. It ships **no
> exploit code and no PoCs**, and it is not an attack tool. The self-scan is
> strictly **read-only** — it changes nothing and runs only against the machine
> you point it at. Use it on systems you own or are authorized to assess.

## What's here

| File | What it does |
|---|---|
| `catalog.json` | The source of truth: dated entries (what it is → detect → isolate → mitigate → refs). Seed entries are curated and verifiable; `cisa-kev` / `nvd` entries are appended by `refresh.py`. |
| `refresh.py` | Pulls recent **CISA KEV** (actively-exploited) + **NVD** (recent critical) advisories, merges them into `catalog.json` (seed entries always preserved), and rebuilds the web console's `../web/data/threatintel.js`. |
| `selfscan.ps1` | Read-only exposure check of this machine, mapped to catalog IDs. Prints detect/isolate/mitigate guidance; `-Json` for machine output. |

The web console surfaces all of this in the **Marco · Threat Intel** tab
(`suite/web`), searchable and filterable by class/severity.

## Keep it current

```powershell
cd suite/threat-intel
python -I refresh.py                 # fetch (KEV + NVD) + merge + rebuild web data
python -I refresh.py --no-fetch      # rebuild web data from catalog.json only (offline)
python -I refresh.py --kev-limit 40 --nvd-days 30 --nvd-limit 40
```

- Sources: [CISA KEV](https://www.cisa.gov/known-exploited-vulnerabilities-catalog)
  and [NVD 2.0 API](https://nvd.nist.gov/developers/vulnerabilities).
- NVD is rate-limited without a key; set `NVD_API_KEY` for headroom. If NVD is
  unavailable the run still succeeds with KEV + seed.
- **Privacy:** sends only a generic `User-Agent`. Never sends account/user data.

### Schedule it (so it never goes stale)

A once-daily refresh keeps the catalog fresh. With Cloudroom:

```
room-cli loop   # create a daily Loop that runs: python -I suite/threat-intel/refresh.py
```

or a plain cron / Task Scheduler entry calling the same command, then commit the
updated `catalog.json` + `threatintel.js`.

## Run the self-scan

```powershell
cd suite/threat-intel
pwsh ./selfscan.ps1              # formatted report
pwsh ./selfscan.ps1 -Json > selfscan.json
```

Current checks: SMBv1 / EternalBlue (CVE-2017-0144), Log4Shell jars
(CVE-2021-44228), old OpenSSH (regreSSHion / Terrapin), old OpenSSL (Heartbleed
range), legacy TLS/SSL in SCHANNEL, and Defender real-time status. Add more by
extending the `Add-Finding` checks and the matching `catalog.json` entry.

For deeper Windows cleanup and hardening, pair this with the `windows-cyber-scan`
workflow.

## Adding a catalog entry by hand

Append to `entries` in `catalog.json` with: `id`, `title`, `class`
(`rce` / `crypto` / `supply-chain` / `info-leak` / `auth` / `llm`), `severity`
(`critical`/`high`/`medium`/`low`), `added` (ISO date), `affected`, `summary`,
`detect`, `isolate`, `mitigate`, `refs[]`, `source: "seed"`, and `scan` (a
self-scan check id or `null`). Then `python -I refresh.py --no-fetch` to rebuild
the web view.
