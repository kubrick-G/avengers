"""
build_pixel_art.py — Studio-grade 16-bit Pixel-Art Asset Generator
Generates genuine grid-locked, palette-quantized PNGs for:
  - 4 Top-down 3/4 RPG Battle Arenas (320x180)
  - 6 Playable Avengers + 11 Movie Villains & Doctor Doom (with chromatic outlines, 3-tone shading, and 2-frame idle animations!)

Also supports Nano Banana cleanup via tools/pixelize.py when image quota is available.
"""
from __future__ import annotations

import math
import random
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SPRITE_OUT = ROOT / "assets" / "sprites"
BG_OUT = ROOT / "assets" / "bg"
SPRITE_OUT.mkdir(parents=True, exist_ok=True)
BG_OUT.mkdir(parents=True, exist_ok=True)

BAYER_4 = np.array([
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
], dtype=np.float32) / 16.0


def hex_rgb(h: str) -> Tuple[int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def hex_rgba(h: str, a: int = 255) -> Tuple[int, int, int, int]:
    r, g, b = hex_rgb(h)
    return (r, g, b, a)


def lerp_rgb(c1: Tuple[int, int, int], c2: Tuple[int, int, int], t: float) -> Tuple[int, int, int]:
    t = max(0.0, min(1.0, t))
    return (
        int(round(c1[0] + (c2[0] - c1[0]) * t)),
        int(round(c1[1] + (c2[1] - c1[1]) * t)),
        int(round(c1[2] + (c2[2] - c1[2]) * t)),
    )


def dither_gradient_v(arr: np.ndarray, y0: int, y1: int, stops: List[Tuple[float, str]]) -> None:
    h, w, _ = arr.shape
    span = max(1, y1 - y0)
    rgb_stops = [(p, hex_rgb(c)) for p, c in stops]
    for y in range(max(0, y0), min(h, y1)):
        t = (y - y0) / span
        # find segment
        i = 0
        while i < len(rgb_stops) - 2 and t > rgb_stops[i + 1][0]:
            i += 1
        p0, c0 = rgb_stops[i]
        p1, c1 = rgb_stops[i + 1]
        lt = 0.0 if p1 <= p0 else (t - p0) / (p1 - p0)
        for x in range(w):
            b = BAYER_4[y % 4, x % 4]
            arr[y, x] = c1 if lt > b else c0


def add_outline(img: Image.Image, outline_hex: str) -> Image.Image:
    arr = np.array(img)
    h, w, _ = arr.shape
    opaque = arr[:, :, 3] > 128
    out = arr.copy()
    oc = hex_rgba(outline_hex, 255)
    for y in range(h):
        for x in range(w):
            if opaque[y, x]:
                continue
            for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= ny < h and 0 <= nx < w and opaque[ny, nx]:
                    out[y, x] = oc
                    break
    return Image.fromarray(out, mode="RGBA")


def px(draw: ImageDraw.ImageDraw, x: int, y: int, w: int, h: int, color: str, a: int = 255) -> None:
    draw.rectangle([x, y, x + w - 1, y + h - 1], fill=hex_rgba(color, a))


def pset(draw: ImageDraw.ImageDraw, x: int, y: int, color: str, a: int = 255) -> None:
    draw.point((x, y), fill=hex_rgba(color, a))


def ellipse_px(draw: ImageDraw.ImageDraw, x0: int, y0: int, x1: int, y1: int, color: str, a: int = 255) -> None:
    draw.ellipse([x0, y0, x1, y1], fill=hex_rgba(color, a))


# ==============================================================================
#  320 x 180  TRUE 16-BIT TOP-DOWN RPG BATTLE ARENAS
# ==============================================================================

def build_bg_newyork() -> None:
    rng = random.Random(101)
    W, H = 320, 180
    arr = np.zeros((H, W, 3), dtype=np.uint8)
    # Twilight rain-soaked neon sky
    dither_gradient_v(arr, 0, 52, [
        (0.0, "#0b1026"),
        (0.45, "#19264e"),
        (0.8, "#294170"),
        (1.0, "#435c8a"),
    ])
    img = Image.fromarray(arr, mode="RGB")
    d = ImageDraw.Draw(img)

    # Stars
    for _ in range(28):
        pset(d, rng.randint(2, W - 3), rng.randint(2, 26), rng.choice(["#cfe8ff", "#9ec5f0", "#ffffff"]))

    # Sky Chitauri portal rift centered at top
    for r, col in ((28, "#164e78"), (22, "#228bc4"), (15, "#38bdf8"), (9, "#9cecff"), (4, "#ffffff")):
        d.ellipse([160 - r, 8 - r // 3, 160 + r, 14 + r // 3], fill=hex_rgb(col))
    # Rift beam down
    for x in range(154, 167):
        col = "#9cecff" if 158 <= x <= 162 else "#38bdf8" if 156 <= x <= 164 else "#1b5583"
        for y in range(14, 48):
            if (x + y) % 2 == 0 or (158 <= x <= 162):
                pset(d, x, y, col)

    # Far skyline silhouettes + Avengers A tower
    sky = [
        (0, 22, 22), (24, 14, 24), (50, 26, 18), (70, 18, 26),
        (98, 24, 22), (124, 16, 20), (176, 15, 22), (200, 24, 24),
        (226, 12, 26), (254, 20, 22), (278, 16, 20), (300, 22, 20),
    ]
    for bx, by, bw in sky:
        px(d, bx, by, bw, 46 - by, "#141d38")
        px(d, bx + 1, by + 1, bw - 2, 1, "#2a3b69")
        for wy in range(by + 4, 43, 5):
            for wx in range(bx + 3, bx + bw - 4, 5):
                if rng.random() < 0.45:
                    px(d, wx, wy, 2, 2, rng.choice(["#ffda66", "#3be8ff", "#ff6b9d", "#74a8e8"]))

    # Iconic center-left spire silhouette behind rift
    d.polygon([(149, 44), (153, 8), (168, 18), (172, 44)], fill=hex_rgb("#1c2b4f"))
    px(d, 156, 20, 8, 2, "#3be8ff")
    px(d, 159, 15, 2, 9, "#e2f7ff")

    # Side storefront awnings / neon signs along upper arena wall
    px(d, 0, 38, W, 10, "#232a3d")
    px(d, 0, 44, W, 4, "#39445e")
    px(d, 0, 47, W, 1, "#12151f")
    # Neon signs
    px(d, 24, 34, 38, 8, "#0f172a")
    px(d, 25, 35, 36, 6, "#be185d")
    for sx in range(28, 58, 4):
        px(d, sx, 37, 2, 2, "#fbcfe8")
    px(d, 258, 34, 38, 8, "#0f172a")
    px(d, 259, 35, 36, 6, "#0284c7")
    for sx in range(262, 292, 4):
        px(d, sx, 37, 2, 2, "#bae6fd")
    # Curb stones
    for x in range(0, W, 16):
        px(d, x, 48, 14, 3, "#5a6782")
        px(d, x + 14, 48, 2, 3, "#2a3142")

    # Playable cracked wet asphalt plaza floor (y: 51..180)
    for y in range(51, H):
        for x in range(0, W):
            base = "#2d3547"
            if (x // 24 + y // 18) % 2 == 0:
                base = "#313a4e"
            if rng.random() < 0.08:
                base = "#252b3b"
            elif rng.random() < 0.04:
                base = "#3c465e"
            pset(d, x, y, base)

    # Subtle crosswalk / plaza center circle & markings
    for x in range(36, 284, 24):
        px(d, x, 108, 12, 3, "#4e586e")
    d.ellipse([112, 76, 208, 138], outline=hex_rgb("#3e4c6b"), width=2)
    d.ellipse([126, 86, 194, 128], outline=hex_rgb("#2a3754"), width=1)

    # Neon puddle reflections
    puddles = [(34, 72, 42, 12, "#245c7d", "#3be8ff"), (224, 136, 48, 14, "#4b235c", "#f472b6"), (126, 148, 36, 10, "#245c7d", "#7de8ff")]
    for px0, py0, pw, ph, pc, hi in puddles:
        d.ellipse([px0, py0, px0 + pw, py0 + ph], fill=hex_rgb(pc))
        px(d, px0 + 8, py0 + 3, pw // 2, 1, hi)
        px(d, px0 + 12, py0 + 6, pw // 3, 1, hi)

    # Cracks & debris
    for _ in range(12):
        cx, cy = rng.randint(20, 295), rng.randint(58, 165)
        for step in range(rng.randint(3, 8)):
            pset(d, cx, cy, "#181d29")
            cx += rng.choice([-1, 0, 1, 1])
            cy += rng.choice([0, 1])

    # Yellow taxi wreck at upper-left & barricade upper-right (OUTSIDE play lane)
    px(d, 22, 40, 22, 10, "#eab308")
    px(d, 25, 37, 14, 4, "#facc15")
    px(d, 27, 38, 10, 2, "#38bdf8")
    px(d, 25, 49, 4, 3, "#111827")
    px(d, 38, 49, 4, 3, "#111827")
    px(d, 42, 43, 2, 2, "#fef08a")
    # Police cruiser upper-right
    px(d, 270, 41, 22, 9, "#e2e8f0")
    px(d, 273, 38, 14, 4, "#1e3a8a")
    px(d, 277, 36, 3, 2, "#ef4444")
    px(d, 280, 36, 3, 2, "#3b82f6")
    px(d, 273, 49, 4, 3, "#111827")
    px(d, 286, 49, 4, 3, "#111827")

    # Side curb vignette borders
    px(d, 0, 50, 14, H - 50, "#1c2230")
    px(d, 13, 50, 2, H - 50, "#4b556b")
    px(d, W - 14, 50, 14, H - 50, "#1c2230")
    px(d, W - 15, 50, 2, H - 50, "#4b556b")
    px(d, 0, H - 10, W, 10, "#161b26")
    px(d, 0, H - 11, W, 2, "#3a455e")

    # Quantize strictly to 32 colors for crisp retro look
    q = img.quantize(colors=32, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
    q.save(BG_OUT / "bg_newyork.png", optimize=True)


def build_bg_sokovia() -> None:
    rng = random.Random(202)
    W, H = 320, 180
    arr = np.zeros((H, W, 3), dtype=np.uint8)
    dither_gradient_v(arr, 0, 56, [
        (0.0, "#1b1118"),
        (0.35, "#3a1c28"),
        (0.75, "#6b2e35"),
        (1.0, "#9e4d3a"),
    ])
    img = Image.fromarray(arr, mode="RGB")
    d = ImageDraw.Draw(img)

    # Storm clouds
    for cx, cy, rx, ry, col in [
        (45, 22, 46, 12, "#241824"), (125, 16, 52, 13, "#2b1c2a"),
        (215, 20, 58, 12, "#241824"), (285, 14, 48, 11, "#301d28"),
    ]:
        d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=hex_rgb(col))

    # Distant floating jagged city island silhouette
    d.polygon([(115, 38), (125, 24), (138, 28), (152, 18), (168, 26), (186, 20), (204, 34), (195, 42), (122, 42)], fill=hex_rgb("#1c141d"))
    # Spire lights
    px(d, 158, 10, 3, 12, "#291d2b")
    px(d, 159, 10, 1, 3, "#ff5268")
    # Lightning bolt in sky
    bolt = [(72, 2), (68, 12), (74, 14), (66, 28), (72, 30), (64, 42)]
    d.line(bolt, fill=hex_rgb("#fde68a"), width=2)
    d.line([(248, 4), (244, 14), (250, 16), (242, 30)], fill=hex_rgb("#ffedd5"), width=1)

    # Heavy steel bridge arch railing across top
    px(d, 0, 38, W, 12, "#2f333f")
    px(d, 0, 42, W, 3, "#d97706")
    # Hazard stripes along upper lip
    for x in range(0, W, 16):
        px(d, x, 46, 8, 4, "#f59e0b")
        px(d, x + 8, 46, 8, 4, "#1e2029")

    # Playable cracked concrete & steel courtyard floor
    for y in range(50, H):
        for x in range(0, W):
            tx, ty = x // 20, y // 20
            base = "#4b4f5e" if (tx + ty) % 2 == 0 else "#424654"
            if x % 20 == 0 or y % 20 == 0:
                base = "#313440"
            elif rng.random() < 0.06:
                base = "#595e70"
            elif rng.random() < 0.05:
                base = "#383b47"
            pset(d, x, y, base)

    # Central Sokovia reactor core grate ring (amber-crimson glow)
    d.ellipse([120, 74, 200, 134], fill=hex_rgb("#2b2d38"), outline=hex_rgb("#f59e0b"), width=2)
    d.ellipse([136, 86, 184, 122], fill=hex_rgb("#3f1d28"), outline=hex_rgb("#ff5268"), width=2)
    d.ellipse([149, 96, 171, 112], fill=hex_rgb("#ff5268"))
    d.ellipse([155, 100, 165, 108], fill=hex_rgb("#fef08a"))
    # Cross girders over core
    px(d, 158, 76, 4, 56, "#2b2d38")
    px(d, 122, 102, 76, 4, "#2b2d38")

    # Rubble & crack lines
    for _ in range(14):
        cx, cy = rng.randint(18, 298), rng.randint(58, 162)
        for _s in range(rng.randint(3, 9)):
            pset(d, cx, cy, "#23252e")
            cx += rng.choice([-1, 0, 1])
            cy += rng.choice([0, 1])

    # Side broken bridge walls
    px(d, 0, 50, 14, H - 50, "#242733")
    px(d, 13, 50, 2, H - 50, "#f59e0b")
    px(d, W - 14, 50, 14, H - 50, "#242733")
    px(d, W - 15, 50, 2, H - 50, "#f59e0b")
    px(d, 0, H - 10, W, 10, "#1c1e26")
    for x in range(0, W, 16):
        px(d, x, H - 11, 8, 2, "#f59e0b")

    q = img.quantize(colors=32, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
    q.save(BG_OUT / "bg_sokovia.png", optimize=True)


def build_bg_titan() -> None:
    rng = random.Random(303)
    W, H = 320, 180
    arr = np.zeros((H, W, 3), dtype=np.uint8)
    dither_gradient_v(arr, 0, 56, [
        (0.0, "#1c0e2b"),
        (0.35, "#4c1c42"),
        (0.7, "#8f323b"),
        (1.0, "#d46539"),
    ])
    img = Image.fromarray(arr, mode="RGB")
    d = ImageDraw.Draw(img)

    # Stars
    for _ in range(30):
        pset(d, rng.randint(4, W - 5), rng.randint(2, 28), rng.choice(["#fde68a", "#f5d0fe", "#ffffff"]))

    # Giant shattered pale-gold moon with floating chunks!
    d.ellipse([198, -14, 266, 48], fill=hex_rgb("#fef3c7"))
    d.ellipse([204, -10, 260, 42], fill=hex_rgb("#f5d093"))
    d.ellipse([212, 4, 228, 20], fill=hex_rgb("#d49e66"))
    # Fracture slices cutting the moon
    d.polygon([(226, 20), (242, -2), (248, 2), (234, 24)], fill=hex_rgb("#4c1c42"))
    px(d, 186, 18, 8, 5, "#fde68a")
    px(d, 174, 24, 5, 4, "#f5d093")
    px(d, 194, 30, 6, 4, "#eab308")

    # Distant ruined arches
    for ax in (24, 72, 134, 272):
        px(d, ax, 24, 10, 28, "#311a2b")
        px(d, ax + 1, 24, 2, 28, "#5e3345")
    d.polygon([(120, 48), (138, 18), (146, 48)], fill=hex_rgb("#261224"))

    # Cracked cliff rim
    px(d, 0, 44, W, 7, "#5e2d28")
    px(d, 0, 49, W, 3, "#36181a")

    # Playable dusty terracotta-crimson stone arena
    for y in range(52, H):
        for x in range(0, W):
            tx, ty = x // 22, y // 18
            base = "#73372e" if (tx + ty) % 2 == 0 else "#693129"
            if rng.random() < 0.08:
                base = "#874337"
            elif rng.random() < 0.07:
                base = "#542521"
            pset(d, x, y, base)

    # Glowing fissures & ancient titan floor rings
    d.ellipse([96, 72, 224, 140], outline=hex_rgb("#9e523f"), width=2)
    fissures = [
        [(36, 68), (58, 82), (72, 90), (62, 108)],
        [(238, 72), (254, 92), (242, 114), (274, 128)],
        [(90, 142), (118, 132), (140, 148), (168, 142)],
    ]
    for path in fissures:
        d.line(path, fill=hex_rgb("#291015"), width=3)
        d.line(path, fill=hex_rgb("#f59e0b"), width=1)

    # Floating purple cosmic debris dots along rim
    for bx, by in ((18, 60), (294, 58), (22, 150), (288, 154)):
        px(d, bx, by, 7, 5, "#3d1d2d")
        px(d, bx + 1, by, 4, 2, "#874337")

    # Outer broken basalt border
    px(d, 0, 50, 14, H - 50, "#2e151d")
    px(d, 13, 50, 2, H - 50, "#a8523d")
    px(d, W - 14, 50, 14, H - 50, "#2e151d")
    px(d, W - 15, 50, 2, H - 50, "#a8523d")
    px(d, 0, H - 10, W, 10, "#210e15")
    px(d, 0, H - 11, W, 2, "#a8523d")

    q = img.quantize(colors=32, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
    q.save(BG_OUT / "bg_titan.png", optimize=True)


def build_bg_doom() -> None:
    rng = random.Random(404)
    W, H = 320, 180
    arr = np.zeros((H, W, 3), dtype=np.uint8)
    dither_gradient_v(arr, 0, 54, [
        (0.0, "#04120c"),
        (0.4, "#0a2a1d"),
        (0.8, "#134730"),
        (1.0, "#1c6342"),
    ])
    img = Image.fromarray(arr, mode="RGB")
    d = ImageDraw.Draw(img)

    # Multiverse emerald rift cracks in sky
    for path in [
        [(160, 4), (144, 18), (152, 32), (138, 46)],
        [(160, 4), (176, 16), (170, 30), (186, 46)],
        [(90, 2), (98, 22), (88, 42)],
        [(234, 4), (222, 24), (236, 42)],
    ]:
        d.line(path, fill=hex_rgb("#22c55e"), width=2)
        d.line(path, fill=hex_rgb("#bbf7d0"), width=1)

    # Twin gothic Castle Doom spires
    for sx in (18, 274):
        px(d, sx, 8, 28, 42, "#0d1a16")
        d.polygon([(sx - 4, 10), (sx + 14, -4), (sx + 32, 10)], fill=hex_rgb("#132820"))
        px(d, sx + 10, 18, 8, 12, "#22c55e")
        px(d, sx + 12, 20, 4, 8, "#bbf7d0")
    # Center throne archway
    px(d, 130, 16, 60, 34, "#11221c")
    d.ellipse([140, 20, 180, 58], fill=hex_rgb("#07140f"), outline=hex_rgb("#4ade80"), width=2)
    # Floating crystal shards
    for cx, cy in ((82, 18), (112, 28), (210, 24), (242, 14)):
        d.polygon([(cx, cy - 5), (cx + 4, cy), (cx, cy + 5), (cx - 4, cy)], fill=hex_rgb("#4ade80"))
        pset(d, cx, cy - 2, "#ffffff")

    # Ornate stone terrace wall
    px(d, 0, 44, W, 6, "#1f2e29")
    px(d, 0, 48, W, 2, "#d4af37")

    # Dark Latverian slate courtyard floor
    for y in range(50, H):
        for x in range(0, W):
            tx, ty = x // 20, y // 16
            base = "#182422" if (tx + ty) % 2 == 0 else "#131d1b"
            if x % 20 == 0 or y % 16 == 0:
                base = "#0c1412"
            elif rng.random() < 0.05:
                base = "#20332e"
            pset(d, x, y, base)

    # Ornate emerald arcane rune seal etched into arena center
    d.ellipse([104, 68, 216, 144], outline=hex_rgb("#166534"), width=4)
    d.ellipse([112, 74, 208, 138], outline=hex_rgb("#4ade80"), width=2)
    d.ellipse([130, 86, 190, 126], outline=hex_rgb("#d4af37"), width=1)
    # Hexagram triangles
    d.polygon([(160, 74), (124, 128), (196, 128)], outline=hex_rgb("#22c55e"), width=1)
    d.polygon([(160, 138), (124, 84), (196, 84)], outline=hex_rgb("#22c55e"), width=1)

    # Gold-trimmed castle walls on sides
    px(d, 0, 50, 14, H - 50, "#0d1614")
    px(d, 13, 50, 2, H - 50, "#d4af37")
    px(d, W - 14, 50, 14, H - 50, "#0d1614")
    px(d, W - 15, 50, 2, H - 50, "#d4af37")
    px(d, 0, H - 10, W, 10, "#08100e")
    px(d, 0, H - 11, W, 2, "#d4af37")

    q = img.quantize(colors=32, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
    q.save(BG_OUT / "bg_doom.png", optimize=True)


# ==============================================================================
#  TRUE 16-BIT CHARACTER SPRITES (32x36 heroes, larger bosses, 2-tone shading!)
# ==============================================================================

def save_sprite(name: str, img: Image.Image, outline: str) -> None:
    final = add_outline(img, outline)
    final.save(SPRITE_OUT / f"{name}.png", optimize=True)


def draw_ironman() -> None:
    img = Image.new("RGBA", (32, 34), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Boots & legs
    px(d, 10, 25, 5, 7, "#b91c1c"); px(d, 11, 26, 2, 4, "#fbbf24")
    px(d, 17, 25, 5, 7, "#b91c1c"); px(d, 19, 26, 2, 4, "#fbbf24")
    px(d, 10, 31, 5, 2, "#7f1d1d"); px(d, 17, 31, 5, 2, "#7f1d1d")
    px(d, 11, 31, 2, 1, "#3be8ff"); px(d, 19, 31, 2, 1, "#3be8ff")  # thruster glow
    # Torso red + gold abs + glowing cyan reactor
    px(d, 9, 13, 14, 12, "#dc2626")
    px(d, 10, 14, 12, 4, "#ef4444")
    px(d, 12, 20, 8, 5, "#fbbf24")
    px(d, 13, 21, 6, 3, "#d97706")
    px(d, 14, 15, 4, 4, "#0ea5e9")
    px(d, 15, 16, 2, 2, "#e0f7ff")
    # Shoulder pads & arms
    px(d, 6, 13, 4, 5, "#dc2626"); px(d, 6, 14, 2, 2, "#fbbf24")
    px(d, 22, 13, 4, 5, "#dc2626"); px(d, 24, 14, 2, 2, "#fbbf24")
    px(d, 6, 18, 4, 6, "#fbbf24"); px(d, 22, 18, 4, 6, "#fbbf24")
    px(d, 5, 22, 4, 3, "#dc2626"); px(d, 23, 21, 4, 3, "#dc2626")
    px(d, 25, 22, 2, 2, "#9cecff")  # repulsor palm!
    # Iconic helmet
    px(d, 10, 4, 12, 9, "#dc2626")
    px(d, 11, 3, 10, 2, "#ef4444")
    px(d, 12, 6, 8, 6, "#fbbf24")
    px(d, 13, 8, 2, 1, "#9cecff"); px(d, 17, 8, 2, 1, "#9cecff")  # cyan eyes
    px(d, 14, 11, 4, 1, "#b45309")
    save_sprite("ironman", img, "#1a0814")


def draw_thor() -> None:
    img = Image.new("RGBA", (34, 36), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Flowing red cape behind
    d.polygon([(9, 13), (25, 13), (27, 30), (6, 30)], fill=hex_rgba("#b91c1c"))
    d.polygon([(11, 14), (23, 14), (24, 28), (9, 28)], fill=hex_rgba("#dc2626"))
    # Legs & boots
    px(d, 11, 26, 5, 8, "#1e293b"); px(d, 18, 26, 5, 8, "#1e293b")
    px(d, 11, 31, 5, 3, "#78350f"); px(d, 18, 31, 5, 3, "#78350f")
    # Armored navy/silver chest + 6 silver discs
    px(d, 10, 14, 14, 12, "#1e293b")
    px(d, 12, 16, 2, 2, "#cbd5e1"); px(d, 20, 16, 2, 2, "#cbd5e1")
    px(d, 12, 20, 2, 2, "#cbd5e1"); px(d, 20, 20, 2, 2, "#cbd5e1")
    px(d, 12, 24, 10, 2, "#b45309")
    # Arms
    px(d, 7, 15, 3, 8, "#f2c6a0"); px(d, 24, 15, 3, 8, "#f2c6a0")
    px(d, 7, 14, 4, 3, "#cbd5e1"); px(d, 23, 14, 4, 3, "#cbd5e1")
    # Mjolnir with lightning glow!
    px(d, 26, 17, 2, 7, "#92400e")
    px(d, 23, 11, 8, 6, "#94a3b8")
    px(d, 24, 12, 6, 3, "#e2e8f0")
    px(d, 23, 10, 8, 1, "#7de8ff"); pset(d, 31, 13, "#7de8ff")
    # Head & flowing golden hair
    px(d, 12, 5, 10, 9, "#f2c6a0")
    px(d, 10, 4, 14, 4, "#facc15")
    px(d, 10, 7, 2, 7, "#eab308"); px(d, 22, 7, 2, 7, "#eab308")
    px(d, 14, 9, 2, 1, "#1e293b"); px(d, 18, 9, 2, 1, "#1e293b")
    px(d, 14, 12, 6, 2, "#d97706")  # beard
    # Winged silver accent
    px(d, 9, 4, 2, 3, "#e2e8f0"); px(d, 23, 4, 2, 3, "#e2e8f0")
    save_sprite("thor", img, "#0f1024")


def draw_cap() -> None:
    img = Image.new("RGBA", (32, 34), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Boots & legs
    px(d, 10, 25, 5, 7, "#1d4ed8"); px(d, 17, 25, 5, 7, "#1d4ed8")
    px(d, 10, 29, 5, 3, "#7f1d1d"); px(d, 17, 29, 5, 3, "#7f1d1d")
    # Torso blue + white star + red/white stripes
    px(d, 9, 13, 14, 12, "#1d4ed8")
    px(d, 15, 15, 2, 2, "#ffffff")  # star
    px(d, 14, 16, 4, 1, "#e2e8f0")
    px(d, 10, 21, 3, 4, "#dc2626"); px(d, 13, 21, 2, 4, "#f8fafc")
    px(d, 15, 21, 2, 4, "#dc2626"); px(d, 17, 21, 2, 4, "#f8fafc"); px(d, 19, 21, 3, 4, "#dc2626")
    px(d, 10, 23, 12, 2, "#78350f")  # belt
    # Left arm
    px(d, 6, 14, 3, 8, "#1d4ed8"); px(d, 6, 20, 3, 3, "#7f1d1d")
    # Iconic Vibranium Shield held on right side!
    d.ellipse([19, 13, 30, 26], fill=hex_rgba("#dc2626"))
    d.ellipse([21, 15, 28, 24], fill=hex_rgba("#f8fafc"))
    d.ellipse([22, 17, 27, 22], fill=hex_rgba("#1d4ed8"))
    px(d, 24, 19, 2, 2, "#ffffff")
    # Helmet
    px(d, 10, 4, 12, 9, "#1d4ed8")
    px(d, 12, 8, 8, 5, "#f2c6a0")
    px(d, 15, 5, 2, 2, "#ffffff")  # 'A'
    px(d, 13, 9, 2, 1, "#0f172a"); px(d, 17, 9, 2, 1, "#0f172a")
    save_sprite("cap", img, "#0c1328")


def draw_widow() -> None:
    img = Image.new("RGBA", (30, 34), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Agile dark navy suit legs
    px(d, 10, 24, 4, 8, "#1e293b"); px(d, 16, 24, 4, 8, "#1e293b")
    px(d, 10, 29, 4, 3, "#0f172a"); px(d, 16, 29, 4, 3, "#0f172a")
    # Fitted torso & red hourglass belt buckle
    px(d, 10, 14, 10, 10, "#1e293b")
    px(d, 12, 15, 6, 4, "#334155")
    px(d, 11, 21, 8, 2, "#0f172a"); px(d, 14, 21, 2, 2, "#ef4444")
    # Arms + glowing cyan Widow's Bite batons
    px(d, 7, 15, 3, 7, "#1e293b"); px(d, 20, 15, 3, 7, "#1e293b")
    px(d, 4, 19, 4, 2, "#38bdf8"); pset(d, 3, 19, "#e0f7ff")
    px(d, 22, 16, 5, 2, "#38bdf8"); pset(d, 27, 16, "#e0f7ff")
    # Fiery red hair & face
    px(d, 9, 4, 12, 11, "#dc2626")
    px(d, 10, 3, 10, 3, "#f97316")
    px(d, 11, 6, 8, 7, "#f5ccb0")
    px(d, 10, 6, 2, 8, "#ea580c"); px(d, 18, 6, 2, 8, "#b91c1c")
    px(d, 12, 9, 2, 1, "#0f172a"); px(d, 16, 9, 2, 1, "#0f172a")
    save_sprite("widow", img, "#0f081a")


def draw_hawkeye() -> None:
    img = Image.new("RGBA", (32, 34), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Quiver peeking behind shoulder
    px(d, 7, 7, 3, 9, "#4c1d95")
    pset(d, 7, 6, "#e879f9"); pset(d, 9, 6, "#fde047")
    # Boots & tactical pants
    px(d, 10, 25, 4, 7, "#1e1b2e"); px(d, 17, 25, 4, 7, "#1e1b2e")
    px(d, 10, 29, 4, 3, "#09070f"); px(d, 17, 29, 4, 3, "#09070f")
    # Vest purple & obsidian
    px(d, 9, 13, 13, 12, "#1f1930")
    px(d, 11, 13, 9, 10, "#581c87")
    px(d, 13, 14, 5, 8, "#7e22ce")
    px(d, 10, 22, 11, 2, "#0f0b18")
    # Arms
    px(d, 6, 15, 3, 7, "#f2c4a0"); px(d, 22, 15, 3, 6, "#1f1930")
    # Recurve sci-fi bow + glowing magenta arrow!
    d.arc([20, 8, 30, 27], start=270, end=90, fill=hex_rgba("#c084fc"), width=2)
    d.line([(25, 9), (25, 26)], fill=hex_rgba("#e2e8f0"), width=1)
    px(d, 21, 17, 9, 1, "#e879f9"); pset(d, 30, 17, "#ffffff")
    # Head & shades
    px(d, 11, 5, 9, 8, "#f2c4a0")
    px(d, 10, 3, 11, 4, "#5c4033")
    px(d, 12, 8, 7, 2, "#9333ea"); px(d, 13, 8, 2, 1, "#e879f9"); px(d, 16, 8, 2, 1, "#e879f9")
    save_sprite("hawkeye", img, "#140924")


def draw_hulk() -> None:
    img = Image.new("RGBA", (40, 40), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Massive feet & torn purple shorts
    px(d, 10, 30, 7, 7, "#16a34a"); px(d, 23, 30, 7, 7, "#16a34a")
    px(d, 9, 23, 22, 8, "#6b21a8")
    px(d, 11, 24, 18, 5, "#7e22ce")
    px(d, 12, 30, 3, 2, "#16a34a"); px(d, 24, 30, 3, 2, "#16a34a")  # torn jagged hem
    # Giant muscular emerald torso
    px(d, 7, 10, 26, 14, "#16a34a")
    px(d, 9, 11, 22, 9, "#22c55e")
    px(d, 11, 12, 8, 5, "#4ade80"); px(d, 21, 12, 8, 5, "#4ade80")  # pecs
    px(d, 15, 18, 10, 4, "#15803d")
    # Huge fists & bulging shoulders!
    px(d, 2, 12, 7, 12, "#16a34a"); px(d, 3, 13, 5, 6, "#22c55e")
    px(d, 1, 22, 8, 6, "#4ade80"); px(d, 2, 24, 6, 3, "#16a34a")
    px(d, 31, 12, 7, 12, "#16a34a"); px(d, 32, 13, 5, 6, "#22c55e")
    px(d, 31, 22, 8, 6, "#4ade80"); px(d, 32, 24, 6, 3, "#16a34a")
    # Broad angry face + dark hair
    px(d, 14, 3, 12, 9, "#22c55e")
    px(d, 13, 2, 14, 4, "#111827")
    px(d, 15, 7, 3, 2, "#052e16"); px(d, 22, 7, 3, 2, "#052e16")
    px(d, 16, 7, 2, 1, "#dcfce7"); px(d, 22, 7, 2, 1, "#dcfce7")
    px(d, 16, 10, 8, 2, "#ffffff")  # roaring teeth!
    save_sprite("hulk", img, "#0a1f10")


def draw_chitauri() -> None:
    img = Image.new("RGBA", (30, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    px(d, 10, 23, 4, 7, "#475569"); px(d, 16, 23, 4, 7, "#475569")
    px(d, 9, 12, 12, 11, "#64748b")
    px(d, 11, 13, 8, 4, "#eab308")
    px(d, 12, 17, 6, 4, "#334155")
    # Alien plasma rifle pointed left
    px(d, 2, 17, 9, 3, "#334155"); px(d, 2, 17, 3, 2, "#38bdf8"); pset(d, 1, 17, "#ffffff")
    px(d, 21, 14, 4, 7, "#94a3b8")
    # Gold/silver helmet & cyan eyes
    px(d, 10, 4, 10, 8, "#94a3b8")
    px(d, 11, 3, 8, 3, "#ca8a04")
    px(d, 11, 7, 3, 1, "#38bdf8"); px(d, 16, 7, 3, 1, "#38bdf8")
    save_sprite("chitauri", img, "#111827")


def draw_loki() -> None:
    img = Image.new("RGBA", (36, 40), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Dark green flowing cape
    d.polygon([(11, 16), (25, 16), (28, 36), (8, 36)], fill=hex_rgba("#14532d"))
    # Legs
    px(d, 13, 28, 4, 9, "#052e16"); px(d, 19, 28, 4, 9, "#052e16")
    # Emerald & gold coat
    px(d, 11, 16, 14, 13, "#15803d")
    px(d, 14, 17, 8, 10, "#166534")
    px(d, 12, 16, 12, 2, "#eab308")
    px(d, 17, 17, 2, 11, "#eab308")
    # Iconic sweeping tall curved GOLDEN HORNS!
    d.line([(13, 10), (9, 5), (8, 1)], fill=hex_rgba("#eab308"), width=2)
    d.line([(23, 10), (27, 5), (28, 1)], fill=hex_rgba("#eab308"), width=2)
    px(d, 7, 1, 2, 2, "#fef08a"); px(d, 27, 1, 2, 2, "#fef08a")
    # Head & helmet
    px(d, 13, 8, 10, 8, "#f2c6a0")
    px(d, 12, 7, 12, 3, "#eab308")
    px(d, 14, 11, 2, 1, "#4ade80"); px(d, 20, 11, 2, 1, "#4ade80")
    # Glowing cyan-emerald Chitauri scepter
    px(d, 5, 11, 2, 24, "#eab308")
    d.polygon([(6, 6), (9, 10), (6, 14), (3, 10)], fill=hex_rgba("#38bdf8"))
    px(d, 5, 9, 2, 2, "#e0f7ff")
    save_sprite("loki", img, "#061e12")


def draw_drone() -> None:
    img = Image.new("RGBA", (30, 30), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Floating angular chrome drone
    d.polygon([(15, 3), (24, 10), (22, 21), (15, 25), (8, 21), (6, 10)], fill=hex_rgba("#64748b"))
    d.polygon([(15, 5), (21, 10), (19, 18), (15, 21), (11, 18), (9, 10)], fill=hex_rgba("#94a3b8"))
    px(d, 11, 9, 8, 3, "#0f172a")
    px(d, 12, 10, 2, 1, "#ff2e4c"); px(d, 16, 10, 2, 1, "#ff2e4c")
    px(d, 13, 15, 4, 4, "#ff2e4c"); px(d, 14, 16, 2, 2, "#fecdd3")
    # Jet fins & thruster glow
    px(d, 3, 11, 4, 7, "#334155"); px(d, 23, 11, 4, 7, "#334155")
    px(d, 12, 24, 6, 3, "#ff5268"); px(d, 13, 27, 4, 2, "#fde047")
    save_sprite("drone", img, "#0f0e1a")


def draw_ultron() -> None:
    img = Image.new("RGBA", (38, 40), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Heavy metallic legs
    px(d, 12, 28, 5, 9, "#475569"); px(d, 21, 28, 5, 9, "#475569")
    px(d, 13, 30, 3, 2, "#ff2e4c"); px(d, 22, 30, 3, 2, "#ff2e4c")
    # Broad chrome shoulders & torso
    px(d, 9, 13, 20, 15, "#64748b")
    px(d, 11, 14, 16, 10, "#cbd5e1")
    px(d, 16, 17, 6, 5, "#ff2e4c"); px(d, 17, 18, 4, 3, "#fecdd3")  # crimson core
    px(d, 13, 24, 12, 3, "#334155")
    # Armored claws & energy glow
    px(d, 4, 14, 6, 10, "#94a3b8"); px(d, 28, 14, 6, 10, "#94a3b8")
    px(d, 3, 23, 5, 5, "#475569"); px(d, 30, 23, 5, 5, "#475569")
    px(d, 3, 27, 2, 2, "#ff2e4c"); px(d, 33, 27, 2, 2, "#ff2e4c")
    # Iconic glowing Ultron head + ear vents
    px(d, 13, 4, 12, 9, "#cbd5e1")
    px(d, 11, 6, 2, 4, "#ff2e4c"); px(d, 25, 6, 2, 4, "#ff2e4c")
    px(d, 14, 7, 10, 2, "#0f172a")
    px(d, 15, 7, 3, 2, "#ff2e4c"); px(d, 20, 7, 3, 2, "#ff2e4c")
    px(d, 16, 10, 6, 2, "#ff2e4c")
    save_sprite("ultron", img, "#140b14")


def draw_outrider() -> None:
    img = Image.new("RGBA", (30, 30), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Four-armed dark violet alien beast
    px(d, 8, 21, 5, 7, "#1e1b4b"); px(d, 17, 21, 5, 7, "#1e1b4b")
    px(d, 9, 11, 12, 11, "#312e81")
    px(d, 11, 12, 8, 6, "#4338ca")
    # 4 feral clawed arms!
    px(d, 4, 11, 5, 3, "#312e81"); px(d, 2, 14, 4, 4, "#a855f7")
    px(d, 4, 18, 5, 3, "#1e1b4b"); px(d, 21, 11, 5, 3, "#312e81")
    px(d, 21, 18, 5, 3, "#1e1b4b"); px(d, 24, 14, 4, 4, "#a855f7")
    # Feral glowing violet head
    px(d, 10, 4, 10, 8, "#312e81")
    px(d, 11, 7, 3, 1, "#e879f9"); px(d, 16, 7, 3, 1, "#e879f9")
    px(d, 12, 10, 6, 1, "#e2e8f0")
    save_sprite("outrider", img, "#0b071e")


def draw_proxima() -> None:
    img = Image.new("RGBA", (34, 36), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    px(d, 12, 25, 4, 9, "#1e1b4b"); px(d, 18, 25, 4, 9, "#1e1b4b")
    px(d, 11, 14, 12, 12, "#1e3a5f")
    px(d, 13, 15, 8, 7, "#0e7490")
    px(d, 11, 22, 12, 2, "#38bdf8")
    # Curved navy horns
    d.line([(12, 8), (8, 2)], fill=hex_rgba("#1e1b4b"), width=2)
    d.line([(22, 8), (26, 2)], fill=hex_rgba("#1e1b4b"), width=2)
    px(d, 12, 6, 10, 8, "#c7d2fe")
    px(d, 13, 9, 2, 1, "#38bdf8"); px(d, 19, 9, 2, 1, "#38bdf8")
    # Glowing icy-cyan spear
    d.line([(4, 28), (11, 8)], fill=hex_rgba("#67e8f9"), width=2)
    px(d, 9, 4, 4, 5, "#e0f7ff")
    save_sprite("proxima", img, "#080c1f")


def draw_corvus() -> None:
    img = Image.new("RGBA", (34, 36), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Tattered charcoal assassin cloak
    d.polygon([(11, 14), (24, 14), (28, 34), (7, 34)], fill=hex_rgba("#27272a"))
    d.polygon([(13, 15), (22, 15), (23, 30), (11, 30)], fill=hex_rgba("#3f3f46"))
    px(d, 14, 18, 6, 2, "#eab308")
    # Hooded head
    px(d, 12, 5, 10, 10, "#18181b")
    px(d, 14, 8, 6, 5, "#a1a1aa")
    px(d, 15, 10, 2, 1, "#fde047"); px(d, 18, 10, 2, 1, "#fde047")
    # Golden crescent Glaive polearm!
    d.line([(5, 31), (13, 11)], fill=hex_rgba("#a16207"), width=2)
    d.arc([2, 2, 16, 16], start=110, end=310, fill=hex_rgba("#facc15"), width=3)
    save_sprite("corvus", img, "#0c0a09")


def draw_cull() -> None:
    img = Image.new("RGBA", (40, 40), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    px(d, 10, 29, 7, 8, "#334155"); px(d, 23, 29, 7, 8, "#334155")
    px(d, 8, 11, 24, 19, "#475569")
    px(d, 11, 13, 18, 12, "#64748b")
    px(d, 6, 10, 8, 6, "#d97706"); px(d, 26, 10, 8, 6, "#d97706")  # bronze pauldrons
    # Giant orange chain-hammer axe
    px(d, 2, 18, 8, 9, "#78350f"); px(d, 1, 19, 3, 7, "#fb923c")
    px(d, 31, 14, 7, 13, "#475569")
    px(d, 14, 3, 12, 9, "#64748b")
    px(d, 16, 6, 2, 1, "#fb923c"); px(d, 22, 6, 2, 1, "#fb923c")
    px(d, 16, 9, 8, 2, "#1e293b")
    save_sprite("cull", img, "#140e0e")


def draw_maw() -> None:
    img = Image.new("RGBA", (32, 36), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Floating dark navy robes
    d.polygon([(11, 13), (21, 13), (25, 33), (7, 33)], fill=hex_rgba("#1e293b"))
    d.polygon([(13, 14), (19, 14), (20, 31), (12, 31)], fill=hex_rgba("#334155"))
    px(d, 14, 13, 4, 18, "#60a5fa")
    # Pale alien psychic head
    px(d, 12, 4, 8, 9, "#cbd5e1")
    px(d, 13, 7, 2, 1, "#38bdf8"); px(d, 17, 7, 2, 1, "#38bdf8")
    # Floating icy-blue telekinetic hands
    px(d, 5, 16, 5, 4, "#38bdf8"); pset(d, 4, 17, "#e0f7ff")
    px(d, 22, 14, 5, 4, "#38bdf8"); pset(d, 27, 15, "#e0f7ff")
    save_sprite("maw", img, "#0a0e1f")


def draw_thanos() -> None:
    img = Image.new("RGBA", (44, 44), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Heavy gold & navy boots/legs
    px(d, 12, 32, 7, 9, "#1e293b"); px(d, 25, 32, 7, 9, "#1e293b")
    px(d, 12, 37, 7, 4, "#eab308"); px(d, 25, 37, 7, 4, "#eab308")
    # Broad Titan armor torso (navy + gold)
    px(d, 9, 13, 26, 20, "#1e1b4b")
    px(d, 11, 14, 22, 10, "#eab308")
    px(d, 14, 16, 16, 6, "#ca8a04")
    px(d, 12, 26, 20, 4, "#eab308")
    # Purple Titan right arm
    px(d, 31, 15, 8, 12, "#7e22ce"); px(d, 32, 25, 7, 6, "#9333ea")
    # ICONIC GOLDEN INFINITY GAUNTLET with all 5 sparkling Stones!
    px(d, 3, 15, 8, 14, "#eab308"); px(d, 4, 16, 6, 10, "#facc15")
    px(d, 2, 24, 9, 6, "#fbbf24")
    pset(d, 4, 25, "#c084fc")  # Power
    pset(d, 6, 25, "#38bdf8")  # Space
    pset(d, 8, 25, "#ef4444")  # Reality
    pset(d, 5, 27, "#4ade80")  # Time
    pset(d, 7, 27, "#fb923c")  # Soul
    # Iconic purple jaw + gold helmet!
    px(d, 15, 4, 14, 10, "#9333ea")
    px(d, 14, 3, 16, 4, "#eab308")
    px(d, 17, 8, 2, 1, "#38bdf8"); px(d, 25, 8, 2, 1, "#38bdf8")
    px(d, 17, 11, 10, 2, "#6b21a8")  # ridges
    save_sprite("thanos", img, "#1a0826")


def draw_doom() -> None:
    img = Image.new("RGBA", (44, 44), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Grand flowing emerald Latverian cape
    d.polygon([(8, 13), (36, 13), (40, 41), (4, 41)], fill=hex_rgba("#14532d"))
    d.polygon([(11, 15), (33, 15), (35, 38), (9, 38)], fill=hex_rgba("#166534"))
    # Armored silver plate legs & tunic
    px(d, 14, 31, 6, 10, "#94a3b8"); px(d, 24, 31, 6, 10, "#94a3b8")
    px(d, 12, 14, 20, 17, "#94a3b8")
    px(d, 14, 15, 16, 11, "#cbd5e1")
    px(d, 13, 14, 18, 16, "#15803d")  # green tabard
    px(d, 16, 14, 12, 18, "#16a34a")
    px(d, 12, 14, 4, 4, "#eab308"); px(d, 28, 14, 4, 4, "#eab308")  # gold cape clasps!
    px(d, 12, 26, 20, 3, "#78350f"); px(d, 20, 26, 4, 3, "#eab308")
    # Crackling emerald mystic flames in BOTH hands!
    px(d, 5, 17, 7, 10, "#94a3b8"); px(d, 32, 17, 7, 10, "#94a3b8")
    d.ellipse([1, 18, 10, 29], fill=hex_rgba("#22c55e"))
    d.ellipse([3, 20, 8, 26], fill=hex_rgba("#bbf7d0"))
    d.ellipse([34, 18, 43, 29], fill=hex_rgba("#22c55e"))
    d.ellipse([36, 20, 41, 26], fill=hex_rgba("#bbf7d0"))
    # Iconic Hood + Iron Faceplate Mask + glowing green eyes!
    d.polygon([(12, 13), (15, 2), (29, 2), (32, 13)], fill=hex_rgba("#166534"))
    px(d, 15, 5, 14, 9, "#cbd5e1")
    px(d, 17, 8, 3, 2, "#052e16"); px(d, 24, 8, 3, 2, "#052e16")
    px(d, 18, 8, 2, 1, "#4ade80"); px(d, 24, 8, 2, 1, "#4ade80")
    px(d, 18, 12, 8, 2, "#64748b")  # metal grill
    save_sprite("doom", img, "#041c10")


def main() -> None:
    build_bg_newyork()
    build_bg_sokovia()
    build_bg_titan()
    build_bg_doom()
    for fn in (
        draw_ironman, draw_thor, draw_cap, draw_widow, draw_hawkeye, draw_hulk,
        draw_chitauri, draw_loki, draw_drone, draw_ultron,
        draw_outrider, draw_proxima, draw_corvus, draw_cull, draw_maw,
        draw_thanos, draw_doom,
    ):
        fn()
    print(f"Generated 4 pixel-art arenas ({BG_OUT}) & 17 pixel-art sprites ({SPRITE_OUT}) cleanly!")


if __name__ == "__main__":
    main()
