/* =========================================================
   AVENGERS RIFT: PIXEL SOULS — Enemy & Autonomous AI Partner
   Enemy tactical behaviors (Acts 1–4) + Utility AI Partner
   that ONLY joins for Doctor Doom (Act 4).
   ========================================================= */
window.PIXEL_AI = (function () {
  const { ARENA, STONES } = window.PIXEL_DATA;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function updatePartner(partner, player, doom, ctx) {
    // Only called in Act 4 when AI Partner is active!
    if (partner.downed) {
      partner.intent = 'DOWN! REVIVE';
      partner.bleedTimer = Math.max(0, partner.bleedTimer - ctx.dt);
      // Player stands near partner to revive quickly
      const pd = Math.hypot(player.x - partner.x, player.y - partner.y);
      if (pd < 24) {
        partner.reviveProg = Math.min(1, partner.reviveProg + ctx.dt * 1.15);
        partner.intent = 'REVIVING...';
        if (partner.reviveProg >= 1) {
          partner.downed = false;
          partner.hp = partner.maxHp * 0.65;
          partner.bleedTimer = 8.0;
          partner.reviveProg = 0;
          partner.invuln = 1.4;
          ctx.spawnPopup(partner.x, partner.y - 20, 'REVIVED!', '#38f27e');
          ctx.audio.sfx.heal();
        }
      } else {
        partner.reviveProg = Math.max(0, partner.reviveProg - ctx.dt * 0.3);
      }
      if (partner.bleedTimer <= 0) {
        ctx.onPartnerDied();
      }
      return;
    }

    if (partner.invuln > 0) partner.invuln -= ctx.dt;
    if (partner.hitFlash > 0) partner.hitFlash -= ctx.dt;
    if (partner.attackCd > 0) partner.attackCd -= ctx.dt;
    if (partner.skillCd > 0) partner.skillCd -= ctx.dt;
    if (partner.dashCd > 0) partner.dashCd -= ctx.dt;
    if (partner.lockedTimer > 0) {
      partner.lockedTimer -= ctx.dt;
      partner.intent = 'LOCKED! FREE ME';
      return;
    }

    if (!doom) {
      partner.intent = 'STANDBY';
      return;
    }

    // Autonomous Utility Decision Tree:
    // 1. Dodge incoming Doom hazards/projectiles
    let threat = null;
    for (const pr of ctx.projectiles) {
      if (pr.owner === 'enemy') {
        const d = Math.hypot(pr.x - partner.x, pr.y - partner.y);
        if (d < 34) { threat = pr; break; }
      }
    }

    if (threat && partner.dashCd <= 0) {
      const ang = Math.atan2(partner.y - threat.y, partner.x - threat.x) + Math.PI * 0.45;
      partner.vx = Math.cos(ang) * 140;
      partner.vy = Math.sin(ang) * 140;
      partner.dashCd = 1.8;
      partner.invuln = 0.28;
      partner.intent = 'DODGING';
      ctx.spawnBurst(partner.x, partner.y - 8, '#38f27e', 4);
      return;
    }

    // 2. If Sync Gauge is 100%, announce & move toward flank
    if (ctx.sync >= 100) {
      partner.intent = 'SYNC READY! [E]';
    } else if (doom.aegisActive) {
      partner.intent = ctx.tetherLocked ? 'TETHER LOCKED!' : 'FLANKING DOOM';
    } else {
      partner.intent = 'PRESSURING!';
    }

    // 3. Intercept Doom's stray Soul Lock orb if close
    const lockOrb = ctx.enemies.find((e) => e.kind === 'loki_orb');
    let tx, ty;
    if (lockOrb) {
      partner.intent = 'INTERCEPTING';
      tx = lockOrb.x;
      ty = lockOrb.y;
    } else {
      // CORE TEAMWORK GEOMETRY:
      // Actively orbit to the OPPOSITE side of Doctor Doom relative to the player!
      const px = player.x - doom.x;
      const py = player.y - doom.y;
      const pAng = Math.atan2(py, px);
      const targetAng = pAng + Math.PI; // exact opposite flank!
      const dist = doom.aegisActive ? 54 : 38;
      tx = doom.x + Math.cos(targetAng) * dist;
      ty = doom.y + Math.sin(targetAng) * (dist * 0.72);
    }

    // Low HP self-preservation (makes its own decisions!)
    if (partner.hp / partner.maxHp < 0.3 && !doom.aegisActive) {
      const away = Math.atan2(partner.y - doom.y, partner.x - doom.x);
      tx = doom.x + Math.cos(away) * 76;
      ty = doom.y + Math.sin(away) * 52;
      partner.intent = 'REGROUPING';
    }

    tx = clamp(tx, ARENA.x0 + 8, ARENA.x1 - 8);
    ty = clamp(ty, ARENA.y0 + 8, ARENA.y1 - 8);

    const dx = tx - partner.x;
    const dy = ty - partner.y;
    const d = Math.hypot(dx, dy);
    const spd = partner.speed * (partner.dashCd > 1.5 ? 1.8 : 1.0);
    if (d > 4) {
      partner.vx += ((dx / d) * spd - partner.vx) * Math.min(1, ctx.dt * 8);
      partner.vy += ((dy / d) * spd - partner.vy) * Math.min(1, ctx.dt * 8);
    } else {
      partner.vx *= 0.8;
      partner.vy *= 0.8;
    }

    partner.x = clamp(partner.x + partner.vx * ctx.dt, ARENA.x0 + 6, ARENA.x1 - 6);
    partner.y = clamp(partner.y + partner.vy * ctx.dt, ARENA.y0 + 8, ARENA.y1 - 6);
    partner.facing = doom.x >= partner.x ? 1 : -1;

    // 4. Autonomous attacks to feed Sync & chip Doom's Aegis
    const dd = Math.hypot(doom.x - partner.x, doom.y - partner.y);
    if (partner.skillCd <= 0 && dd < 120) {
      partner.skillCd = 3.2;
      partner.attackAnim = 0.25;
      const ang = Math.atan2(doom.y - partner.y, doom.x - partner.x);
      ctx.spawnProjectile({
        owner: 'partner',
        x: partner.x,
        y: partner.y - 10,
        vx: Math.cos(ang) * 155,
        vy: Math.sin(ang) * 155,
        r: 4,
        dmg: doom.aegisActive ? 5 : 14,
        color: partner.hero.color,
        life: 1.4,
      });
      if (doom.aegisActive && ctx.tetherLocked) {
        doom.aegisHp = Math.max(0, doom.aegisHp - 10);
        ctx.addSync(8);
        ctx.spawnPopup(doom.x + 8, doom.y - 26, 'SEAL!', '#38f27e');
      } else {
        ctx.addSync(3);
      }
      ctx.audio.sfx.hit(false);
    } else if (partner.attackCd <= 0 && dd < 62) {
      partner.attackCd = 1.05;
      partner.attackAnim = 0.18;
      const dmg = doom.aegisActive ? 3 : 9;
      ctx.damageEnemy(doom, dmg, 'partner');
      ctx.addSync(ctx.tetherLocked ? 7 : 3);
    }
  }

  function updateEnemy(e, player, partner, ctx) {
    if (e.dead) return;
    if (e.hitFlash > 0) e.hitFlash -= ctx.dt;
    if (e.stunTimer > 0) {
      e.stunTimer -= ctx.dt;
      e.vx *= 0.85;
      e.vy *= 0.85;
      e.x = clamp(e.x + e.vx * ctx.dt, ARENA.x0 + 8, ARENA.x1 - 8);
      e.y = clamp(e.y + e.vy * ctx.dt, ARENA.y0 + 10, ARENA.y1 - 8);
      return;
    }

    // Pick target: Solo in Acts 1–3; Doom splits focus in Act 4
    let target = player;
    if (e.kind === 'doom' && partner && !partner.downed && e.targetToggle) {
      target = partner;
    }

    const dx = target.x - e.x;
    const dy = target.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    e.facing = dx >= 0 ? 1 : -1;

    // Handle active telegraph (golden "!" window for Perfect Dash-Parry!)
    if (e.telegraph > 0) {
      e.telegraph -= ctx.dt;
      e.vx *= 0.7;
      e.vy *= 0.7;
      if (e.telegraph <= 0) {
        executeEnemyAttack(e, target, player, partner, ctx);
      }
      return;
    }

    if (e.attackCd > 0) e.attackCd -= ctx.dt;
    if (e.specialCd > 0) e.specialCd -= ctx.dt;

    // Movement per archetype
    const idealDist = e.kind === 'doom' ? 68
      : e.kind === 'thanos' ? 56
      : e.kind === 'loki' ? 74
      : e.kind === 'ultron' ? 66
      : e.ranged ? 84
      : 22;

    const bob = e.flying ? Math.sin(ctx.time * 4 + e.seed) * 6 : 0;
    e.hoverOffset = bob;

    let mvx = 0, mvy = 0;
    if (dist > idealDist + 10) {
      mvx = (dx / dist) * e.speed;
      mvy = (dy / dist) * e.speed;
    } else if (dist < idealDist - 14 && e.ranged) {
      mvx = -(dx / dist) * e.speed * 0.7;
      mvy = -(dy / dist) * e.speed * 0.7;
    } else {
      // Strafe
      const sdir = e.seed > 0.5 ? 1 : -1;
      mvx = (-dy / dist) * e.speed * 0.45 * sdir;
      mvy = (dx / dist) * e.speed * 0.45 * sdir;
    }

    // Slight separation from other enemies
    for (const o of ctx.enemies) {
      if (o === e || o.dead) continue;
      const sx = e.x - o.x;
      const sy = e.y - o.y;
      const sd = Math.hypot(sx, sy);
      if (sd > 0.1 && sd < 22) {
        mvx += (sx / sd) * 28;
        mvy += (sy / sd) * 28;
      }
    }

    e.vx += (mvx - e.vx) * Math.min(1, ctx.dt * 6);
    e.vy += (mvy - e.vy) * Math.min(1, ctx.dt * 6);
    e.x = clamp(e.x + e.vx * ctx.dt, ARENA.x0 + 10, ARENA.x1 - 10);
    e.y = clamp(e.y + e.vy * ctx.dt, ARENA.y0 + 10, ARENA.y1 - 8);

    // Boss special patterns
    if (e.kind === 'loki' && !e.isClone && e.specialCd <= 0 && ctx.enemies.length < 5) {
      e.specialCd = 6.0;
      ctx.spawnPopup(e.x, e.y - 24, 'ILLUSION!', '#4ade80');
      ctx.spawnEnemy('loki_clone', clamp(e.x - 42, 34, 286), clamp(e.y + 18, 56, 152));
      ctx.spawnEnemy('loki_clone', clamp(e.x + 36, 34, 286), clamp(e.y - 20, 56, 152));
      ctx.spawnBurst(e.x, e.y - 10, '#4ade80', 10);
    }

    if (e.kind === 'ultron' && e.specialCd <= 0 && ctx.enemies.length < 4) {
      e.specialCd = 6.5;
      ctx.spawnPopup(e.x, e.y - 26, 'CALLING DRONES!', '#ff5268');
      ctx.spawnEnemy('drone', clamp(e.x - 46, 30, 290), clamp(e.y - 24, 54, 150));
      ctx.spawnBurst(e.x, e.y - 10, '#ff5268', 10);
    }

    if (e.kind === 'thanos' && e.specialCd <= 0) {
      e.specialCd = 4.2;
      e.stoneIdx = (e.stoneIdx + 1) % STONES.length;
      const st = STONES[e.stoneIdx];
      ctx.spawnPopup(e.x, e.y - 28, `${st.name} STONE!`, st.color);
      castThanosStone(e, st, player, ctx);
    }

    if (e.kind === 'doom') {
      // Regenerate Aegis slowly ONLY when Doom is NOT staggered
      if (!e.aegisActive && e.aegisBrokenTimer > 0) {
        e.aegisBrokenTimer -= ctx.dt;
        if (e.aegisBrokenTimer <= 0 && e.hp > 60) {
          e.aegisActive = true;
          e.aegisHp = 100;
          ctx.spawnPopup(e.x, e.y - 28, 'AEGIS RESTORED!', '#38f27e');
        }
      }
      if (e.specialCd <= 0) {
        e.specialCd = 5.2;
        e.targetToggle = !e.targetToggle;
        // Alternate between Soul Lock on AI Partner and Emerald Meteor ring
        if (partner && !partner.downed && partner.lockedTimer <= 0 && Math.random() < 0.45) {
          partner.lockedTimer = 2.6;
          ctx.spawnPopup(partner.x, partner.y - 24, 'SOUL LOCKED!', '#c084fc');
          ctx.spawnBurst(partner.x, partner.y - 10, '#c084fc', 12);
          // Also ring around Doom
          ctx.spawnRing(e.x, e.y - 4, 24, '#38f27e');
        } else {
          // 6-way emerald mystic burst!
          ctx.spawnPopup(e.x, e.y - 28, 'LATVERIAN WRATH!', '#38f27e');
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + ctx.time;
            ctx.spawnProjectile({
              owner: 'enemy',
              x: e.x,
              y: e.y - 12,
              vx: Math.cos(a) * 82,
              vy: Math.sin(a) * 82,
              r: 4,
              dmg: e.dmg - 2,
              color: '#38f27e',
              life: 2.2,
              parryable: true,
            });
          }
        }
      }
    }

    // Trigger attack telegraph when cooldown ready
    const strikeRange = e.ranged ? 160 : 38;
    if (e.attackCd <= 0 && dist <= strikeRange) {
      e.telegraph = e.isBoss ? 0.56 : 0.48; // clear golden "!" window!
      e.telegraphAngle = Math.atan2(dy, dx);
      e.attackCd = e.cd * (0.9 + Math.random() * 0.25);
    }
  }

  function castThanosStone(e, st, player, ctx) {
    const ang = Math.atan2(player.y - e.y, player.x - e.x);
    if (st.id === 'power') {
      ctx.spawnRing(e.x, e.y, 44, st.color);
      if (Math.hypot(player.x - e.x, player.y - e.y) < 46) ctx.damagePlayer(14, e.x, e.y);
    } else if (st.id === 'space') {
      ctx.spawnBurst(e.x, e.y - 10, st.color, 12);
      e.x = clamp(player.x + (player.x > 160 ? -52 : 52), 34, 286);
      e.y = clamp(player.y + (Math.random() - 0.5) * 28, 56, 152);
      ctx.spawnBurst(e.x, e.y - 10, st.color, 12);
    } else if (st.id === 'reality') {
      for (let i = -2; i <= 2; i++) {
        const a = ang + i * 0.22;
        ctx.spawnProjectile({
          owner: 'enemy', x: e.x, y: e.y - 12,
          vx: Math.cos(a) * 95, vy: Math.sin(a) * 95,
          r: 4, dmg: 11, color: st.color, life: 2.0, parryable: true,
        });
      }
    } else if (st.id === 'time') {
      ctx.spawnRing(player.x, player.y, 26, st.color);
      player.slowTimer = 1.8;
    } else if (st.id === 'soul') {
      e.hp = Math.min(e.maxHp, e.hp + 20);
      ctx.spawnPopup(e.x, e.y - 18, '+20 HP', '#fb923c');
      ctx.spawnProjectile({
        owner: 'enemy', x: e.x, y: e.y - 12,
        vx: Math.cos(ang) * 112, vy: Math.sin(ang) * 112,
        r: 5, dmg: 13, color: st.color, life: 2.1, parryable: true,
      });
    }
  }

  function executeEnemyAttack(e, target, player, partner, ctx) {
    const ang = Math.atan2(target.y - e.y, target.x - e.x);
    e.attackAnim = 0.28;
    if (e.ranged) {
      const count = e.kind === 'ultron' ? 3 : e.kind === 'doom' ? 3 : 1;
      for (let i = 0; i < count; i++) {
        const spread = count === 1 ? 0 : (i - 1) * 0.24;
        ctx.spawnProjectile({
          owner: 'enemy',
          x: e.x,
          y: e.y - 10,
          vx: Math.cos(ang + spread) * (e.isBoss ? 105 : 92),
          vy: Math.sin(ang + spread) * (e.isBoss ? 105 : 92),
          r: e.isBoss ? 4 : 3,
          dmg: e.dmg,
          color: e.color,
          life: 2.2,
          parryable: true,
        });
      }
    } else {
      // Melee lunge
      e.vx = Math.cos(ang) * 130;
      e.vy = Math.sin(ang) * 130;
      const hitP = Math.hypot(player.x - e.x, player.y - e.y) < 34;
      if (hitP) ctx.damagePlayer(e.dmg, e.x, e.y, e);
      if (partner && !partner.downed && Math.hypot(partner.x - e.x, partner.y - e.y) < 30) {
        ctx.damagePartner(e.dmg * 0.8);
      }
      ctx.spawnSlash(e.x + Math.cos(ang) * 14, e.y - 8 + Math.sin(ang) * 10, ang, e.color, 14);
    }
  }

  return { updatePartner, updateEnemy };
})();
