/* =========================================================
   AVENGERS RIFT: PIXEL SOULS — True 320×180 Pixel Renderer
   Loads crisp PNG sprites & arenas with imageSmoothingEnabled=false
   Y-sorted top-down 3/4 depth, Soul Tether laser, parry "!",
   pixel slash arcs, hit flashes, & Team Finisher cutscene!
   ========================================================= */
window.PIXEL_RENDER = (function () {
  const { VW, VH, HEROES, ARENA } = window.PIXEL_DATA;
  const RENDER_SCALE = 2;
  const WALK_SHEETS = {
    ironman: 'assets/sprites/heroes/iron_man_walk.png',
    thor: 'assets/sprites/heroes/thor_walk.png',
    cap: 'assets/sprites/heroes/captain_america_walk.png',
    widow: 'assets/sprites/heroes/black_widow_walk.png',
    hawkeye: 'assets/sprites/heroes/hawkeye_walk.png',
    hulk: 'assets/sprites/heroes/hulk_walk.png',
    loki: 'assets/sprites/villains/loki_walk.png',
    ultron: 'assets/sprites/villains/ultron_walk.png',
    thanos: 'assets/sprites/villains/thanos_walk.png',
    doom: 'assets/sprites/villains/doctor_doom_walk.png',
    chitauri: 'assets/sprites/subvillains/chitauri_walk.png',
    drone: 'assets/sprites/subvillains/drone_walk.png',
    outrider: 'assets/sprites/subvillains/outrider_walk.png',
    proxima: 'assets/sprites/subvillains/proxima_walk.png',
    corvus: 'assets/sprites/subvillains/corvus_walk.png',
    cull: 'assets/sprites/subvillains/cull_walk.png',
    maw: 'assets/sprites/subvillains/maw_walk.png',
  };
  const ATTACK_SHEETS = {
    loki: 'assets/sprites/villains/loki_attack.png',
    ultron: 'assets/sprites/villains/ultron_attack.png',
    thanos: 'assets/sprites/villains/thanos_attack.png',
    doom: 'assets/sprites/villains/doctor_doom_attack.png',
    chitauri: 'assets/sprites/subvillains/chitauri_attack.png',
    drone: 'assets/sprites/subvillains/drone_attack.png',
    outrider: 'assets/sprites/subvillains/outrider_attack.png',
    proxima: 'assets/sprites/subvillains/proxima_attack.png',
    corvus: 'assets/sprites/subvillains/corvus_attack.png',
    cull: 'assets/sprites/subvillains/cull_attack.png',
    maw: 'assets/sprites/subvillains/maw_attack.png',
  };
  const SUBVILLAIN_SPRITES = {
    chitauri: 'assets/sprites/subvillains/chitauri.png',
    drone: 'assets/sprites/subvillains/drone.png',
    outrider: 'assets/sprites/subvillains/outrider.png',
    proxima: 'assets/sprites/subvillains/proxima.png',
    corvus: 'assets/sprites/subvillains/corvus.png',
    cull: 'assets/sprites/subvillains/cull.png',
    maw: 'assets/sprites/subvillains/maw.png',
  };
  const WALK_SCALE = {
    // Recommended gameplay height chart at neutral arena depth:
    // Hawkeye 58, Widow 60, Iron Man 62, Cap 63, Thor 68, Hulk 80,
    // Loki 64, Ultron 74, Thanos 88, Doom 78 logical pixels.
    ironman: 0.55, thor: 0.60, cap: 0.56, widow: 0.53, hawkeye: 0.52, hulk: 0.71,
    loki: 0.51, ultron: 0.57, thanos: 0.63, doom: 0.56,
    chitauri: 0.422, drone: 0.383, outrider: 0.438, proxima: 0.508,
    corvus: 0.508, cull: 0.563, maw: 0.500,
  };
  // Supporting villains use the single processed sprite fallback rather than
  // directional sheets, so give them the same neutral-depth height standard.
  const FALLBACK_BASE_HEIGHT = {
    chitauri: 54, drone: 49, outrider: 56, proxima: 65,
    corvus: 65, cull: 72, maw: 64,
  };
  // The generated sheets do not share one exact foot baseline. Normalize
  // each cell before drawing so frame changes do not make characters hop.
  const WALK_BOTTOMS = {
    ironman: [[105, 101, 115, 101], [115, 109, 109, 111], [115, 109, 109, 111], [113, 113, 115, 113]],
    thor: [[115, 113, 111, 109], [115, 115, 113, 113], [115, 111, 111, 113], [115, 111, 115, 111]],
    cap: [[115, 115, 115, 115], [115, 113, 115, 115], [115, 113, 115, 115], [115, 115, 115, 115]],
    widow: [[115, 115, 113, 113], [113, 113, 115, 113], [113, 113, 115, 113], [113, 113, 115, 113]],
    hawkeye: [[115, 115, 113, 113], [115, 113, 115, 115], [115, 115, 115, 113], [115, 113, 115, 113]],
    hulk: [[115, 113, 111, 111], [115, 115, 115, 115], [115, 115, 115, 115], [113, 113, 115, 113]],
    loki: [[115, 111, 115, 111], [115, 111, 111, 111], [115, 113, 111, 109], [113, 115, 115, 115]],
    ultron: [[115, 111, 115, 111], [115, 115, 115, 115], [115, 115, 115, 115], [115, 113, 115, 113]],
    thanos: [[115, 113, 115, 113], [115, 113, 115, 113], [115, 111, 115, 115], [115, 113, 115, 113]],
    doom: [[115, 113, 115, 113], [115, 113, 115, 115], [115, 113, 115, 115], [115, 113, 115, 113]],
  };
  const imgCache = {};
  const loaded = {};

  function loadAsset(key, path) {
    if (imgCache[key]) return imgCache[key];
    const img = new Image();
    img.onload = () => { loaded[key] = true; };
    img.src = path;
    imgCache[key] = img;
    return img;
  }

  function preloadAll() {
    ['penthouse_generated', 'church_generated', 'debris_generated', 'throne_generated'].forEach((k) =>
      loadAsset(k, `assets/bg/${k}.png`)
    );
    [
      'ironman', 'thor', 'cap', 'widow', 'hawkeye', 'hulk',
      'loki', 'ultron', 'thanos', 'doom',
    ].forEach((k) => loadAsset(k, `assets/sprites/${k}.png`));
    Object.entries(SUBVILLAIN_SPRITES).forEach(([key, path]) => loadAsset(key, path));
    Object.entries(WALK_SHEETS).forEach(([key, path]) => loadAsset(`walk_${key}`, path));
    Object.entries(ATTACK_SHEETS).forEach(([key, path]) => loadAsset(`attack_${key}`, path));
  }

  // Create crisp white flash sprite cache for classic 16-bit hit flash
  const flashCache = {};
  function getFlashSprite(key, img) {
    if (flashCache[key]) return flashCache[key];
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, c.width, c.height);
    flashCache[key] = c;
    return c;
  }

  function drawScene(ctx, state) {
    ctx.save();

    // Screen shake (integer pixel snap!)
    if (state.shake > 0.2) {
      const sx = Math.round((Math.random() - 0.5) * state.shake);
      const sy = Math.round((Math.random() - 0.5) * state.shake);
      ctx.translate(sx * RENDER_SCALE, sy * RENDER_SCALE);
    }

    // 1. Pixel-Art Arena Backdrop
    const act = state.currentActObj;
    const bgKey = act ? act.bg : 'penthouse_generated';
    const bgImg = imgCache[bgKey];
    ctx.imageSmoothingEnabled = true;
    if (bgImg && loaded[bgKey]) {
      ctx.drawImage(bgImg, 0, 0, VW * RENDER_SCALE, VH * RENDER_SCALE);
    } else {
      ctx.fillStyle = '#18182b';
      ctx.fillRect(0, 0, VW * RENDER_SCALE, VH * RENDER_SCALE);
    }

    // Keep gameplay in the existing 320x180 logical space while presenting
    // the detailed assets on a 640x360 surface.
    ctx.save();
    ctx.scale(RENDER_SCALE, RENDER_SCALE);
    ctx.imageSmoothingEnabled = true;

    // Subtle atmospheric live pixel details per Act
    drawArenaAtmosphere(ctx, bgKey, state.time);

    // 2. Ground rings & shockwaves
    for (const r of state.rings) {
      const pct = r.age / r.life;
      const rad = Math.round(r.maxR * (0.25 + pct * 0.75));
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - pct);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(Math.round(r.x), Math.round(r.y), rad, Math.round(rad * 0.62), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. ACT 4 SOUL TETHER BEAM (Core Original Teamwork Mechanic!)
    if (state.partner && !state.partner.downed && state.doom && !state.doom.dead) {
      drawSoulTether(ctx, state.player, state.partner, state.doom, state.tetherLocked, state.time);
    }

    // 4. XP / Soul Orbs
    for (const o of state.orbs) {
      const ox = Math.round(o.x);
      const oy = Math.round(o.y + Math.sin(state.time * 8 + o.seed) * 1.5);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(ox - 2, Math.round(o.y) + 2, 4, 2);
      ctx.fillStyle = o.color;
      ctx.fillRect(ox - 2, oy - 2, 4, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox - 1, oy - 1, 2, 2);
    }

    // 5. Y-Sorted Characters (Player, AI Partner, Villains)
    const drawList = [];
    if (state.player) {
      drawList.push({ y: state.player.y, type: 'player', obj: state.player });
    }
    if (state.partner) {
      drawList.push({ y: state.partner.y, type: 'partner', obj: state.partner });
    }
    for (const e of state.enemies) {
      if (!e.dead) drawList.push({ y: e.y, type: 'enemy', obj: e });
    }
    drawList.sort((a, b) => a.y - b.y);

    for (const item of drawList) {
      if (item.type === 'player') drawHero(ctx, item.obj, state.time, true, state.currentActObj);
      else if (item.type === 'partner') drawPartner(ctx, item.obj, state.time, state.currentActObj);
      else drawEnemy(ctx, item.obj, state.time, state.currentActObj);
    }

    // 6. Slash Arcs
    for (const sl of state.slashes) {
      const p = sl.age / sl.life;
      ctx.save();
      ctx.translate(Math.round(sl.x), Math.round(sl.y));
      ctx.rotate(sl.angle);
      ctx.globalAlpha = Math.max(0, 1 - p);
      ctx.strokeStyle = sl.color;
      ctx.lineWidth = Math.max(1, 3 * (1 - p));
      ctx.beginPath();
      ctx.arc(0, 0, sl.radius, -1.0, 1.0);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, sl.radius - 1, -0.75, 0.75);
      ctx.stroke();
      ctx.restore();
    }

    // 7. Projectiles
    for (const pr of state.projectiles) {
      const px = Math.round(pr.x);
      const py = Math.round(pr.y);
      ctx.fillStyle = pr.color;
      ctx.fillRect(px - pr.r, py - pr.r, pr.r * 2, pr.r * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px - 1, py - 1, 2, 2);
      if (pr.owner === 'enemy' && pr.parryable) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1;
        ctx.strokeRect(px - pr.r - 1, py - pr.r - 1, pr.r * 2 + 2, pr.r * 2 + 2);
      }
    }

    // 8. Pixel Particles
    for (const pt of state.particles) {
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.life);
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // 9. Floating Pixel Popups + Crisp Soul Tether Label (drawn ABOVE sprites!)
    if (state.partner && !state.partner.downed && state.doom && !state.doom.dead && state.tetherLocked) {
      ctx.font = 'bold 6px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000000';
      ctx.fillText('SOUL TETHER!', Math.round(state.doom.x) + 1, Math.round(state.doom.y - 47));
      ctx.fillStyle = '#fef08a';
      ctx.fillText('SOUL TETHER!', Math.round(state.doom.x), Math.round(state.doom.y - 48));
    }

    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    for (const pop of state.popups) {
      const a = Math.max(0, 1 - pop.age / pop.life);
      ctx.globalAlpha = a;
      const x = Math.round(pop.x);
      const y = Math.round(pop.y);
      ctx.fillStyle = '#000000';
      ctx.fillText(pop.text, x + 1, y + 1);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, x, y);
    }
    ctx.globalAlpha = 1;

    // 10. Dual Finisher Full-Screen Flash Cutscene!
    if (state.finisherTimer > 0) {
      drawFinisherOverlay(ctx, state);
    } else if (state.riftFlash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${Math.min(0.45, state.riftFlash * 2)})`;
      ctx.fillRect(0, 0, VW, VH);
    }

    ctx.restore();
    ctx.restore();
  }

  function drawArenaAtmosphere(ctx, bgKey, time) {
    if (bgKey === 'penthouse_generated') {
      // Crisp pixel rain streaks
      ctx.fillStyle = 'rgba(140, 220, 255, 0.28)';
      for (let i = 0; i < 20; i++) {
        const x = (i * 23 + Math.floor(time * 40)) % VW;
        const y = (i * 31 + Math.floor(time * 130)) % VH;
        ctx.fillRect(x, y, 1, 5);
      }
    } else if (bgKey === 'church_generated') {
      // Rising amber reactor sparks + occasional storm flash
      ctx.fillStyle = 'rgba(255, 190, 90, 0.55)';
      for (let i = 0; i < 12; i++) {
        const x = (i * 37 + Math.sin(time + i) * 8) % VW;
        const y = (VH - ((time * 28 + i * 19) % VH));
        ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
      }
      if (Math.sin(time * 3.1) > 0.985) {
        ctx.fillStyle = 'rgba(255, 240, 200, 0.14)';
        ctx.fillRect(0, 0, VW, 52);
      }
    } else if (bgKey === 'debris_generated') {
      // Drifting purple-gold embers
      for (let i = 0; i < 14; i++) {
        ctx.fillStyle = i % 2 ? '#fde68a' : '#c084fc';
        const x = (i * 29 + time * 14) % VW;
        const y = 52 + ((i * 17 + Math.sin(time * 2 + i) * 10 + VH) % 116);
        ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
    } else if (bgKey === 'throne_generated') {
      // Pulsing emerald arcane circle glow in center of courtyard
      ctx.save();
      ctx.strokeStyle = `rgba(56, 242, 126, ${0.22 + Math.sin(time * 4) * 0.12})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(160, 106, 52 + Math.sin(time * 3) * 2, 32 + Math.sin(time * 3) * 1, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      // Rising green rift motes
      ctx.fillStyle = 'rgba(134, 239, 172, 0.55)';
      for (let i = 0; i < 10; i++) {
        const x = 18 + (i * 31) % 284;
        const y = VH - ((time * 22 + i * 24) % 120);
        ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
      }
    }
  }

  // Perspective is visual only: collision and combat radii stay unchanged.
  // Feet near the front edge are closer to the viewer, so they render larger.
  function getDepthScale(y, act) {
    const rear = act?.walkableTop ?? ARENA.y0 + 8;
    const front = ARENA.y1 - 6;
    const depth = Math.max(0, Math.min(1, (y - rear) / Math.max(1, front - rear)));
    return 0.90 + depth * 0.20;
  }

  function drawHero(ctx, p, time, isPlayer, act) {
    const moving = Math.hypot(p.vx, p.vy) > 6;
    const bob = moving ? Math.abs(Math.sin(time * 16)) * -2 : Math.sin(time * 4) * -0.8;
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    const depthScale = getDepthScale(p.y, act);

    // Ground contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 9 * depthScale, 4 * depthScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Player subtle ring for instant visual readability
    if (isPlayer) {
      ctx.strokeStyle = p.dashTimer > 0 ? '#facc15' : 'rgba(59, 232, 255, 0.65)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(x, y + 1, 11 * depthScale, 5 * depthScale, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Dash afterimage
    if (p.dashTimer > 0) {
      ctx.save();
      ctx.globalAlpha = 0.38;
      drawSprite(ctx, p.hero.id, x - p.vx * 0.04, y + bob, p.facing, 0.9 * depthScale, false, p, time);
      ctx.restore();
    }

    drawSprite(ctx, p.hero.id, x, y + bob, p.facing, 0.88 * depthScale, p.hitFlash > 0, p, time);
  }

  function drawPartner(ctx, partner, time, act) {
    const x = Math.round(partner.x);
    const y = Math.round(partner.y);
    const bob = partner.downed ? 0 : Math.sin(time * 6) * -1;
    const depthScale = getDepthScale(partner.y, act);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 9 * depthScale, 4 * depthScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Revive circle when downed
    if (partner.downed) {
      ctx.strokeStyle = '#ff3b5c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y + 1, 18, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 6px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`REVIVE ${Math.ceil(partner.bleedTimer)}s`, x, y - 16);
      ctx.save();
      ctx.globalAlpha = 0.55;
      drawSprite(ctx, partner.hero.id, x, y + 2, partner.facing, 0.84 * depthScale, false, partner, time);
      ctx.restore();
      return;
    }

    if (partner.lockedTimer > 0) {
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(x, y - 10, 12, 14, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Green AI aura ring
    ctx.strokeStyle = '#38f27e';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 10, 5, 0, 0, Math.PI * 2);
    ctx.stroke();

    drawSprite(ctx, partner.hero.id, x, y + bob, partner.facing, 0.86 * depthScale, partner.hitFlash > 0, partner, time);

    // Floating compact intent tag above AI Partner
    ctx.font = 'bold 5px monospace';
    ctx.textAlign = 'center';
    const tag = partner.intent || 'AI';
    ctx.fillStyle = 'rgba(4,24,14,0.9)';
    const tw = Math.round(tag.length * 3.5 + 8);
    ctx.fillRect(Math.round(x - tw / 2), Math.round(y - 42), tw, 8);
    ctx.fillStyle = '#86efac';
    ctx.fillText(tag, x, Math.round(y - 36));
  }

  function drawEnemy(ctx, e, time, act) {
    const x = Math.round(e.x);
    const y = Math.round(e.y);
    const bob = (e.hoverOffset || 0) + Math.sin(time * 5 + e.seed) * -1;
    const depthScale = getDepthScale(e.y, act);

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(x, y + 1, Math.round(e.radius * 0.9 * depthScale), Math.round(e.radius * 0.42 * depthScale), 0, 0, Math.PI * 2);
    ctx.fill();

    // Doctor Doom Latverian Aegis hexagonal shield bubble!
    if (e.kind === 'doom' && e.aegisActive) {
      ctx.save();
      ctx.strokeStyle = '#38f27e';
      ctx.fillStyle = 'rgba(56, 242, 126, 0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y - 14, 22 + Math.sin(time * 7) * 1.5, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Clone translucency for Loki illusions
    if (e.isClone) ctx.globalAlpha = 0.72;
    drawSprite(ctx, e.kind, x, y + bob, e.facing, e.scale * 0.85 * depthScale, e.hitFlash > 0, e, time);
    ctx.globalAlpha = 1;

    // Diegetic golden "!" parry telegraph!
    if (e.telegraph > 0) {
      const pulse = Math.sin(time * 36) > 0;
      const topY = y - (e.isBoss ? 54 : 40);
      ctx.strokeStyle = pulse ? '#fef08a' : '#f59e0b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y - 12, e.radius + 5, e.radius + 3, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#000';
      ctx.fillRect(x - 4, topY, 8, 10);
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('!', x, topY + 9);
    }

    // Stun stars
    if (e.stunTimer > 0) {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x - 6 + Math.round(Math.cos(time * 12) * 5), y - 32, 2, 2);
      ctx.fillRect(x + 4 + Math.round(Math.cos(time * 12 + Math.PI) * 5), y - 32, 2, 2);
    }

    // Compact enemy mini HP bar (non-bosses)
    if (!e.isBoss && e.hp < e.maxHp) {
      const bw = 18;
      ctx.fillStyle = '#000';
      ctx.fillRect(x - bw / 2 - 1, y - 30, bw + 2, 4);
      ctx.fillStyle = '#ff3b5c';
      ctx.fillRect(x - bw / 2, y - 29, Math.max(1, Math.round((e.hp / e.maxHp) * bw)), 2);
    }
  }

  function drawSoulTether(ctx, player, partner, doom, locked, time) {
    ctx.save();
    if (locked) {
      // Crackling bright golden-cyan-emerald beam right through Doctor Doom!
      ctx.strokeStyle = '#38f27e';
      ctx.lineWidth = 4;
      ctx.globalAlpha = 0.4 + Math.sin(time * 24) * 0.2;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - 11);
      ctx.lineTo(partner.x, partner.y - 11);
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.strokeStyle = Math.sin(time * 30) > 0 ? '#fef08a' : '#3be8ff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const segs = 8;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const bx = player.x + (partner.x - player.x) * t;
        const by = player.y - 11 + (partner.y - player.y) * t + (i > 0 && i < segs ? (Math.random() - 0.5) * 6 : 0);
        if (i === 0) ctx.moveTo(bx, by);
        else ctx.lineTo(bx, by);
      }
      ctx.stroke();

      // Label drawn above sprites in main pass for zero clipping
    } else {
      // Subtle dashed line guiding player toward opposite pincer geometry
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(56, 242, 126, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - 10);
      ctx.lineTo(partner.x, partner.y - 10);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function drawFinisherOverlay(ctx, state) {
    const t = state.finisherTimer;
    ctx.save();
    ctx.fillStyle = t > 0.7 ? 'rgba(10, 40, 24, 0.75)' : 'rgba(255, 255, 255, 0.5)';
    ctx.fillRect(0, 0, VW, VH);

    // Diagonal speed lines
    ctx.strokeStyle = '#38f27e';
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const y = (i * 20 + state.time * 90) % VH;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(VW, y - 36);
      ctx.stroke();
    }

    // Center hero + AI partner pixel portraits!
    const h = state.player.hero;
    const pt = state.partner ? state.partner.hero : HEROES[h.partnerId];
    drawSprite(ctx, h.id, 112, 118, 1, 2.0, false);
    drawSprite(ctx, pt.id, 208, 118, -1, 2.0, false);

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 128, VW, 26);
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#facc15';
    ctx.fillText('DUAL SOUL FINISHER!', VW / 2, 145);
    ctx.restore();
  }

  const NATIVE_LEFT = new Set(['loki', 'ultron', 'doom']);

  function getWalkRow(entity, facing) {
    if (entity && Number.isInteger(entity.walkRow)) return entity.walkRow;
    if (entity && Math.abs(entity.vy) > Math.abs(entity.vx) && Math.abs(entity.vy) > 3) {
      return entity.vy > 0 ? 0 : 3; // south/front, north/back
    }
    return facing >= 0 ? 2 : 1; // east/right, west/left
  }

  function drawSprite(ctx, key, x, y, facing, scale, flash, entity = null, time = 0) {
    const attackImg = imgCache[`attack_${key}`];
    const attacking = entity && (entity.attackAnim > 0 || entity.telegraph > 0);
    if (attackImg && loaded[`attack_${key}`] && attacking) {
      const row = getWalkRow(entity, facing);
      const attackDuration = 0.28;
      const progress = entity.attackAnim > 0
        ? 1 - Math.min(1, entity.attackAnim / attackDuration)
        : 1 - Math.min(1, entity.telegraph / 0.48);
      const frame = Math.min(3, Math.floor(progress * 4));
      const drawImg = flash ? getFlashSprite(`attack_${key}`, attackImg) : attackImg;
      const cell = 128;
      const sourceCellW = attackImg.width / 4;
      const sourceCellH = attackImg.height / 4;
      const walkScale = (WALK_SCALE[key] || 0.60) * scale;
      const dw = Math.round(cell * walkScale);
      const dh = Math.round(cell * walkScale);
      const bottom = WALK_BOTTOMS[key]?.[row]?.[frame] || 115;
      const footOffset = Math.round((115 - bottom) * walkScale);
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.drawImage(drawImg, frame * sourceCellW, row * sourceCellH, sourceCellW, sourceCellH, Math.round(-dw / 2), -dh + 2 + footOffset, dw, dh);
      ctx.restore();
      return;
    }
    const walkImg = imgCache[`walk_${key}`];
    if (walkImg && loaded[`walk_${key}`]) {
      const row = getWalkRow(entity, facing);
      const moving = entity && Math.hypot(entity.vx || 0, entity.vy || 0) > 6;
      const frame = moving ? Math.floor(time * 8) % 4 : 0;
      const drawImg = flash ? getFlashSprite(`walk_${key}`, walkImg) : walkImg;
      const cell = 128;
      const sourceCell = walkImg.width / 4;
      const walkScale = (WALK_SCALE[key] || 0.60) * scale;
      const dw = Math.round(cell * walkScale);
      const dh = Math.round(cell * walkScale);
      const bottom = WALK_BOTTOMS[key]?.[row]?.[frame] || 115;
      const footOffset = Math.round((115 - bottom) * walkScale);
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.drawImage(drawImg, frame * sourceCell, row * sourceCell, sourceCell, sourceCell, Math.round(-dw / 2), -dh + 2 + footOffset, dw, dh);
      ctx.restore();
      return;
    }

    const img = imgCache[key];
    if (!img || !loaded[key]) {
      // Safe fallback pixel block
      ctx.fillStyle = '#3be8ff';
      ctx.fillRect(Math.round(x - 6), Math.round(y - 18), 12, 18);
      return;
    }
    const drawImg = flash ? getFlashSprite(key, img) : img;
    const dh = FALLBACK_BASE_HEIGHT[key]
      ? Math.round(FALLBACK_BASE_HEIGHT[key] * scale)
      : Math.round(img.height * scale);
    const dw = FALLBACK_BASE_HEIGHT[key]
      ? Math.max(1, Math.round((img.width / img.height) * dh))
      : Math.round(img.width * scale);
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    const flip = NATIVE_LEFT.has(key) ? facing > 0 : facing < 0;
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(drawImg, Math.round(-dw / 2), -dh + 2, dw, dh);
    ctx.restore();
  }

  return { preloadAll, drawScene };
})();
