# 📁 dirsearch — Web Path Scanner Cheatsheet

> Fast, multithreaded web content/path discovery. Authorized targets only.

`dirsearch` brute-forces directories and files on a web server from a wordlist,
reporting status codes, sizes, and redirects. Think `ffuf`/`gobuster dir` with
batteries-included defaults and recursion.

## Install
```bash
pipx install dirsearch          # recommended
# or
git clone https://github.com/maurosoria/dirsearch && cd dirsearch && pip install -r requirements.txt
```

## Basic syntax
```bash
dirsearch -u https://target/
```
It uses a built-in wordlist and a sensible default extension set if you don't
specify them.

## Core options
| Flag | Meaning |
|---|---|
| `-u <url>` | Target URL (use `-l urls.txt` for a list) |
| `-e php,html,js,txt,json` | Extensions to append (`-e '*'` tries common set) |
| `-w <path>` | Custom wordlist (e.g. a SecLists path) |
| `-t 30` | Threads (default 25) |
| `-x 403,404` | Exclude these status codes from output |
| `-i 200,301` | Include only these codes |
| `-r` / `-R 3` | Recursive / recursion depth |
| `-f` | Force extensions on every word |
| `--random-agent` | Rotate User-Agent |
| `-H "Cookie: x=y"` | Add a header (repeatable) |
| `--proxy http://127.0.0.1:8080` | Route through Burp/ZAP |
| `-o out.txt --format plain` | Save results (plain/json/csv/html/xml) |

## Recipes
```bash
# Common quick sweep with excluded noise
dirsearch -u https://target/ -e php,html,js,txt,json -t 30 -x 403,404

# Use a SecLists wordlist, recursive 2 levels, through Burp
dirsearch -u https://target/ -w /usr/share/seclists/Discovery/Web-Content/raft-medium-directories.txt -R 2 --proxy http://127.0.0.1:8080

# Authenticated scan with a session cookie, save JSON
dirsearch -u https://target/app/ -H "Cookie: session=..." -o found.json --format json
```

## Tips
- Pair with **katana** (crawl) and **arjun** (param discovery) for full coverage.
- Start without `-r` to avoid request explosion; enable recursion only on
  interesting directories.
- `-x 404` alone often isn't enough — soft-404 apps return 200; watch response
  **size** to spot them.

> ⚠️ Active, noisy scanning. Only run against systems you own or have written
> permission to test. See also: `Wordlists/`, `Gobuster/`, `ffuf` in the builder.
