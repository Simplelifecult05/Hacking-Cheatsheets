<#
.SYNOPSIS
  Draw the 32x32 Blackbeard emblems from simple shapes and write sprites.json.
.DESCRIPTION
  Original power-symbol pixel art (not character likenesses). Shapes are
  rasterised at pixel centres, so curves come out clean. You can hand-edit
  sprites.json afterwards; re-running this script overwrites it.
  Palette keys: . transparent  a accent  b accent2  w light  k dark
                s shade (dark accent)  h highlight (light accent)
.EXAMPLE
  pwsh ./draw-sprites.ps1; pwsh ./build-theme.ps1
#>
[CmdletBinding()] param()
$ErrorActionPreference = 'Stop'
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$Size = 32

# ---------- geometry ----------
function InCircle($x, $y, $cx, $cy, $r) { (($x-$cx)*($x-$cx) + ($y-$cy)*($y-$cy)) -le ($r*$r) }
function InRect($x, $y, $x1, $y1, $x2, $y2) { $x -ge $x1 -and $x -lt $x2 -and $y -ge $y1 -and $y -lt $y2 }
function SegDist($x, $y, $x1, $y1, $x2, $y2) {
  $dx = $x2-$x1; $dy = $y2-$y1; $l2 = $dx*$dx + $dy*$dy
  $t = if ($l2 -eq 0) { 0 } else { [Math]::Max(0.0, [Math]::Min(1.0, (($x-$x1)*$dx + ($y-$y1)*$dy) / $l2)) }
  $px = $x1 + $t*$dx; $py = $y1 + $t*$dy
  [Math]::Sqrt(($x-$px)*($x-$px) + ($y-$py)*($y-$py))
}
function OnLine($x, $y, $x1, $y1, $x2, $y2, $w) { (SegDist $x $y $x1 $y1 $x2 $y2) -le $w }
function InPoly($x, $y, $pts) {
  $in = $false; $n = $pts.Count; $j = $n - 1
  for ($i = 0; $i -lt $n; $i++) {
    $xi = $pts[$i][0]; $yi = $pts[$i][1]; $xj = $pts[$j][0]; $yj = $pts[$j][1]
    if ((($yi -gt $y) -ne ($yj -gt $y)) -and ($x -lt ($xj-$xi) * ($y-$yi) / ($yj-$yi) + $xi)) { $in = -not $in }
    $j = $i
  }
  $in
}
function PolyEdgeDist($x, $y, $pts) {
  $m = 1e9; $n = $pts.Count
  for ($i = 0; $i -lt $n; $i++) {
    $a = $pts[$i]; $b = $pts[($i+1) % $n]
    $m = [Math]::Min($m, (SegDist $x $y $a[0] $a[1] $b[0] $b[1]))
  }
  $m
}

# ---------- canvas ----------
function New-Canvas { $c = New-Object 'char[,]' $Size,$Size; for ($y=0;$y -lt $Size;$y++){ for($x=0;$x -lt $Size;$x++){ $c[$y,$x]='.' } }; ,$c }
function Paint($c, [scriptblock]$inside, [char]$ch) {
  for ($y = 0; $y -lt $Size; $y++) { for ($x = 0; $x -lt $Size; $x++) {
    if (& $inside ($x + 0.5) ($y + 0.5)) { $c[$y,$x] = $ch }
  } }
}
function Rows($c) { for ($y = 0; $y -lt $Size; $y++) { -join (0..($Size-1) | ForEach-Object { $c[$y,$_] }) } }

$out = [ordered]@{}

# ---------- Katakuri: the third eye of foresight ----------
$c = New-Canvas
$lens  = { param($x,$y) (InCircle $x $y 16 22.4 15.4) -and (InCircle $x $y 16 9.6 15.4) }
$inner = { param($x,$y) (InCircle $x $y 16 22.4 13.9) -and (InCircle $x $y 16 9.6 13.9) }
foreach ($r in @(@(16,6,16,1.5,'a'),@(10,7.6,7.5,3.5,'a'),@(22,7.6,24.5,3.5,'a'),
                 @(16,26,16,30.5,'b'),@(10,24.4,7.5,28.5,'b'),@(22,24.4,24.5,28.5,'b'))) {
  $l = $r; Paint $c { param($x,$y) OnLine $x $y $l[0] $l[1] $l[2] $l[3] 0.6 }.GetNewClosure() $l[4]
}
Paint $c $lens 'a'
Paint $c $inner 'w'
Paint $c { param($x,$y) (& $inner $x $y) -and (InCircle $x $y 16 16 7) }.GetNewClosure() 's'
Paint $c { param($x,$y) (& $inner $x $y) -and (InCircle $x $y 16 16 5.8) }.GetNewClosure() 'b'
Paint $c { param($x,$y) InCircle $x $y 16 16 3 } 'k'
Paint $c { param($x,$y) InCircle $x $y 14.3 14.3 1.15 } 'h'
$out.katakuri = @(Rows $c)

