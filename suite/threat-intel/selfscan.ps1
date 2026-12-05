<#
.SYNOPSIS
  Blackbeard self-scan (Marco · Threat Intel) — READ-ONLY defensive exposure check.

.DESCRIPTION
  Checks THIS machine (or one you own) for exposure to well-known, high-impact
  issues in the threat-intel catalog, and prints detect / isolate / mitigate
  guidance for anything it finds. It is strictly read-only: it never changes a
  setting, installs anything, disables a control, or touches the network target
  of anyone else. Run it only on systems you own or are authorized to assess.

  This FINDS and helps you ISOLATE/DEFEND. It is not an exploit and performs no
  attack. Pair it with the Windows hardening skill for cleanup.

.PARAMETER Json
  Emit machine-readable JSON instead of the formatted report.

.EXAMPLE
  pwsh ./selfscan.ps1
  pwsh ./selfscan.ps1 -Json > selfscan.json
#>
[CmdletBinding()] param([switch]$Json)
$ErrorActionPreference = 'SilentlyContinue'

$findings = [System.Collections.Generic.List[object]]::new()
function Add-Finding($id, $sev, $title, $detail, $fix) {
  $findings.Add([pscustomobject]@{ cve = $id; severity = $sev; title = $title; detail = $detail; mitigate = $fix })
}

# --- SMBv1 / EternalBlue (CVE-2017-0144) ------------------------------------
$smb1 = $false
$feat = Get-WindowsOptionalFeature -Online -FeatureName SMB1Protocol 2>$null
if ($feat -and $feat.State -eq 'Enabled') { $smb1 = $true }
$cfg = Get-SmbServerConfiguration 2>$null
if ($cfg -and $cfg.EnableSMB1Protocol) { $smb1 = $true }
if ($smb1) {
  Add-Finding 'CVE-2017-0144' 'critical' 'SMBv1 is enabled' `
    'Legacy SMBv1 is installed/enabled — the protocol behind WannaCry/NotPetya (EternalBlue).' `
    'Disable it: Disable-WindowsOptionalFeature -Online -FeatureName SMB1Protocol; and Set-SmbServerConfiguration -EnableSMB1Protocol $false. Block 445/tcp at the perimeter.'
}

# --- OpenSSH version / regreSSHion / Terrapin -------------------------------
$sshVer = (ssh -V 2>&1)
if ($sshVer -match 'OpenSSH[_ ]([0-9]+)\.([0-9]+)') {
  $maj = [int]$Matches[1]; $min = [int]$Matches[2]
  if (($maj -lt 9) -or ($maj -eq 9 -and $min -lt 6)) {
    Add-Finding 'CVE-2023-48795' 'medium' "OpenSSH $maj.$min predates the Terrapin fix" `
      "Found '$sshVer'. Versions < 9.6 lack the 'strict kex' countermeasure for the Terrapin transcript-truncation attack." `
      'Upgrade OpenSSH to 9.6+ on both ends; keep cipher/MAC lists current.'
  }
}

# --- OpenSSL version / Heartbleed etc. --------------------------------------
$sslVer = (openssl version 2>$null)
if ($sslVer) {
  if ($sslVer -match 'OpenSSL 1\.0\.1[a-f ]') {
    Add-Finding 'CVE-2014-0160' 'high' 'OpenSSL 1.0.1 (Heartbleed range)' `
      "Found '$sslVer' — within the Heartbleed-vulnerable 1.0.1-1.0.1f range." `
      'Upgrade OpenSSL, reissue/revoke certificates, and rotate secrets that touched TLS services.'
  } elseif ($sslVer -match 'OpenSSL ([01])\.') {
    Add-Finding 'CLASS-crypto-sha1' 'low' "OpenSSL is old ($sslVer)" `
      "Found '$sslVer'. End-of-life OpenSSL branches miss modern crypto fixes." `
      'Move to a supported OpenSSL 3.x branch.'
  }
}

