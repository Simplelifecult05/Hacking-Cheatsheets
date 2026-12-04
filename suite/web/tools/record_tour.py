#!/usr/bin/env python3
"""
record_tour.py — record the Blackbeard console's guided tour to a video file.

Drives the real UI via Playwright (the page auto-plays ?tour=1), so the video
always matches the live app. Output is .webm (Playwright native); if ffmpeg is
on PATH it also writes an .mp4.

Usage:
    python tools/record_tour.py --url http://127.0.0.1:8787/ --out shots
"""
import argparse
import shutil
import subprocess
import sys
import time
from pathlib import Path

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    sys.exit("Playwright not installed. Run: python -m pip install --user playwright "
             "&& python -m playwright install chromium")

AP = argparse.ArgumentParser()
AP.add_argument("--url", default="http://127.0.0.1:8787/")
AP.add_argument("--out", default="media")
AP.add_argument("--dur", type=int, default=7000, help="ms per tour step")
AP.add_argument("--width", type=int, default=1366)
AP.add_argument("--height", type=int, default=768)
AP.add_argument("--steps", type=int, default=10)
AP.add_argument("--only", default="", help="comma step indices for a teaser, e.g. 0,1,6,7")
AP.add_argument("--name", default="blackbeard-tour", help="output file stem")
args = AP.parse_args()

outdir = Path(args.out).resolve()
viddir = outdir / "_vid"
viddir.mkdir(parents=True, exist_ok=True)

# total run = steps * dur + lead-in/out buffers
nsteps = len([x for x in args.only.split(",") if x.strip()]) if args.only else args.steps
run_s = (nsteps * args.dur) / 1000 + 3.5
url = args.url.rstrip("/") + f"/?tour=1&dur={args.dur}"
if args.only:
    url += f"&only={args.only}"

print(f"Recording {url}  (~{run_s:.0f}s, {args.width}x{args.height})")
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    ctx = browser.new_context(
        viewport={"width": args.width, "height": args.height},
        record_video_dir=str(viddir),
        record_video_size={"width": args.width, "height": args.height},
        device_scale_factor=1,
    )
    page = ctx.new_page()
    page.goto(url, wait_until="networkidle")
    time.sleep(run_s)
    page.close()
    ctx.close()
    browser.close()

webms = sorted(viddir.glob("*.webm"), key=lambda f: f.stat().st_mtime)
if not webms:
    sys.exit("No video produced.")
final_webm = outdir / (args.name + ".webm")
shutil.move(str(webms[-1]), str(final_webm))
for leftover in viddir.glob("*.webm"):
    leftover.unlink()
try:
    viddir.rmdir()
except OSError:
    pass
print(f"Wrote {final_webm} ({final_webm.stat().st_size // 1024} KB)")

ffmpeg = shutil.which("ffmpeg")
if ffmpeg:
    mp4 = outdir / (args.name + ".mp4")
    subprocess.run([ffmpeg, "-y", "-i", str(final_webm),
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
                    str(mp4)], check=False)
    if mp4.exists():
        print(f"Wrote {mp4} ({mp4.stat().st_size // 1024} KB)")
else:
    print("ffmpeg not on PATH — kept .webm only (plays in Chrome/Edge/VLC). "
          "Install ffmpeg to also get .mp4.")
