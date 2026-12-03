<#
.SYNOPSIS
  Loopback-only server for the Blackbeard-CYD web flasher (PowerShell 7).
.DESCRIPTION
  ESP Web Tools needs a secure context (https or http://localhost) to use Web
  Serial — file:// won't work. This serves ONLY this flash/ folder on
  http://localhost:<Port>/ (127.0.0.1 only), including the .json manifest and
  the .bin firmware that the main serve.ps1 intentionally refuses.

  It is loopback-only and read-only. Do NOT tunnel or port-forward it. Flashing
  is a deliberate, wired, at-the-desk action; keep it on this machine.
.EXAMPLE
  pwsh ./serve-flasher.ps1       # then open http://localhost:8766/
#>
[CmdletBinding()] param([int] $Port = 8766)
$ErrorActionPreference = 'Stop'
$Root = [IO.Path]::GetFullPath((Split-Path -Parent $MyInvocation.MyCommand.Path))
$Types = @{
  '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'
  '.css'='text/css; charset=utf-8';   '.svg'='image/svg+xml'
  '.json'='application/json; charset=utf-8'; '.bin'='application/octet-stream'
}
$l = [Net.HttpListener]::new()
$l.Prefixes.Add("http://localhost:$Port/")
$l.Start()
"Blackbeard flasher serving $Root"
"  Open: http://localhost:$Port/   (loopback only - this PC)"
"  Desktop Chrome/Edge, plug in the CYD, click Connect & Flash. Ctrl+C to stop."

function Send($ctx,[int]$code,[byte[]]$body,[string]$type){
  $r=$ctx.Response; $r.StatusCode=$code; $r.ContentType=$type
  $r.Headers['X-Content-Type-Options']='nosniff'; $r.Headers['Cache-Control']='no-cache'
  $r.ContentLength64=$body.Length
  if($ctx.Request.HttpMethod -ne 'HEAD'){ $r.OutputStream.Write($body,0,$body.Length) }
  $r.Close()
}
try {
  while ($l.IsListening) {
    $ctx = $l.GetContext()
    try {
      if ($ctx.Request.HttpMethod -notin 'GET','HEAD') { Send $ctx 405 ([Text.Encoding]::UTF8.GetBytes('Method not allowed')) 'text/plain'; continue }
      $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
      if ($path -eq '/') { $path = '/index.html' }
      if ($path -match '(^|/)\.') { Send $ctx 404 ([Text.Encoding]::UTF8.GetBytes('Not found')) 'text/plain'; continue }
      $full = [IO.Path]::GetFullPath((Join-Path $Root $path.TrimStart('/')))
      if (-not $full.StartsWith($Root + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { Send $ctx 404 ([Text.Encoding]::UTF8.GetBytes('Not found')) 'text/plain'; continue }
      $ext = [IO.Path]::GetExtension($full).ToLowerInvariant()
      if (-not $Types.ContainsKey($ext) -or -not (Test-Path -LiteralPath $full -PathType Leaf)) { Send $ctx 404 ([Text.Encoding]::UTF8.GetBytes('Not found')) 'text/plain'; continue }
      Send $ctx 200 ([IO.File]::ReadAllBytes($full)) $Types[$ext]
      "{0} {1} {2}" -f (Get-Date -Format HH:mm:ss), $ctx.Request.HttpMethod, $path
    } catch { try { Send $ctx 500 ([Text.Encoding]::UTF8.GetBytes('Server error')) 'text/plain' } catch {} }
  }
} finally { $l.Stop(); $l.Close() }