# ---------- Caesar Clown: the bubbling gas flask ----------
$c = New-Canvas
$body  = @(@(12.5,12),@(19.5,12),@(28,26),@(26,28.6),@(6,28.6),@(4,26))
$bodyI = @(@(13.7,11),@(18.3,11),@(26.6,25.7),@(25.3,27.4),@(6.7,27.4),@(5.4,25.7))
$glass = { param($x,$y) (InPoly $x $y $body) -or (InRect $x $y 12.5 3 19.5 12.5) }.GetNewClosure()
$cav   = { param($x,$y) (InPoly $x $y $bodyI) -or (InRect $x $y 13.7 4.2 18.3 12) }.GetNewClosure()
Paint $c $glass 'w'
Paint $c { param($x,$y) InRect $x $y 11 2 21 4.2 } 'w'
Paint $c $cav 'k'
Paint $c { param($x,$y) (& $cav $x $y) -and $y -ge 17 }.GetNewClosure() 'a'
Paint $c { param($x,$y) (& $cav $x $y) -and $y -ge 18.2 -and $x -gt (19.5 + 0.607*($y-12) - 3.2) }.GetNewClosure() 's'
Paint $c { param($x,$y) (& $cav $x $y) -and $y -ge 17 -and $y -lt 18.2 }.GetNewClosure() 'b'
foreach ($b in @(@(11,23,1.3,'b'),@(17,25.4,1.3,'b'),@(21,21.4,1.1,'b'),@(14,20.6,0.9,'h'))) {
  $q = $b; Paint $c { param($x,$y) InCircle $x $y $q[0] $q[1] $q[2] }.GetNewClosure() $q[3]
}
Paint $c { param($x,$y) (& $cav $x $y) -and (OnLine $x $y 8.6 24.5 11.2 19.4 0.5) }.GetNewClosure() 'h'
Paint $c { param($x,$y) InRect $x $y 14 5 15 11 } 'h'
foreach ($b in @(@(7,8,2.1,'b'),@(4,3.4,1.3,'b'),@(24.6,6,1.6,'b'),@(27.4,1.8,1,'h'),@(9.5,2.2,0.8,'h'))) {
  $q = $b; Paint $c { param($x,$y) InCircle $x $y $q[0] $q[1] $q[2] }.GetNewClosure() $q[3]
}
$out.caesar = @(Rows $c)

# ---------- Doflamingo: the marionette control ----------
$c = New-Canvas
foreach ($s in @(@(4.5,6,11,22.6),@(27.5,6,21,22.6),@(16,11,16,17.6),@(9,6,13.6,30.6),@(23,6,18.4,30.6))) {
  $l = $s; Paint $c { param($x,$y) OnLine $x $y $l[0] $l[1] $l[2] $l[3] 0.55 }.GetNewClosure() 'b'
}
Paint $c { param($x,$y) InRect $x $y 2 3.5 30 7 } 'a'
Paint $c { param($x,$y) InRect $x $y 2 3.5 30 4.5 } 'h'
Paint $c { param($x,$y) InRect $x $y 2 6 30 7 } 's'
Paint $c { param($x,$y) InRect $x $y 14 0 18 12 } 'a'
Paint $c { param($x,$y) InRect $x $y 17 0 18 12 } 's'
Paint $c { param($x,$y) InRect $x $y 14 0 15 12 } 'h'
foreach ($k in @(@(2.4,5.2),@(29.6,5.2),@(16,12.2))) {
  $q = $k; Paint $c { param($x,$y) InCircle $x $y $q[0] $q[1] 1.4 }.GetNewClosure() 'b'
}
Paint $c { param($x,$y) InCircle $x $y 16 19.6 2.4 } 'w'
Paint $c { param($x,$y) InRect $x $y 14.4 21.6 17.6 27 } 'w'
Paint $c { param($x,$y) OnLine $x $y 11 23 21 23 0.8 } 'w'
Paint $c { param($x,$y) (OnLine $x $y 15 26.5 13.4 31 0.8) -or (OnLine $x $y 17 26.5 18.6 31 0.8) } 'w'
Paint $c { param($x,$y) (InCircle $x $y 11 23 1) -or (InCircle $x $y 21 23 1) } 'h'
Paint $c { param($x,$y) InRect $x $y 14.6 19 17.4 20 } 'k'
$out.doflamingo = @(Rows $c)

