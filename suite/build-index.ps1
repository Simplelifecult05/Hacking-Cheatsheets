<#
.SYNOPSIS
  Scan the Hacking-Cheatsheets repo and emit suite/web/data/index.json,
  which powers the browser reference app's search.
.EXAMPLE
  pwsh ./build-index.ps1
#>
[CmdletBinding()] param()
$ErrorActionPreference = 'Stop'

$Here    = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $Here
$OutFile = Join-Path $Here 'web\data\index.json'

$skipDirs = @('.git','suite','node_modules','.github')

$entries = @()
Get-ChildItem -Path $RepoRoot -Recurse -Filter *.md -File | ForEach-Object {
  $rel = $_.FullName.Substring($RepoRoot.Length + 1).Replace('\','/')
  $top = ($rel -split '/')[0]
  if ($skipDirs -contains $top) { return }
  if ($_.Name -like '*.it.md') { return }   # skip Italian translations (duplicates)

  $raw = Get-Content -Raw $_.FullName
  if (-not $raw) { return }

  # Title = first markdown H1, else file/folder name.
  $title = $null
  $m = [regex]::Match($raw, '(?m)^\#\s+(.+?)\s*$')
  if ($m.Success) { $title = ($m.Groups[1].Value -replace '[^\w\s\-\/\.\+]','').Trim() }
  if (-not $title) { $title = $_.BaseName }

  # Category = top-level folder (or 'root' for repo-level docs).
  $category = if ($rel -match '/') { $top } else { 'root' }

  # Collect fenced code blocks as runnable command snippets.
  $snippets = @()
  foreach ($cm in [regex]::Matches($raw, '(?s)```[a-zA-Z0-9]*\r?\n(.*?)```')) {
    $code = $cm.Groups[1].Value.Trim()
    if ($code.Length -gt 0 -and $code.Length -lt 600) { $snippets += $code }
  }
  $snippets = $snippets | Select-Object -First 25

  # Plain-text preview for search (strip code + markdown noise).
  $text = $raw -replace '(?s)```.*?```',''            # code blocks
  $text = $text -replace '(?s)<!--.*?-->',''           # html comments
  $text = $text -replace '<[^>]+>',' '                 # html tags (badges, <p align>)
  $text = $text -replace '!\[[^\]]*\]\([^)]*\)',''     # markdown images
  $text = $text -replace '\[([^\]]*)\]\([^)]*\)','$1'  # links -> link text
  $text = $text -replace '[^\x00-\x7F]',' '            # emoji / box-drawing art
  $text = $text -replace '[#>*`|\-=_]',' '
  $text = ($text -replace '\s+',' ').Trim()
  $preview = $text.Substring(0, [Math]::Min(400, $text.Length))

  $entries += [pscustomobject]@{
    title    = $title
    category = $category
    path     = $rel
    preview  = $preview
    search   = ($text.Substring(0, [Math]::Min(2000, $text.Length))).ToLower()
    snippets = $snippets
  }
}

$entries = $entries | Sort-Object category, title
$payload = [pscustomobject]@{
  generated = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
  count     = $entries.Count
  entries   = $entries
}
$dir = Split-Path -Parent $OutFile
if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
$json = $payload | ConvertTo-Json -Depth 6
$json | Set-Content -Encoding utf8 $OutFile

# Also emit a JS global so the app opens from file:// with no server / CORS.
$jsFile = Join-Path $dir 'index.js'
"window.CHEATSHEET_INDEX = $json;" | Set-Content -Encoding utf8 $jsFile

"Indexed $($entries.Count) cheatsheets -> $OutFile (+ index.js)"