# --- Legacy TLS/SSL protocols enabled in SCHANNEL ---------------------------
$proto = 'SSL 2.0','SSL 3.0','TLS 1.0','TLS 1.1'
$weak = @()
foreach ($p in $proto) {
  $k = "HKLM:\SYSTEM\CurrentControlSet\Control\SecurityProviders\SCHANNEL\Protocols\$p\Server"
  $v = (Get-ItemProperty -Path $k -Name Enabled 2>$null).Enabled
  # Absent default varies by OS; only flag when explicitly enabled (=1).
  if ($v -eq 1) { $weak += $p }
}
if ($weak.Count) {
  Add-Finding 'CLASS-crypto-sha1' 'medium' "Legacy TLS enabled: $($weak -join ', ')" `
    "SCHANNEL has deprecated protocol(s) explicitly enabled for Server: $($weak -join ', ')." `
    'Disable SSL2/SSL3/TLS1.0/1.1 in SCHANNEL and require TLS 1.2+ (ideally 1.3).'
}

# --- Log4j: look for vulnerable log4j-core jars (read-only file search) ------
$roots = @($env:USERPROFILE, 'C:\Program Files', 'C:\Program Files (x86)', $env:ProgramData) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -Unique
$jars = foreach ($r in $roots) { Get-ChildItem -Path $r -Recurse -Filter 'log4j-core-*.jar' -File -ErrorAction SilentlyContinue -Depth 6 }
foreach ($j in ($jars | Select-Object -First 25)) {
  if ($j.Name -match 'log4j-core-2\.([0-9]+)') {
    $m = [int]$Matches[1]
    if ($m -lt 17) {
      Add-Finding 'CVE-2021-44228' 'critical' "Vulnerable Log4j jar: $($j.Name)" `
        "Found $($j.FullName) — Log4j 2.x below 2.17 is affected by Log4Shell / follow-ups." `
        'Upgrade the app to Log4j 2.17.1+. Egress-filter outbound LDAP/RMI/DNS from the host as containment.'
    }
  }
}

# --- Microsoft Defender real-time protection (defensive posture) ------------
$mp = Get-MpComputerStatus 2>$null
if ($mp -and -not $mp.RealTimeProtectionEnabled) {
  Add-Finding 'DEFENSE' 'high' 'Microsoft Defender real-time protection is OFF' `
    'Real-time protection is disabled — a common post-compromise tampering sign.' `
    'Re-enable it (Set-MpPreference -DisableRealtimeMonitoring $false) and run the Windows security scan skill.'
}

# --- Report -----------------------------------------------------------------
if ($Json) {
  [pscustomobject]@{
    scanned   = (Get-Date).ToString('s')
    host      = $env:COMPUTERNAME
    findings  = $findings
    count     = $findings.Count
  } | ConvertTo-Json -Depth 6
  return
}

$order = @{ critical = 0; high = 1; medium = 2; low = 3 }
Write-Host ''
Write-Host '  Blackbeard self-scan — Marco (read-only, defensive)' -ForegroundColor Cyan
Write-Host ("  host: {0}   {1}" -f $env:COMPUTERNAME, (Get-Date)) -ForegroundColor DarkGray
Write-Host ''
if (-not $findings.Count) {
  Write-Host '  No exposure found for the checks in this scan. Keep patching and re-run after updates.' -ForegroundColor Green
} else {
  foreach ($f in ($findings | Sort-Object { $order[$_.severity] })) {
    $c = switch ($f.severity) { 'critical' {'Red'} 'high' {'Red'} 'medium' {'Yellow'} default {'DarkYellow'} }
    Write-Host ("  [{0}] {1}  ({2})" -f $f.severity.ToUpper(), $f.title, $f.cve) -ForegroundColor $c
    Write-Host ("      {0}" -f $f.detail) -ForegroundColor Gray
    Write-Host ("      fix: {0}" -f $f.mitigate) -ForegroundColor DarkGray
    Write-Host ''
  }
  Write-Host ("  {0} finding(s). This scan only FINDS and advises — it changes nothing." -f $findings.Count) -ForegroundColor Cyan
}
Write-Host '  Checks map to catalog IDs; see suite/threat-intel/catalog.json for full guidance.' -ForegroundColor DarkGray
Write-Host ''
