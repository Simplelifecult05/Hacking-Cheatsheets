#!/usr/bin/env python3
"""
refresh.py — keep Blackbeard's threat-intel catalog current (DEFENSIVE reference).

Pulls recent, authoritative advisories and merges them into catalog.json, then
regenerates the web console's data file (../web/data/threatintel.js).

Sources (public, no auth required):
  * CISA KEV  — Known Exploited Vulnerabilities catalog (actively-exploited CVEs)
  * NVD 2.0   — recent CRITICAL CVEs (best-effort; rate-limited without an API key)

Privacy: sends only a generic User-Agent. Never sends user/account data.
Safety:  reference data only. No exploit code, no PoCs, no targeting.

Usage:
    python -I refresh.py                 # fetch + merge + rebuild web data
    python -I refresh.py --no-fetch      # just rebuild web data from catalog.json
    python -I refresh.py --kev-limit 30 --nvd-days 14 --nvd-limit 30
    NVD_API_KEY=... python -I refresh.py # higher NVD rate limit
"""
import argparse, json, os, sys, urllib.request, urllib.error
from datetime import datetime, timezone, timedelta
from pathlib import Path

HERE = Path(__file__).resolve().parent
CATALOG = HERE / "catalog.json"
WEB_JS = HERE.parent / "web" / "data" / "threatintel.js"
UA = "Blackbeard-ThreatIntel/1.0 (+defensive-security-reference)"

KEV_URL = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json"
NVD_URL = "https://services.nvd.nist.gov/rest/json/cves/2.0"


