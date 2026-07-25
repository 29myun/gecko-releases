#!/usr/bin/env python3
"""Generate the plugin's PNG icons without external dependencies.

Renders flat, supersampled shapes into RGBA buffers and writes PNGs with
zlib/struct. Rerun after editing:  python3 tools/generate_icons.py
"""
import os
import struct
import zlib

OUT = os.path.join(
    os.path.dirname(__file__), "..", "com.geckostreamdeck.gecko.sdPlugin", "images"
)

GREEN = (47, 168, 79, 255)
DARK = (29, 43, 33, 255)
LIGHT = (232, 245, 235, 255)
GRAY_BG = (58, 58, 58, 255)
GRAY_FG = (140, 140, 140, 255)
SS = 4  # supersampling factor


def write_png(path, size, pixels):
    raw = b"".join(
        b"\x00" + bytes(c for px in row for c in px) for row in pixels
    )
    def chunk(tag, data):
        c = tag + data
        return struct.pack(">I", len(data)) + c + struct.pack(">I", zlib.crc32(c))
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )
    with open(path, "wb") as f:
        f.write(png)


class Canvas:
    def __init__(self, size):
        self.n = size * SS
        self.px = [[(0, 0, 0, 0)] * self.n for _ in range(self.n)]
        self.size = size

    def rounded_rect(self, x0, y0, x1, y1, r, color):
        n = self.n
        x0, y0, x1, y1, r = (v * n for v in (x0, y0, x1, y1, r))
        for y in range(int(y0), min(int(y1) + 1, n)):
            for x in range(int(x0), min(int(x1) + 1, n)):
                dx = max(x0 + r - x, x - (x1 - r), 0)
                dy = max(y0 + r - y, y - (y1 - r), 0)
                if dx * dx + dy * dy <= r * r:
                    self.px[y][x] = color

    def circle(self, cx, cy, radius, color):
        n = self.n
        cx, cy, radius = cx * n, cy * n, radius * n
        for y in range(max(0, int(cy - radius)), min(n, int(cy + radius) + 1)):
            for x in range(max(0, int(cx - radius)), min(n, int(cx + radius) + 1)):
                if (x - cx) ** 2 + (y - cy) ** 2 <= radius**2:
                    self.px[y][x] = color

    def ring(self, cx, cy, radius, width, color, start_deg=0, end_deg=360):
        import math

        n = self.n
        cx, cy, radius, width = cx * n, cy * n, radius * n, width * n
        r_out, r_in = radius + width / 2, radius - width / 2
        for y in range(max(0, int(cy - r_out)), min(n, int(cy + r_out) + 1)):
            for x in range(max(0, int(cx - r_out)), min(n, int(cx + r_out) + 1)):
                d2 = (x - cx) ** 2 + (y - cy) ** 2
                if r_in**2 <= d2 <= r_out**2:
                    ang = math.degrees(math.atan2(y - cy, x - cx)) % 360
                    if start_deg <= ang <= end_deg:
                        self.px[y][x] = color

    def line(self, x0, y0, x1, y1, width, color):
        n = self.n
        x0, y0, x1, y1, w = x0 * n, y0 * n, x1 * n, y1 * n, width * n / 2
        dx, dy = x1 - x0, y1 - y0
        length2 = dx * dx + dy * dy or 1
        for y in range(n):
            for x in range(n):
                t = max(0, min(1, ((x - x0) * dx + (y - y0) * dy) / length2))
                px, py = x0 + t * dx, y0 + t * dy
                if (x - px) ** 2 + (y - py) ** 2 <= w * w:
                    self.px[y][x] = color

    def downsample(self):
        out = []
        for y in range(self.size):
            row = []
            for x in range(self.size):
                r = g = b = a = 0
                for sy in range(SS):
                    for sx in range(SS):
                        pr, pg, pb, pa = self.px[y * SS + sy][x * SS + sx]
                        r, g, b, a = r + pr * pa, g + pg * pa, b + pb * pa, a + pa
                if a:
                    row.append((r // a, g // a, b // a, a // (SS * SS)))
                else:
                    row.append((0, 0, 0, 0))
            out.append(row)
        return out


def hand(c, fg):
    """Stylized raised hand: palm + four fingers + thumb."""
    fingers = [(0.32, 0.16), (0.44, 0.10), (0.56, 0.12), (0.68, 0.20)]
    for x, top in fingers:
        c.line(x, top + 0.06, x, 0.52, 0.11, fg)
    c.line(0.24, 0.48, 0.36, 0.40, 0.11, fg)  # thumb
    c.rounded_rect(0.27, 0.42, 0.73, 0.82, 0.16, fg)  # palm


def face(c, fg, bg):
    """Smiling face."""
    c.circle(0.5, 0.5, 0.34, fg)
    c.circle(0.38, 0.42, 0.05, bg)
    c.circle(0.62, 0.42, 0.05, bg)
    c.ring(0.5, 0.52, 0.18, 0.06, bg, start_deg=20, end_deg=160)


def eye(c, fg, bg, off=False):
    """Detection 'eye': camera-style circle; slash when off."""
    c.ring(0.5, 0.5, 0.28, 0.08, fg)
    c.circle(0.5, 0.5, 0.13, fg)
    if off:
        c.line(0.22, 0.78, 0.78, 0.22, 0.08, bg)
        c.line(0.24, 0.84, 0.84, 0.24, 0.045, fg)


def key_icon(name, draw, bg):
    for size, suffix in ((72, ""), (144, "@2x")):
        c = Canvas(size)
        c.rounded_rect(0.02, 0.02, 0.98, 0.98, 0.16, bg)
        draw(c)
        write_png(os.path.join(OUT, f"{name}{suffix}.png"), size, c.downsample())
        print(f"{name}{suffix}.png")


def small_icon(name, draw, sizes=((20, ""), (40, "@2x"))):
    for size, suffix in sizes:
        c = Canvas(size)
        draw(c)
        write_png(os.path.join(OUT, f"{name}{suffix}.png"), size, c.downsample())
        print(f"{name}{suffix}.png")


def main():
    os.makedirs(OUT, exist_ok=True)

    # Key backgrounds (shown on the Stream Dock keys themselves)
    key_icon("gestureKey", lambda c: hand(c, LIGHT), DARK)
    key_icon("expressionKey", lambda c: face(c, LIGHT, DARK), DARK)
    key_icon("toggleOnKey", lambda c: eye(c, GREEN, DARK), DARK)
    key_icon("toggleOffKey", lambda c: eye(c, GRAY_FG, GRAY_BG, off=True), GRAY_BG)

    # Action-list icons (small, transparent background)
    small_icon("gestureIcon", lambda c: hand(c, LIGHT))
    small_icon("expressionIcon", lambda c: face(c, LIGHT, (0, 0, 0, 0)))
    small_icon("toggleIcon", lambda c: eye(c, LIGHT, (0, 0, 0, 0)))

    # Plugin + category icons
    def plugin_glyph(c):
        c.rounded_rect(0.02, 0.02, 0.98, 0.98, 0.2, GREEN)
        eye(c, LIGHT, GREEN)

    small_icon("pluginIcon", plugin_glyph, sizes=((144, ""), (288, "@2x")))
    small_icon("categoryIcon", lambda c: eye(c, LIGHT, (0, 0, 0, 0)), sizes=((28, ""), (56, "@2x")))


if __name__ == "__main__":
    main()
