# 🎨 Blackbeard theme

One source of truth for every color and sprite, used by both the web app and
future CYD firmware.

| File | What it is | Edit it? |
|---|---|---|
| `themes.json` | Per-section villain, colors, click "laugh" | ✅ yes |
| `sprites.json` | 16×16 pixel-art emblems (power symbols, not character art) | ✅ yes |
| `build-theme.ps1` | Generates everything below and checks every sprite is a valid 16×16 grid | — |
| `../web/data/theme.css` | Per-section CSS variables | ❌ generated |
| `../web/data/theme.js` | Palettes + sprite grids for the browser | ❌ generated |
| `cyd/blackbeard_theme.h` | RGB565 palettes + indexed sprites for ESP32 | ❌ generated |

After editing either JSON file:
```powershell
pwsh ./build-theme.ps1
```

## Sections

| Section | Villain | Colour | Sprite | Ambiance | Click effect |
|---|---|---|---|---|---|
| Reference | Katakuri | crimson | third eye | foresight ripples | ring pulse |
| Builder | Caesar Clown | toxic green | gas flask | drifting gas clouds | gas puff |
| LLM Lab | Doflamingo | pink | puppet control | swaying strings | string snap |
| CYD Flash | Enel | electric yellow | lightning bolt | distant lightning | spark |

## Sprite format
Each pixel is one character: `.` transparent, `a` accent, `b` accent2,
`w` light, `k` dark. Colors come from the section, so one sprite recolors with
the theme. The skull logo follows whichever section is active.

## Performance and accessibility (web)
- Animations only use `transform`/`opacity`, which the browser renders cheaply.
- Every effect turns off when the OS asks for reduced motion.
- The ambient layer and click effects ignore clicks (`pointer-events:none`) and
  delete themselves, so they never block buttons or inputs.
- The Enel lightning is low-intensity and flickers twice every 7 seconds,
  well under the 3-flashes-per-second photosensitivity limit.
- If `theme.js` fails to load, the app still works, just without sprites.

## Using it on a CYD (ESP32 + TFT_eSPI)
The header holds sprites as palette indexes (256 bytes each, about 1.3 KB total),
so firmware can recolor per section exactly like the web app:

```cpp
#include <TFT_eSPI.h>
#include "blackbeard_theme.h"

TFT_eSPI tft;
void drawHeader(bb_section s) {
  tft.fillScreen(BB_BG);
  bb_draw_sprite(tft, bb_section_sprite[s], 8, 8, 3, s);   // 48x48 on screen
  tft.setTextColor(bb_palette[s][1], BB_BG);
  tft.drawString(bb_villain[s], 64, 16, 4);
}
```
`bb_draw_sprite` merges same-color runs into single `fillRect` calls, so a
sprite draws in a few dozen calls instead of 256.

> The web app itself does not run on a CYD. This header is for firmware you
> build. The board still runs HaleHound-CYD unless you flash your own.
