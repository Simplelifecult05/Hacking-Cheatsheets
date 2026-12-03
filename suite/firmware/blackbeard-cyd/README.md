# ☠️ Blackbeard-CYD firmware

A **cosmetic One-Piece reskin** of [ESP32-DIV](https://github.com/cifertech/ESP32-DIV)
by **CiferTech** — the open-source (MIT) multi-band wireless research toolkit that
the proprietary HaleHound-CYD was itself built on. We fork the *open* base, not the
closed binary.

> ⚠️ **Authorized use only.** This is a wireless/RF research toolkit for hardware you
> own and networks/devices you have **written permission** to test (labs, CTFs,
> blue-team). You are responsible for staying in scope and within the law.

## What we changed (and only this)
Purely cosmetic — **no functional changes, no new offensive capability**:
- **Palette** (`src/shared.h`): dark-purple base + gold accents (Yami Yami).
- **Default accent** (`src/SettingsStore.cpp`): preset 0 renamed Orange → **Gold**.
- **Boot splash + About** (`src/utils.cpp`, `src/ESP32-DIV.ino`): product name shown
  as **BLACKBEARD**, with "fork of ESP32-DIV by CiferTech" kept as the upstream credit.
- **Board** (`src/BoardConfig.h`): target set to `BOARD_CYD`.
- **Version** tag: `BB0.1 (DIV1.7.2)`.

Everything else — all radio/BLE/IR/RFID/GPS features, their in-firmware gating, and
all author attribution — is upstream and untouched.

## Attribution / license
ESP32-DIV is MIT © 2023 CiferTech — see [`LICENSE.ESP32-DIV`](LICENSE.ESP32-DIV),
preserved verbatim as the MIT license requires. Blackbeard's cosmetic changes are
offered under the same MIT terms. Original project:
<https://github.com/cifertech/ESP32-DIV>.

## Flash it (easiest)
Open [`../../web/flash/index.html`](../../web/flash/index.html) in desktop Chrome/Edge
and hit **Connect & Flash**. Until the reskinned bin is recompiled (below), that page
flashes the working upstream ESP32-DIV CYD build.

## Build the themed bin
Target: **CYD = ESP32-2432S028R** (classic ESP32, 240×320 ILI9341, XPT2046 touch).
TFT_eSPI must use the CYD pin map in [`User_Setup.cyd.h`](User_Setup.cyd.h).
Build with Arduino IDE (ESP32 core) or PlatformIO (`platformio.ini`), then re-export a
merged bin over `../../web/flash/firmware/`. See `platformio.ini` for the dependency set.
