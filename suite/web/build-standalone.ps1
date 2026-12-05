<#
.SYNOPSIS
  Bundle the Blackbeard app into ONE self-contained file: blackbeard.html.
.DESCRIPTION
  Inlines styles.css, data/theme.css, data/index.js, data/theme.js and app.js
  into index.html so the result runs from a phone with no server, no network,
  and no separate files.

  JS payloads are embedded as Base64 in inert <script type=…/octet-stream>
  blocks and decoded+run at load. Base64 has no < or > characters, so cheatsheet
  data that itself contains <script>/</script> (XSS & payload sheets!) can never
  break HTML parsing. CSS is inlined directly.

  Re-run after changing the app or regenerating the index/theme:
    pwsh ./build-standalone.ps1
#>
[CmdletBinding()] param()
$ErrorActionPreference = 'Stop'
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$read = { param($p) [IO.File]::ReadAllText((Join-Path $Here $p)) }
function B64([string]$s) { [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($s)) }
function Css([string]$s) { if ($s -match '(?i)</style') { throw "CSS contains </style — cannot inline safely" } $s }

$html = & $read 'index.html'

# inert base64 payload block (browser ignores the type, so it runs nothing itself)
function Payload([string]$id, [string]$file) { "<script type=`"application/octet-stream`" id=`"$id`">" + (B64 (& $read $file)) + "</script>" }

$boot = @'
<script>
(function () {
  function dec(id) {
    var raw = atob((document.getElementById(id).textContent || "").replace(/\s+/g, ""));
    var bytes = Uint8Array.from(raw, function (c) { return c.charCodeAt(0); });
    return new TextDecoder("utf-8").decode(bytes);
  }
  try {
    (0, eval)(dec("bb-index"));   // window.CHEATSHEET_INDEX
    (0, eval)(dec("bb-theme"));   // window.BB_THEME
    (0, eval)(dec("bb-app"));     // the app IIFE
    (0, eval)(dec("bb-tour"));    // guided tour overlay
    (0, eval)(dec("bb-ti-data")); // window.BB_THREATINTEL
    (0, eval)(dec("bb-ti"));      // threat-intel renderer
  } catch (e) {
    document.body.innerHTML = '<p style="color:#eee;font-family:sans-serif;padding:24px">' +
      'Blackbeard failed to start: ' + (e && e.message ? e.message : e) + '</p>';
  }
})();
</script>
'@

$repl = [ordered]@{
  '<link rel="stylesheet" href="styles.css">'      = "<style>`n$(Css (& $read 'styles.css'))`n</style>"
  '<link rel="stylesheet" href="data/theme.css">'  = "<style>`n$(Css (& $read 'data/theme.css'))`n</style>"
  '<link rel="stylesheet" href="tour.css">'        = "<style>`n$(Css (& $read 'tour.css'))`n</style>"
  '<link rel="stylesheet" href="threatintel.css">' = "<style>`n$(Css (& $read 'threatintel.css'))`n</style>"
  '<script src="data/index.js"></script>'          = (Payload 'bb-index' 'data/index.js')
  '<script src="data/theme.js"></script>'          = (Payload 'bb-theme' 'data/theme.js')
  '<script src="app.js"></script>'                 = (Payload 'bb-app' 'app.js') + "`n" + $boot
  '<script src="tour.js"></script>'                = (Payload 'bb-tour' 'tour.js')
  '<script src="data/threatintel.js"></script>'    = (Payload 'bb-ti-data' 'data/threatintel.js')
  '<script src="threatintel.js"></script>'         = (Payload 'bb-ti' 'threatintel.js')
}
foreach ($k in $repl.Keys) {
  $n = ([regex]::Matches($html, [regex]::Escape($k))).Count
  if ($n -ne 1) { throw "Expected exactly 1 of: $k (found $n). Did index.html change?" }
  $html = $html.Replace($k, $repl[$k])
}

$banner = "<!-- Blackbeard - self-contained offline build (suite/web/build-standalone.ps1). No network, no server. For authorized security testing & education. -->`n"
$html = $html -replace '(?i)(<!doctype html>\s*)', "`$1$banner"

$out = Join-Path $Here 'blackbeard.html'
[IO.File]::WriteAllText($out, $html, [Text.UTF8Encoding]::new($false))
$kb = [math]::Round((Get-Item $out).Length / 1KB)
"Built $out ($kb KB) - one offline file."
# Only executable markup now is our own <script> blocks + the boot loader; data is inert base64.
if ($html -match '(?i)(src|href)="(?!https?:|#|data:)') { "NOTE: a relative src/href remains in markup (check it is inside base64, not live)." }
else { "No live external references remain." }
