# 🧭 Resources & Payload Index

A map from the big community knowledge bases to the matching cheatsheets **already
in this repo**, plus where to go for the exhaustive upstream version. Authorized
testing & education only.

## Payloads — by vulnerability class
We mirror the practical payloads for each class locally (see `Payloads/`). For the
exhaustive, constantly-updated collections, go upstream to
**PayloadsAllTheThings** (`github.com/swisskyrepo/PayloadsAllTheThings`).

| Class | Local sheet | Builder tool |
|---|---|---|
| XSS | `Payloads/XSS.md` | **Dalfox** |
| SQL injection | `Payloads/SQLi.md` | **SQLMap** |
| SSTI | `Payloads/SSTI.md` | — |
| LFI / path traversal | `Payloads/LFI.md` | — |
| Command injection | `Payloads/Command-Injection.md` | — |
| NoSQL injection | `Payloads/NoSQL-Injection.md` | — |
| GraphQL | `Payloads/GraphQL-Injection.md` | — |
| Deserialization | `Payloads/Deserialization.md` | — |
| WebSocket | `Payloads/WebSocket-Attacks.md` | — |

## Methodology
Our `Attack-Methodology/`, `Bug-Bounty-Methodology/`, `AD-Attack-Methodology/`, and
`API-Security/` sheets cover the kill-chain and recon playbooks. For the deep
per-service/per-technique wiki, go upstream to **HackTricks**
(`book.hacktricks.wiki`). Use it as the reference; use these sheets as the checklist.

## Wordlists
`Wordlists/README.md` documents which list to reach for and the common install
paths. The canonical source is **SecLists**
(`github.com/danielmiessler/SecLists`), usually at `/usr/share/seclists/`:

| Need | SecLists path |
|---|---|
| Directories/files | `Discovery/Web-Content/raft-*-directories.txt`, `directory-list-2.3-medium.txt` |
| Common content | `Discovery/Web-Content/common.txt` |
| API endpoints | `Discovery/Web-Content/api/*` |
| Subdomains | `Discovery/DNS/subdomains-top1million-*.txt` |
| Usernames | `Usernames/top-usernames-shortlist.txt` |
| Passwords | `Passwords/Leaked-Databases/rockyou.txt`, `Common-Credentials/*` |
| Fuzzing / params | `Fuzzing/*`, `Discovery/Web-Content/burp-parameter-names.txt` |

Feed these paths straight into the **ffuf / gobuster / dirsearch / katana** builders.

## Curated link lists
For tooling and reading beyond this repo:
- **Awesome Hacking** — `github.com/Hack-with-Github/Awesome-Hacking`
- **Awesome Bug Bounty** — `github.com/djadmin/awesome-bug-bounty`

## Recon tool chain (all in the Command Builder)
`katana` (crawl) → `arjun` (find params) → `dirsearch`/`ffuf`/`gobuster` (content)
→ `nikto` (server issues) → `nuclei` (templated vulns) → `dalfox`/`sqlmap` (exploit
candidates). Each has a form in the **Caesar Clown** builder that emits the exact command.
