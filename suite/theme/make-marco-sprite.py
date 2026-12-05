#!/usr/bin/env python3
"""Generate a 32x32 'marco' (phoenix, blue-flame / defense) emblem for sprites.json.
Charset: . transparent  a accent  b accent2  w light  k dark  s shade  h highlight.
Symmetric: we draw the left half and mirror it. Prints rows; --write patches sprites.json."""
import math, json, sys, re
from pathlib import Path

N = 32
g = [['.'] * N for _ in range(N)]
CX = 15.5  # mirror axis between col 15 and 16


def put(x, y, c):
    xi, yi = int(round(x)), int(round(y))
    if 0 <= xi < N and 0 <= yi < N:
        g[yi][xi] = c


def disc(cx, cy, r, c):
    for y in range(N):
        for x in range(N):
            if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                g[y][x] = c


def stroke(x0, y0, x1, y1, w, c):
    steps = int(max(abs(x1 - x0), abs(y1 - y0)) * 3) + 1
    for i in range(steps + 1):
        t = i / steps
        x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
        rr = int(math.ceil(w))
        for dy in range(-rr, rr + 1):
            for dx in range(-rr, rr + 1):
                if dx * dx + dy * dy <= w * w:
                    put(x + dx, y + dy, c)


# ---- wings: layered feathers sweeping up and out from the shoulders ----
# outer wing (accent2 tips), mid + inner (accent), drawn left; mirrored later.
stroke(14, 13, 3.5, 5.5, 1.3, 'a')      # lower long feather
stroke(14, 12, 4.5, 3.0, 1.2, 'a')      # mid feather
stroke(14.5, 11, 7.0, 2.0, 1.1, 'b')    # upper feather (tip accent)
stroke(13.5, 14, 6.5, 9.5, 1.2, 'a')    # short inner feather
# bright leading edge along the top of the wing
stroke(14.5, 10.5, 7.5, 3.0, 0.6, 'h')

# ---- tail: three downward flame tongues ----
stroke(15.5, 21, 15.5, 31, 1.4, 'a')         # center tail
stroke(15.5, 22, 11.5, 30, 1.1, 'a')         # left tail (mirrored -> right)
stroke(15.5, 23, 13.5, 30.5, 0.6, 'h')       # center-left bright core

# ---- body ----
for y in range(N):
    for x in range(N):
        # teardrop body
        if (x - CX) ** 2 / 10 + (y - 15) ** 2 / 30 <= 1 and 9 <= y <= 23:
            g[y][x] = 'a'
# body inner glow
for y in range(N):
    for x in range(N):
        if (x - CX) ** 2 / 4.5 + (y - 15) ** 2 / 16 <= 1 and 10 <= y <= 21:
            g[y][x] = 'h'
for y in range(N):
    for x in range(N):
        if (x - CX) ** 2 / 1.6 + (y - 15) ** 2 / 9 <= 1:
            g[y][x] = 'w'

# ---- head + crest + beak ----
disc(CX, 8.5, 2.6, 'a')
disc(CX, 8.2, 1.5, 'w')
put(14, 8, 'k')          # eye (left); mirror makes the right
# crest flames above the head
stroke(15.5, 6, 15.5, 2.0, 0.7, 'a')
stroke(15.5, 5.5, 13.0, 2.5, 0.6, 'a')
put(15, 2, 'h'); put(16, 2, 'h')
# beak
put(14, 11, 'b'); put(15, 11, 'b')

# ---- mirror left half onto right for perfect symmetry ----
for y in range(N):
    for x in range(16):
        mx = 31 - x
        if g[y][x] != '.':
            g[y][mx] = g[y][x]
        elif g[y][mx] != '.':
            g[y][x] = g[y][mx]

rows = [''.join(r) for r in g]
for r in rows:
    print(r)
assert all(len(r) == N for r in rows) and len(rows) == N

if '--write' in sys.argv:
    sj = Path(__file__).resolve().parent / 'sprites.json'
    data = json.loads(sj.read_text(encoding='utf-8'))
    data['sprites']['marco'] = rows
    sj.write_text(json.dumps(data, indent=2), encoding='utf-8')
    print('\npatched', sj)
