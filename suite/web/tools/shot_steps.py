#!/usr/bin/env python3
"""Screenshot specific tour steps to verify spotlight alignment."""
import sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8787/"
steps = sys.argv[2] if len(sys.argv) > 2 else "3,4,8"
out = Path(sys.argv[3] if len(sys.argv) > 3 else "media")
out.mkdir(parents=True, exist_ok=True)

with sync_playwright() as p:
    b = p.chromium.launch(headless=True)
    for idx in [int(x) for x in steps.split(",")]:
        ctx = b.new_context(viewport={"width": 1366, "height": 768})
        pg = ctx.new_page()
        pg.goto(f"{URL}?tour=1&only={idx}&dur=99000", wait_until="networkidle")
        time.sleep(2.0)  # let view switch + ring settle
        png = out / f"step_{idx}.png"
        pg.screenshot(path=str(png))
        print("wrote", png)
        ctx.close()
    b.close()
