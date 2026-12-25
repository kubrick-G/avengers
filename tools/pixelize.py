"""
pixelize.py — True Pixel-Art Post-Processor for Nano Banana raw outputs.

Converts high-res AI "pixel-art-style" images into genuine, grid-locked,
palette-quantized 16-bit pixel art assets with crisp RGBA transparency.
Prints before/after resolution & unique color count for transparency.

Usage:
  python pixelize.py
"""
from __future__ import annotations

import os
from collections import deque
from pathlib import Path
from typing import Tuple

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "assets" / "raw"
SPRITE_OUT = ROOT / "assets" / "sprites"
BG_OUT = ROOT / "assets" / "bg"

SPRITE_OUT.mkdir(parents=True, exist_ok=True)
BG_OUT.mkdir(parents=True, exist_ok=True)

# (raw_filename_stem, output_width, output_height, max_colors, outline_rgba)
SPRITE_SPECS = {
    # The raw character art contains readable armor panels, faces, hands, and
    # energy effects.  The previous 38-54px targets collapsed those details
    # into too few canvas pixels, especially on the tall Iron Man source.
    # These larger targets keep the same pixel-grid treatment while retaining
    # more of the source silhouette and shading at the game's 320x180 scale.
    "ironman": (56, 56, 40, (18, 10, 28, 255)),
    "thor": (58, 58, 40, (14, 14, 30, 255)),
    "cap": (56, 56, 40, (12, 16, 36, 255)),
    "widow": (54, 54, 36, (12, 10, 24, 255)),
    "hawkeye": (56, 56, 36, (18, 10, 32, 255)),
    "hulk": (64, 64, 36, (10, 22, 14, 255)),
    "loki": (62, 62, 40, (10, 24, 16, 255)),
    "ultron": (64, 64, 44, (16, 12, 20, 255)),
    "thanos": (72, 72, 44, (22, 10, 32, 255)),
    "doom": (72, 72, 44, (10, 24, 18, 255)),
    "chitauri": (36, 36, 20, (16, 16, 28, 255)),
    "drone": (34, 34, 20, (16, 12, 22, 255)),
    "outrider": (36, 36, 20, (14, 10, 28, 255)),
    "proxima": (40, 40, 22, (14, 14, 34, 255)),
    "corvus": (42, 42, 22, (16, 14, 12, 255)),
    "cull": (48, 48, 22, (18, 14, 16, 255)),
    "maw": (40, 40, 22, (14, 16, 30, 255)),
}

BG_SPECS = {
    "bg_newyork": (320, 180, 32),
    "bg_sokovia": (320, 180, 32),
    "bg_titan": (320, 180, 32),
    "bg_doom": (320, 180, 32),
}


def count_unique_colors(img: Image.Image) -> int:
    rgba = img.convert("RGBA")
    arr = np.array(rgba)
    visible = arr[arr[:, :, 3] > 16][:, :3]
    if len(visible) == 0:
        return 0
    packed = (
        (visible[:, 0].astype(np.uint32) << 16)
        | (visible[:, 1].astype(np.uint32) << 8)
        | visible[:, 2].astype(np.uint32)
    )
    return int(np.unique(packed).size)


