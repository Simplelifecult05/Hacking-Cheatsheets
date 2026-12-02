# ⚡ Enel · CYD Flash — HaleHound-CYD

> *Goro Goro no Mi — El Thor. Call down the judgment and flash the board to life.*

Flash the **Cheap Yellow Display** (ESP32-2432S028 and friends) with
**[HaleHound-CYD](https://github.com/JesseCHale/HaleHound-CYD)**, a touch-driven
ESP32 security-research firmware (fork of ESP32-DIV).

> ⚠️ **Authorized / lab use only.** HaleHound bundles offensive radio modules
> (WiFi/BLE/SubGHz/NRF24/NFC). Transmitting on these is **illegal without
> authorization** in most jurisdictions. The firmware gates offensive modules
> behind a liability disclaimer and offers a passive **Blue Team** mode — use
> that unless you have explicit permission and a legal RF environment
> (e.g. a shielded lab).

---

## Smoothest path — official web flasher (no install)
1. Install the **CH340 USB-serial driver** (Windows/macOS; Linux has it built in).
2. Connect the CYD with a **data** USB cable (many cheap cables are charge-only).
3. Open **<https://flash.halehound.com>** in **Chrome or Edge** (needs Web Serial).
4. Select your board, click **Flash** (writes bootloader + partitions + app), then
   **power-cycle**.

## Local helper
```powershell
pwsh ./flash.ps1                 # detect COM port + toolchain, recommend a path
pwsh ./flash.ps1 -Bin .\halehound-merged.bin -Port COM5   # esptool, prebuilt bin
pwsh ./flash.ps1 -Source ..\HaleHound-CYD -Env esp32-cyd  # PlatformIO from source
```
The helper auto-detects your serial port and whether `python`/`esptool`/`pio`
are installed, then runs the best available path (or points you at the web
flasher if none are).

## Board targets
| Board | Env | Display |
|---|---|---|
| ESP32-2432S028 (common CYD) | `esp32-cyd` | ILI9341 240×320 |
| QDtech 3.5" | `esp32-e32r35t` | ST7796 320×480 |
| QDtech 2.8" | `esp32-e32r28t` | ILI9341 240×320 |
| NM-RF-Hat 2.8" | `esp32-cyd-hat` | ILI9341 240×320 |

All use an XPT2046 resistive touch controller.

## Build from source
Requires **Python 3.10–3.13** (3.14 needs a `platform.py` patch) and PlatformIO:
```powershell
python -m pip install platformio
git clone https://github.com/JesseCHale/HaleHound-CYD
cd HaleHound-CYD
pio run -e esp32-cyd --target upload
pio device monitor -b 115200
```

## Troubleshooting
- **No COM port / not detected:** install CH340 driver, try another cable/port.
- **Flash fails at connect:** hold **BOOT** while plugging in to force download mode.
- **Blank screen after flash:** wrong board env — match your panel (240×320 vs 320×480).
- **Web Serial missing:** use desktop Chrome/Edge, not Firefox/Safari.

## Optional external modules (per HaleHound docs)
CC1101 (SubGHz), NRF24L01+PA+LNA (2.4GHz), PN532 (NFC/RFID), GPS, MicroSD.
Ebyte PA modules need their **own 3.3V buck converter**, not the CYD regulator.
Pin maps differ between 2.8" and 3.5" boards — see the HaleHound README.
