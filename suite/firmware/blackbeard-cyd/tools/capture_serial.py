#!/usr/bin/env python3
"""Capture ESP32 serial (COM5 @115200) to stdout for a fixed window.
Does not hold the chip in reset (dtr/rts deasserted)."""
import sys, time, serial

port = sys.argv[1] if len(sys.argv) > 1 else "COM5"
secs = int(sys.argv[2]) if len(sys.argv) > 2 else 240

s = serial.Serial()
s.port = port
s.baudrate = 115200
s.dtr = False
s.rts = False
s.timeout = 1
s.open()
print(f"[capture] {port} @115200 for {secs}s — reproduce the freeze now", flush=True)
end = time.time() + secs
while time.time() < end:
    try:
        data = s.read(512)
        if data:
            sys.stdout.buffer.write(data)
            sys.stdout.flush()
    except Exception as e:
        print(f"[capture] error: {e}", flush=True)
        break
s.close()
print("\n[capture] done", flush=True)