# ---------- Enel: the lightning bolt ----------
$c = New-Canvas
$bolt = @(@(20,1),@(7,18),@(15,18),@(10,31),@(26,12),@(17.5,12),@(24,1))
foreach ($s in @(@(3,8,6,10.4,'b'),@(1.6,13.5,5,13.5,'b'),@(27,19,30.4,16.6,'b'),@(26.4,23.4,30,24.6,'b'))) {
  $l = $s; Paint $c { param($x,$y) OnLine $x $y $l[0] $l[1] $l[2] $l[3] 0.55 }.GetNewClosure() $l[4]
}
foreach ($d in @(@(5,25.5),@(28.4,5.6),@(24,29))) {
  $q = $d; Paint $c { param($x,$y) InCircle $x $y $q[0] $q[1] 0.85 }.GetNewClosure() 'h'
}
Paint $c { param($x,$y) InPoly $x $y $bolt }.GetNewClosure() 'a'
Paint $c { param($x,$y) (InPoly $x $y $bolt) -and (PolyEdgeDist $x $y $bolt) -lt 1.1 -and ($x + $y*0.35) -gt 22 }.GetNewClosure() 's'
Paint $c { param($x,$y) (InPoly $x $y $bolt) -and (PolyEdgeDist $x $y $bolt) -lt 1.1 -and ($x + $y*0.35) -le 22 }.GetNewClosure() 'b'
Paint $c { param($x,$y) (InPoly $x $y $bolt) -and (OnLine $x $y 19.6 4 12.4 15.6 0.5) }.GetNewClosure() 'h'
$out.enel = @(Rows $c)

# ---------- Blackbeard: skull and crossbones (logo) ----------
$c = New-Canvas
Paint $c { param($x,$y) (OnLine $x $y 5 18 27 30.6 1.5) -or (OnLine $x $y 27 18 5 30.6 1.5) } 'a'
foreach ($e in @(@(5,18),@(27,18),@(5,30.6),@(27,30.6))) {
  $q = $e
  Paint $c { param($x,$y) InCircle $x $y $q[0] $q[1] 2.1 }.GetNewClosure() 'a'
  Paint $c { param($x,$y) InCircle $x $y ($q[0]-0.6) ($q[1]-0.6) 0.8 }.GetNewClosure() 'h'
}
Paint $c { param($x,$y) (InCircle $x $y 16 11 9.5) -or (InRect $x $y 10.5 14 21.5 22) } 'w'
Paint $c { param($x,$y) (InCircle $x $y 12.2 12 2.7) -or (InCircle $x $y 19.8 12 2.7) } 'k'
Paint $c { param($x,$y) (InCircle $x $y 12.2 12.4 1.05) -or (InCircle $x $y 19.8 12.4 1.05) } 'a'
Paint $c { param($x,$y) InPoly $x $y @(@(16,14.8),@(14.5,17.7),@(17.5,17.7)) } 'k'
Paint $c { param($x,$y) InRect $x $y 11 19 21 20 } 'k'
Paint $c { param($x,$y) (InRect $x $y 11 20 21 22) -and ([Math]::Floor($x) % 2 -eq 0) } 'k'
$out.blackbeard = @(Rows $c)

# ---------- Scratchmen Apoo: speaker emitting sound waves ----------
$c = New-Canvas
$cone = @(@(4,13),@(4,19),@(8,19),@(13,24),@(13,8),@(8,13))
Paint $c { param($x,$y) InPoly $x $y $cone }.GetNewClosure() 'a'
Paint $c { param($x,$y) (InPoly $x $y $cone) -and (PolyEdgeDist $x $y $cone) -lt 1.1 }.GetNewClosure() 's'
Paint $c { param($x,$y) InRect $x $y 5 15 8 17 } 'h'
foreach ($ring in @(@(13.5,1.1,'h'),@(19,1.2,'b'),@(24.5,1.3,'a'))) {
  $r = $ring
  Paint $c {
    param($x,$y)
    $dx = $x - 8.0; $dy = $y - 16.0
    $d = [Math]::Sqrt($dx*$dx + $dy*$dy)
    ([Math]::Abs($d - $r[0]) -le $r[1]) -and ($dx -gt 0) -and ([Math]::Abs($dy) -lt ($dx*1.3 + 2))
  }.GetNewClosure() $r[2]
}
$out.apoo = @(Rows $c)