def remove_background_flood(img: Image.Image, tol: float = 78.0) -> Image.Image:
    """Remove solid background using border-seed flood fill + magenta spill cleanup."""
    rgba = np.array(img.convert("RGBA"), dtype=np.float32)
    h, w, _ = rgba.shape

    # Sample border corners to determine dominant background color
    samples = [
        rgba[2, 2, :3],
        rgba[2, w - 3, :3],
        rgba[h - 3, 2, :3],
        rgba[h - 3, w - 3, :3],
        rgba[2, w // 2, :3],
        rgba[h - 3, w // 2, :3],
        rgba[h // 2, 2, :3],
        rgba[h // 2, w - 3, :3],
    ]
    bg_rgb = np.median(np.array(samples), axis=0)

    # Also detect strong magenta chroma key (#ff00ff family)
    rgb = rgba[:, :, :3]
    dist_bg = np.sqrt(np.sum((rgb - bg_rgb) ** 2, axis=2))
    is_magenta = (rgb[:, :, 0] > 150) & (rgb[:, :, 2] > 130) & (rgb[:, :, 1] < 120)

    # Determine if background itself is magenta-like
    bg_is_magenta = (bg_rgb[0] > 150) and (bg_rgb[2] > 130) and (bg_rgb[1] < 120)

    # Mask of candidate background pixels
    cand = (dist_bg < tol) | (is_magenta if bg_is_magenta else np.zeros((h, w), dtype=bool))

    # BFS flood fill from all border pixels matching candidate
    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if cand[0, x] and not visited[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if cand[h - 1, x] and not visited[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if cand[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if cand[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    out = rgba.astype(np.uint8)
    out[visited, 3] = 0

    # Clean interior enclosed magenta islands only when key is pure magenta (strict threshold protects purple skin like Thanos!)
    if bg_is_magenta:
        strong_mag = (
            (rgb[:, :, 0] > 218)
            & (rgb[:, :, 2] > 205)
            & (rgb[:, :, 1] < 65)
            & (dist_bg < 55)
        )
        out[strong_mag, 3] = 0

        # Despill ONLY strong pinkish boundary pixels directly adjacent to transparent background
        transparent = out[:, :, 3] == 0
        adj = np.zeros((h, w), dtype=bool)
        adj[1:, :] |= transparent[:-1, :]
        adj[:-1, :] |= transparent[1:, :]
        adj[:, 1:] |= transparent[:, :-1]
        adj[:, :-1] |= transparent[:, 1:]
        fringe = (out[:, :, 3] > 0) & adj & (rgb[:, :, 0] > 160) & (rgb[:, :, 2] > 140) & (rgb[:, :, 1] < 80)
        out[fringe, 0] = np.clip(out[fringe, 0].astype(np.int32) - 55, 0, 255).astype(np.uint8)
        out[fringe, 2] = np.clip(out[fringe, 2].astype(np.int32) - 55, 0, 255).astype(np.uint8)

    return Image.fromarray(out, mode="RGBA")


def crop_to_content(img: Image.Image, pad: int = 2) -> Image.Image:
    arr = np.array(img)
    ys, xs = np.where(arr[:, :, 3] > 24)
    if len(xs) == 0:
        return img
    y0 = max(0, int(ys.min()) - pad)
    y1 = min(arr.shape[0], int(ys.max()) + 1 + pad)
    x0 = max(0, int(xs.min()) - pad)
    x1 = min(arr.shape[1], int(xs.max()) + 1 + pad)
    return img.crop((x0, y0, x1, y1))


def center_mode_downsample(img: Image.Image, target_w: int, target_h: int) -> Image.Image:
    """
    Downsample cleanly by fitting aspect ratio inside (target_w - 2, target_h - 2),
    bottom-aligned so RPG feet stand firmly on the ground baseline.
    Uses box sampling for clean clusters then hard alpha threshold for crisp pixels.
    """
    inner_w = target_w - 2
    inner_h = target_h - 2
    sw, sh = img.size
    scale = min(inner_w / max(1, sw), inner_h / max(1, sh))
    nw = max(1, int(round(sw * scale)))
    nh = max(1, int(round(sh * scale)))

    # Premultiply alpha before resizing to prevent color bleeding from transparent borders
    arr = np.array(img, dtype=np.float32)
    alpha = arr[:, :, 3:4] / 255.0
    arr[:, :, :3] *= alpha
    pm = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGBA")
    resized = pm.resize((nw, nh), Image.Resampling.BILINEAR)

    r_arr = np.array(resized, dtype=np.float32)
    ra = r_arr[:, :, 3:4] / 255.0
    safe_a = np.where(ra > 0.08, ra, 1.0)
    r_arr[:, :, :3] = np.clip(r_arr[:, :, :3] / safe_a, 0, 255)
    # Hard alpha snap -> NO fuzzy edges!
    r_arr[:, :, 3] = np.where(r_arr[:, :, 3] >= 120, 255, 0)

    canvas = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    ox = (target_w - nw) // 2
    oy = target_h - 1 - nh  # bottom-aligned feet
    canvas.paste(Image.fromarray(r_arr.astype(np.uint8), mode="RGBA"), (ox, oy))
    return canvas


def quantize_sprite(img: Image.Image, max_colors: int) -> Image.Image:
    """Quantize ONLY opaque pixels to a strict retro palette (no dithering)."""
    arr = np.array(img)
    alpha = arr[:, :, 3]
    mask = alpha > 128
    if not np.any(mask):
        return img

    rgb_only = Image.fromarray(arr[:, :, :3], mode="RGB")
    # FASTOCTREE preserves tiny vivid accents (Ultron's red eyes/core, Thanos's 5 Infinity Stones!) better than MEDIANCUT
    q = rgb_only.quantize(colors=max_colors, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    q_rgb = np.array(q.convert("RGB"))
    out = np.zeros_like(arr)
    out[mask, :3] = q_rgb[mask]
    out[mask, 3] = 255
    return Image.fromarray(out, mode="RGBA")


def add_pixel_outline(img: Image.Image, color: Tuple[int, int, int, int]) -> Image.Image:
    arr = np.array(img)
    h, w, _ = arr.shape
    opaque = arr[:, :, 3] > 128
    out = arr.copy()
    for y in range(h):
        for x in range(w):
            if opaque[y, x]:
                continue
            for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= ny < h and 0 <= nx < w and opaque[ny, nx]:
                    out[y, x] = color
                    break
    return Image.fromarray(out, mode="RGBA")


# Filename aliases so descriptive names work automatically without renaming
ALIASES = {
    "iron_man_pixel": "ironman",
    "iron_man": "ironman",
    "thor_pixel": "thor",
    "captain_america_pixel": "cap",
    "captain_america": "cap",
    "cap_pixel": "cap",
    "black_widow_pixel": "widow",
    "black_widow": "widow",
    "widow_pixel": "widow",
    "hawkeye_pixel": "hawkeye",
    "hulk_pixel": "hulk",
    "loki_pixel": "loki",
    "ultron_pixel": "ultron",
    "ultron_prime_pixel": "ultron",
    "thanos_pixel": "thanos",
    "doctor_doom_pixel": "doom",
    "doom_pixel": "doom",
    "chitauri_pixel": "chitauri",
    "drone_pixel": "drone",
    "ultron_drone_pixel": "drone",
    "outrider_pixel": "outrider",
    "proxima_pixel": "proxima",
    "proxima_midnight_pixel": "proxima",
    "corvus_pixel": "corvus",
    "corvus_glaive_pixel": "corvus",
    "cull_pixel": "cull",
    "cull_obsidian_pixel": "cull",
    "maw_pixel": "maw",
    "ebony_maw_pixel": "maw",
    "newyork": "bg_newyork",
    "new_york": "bg_newyork",
    "sokovia": "bg_sokovia",
    "titan": "bg_titan",
    "latveria": "bg_doom",
    "doom_arena": "bg_doom",
}


def process_sprite(path: Path, out_stem: str, spec: Tuple[int, int, int, Tuple[int, int, int, int]]) -> None:
    tw, th, colors, outline = spec
    raw = Image.open(path)
    before_colors = count_unique_colors(raw)
    cleaned = remove_background_flood(raw)
    cropped = crop_to_content(cleaned, pad=4)
    snapped = center_mode_downsample(cropped, tw, th)
    pal = quantize_sprite(snapped, colors)
    final = add_pixel_outline(pal, outline)
    after_colors = count_unique_colors(final)

    out_path = SPRITE_OUT / f"{out_stem}.png"
    final.save(out_path, optimize=True)
    print(f"[SPRITE] {out_stem:10s} ({path.name}) | {raw.size[0]}x{raw.size[1]} ({before_colors:6d} colors) -> {tw}x{th} ({after_colors:2d} colors)")


def process_bg(path: Path, out_stem: str, spec: Tuple[int, int, int]) -> None:
    tw, th, colors = spec
    raw = Image.open(path).convert("RGB")
    before_colors = count_unique_colors(raw)

    # Center-crop to exact target aspect ratio
    sw, sh = raw.size
    target_ratio = tw / th
    src_ratio = sw / sh
    if src_ratio > target_ratio:
        nw = int(sh * target_ratio)
        x0 = (sw - nw) // 2
        cropped = raw.crop((x0, 0, x0 + nw, sh))
    else:
        nh = int(sw / target_ratio)
        y0 = (sh - nh) // 2
        cropped = raw.crop((0, y0, sw, y0 + nh))

    small = cropped.resize((tw, th), Image.Resampling.BILINEAR)
    q = small.quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    final = q.convert("RGB")
    after_colors = count_unique_colors(final)

    out_path = BG_OUT / f"{out_stem}.png"
    final.save(out_path, optimize=True)
    print(f"[BG]     {out_stem:10s} ({path.name}) | {raw.size[0]}x{raw.size[1]} ({before_colors:6d} colors) -> {tw}x{th} ({after_colors:2d} colors)")


def main() -> None:
    if not RAW_DIR.exists():
        print(f"No raw directory found at {RAW_DIR}")
        return

    found = 0
    for p in sorted(RAW_DIR.iterdir()):
        if not p.is_file() or p.suffix.lower() not in (".png", ".jpg", ".jpeg", ".webp"):
            continue
        stem = p.stem.lower()
        target = ALIASES.get(stem, stem)
        if target in SPRITE_SPECS:
            process_sprite(p, target, SPRITE_SPECS[target])
            found += 1
        elif target in BG_SPECS:
            process_bg(p, target, BG_SPECS[target])
            found += 1
        else:
            print(f"[SKIP]   Unrecognized filename: {p.name}")

    print(f"\nProcessed {found} pixel-art assets cleanly.")


if __name__ == "__main__":
    main()
