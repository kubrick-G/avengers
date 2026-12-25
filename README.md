# AVENGERS RIFT — *Pixel Souls* (2D Pixel-Art Action RPG)

A crisp, true **320×180 (upscaled nearest-neighbor)** 16-bit pixel-art Action RPG inspired by *MARVEL Tōkon: Fighting Souls* and built for the **MVP - Rush** challenge.

> **Kept separate from `version1/` and `version2/`** so all versions remain intact and playable!

## Quick Start
Open `pixel-rpg/index.html` directly (or serve `c:\Users\Jothi N\Downloads\Marvel Game` via `python -m http.server 8765` and visit `http://localhost:8765/pixel-rpg/`).

## Real Pixel-Art Asset Pipeline (Nano Banana Ready!)
1. **Default Build (Works Right Now):** `tools/build_pixel_art.py` generates **4 original 320×180 top-down arenas** (`bg_newyork`, `bg_sokovia`, `bg_titan`, `bg_doom`) and **17 original 16-bit character sprites** with chromatic outlines, Bayer dithering, and strict 24–32 color palettes.
2. **Swap in Nano Banana (Gemini) Art Anytime:**
   - Drop your raw Nano Banana images into `pixel-rpg/assets/raw/` named `ironman.png`, `thor.png`, `cap.png`, `widow.png`, `hawkeye.png`, `hulk.png`, `loki.png`, `ultron.png`, `thanos.png`, `doom.png`, `chitauri.png`, `drone.png`, `outrider.png`, `proxima.png`, `corvus.png`, `cull.png`, `maw.png`, and `bg_newyork.png`, `bg_sokovia.png`, `bg_titan.png`, `bg_doom.png`.
   - Run:
     ```bash
     python tools/pixelize.py
     ```
   - `pixelize.py` removes `#FF00FF` chroma backgrounds via flood fill + despill, crops tight, bottom-aligns feet onto true pixel grids (`40×40`–`54×54` sprites, `320×180` arenas), quantizes to strict retro palettes (eliminating AI color bloat & JPEG fuzz!), adds a 1px dark chromatic outline, and prints before/after color counts!

## Controls
- **Move:** `WASD` or Arrow Keys
- **3-Hit Combo:** `J` / `Z` / Left-Click
- **Heavy Lunge:** `K` / `X` / Right-Click
- **Signature Skill:** `L` / `C`
- **Dash / Perfect Rift Parry:** `Shift` / `Space` / `V` *(dash near a golden `!` telegraph to reflect & stun!)*
- **Soul Heal (50 Soul):** `Q`
- **Rift Nova AoE (100 Soul):** `R`
- **Dual Soul Finisher (Act 4 vs Doom):** `E`
- **Pause / Live Demo Quick-Jump:** `Esc`

## Core Original Mechanic: **Soul Tether**
- **Acts 1–3 (Solo):** Dash-Parry golden `!` flashes for **Rift Break**, collect XP orbs to level up, and choose **1 of 2 tradeoff RPG Upgrade Cards** between every Act!
- **Act 4 (Doctor Doom + Autonomous AI Partner):** Doom’s **Latverian Aegis** blocks 85% of solo damage. Your autonomous AI Partner flanks Doom opposite you with live intent badges (`FLANKING DOOM`, `INTERCEPTING`, `DODGING`, `REGROUPING`, `SYNC READY! [E]`). Holding opposite angles locks the crackling **Soul Tether** beam right through Doom, shattering his Aegis so you can unleash the **Dual Soul Finisher (`E`)**!
