# CODEX BRIEF — Avengers Multiverse 2D Pixel-Art Action RPG

> Build an **original, playable, under-5-minute 2D pixel-art Action RPG** (web build — HTML5 Canvas + JS/CSS, zero build tools, works offline) inspired by *MARVEL Tōkon: Fighting Souls* using the **provided 16-bit pixel-art assets** in `./assets/`.

---

## 1. Story
Doctor Doom has torn open the multiverse and pulled back the Avengers' old enemies. **One hero must fight through them alone to reach him. Only then does an AI partner arrive.**

## 2. Hard Rules (MUST follow ALL)
1. **Under 5 minutes:** One full match must finish under `5:00` (e.g., hard `4:30` / `270s` clock) with a clear **Win** or **Loss** screen.
2. **20-second clarity:** A first-time player must understand controls, objective, and danger within 20 seconds (clear hero pick, diegetic enemy attack telegraphs, minimal on-screen action hints).
3. **Solo before Doom:** ALL villains before Doctor Doom must come from the Avengers movies and be fought **strictly solo** (no AI helper in Acts 1–3!).
4. **AI joins ONLY for Doom:** An autonomous AI Avenger partner arrives ONLY in the final battle against Doctor Doom and **makes its own decisions** (flanking, dodging, intercepting hazards, regrouping when low HP, live floating intent badge).
5. **Teamwork required for Doom:** Doctor Doom **cannot** be defeated by solo button-mashing (e.g., shield blocks solo damage); defeating him requires true **teamwork** with the AI partner.
6. **Original core mechanic:** Design your own standout core combat/teamwork mechanic (do not just clone a generic beat-'em-up).
7. **Original art & sound:** Use the provided pixel-art sprites & procedural Web Audio chiptune/SFX for a **non-commercial class project**.
8. **Live demo ready:** Include a clean Pause menu with **Quick-Jump** buttons (`Act 1: Loki`, `Act 2: Ultron`, `Act 3: Thanos`, `Act 4: Doctor Doom + AI`) for live demoing.

## 3. Villain Pool (Avengers Movies → Final Boss)
- **Act 1 · New York (*The Avengers*, SOLO):** Chitauri Raiders → **Loki** (with illusion clones)
- **Act 2 · Sokovia (*Age of Ultron*, SOLO):** Ultron Drones → **Ultron Prime**
- **Act 3 · Titan (*Infinity War*, SOLO):** Outriders, **Proxima Midnight**, **Corvus Glaive**, **Cull Obsidian**, **Ebony Maw** → **Thanos (Infinity Gauntlet — 5 Stones: Power, Space, Reality, Time, Soul)**
- **Act 4 · Latverian Rift (FINALE, AI PARTNER JOINS):** **Doctor Doom**

## 4. Playable Avengers (Pick 1 — remaining hero becomes AI Partner vs Doom!)
| ID (`assets/sprites/<id>.png`) | Name | Role | Suggested Signature Skill | Default AI Partner |
|---|---|---|---|---|
| `ironman` | Iron Man | Zoning | Unibeam (piercing laser) | `cap` |
| `thor` | Thor | Breaker | Thunder Call (lightning AoE stun) | `ironman` |
| `cap` | Captain America | Parry | Shield Toss (ricochet stun) | `thor` |
| `widow` | Black Widow | Rush | Widow's Bite (electric stun) | `hawkeye` |
| `hawkeye` | Hawkeye | Sniper | Trick Volley (3-arrow fan) | `hulk` |
| `hulk` | Hulk | Tank | Thunderclap (shockwave knockback) | `widow` |

## 5. Provided Assets (True Grid-Locked 16-bit Pixel Art)
Render on a low-res virtual pixel buffer (recommended **`320×180`** or **`480×270`**) with `ctx.imageSmoothingEnabled = false` and CSS `image-rendering: pixelated;`.

### Processed Ready-to-Use Sprites (`assets/sprites/*.png`)
- **Heroes (Nano Banana → `pixelize.py`):** `ironman.png` (40×40), `thor.png` (42×42), `cap.png` (40×40), `widow.png` (38×38), `hawkeye.png` (40×40), `hulk.png` (48×48) — all natively face **RIGHT**.
- **Main Bosses (Nano Banana → `pixelize.py`):** `loki.png` (44×44), `ultron.png` (46×46), `thanos.png` (54×54), `doom.png` (54×54).
  - **IMPORTANT facing note:** `loki.png`, `ultron.png`, and `doom.png` natively face **LEFT** (flip horizontally only when moving/facing right!). `thanos.png` is front-facing.
- **Minions & Black Order:** `chitauri.png`, `drone.png`, `outrider.png`, `proxima.png`, `corvus.png`, `cull.png`, `maw.png` (ready now; can be swapped anytime with Nano Banana originals via `tools/pixelize.py`).

### Arena Backdrops (`assets/bg/*.png`, `320×180`, 16:9)
- `bg_newyork.png` — Rain-slicked neon New York plaza
- `bg_sokovia.png` — Storm-lit floating Sokovia steel bridge courtyard
- `bg_titan.png` — Ruined alien Titan battlefield with shattered moon
- `bg_doom.png` — Latverian Rift castle courtyard with emerald arcane seal

### Raw High-Res Nano Banana Originals (`assets/raw/*.png`)
- Included for reference or re-processing with **`tools/pixelize.py`** (strips `#FF00FF` magenta backgrounds, protects Thanos's purple skin, quantizes via `FASTOCTREE` to preserve tiny vivid accents like Ultron's red eyes & Thanos's 5 Infinity Stones, snaps to crisp pixel grid + 1px dark chromatic outline).

## 6. Design Questions Your Build & README MUST Clearly Answer
1. **What hard choices does the player face?** (e.g., risk/reward upgrade tradeoffs, heal vs burst resource spend, revive partner vs pressure boss)
2. **How does the game change from the first fight to the last?** (progression across Acts 1 → 4)
3. **What are the exact win and lose conditions?**
4. **What can a skilled player do that a beginner wouldn't?**

## 7. Previous Iteration Reference (Do NOT copy blindly — build your own standout RPG!)
An earlier baseline built a top-down 2.5D Action RPG using `Soul Tether` (pincer beam geometry between player & AI partner opposite Doom to crack his Latverian Aegis) + `Rift Break` dash-parry + between-Act 2-choice RPG tradeoff cards + `E` Dual Finisher. Feel free to **re-imagine the RPG feel, combat depth, animations, pacing, level-ups, UI, and core teamwork mechanic** to make your version even stronger!

## 8. Deliverable
A clean, runnable web build inside the project folder (`index.html`, `style.css`, `src/*.js`, `README.md`), tested with zero console errors or 404s.
