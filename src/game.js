/* =========================================================
   AVENGERS RIFT: PIXEL SOULS — Main Game Loop & RPG Core
   Under 4:30 Action RPG · Soul Tether Teamwork vs Doom
   ========================================================= */
(function () {
  const D = window.PIXEL_DATA;
  const A = window.PIXEL_AUDIO;
  const AI = window.PIXEL_AI;
  const R = window.PIXEL_RENDER;

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;

  const $ = (id) => document.getElementById(id);

  // Screens & Modals
  const screens = {
    title: $('screen-title'),
    end: $('screen-end'),
  };
  const modals = {
    intro: $('modal-intro'),
    ironmanCutscene: $('modal-ironman-cutscene'),
    upgrade: $('modal-upgrade'),
    pause: $('modal-pause'),
    design: $('modal-design'),
  };

  // Game State
  let selectedHeroId = 'ironman';
  let mode = 'title'; // title | intro | play | upgrade | pause | end
  let lastTs = 0;
  let rafId = null;

  const keys = {};
  let mouseX = D.VW / 2;
  let mouseY = D.VH / 2;
  let mouseActive = false;

  const state = {
    playerName: '',
    introBeat: 0,
    time: 0,
    clock: D.MATCH_DURATION,
    actIdx: 0,
    waveIdx: 0,
    currentActObj: D.ACTS[0],
    player: null,
    partner: null,
    enemies: [],
    doom: null,
    projectiles: [],
    slashes: [],
    particles: [],
    rings: [],
    orbs: [],
    popups: [],
    score: 0,
    parries: 0,
    tetherLocked: false,
    sync: 0,
    shake: 0,
    hitstop: 0,
    riftFlash: 0,
    finisherTimer: 0,
    bannerTimer: 0,
    tipTimer: 0,
    usedDash: false,
    usedSkill: false,
  };

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function getWalkableTop() {
    return state.currentActObj?.walkableTop ?? D.ARENA.y0 + 8;
  }

  // Keep actors on the visible floor instead of allowing them to walk into
  // furniture, raised platforms, or rubble in the current arena.
  function resolveActorObstacles(actor, radius = 7, grounded = false) {
    const obstacles = state.currentActObj?.obstacles || [];
    for (const obstacle of obstacles) {
      if (obstacle.type === 'rect') {
        const left = obstacle.x - radius;
        const right = obstacle.x + obstacle.w + radius;
        const top = obstacle.y - radius * 0.72;
        const bottom = obstacle.y + obstacle.h + radius * 0.72;
        if (actor.x > left && actor.x < right && actor.y > top && actor.y < bottom) {
          const pushLeft = actor.x - left;
          const pushRight = right - actor.x;
          const pushUp = actor.y - top;
          const pushDown = bottom - actor.y;
          const push = Math.min(pushLeft, pushRight, pushUp, pushDown);
          if (push === pushLeft) actor.x = left;
          else if (push === pushRight) actor.x = right;
          else if (push === pushUp) actor.y = top;
          else actor.y = bottom;
          actor.vx *= 0.25;
          actor.vy *= 0.25;
        }
      } else if (obstacle.type === 'ellipse') {
        const rx = obstacle.rx + radius;
        const ry = obstacle.ry + radius * 0.72;
        const nx = (actor.x - obstacle.cx) / rx;
        const ny = (actor.y - obstacle.cy) / ry;
        const distance = Math.hypot(nx, ny);
        if (distance < 1) {
          const safeDistance = distance || 0.001;
          actor.x += (nx / safeDistance) * (1 - safeDistance) * rx;
          actor.y += (ny / safeDistance) * (1 - safeDistance) * ry;
          actor.vx *= 0.25;
          actor.vy *= 0.25;
        }
      }
    }
    // Interior zones must never push an actor outside the existing arena.
    actor.x = clamp(actor.x, D.ARENA.x0 + 6, D.ARENA.x1 - 6);
    actor.y = clamp(actor.y, grounded ? getWalkableTop() : D.ARENA.y0 + 8, D.ARENA.y1 - 6);
  }

  function pointToSegmentDistanceSq(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lengthSq = dx * dx + dy * dy;
    const t = lengthSq > 0 ? clamp(((px - x1) * dx + (py - y1) * dy) / lengthSq, 0, 1) : 0;
    const nearX = x1 + dx * t;
    const nearY = y1 + dy * t;
    return (px - nearX) ** 2 + (py - nearY) ** 2;
  }

  // Test the projectile's whole path against several body points. This keeps
  // fast shots from tunnelling through a moving actor and includes head hits.
  function projectileHitsActor(projectile, startX, startY, actor, bodyRadius) {
    const actorStartX = Number.isFinite(actor.prevX) ? actor.prevX : actor.x;
    const actorStartY = Number.isFinite(actor.prevY) ? actor.prevY : actor.y;
    const bodyPoints = [
      { y: -8, radius: bodyRadius },
      { y: -20, radius: bodyRadius + 2 },
      { y: -32, radius: Math.max(6, bodyRadius - 1) },
    ];
    return bodyPoints.some((point) => {
      // Work in relative space so a dash or sudden movement is included.
      const relativeStartX = startX - actorStartX;
      const relativeStartY = startY - (actorStartY + point.y);
      const relativeEndX = projectile.x - actor.x;
      const relativeEndY = projectile.y - (actor.y + point.y);
      const hitRadius = point.radius + (projectile.r || 0) + 2;
      return pointToSegmentDistanceSq(0, 0, relativeStartX, relativeStartY, relativeEndX, relativeEndY) <= hitRadius * hitRadius;
    });
  }

  /* ================= UI BUILDERS ================= */
  function initHeroSelect() {
    const grid = $('hero-grid');
    grid.innerHTML = '';
    D.HERO_ORDER.forEach((id) => {
      const h = D.HEROES[id];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'hero-card' + (id === selectedHeroId ? ' selected' : '');
      card.dataset.id = id;
      card.innerHTML = `
        <img src="assets/sprites/${id}.png" alt="${h.name}" />
        <div class="hc-name">${h.name}</div>
        <div class="hc-role" style="color:${h.color};border-color:${h.color}">${h.role}</div>
      `;
      card.addEventListener('click', () => {
        selectedHeroId = id;
        A.sfx.ui();
        updateHeroDetail();
        grid.querySelectorAll('.hero-card').forEach((el) =>
          el.classList.toggle('selected', el.dataset.id === id)
        );
      });
      grid.appendChild(card);
    });
    updateHeroDetail();
  }

  function updateHeroDetail() {
    const h = D.HEROES[selectedHeroId];
    const pt = D.HEROES[h.partnerId];
    $('det-role').textContent = h.role;
    $('det-role').style.color = h.color;
    $('det-role').style.borderColor = h.color;
    $('det-name').textContent = h.name;
    $('det-sprite').src = `assets/sprites/${h.id}.png`;
    $('stat-pwr').style.width = h.stats.pwr + '%';
    $('stat-spd').style.width = h.stats.spd + '%';
    $('stat-rng').style.width = h.stats.rng + '%';
    $('stat-hp').style.width = h.stats.hpBar + '%';
    $('det-skill').textContent = h.skill.name;
    $('det-perk').textContent = h.perk;
    $('det-partner').textContent = pt.name;
  }

  function initDesignModal() {
    const grid = $('design-grid');
    grid.innerHTML = D.DESIGN_NOTES.map((item) => `
      <div class="design-item">
        <h3>${item.q}</h3>
        <p>${item.a}</p>
      </div>
    `).join('');
  }

  function showScreen(name) {
    Object.values(screens).forEach((s) => s.classList.remove('active'));
    if (name && screens[name]) screens[name].classList.add('active');
    $('hud').classList.toggle('hidden', name !== null);
  }

  function closeModals() {
    Object.values(modals).forEach((m) => m.classList.add('hidden'));
  }

  function renderIntroBeat() {
    const hero = state.player.hero;
    const beats = [
      {
        kicker: 'DOOM\'S PRISON · SIGNAL DETECTED',
        title: `${state.playerName.toUpperCase()} IS STILL HERE`,
        copy: `${hero.name} wakes inside Doctor Doom's captivity vault. The rift has chained every timeline to his throne.`,
        caption: 'The cell listens. Then the TVA answers.',
        button: 'NEXT',
      },
      {
        kicker: 'TVA RECOVERY SIGNAL · MOBIUS',
        title: 'A SIGNAL FROM THE TVA',
        copy: 'Mobius sent one last temporal pulse through the rift. It is not a rescue team. It is a way out.',
        caption: 'TVA frequency locked · pruning sequence interrupted',
        button: 'BREAK THE SEAL',
      },
      {
        kicker: 'AVENGER RELEASED · RIFT OPEN',
        title: `${hero.name} IS FREE`,
        copy: 'The TVA signal fractures Doom\'s restraints. Your Avenger hits the ground running as the first breach opens in the Stark Penthouse.',
        caption: 'First target: Loki · Act 1 begins with the Chitauri raid.',
        button: 'ENTER ACT 1 · LOKI',
      },
    ];
    const beat = beats[state.introBeat];
    $('intro-kicker').textContent = beat.kicker;
    $('intro-title').textContent = beat.title;
    $('intro-copy').textContent = beat.copy;
    $('intro-caption').textContent = beat.caption;
    $('btn-intro-next').textContent = beat.button;
    $('intro-stage').className = `intro-stage beat-${state.introBeat}`;
    $('intro-hero').src = `assets/sprites/${hero.id}.png`;
    $('intro-hero').alt = hero.name;
  }

  function beginOpening() {
    const input = $('player-name');
    const playerName = input.value.trim().replace(/\s+/g, ' ').slice(0, 18);
    if (!playerName) {
      $('player-name-error').textContent = 'Name required';
      input.focus();
      return;
    }
    $('player-name-error').textContent = '';
    state.playerName = playerName;
    state.player = createPlayer(selectedHeroId);
    mode = 'ironman-cutscene';
    closeModals();
    showScreen(null);
    $('hud').classList.add('hidden');
    A.ensure();
    PIXEL_IRONMAN_CUTSCENE.start(() => startMatch(0), selectedHeroId);
  }

  function advanceIntro() {
    if (state.introBeat < 2) {
      state.introBeat++;
      renderIntroBeat();
      return;
    }
    startMatch(0);
  }

  /* ================= MATCH LIFECYCLE ================= */
  function createPlayer(heroId) {
    const h = D.HEROES[heroId];
    return {
      hero: h,
      x: 74,
      y: 108,
      vx: 0,
      vy: 0,
      facing: 1,
      walkRow: 1,
      hp: h.stats.hp,
      maxHp: h.stats.hp,
      speed: h.stats.speed,
      dmgMult: h.stats.dmg,
      skillDmgMult: 1.0,
      soul: 35,
      maxSoul: 100,
      soulGain: 1.0,
      healCost: 50,
      xp: 0,
      xpNext: 40,
      level: 1,
      cdMult: 1.0,
      dashCdMult: 1.0,
      parryBonus: h.parryBonus || 0,
      parryDmgMult: 1.0,
      syncGain: 1.0,
      comboStep: 0,
      comboReset: 0,
      attackCd: 0,
      skillCd: 0,
      dashCd: 0,
      dashTimer: 0,
      invuln: 0,
      hitFlash: 0,
      slowTimer: 0,
    };
  }

  function createPartner(playerHero) {
    const pt = D.HEROES[playerHero.partnerId];
    return {
      hero: pt,
      x: 42,
      y: 126,
      vx: 0,
      vy: 0,
      facing: 1,
      hp: pt.stats.hp + 20,
      maxHp: pt.stats.hp + 20,
      speed: pt.stats.speed * 0.92,
      intent: 'ENTERING!',
      attackCd: 0.4,
      skillCd: 1.6,
      dashCd: 0,
      invuln: 1.2,
      hitFlash: 0,
      downed: false,
      bleedTimer: 8.0,
      reviveProg: 0,
      lockedTimer: 0,
    };
  }

  function startMatch(jumpActIdx = 0) {
    A.ensure();
    A.sfx.select();
    closeModals();
    showScreen(null);

    state.time = 0;
    state.clock = D.MATCH_DURATION;
    state.score = 0;
    state.parries = 0;
    state.sync = 0;
    state.tetherLocked = false;
    state.projectiles = [];
    state.slashes = [];
    state.particles = [];
    state.rings = [];
    state.orbs = [];
    state.popups = [];
    state.enemies = [];
    state.doom = null;
    state.partner = null;
    state.hitstop = 0;
    state.shake = 0;
    state.finisherTimer = 0;
    state.riftFlash = 0;
    state.victoryCutscenePlayed = false;
    state.tipTimer = 10;
    state.player = createPlayer(selectedHeroId);

    // HUD hero icons
    $('hud-hero-ico').src = `assets/sprites/${selectedHeroId}.png`;
    $('hud-hero-name').textContent = `${state.playerName || 'RIFT RUNNER'} · ${state.player.hero.name}`;
    $('hud-tip').style.opacity = '1';

    mode = 'play';
    loadAct(jumpActIdx, jumpActIdx > 0 ? D.ACTS[jumpActIdx].waves.length - 1 : 0);
  }

  function loadAct(actIdx, waveIdx = 0) {
    state.actIdx = actIdx;
    state.waveIdx = waveIdx;
    state.currentActObj = D.ACTS[actIdx];
    state.enemies = [];
    state.projectiles = [];
    state.orbs = [];
    state.doom = null;

    // Reset hero position cleanly
    state.player.x = 68;
    state.player.y = 108;
    state.player.vx = 0;
    state.player.vy = 0;

    // STRICT RULE: AI Partner joins ONLY in Act 4 (Doctor Doom)
    if (!state.currentActObj.solo) {
      if (!state.partner) {
        state.partner = createPartner(state.player.hero);
        A.sfx.partnerEnter();
        spawnPopup(state.partner.x + 12, state.partner.y - 24, `${state.partner.hero.name} JOINS!`, '#38f27e');
        spawnRing(state.partner.x, state.partner.y, 28, '#38f27e');
      }
      $('hud-partner').classList.remove('hidden');
      $('hud-partner-ico').src = `assets/sprites/${state.partner.hero.id}.png`;
      $('hud-partner-name').textContent = `AI ${state.partner.hero.name.split(' ')[0] === 'CAPTAIN' ? 'CAP' : state.partner.hero.name.split(' ')[0]}`;
      $('hud-mode').textContent = 'TEAMWORK';
      $('hud-mode').className = 'hud-mode team';
      // Small tip refresh for Soul Tether
      $('hud-tip').innerHTML = 'Stand OPPOSITE your AI Partner to lock <b>SOUL TETHER</b> & break Doom’s Aegis!';
      $('hud-tip').style.opacity = '1';
      state.tipTimer = 10;
    } else {
      state.partner = null;
      $('hud-partner').classList.add('hidden');
      $('hud-mode').textContent = 'SOLO';
      $('hud-mode').className = 'hud-mode solo';
    }

    A.startBgm(state.currentActObj.id);
    loadWave(waveIdx);
  }

  function loadWave(waveIdx) {
    state.waveIdx = waveIdx;
    const wave = state.currentActObj.waves[waveIdx];
    state.enemies = [];
    state.doom = null;
    wave.spawns.forEach((sp) => spawnEnemy(sp.kind, sp.x, sp.y));
    showBanner(wave.kicker, wave.banner);
    if (state.player) updateHud();
  }

  function spawnEnemy(kind, x, y) {
    const def = D.ENEMIES[kind];
    if (!def) return;
    const e = {
      ...def,
      x,
      y,
      vx: 0,
      vy: 0,
      facing: -1,
      hp: def.hp,
      maxHp: def.hp,
      attackCd: 0.7 + Math.random() * 0.7,
      specialCd: 3.6 + Math.random() * 1.4,
      telegraph: 0,
      attackAnim: 0,
      stunTimer: 0,
      hitFlash: 0,
      dead: false,
      seed: Math.random(),
      stoneIdx: 0,
      aegisActive: kind === 'doom',
      aegisHp: 100,
      aegisBrokenTimer: 0,
      targetToggle: false,
    };
    state.enemies.push(e);
    if (kind === 'doom') state.doom = e;
    spawnBurst(x, y - 10, def.color, 6);
  }

  function showBanner(kicker, title) {
    $('wb-kicker').textContent = kicker;
    $('wb-title').textContent = title;
    $('wave-banner').classList.remove('hidden');
    state.bannerTimer = 2.0;
  }

  /* ================= COMBAT HELPERS ================= */
  function getAimAngle() {
    const p = state.player;
    if (mouseActive) {
      return Math.atan2(mouseY - (p.y - 8), mouseX - p.x);
    }
    return p.facing >= 0 ? 0 : Math.PI;
  }

  function playerLightCombo() {
    const p = state.player;
    if (p.attackCd > 0) return;
    const ang = getAimAngle();
    p.facing = Math.cos(ang) >= 0 ? 1 : -1;
    const step = p.comboStep;
    p.comboStep = (p.comboStep + 1) % 3;
    p.comboReset = 0.65;
    p.attackCd = step === 2 ? 0.34 : 0.19;
    p.vx += Math.cos(ang) * (step === 2 ? 78 : 42);
    p.vy += Math.sin(ang) * (step === 2 ? 78 : 42);

    const range = step === 2 ? 32 : 25;
    const baseDmg = (step === 2 ? 15 : 9) * p.dmgMult;
    spawnSlash(p.x + Math.cos(ang) * 14, p.y - 8 + Math.sin(ang) * 12, ang, step === 2 ? '#facc15' : p.hero.color, range * 0.65);

    let hitAny = false;
    for (const e of state.enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - (p.x + Math.cos(ang) * 14), e.y - (p.y + Math.sin(ang) * 14)) <= range + e.radius * 0.6) {
        damageEnemy(e, baseDmg, 'player', step === 2);
        hitAny = true;
      }
    }
    // Also free Soul-Locked AI partner if hit nearby
    freeLockedPartnerIfClose(p.x, p.y);
    A.sfx.hit(step === 2 || hitAny);
    if (hitAny) gainSoul(7);
  }

  function playerHeavy() {
    const p = state.player;
    if (p.attackCd > 0) return;
    const ang = getAimAngle();
    p.facing = Math.cos(ang) >= 0 ? 1 : -1;
    p.attackCd = 0.44;
    p.vx += Math.cos(ang) * 112;
    p.vy += Math.sin(ang) * 112;
    spawnSlash(p.x + Math.cos(ang) * 18, p.y - 9 + Math.sin(ang) * 14, ang, '#ffcf2e', 24);
    let hitAny = false;
    for (const e of state.enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - (p.x + Math.cos(ang) * 18), e.y - (p.y + Math.sin(ang) * 18)) <= 36 + e.radius * 0.5) {
        damageEnemy(e, 22 * p.dmgMult, 'player', true);
        e.vx += Math.cos(ang) * 90;
        e.vy += Math.sin(ang) * 90;
        hitAny = true;
      }
    }
    freeLockedPartnerIfClose(p.x, p.y);
    A.sfx.hit(true);
    if (hitAny) {
      gainSoul(12);
      state.shake = Math.max(state.shake, 3);
    }
  }

  function playerSkill() {
    const p = state.player;
    const sk = p.hero.skill;
    if (p.skillCd > 0 || p.soul < sk.cost) {
      if (p.soul < sk.cost) spawnPopup(p.x, p.y - 24, 'NEED SOUL!', '#3be8ff');
      return;
    }
    p.soul -= sk.cost;
    p.skillCd = sk.cd * p.cdMult;
    state.usedSkill = true;
    const ang = getAimAngle();
    p.facing = Math.cos(ang) >= 0 ? 1 : -1;
    const dmg = sk.dmg * p.dmgMult * p.skillDmgMult;
    A.sfx.skill();
    state.shake = Math.max(state.shake, 3.5);

    if (sk.type === 'beam') {
      spawnProjectile({ owner: 'player', x: p.x + Math.cos(ang) * 10, y: p.y - 10, vx: Math.cos(ang) * 210, vy: Math.sin(ang) * 210, r: 5, dmg, color: sk.color, life: 1.0, pierce: true });
    } else if (sk.type === 'arrows') {
      [-0.22, 0, 0.22].forEach((off) => {
        spawnProjectile({ owner: 'player', x: p.x, y: p.y - 10, vx: Math.cos(ang + off) * 190, vy: Math.sin(ang + off) * 190, r: 3, dmg, color: sk.color, life: 1.1 });
      });
    } else if (sk.type === 'shield' || sk.type === 'bite') {
      spawnProjectile({ owner: 'player', x: p.x, y: p.y - 10, vx: Math.cos(ang) * 180, vy: Math.sin(ang) * 180, r: 5, dmg, color: sk.color, life: 1.0, stun: 0.7 });
    } else {
      // Lightning / Thunderclap radial AoE
      spawnRing(p.x, p.y - 4, 52, sk.color);
      for (const e of state.enemies) {
        if (e.dead) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= 56 + e.radius) {
          damageEnemy(e, dmg, 'player', true);
          e.stunTimer = Math.max(e.stunTimer, 0.65);
        }
      }
      freeLockedPartnerIfClose(p.x, p.y, 60);
    }
  }

  function playerDashParry() {
    const p = state.player;
    if (p.dashCd > 0) return;
    let dx = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
    let dy = (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) - (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0);
    if (dx === 0 && dy === 0) dx = p.facing;
    const len = Math.hypot(dx, dy) || 1;
    if (Math.abs(dy) > Math.abs(dx)) p.walkRow = dy > 0 ? 0 : 3;
    else p.walkRow = dx > 0 ? 2 : 1;
    p.vx = (dx / len) * 210;
    p.vy = (dy / len) * 210;
    p.dashTimer = 0.22;
    p.dashCd = Math.max(0.32, (0.68 - (p.hero.dashBonus || 0)) * p.dashCdMult);
    p.invuln = Math.max(p.invuln, 0.28 + p.parryBonus);
    state.usedDash = true;
    A.sfx.dash();
    spawnBurst(p.x, p.y - 6, '#3be8ff', 6);

    // Check PERFECT RIFT PARRY against nearby enemy telegraphs or projectiles!
    let parried = false;
    for (const pr of state.projectiles) {
      if (pr.owner === 'enemy' && pr.parryable && Math.hypot(pr.x - p.x, pr.y - p.y) < 34 + p.parryBonus * 80) {
        pr.owner = 'player';
        pr.vx = -pr.vx * 1.45;
        pr.vy = -pr.vy * 1.45;
        pr.color = '#facc15';
        pr.dmg = Math.round(pr.dmg * 2.1 * p.parryDmgMult);
        parried = true;
      }
    }
    for (const e of state.enemies) {
      if (!e.dead && e.telegraph > 0 && Math.hypot(e.x - p.x, e.y - p.y) < 58 + p.parryBonus * 90) {
        e.telegraph = 0;
        e.stunTimer = 1.6;
        damageEnemy(e, 18 * p.parryDmgMult, 'player', true);
        parried = true;
      }
    }
    if (parried) {
      state.parries++;
      state.hitstop = 0.09;
      state.riftFlash = 0.25;
      state.shake = 5;
      gainSoul(24);
      addSync(14);
      spawnPopup(p.x, p.y - 26, 'RIFT BREAK!', '#facc15');
      spawnRing(p.x, p.y - 6, 36, '#facc15');
      A.sfx.parry();
    }
  }

  function playerHeal() {
    const p = state.player;
    if (p.soul < p.healCost || p.hp >= p.maxHp) return;
    p.soul -= p.healCost;
    const heal = Math.round(p.maxHp * 0.34);
    p.hp = Math.min(p.maxHp, p.hp + heal);
    spawnPopup(p.x, p.y - 24, `+${heal} HP`, '#4ade80');
    spawnRing(p.x, p.y - 4, 24, '#4ade80');
    A.sfx.heal();
  }

  function playerNova() {
    const p = state.player;
    if (p.soul < 100) return;
    p.soul = 0;
    A.sfx.nova();
    state.hitstop = 0.08;
    state.shake = 7;
    state.riftFlash = 0.32;
    spawnRing(p.x, p.y - 4, 96, '#3be8ff');
    spawnPopup(p.x, p.y - 28, 'RIFT NOVA!', '#3be8ff');
    for (const e of state.enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - p.x, e.y - p.y) <= 98) {
        damageEnemy(e, 46 * p.dmgMult, 'player', true);
        e.stunTimer = Math.max(e.stunTimer, 1.0);
      }
    }
  }

  function triggerDualFinisher() {
    if (!state.partner || state.partner.downed || !state.doom || state.doom.dead) return;
    if (state.sync < 100) return;
    if (state.doom.aegisActive) {
      spawnPopup(state.doom.x, state.doom.y - 32, 'BREAK AEGIS FIRST!', '#38f27e');
      return;
    }
    state.sync = 0;
    state.finisherTimer = 1.05;
    state.hitstop = 0.12;
    state.shake = 9;
    A.sfx.finisher();
    spawnRing(state.doom.x, state.doom.y - 8, 86, '#facc15');
    damageEnemy(state.doom, 140 * state.player.dmgMult, 'finisher', true);
  }

  function freeLockedPartnerIfClose(x, y, rad = 42) {
    if (state.partner && state.partner.lockedTimer > 0 && Math.hypot(state.partner.x - x, state.partner.y - y) < rad) {
      state.partner.lockedTimer = 0;
      spawnPopup(state.partner.x, state.partner.y - 22, 'FREED!', '#38f27e');
      addSync(12);
      A.sfx.parry();
    }
  }

  function damageEnemy(e, rawDmg, src = 'player', heavy = false) {
    if (e.dead) return;
    let dmg = Math.round(rawDmg);

    // Doctor Doom AEGIS mechanic — solo attacks bounce unless Soul Tether breaks it!
    if (e.kind === 'doom' && e.aegisActive && src !== 'finisher') {
      if (state.tetherLocked && (src === 'player' || src === 'partner')) {
        e.aegisHp -= dmg * 1.45;
        dmg = Math.max(3, Math.round(dmg * 0.45));
        addSync(heavy ? 10 : 6);
        spawnPopup(e.x + (Math.random() - 0.5) * 14, e.y - 26, 'SEAL HIT!', '#38f27e');
        if (e.aegisHp <= 0) {
          e.aegisActive = false;
          e.aegisBrokenTimer = 11.0;
          e.stunTimer = 2.1;
          state.hitstop = 0.12;
          state.shake = 8;
          state.riftFlash = 0.4;
          addSync(28);
          spawnPopup(e.x, e.y - 34, 'AEGIS SHATTERED!', '#facc15');
          spawnRing(e.x, e.y - 10, 68, '#38f27e');
          A.sfx.aegisBreak();
        }
      } else {
        dmg = Math.max(1, Math.round(dmg * 0.15));
        spawnPopup(e.x + (Math.random() - 0.5) * 10, e.y - 24, 'AEGIS!', '#86efac');
        A.sfx.aegisBounce();
      }
    }

    e.hp -= dmg;
    e.hitFlash = 0.11;
    spawnPopup(e.x + (Math.random() - 0.5) * 10, e.y - 18, `${dmg}`, heavy ? '#facc15' : '#ffffff');
    spawnBurst(e.x, e.y - 10, heavy ? '#facc15' : e.color, heavy ? 7 : 4);

    if (e.hp <= 0) {
      e.dead = true;
      state.score += e.score || 100;
      spawnBurst(e.x, e.y - 10, e.color, 14);
      // Drop glowing XP + Soul orbs!
      if (e.xp > 0) {
        const count = e.isBoss ? 5 : 2;
        for (let i = 0; i < count; i++) {
          state.orbs.push({
            x: e.x + (Math.random() - 0.5) * 16,
            y: e.y + (Math.random() - 0.5) * 10,
            xp: Math.ceil(e.xp / count),
            soul: 6,
            color: i % 2 ? '#facc15' : '#3be8ff',
            seed: Math.random() * 6,
          });
        }
      }
      if (e.kind === 'doom') {
        finishMatch(true, 'Doctor Doom shattered through autonomous AI Soul Tether teamwork!');
      }
    }
  }

  function damagePlayer(dmg, sx, sy) {
    const p = state.player;
    if (p.invuln > 0 || mode !== 'play') return;
    p.hp = Math.max(0, p.hp - Math.round(dmg));
    p.invuln = 0.55;
    p.hitFlash = 0.16;
    state.shake = Math.max(state.shake, 4.5);
    const ang = Math.atan2(p.y - sy, p.x - sx);
    p.vx += Math.cos(ang) * 90;
    p.vy += Math.sin(ang) * 90;
    spawnPopup(p.x, p.y - 22, `-${Math.round(dmg)}`, '#ff3b5c');
    A.sfx.hurt();
    if (p.hp <= 0) {
      finishMatch(false, 'Defeated in the Multiverse Rift. Try Dash-Parrying golden "!" flashes!');
    }
  }

  function damagePartner(dmg) {
    const pt = state.partner;
    if (!pt || pt.downed || pt.invuln > 0) return;
    pt.hp = Math.max(0, pt.hp - Math.round(dmg));
    pt.hitFlash = 0.14;
    if (pt.hp <= 0) {
      pt.downed = true;
      pt.bleedTimer = 8.0;
      pt.reviveProg = 0;
      spawnPopup(pt.x, pt.y - 24, 'PARTNER DOWN!', '#ff3b5c');
      A.sfx.hurt();
    }
  }

  function gainSoul(amt) {
    const p = state.player;
    p.soul = Math.min(p.maxSoul, p.soul + amt * p.soulGain);
  }
  function addSync(amt) {
    if (!state.partner) return;
    state.sync = Math.min(100, state.sync + amt * state.player.syncGain);
  }

  function gainXp(amt) {
    const p = state.player;
    p.xp += amt;
    A.sfx.xp();
    if (p.xp >= p.xpNext) {
      p.xp -= p.xpNext;
      p.level++;
      p.xpNext = Math.round(p.xpNext * 1.35);
      p.maxHp += 10;
      p.hp = Math.min(p.maxHp, p.hp + 18);
      p.dmgMult *= 1.08;
      spawnPopup(p.x, p.y - 30, `LEVEL ${p.level}!`, '#facc15');
      spawnRing(p.x, p.y - 6, 34, '#facc15');
      A.sfx.levelUp();
    }
  }

  /* ================= VFX SPAWNERS ================= */
  function spawnProjectile(pr) { state.projectiles.push({ ...pr, age: 0 }); }
  function spawnSlash(x, y, angle, color, radius) { state.slashes.push({ x, y, angle, color, radius, age: 0, life: 0.14 }); }
  function spawnRing(x, y, maxR, color) { state.rings.push({ x, y, maxR, color, age: 0, life: 0.35 }); }
  function spawnPopup(x, y, text, color) { state.popups.push({ x, y, text, color, age: 0, life: 0.8 }); }
  function spawnBurst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * 55;
      state.particles.push({
        x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        color, size: Math.random() < 0.5 ? 2 : 3, age: 0, life: 0.25 + Math.random() * 0.2,
      });
    }
  }

  /* ================= RPG UPGRADE CHOICE BETWEEN ACTS ================= */
  function beginNextAct(nextActIdx) {
    if (state.actIdx === 0 && selectedHeroId === 'ironman') {
      mode = 'ironman-cutscene';
      closeModals();
      showScreen(null);
      $('hud').classList.add('hidden');
      A.ensure();
      PIXEL_IRONMAN_CUTSCENE.startAct2Transition(() => showUpgradeChoice(nextActIdx));
      return;
    }
    showUpgradeChoice(nextActIdx);
  }

  function enterNextAct(nextActIdx) {
    const enter = () => {
      mode = 'play';
      $('hud').classList.remove('hidden');
      loadAct(nextActIdx, 0);
    };
    if (nextActIdx === 1 && selectedHeroId === 'ironman') {
      mode = 'ironman-cutscene';
      closeModals();
      showScreen(null);
      $('hud').classList.add('hidden');
      A.ensure();
      PIXEL_IRONMAN_CUTSCENE.startUltronConversation(enter);
      return;
    }
    if (nextActIdx === 2 && selectedHeroId === 'ironman') {
      mode = 'ironman-cutscene';
      closeModals();
      showScreen(null);
      $('hud').classList.add('hidden');
      A.ensure();
      PIXEL_IRONMAN_CUTSCENE.startAct3Transition(() =>
        PIXEL_IRONMAN_CUTSCENE.startThanosConversation(enter)
      );
      return;
    }
    if (nextActIdx === 3 && selectedHeroId === 'ironman') {
      mode = 'ironman-cutscene';
      closeModals();
      showScreen(null);
      $('hud').classList.add('hidden');
      A.ensure();
      PIXEL_IRONMAN_CUTSCENE.startAct4Transition(() =>
        PIXEL_IRONMAN_CUTSCENE.startDoomConversation(enter)
      );
      return;
    }
    enter();
  }

  function showUpgradeChoice(nextActIdx) {
    mode = 'upgrade';
    const pool = [...D.UPGRADES].sort(() => Math.random() - 0.5).slice(0, 2);
    $('upg-badge').textContent = `ACT ${state.actIdx + 1} CLEAR · LV ${state.player.level}`;
    $('upg-title').textContent = `PREPARE FOR ${D.ACTS[nextActIdx].movie}`;
    const grid = $('upgrade-grid');
    grid.innerHTML = '';
    pool.forEach((u) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'upg-option';
      btn.style.borderColor = u.color;
      btn.innerHTML = `
        <div class="upg-tag" style="color:${u.color}">${u.tag}</div>
        <div class="upg-title">${u.title}</div>
        <div class="upg-pro">▲ ${u.pros}</div>
        <div class="upg-con">▼ ${u.cons}</div>
      `;
      btn.addEventListener('click', () => {
        u.apply(state.player);
        A.sfx.levelUp();
        modals.upgrade.classList.add('hidden');
        enterNextAct(nextActIdx);
      });
      grid.appendChild(btn);
    });
    modals.upgrade.classList.remove('hidden');
  }

  /* ================= FINISH MATCH ================= */
  function finishMatch(win, msg) {
    if (win && selectedHeroId === 'ironman' && !state.victoryCutscenePlayed) {
      state.victoryCutscenePlayed = true;
      mode = 'ironman-cutscene';
      state.shake = 0;
      state.riftFlash = 0;
      state.hitstop = 0;
      closeModals();
      showScreen(null);
      $('hud').classList.add('hidden');
      A.ensure();
      PIXEL_IRONMAN_CUTSCENE.startVictoryFinale(() => showEndScreen(true, msg));
      return;
    }
    showEndScreen(win, msg);
  }

  function showEndScreen(win, msg) {
    mode = 'end';
    state.shake = 0;
    state.riftFlash = 0;
    state.hitstop = 0;
    closeModals();
    showScreen('end');
    const elapsed = Math.max(1, D.MATCH_DURATION - state.clock);
    const m = String(Math.floor(elapsed / 60)).padStart(2, '0');
    const s = String(Math.floor(elapsed % 60)).padStart(2, '0');
    const rank = !win ? 'D' : elapsed < 175 ? 'S' : elapsed < 225 ? 'A' : 'B';

    $('end-badge').textContent = win ? 'MULTIVERSE SAVED' : 'TIMELINE LOST';
    $('end-title').textContent = win ? 'VICTORY!' : 'DEFEAT';
    $('end-title').style.color = win ? '#facc15' : '#ff3b5c';
    $('end-sub').textContent = msg;
    $('end-rank').textContent = rank;
    $('end-rank').className = win && rank === 'S' ? 'rank-s' : '';
    $('end-time').textContent = `${m}:${s}`;
    $('end-score').textContent = state.score;
    $('end-parries').textContent = state.parries;
    if (win) A.sfx.win();
    else A.sfx.lose();
  }

  /* ================= MAIN UPDATE ================= */
  function update(dt) {
    state.time += dt;
    if (mode === 'title') return; // Live animated backdrop on title
    if (mode === 'ironman-cutscene') {
      PIXEL_IRONMAN_CUTSCENE.update(dt);
      return;
    }
    if (mode !== 'play') return;

    if (state.finisherTimer > 0) {
      state.finisherTimer -= dt;
      return;
    }
    if (state.hitstop > 0) {
      state.hitstop -= dt;
      return;
    }

    // Countdown match clock (under 5 min hard rule!)
    state.clock = Math.max(0, state.clock - dt);
    if (state.clock <= 0) {
      finishMatch(false, 'Time expired! The Multiverse Rift collapsed.');
      return;
    }

    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 18);
    if (state.riftFlash > 0) state.riftFlash = Math.max(0, state.riftFlash - dt);
    if (state.bannerTimer > 0) {
      state.bannerTimer -= dt;
      if (state.bannerTimer <= 0) $('wave-banner').classList.add('hidden');
    }
    if (state.tipTimer > 0) {
      state.tipTimer -= dt;
      if (state.tipTimer <= 0 && (state.usedDash || state.usedSkill)) {
        $('hud-tip').style.opacity = '0';
      }
    }

    // Update Player
    const p = state.player;
    const actorsThisFrame = [p, state.partner, ...state.enemies].filter(Boolean);
    actorsThisFrame.forEach((actor) => {
      actor.prevX = actor.x;
      actor.prevY = actor.y;
    });
    if (p.attackCd > 0) p.attackCd -= dt;
    if (p.skillCd > 0) p.skillCd -= dt;
    if (p.dashCd > 0) p.dashCd -= dt;
    if (p.dashTimer > 0) p.dashTimer -= dt;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.hitFlash > 0) p.hitFlash -= dt;
    if (p.slowTimer > 0) p.slowTimer -= dt;
    if (p.comboReset > 0) {
      p.comboReset -= dt;
      if (p.comboReset <= 0) p.comboStep = 0;
    }

    if (p.dashTimer <= 0) {
      let mx = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
      let my = (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) - (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0);
      const len = Math.hypot(mx, my);
      const spd = p.speed * (p.slowTimer > 0 ? 0.55 : 1.0);
      if (len > 0) {
        if (Math.abs(my) > Math.abs(mx)) p.walkRow = my > 0 ? 0 : 3;
        else p.walkRow = mx > 0 ? 2 : 1;
        p.vx += ((mx / len) * spd - p.vx) * Math.min(1, dt * 14);
        p.vy += ((my / len) * spd - p.vy) * Math.min(1, dt * 14);
        if (mx !== 0 && !mouseActive) p.facing = mx > 0 ? 1 : -1;
      } else {
        p.vx *= 0.72;
        p.vy *= 0.72;
      }
    }
    p.x = clamp(p.x + p.vx * dt, D.ARENA.x0 + 6, D.ARENA.x1 - 6);
    p.y = clamp(p.y + p.vy * dt, getWalkableTop(), D.ARENA.y1 - 6);
    resolveActorObstacles(p, 7, true);

    // Passive tiny Soul regen
    p.soul = Math.min(p.maxSoul, p.soul + dt * 2.2 * p.soulGain);

    // Update SOUL TETHER pincer geometry (Act 4 vs Doom!)
    const wasLocked = state.tetherLocked;
    state.tetherLocked = false;
    if (state.partner && !state.partner.downed && state.doom && !state.doom.dead) {
      const a1 = Math.atan2(p.y - state.doom.y, p.x - state.doom.x);
      const a2 = Math.atan2(state.partner.y - state.doom.y, state.partner.x - state.doom.x);
      const dot = Math.cos(a1 - a2);
      if (dot < -0.35) {
        state.tetherLocked = true;
        if (!wasLocked) A.sfx.tetherLock();
        addSync(dt * 8);
        if (state.doom.aegisActive) {
          state.doom.aegisHp = Math.max(0, state.doom.aegisHp - dt * 14);
          if (state.doom.aegisHp <= 0) {
            state.doom.aegisActive = false;
            state.doom.aegisBrokenTimer = 11.0;
            state.doom.stunTimer = 2.1;
            addSync(26);
            spawnPopup(state.doom.x, state.doom.y - 34, 'AEGIS SHATTERED!', '#facc15');
            spawnRing(state.doom.x, state.doom.y - 10, 68, '#38f27e');
            A.sfx.aegisBreak();
          }
        }
      }
    }

    const aiCtx = {
      dt, time: state.time,
      enemies: state.enemies,
      projectiles: state.projectiles,
      tetherLocked: state.tetherLocked,
      sync: state.sync,
      audio: A,
      spawnProjectile, spawnEnemy, spawnSlash, spawnRing, spawnPopup, spawnBurst,
      damageEnemy, damagePlayer, damagePartner, addSync,
      onPartnerDied: () => finishMatch(false, 'Your AI Partner fell! Protect & revive them to defeat Doom.'),
    };

    if (state.partner) AI.updatePartner(state.partner, p, state.doom, aiCtx);
    state.enemies.forEach((e) => AI.updateEnemy(e, p, state.partner, aiCtx));
    state.enemies.forEach((e) => {
      if (e.attackAnim > 0) e.attackAnim = Math.max(0, e.attackAnim - dt);
    });
    if (state.partner) resolveActorObstacles(state.partner, 7, true);
    state.enemies.forEach((e) => resolveActorObstacles(e, e.radius || 7, true));

    // Update Projectiles
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const pr = state.projectiles[i];
      pr.age += dt;
      const startX = pr.x;
      const startY = pr.y;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      let kill = pr.age >= pr.life || pr.x < 8 || pr.x > D.VW - 8 || pr.y < 30 || pr.y > D.VH - 6;

      if (!kill && (pr.owner === 'player' || pr.owner === 'partner')) {
        for (const e of state.enemies) {
          if (e.dead) continue;
          if (projectileHitsActor(pr, startX, startY, e, e.radius + 2)) {
            damageEnemy(e, pr.dmg, pr.owner, pr.r >= 5);
            if (pr.stun) e.stunTimer = Math.max(e.stunTimer, pr.stun);
            if (!pr.pierce) { kill = true; break; }
          }
        }
      } else if (!kill && pr.owner === 'enemy') {
        if (projectileHitsActor(pr, startX, startY, p, 9)) {
          damagePlayer(pr.dmg, pr.x, pr.y);
          kill = true;
        } else if (state.partner && !state.partner.downed && projectileHitsActor(pr, startX, startY, state.partner, 9)) {
          damagePartner(pr.dmg * 0.75);
          kill = true;
        }
      }
      if (kill) state.projectiles.splice(i, 1);
    }

    // Vacuum XP / Soul Orbs
    for (let i = state.orbs.length - 1; i >= 0; i--) {
      const o = state.orbs[i];
      const d = Math.hypot(p.x - o.x, p.y - o.y);
      if (d < 52) {
        o.x += ((p.x - o.x) / (d || 1)) * 120 * dt;
        o.y += ((p.y - o.y) / (d || 1)) * 120 * dt;
      }
      if (d < 12) {
        gainXp(o.xp);
        gainSoul(o.soul);
        state.orbs.splice(i, 1);
      }
    }

    // Update VFX arrays
    for (let i = state.slashes.length - 1; i >= 0; i--) {
      state.slashes[i].age += dt;
      if (state.slashes[i].age >= state.slashes[i].life) state.slashes.splice(i, 1);
    }
    for (let i = state.rings.length - 1; i >= 0; i--) {
      state.rings[i].age += dt;
      if (state.rings[i].age >= state.rings[i].life) state.rings.splice(i, 1);
    }
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.age += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.age >= pt.life) state.particles.splice(i, 1);
    }
    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pop = state.popups[i];
      pop.age += dt;
      pop.y -= 14 * dt;
      if (pop.age >= pop.life) state.popups.splice(i, 1);
    }

    // Clean dead enemies & advance wave/act!
    state.enemies = state.enemies.filter((e) => !e.dead);
    if (state.enemies.length === 0 && mode === 'play') {
      if (state.waveIdx + 1 < state.currentActObj.waves.length) {
        loadWave(state.waveIdx + 1);
      } else if (state.actIdx + 1 < D.ACTS.length) {
        beginNextAct(state.actIdx + 1);
      }
    }

    updateHud();
  }

  function updateHud() {
    const p = state.player;
    $('hud-hp-fill').style.width = `${(p.hp / p.maxHp) * 100}%`;
    $('hud-hp-txt').textContent = `${Math.ceil(p.hp)}/${Math.ceil(p.maxHp)}`;
    $('hud-soul-fill').style.width = `${(p.soul / p.maxSoul) * 100}%`;
    $('hud-xp-fill').style.width = `${(p.xp / p.xpNext) * 100}%`;
    $('hud-lv').textContent = p.level;
    $('hud-xp-txt').textContent = `${p.xp}/${p.xpNext} XP`;

    const mm = String(Math.floor(state.clock / 60)).padStart(2, '0');
    const ss = String(Math.floor(state.clock % 60)).padStart(2, '0');
    $('hud-clock').textContent = `${mm}:${ss}`;
    $('hud-clock').classList.toggle('urgent', state.clock < 45);
    $('hud-act').textContent = state.currentActObj.title;
    $('hud-score').textContent = `${state.score} PTS`;

    const wave = state.currentActObj.waves[state.waveIdx];
    $('hud-wave').textContent = wave ? wave.label : '';

    const boss = state.enemies.find((e) => e.isBoss);
    if (boss) {
      $('hud-boss-name').textContent = boss.name;
      $('hud-boss-fill').style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
      $('hud-boss-txt').textContent = `${Math.ceil(boss.hp)}/${boss.maxHp}`;
      $('hud-aegis-badge').textContent = boss.kind === 'doom'
        ? (boss.aegisActive ? `AEGIS ${Math.ceil(boss.aegisHp)}%` : 'AEGIS BROKEN!')
        : '';
    } else {
      const totalHp = state.enemies.reduce((s, e) => s + e.hp, 0);
      const maxHp = Math.max(1, state.enemies.reduce((s, e) => s + e.maxHp, 0));
      $('hud-boss-name').textContent = wave ? wave.banner : '';
      $('hud-boss-fill').style.width = `${(totalHp / maxHp) * 100}%`;
      $('hud-boss-txt').textContent = `${state.enemies.length} LEFT`;
      $('hud-aegis-badge').textContent = '';
    }

    if (state.partner) {
      $('hud-ai-intent').textContent = state.partner.intent;
      $('hud-partner-hp').style.width = `${Math.max(0, (state.partner.hp / state.partner.maxHp) * 100)}%`;
      $('hud-sync-fill').style.width = `${state.sync}%`;
      $('hud-sync-txt').textContent = `SYNC ${Math.floor(state.sync)}%`;
    }

    $('chip-skill').classList.toggle('ready', p.skillCd <= 0 && p.soul >= p.hero.skill.cost);
    $('chip-dash').classList.toggle('ready', p.dashCd <= 0);
    $('chip-heal').classList.toggle('ready', p.soul >= p.healCost && p.hp < p.maxHp);
    $('chip-nova').classList.toggle('ready', p.soul >= 100);
    $('chip-sync').classList.toggle('hidden', !(state.partner && state.sync >= 100 && state.doom && !state.doom.aegisActive));
  }

  /* ================= INPUT HANDLERS ================= */
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (keys[e.code]) return;
    keys[e.code] = true;

    if (mode === 'intro' && (e.code === 'Enter' || e.code === 'Space')) {
      e.preventDefault();
      advanceIntro();
      return;
    }

    if (mode === 'ironman-cutscene') {
      if (e.code === 'Escape') PIXEL_IRONMAN_CUTSCENE.skip();
      else if (e.code === 'Enter' || e.code === 'Space') PIXEL_IRONMAN_CUTSCENE.advance();
      return;
    }

    if (e.code === 'Escape' && (mode === 'play' || mode === 'pause')) {
      togglePause();
      return;
    }
    if (mode !== 'play') return;
    if (e.code === 'KeyJ' || e.code === 'KeyZ') { mouseActive = false; playerLightCombo(); }
    if (e.code === 'KeyK' || e.code === 'KeyX') { mouseActive = false; playerHeavy(); }
    if (e.code === 'KeyL' || e.code === 'KeyC') playerSkill();
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'Space' || e.code === 'KeyV') playerDashParry();
    if (e.code === 'KeyQ') playerHeal();
    if (e.code === 'KeyR') playerNova();
    if (e.code === 'KeyE') triggerDualFinisher();
  });

  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouseX = ((e.clientX - r.left) / r.width) * D.VW;
    mouseY = ((e.clientY - r.top) / r.height) * D.VH;
    mouseActive = true;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (mode !== 'play') return;
    A.ensure();
    if (e.button === 0) playerLightCombo();
    else if (e.button === 2) playerHeavy();
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function togglePause() {
    if (mode === 'play') {
      mode = 'pause';
      modals.pause.classList.remove('hidden');
    } else if (mode === 'pause') {
      mode = 'play';
      modals.pause.classList.add('hidden');
    }
  }

  /* ================= BUTTON BINDINGS ================= */
  $('btn-start').addEventListener('click', beginOpening);
  $('btn-again').addEventListener('click', beginOpening);
  $('btn-intro-next').addEventListener('click', advanceIntro);
  $('btn-ironman-next').addEventListener('click', () => PIXEL_IRONMAN_CUTSCENE.advance());
  $('btn-ironman-skip').addEventListener('click', () => PIXEL_IRONMAN_CUTSCENE.skip());
  $('btn-restart').addEventListener('click', () => startMatch(0));
  $('btn-resume').addEventListener('click', togglePause);
  $('btn-pause').addEventListener('click', togglePause);
  $('btn-home').addEventListener('click', () => { mode = 'title'; A.stopBgm(); closeModals(); showScreen('title'); });
  $('btn-end-heroes').addEventListener('click', () => { mode = 'title'; A.stopBgm(); closeModals(); showScreen('title'); });
  $('btn-design').addEventListener('click', () => modals.design.classList.remove('hidden'));
  $('btn-end-design').addEventListener('click', () => modals.design.classList.remove('hidden'));
  $('btn-design-close').addEventListener('click', () => modals.design.classList.add('hidden'));
  $('btn-mute').addEventListener('click', () => {
    A.setMuted(!A.isMuted());
    $('btn-mute').textContent = A.isMuted() ? 'OFF' : 'SFX';
  });
  $('btn-crt').addEventListener('click', () => $('crt-overlay').classList.toggle('crt-on'));

  document.querySelectorAll('[data-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.jump, 10) - 1;
      startMatch(idx);
    });
  });

  /* ================= FRAME LOOP ================= */
  function frame(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    update(dt);
    R.drawScene(ctx, state);
    rafId = requestAnimationFrame(frame);
  }

  R.preloadAll();
  initHeroSelect();
  initDesignModal();
  rafId = requestAnimationFrame(frame);
})();
