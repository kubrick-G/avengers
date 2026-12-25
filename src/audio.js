/* =========================================================
   AVENGERS RIFT: PIXEL SOULS — 16-bit Chiptune Web Audio
   Original synthesized retro SFX + dynamic per-Act BGM loops
   ========================================================= */
window.PIXEL_AUDIO = (function () {
  let ctx = null;
  let muted = false;
  let master = null;
  let bgmTimer = null;
  let bgmStep = 0;
  let currentAct = 0;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.28;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function setMuted(m) {
    muted = m;
    if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.28, ctx.currentTime, 0.02);
  }
  function isMuted() { return muted; }

  function tone(freq, endFreq, dur, type = 'square', vol = 0.25, delay = 0) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const now = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq !== freq) {
      o.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + dur);
    }
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    o.connect(g);
    g.connect(master);
    o.start(now);
    o.stop(now + dur + 0.02);
  }

  function noise(dur, vol = 0.18, hipass = 900) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const flt = c.createBiquadFilter();
    flt.type = 'highpass';
    flt.frequency.value = hipass;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(master);
    src.start();
  }

  const sfx = {
    ui() { tone(660, 880, 0.06, 'square', 0.12); },
    select() {
      tone(523, 523, 0.06, 'square', 0.14, 0);
      tone(784, 1046, 0.11, 'square', 0.14, 0.06);
    },
    hit(heavy = false) {
      tone(heavy ? 180 : 280, 62, heavy ? 0.14 : 0.08, heavy ? 'sawtooth' : 'square', heavy ? 0.24 : 0.16);
      noise(heavy ? 0.1 : 0.05, heavy ? 0.2 : 0.12, heavy ? 500 : 1200);
    },
    aegisBounce() {
      tone(980, 520, 0.08, 'triangle', 0.22);
      tone(1480, 980, 0.06, 'square', 0.1, 0.02);
    },
    dash() {
      noise(0.09, 0.16, 1600);
      tone(320, 140, 0.08, 'triangle', 0.12);
    },
    parry() {
      tone(587, 1174, 0.12, 'square', 0.22, 0);
      tone(880, 1760, 0.18, 'triangle', 0.24, 0.05);
      tone(1174, 2349, 0.22, 'square', 0.14, 0.1);
    },
    skill() {
      tone(340, 820, 0.18, 'sawtooth', 0.18);
      tone(680, 220, 0.22, 'square', 0.12, 0.04);
      noise(0.14, 0.12, 900);
    },
    heal() {
      [523, 659, 784, 1046].forEach((n, i) => tone(n, n, 0.09, 'triangle', 0.16, i * 0.055));
    },
    nova() {
      tone(180, 920, 0.22, 'sawtooth', 0.22);
      noise(0.28, 0.24, 300);
      tone(90, 42, 0.35, 'triangle', 0.28, 0.06);
    },
    xp() { tone(988, 1318, 0.055, 'triangle', 0.09); },
    levelUp() {
      [523, 659, 784, 1046, 1318].forEach((n, i) => tone(n, n, 0.1, 'square', 0.14, i * 0.06));
    },
    tetherLock() {
      tone(440, 660, 0.14, 'triangle', 0.15);
      tone(660, 990, 0.16, 'square', 0.11, 0.04);
    },
    aegisBreak() {
      noise(0.32, 0.28, 280);
      [880, 659, 440, 220].forEach((n, i) => tone(n, n * 0.7, 0.18, 'sawtooth', 0.2, i * 0.045));
      tone(1320, 1760, 0.26, 'square', 0.15, 0.18);
    },
    partnerEnter() {
      [392, 494, 587, 784].forEach((n, i) => tone(n, n, 0.12, 'sawtooth', 0.16, i * 0.08));
    },
    finisher() {
      [262, 330, 392, 523, 659, 784, 1046].forEach((n, i) =>
        tone(n, n * 1.02, 0.16, i % 2 ? 'square' : 'sawtooth', 0.18, i * 0.055)
      );
      noise(0.42, 0.25, 220);
    },
    hurt() {
      tone(160, 68, 0.14, 'sawtooth', 0.22);
      noise(0.08, 0.16, 400);
    },
    win() {
      stopBgm();
      const notes = [523, 659, 784, 1046, 784, 1046, 1318];
      notes.forEach((n, i) => tone(n, n, i === 6 ? 0.45 : 0.13, 'square', 0.15, i * 0.1));
    },
    lose() {
      stopBgm();
      [330, 294, 262, 220, 165].forEach((n, i) => tone(n, n * 0.96, 0.22, 'triangle', 0.18, i * 0.14));
    },
  };

  // Original chiptune arpeggio loops scaled by Act intensity
  const BGM_BANKS = {
    1: { tempo: 170, lead: [262, 0, 330, 392, 330, 0, 294, 262, 294, 0, 349, 440, 392, 0, 330, 294], bass: [131, 131, 147, 147, 165, 165, 147, 131] },
    2: { tempo: 155, lead: [220, 262, 330, 220, 349, 0, 330, 262, 247, 294, 392, 247, 330, 294, 262, 0], bass: [110, 110, 131, 131, 123, 123, 110, 98] },
    3: { tempo: 145, lead: [196, 233, 294, 349, 294, 233, 392, 349, 220, 262, 330, 392, 349, 294, 262, 233], bass: [98, 98, 117, 117, 110, 110, 87, 98] },
    4: { tempo: 128, lead: [294, 349, 440, 587, 440, 392, 349, 440, 330, 392, 494, 659, 587, 494, 440, 392], bass: [147, 147, 147, 175, 165, 165, 131, 147] },
  };

  function startBgm(actId) {
    if (currentAct === actId && bgmTimer) return;
    stopBgm();
    currentAct = actId;
    const bank = BGM_BANKS[actId] || BGM_BANKS[1];
    bgmStep = 0;
    bgmTimer = setInterval(() => {
      if (muted || !ctx || ctx.state !== 'running') return;
      const l = bank.lead[bgmStep % bank.lead.length];
      if (l > 0) tone(l, l, 0.11, actId === 4 ? 'sawtooth' : 'square', 0.048);
      if (bgmStep % 2 === 0) {
        const b = bank.bass[(bgmStep / 2) % bank.bass.length];
        tone(b, b, 0.16, 'triangle', 0.075);
      }
      if (bgmStep % 4 === 2) noise(0.035, 0.032, 3200);
      bgmStep++;
    }, bank.tempo);
  }

  function stopBgm() {
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
    currentAct = 0;
  }

  return { ensure, setMuted, isMuted, sfx, startBgm, stopBgm };
})();
