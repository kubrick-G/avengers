/* =========================================================
   AVENGERS RIFT: PIXEL SOULS — Core Data
   Heroes, Movie Villains, 4 Acts, Infinity Stones, RPG Cards
   ========================================================= */
window.PIXEL_DATA = (function () {
  const MATCH_DURATION = 270; // 4:30 hard clock (under 5 min)
  const VW = 320;             // True internal virtual pixel width (16:9)
  const VH = 180;             // True internal virtual pixel height
  const ARENA = { x0: 20, x1: 300, y0: 46, y1: 162 };

  const HERO_ORDER = ['ironman', 'thor', 'cap', 'widow', 'hawkeye', 'hulk'];

  const HEROES = {
    ironman: {
      id: 'ironman',
      name: 'IRON MAN',
      role: 'ZONING',
      color: '#3be8ff',
      accent: '#ffcf2e',
      secondary: '#e11d48',
      partnerId: 'cap',
      aiQuote: 'JARVIS locked the rift! Flanking Doom on my mark!',
      stats: { hp: 105, speed: 88, dmg: 1.0, pwr: 80, spd: 82, rng: 95, hpBar: 68 },
      skill: { name: 'UNIBEAM', cd: 2.3, cost: 16, dmg: 28, type: 'beam', color: '#3be8ff' },
      perk: 'Piercing Unibeam laser & high-speed repulsor blasts.',
      weapon: 'beam',
    },
    thor: {
      id: 'thor',
      name: 'THOR',
      role: 'BREAKER',
      color: '#7de8ff',
      accent: '#facc15',
      secondary: '#dc2626',
      partnerId: 'ironman',
      aiQuote: 'To my side, Stark! Together we shatter his sorcery!',
      stats: { hp: 124, speed: 78, dmg: 1.18, pwr: 95, spd: 66, rng: 78, hpBar: 86 },
      skill: { name: 'THUNDER CALL', cd: 2.5, cost: 18, dmg: 32, type: 'lightning', color: '#7de8ff' },
      perk: 'Heavy Mjolnir cleave & area lightning stun strikes.',
      weapon: 'hammer',
    },
    cap: {
      id: 'cap',
      name: 'CAPTAIN AMERICA',
      role: 'PARRY',
      color: '#60a5fa',
      accent: '#f8fafc',
      secondary: '#ef4444',
      partnerId: 'thor',
      aiQuote: 'On your left! Hold the opposite flank to link our seal!',
      stats: { hp: 120, speed: 84, dmg: 1.0, pwr: 76, spd: 78, rng: 80, hpBar: 82 },
      skill: { name: 'SHIELD TOSS', cd: 1.9, cost: 14, dmg: 22, type: 'shield', color: '#60a5fa' },
      perk: 'Wider Perfect Dash-Parry window & ricocheting shield.',
      parryBonus: 0.09,
      weapon: 'shield',
    },
    widow: {
      id: 'widow',
      name: 'BLACK WIDOW',
      role: 'RUSH',
      color: '#22e5ff',
      accent: '#ff6b4a',
      secondary: '#38bdf8',
      partnerId: 'hawkeye',
      aiQuote: 'I have Doom flanked—drop his Aegis and strike!',
      stats: { hp: 96, speed: 102, dmg: 0.96, pwr: 74, spd: 99, rng: 66, hpBar: 58 },
      skill: { name: "WIDOW'S BITE", cd: 1.7, cost: 12, dmg: 22, type: 'bite', color: '#22e5ff' },
      perk: 'Fastest dash cooldown & twin electro-stun batons.',
      dashBonus: 0.14,
      weapon: 'batons',
    },
    hawkeye: {
      id: 'hawkeye',
      name: 'HAWKEYE',
      role: 'SNIPER',
      color: '#d946ef',
      accent: '#fde047',
      secondary: '#9333ea',
      partnerId: 'hulk',
      aiQuote: 'Line up the pincer! My arrows keep him pinned!',
      stats: { hp: 100, speed: 88, dmg: 1.0, pwr: 76, spd: 86, rng: 99, hpBar: 62 },
      skill: { name: 'TRICK VOLLEY', cd: 1.7, cost: 14, dmg: 13, type: 'arrows', color: '#e879f9' },
      perk: 'Fan of 3 shock arrows that shred flying drones.',
      weapon: 'bow',
    },
    hulk: {
      id: 'hulk',
      name: 'HULK',
      role: 'TANK',
      color: '#4ade80',
      accent: '#c084fc',
      secondary: '#22c55e',
      partnerId: 'widow',
      aiQuote: 'HULK SMASH TIN MAN! HIT HIM NOW!',
      stats: { hp: 148, speed: 74, dmg: 1.28, pwr: 100, spd: 58, rng: 68, hpBar: 100 },
      skill: { name: 'THUNDERCLAP', cd: 2.6, cost: 18, dmg: 30, type: 'clap', color: '#4ade80' },
      perk: 'Massive HP pool & radial knockback shockwave.',
      weapon: 'fists',
    },
  };

  // Movie villains (Acts 1–3 SOLO) + Doctor Doom (Act 4 TEAMWORK)
  const ENEMIES = {
    chitauri: {
      kind: 'chitauri', name: 'CHITAURI', hp: 38, speed: 34, dmg: 7, radius: 9,
      ranged: true, cd: 2.0, xp: 14, score: 120, color: '#38bdf8', scale: 1.0,
    },
    loki: {
      kind: 'loki', name: 'LOKI', hp: 195, speed: 46, dmg: 11, radius: 12,
      isBoss: true, ranged: true, cd: 1.6, xp: 55, score: 500, color: '#4ade80', scale: 1.15,
    },
    loki_clone: {
      kind: 'loki', name: 'ILLUSION', hp: 18, speed: 42, dmg: 6, radius: 10,
      isClone: true, ranged: true, cd: 2.4, xp: 6, score: 40, color: '#86efac', scale: 0.96,
    },
    drone: {
      kind: 'drone', name: 'ULTRON DRONE', hp: 36, speed: 44, dmg: 8, radius: 9,
      flying: true, ranged: true, cd: 1.85, xp: 16, score: 140, color: '#ff3b5c', scale: 1.0,
    },
    ultron: {
      kind: 'ultron', name: 'ULTRON PRIME', hp: 235, speed: 44, dmg: 13, radius: 13,
      isBoss: true, ranged: true, cd: 1.5, xp: 70, score: 650, color: '#ff2e4c', scale: 1.2,
    },
    outrider: {
      kind: 'outrider', name: 'OUTRIDER', hp: 38, speed: 56, dmg: 8, radius: 9,
      ranged: false, cd: 1.3, xp: 12, score: 100, color: '#a855f7', scale: 1.0,
    },
    proxima: {
      kind: 'proxima', name: 'PROXIMA MIDNIGHT', hp: 78, speed: 50, dmg: 11, radius: 11,
      ranged: true, cd: 1.55, xp: 28, score: 240, color: '#67e8f9', scale: 1.08,
    },
    corvus: {
      kind: 'corvus', name: 'CORVUS GLAIVE', hp: 74, speed: 52, dmg: 11, radius: 11,
      ranged: false, cd: 1.35, xp: 28, score: 240, color: '#fde047', scale: 1.08,
    },
    cull: {
      kind: 'cull', name: 'CULL OBSIDIAN', hp: 108, speed: 32, dmg: 14, radius: 13,
      ranged: false, cd: 1.9, xp: 34, score: 280, color: '#fb923c', scale: 1.18,
    },
    maw: {
      kind: 'maw', name: 'EBONY MAW', hp: 72, speed: 36, dmg: 10, radius: 10,
      flying: true, ranged: true, cd: 1.55, xp: 30, score: 260, color: '#7dd3fc', scale: 1.06,
    },
    thanos: {
      kind: 'thanos', name: 'THANOS', hp: 290, speed: 40, dmg: 15, radius: 15,
      isBoss: true, ranged: true, cd: 1.4, xp: 110, score: 1000, color: '#f59e0b', scale: 1.28,
    },
    doom: {
      kind: 'doom', name: 'DOCTOR DOOM', hp: 380, speed: 42, dmg: 15, radius: 15,
      isBoss: true, ranged: true, cd: 1.3, xp: 0, score: 1800, color: '#38f27e', scale: 1.28,
    },
  };

  // Infinity Stones cycled by Thanos in Act 3
  const STONES = [
    { id: 'power', name: 'POWER', color: '#c084fc' },
    { id: 'space', name: 'SPACE', color: '#38bdf8' },
    { id: 'reality', name: 'REALITY', color: '#ef4444' },
    { id: 'time', name: 'TIME', color: '#4ade80' },
    { id: 'soul', name: 'SOUL', color: '#fb923c' },
  ];

  // Strict solo Acts 1–3, then AI Partner joins ONLY in Act 4 (Doctor Doom)
  const ACTS = [
    {
      id: 1,
      title: 'ACT 1 · NEW YORK',
      movie: 'THE AVENGERS',
      bg: 'penthouse_generated',
      // Lowest safe foot position at the rear of the visible penthouse floor.
      walkableTop: 86,
      obstacles: [
        // The raised display shelf along the left wall is outside the floor.
        { type: 'rect', x: 20, y: 68, w: 50, h: 47, name: 'penthouse left shelf' },
        // The circular sofa sits at the back of the playable floor.
        { type: 'ellipse', cx: 173, cy: 84, rx: 40, ry: 8, name: 'penthouse sofa' },
      ],
      solo: true,
      accent: '#38bdf8',
      waves: [
        {
          label: 'WAVE 1/2', banner: 'CHITAURI RAID', kicker: 'THE AVENGERS · SOLO',
          spawns: [
            { kind: 'chitauri', x: 248, y: 74 },
            { kind: 'chitauri', x: 268, y: 108 },
            { kind: 'chitauri', x: 248, y: 140 },
          ],
        },
        {
          label: 'BOSS', banner: 'LOKI ARRIVES', kicker: 'GOD OF MISCHIEF',
          spawns: [
            { kind: 'loki', x: 246, y: 106 },
            { kind: 'chitauri', x: 274, y: 72 },
          ],
        },
      ],
    },
    {
      id: 2,
      title: 'ACT 2 · SOKOVIA',
      movie: 'AGE OF ULTRON',
      bg: 'church_generated',
      walkableTop: 82,
      obstacles: [
        // Altar platform and its steps at the rear of the church.
        { type: 'rect', x: 112, y: 57, w: 96, h: 20, name: 'church altar' },
      ],
      solo: true,
      accent: '#ff5268',
      waves: [
        {
          label: 'WAVE 1/2', banner: 'DRONE SWARM', kicker: 'AGE OF ULTRON · SOLO',
          spawns: [
            { kind: 'drone', x: 244, y: 68 },
            { kind: 'drone', x: 270, y: 104 },
            { kind: 'drone', x: 244, y: 142 },
          ],
        },
        {
          label: 'BOSS', banner: 'ULTRON PRIME', kicker: 'NO STRINGS ON ME',
          spawns: [
            { kind: 'ultron', x: 248, y: 104 },
            { kind: 'drone', x: 276, y: 142 },
          ],
        },
      ],
    },
    {
      id: 3,
      title: 'ACT 3 · TITAN',
      movie: 'INFINITY WAR',
      bg: 'debris_generated',
      walkableTop: 76,
      obstacles: [
        // Raised wreckage borders the open central battlefield.
        { type: 'rect', x: 20, y: 49, w: 66, h: 18, name: 'titan left rubble' },
        { type: 'rect', x: 234, y: 49, w: 66, h: 18, name: 'titan right rubble' },
        { type: 'rect', x: 20, y: 139, w: 42, h: 23, name: 'titan lower-left wreckage' },
        { type: 'rect', x: 258, y: 139, w: 42, h: 23, name: 'titan lower-right wreckage' },
      ],
      solo: true,
      accent: '#fbbf24',
      waves: [
        {
          label: 'WAVE 1/3', banner: 'BLACK ORDER', kicker: 'INFINITY WAR · SOLO',
          spawns: [
            { kind: 'outrider', x: 238, y: 138 },
            { kind: 'proxima', x: 266, y: 72 },
            { kind: 'corvus', x: 268, y: 112 },
          ],
        },
        {
          label: 'WAVE 2/3', banner: 'MAW & OBSIDIAN', kicker: 'CHILDREN OF THANOS',
          spawns: [
            { kind: 'cull', x: 248, y: 118 },
            { kind: 'maw', x: 270, y: 68 },
            { kind: 'outrider', x: 276, y: 146 },
          ],
        },
        {
          label: 'BOSS', banner: 'THANOS', kicker: 'INFINITY GAUNTLET',
          spawns: [
            { kind: 'thanos', x: 248, y: 106 },
          ],
        },
      ],
    },
    {
      id: 4,
      title: 'ACT 4 · LATVERIAN RIFT',
      movie: 'FINALE · TEAMWORK',
      bg: 'throne_generated',
      walkableTop: 84,
      obstacles: [
        // Doom's raised throne and stairway are not part of the floor.
        { type: 'rect', x: 132, y: 52, w: 66, h: 26, name: 'doom throne' },
        { type: 'rect', x: 43, y: 49, w: 24, h: 25, name: 'left statue plinth' },
        { type: 'rect', x: 253, y: 49, w: 24, h: 25, name: 'right statue plinth' },
      ],
      solo: false,
      accent: '#38f27e',
      waves: [
        {
          label: 'FINAL BOSS', banner: 'DOCTOR DOOM', kicker: 'AI PARTNER ENTERS · USE SOUL TETHER',
          spawns: [
            { kind: 'doom', x: 218, y: 104 },
          ],
        },
      ],
    },
  ];

  // Genuine Risk/Reward RPG Upgrade Cards shown between Acts (and on Level-Up)
  const UPGRADES = [
    {
      id: 'overclock',
      tag: 'OFFENSE',
      title: 'OVERCLOCK EDGE',
      color: '#ff5268',
      pros: '+28% Attack & Skill DMG',
      cons: '-12 Max HP',
      apply(p) {
        p.dmgMult *= 1.28;
        p.maxHp = Math.max(60, p.maxHp - 12);
        p.hp = Math.min(p.hp, p.maxHp);
      },
    },
    {
      id: 'vibranium',
      tag: 'SURVIVAL',
      title: 'VIBRANIUM CORE',
      color: '#38f27e',
      pros: '+32 Max HP & Heal 45',
      cons: '-5% Move Speed',
      apply(p) {
        p.maxHp += 32;
        p.hp = Math.min(p.maxHp, p.hp + 45);
        p.speed *= 0.95;
      },
    },
    {
      id: 'conduit',
      tag: 'SOUL',
      title: 'RIFT CONDUIT',
      color: '#3be8ff',
      pros: '+45% Soul Gain · -22% Skill CD',
      cons: 'Heal costs 60 Soul',
      apply(p) {
        p.soulGain *= 1.45;
        p.cdMult *= 0.78;
        p.healCost = 60;
      },
    },
    {
      id: 'parry_lens',
      tag: 'SKILL',
      title: 'CHRONO LENS',
      color: '#facc15',
      pros: 'Wider Parry · +60% Counter DMG',
      cons: 'Normal hits -8% DMG',
      apply(p) {
        p.parryBonus += 0.12;
        p.parryDmgMult *= 1.6;
        p.dmgMult *= 0.92;
      },
    },
    {
      id: 'quicksilver',
      tag: 'MOBILITY',
      title: 'QUICKSILVER STEP',
      color: '#c084fc',
      pros: '+18% Speed · -30% Dash CD',
      cons: '-8% Skill DMG',
      apply(p) {
        p.speed *= 1.18;
        p.dashCdMult *= 0.7;
        p.skillDmgMult *= 0.92;
      },
    },
    {
      id: 'tether_amp',
      tag: 'TEAM',
      title: 'SOUL AMPLIFIER',
      color: '#4ade80',
      pros: '+50% Tether & Sync Charge',
      cons: 'No instant heal now',
      apply(p) {
        p.syncGain *= 1.5;
      },
    },
  ];

  const DESIGN_NOTES = [
    {
      q: 'What hard choices does the player face?',
      a: '1) Between Acts, pick 1 of 2 RPG Upgrade Cards with real tradeoffs (e.g. +28% DMG for -12 Max HP). 2) Spend Soul on Soul Heal (Q) to survive OR save 100 Soul for Rift Nova (R) burst. 3) Against Doom, dash to revive/shield your AI Partner OR push the opposite flank to lock the Soul Tether.',
    },
    {
      q: 'How does the game change from first fight to last?',
      a: 'Act 1 (New York) teaches spacing & dash-parry solo vs Chitauri and Loki clones. Act 2 (Sokovia) adds airborne ranged Ultron drones. Act 3 (Titan) escalates into the Black Order & Thanos cycling 5 Infinity Stones. Act 4 (Latverian Rift) flips the rules: an autonomous AI Partner arrives, Doom raises a solo-proof Aegis, and victory demands Pincer Soul Tether teamwork.',
    },
    {
      q: 'What are the exact win and lose conditions?',
      a: 'WIN: Clear Acts 1–3 solo, shatter Doom’s Latverian Aegis with your AI Partner via Soul Tether pincer beams, and defeat Doom (finishing with E: Dual Finisher) before 4:30 expires. LOSE: Your HP hits 0, your AI Partner stays downed for 8 seconds without rescue, or the 4:30 clock hits 0:00.',
    },
    {
      q: 'What can a skilled player do that a beginner wouldn’t?',
      a: 'Chain 3-hit combos into Rift Break Perfect Dash-Parries (Shift on golden "!" flash) for 2× counter damage & free Soul; weave Soul-Upgrade synergies; immediately orbit Doom opposite the AI Partner’s live intent badge to keep the Soul Tether locked; intercept Doom’s Soul Lock orbs to save the AI; and finish with an S-Rank under 2:55.',
    },
  ];

  return {
    MATCH_DURATION, VW, VH, ARENA,
    HERO_ORDER, HEROES, ENEMIES, STONES, ACTS, UPGRADES, DESIGN_NOTES,
  };
})();
