<#
.SYNOPSIS
  Tiny read-only web server for Blackbeard (PowerShell 7, no installs).
  LOOPBACK ONLY — reachable only from this PC, never the LAN or internet.
.DESCRIPTION
  Serves the repo folder on http://localhost:<Port>/ (127.0.0.1 only).
  Safety: GET/HEAD only; only page assets (.html .js .css .md .png .svg);
  refuses hidden paths (.git, .env, ...) and anything outside the repo.
  So configs (.json), scripts (.ps1) and secrets are never served.

  DO NOT expose this port through a tunnel/port-forward. This is a security
  tool; keep it on your own machine. To view it elsewhere, copy the static
  suite/web folder to that device and open index.html there instead.
.EXAMPLE
  pwsh ./serve.ps1              # http://localhost:8765/  (this PC only)
  pwsh ./serve.ps1 -Port 9000
#>
[CmdletBinding()] param([int] $Port = 8765)
$ErrorActionPreference = 'Stop'
$Root = [IO.Path]::GetFullPath((Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)))
$Types = @{
  '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8'
  '.md'='text/plain; charset=utf-8';  '.png'='image/png'; '.svg'='image/svg+xml'
}
$Routes = @{ '/' = '/suite/web/index.html'; '/cyd' = '/suite/theme/cyd-preview.html' }

$l = [Net.HttpListener]::new()
$l.Prefixes.Add("http://localhost:$Port/")
$l.Start()
"Blackbeard serving $Root"
"  App:         http://localhost:$Port/   (loopback only - this PC)"
"  CYD preview: http://localhost:$Port/cyd"
"Do NOT tunnel or port-forward this. Ctrl+C to stop."

function Send($ctx, [int]$code, [byte[]]$body, [string]$type) {
  $r = $ctx.Response
  $r.StatusCode = $code; $r.ContentType = $type
  $r.Headers['X-Content-Type-Options'] = 'nosniff'
  $r.Headers['Cache-Control'] = 'no-cache'
  $r.ContentLength64 = $body.Length
  if ($ctx.Request.HttpMethod -ne 'HEAD') { $r.OutputStream.Write($body, 0, $body.Length) }
  $r.Close()
}
# For HTML, pin relative links to the file's own folder so it works at any URL (/, deep path, behind a tunnel).
function Read-Html([string]$full, [string]$webPath) {
  $dir = ($webPath -replace '[^/]+$', '')
  $txt = [IO.File]::ReadAllText($full)
  if ($txt -notmatch '(?i)<base ') { $txt = $txt -replace '(?i)(<head[^>]*>)', "`$1`n<base href=`"$dir`">" }
  [Text.Encoding]::UTF8.GetBytes($txt)
}
$deny = { param($ctx, $code, $msg) Send $ctx $code ([Text.Encoding]::UTF8.GetBytes($msg)) 'text/plain; charset=utf-8' }

try {
  while ($l.IsListening) {
    $ctx = $l.GetContext()
    try {
      if ($ctx.Request.HttpMethod -notin 'GET','HEAD') { & $deny $ctx 405 'Method not allowed'; continue }
      $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
      $webPath = if ($Routes.ContainsKey($path)) { $Routes[$path] } else { $path }   # clean URL -> real file
      $path = $webPath
      if ($path -match '(^|/)\.') { & $deny $ctx 404 'Not found'; continue }          # hidden files/dirs
      $full = [IO.Path]::GetFullPath((Join-Path $Root $path.TrimStart('/')))
      if (-not $full.StartsWith($Root + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { & $deny $ctx 404 'Not found'; continue }
      $ext = [IO.Path]::GetExtension($full).ToLowerInvariant()
      if (-not $Types.ContainsKey($ext) -or -not (Test-Path -LiteralPath $full -PathType Leaf)) { & $deny $ctx 404 'Not found'; continue }
      $body = if ($ext -eq '.html') { Read-Html $full $webPath } else { [IO.File]::ReadAllBytes($full) }
      Send $ctx 200 $body $Types[$ext]
      "{0} {1} {2}" -f (Get-Date -Format HH:mm:ss), $ctx.Request.HttpMethod, $path
    } catch { try { & $deny $ctx 500 'Server error' } catch {} }
  }
} finally { $l.Stop(); $l.Close() }
