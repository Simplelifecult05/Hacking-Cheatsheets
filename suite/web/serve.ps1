<#
.SYNOPSIS
  Loopback-only static server for the Blackbeard web console (PowerShell 7).
.DESCRIPTION
  Serves this web/ folder on http://localhost:<Port>/ (127.0.0.1 only),
  read-only, GET/HEAD only, with path-traversal protection. Does NOT serve
  firmware binaries (.bin) — the flasher has its own server for those.

  Binds to loopback only. To reach it from another device, expose the port
  through Cloudroom (`room-cli connect expose <Port>`); do not tunnel or
  port-forward it by any other means.
.EXAMPLE
  pwsh ./serve.ps1            # then open http://localhost:8787/
#>
[CmdletBinding()] param([int] $Port = 8787)
$ErrorActionPreference = 'Stop'
$Root = [IO.Path]::GetFullPath((Split-Path -Parent $MyInvocation.MyCommand.Path))
$Types = @{
  '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'
  '.css'='text/css; charset=utf-8';   '.svg'='image/svg+xml'
  '.json'='application/json; charset=utf-8'; '.png'='image/png'
  '.jpg'='image/jpeg'; '.webp'='image/webp'; '.ico'='image/x-icon'
}
$l = [Net.HttpListener]::new()
$l.Prefixes.Add("http://localhost:$Port/")
$l.Start()
"Blackbeard console serving $Root"
"  Open: http://localhost:$Port/   (loopback only)"
"  Ctrl+C to stop."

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
