<#
.SYNOPSIS
  Smooth flash helper for HaleHound-CYD on the Cheap Yellow Display (ESP32).
  Detects your USB serial port + toolchain and runs the best available path.

.DESCRIPTION
  Authorized / lab use only. HaleHound's offensive RF modules are legally
  restricted in most jurisdictions; the firmware gates them behind a disclaimer
  and offers a passive Blue Team mode. Only transmit where you are permitted.

  Paths, best -> fallback:
    1. esptool (if Python+esptool present)  -> flash a prebuilt merged .bin
    2. PlatformIO (if pio present)           -> build + upload from source
    3. Web flasher                           -> prints the URL + steps

.PARAMETER Bin
  Path to a prebuilt merged firmware .bin (for the esptool path).
.PARAMETER Port
  COM port (e.g. COM5). Auto-detected if omitted.
.PARAMETER Env
  PlatformIO board env for the source-build path (default esp32-cyd).
.PARAMETER Source
  Path to a HaleHound-CYD checkout for the PlatformIO path.
.EXAMPLE
  pwsh ./flash.ps1                       # detect everything, recommend a path
  pwsh ./flash.ps1 -Bin .\halehound.bin  # flash prebuilt binary via esptool
  pwsh ./flash.ps1 -Source ..\HaleHound-CYD -Env esp32-cyd
#>
[CmdletBinding()]
param(
  [string] $Bin,
  [string] $Port,
  [string] $Env = 'esp32-cyd',
  [string] $Source
)
$ErrorActionPreference = 'Stop'
function Say($m,$c='Gray'){ Write-Host $m -ForegroundColor $c }

Say "⚡ Enel · CYD Flash — El Thor. HaleHound-CYD flash helper (authorized/lab use only)." Yellow
Say ""

# ---- detect serial ports (CH340 shows as USB-SERIAL CH340) ----
$ports = @()
try { $ports = [System.IO.Ports.SerialPort]::GetPortNames() | Sort-Object } catch {}
if ($ports.Count) { Say ("Serial ports: " + ($ports -join ', ')) Cyan }
else { Say "No serial ports found. Plug the CYD in with a DATA cable and install the CH340 driver." Red }
if (-not $Port -and $ports.Count -eq 1) { $Port = $ports[0]; Say "Auto-selected $Port" DarkGray }

# Report CH340 presence (Windows).
try {
  $ch = Get-CimInstance Win32_PnPEntity -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -match 'CH340|CP210|USB-SERIAL|Silicon Labs' }
  if ($ch) { $ch | ForEach-Object { Say ("Detected: " + $_.Name) Green } }
  else { Say "No CH340/CP210 USB-serial device detected yet." DarkYellow }
} catch {}

# ---- detect toolchain ----
$hasPy  = [bool](Get-Command python  -ErrorAction SilentlyContinue) -and (python --version 2>$null)
$hasPio = [bool](Get-Command pio     -ErrorAction SilentlyContinue)
$hasEsp = $false
if ($hasPy) { try { python -m esptool version *> $null; $hasEsp = ($LASTEXITCODE -eq 0) } catch {} }

Say ""
Say ("Toolchain: python={0}  pio={1}  esptool={2}" -f [bool]$hasPy,$hasPio,$hasEsp) Cyan
Say ""

# ---- path 1: esptool + prebuilt bin ----
if ($Bin) {
  if (-not (Test-Path $Bin)) { throw "Bin not found: $Bin" }
  if (-not $hasEsp) { throw "esptool not available. Install Python, then: python -m pip install esptool" }
  if (-not $Port)   { throw "No COM port. Pass -Port COMx." }
  Say "Flashing $Bin to $Port via esptool..." Yellow
  python -m esptool --chip esp32 --port $Port --baud 921600 `
    --before default_reset --after hard_reset `
    write_flash -z 0x0 $Bin
  Say "Done. Power-cycle the board." Green
  return
}

# ---- path 2: PlatformIO from source ----
if ($Source) {
  if (-not $hasPio) { throw "PlatformIO not found. Install: python -m pip install platformio" }
  if (-not (Test-Path $Source)) { throw "Source path not found: $Source" }
  Push-Location $Source
  try {
    Say "Building + uploading env=$Env from $Source ..." Yellow
    if ($Port) { pio run -e $Env --target upload --upload-port $Port }
    else       { pio run -e $Env --target upload }
    Say "Flashed. Serial monitor: pio device monitor -b 115200" Green
  } finally { Pop-Location }
  return
}

# ---- path 3: recommend ----
Say "No -Bin or -Source given. Recommended path for you:" White
if ($hasEsp) {
  Say "  esptool is ready. Get a merged .bin from the HaleHound releases, then:" Green
  Say "    pwsh ./flash.ps1 -Bin <path-to>.bin -Port $([string]::IsNullOrEmpty($Port) ? 'COMx' : $Port)" Gray
} elseif ($hasPio) {
  Say "  PlatformIO is ready. Clone the repo and build from source:" Green
  Say "    git clone https://github.com/JesseCHale/HaleHound-CYD" Gray
  Say "    pwsh ./flash.ps1 -Source .\HaleHound-CYD -Env $Env" Gray
} else {
  Say "  No local flasher toolchain. Smoothest = official WEB FLASHER (Chrome/Edge):" Green
  Say "    https://flash.halehound.com" Cyan
  Say "  1) install CH340 driver  2) plug in CYD (data cable)  3) pick board, Flash, power-cycle" Gray
  Say ""
  Say "  To enable the local esptool path later: python -m pip install esptool" DarkGray
}