def _get(url, headers=None, timeout=45):
    req = urllib.request.Request(url, headers={"User-Agent": UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def fetch_kev(limit):
    print(f"  CISA KEV: {KEV_URL}", file=sys.stderr)
    data = _get(KEV_URL)
    items = sorted(data.get("vulnerabilities", []), key=lambda v: v.get("dateAdded", ""), reverse=True)
    out = []
    for v in items[:limit]:
        cid = v.get("cveID")
        if not cid:
            continue
        ransom = v.get("knownRansomwareCampaignUse", "").lower() == "known"
        out.append({
            "id": cid,
            "title": (v.get("vulnerabilityName") or cid)[:120],
            "class": "kev",
            "severity": "critical" if ransom else "high",
            "added": v.get("dateAdded", ""),
            "affected": f"{v.get('vendorProject','')} {v.get('product','')}".strip(),
            "summary": (v.get("shortDescription") or "").strip()
                       + (" Known use in ransomware campaigns." if ransom else ""),
            "detect": "Inventory for the affected product/version; CISA KEV means this is being exploited in the wild — treat as urgent.",
            "isolate": "Reduce exposure of the affected service (firewall/segment/offline) until remediated.",
            "mitigate": (v.get("requiredAction") or "Apply the vendor's fix per the advisory.").strip()
                        + (f" Due by {v.get('dueDate')}." if v.get("dueDate") else ""),
            "refs": [u for u in [
                f"https://nvd.nist.gov/vuln/detail/{cid}",
                "https://www.cisa.gov/known-exploited-vulnerabilities-catalog",
            ] if u],
            "source": "cisa-kev",
            "scan": None,
        })
    print(f"    got {len(out)} entries", file=sys.stderr)
    return out


def fetch_nvd(days, limit):
    key = os.environ.get("NVD_API_KEY")
    end = datetime.now(timezone.utc)
    start = end - timedelta(days=min(days, 120))
    fmt = "%Y-%m-%dT%H:%M:%S.000"
    url = (f"{NVD_URL}?pubStartDate={start.strftime(fmt)}&pubEndDate={end.strftime(fmt)}"
           f"&cvssV3Severity=CRITICAL&resultsPerPage={min(limit,100)}")
    print(f"  NVD recent CRITICAL ({days}d): {url}", file=sys.stderr)
    try:
        data = _get(url, headers={"apiKey": key} if key else None)
    except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError) as e:
        print(f"    NVD fetch skipped ({e}). CISA KEV + seed still apply.", file=sys.stderr)
        return []
    out = []
    for item in data.get("vulnerabilities", [])[:limit]:
        c = item.get("cve", {})
        cid = c.get("id")
        if not cid:
            continue
        desc = next((d["value"] for d in c.get("descriptions", []) if d.get("lang") == "en"), "")
        refs = [r["url"] for r in c.get("references", [])][:4]
        out.append({
            "id": cid, "title": (desc[:80] + "…") if len(desc) > 80 else (desc or cid),
            "class": "nvd", "severity": "critical",
            "added": (c.get("published", "") or "")[:10],
            "affected": "See NVD configurations.", "summary": desc.strip(),
            "detect": "Check whether the affected product/version is present in your inventory/SBOM.",
            "isolate": "Limit exposure of the affected component until a fix is applied.",
            "mitigate": "Follow the vendor advisory linked below; apply the patched version.",
            "refs": [f"https://nvd.nist.gov/vuln/detail/{cid}"] + refs,
            "source": "nvd", "scan": None,
        })
    print(f"    got {len(out)} entries", file=sys.stderr)
    return out


def merge(catalog, fetched):
    """Seed/manual entries always win; fetched entries fill in the rest, newest first."""
    by_id = {e["id"]: e for e in catalog["entries"]}
    added = 0
    for e in fetched:
        if e["id"] in by_id:
            continue  # never clobber a curated/seed entry
        by_id[e["id"]] = e
        added += 1
    protected = {"seed"}
    entries = list(by_id.values())
    entries.sort(key=lambda e: (e.get("source") not in protected, e.get("added", "")), reverse=True)
    catalog["entries"] = entries
    return added


def build_js(catalog):
    WEB_JS.write_text(
        "/* Generated by suite/threat-intel/refresh.py from catalog.json — do not hand-edit. */\n"
        "window.BB_THREATINTEL = " + json.dumps(catalog, separators=(",", ":")) + ";\n",
        encoding="utf-8")
    print(f"  wrote {WEB_JS}  ({len(catalog['entries'])} entries)")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true",
                    help="dry run: fetch and report NEW advisories without writing any catalog/web file")
    ap.add_argument("--state-file", default=None,
                    help="with --check: a cursor file of already-reported IDs; only report unseen ones (and append them)")
    ap.add_argument("--no-fetch", action="store_true", help="rebuild web data from catalog.json only")
    ap.add_argument("--kev-limit", type=int, default=30)
    ap.add_argument("--nvd-days", type=int, default=14)
    ap.add_argument("--nvd-limit", type=int, default=25)
    args = ap.parse_args()

    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))

    if args.check:
        # Dry run: report what WOULD be added; touch nothing. Silent when nothing is new
        # (so a script-mode loop treats an empty run as a quiet tick).
        have = {e["id"] for e in catalog["entries"]}
        fetched = []
        try:
            fetched += fetch_kev(args.kev_limit)
        except Exception as e:  # noqa: BLE001
            print(f"  KEV fetch failed ({e}); continuing.", file=sys.stderr)
        fetched += fetch_nvd(args.nvd_days, args.nvd_limit)
        seen = set()
        statep = Path(args.state_file) if args.state_file else None
        if statep and statep.exists():
            seen = {ln.strip() for ln in statep.read_text(encoding="utf-8").splitlines() if ln.strip()}
        new = [e for e in fetched if e["id"] not in have and e["id"] not in seen]
        if not new:
            return
        if statep:  # remember what we're about to report so we don't repeat it
            statep.parent.mkdir(parents=True, exist_ok=True)
            with statep.open("a", encoding="utf-8") as fh:
                for e in new:
                    fh.write(e["id"] + "\n")
        new.sort(key=lambda e: (e["severity"] != "critical", e.get("added", "")), reverse=True)
        print(f"{len(new)} new advisory(ies) available to add to the Blackbeard catalog:")
        for e in new[:15]:
            print(f"  [{e['severity']}] {e['added']} {e['id']} ({e['source']}) — {e['title'][:90]}")
        if len(new) > 15:
            print(f"  …and {len(new) - 15} more.")
        print("\nRun `python -I refresh.py` to merge them and rebuild the console data.")
        return

    if not args.no_fetch:
        print("Fetching advisories …")
        fetched = []
        try:
            fetched += fetch_kev(args.kev_limit)
        except Exception as e:  # noqa: BLE001 — stay resilient; seed data must still build
            print(f"  KEV fetch failed ({e}); continuing.")
        fetched += fetch_nvd(args.nvd_days, args.nvd_limit)
        n = merge(catalog, fetched)
        catalog["generated"] = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        CATALOG.write_text(json.dumps(catalog, indent=2) + "\n", encoding="utf-8")
        print(f"  merged {n} new entries into {CATALOG.name} (seed entries preserved)")

    build_js(catalog)
    print("done.")


if __name__ == "__main__":
    main()
