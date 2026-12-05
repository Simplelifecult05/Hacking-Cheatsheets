#!/usr/bin/env python3
"""
make_music.py — synthesize an original ominous pirate-shanty loop (D minor).

Pure standard library (no numpy, no downloads, no third-party audio). Writes a
16-bit WAV. Drone + bass + bell melody over a i-VI-III-VII progression with a
soft kick and hats. Original composition — no copyright attached.

Usage: python tools/make_music.py [out.wav] [seconds]
"""
import sys, wave, math, array, random

SR = 44100
OUT = sys.argv[1] if len(sys.argv) > 1 else "media/pirate_theme.wav"
DUR = float(sys.argv[2]) if len(sys.argv) > 2 else 95.0
random.seed(7)

N = int(SR * DUR)
buf = array.array("d", bytes(8 * N))  # N zeros (float64)


def mf(n):  # midi -> hz
    return 440.0 * 2 ** ((n - 69) / 12.0)


TWO_PI = 2 * math.pi

# Continuous low drone (D2 + A2 fifth) for dread.
fd, fa = mf(38), mf(45)
for i in range(N):
    t = i / SR
    buf[i] += 0.055 * math.sin(TWO_PI * fd * t) + 0.028 * math.sin(TWO_PI * fa * t)


def add_tone(start, dur, midi, amp, harm=((1, 1.0), (2, 0.3), (3, 0.12)), tau=0.5):
    s0 = int(start * SR); ln = int(dur * SR)
    if s0 < 0 or s0 + ln > N:
        ln = max(0, N - s0)
    f = mf(midi)
    att = int(0.006 * SR); rel = int(0.03 * SR)
    for j in range(ln):
        t = j / SR
        env = math.exp(-t / tau)
        if j < att:
            env *= j / att
        if j > ln - rel:
            env *= (ln - j) / rel
        v = 0.0
        for h, ha in harm:
            v += ha * math.sin(TWO_PI * f * h * t)
        buf[s0 + j] += amp * env * v


def add_kick(start):
    s0 = int(start * SR); ln = int(0.18 * SR)
    if s0 + ln > N:
        return
    for j in range(ln):
        t = j / SR
        env = math.exp(-28 * t)
        f = 120 * math.exp(-26 * t) + 45
        buf[s0 + j] += 0.6 * env * math.sin(TWO_PI * f * t)


def add_hat(start, amp=0.045):
    s0 = int(start * SR); ln = int(0.05 * SR)
    if s0 + ln > N:
        return
    for j in range(ln):
        buf[s0 + j] += amp * math.exp(-70 * (j / SR)) * (random.random() * 2 - 1)


# i - VI - III - VII in D minor: Dm, Bb, F, C.  (root bass, 4-note bell melody)
CHORDS = [
    (38, [69, 74, 77, 76]),   # Dm : A4 D5 F5 E5
    (34, [74, 77, 74, 70]),   # Bb : D5 F5 D5 Bb4
    (41, [72, 69, 65, 69]),   # F  : C5 A4 F4 A4
    (36, [76, 72, 67, 71]),   # C  : E5 C5 G4 B4(leading)
]
TEMPO = 86.0
beat = 60.0 / TEMPO
bar = beat * 4
nbars = int(DUR / bar)
for b in range(nbars):
    t0 = b * bar
    root, mel = CHORDS[b % len(CHORDS)]
    add_tone(t0, bar * 0.98, root, 0.20, harm=((1, 1.0), (2, 0.5), (3, 0.22)), tau=1.6)      # bass
    add_tone(t0, bar * 0.98, root + 12, 0.07, tau=1.4)                                        # oct
    for q in range(4):
        add_tone(t0 + q * beat, beat * 0.95, mel[q], 0.16, tau=0.42)                          # melody
        add_hat(t0 + q * beat + beat * 0.5)                                                   # offbeat hat
    add_kick(t0); add_kick(t0 + 2 * beat)                                                      # beats 1 & 3

# normalize to 0.9 peak
peak = max(1e-6, max(abs(x) for x in buf))
g = 0.9 / peak
w = wave.open(OUT, "w")
w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
w.writeframes(array.array("h", (int(max(-1, min(1, x * g)) * 32767) for x in buf)).tobytes())
w.close()
print(f"Wrote {OUT}  ({DUR:.0f}s, {nbars} bars @ {TEMPO:.0f}bpm, D minor)")
