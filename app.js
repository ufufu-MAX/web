/* ==========================================================================
   app.js — ufufu Personal Space & Arcade Controller
   Rich Zero-Asset Web Audio Synth Suite · Boot Splash · Router · Contact
   ========================================================================== */
(() => {
  'use strict';

  const THEME_KEY = 'ufufu-theme-v4';
  const VIBE_KEY = 'ufufu-vibe-count-v5';
  const SFX_KEY = 'ufufu-sfx-v2';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ========================================================================
     1. Toast Feedback
     ======================================================================== */
  const toastEl = document.getElementById('toast');
  let toastTimer = null;

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.classList.remove('is-show');
    }, 2300);
  }

  /* ========================================================================
     2. Rich Zero-Asset Web Audio Synthesizer Suite (18+ Distinct SFX)
     ======================================================================== */
  let sfxEnabled = true;
  try {
    const savedSfx = localStorage.getItem(SFX_KEY);
    if (savedSfx === 'off') sfxEnabled = false;
  } catch {
    // default on
  }

  let audioCtx = null;
  let noiseBuf = null;
  let lastHoverAt = 0;
  let lastBounceAt = 0;
  let vibeCombo = 0;
  let vibeComboTimer = null;

  function ensureAudio() {
    if (!sfxEnabled) return null;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    } catch {
      return null;
    }
  }

  function getNoiseBuffer(ac) {
    if (noiseBuf) return noiseBuf;
    const len = Math.floor(ac.sampleRate * 0.12);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    noiseBuf = buf;
    return buf;
  }

  function tone(fStart, fEnd, duration, type, gainVal, delay) {
    const ac = ensureAudio();
    if (!ac) return;
    try {
      const t0 = ac.currentTime + (delay || 0);
      const dur = duration || 0.08;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(fStart, t0);
      if (fEnd && fEnd !== fStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), t0 + dur);
      }
      const peak = gainVal || 0.06;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.012, dur * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.01);
    } catch {
      // ignore
    }
  }

  function noiseBurst(duration, cutoffHz, gainVal, delay) {
    const ac = ensureAudio();
    if (!ac) return;
    try {
      const t0 = ac.currentTime + (delay || 0);
      const src = ac.createBufferSource();
      src.buffer = getNoiseBuffer(ac);
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(cutoffHz || 1600, t0);
      filter.Q.setValueAtTime(1.4, t0);
      const gain = ac.createGain();
      gain.gain.setValueAtTime(gainVal || 0.04, t0);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + (duration || 0.045));
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      src.start(t0);
      src.stop(t0 + (duration || 0.045) + 0.01);
    } catch {
      // ignore
    }
  }

  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];

  const sfx = {
    // 1. UI & Navigation SFX
    hover: () => {
      const now = performance.now();
      if (now - lastHoverAt < 55) return;
      lastHoverAt = now;
      tone(1180, 1320, 0.024, 'sine', 0.016, 0);
    },
    click: () => {
      noiseBurst(0.022, 2400, 0.028, 0);
      tone(540, 410, 0.048, 'triangle', 0.045, 0);
    },
    tab: () => {
      tone(440, 523, 0.055, 'sine', 0.042, 0);
      tone(659, 784, 0.075, 'triangle', 0.042, 0.035);
    },
    modalOpen: () => {
      tone(392, 523, 0.08, 'sine', 0.045, 0);
      tone(587, 784, 0.11, 'triangle', 0.045, 0.045);
    },
    modalClose: () => {
      tone(640, 390, 0.085, 'sine', 0.04, 0);
    },
    themeDay: () => {
      tone(523.25, 523.25, 0.09, 'sine', 0.045, 0);
      tone(659.25, 659.25, 0.1, 'sine', 0.045, 0.05);
      tone(783.99, 1046.5, 0.14, 'triangle', 0.05, 0.1);
    },
    themeDark: () => {
      tone(523.25, 392, 0.11, 'sine', 0.045, 0);
      tone(392, 261.63, 0.15, 'triangle', 0.045, 0.06);
    },
    copy: () => {
      tone(1046.5, 1046.5, 0.06, 'sine', 0.045, 0);
      tone(1567.98, 1567.98, 0.13, 'triangle', 0.05, 0.055);
    },
    boot: () => {
      tone(523.25, 523.25, 0.07, 'triangle', 0.05, 0);
      tone(659.25, 659.25, 0.07, 'triangle', 0.05, 0.06);
      tone(783.99, 783.99, 0.08, 'triangle', 0.05, 0.12);
      tone(1046.5, 1046.5, 0.22, 'sine', 0.06, 0.18);
    },
    zen: () => {
      tone(330, 330, 0.22, 'sine', 0.038, 0);
      tone(495, 495, 0.26, 'sine', 0.032, 0.04);
    },
    pop: () => {
      tone(420, 620, 0.065, 'sine', 0.06, 0);
      tone(660, 880, 0.085, 'triangle', 0.05, 0.04);
    },

    // 2. Interactive Background & Toy SFX
    wave: () => {
      tone(320, 840, 0.16, 'sine', 0.05, 0);
      tone(640, 1180, 0.12, 'triangle', 0.025, 0.04);
    },
    liquid: () => {
      tone(440, 660, 0.14, 'sine', 0.04, 0);
      tone(554, 880, 0.16, 'sine', 0.035, 0.05);
      tone(659, 1108, 0.18, 'triangle', 0.03, 0.1);
    },
    stickerDrop: () => {
      tone(290, 620, 0.09, 'sine', 0.055, 0);
      tone(620, 480, 0.07, 'triangle', 0.035, 0.06);
    },
    stickerBounce: (strength) => {
      const now = performance.now();
      if (now - lastBounceAt < 65) return;
      lastBounceAt = now;
      const g = Math.min(0.045, 0.015 + (strength || 0.4) * 0.03);
      tone(210 + Math.random() * 70, 130, 0.045, 'sine', g, 0);
    },
    confetti: (comboStep) => {
      const idx = Math.min(PENTATONIC.length - 1, comboStep || 0);
      const base = PENTATONIC[idx];
      noiseBurst(0.04, 3200, 0.035, 0);
      tone(base, base * 1.25, 0.08, 'triangle', 0.055, 0);
      tone(base * 1.5, base * 1.5, 0.11, 'sine', 0.045, 0.045);
    },

    // 3. Arcade Game SFX
    jump: () => {
      tone(230, 640, 0.11, 'square', 0.032, 0);
    },
    spring: () => {
      tone(190, 960, 0.22, 'sawtooth', 0.036, 0);
      tone(380, 1280, 0.18, 'sine', 0.04, 0.03);
    },
    coin: () => {
      tone(987.77, 987.77, 0.06, 'square', 0.032, 0);
      tone(1318.51, 1318.51, 0.15, 'square', 0.032, 0.055);
    },
    bump: () => {
      tone(160, 75, 0.075, 'triangle', 0.065, 0);
      noiseBurst(0.03, 700, 0.03, 0);
    },
    stomp: () => {
      tone(420, 150, 0.06, 'square', 0.04, 0);
      tone(520, 760, 0.075, 'triangle', 0.045, 0.045);
    },
    powerup: () => {
      const notes = [523, 659, 784, 1046, 1318, 1568];
      notes.forEach((n, i) => tone(n, n, 0.07, 'square', 0.028, i * 0.045));
    },
    shieldHit: () => {
      tone(780, 320, 0.14, 'sawtooth', 0.045, 0);
      tone(520, 200, 0.16, 'triangle', 0.04, 0.06);
    },
    checkpoint: () => {
      tone(587.33, 587.33, 0.08, 'triangle', 0.05, 0);
      tone(880, 880, 0.08, 'triangle', 0.05, 0.075);
      tone(1174.66, 1174.66, 0.18, 'sine', 0.055, 0.15);
    },
    brick: (combo) => {
      const f = PENTATONIC[Math.min(PENTATONIC.length - 1, Math.max(0, (combo || 1) - 1))];
      tone(f, f * 1.08, 0.065, 'square', 0.03, 0);
    },
    crash: () => {
      tone(380, 240, 0.09, 'sawtooth', 0.048, 0);
      tone(240, 150, 0.12, 'sawtooth', 0.048, 0.085);
      tone(150, 78, 0.22, 'sawtooth', 0.05, 0.19);
    },
    win: () => {
      const melody = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
      const times = [0, 0.08, 0.16, 0.24, 0.36, 0.45];
      const durs = [0.08, 0.08, 0.08, 0.11, 0.08, 0.28];
      melody.forEach((n, i) => tone(n, n, durs[i], 'triangle', 0.058, times[i]));
    },
  };
  window.UfufuSfx = sfx;

  // Unlock AudioContext silently on first user gesture
  const unlockOnce = () => {
    ensureAudio();
    window.removeEventListener('pointerdown', unlockOnce);
    window.removeEventListener('keydown', unlockOnce);
  };
  window.addEventListener('pointerdown', unlockOnce, { passive: true });
  window.addEventListener('keydown', unlockOnce, { passive: true });

  // Subtle hover micro-tick on major interactive controls
  document.addEventListener(
    'pointerover',
    (e) => {
      if (e.target.closest('.nav-btn, .dock-btn, .game-tab, .quick-game-row, .world-chip-btn, .stage-pill')) {
        sfx.hover();
      }
    },
    { passive: true }
  );

  /* ========================================================================
     3. Snappy Boot Splash + Replay
     ======================================================================== */
  const bootEl = document.getElementById('boot-splash');
  const bootFill = document.getElementById('boot-fill');
  const bootPct = document.getElementById('boot-pct');
  const bootSkip = document.getElementById('boot-skip');
  let bootRaf = null;

  function finishBoot() {
    if (!bootEl) return;
    if (bootRaf) window.cancelAnimationFrame(bootRaf);
    bootEl.classList.add('is-done');
    bootEl.setAttribute('aria-hidden', 'true');
  }

  function runBoot(withSound) {
    if (!bootEl) return;
    if (withSound) sfx.boot();
    bootEl.classList.remove('is-done');
    bootEl.setAttribute('aria-hidden', 'false');
    const start = performance.now();
    const total = 780;
    const step = (now) => {
      const p = Math.min(1, (now - start) / total);
      const pct = Math.round((1 - Math.pow(1 - p, 2.5)) * 100);
      if (bootFill) bootFill.style.width = `${pct}%`;
      if (bootPct) bootPct.textContent = `${String(pct).padStart(2, '0')}%`;
      if (p < 1) bootRaf = window.requestAnimationFrame(step);
      else window.setTimeout(finishBoot, 120);
    };
    bootRaf = window.requestAnimationFrame(step);
  }

  if (bootSkip) {
    bootSkip.addEventListener('click', () => {
      sfx.click();
      finishBoot();
    });
  }
  if (reducedMotion) finishBoot();
  else runBoot(false);

  /* ========================================================================
     4. Theme Switch (Day Studio <-> Night Mode)
     ======================================================================== */
  const root = document.documentElement;
  const themeBtn = document.getElementById('theme-toggle');
  const themeMeta = document.querySelector('meta[name="theme-color"]');

  function setTheme(theme, persist) {
    const resolved = theme === 'dark' ? 'dark' : 'light';
    root.dataset.theme = resolved;
    if (themeMeta) themeMeta.setAttribute('content', resolved === 'dark' ? '#0a0b0f' : '#f4f3ee');
    if (themeBtn) {
      themeBtn.textContent = resolved === 'dark' ? '☀ 日间' : '☾ 暗夜';
      themeBtn.setAttribute('aria-pressed', resolved === 'dark' ? 'true' : 'false');
    }
    if (window.UfufuPlayground) window.UfufuPlayground.syncTheme();
    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, resolved);
      } catch {
        // ignore
      }
    }
  }

  let initialTheme = root.dataset.theme || 'light';
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') initialTheme = saved;
  } catch {
    // ignore
  }
  setTheme(initialTheme, false);

  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      if (next === 'dark') sfx.themeDark();
      else sfx.themeDay();
      setTheme(next, true);
      showToast(next === 'dark' ? '已切换至暗夜模式' : '已切换至日间模式');
    });
  }

  /* ========================================================================
     5. Magnetic Cursor Halo & Subtle 3D Bento Card Tilt
     ======================================================================== */
  const halo = document.getElementById('cursor-halo');
  if (halo && window.matchMedia('(hover: hover) and (pointer: fine)').matches && !reducedMotion) {
    let tx = -100;
    let ty = -100;
    let hx = -100;
    let hy = -100;
    let shown = false;

    window.addEventListener(
      'pointermove',
      (e) => {
        tx = e.clientX;
        ty = e.clientY;
        if (!shown) {
          hx = tx;
          hy = ty;
          shown = true;
          halo.style.opacity = '1';
        }
        const hit = e.target.closest('a, button, #game-canvas');
        halo.classList.toggle('is-active', Boolean(hit));
      },
      { passive: true }
    );

    window.addEventListener('pointerdown', () => halo.classList.add('is-press'));
    window.addEventListener('pointerup', () => halo.classList.remove('is-press'));
    document.addEventListener('mouseleave', () => {
      shown = false;
      halo.style.opacity = '0';
    });

    const animHalo = () => {
      hx += (tx - hx) * 0.22;
      hy += (ty - hy) * 0.22;
      halo.style.transform = `translate3d(${hx}px, ${hy}px, 0)`;
      window.requestAnimationFrame(animHalo);
    };
    window.requestAnimationFrame(animHalo);

    document.querySelectorAll('.bento-card').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const x = e.clientX - r.left;
        const y = e.clientY - r.top;
        card.style.setProperty('--mx', `${x}px`);
        card.style.setProperty('--my', `${y}px`);
        if (card.dataset.noTilt === 'true') return;
        const rx = (y / r.height - 0.5) * -3.6;
        const ry = (x / r.width - 0.5) * 3.6;
        card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      });
      card.addEventListener('pointerleave', () => {
        card.style.transform = '';
      });
    });
  }

  /* ========================================================================
     6. Live Clock & Rotating Hero Slogan
     ======================================================================== */
  const clockEl = document.getElementById('live-clock');
  function updateClock() {
    if (!clockEl) return;
    try {
      const fmt = new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(new Date());
      clockEl.textContent = `ONLINE · ${fmt}`;
    } catch {
      clockEl.textContent = 'ONLINE · UTC+8';
    }
  }
  updateClock();
  window.setInterval(updateClock, 1000);

  const slogans = document.querySelectorAll('.slogan-line');
  if (slogans.length > 1 && !reducedMotion) {
    let sIdx = 0;
    window.setInterval(() => {
      const prev = slogans[sIdx];
      prev.classList.remove('is-current');
      prev.classList.add('is-out');
      window.setTimeout(() => prev.classList.remove('is-out'), 380);
      sIdx = (sIdx + 1) % slogans.length;
      slogans[sIdx].classList.add('is-current');
    }, 3200);
  }

  /* ========================================================================
     7. Bottom Dock References & SPA View Router (主页 / 游戏厅 / 联系我)
     ======================================================================== */
  const worldBtns = document.querySelectorAll('[data-world-btn]');
  const dockActionBtn = document.getElementById('dock-action');
  const dockSfxBtn = document.getElementById('dock-sfx');
  const dockReplayBtn = document.getElementById('dock-replay');
  const dockZenBtn = document.getElementById('dock-zen');

  function syncZenUi() {
    if (!dockZenBtn) return;
    const zen = document.body.classList.contains('is-zen');
    dockZenBtn.classList.toggle('is-active', zen);
    dockZenBtn.textContent = zen ? '✦ 恢复界面' : '✨ 玩纯画布';
  }

  function syncSfxBtn() {
    if (!dockSfxBtn) return;
    dockSfxBtn.classList.toggle('is-active', sfxEnabled);
    dockSfxBtn.setAttribute('aria-pressed', sfxEnabled ? 'true' : 'false');
    dockSfxBtn.textContent = sfxEnabled ? '🔊 音效开' : '🔇 静音';
  }

  const panes = document.querySelectorAll('.view-pane');
  const navBtns = document.querySelectorAll('.nav-btn');
  const VALID_VIEWS = ['home', 'arcade', 'contact'];

  function switchView(name, updateHash) {
    const target = VALID_VIEWS.includes(name) ? name : 'home';
    document.body.classList.remove('is-zen');
    syncZenUi();

    panes.forEach((p) => p.classList.toggle('is-active', p.id === `pane-${target}`));
    navBtns.forEach((b) => {
      const active = b.dataset.goView === target;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-current', active ? 'page' : 'false');
    });

    if (window.UfufuArcade) {
      window.UfufuArcade.setVisible(target === 'arcade');
    }

    if (updateHash && window.location.hash !== `#${target}`) {
      history.replaceState(null, '', `#${target}`);
    }
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  }

  document.querySelectorAll('[data-go-view]').forEach((el) => {
    el.addEventListener('click', (e) => {
      const target = el.dataset.goView;
      if (!target) return;
      e.preventDefault();
      sfx.tab();
      switchView(target, true);
    });
  });

  document.querySelectorAll('[data-launch-game]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.launchGame;
      sfx.powerup();
      switchView('arcade', true);
      if (window.UfufuArcade && id) {
        window.UfufuArcade.launch(id);
      }
    });
  });

  window.addEventListener('hashchange', () => {
    const h = window.location.hash.replace('#', '');
    if (VALID_VIEWS.includes(h)) switchView(h, false);
  });

  const initHash = window.location.hash.replace('#', '');
  switchView(VALID_VIEWS.includes(initHash) ? initHash : 'home', false);

  /* Dock Controls */
  function syncDockWorld() {
    if (!window.UfufuPlayground) return;
    const cur = window.UfufuPlayground.getWorld();
    worldBtns.forEach((b) => {
      const active = b.dataset.worldBtn === cur;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    if (dockActionBtn) {
      dockActionBtn.textContent =
        cur === 'grid' ? '⚡ 发射波纹' : cur === 'stickers' ? '🎉 扔出贴纸' : '✦ 爆闪流光';
    }
  }

  const WORLD_TOAST = {
    grid: '画布：磁力点阵 · 移动或点击发射波纹',
    liquid: '画布：液态极光 (WebGL) · 指针弯曲霓虹流体',
    stickers: '画布：重力贴纸 · 点击投放，用鼠标拨飞它们！',
  };

  function selectWorld(w) {
    if (!w || !window.UfufuPlayground) return;
    if (w === 'liquid') sfx.liquid();
    else if (w === 'stickers') sfx.stickerDrop();
    else sfx.wave();
    window.UfufuPlayground.setWorld(w);
    syncDockWorld();
    showToast(WORLD_TOAST[w] || '已切换交互画布');
  }

  worldBtns.forEach((btn) => {
    btn.addEventListener('click', () => selectWorld(btn.dataset.worldBtn));
  });

  document.querySelectorAll('[data-quick-world]').forEach((btn) => {
    btn.addEventListener('click', () => selectWorld(btn.dataset.quickWorld));
  });

  if (dockActionBtn) {
    dockActionBtn.addEventListener('click', () => {
      const cur = window.UfufuPlayground ? window.UfufuPlayground.getWorld() : 'grid';
      if (cur === 'stickers') sfx.stickerDrop();
      else if (cur === 'liquid') sfx.liquid();
      else sfx.wave();
      if (window.UfufuPlayground) window.UfufuPlayground.triggerAction();
    });
  }

  if (dockSfxBtn) {
    dockSfxBtn.addEventListener('click', () => {
      sfxEnabled = !sfxEnabled;
      try {
        localStorage.setItem(SFX_KEY, sfxEnabled ? 'on' : 'off');
      } catch {
        // ignore
      }
      syncSfxBtn();
      if (sfxEnabled) {
        sfx.boot();
        showToast('已开启全站交互 & 街机合成音效 🔊');
      } else {
        showToast('已静音 🔇');
      }
    });
  }

  if (dockReplayBtn) {
    dockReplayBtn.addEventListener('click', () => {
      runBoot(true);
    });
  }

  if (dockZenBtn) {
    dockZenBtn.addEventListener('click', () => {
      sfx.zen();
      document.body.classList.toggle('is-zen');
      syncZenUi();
      if (document.body.classList.contains('is-zen')) {
        showToast('纯画布模式 · 随便点随便划，点右下恢复');
      }
    });
  }

  syncDockWorld();
  syncSfxBtn();

  /* ========================================================================
     8. Fun Sticker Confetti & Combo-Pitch Arcade Charge Button
     ======================================================================== */
  const funSticker = document.getElementById('fun-sticker');
  if (funSticker) {
    funSticker.addEventListener('click', (e) => {
      sfx.confetti(4);
      if (window.UfufuPlayground) {
        window.UfufuPlayground.burstConfetti(e.clientX, e.clientY, 28);
      }
      showToast('欢迎来到 ufufu 的游乐场 ⚡');
    });
  }

  const arcadeBtn = document.getElementById('arcade-btn');
  const vibeCountEl = document.getElementById('vibe-count');
  let vibeCount = 1;
  try {
    const savedVibe = parseInt(localStorage.getItem(VIBE_KEY) || '', 10);
    if (!Number.isNaN(savedVibe) && savedVibe >= 1) vibeCount = savedVibe;
  } catch {
    // ignore
  }
  if (vibeCountEl) vibeCountEl.textContent = String(vibeCount);

  if (arcadeBtn) {
    arcadeBtn.addEventListener('click', (e) => {
      vibeCount += 1;
      if (vibeCountEl) vibeCountEl.textContent = String(vibeCount);
      try {
        localStorage.setItem(VIBE_KEY, String(vibeCount));
      } catch {
        // ignore
      }
      sfx.confetti(vibeCombo);
      vibeCombo = (vibeCombo + 1) % PENTATONIC.length;
      clearTimeout(vibeComboTimer);
      vibeComboTimer = window.setTimeout(() => {
        vibeCombo = 0;
      }, 1500);
      if (window.UfufuPlayground) {
        window.UfufuPlayground.burstConfetti(e.clientX, e.clientY, 24);
      }
      showToast(`给 ufufu 充能 +1 ⚡（共 ${vibeCount} 次）`);
    });
  }

  /* ========================================================================
     9. Quick Contact Modal & Instant One-Click Copy
     ======================================================================== */
  const contactModal = document.getElementById('contact-modal');

  document.querySelectorAll('[data-open-contact]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.modalOpen();
      if (contactModal) contactModal.hidden = false;
    });
  });

  if (contactModal) {
    contactModal.addEventListener('click', (e) => {
      if (e.target === contactModal || e.target.closest('[data-close-modal]')) {
        sfx.modalClose();
        contactModal.hidden = true;
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      finishBoot();
      if (contactModal && !contactModal.hidden) {
        sfx.modalClose();
        contactModal.hidden = true;
      }
    }
  });

  function copyFast(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    } catch {
      // ignore
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
  }

  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const text = btn.dataset.copy || '';
      const label = btn.dataset.copyLabel || text;
      copyFast(text);
      sfx.copy();
      if (window.UfufuPlayground) {
        window.UfufuPlayground.burstConfetti(e.clientX, e.clientY, 14);
      }
      showToast(`已复制 ${label}：${text}`);
    });
  });
})();
