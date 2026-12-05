#!/usr/bin/env python3
"""
make_intro.py — render the cinematic Blackbeard intro and splice it onto the tour.

Pipeline (all local, no network, no paid AI):
  1. record tools/intro/intro.html via Playwright  -> webm
  2. transcode to a silent 1366x768 / 25fps mp4, trimmed to INTRO_LEN
  3. synth an ominous pirate sting (make_music.py) and mux it under the intro
  4. concat  intro.mp4 + <tour>  -> <out>   (re-encoded, uniform params)

Usage:
    python tools/make_intro.py \
        --tour media/blackbeard-tour.mp4 \
        --out  media/blackbeard-tour-intro.mp4
"""
import argparse, shutil, subprocess, sys, time
from pathlib import Path

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    sys.exit("Playwright missing: python -m pip install --user playwright "
             "&& python -m playwright install chromium")

HERE = Path(__file__).resolve().parent
WEB = HERE.parent
INTRO_HTML = HERE / "intro" / "intro.html"
INTRO_LEN = 8.2          # seconds of animation to keep
W, H, FPS = 1366, 768, 25

AP = argparse.ArgumentParser()
AP.add_argument("--tour", default=str(WEB / "media" / "blackbeard-tour.mp4"))
AP.add_argument("--out",  default=str(WEB / "media" / "blackbeard-tour-intro.mp4"))
AP.add_argument("--keep-intro", default=str(WEB / "media" / "blackbeard-intro.mp4"))
args = AP.parse_args()

ff = shutil.which("ffmpeg")
if not ff:
    sys.exit("ffmpeg not on PATH")

tmp = (WEB / "media" / "_introtmp")
tmp.mkdir(parents=True, exist_ok=True)

# 1. record the canvas animation ------------------------------------------------
print("1/4  recording intro animation ...")
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, args=["--autoplay-policy=no-user-gesture-required"])
    ctx = browser.new_context(
        viewport={"width": W, "height": H},
        record_video_dir=str(tmp),
        record_video_size={"width": W, "height": H},
        device_scale_factor=1,
    )
    page = ctx.new_page()
    page.goto(INTRO_HTML.as_uri())
    time.sleep(INTRO_LEN + 1.3)      # a little tail so the final fade is captured
    page.close(); ctx.close(); browser.close()

webms = sorted(tmp.glob("*.webm"), key=lambda f: f.stat().st_mtime)
if not webms:
    sys.exit("no intro webm produced")
raw = webms[-1]

# 2. silent mp4, trimmed & normalized ------------------------------------------
print("2/4  transcoding intro video ...")
silent = tmp / "intro_silent.mp4"
subprocess.run([ff, "-y", "-i", str(raw), "-t", str(INTRO_LEN),
                "-vf", f"scale={W}:{H},fps={FPS},format=yuv420p",
                "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "18",
                str(silent)], check=True)

# 3. ominous sting + mux -------------------------------------------------------
print("3/4  synthesizing score + muxing ...")
wav = tmp / "intro_theme.wav"
subprocess.run([sys.executable, str(HERE / "make_music.py"), str(wav), str(INTRO_LEN + 0.6)],
               check=True, cwd=str(WEB))
intro = Path(args.keep_intro)
subprocess.run([ff, "-y", "-i", str(silent), "-i", str(wav),
                "-filter:a", f"afade=t=in:st=0:d=0.8,afade=t=out:st={INTRO_LEN-1.2}:d=1.2",
                "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-ac", "1", "-ar", "44100",
                "-shortest", "-movflags", "+faststart", str(intro)], check=True)
print(f"     wrote {intro.name} ({intro.stat().st_size//1024} KB)")

# 4. concat intro + tour (re-encode so params are uniform) ---------------------
print("4/4  splicing intro onto the tour ...")
tour = Path(args.tour)
out = Path(args.out)
subprocess.run([ff, "-y", "-i", str(intro), "-i", str(tour),
                "-filter_complex",
                f"[0:v]scale={W}:{H},fps={FPS},setsar=1[v0];"
                f"[1:v]scale={W}:{H},fps={FPS},setsar=1[v1];"
                "[0:a]aformat=sample_rates=44100:channel_layouts=mono[a0];"
                "[1:a]aformat=sample_rates=44100:channel_layouts=mono[a1];"
                "[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][a]",
                "-map", "[v]", "-map", "[a]",
                "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart",
                str(out)], check=True)
print(f"     wrote {out.name} ({out.stat().st_size//1024} KB)")

# cleanup temp
for f in tmp.glob("*"):
    try: f.unlink()
    except OSError: pass
try: tmp.rmdir()
except OSError: pass
print("done.")
