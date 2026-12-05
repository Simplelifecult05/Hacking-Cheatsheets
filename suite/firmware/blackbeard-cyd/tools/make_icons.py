#!/usr/bin/env python3
"""
make_icons.py — generate Blackbeard-themed 16x16 main-menu icons.

Draws each icon on a 16x16 <canvas> (crisp 2D API), extracts a 1-bpp bitmap
(MSB-first, 2 bytes/row) into src/theme_icons.h, and renders a labeled preview
PNG so the look can be reviewed before flashing. Uses the already-installed
Playwright/Chromium — no extra Python deps.

Usage: python tools/make_icons.py
"""
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
SRC = HERE.parent / "src"
PREVIEW = HERE.parent.parent.parent / "web" / "media" / "menu-icons-preview.png"

# (array name, menu name, hint, JS body drawing into ctx on a 16x16 grid)
ICONS = [
    ("grandline", "Grand Line", "WiFi", """
        // 4-point compass star
        ctx.beginPath();
        ctx.moveTo(8,0); ctx.lineTo(10,8); ctx.lineTo(8,16); ctx.lineTo(6,8); ctx.closePath();
        ctx.moveTo(0,8); ctx.lineTo(8,6); ctx.lineTo(16,8); ctx.lineTo(8,10); ctx.closePath();
        ctx.fill();
        ctx.beginPath(); ctx.arc(8,8,1.6,0,7); ctx.fill();
    """),
    ("cannons", "Cannons", "2.4GHz", """
        ctx.fillRect(2,5,11,5);                 // barrel
        ctx.fillRect(12,4,2,7);                 // muzzle
        ctx.beginPath(); ctx.arc(3,3.5,2.3,0,7); ctx.fill();   // ball
        ctx.beginPath(); ctx.arc(5,13,2.2,0,7); ctx.fill();    // wheel
        ctx.beginPath(); ctx.arc(10,13,2.2,0,7); ctx.fill();   // wheel
    """),
    ("cargo", "Cargo", "More", """
        ctx.fillRect(2,4,12,3);                 // lid
        ctx.fillRect(2,7,12,7);                 // body
        ctx.clearRect(2,7,12,1);                // lid/body gap
        ctx.clearRect(7,6,2,4);                 // lock plate (clear)
        ctx.fillRect(7,8,2,3);                  // lock
    """),
    ("helm", "Helm", "Settings", """
        ctx.lineWidth=2; ctx.lineCap='round';
        ctx.beginPath(); ctx.arc(8,8,5.2,0,7); ctx.stroke();   // ring
        var dirs=[[0,-7],[0,7],[-7,0],[7,0],[-5,-5],[5,5],[-5,5],[5,-5]];
        for (var k=0;k<dirs.length;k++){ ctx.beginPath(); ctx.moveTo(8,8);
          ctx.lineTo(8+dirs[k][0]*0.9, 8+dirs[k][1]*0.9); ctx.stroke(); }
        ctx.beginPath(); ctx.arc(8,8,2,0,7); ctx.fill();       // hub
    """),
    ("denden", "Den Den", "BT", """
        ctx.lineWidth=2; ctx.lineCap='round';
        ctx.beginPath(); ctx.arc(10,7,3.6,0,7); ctx.stroke();  // shell
        ctx.beginPath(); ctx.arc(10,7,1.6,0,7); ctx.stroke();  // spiral
        ctx.fillRect(2,11,10,3);                                // body
        ctx.beginPath(); ctx.arc(4,11,2,Math.PI,2*Math.PI); ctx.fill(); // head
        ctx.fillRect(2,7,1.2,3); ctx.fillRect(5,7,1.2,3);       // antennae
        ctx.beginPath(); ctx.arc(2.6,7,1,0,7); ctx.fill();
        ctx.beginPath(); ctx.arc(5.6,7,1,0,7); ctx.fill();
    """),
    ("bustercall", "Buster Call", "SubGHz", """
        ctx.lineWidth=2; ctx.lineCap='round';
        [3.5,6.5,9.5].forEach(function(r){ ctx.beginPath();
          ctx.arc(3,13,r,-Math.PI/2,0); ctx.stroke(); });
        ctx.beginPath(); ctx.arc(3,13,1.3,0,7); ctx.fill();
    """),
    ("arsenal", "Arsenal", "Tools", """
        ctx.lineWidth=2; ctx.lineCap='round';
        ctx.beginPath(); ctx.moveTo(2.5,13.5); ctx.lineTo(13,3); ctx.stroke();  // blade
        ctx.beginPath(); ctx.moveTo(13.5,13.5); ctx.lineTo(3,3); ctx.stroke();  // blade
        ctx.fillRect(1,12,3,3); ctx.fillRect(12,12,3,3);                        // hilts
    """),
    ("logpose", "Log Pose", "About", """
        ctx.lineWidth=2;
        ctx.beginPath(); ctx.arc(8,8,5.6,0,7); ctx.stroke();   // bubble
        ctx.beginPath(); ctx.moveTo(5,11); ctx.lineTo(11,5); ctx.lineTo(9.5,9.5);
        ctx.closePath(); ctx.fill();                            // needle
        ctx.beginPath(); ctx.arc(8,8,1.1,0,7); ctx.fill();
    """),
]

