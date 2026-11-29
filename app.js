/* ==========================================================================
   app.js — 20 y.o. Interactive Playground Controller
   Boot Splash · Web Audio SFX · 8x8 LED Matrix · 3D Tilt · Modals · Notes
   ========================================================================== */
(() => {
  'use strict';

  const JOURNAL_KEY = 'ufufu-learning-journal-v1';
  const THEME_KEY = 'ufufu-theme-v4';
  const VIBE_KEY = 'ufufu-vibe-count-v4';
  const TOPICS = ['all', 'STM32', 'C 语言', 'RTOS', '硬件调试', '学习笔记', '其他'];

  const STARTER_NOTES = [
    {
      id: 'starter',
      date: '2026-11-10',
      topic: '学习笔记',
      title: '从这里开始记录',
      body: '每一次实践与思考，都是下一次进步的起点。之后可以在这里记下概念、实验结果和问题排查过程。',
    },
  ];

  const STACK_NOTES = {
    STM32: '正在啃千页参考手册，目标是把时钟树、DMA 和定时器彻底玩明白。',
    'C / C++': '贴近内存与寄存器写代码，指针用得稳，板子跑得欢。',
    RTOS: '把轮询升级成多任务与消息队列，让复杂外设互不打架。',
    'CAN Bus': '工业现场最靠谱的差分总线之一，仲裁和过滤机制很有意思。',
    USB: '从枚举描述符到高速数据回传，调通那一刻特别爽。',
    硬件调试: '代码看着没问题？上示波器和逻辑分析仪，波形永远不说谎。',
    WebGL: '业余也爱折腾点图形着色器和物理动效，让个人主页真的好玩起来。',
  };

  const PROJECTS = [
    {
      id: 'playground-site',
      idx: '01 / LIVE',
      category: 'interactive',
      badgeClass: 'badge-live',
      barClass: '',
      status: '已上线',
      title: '交互式个人数字游乐场',
      summary: '面向 0.5v1G 云服务器手写的零依赖交互主页：磁力点阵、WebGL 液态极光、重力弹球贴纸与可手绘 8×8 LED 矩阵。',
      detail:
        '不依赖 React/Three.js 等重型框架，纯原生 HTML/CSS/JS + GLSL 着色器 + Web Audio 合成音效。全站 Gzip 后仅约 30 KB，在 0.5 vCPU / 1GB RAM 云服务器上内存占用仅十余 MB，全部动画跑在访客 GPU 上。',
      tags: ['WebGL GLSL', '2D Physics', 'Web Audio', 'Nginx Alpine'],
      repo: 'https://github.com/ufufu-MAX/Personal-Website',
    },
    {
      id: 'embedded-01',
      idx: '02 / WIP',
      category: 'hardware',
      badgeClass: 'badge-wip',
      barClass: 'project-accent-bar--coral',
      status: '资料整理中',
      title: '嵌入式控制系统实践 #01',
      summary: '面向真实硬件的微控制器控制实践，正在补齐架构图、关键波形、实拍视频与 GitHub 开源文档。',
      detail:
        '基于 STM32 的软硬件闭环项目，覆盖外设初始化、定时器 PWM 调制、状态保护和板级联调。整理完成后将连同源码与复盘笔记同步公开。',
      tags: ['STM32', 'Firmware', 'Hardware', 'Bench Test'],
      repo: 'https://github.com/ufufu-MAX',
    },
    {
      id: 'baremetal-lab',
      idx: '03 / TRACK',
      category: 'hardware',
      badgeClass: 'badge-track',
      barClass: 'project-accent-bar--mint',
      status: '长期主线',
      title: 'STM32 裸机与外设驱动实验',
      summary: '从寄存器与时钟树出发，手写并验证 GPIO、定时器、PWM、ADC 多通道采样与 DMA 搬运。',
      detail:
        '把日常练习的底层外设驱动整理成最小可复现实验，记录每个坑点与示波器验证结果，构建自己的个人嵌入式工具库。',
      tags: ['C / C++', 'Bare Metal', 'DMA', 'Timer / ADC'],
      repo: 'https://github.com/ufufu-MAX',
    },
    {
      id: 'bus-protocol-lab',
      idx: '04 / TRACK',
      category: 'protocol',
      badgeClass: 'badge-track',
      barClass: 'project-accent-bar--violet',
      status: '长期主线',
      title: '通信总线与协议排查工具箱',
      summary: '围绕 UART 空闲中断、SPI/I2C 时序、CAN 总线帧收发与 USB 通信做的实验与排查总结。',
      detail:
        '聚焦硬件通信中常见的丢包、时序偏移与状态异常，配合环形缓冲区设计和逻辑分析仪抓包，让每一帧数据都清晰可控。',
      tags: ['UART', 'SPI / I2C', 'CAN Bus', 'USB', 'RTOS'],
      repo: 'https://github.com/ufufu-MAX',
    },
  ];

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ========================================================================
     1. Toast & Zero-Asset Web Audio Tactile Synth SFX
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

  function playTone(freq, duration, type, gainVal) {
    if (!sfxEnabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(gainVal || 0.06, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0008, audioCtx.currentTime + (duration || 0.09));
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + (duration || 0.09));
    } catch {
      // Ignore audio errors
    }
  }

  function sfxClick() {
    playTone(540, 0.06, 'triangle', 0.05);
  }

  function sfxPop() {
    playTone(440, 0.07, 'sine', 0.07);
    window.setTimeout(() => playTone(660, 0.1, 'triangle', 0.06), 45);
  }

  function sfxPixel(idx) {
    const scale = [330, 370, 440, 494, 554, 659, 740, 880];
    playTone(scale[idx % scale.length], 0.07, 'sine', 0.045);
  }

  /* ========================================================================
     2. Snappy Kinetic Boot Splash + Replay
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
    const total = 820;

    const step = (now) => {
      const p = Math.min(1, (now - start) / total);
      const eased = 1 - Math.pow(1 - p, 2.5);
      const pct = Math.round(eased * 100);
      if (bootFill) bootFill.style.width = `${pct}%`;
      if (bootPct) bootPct.textContent = `${String(pct).padStart(2, '0')}%`;
      if (p < 1) {
        bootRaf = window.requestAnimationFrame(step);
      } else {
        window.setTimeout(finishBoot, 140);
      }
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
      sfxClick();
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      setTheme(next, true);
      showToast(next === 'dark' ? '已切换至暗夜游乐场' : '已切换至日间工作室');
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
        const hit = e.target.closest('a, button, .led-cell, input, select, textarea');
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

    // Subtle 3D tilt & spotlight on Bento cards
    document.querySelectorAll('.bento-card').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const x = e.clientX - r.left;
        const y = e.clientY - r.top;
        card.style.setProperty('--mx', `${x}px`);
        card.style.setProperty('--my', `${y}px`);
        if (card.dataset.noTilt === 'true') return;
        const rx = ((y / r.height) - 0.5) * -4.2;
        const ry = ((x / r.width) - 0.5) * 4.2;
        card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      });
      card.addEventListener('pointerleave', () => {
        card.style.transform = '';
      });
    });
  }

  /* ========================================================================
     5. Live Shanghai Clock & Kinetic Slogan Roller
     ======================================================================== */
  const clockEl = document.getElementById('shanghai-clock');
  function updateClock() {
    if (!clockEl) return;
    try {
      const now = new Date();
      const fmt = new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(now);
      clockEl.textContent = `SHANGHAI ${fmt}`;
    } catch {
      clockEl.textContent = 'SHANGHAI UTC+8';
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
     6. Bottom Dock References & SPA View Router (No TDZ!)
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
  const VALID_VIEWS = ['home', 'projects', 'notes', 'about'];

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
      sfxClick();
      switchView(target, true);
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
    grid: '画布：磁力点阵 · 移动或点击产生弹性波纹',
    liquid: '画布：液态极光 (WebGL) · 指针弯曲霓虹流体',
    stickers: '画布：重力贴纸 · 点击投放，用鼠标拨飞它们！',
  };

  worldBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const w = btn.dataset.worldBtn;
      if (!w || !window.UfufuPlayground) return;
      sfxPop();
      window.UfufuPlayground.setWorld(w);
      syncDockWorld();
      showToast(WORLD_TOAST[w] || '已切换交互画布');
    });
  });

  if (dockActionBtn) {
    dockActionBtn.addEventListener('click', () => {
      sfxPop();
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
        sfxPop();
        showToast('已开启 Web Audio 轻快合成音效');
      } else {
        showToast('已静音');
      }
    });
  }

  if (dockReplayBtn) {
    dockReplayBtn.addEventListener('click', () => {
      sfxClick();
      runBoot();
    });
  }

  if (dockZenBtn) {
    dockZenBtn.addEventListener('click', () => {
      sfxClick();
      document.body.classList.toggle('is-zen');
      syncZenUi();
      if (document.body.classList.contains('is-zen')) {
        showToast('纯画布模式 · 随便点随便划，点右下恢复');
      }
    });
  }

  syncDockWorld();

  /* ========================================================================
     7. Home Interactive Toys: 20 y.o. Sticker, 8x8 LED Matrix, Stack, Arcade Btn
     ======================================================================== */
  // 20 y.o. Age Sticker Confetti
  const ageSticker = document.getElementById('age-sticker');
  if (ageSticker) {
    ageSticker.addEventListener('click', (e) => {
      sfxPop();
      if (window.UfufuPlayground) {
        window.UfufuPlayground.burstConfetti(e.clientX, e.clientY, 28);
      }
      showToast('20岁，正是爱折腾的年纪 ⚡');
    });
  }

  // Interactive 8x8 LED Pixel Matrix (Paintable + Presets!)
  const ledGridEl = document.getElementById('led-grid');
  const matrixPresets = document.querySelectorAll('[data-matrix-preset]');
  const matrixClearBtn = document.getElementById('matrix-clear');

  const PATTERNS = {
    twenty: {
      cls: 'is-on',
      bits: [
        '11100110',
        '00011001',
        '00011001',
        '01101001',
        '10001001',
        '10001001',
        '11110110',
        '00000000',
      ],
    },
    bolt: {
      cls: 'is-coral',
      bits: [
        '00001100',
        '00011000',
        '00110000',
        '01111110',
        '00001100',
        '00011000',
        '00110000',
        '01000000',
      ],
    },
    heart: {
      cls: 'is-coral',
      bits: [
        '00000000',
        '01100110',
        '11111111',
        '11111111',
        '01111110',
        '00111100',
        '00011000',
        '00000000',
      ],
    },
    u: {
      cls: 'is-mint',
      bits: [
        '01100110',
        '01100110',
        '01100110',
        '01100110',
        '01100110',
        '01100110',
        '00111100',
        '00000000',
      ],
    },
  };

  if (ledGridEl) {
    let activeColorCls = 'is-on';
    let isPainting = false;
    let paintMode = true;
    const cells = [];

    for (let i = 0; i < 64; i += 1) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'led-cell';
      cell.setAttribute('aria-label', `LED 像素 ${i + 1}`);

      const toggleCell = (forceState) => {
        const turnOn = typeof forceState === 'boolean' ? forceState : !cell.classList.contains(activeColorCls);
        cell.classList.remove('is-on', 'is-coral', 'is-mint');
        if (turnOn) cell.classList.add(activeColorCls);
      };

      cell.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        isPainting = true;
        paintMode = !(cell.classList.contains('is-on') || cell.classList.contains('is-coral') || cell.classList.contains('is-mint'));
        toggleCell(paintMode);
        sfxPixel(i);
      });

      cell.addEventListener('pointerenter', () => {
        if (!isPainting) return;
        toggleCell(paintMode);
        sfxPixel(i);
      });

      cells.push(cell);
      ledGridEl.appendChild(cell);
    }

    window.addEventListener('pointerup', () => {
      isPainting = false;
    });

    function applyPattern(key) {
      const pat = PATTERNS[key] || PATTERNS.twenty;
      activeColorCls = pat.cls;
      matrixPresets.forEach((b) => b.classList.toggle('is-active', b.dataset.matrixPreset === key));
      for (let r = 0; r < 8; r += 1) {
        for (let c = 0; c < 8; c += 1) {
          const cell = cells[r * 8 + c];
          cell.classList.remove('is-on', 'is-coral', 'is-mint');
          if (pat.bits[r][c] === '1') {
            cell.classList.add(activeColorCls);
          }
        }
      }
    }

    matrixPresets.forEach((btn) => {
      btn.addEventListener('click', () => {
        sfxClick();
        applyPattern(btn.dataset.matrixPreset);
      });
    });

    if (matrixClearBtn) {
      matrixClearBtn.addEventListener('click', () => {
        sfxClick();
        cells.forEach((c) => c.classList.remove('is-on', 'is-coral', 'is-mint'));
        matrixPresets.forEach((b) => b.classList.remove('is-active'));
      });
    }

    applyPattern('twenty');
  }

  // Interactive Tech Stack Commentator
  const stackPills = document.querySelectorAll('[data-stack-pill]');
  const stackTagEl = document.getElementById('stack-quote-tag');
  const stackTextEl = document.getElementById('stack-quote-text');

  stackPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      const key = pill.dataset.stackPill;
      sfxClick();
      stackPills.forEach((p) => p.classList.toggle('is-active', p === pill));
      if (stackTagEl) stackTagEl.textContent = key;
      if (stackTextEl) stackTextEl.textContent = STACK_NOTES[key] || '';
    });
  });

  // Tactile Arcade Charge Button
  const arcadeBtn = document.getElementById('arcade-btn');
  const vibeCountEl = document.getElementById('vibe-count');
  let vibeCount = 20;
  try {
    const savedVibe = parseInt(localStorage.getItem(VIBE_KEY) || '', 10);
    if (!Number.isNaN(savedVibe) && savedVibe >= 20) vibeCount = savedVibe;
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
      sfxPop();
      if (window.UfufuPlayground) {
        window.UfufuPlayground.burstConfetti(e.clientX, e.clientY, 24);
      }
      showToast(`能量 +1 ⚡ 当前已充能 ${vibeCount} 次！`);
    });
  }

  /* ========================================================================
     8. Projects Showcase & Bulletproof Native-Hidden Modals
     ======================================================================== */
  const projectsGrid = document.getElementById('projects-grid');
  const projectFilters = document.querySelectorAll('[data-project-filter]');
  const projectModal = document.getElementById('project-modal');
  const contactModal = document.getElementById('contact-modal');

  let activeProjectFilter = 'all';

  function openModal(modalEl) {
    if (!modalEl) return;
    modalEl.hidden = false;
  }

  function closeModal(modalEl) {
    if (!modalEl) return;
    modalEl.hidden = true;
  }

  function openProjectDetail(p) {
    if (!projectModal) return;
    const kicker = document.getElementById('pm-kicker');
    const title = document.getElementById('pm-title');
    const desc = document.getElementById('pm-desc');
    const tags = document.getElementById('pm-tags');
    const repo = document.getElementById('pm-repo');
    if (kicker) kicker.textContent = `${p.idx} · ${p.status}`;
    if (title) title.textContent = p.title;
    if (desc) desc.textContent = p.detail;
    if (tags) {
      tags.replaceChildren();
      p.tags.forEach((t) => {
        const s = document.createElement('span');
        s.className = 'tag-chip';
        s.textContent = t;
        tags.appendChild(s);
      });
    }
    if (repo) repo.href = p.repo;
    openModal(projectModal);
  }

  function renderProjects() {
    if (!projectsGrid) return;
    projectsGrid.replaceChildren();
    const list = PROJECTS.filter(
      (p) => activeProjectFilter === 'all' || p.category === activeProjectFilter
    );

    list.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bento-card project-tile';

      const top = document.createElement('div');
      top.className = 'card-kicker';
      const idxSpan = document.createElement('span');
      idxSpan.textContent = p.idx;
      const badge = document.createElement('span');
      badge.className = p.badgeClass;
      badge.textContent = p.status;
      top.append(idxSpan, badge);

      const bar = document.createElement('div');
      bar.className = `project-accent-bar ${p.barClass}`;

      const h3 = document.createElement('h3');
      h3.textContent = p.title;

      const summary = document.createElement('p');
      summary.textContent = p.summary;

      const tags = document.createElement('div');
      tags.className = 'tag-row';
      p.tags.forEach((t) => {
        const chip = document.createElement('span');
        chip.className = 'tag-chip';
        chip.textContent = t;
        tags.appendChild(chip);
      });

      const foot = document.createElement('div');
      foot.className = 'card-kicker';
      foot.style.paddingTop = '8px';
      foot.style.borderTop = '1px solid var(--border)';
      const f1 = document.createElement('span');
      f1.textContent = '点击查看详情';
      f1.style.color = 'var(--cobalt)';
      const f2 = document.createElement('span');
      f2.textContent = '↗';
      foot.append(f1, f2);

      btn.append(top, bar, h3, summary, tags, foot);
      btn.addEventListener('click', () => {
        sfxClick();
        openProjectDetail(p);
      });
      projectsGrid.appendChild(btn);
    });
  }

  projectFilters.forEach((btn) => {
    btn.addEventListener('click', () => {
      sfxClick();
      activeProjectFilter = btn.dataset.projectFilter || 'all';
      projectFilters.forEach((b) => b.classList.toggle('is-active', b === btn));
      renderProjects();
    });
  });

  renderProjects();

  // Contact Modal triggers
  document.querySelectorAll('[data-open-contact]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfxClick();
      openModal(contactModal);
    });
  });

  // Backdrop & Close button handlers for ALL modals
  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop || e.target.closest('[data-close-modal]')) {
        sfxClick();
        closeModal(backdrop);
      }
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      finishBoot();
      document.querySelectorAll('.modal-backdrop:not([hidden])').forEach((m) => closeModal(m));
    }
  });

  /* ========================================================================
     9. Instant Non-Blocking Copy-to-Clipboard
     ======================================================================== */
  function copyTextFast(text) {
    let copied = false;
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      copied = document.execCommand('copy');
      document.body.removeChild(ta);
    } catch {
      copied = false;
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    return copied || Boolean(navigator.clipboard);
  }

  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const text = btn.dataset.copy || '';
      copyTextFast(text);
      sfxPop();
      if (window.UfufuPlayground) {
        window.UfufuPlayground.burstConfetti(e.clientX, e.clientY, 14);
      }
      showToast(`已复制链接：${text}`);
    });
  });

  /* ========================================================================
     10. Notes / Learning Logbook (100% Compatible with ufufu-learning-journal-v1)
     ======================================================================== */
  const notesListEl = document.getElementById('notes-list');
  const noteFormEl = document.getElementById('note-form');
  const noteFiltersEl = document.getElementById('note-filters');
  const noteSearchEl = document.getElementById('note-search');
  const exportBtn = document.getElementById('notes-export');
  const importBtn = document.getElementById('notes-import');
  const importFileEl = document.getElementById('notes-import-file');

  let activeTopic = 'all';
  let searchQuery = '';
  let pendingDeleteId = null;
  let pendingTimer = null;

  function loadNotes() {
    try {
      const raw = JSON.parse(localStorage.getItem(JOURNAL_KEY) || 'null');
      if (Array.isArray(raw) && raw.length > 0) return raw;
    } catch {
      // ignore
    }
    return STARTER_NOTES.slice();
  }

  function saveNotes(data) {
    try {
      localStorage.setItem(JOURNAL_KEY, JSON.stringify(data));
    } catch {
      showToast('本地存储空间受限，未能保存');
    }
  }

  let notes = loadNotes();

  function fmtDate(val) {
    const d = new Date(`${val}T12:00:00`);
    if (Number.isNaN(d.getTime())) return val || '';
    return new Intl.DateTimeFormat('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
  }

  function syncHomeNotes() {
    const sorted = notes.slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    const latest = sorted[0] || STARTER_NOTES[0];
    document.querySelectorAll('[data-notes-count]').forEach((el) => {
      el.textContent = String(notes.length).padStart(2, '0');
    });
    const ht = document.getElementById('home-note-title');
    const hb = document.getElementById('home-note-body');
    const hm = document.getElementById('home-note-meta');
    if (ht) ht.textContent = latest.title;
    if (hb) hb.textContent = latest.body;
    if (hm) hm.textContent = `${latest.topic} · ${fmtDate(latest.date)}`;
  }

  function renderNoteFilters() {
    if (!noteFiltersEl) return;
    noteFiltersEl.replaceChildren();
    TOPICS.forEach((t) => {
      const cnt = t === 'all' ? notes.length : notes.filter((n) => n.topic === t).length;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `filter-pill${activeTopic === t ? ' is-active' : ''}`;
      btn.append(document.createTextNode(t === 'all' ? '全部' : t));
      const c = document.createElement('span');
      c.className = 'mono';
      c.style.fontSize = '10.5px';
      c.style.opacity = '0.72';
      c.textContent = String(cnt).padStart(2, '0');
      btn.appendChild(c);
      btn.addEventListener('click', () => {
        sfxClick();
        activeTopic = t;
        renderNotes();
      });
      noteFiltersEl.appendChild(btn);
    });
  }

  function renderNoteItems() {
    if (!notesListEl) return;
    notesListEl.replaceChildren();
    const q = searchQuery.trim().toLowerCase();
    const visible = notes
      .filter((n) => {
        if (activeTopic !== 'all' && n.topic !== activeTopic) return false;
        if (!q) return true;
        return (
          String(n.title || '').toLowerCase().includes(q) ||
          String(n.body || '').toLowerCase().includes(q) ||
          String(n.topic || '').toLowerCase().includes(q)
        );
      })
      .slice()
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

    if (!visible.length) {
      const p = document.createElement('p');
      p.style.textAlign = 'center';
      p.style.color = 'var(--ink-muted)';
      p.style.padding = '32px 12px';
      p.textContent = q ? `没找到包含「${searchQuery.trim()}」的随记。` : '当前主题还没有记录，写下第一条吧。';
      notesListEl.appendChild(p);
      return;
    }

    visible.forEach((entry) => {
      const card = document.createElement('article');
      card.className = 'note-row';

      const top = document.createElement('div');
      top.className = 'note-row-top';

      const meta = document.createElement('div');
      meta.style.display = 'flex';
      meta.style.alignItems = 'center';
      meta.style.gap = '8px';
      const chip = document.createElement('span');
      chip.className = 'tag-chip';
      chip.textContent = entry.topic || '学习笔记';
      const tm = document.createElement('time');
      tm.className = 'mono';
      tm.style.fontSize = '11px';
      tm.style.color = 'var(--ink-muted)';
      tm.textContent = fmtDate(entry.date || '');
      meta.append(chip, tm);
      top.appendChild(meta);

      if (entry.id !== 'starter') {
        const del = document.createElement('button');
        del.type = 'button';
        const isConfirm = pendingDeleteId === entry.id;
        del.className = `del-pill${isConfirm ? ' is-confirm' : ''}`;
        del.textContent = isConfirm ? '确认删除' : '删除';
        del.addEventListener('click', () => {
          sfxClick();
          if (pendingDeleteId !== entry.id) {
            pendingDeleteId = entry.id;
            clearTimeout(pendingTimer);
            pendingTimer = window.setTimeout(() => {
              pendingDeleteId = null;
              renderNoteItems();
            }, 3500);
            renderNoteItems();
            return;
          }
          clearTimeout(pendingTimer);
          pendingDeleteId = null;
          notes = notes.filter((item) => item.id !== entry.id);
          if (!notes.length) notes = STARTER_NOTES.slice();
          saveNotes(notes);
          renderNotes();
          showToast('已删除该条随记');
        });
        top.appendChild(del);
      }

      const h3 = document.createElement('h3');
      h3.textContent = entry.title;
      const body = document.createElement('p');
      body.textContent = entry.body;

      card.append(top, h3, body);
      notesListEl.appendChild(card);
    });
  }

  function renderNotes() {
    renderNoteFilters();
    renderNoteItems();
    syncHomeNotes();
  }

  if (noteSearchEl) {
    noteSearchEl.addEventListener('input', () => {
      searchQuery = noteSearchEl.value;
      renderNoteItems();
    });
  }

  if (noteFormEl) {
    const today = new Date().toISOString().slice(0, 10);
    if (noteFormEl.elements.date) noteFormEl.elements.date.value = today;

    const doSubmit = () => {
      const fd = new FormData(noteFormEl);
      const title = String(fd.get('title') || '').trim();
      const date = String(fd.get('date') || today);
      const topic = String(fd.get('topic') || 'STM32');
      const body = String(fd.get('body') || '').trim();
      if (!title || !body) {
        showToast('请先填写标题和内容');
        return;
      }
      const id =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `note-${Date.now()}-${Math.random().toString(16).slice(2, 7)}`;
      notes.push({ id, date, topic, title, body });
      saveNotes(notes);
      noteFormEl.reset();
      if (noteFormEl.elements.date) noteFormEl.elements.date.value = new Date().toISOString().slice(0, 10);
      if (activeTopic !== 'all' && activeTopic !== topic) activeTopic = 'all';
      renderNotes();
      sfxPop();
      showToast('已保存到本机随记本 ✓');
    };

    noteFormEl.addEventListener('submit', (e) => {
      e.preventDefault();
      doSubmit();
    });

    if (noteFormEl.elements.body) {
      noteFormEl.elements.body.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          doSubmit();
        }
      });
    }
  }

  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      sfxClick();
      const blob = new Blob([JSON.stringify(notes, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ufufu-notes-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(`已导出 ${notes.length} 条随记备份`);
    });
  }

  if (importBtn && importFileEl) {
    importBtn.addEventListener('click', () => importFileEl.click());
    importFileEl.addEventListener('change', async () => {
      const file = importFileEl.files && importFileEl.files[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (!Array.isArray(parsed)) throw new Error('invalid');
        const seen = new Set(notes.map((n) => n.id));
        let added = 0;
        parsed.forEach((item) => {
          if (!item || typeof item.title !== 'string' || typeof item.body !== 'string') return;
          const id = typeof item.id === 'string' && item.id ? item.id : `imp-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
          if (seen.has(id)) return;
          seen.add(id);
          notes.push({
            id,
            date: typeof item.date === 'string' && item.date ? item.date : new Date().toISOString().slice(0, 10),
            topic: typeof item.topic === 'string' && item.topic ? item.topic : '学习笔记',
            title: item.title.trim(),
            body: item.body.trim(),
          });
          added += 1;
        });
        saveNotes(notes);
        renderNotes();
        sfxPop();
        showToast(added > 0 ? `成功导入 ${added} 条随记` : '备份中没有新记录');
      } catch {
        showToast('导入失败：JSON 文件格式无效');
      } finally {
        importFileEl.value = '';
      }
    });
  }

  renderNotes();
})();
