#!/usr/bin/env python3
import pathlib
import struct
import sys

def build_ico(png_paths, out_ico_path):
    frames = []
    for p in png_paths:
        data = pathlib.Path(p).read_bytes()
        w, h = struct.unpack(">II", data[16:24])
        frames.append((w, h, data))

    header = struct.pack("<HHH", 0, 1, len(frames))
    offset = 6 + 16 * len(frames)
    entries = bytearray()
    payload = bytearray()

    for w, h, data in frames:
        wb = 0 if w >= 256 else w
        hb = 0 if h >= 256 else h
        entries += struct.pack("<BBBBHHII", wb, hb, 0, 0, 1, 32, len(data), offset)
        payload += data
        offset += len(data)

    pathlib.Path(out_ico_path).write_bytes(header + bytes(entries) + bytes(payload))
    print(f"Wrote {out_ico_path} ({len(frames)} sizes)")

if __name__ == "__main__":
    out_path = sys.argv[1]
    inputs = sys.argv[2:]
    build_ico(inputs, out_path)