# Build an HTML page: draw every icon, extract bytes, render a themed preview.
js_defs = ",\n".join(
    f'{{name:"{n}",menu:"{m}",hint:"{h}",draw:function(ctx){{{body}}}}}'
    for (n, m, h, body) in ICONS
)

HTML = """<!doctype html><html><head><meta charset=utf-8>
<style>
  body{margin:0;background:#0e0716;color:#f3e9ff;font:14px system-ui,Segoe UI,sans-serif}
  #grid{display:grid;grid-template-columns:repeat(4,1fr);gap:18px;padding:26px}
  .cell{background:#1a1026;border:1px solid #3a2650;border-radius:12px;padding:14px;text-align:center}
  .cell canvas{image-rendering:pixelated;background:#000;border-radius:6px}
  .nm{color:#f5c542;font-weight:700;margin-top:10px}
  .ht{color:#b59fd0;font-size:12px}
  h1{color:#f5c542;margin:22px 26px 0;font-size:20px}
  .sub{color:#b59fd0;margin:2px 26px 0}
</style></head><body>
<h1>&#9760; Blackbeard-CYD &mdash; themed menu icons (16&times;16, shown &times;11)</h1>
<p class=sub>White = pixels drawn in the menu accent color. Preview only.</p>
<div id=grid></div>
<script>
var ICONS=[__DEFS__];
function bits(name, drawFn){
  var c=document.createElement('canvas'); c.width=16; c.height=16;
  var x=c.getContext('2d'); x.clearRect(0,0,16,16);
  x.fillStyle='#fff'; x.strokeStyle='#fff';
  drawFn(x);
  var d=x.getImageData(0,0,16,16).data, bytes=[];
  for (var y=0;y<16;y++){
    for (var bx=0;bx<16;bx+=8){
      var b=0;
      for (var i=0;i<8;i++){
        var px=bx+i, a=d[(y*16+px)*4+3];
        if (a>128) b|=(0x80>>i);
      }
      bytes.push(b);
    }
  }
  return bytes;
}
var header='// Blackbeard-CYD themed main-menu icons (16x16, 1-bpp, MSB-first).\\n'+
           '// Generated by tools/make_icons.py. Drawn in the menu accent color.\\n'+
           '#pragma once\\n#include <Arduino.h>\\n\\n';
var grid=document.getElementById('grid');
ICONS.forEach(function(ic){
  var by=bits(ic.name, ic.draw);
  // preview tile (scaled x11)
  var cell=document.createElement('div'); cell.className='cell';
  var pc=document.createElement('canvas'); pc.width=176; pc.height=176;
  var px=pc.getContext('2d'); px.imageSmoothingEnabled=false;
  px.fillStyle='#f5c542'; px.strokeStyle='#f5c542';
  // redraw scaled: use the 16x16 then blit scaled
  var tiny=document.createElement('canvas'); tiny.width=16; tiny.height=16;
  var tx=tiny.getContext('2d'); tx.fillStyle='#f5c542'; tx.strokeStyle='#f5c542'; ic.draw(tx);
  px.drawImage(tiny,0,0,16,16,0,0,176,176);
  cell.appendChild(pc);
  var nm=document.createElement('div'); nm.className='nm'; nm.textContent=ic.menu;
  var ht=document.createElement('div'); ht.className='ht'; ht.textContent=ic.hint;
  cell.appendChild(nm); cell.appendChild(ht); grid.appendChild(cell);
  // header bytes, 16 rows x 2 bytes
  var rows=[];
  for (var r=0;r<16;r++){ rows.push('  0x'+(by[r*2]).toString(16).padStart(2,'0')+
    ', 0x'+(by[r*2+1]).toString(16).padStart(2,'0')+','); }
  header+='const unsigned char bitmap_bb_'+ic.name+' [] PROGMEM = {\\n'+rows.join('\\n')+'\\n};\\n\\n';
});
window.__HEADER__=header;
</script></body></html>"""
HTML = HTML.replace("__DEFS__", js_defs)

with sync_playwright() as p:
    b = p.chromium.launch(headless=True)
    pg = b.new_context(viewport={"width": 900, "height": 560}).new_page()
    pg.set_content(HTML, wait_until="networkidle")
    PREVIEW.parent.mkdir(parents=True, exist_ok=True)
    pg.locator("#grid").screenshot(path=str(PREVIEW))
    header = pg.evaluate("window.__HEADER__")
    b.close()

(SRC / "theme_icons.h").write_text(header, encoding="utf-8")
print("Wrote", SRC / "theme_icons.h")
print("Wrote", PREVIEW)
