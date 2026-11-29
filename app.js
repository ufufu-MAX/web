/* ==========================================================================
   app.js — ufufu Personal Space & Arcade Controller
   Boot Splash · Web Audio Retro SFX · Router · Quick Launch · Contact Copy
   ========================================================================== */
(() => {
  'use strict';

  const THEME_KEY = 'ufufu-theme-v4';
  const VIBE_KEY = 'ufufu-vibe-count-v5';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ========================================================================
     1. Toast & Zero-Asset Web Audio Retro Arcade SFX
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

  let sfxEnabled = false;
  let audioCtx = null;

  function tone(freq, duration, type, gainVal, delay) {
    if (!sfxEnabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const startAt = audioCtx.currentTime + (delay || 0);
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(freq, startAt);
      gain.gain.setValueAtTime(gainVal || 0.06, startAt);
      gain.gain.exponentialRampToValueAtTime(0.0008, startAt + (duration || 0.08));
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(startAt);
      osc.stop(startAt + (duration || 0.08));
    } catch {
      // ignore
    }
  }

  const sfx = {
    click: () => tone(520, 0.055, 'triangle', 0.05),
    pop: () => {
      tone(440, 0.07, 'sine', 0.07, 0);
      tone(660, 0.1, 'triangle', 0.06, 0.045);
    },
    jump: () => {
      tone(340, 0.06, 'square', 0.035, 0);
      tone(580, 0.08, 'square', 0.03, 0.04);
    },
    coin: () => {
      tone(988, 0.06, 'square', 0.035, 0);
      tone(1318, 0.12, 'square', 0.035, 0.055);
    },
    crash: () => {
      tone(180, 0.12, 'sawtooth', 0.06, 0);
      tone(110, 0.18, 'sawtooth', 0.05, 0.08);
    },
    win: () => {
      tone(523, 0.08, 'triangle', 0.06, 0);
      tone(659, 0.08, 'triangle', 0.06, 0.08);
      tone(784, 0.08, 'triangle', 0.06, 0.16);
      tone(1046, 0.18, 'triangle', 0.07, 0.24);
    },
  };
  window.UfufuSfx = sfx;

  /* ========================================================================
     2. Snappy Boot Splash + Replay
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

  function runBoot() {
    if (!bootEl) return;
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

  if (bootSkip) bootSkip.addEventListener('click', finishBoot);
  if (reducedMotion) finishBoot();
  else runBoot();

  /* ========================================================================
     3. Theme Switch (Day Studio <-> Night Mode)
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
      sfx.click();
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      setTheme(next, true);
      showToast(next === 'dark' ? '已切换至暗夜模式' : '已切换至日间模式');
    });
  }

  /* ========================================================================
     4. Magnetic Cursor Halo & Subtle 3D Bento Card Tilt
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
     5. Live Clock & Rotating Hero Slogan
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
     6. Bottom Dock References & SPA View Router (主页 / 游戏厅 / 联系我)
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
      sfx.click();
      switchView(target, true);
    });
  });

  // Direct quick-launch buttons from Home into specific mini-games
  document.querySelectorAll('[data-launch-game]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.launchGame;
      sfx.pop();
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
    sfx.pop();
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
      sfx.pop();
      if (window.UfufuPlayground) window.UfufuPlayground.triggerAction();
    });
  }

  if (dockSfxBtn) {
    dockSfxBtn.addEventListener('click', () => {
      sfxEnabled = !sfxEnabled;
      dockSfxBtn.classList.toggle('is-active', sfxEnabled);
      dockSfxBtn.setAttribute('aria-pressed', sfxEnabled ? 'true' : 'false');
      dockSfxBtn.textContent = sfxEnabled ? '🔊 音效开' : '🔇 音效';
      if (sfxEnabled) {
        sfx.pop();
        showToast('已开启复古街机合成音效');
      } else {
        showToast('已静音');
      }
    });
  }

  if (dockReplayBtn) {
    dockReplayBtn.addEventListener('click', () => {
      sfx.click();
      runBoot();
    });
  }

  if (dockZenBtn) {
    dockZenBtn.addEventListener('click', () => {
      sfx.click();
      document.body.classList.toggle('is-zen');
      syncZenUi();
      if (document.body.classList.contains('is-zen')) {
        showToast('纯画布模式 · 随便点随便划，点右下恢复');
      }
    });
  }

  syncDockWorld();

  /* ========================================================================
     7. Fun Sticker Confetti & Tactile Arcade Charge Button
     ======================================================================== */
  const funSticker = document.getElementById('fun-sticker');
  if (funSticker) {
    funSticker.addEventListener('click', (e) => {
      sfx.pop();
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
      sfx.pop();
      if (window.UfufuPlayground) {
        window.UfufuPlayground.burstConfetti(e.clientX, e.clientY, 24);
      }
      showToast(`给 ufufu 充能 +1 ⚡（共 ${vibeCount} 次）`);
    });
  }

  /* ========================================================================
     8. Quick Contact Modal & Instant One-Click Copy
     ======================================================================== */
  const contactModal = document.getElementById('contact-modal');

  document.querySelectorAll('[data-open-contact]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.click();
      if (contactModal) contactModal.hidden = false;
    });
  });

  if (contactModal) {
    contactModal.addEventListener('click', (e) => {
      if (e.target === contactModal || e.target.closest('[data-close-modal]')) {
        sfx.click();
        contactModal.hidden = true;
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      finishBoot();
      if (contactModal && !contactModal.hidden) contactModal.hidden = true;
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
      sfx.pop();
      if (window.UfufuPlayground) {
        window.UfufuPlayground.burstConfetti(e.clientX, e.clientY, 14);
      }
      showToast(`已复制 ${label}：${text}`);
    });
  });
})();