# ---------- Pwnagotchi-style mascot: original chibi pirate (Blackbeard-flavoured, not a traced likeness) ----------
function Draw-MascotBase($c) {
  # tricorn hat
  Paint $c { param($x,$y) InPoly $x $y @(@(5,12),@(27,12),@(23,4),@(16,2),@(9,4)) } 'a'
  Paint $c { param($x,$y) InRect $x $y 3 11 29 13 } 'k'            # brim
  Paint $c { param($x,$y) ($y -lt 5.5) -and (InPoly $x $y @(@(5,12),@(27,12),@(23,4),@(16,2),@(9,4))) } 'h'
  # little skull badge on the hat
  Paint $c { param($x,$y) InCircle $x $y 16 7.5 2.3 } 'w'
  Paint $c { param($x,$y) (InCircle $x $y 15.1 7.3 0.7) -or (InCircle $x $y 16.9 7.3 0.7) } 'k'
  # head
  Paint $c { param($x,$y) InCircle $x $y 16 19 9 } 'k'             # outline
  Paint $c { param($x,$y) InCircle $x $y 16 19 8 } 'w'             # face
  # sideburns / beard hint
  Paint $c { param($x,$y) (InCircle $x $y 16 19 8) -and $y -ge 24 -and ([Math]::Abs($x-16) -gt 4.5) } 'k'
}
function New-Mascot([scriptblock]$face) {
  $c = New-Canvas; Draw-MascotBase $c; & $face $c; @(Rows $c)
}

# hunting: narrow focused eyes, small open mouth
$out.mascot_hunt = New-Mascot {
  param($c)
  Paint $c { param($x,$y) (InRect $x $y 11 16 13 20) -or (InRect $x $y 19 16 21 20) } 'k'
  Paint $c { param($x,$y) (InCircle $x $y 12 17 0.6) -or (InCircle $x $y 20 17 0.6) } 'h'
  Paint $c { param($x,$y) InCircle $x $y 16 23 1.5 } 'k'
}
# caught a handshake: happy ^ ^ eyes, big smile, blush
$out.mascot_caught = New-Mascot {
  param($c)
  Paint $c { param($x,$y) (OnLine $x $y 10.5 18 12.5 16 0.7) -or (OnLine $x $y 12.5 16 14.5 18 0.7) -or
                          (OnLine $x $y 17.5 18 19.5 16 0.7) -or (OnLine $x $y 19.5 16 21.5 18 0.7) } 'k'
  Paint $c { param($x,$y) $dy=$y-20.0; $dx=$x-16.0; ([Math]::Abs([Math]::Sqrt($dx*$dx+$dy*$dy)-4.2) -le 0.8) -and ($dy -gt 0.5) } 'k'
  Paint $c { param($x,$y) (InCircle $x $y 10.5 22 1.2) -or (InCircle $x $y 21.5 22 1.2) } 'h'
}
# bored / idle: flat dash eyes, straight mouth
$out.mascot_bored = New-Mascot {
  param($c)
  Paint $c { param($x,$y) (InRect $x $y 10.5 18 14 19) -or (InRect $x $y 18 18 21.5 19) } 'k'
  Paint $c { param($x,$y) InRect $x $y 13 23 19 24 } 'k'
}
# sleeping: closed eyes, tiny mouth, Zzz
$out.mascot_sleep = New-Mascot {
  param($c)
  Paint $c { param($x,$y) (InRect $x $y 10.5 18.5 14 19.5) -or (InRect $x $y 18 18.5 21.5 19.5) } 'k'
  Paint $c { param($x,$y) InCircle $x $y 16 23 1 } 'k'
  Paint $c { param($x,$y) (OnLine $x $y 24 7 27 7 0.5) -or (OnLine $x $y 27 7 24 10 0.5) -or (OnLine $x $y 24 10 27 10 0.5) } 'b'
}

# ---------- write ----------
$doc = [ordered]@{
  _comment = "32x32 original pixel-art emblems (power symbols, not character likenesses). Generated by draw-sprites.ps1; safe to hand-edit. Key: . transparent, a accent, b accent2, w light, k dark, s shade, h highlight."
  size = $Size
  sprites = $out
}
$doc | ConvertTo-Json -Depth 4 | Set-Content -Encoding utf8 (Join-Path $Here 'sprites.json')
"Drew $($out.Count) sprites at ${Size}x${Size} -> sprites.json"
