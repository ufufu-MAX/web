/* ==========================================================================
   games.js — ufufu Arcade Engine (4 Playable Native Canvas Mini-Games)
   1. dino     — 小恐龙狂奔 (Chrome Dino endless runner: jump, duck, cacti, birds)
   2. mario    — 超级冒险 (Side-scrolling platformer: ? blocks, coins, pipes, stomp, flagpole)
   3. breakout — 霓虹打砖块 (Mouse/touch paddle, combos, particles, wide-paddle powerups)
   4. snake    — 霓虹贪吃蛇 (Classic crisp grid snake with boost apples & smooth wrap walls)
   ========================================================================== */
(() => {
  'use strict';

  const canvas = document.getElementById('game-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const W = 760;
  const H = 380;
  const BEST_KEY = 'ufufu-arcade-best-v1';

  const hudTitle = document.getElementById('game-hud-title');
  const hudScore = document.getElementById('game-hud-score');
  const hudBest = document.getElementById('game-hud-best');
  const hudHint = document.getElementById('game-hud-hint');
  const overlayEl = document.getElementById('game-overlay');
  const overlayTitle = document.getElementById('game-overlay-title');
  const overlaySub = document.getElementById('game-overlay-sub');
  const overlayBtn = document.getElementById('game-overlay-btn');
  const restartBtn = document.getElementById('game-restart');
  const touchBar = document.getElementById('game-touch-controls');
  const gameTabs = document.querySelectorAll('[data-game-id]');

  const stageBar = document.getElementById('mario-stage-bar');
  const GAME_META = {
    dino: {
      name: '🦖 小恐龙狂奔',
      hint: '空格 / ↑ 跳跃 · ↓ 下蹲躲飞鸟 · 手机点画布或下方按键',
      controls: 'dino',
    },
    mario: {
      name: '🍄 超级冒险 (5大关卡)',
      hint: '← → / A D 移动 · 空格 / ↑ 跳跃 · 踩弹簧飞跃、吃★护盾、过半程存档点冲旗杆！',
      controls: 'mario',
    },
    breakout: {
      name: '🧱 霓虹打砖块',
      hint: '鼠标 / 手指左右滑动控制挡板 · 接住道具变宽板！',
      controls: 'breakout',
    },
    snake: {
      name: '🐍 霓虹贪吃蛇',
      hint: '方向键 / WASD 控制方向 · 吃掉发光能量果不断变长',
      controls: 'snake',
    },
  };

  let bestScores = { dino: 0, mario: 0, breakout: 0, snake: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
    if (saved && typeof saved === 'object') bestScores = { ...bestScores, ...saved };
  } catch {
    // ignore
  }

  function saveBest(id, score) {
    const sc = Math.floor(score);
    if (sc > (bestScores[id] || 0)) {
      bestScores[id] = sc;
      try {
        localStorage.setItem(BEST_KEY, JSON.stringify(bestScores));
      } catch {
        // ignore
      }
      syncHomeBestBadges();
    }
  }

  function syncHomeBestBadges() {
    document.querySelectorAll('[data-best-for]').forEach((el) => {
      const id = el.dataset.bestFor;
      const val = bestScores[id] || 0;
      el.textContent = val > 0 ? `BEST ${val}` : 'READY';
    });
  }

  const sfx = (fn, arg) => {
    if (window.UfufuSfx && typeof window.UfufuSfx[fn] === 'function') {
      window.UfufuSfx[fn](arg);
    }
  };

  const keys = Object.create(null);
  const state = {
    activeGame: 'dino',
    status: 'ready', // 'ready' | 'playing' | 'gameover' | 'win'
    score: 0,
    isArcadeVisible: false,
    pointerX: W * 0.5,
  };

  function setupCanvasHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function setOverlay(show, title, sub, btnLabel) {
    if (!overlayEl) return;
    overlayEl.hidden = !show;
    if (title && overlayTitle) overlayTitle.textContent = title;
    if (sub && overlaySub) overlaySub.textContent = sub;
    if (btnLabel && overlayBtn) overlayBtn.textContent = btnLabel;
  }

  function updateHud() {
    const meta = GAME_META[state.activeGame];
    if (hudTitle) hudTitle.textContent = meta.name;
    if (hudHint) hudHint.textContent = meta.hint;
    if (hudScore) hudScore.textContent = String(Math.floor(state.score)).padStart(5, '0');
    if (hudBest) hudBest.textContent = String(bestScores[state.activeGame] || 0).padStart(5, '0');
  }

  function renderTouchControls() {
    if (!touchBar) return;
    touchBar.replaceChildren();
    const type = GAME_META[state.activeGame].controls;

    const addBtn = (label, keyCode, cls) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `touch-key ${cls || ''}`;
      b.textContent = label;
      const down = (e) => {
        e.preventDefault();
        keys[keyCode] = true;
        if (state.status !== 'playing') startGame();
        if (state.activeGame === 'snake') handleSnakeDirKey(keyCode);
      };
      const up = (e) => {
        e.preventDefault();
        keys[keyCode] = false;
      };
      b.addEventListener('pointerdown', down);
      b.addEventListener('pointerup', up);
      b.addEventListener('pointerleave', up);
      b.addEventListener('pointercancel', up);
      touchBar.appendChild(b);
    };

    if (type === 'dino') {
      addBtn('↓ 下蹲', 'ArrowDown');
      addBtn('↑ 跳跃', 'Space', 'touch-key--primary');
    } else if (type === 'mario') {
      addBtn('◀ 左', 'ArrowLeft');
      addBtn('▶ 右', 'ArrowRight');
      addBtn('↑ 跳跃', 'Space', 'touch-key--primary');
    } else if (type === 'snake') {
      addBtn('◀', 'ArrowLeft');
      addBtn('▲', 'ArrowUp');
      addBtn('▼', 'ArrowDown');
      addBtn('▶', 'ArrowRight');
    } else {
      const tip = document.createElement('span');
      tip.className = 'mono';
      tip.style.fontSize = '12px';
      tip.style.color = 'var(--ink-muted)';
      tip.textContent = '直接在游戏画面上左右拖动即可控制挡板';
      touchBar.appendChild(tip);
    }
  }

  /* ========================================================================
     GAME 1: 🦖 小恐龙狂奔 (DINO RUN)
     ======================================================================== */
  const dino = {
    groundY: 318,
    x: 84,
    y: 318,
    vy: 0,
    ducking: false,
    legPhase: 0,
    speed: 355,
    spawnTimer: 1.0,
    obstacles: [],
    clouds: [],
    dust: [],
    milestone: 100,
  };

  function resetDino() {
    dino.y = dino.groundY;
    dino.vy = 0;
    dino.ducking = false;
    dino.speed = 360;
    dino.spawnTimer = 0.85;
    dino.obstacles = [];
    dino.dust = [];
    dino.milestone = 100;
    dino.clouds = Array.from({ length: 5 }, (_, i) => ({
      x: 110 + i * 165,
      y: 52 + (i % 3) * 34,
      w: 44 + (i % 2) * 18,
    }));
    state.score = 0;
  }

  function updateDino(dt) {
    const jumpPressed = keys.Space || keys.ArrowUp || keys.KeyW;
    const duckPressed = keys.ArrowDown || keys.KeyS;
    dino.ducking = Boolean(duckPressed);

    const onGround = dino.y >= dino.groundY - 0.5;
    if (jumpPressed && onGround) {
      dino.vy = -610;
      sfx('jump');
      for (let i = 0; i < 6; i += 1) {
        dino.dust.push({
          x: dino.x + 12,
          y: dino.groundY - 2,
          vx: -60 - Math.random() * 90,
          vy: -30 - Math.random() * 60,
          life: 0.45,
        });
      }
    }

    // Fast drop if holding down in midair
    const grav = duckPressed && !onGround ? 2800 : 1750;
    dino.vy += grav * dt;
    dino.y += dino.vy * dt;
    if (dino.y > dino.groundY) {
      dino.y = dino.groundY;
      dino.vy = 0;
    }

    dino.speed = Math.min(720, dino.speed + dt * 11.5);
    dino.legPhase += dt * (dino.speed * 0.042);

    state.score += dt * (dino.speed * 0.045);
    if (state.score >= dino.milestone) {
      dino.milestone += 100;
      sfx('coin');
    }

    // Clouds
    dino.clouds.forEach((c) => {
      c.x -= dino.speed * 0.14 * dt;
      if (c.x + c.w < -20) {
        c.x = W + 40 + Math.random() * 80;
        c.y = 44 + Math.random() * 96;
      }
    });

    // Spawn obstacles
    dino.spawnTimer -= dt;
    if (dino.spawnTimer <= 0) {
      const canBird = state.score > 160 && Math.random() < 0.28;
      if (canBird) {
        const heights = [dino.groundY - 30, dino.groundY - 58, dino.groundY - 82];
        dino.obstacles.push({
          type: 'bird',
          x: W + 30,
          y: heights[Math.floor(Math.random() * heights.length)],
          w: 42,
          h: 26,
          wing: 0,
        });
      } else {
        const count = Math.random() < 0.35 ? 2 : 1;
        const tall = Math.random() < 0.45;
        const h = tall ? 52 : 38;
        const w = count === 2 ? 44 : 24;
        dino.obstacles.push({
          type: 'cactus',
          x: W + 30,
          y: dino.groundY - h,
          w,
          h,
          count,
        });
      }
      const gapBase = Math.max(0.72, 1.48 - (dino.speed - 360) * 0.0014);
      dino.spawnTimer = gapBase + Math.random() * 0.65;
    }

    // Dino hitbox (forgiving inner box)
    const dh = dino.ducking && onGround ? 28 : 46;
    const dw = dino.ducking && onGround ? 50 : 34;
    const dx1 = dino.x + 6;
    const dy1 = dino.y - dh + 5;
    const dx2 = dino.x + dw - 6;
    const dy2 = dino.y - 4;

    for (let i = dino.obstacles.length - 1; i >= 0; i -= 1) {
      const o = dino.obstacles[i];
      o.x -= dino.speed * (o.type === 'bird' ? 1.08 : 1) * dt;
      if (o.type === 'bird') o.wing += dt * 11;
      if (o.x + o.w < -40) {
        dino.obstacles.splice(i, 1);
        continue;
      }
      if (dx1 < o.x + o.w - 5 && dx2 > o.x + 5 && dy1 < o.y + o.h - 4 && dy2 > o.y + 4) {
        triggerGameOver(`跑出了 ${Math.floor(state.score)} 分！`);
        return;
      }
    }

    for (let i = dino.dust.length - 1; i >= 0; i -= 1) {
      const p = dino.dust[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) dino.dust.splice(i, 1);
    }
  }

  function renderDino() {
    const nightCycle = Math.floor(state.score / 500) % 2 === 1;
    const dark = document.documentElement.dataset.theme === 'dark' || nightCycle;
    const bg = dark ? '#11131b' : '#f7f6f1';
    const ink = dark ? '#eef1f8' : '#1b1d24';
    const sub = dark ? '#454c61' : '#d2d0c7';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Clouds
    ctx.fillStyle = sub;
    dino.clouds.forEach((c) => {
      ctx.beginPath();
      ctx.roundRect(c.x, c.y, c.w, 12, 6);
      ctx.roundRect(c.x + 10, c.y - 8, c.w * 0.55, 12, 6);
      ctx.fill();
    });

    // Ground horizon + moving pebbles
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, dino.groundY);
    ctx.lineTo(W, dino.groundY);
    ctx.stroke();

    const offset = (state.score * 22) % 48;
    ctx.fillStyle = sub;
    for (let gx = -offset; gx < W; gx += 48) {
      ctx.fillRect(gx, dino.groundY + 8, 12, 2);
      ctx.fillRect(gx + 22, dino.groundY + 15, 6, 2);
    }

    // Dust
    ctx.fillStyle = sub;
    dino.dust.forEach((p) => {
      ctx.globalAlpha = Math.max(0, p.life * 2);
      ctx.fillRect(p.x, p.y, 4, 4);
    });
    ctx.globalAlpha = 1;

    // Obstacles
    dino.obstacles.forEach((o) => {
      if (o.type === 'cactus') {
        ctx.fillStyle = '#00b874';
        const drawOne = (cx, ch) => {
          ctx.fillRect(cx + 7, dino.groundY - ch, 10, ch);
          ctx.fillRect(cx, dino.groundY - ch * 0.65, 7, 6);
          ctx.fillRect(cx, dino.groundY - ch * 0.82, 5, ch * 0.22);
          ctx.fillRect(cx + 17, dino.groundY - ch * 0.52, 7, 6);
          ctx.fillRect(cx + 19, dino.groundY - ch * 0.72, 5, ch * 0.25);
        };
        drawOne(o.x, o.h);
        if (o.count === 2) drawOne(o.x + 21, o.h * 0.78);
      } else {
        // Swooping pterodactyl
        ctx.fillStyle = '#ff4d1c';
        const flap = Math.sin(o.wing) > 0 ? -9 : 8;
        ctx.fillRect(o.x + 10, o.y + 10, 24, 9);
        ctx.fillRect(o.x, o.y + 8, 12, 6); // beak
        ctx.fillRect(o.x + 15, o.y + 10 + flap, 14, 7); // wing
      }
    });

    // Cute Pixel T-Rex
    const onGround = dino.y >= dino.groundY - 0.5;
    const stride = onGround ? (Math.floor(dino.legPhase) % 2 === 0 ? 0 : 1) : 2;
    ctx.fillStyle = '#2952ff';
    if (dino.ducking && onGround) {
      const y0 = dino.y - 28;
      ctx.fillRect(dino.x, y0 + 6, 32, 14);
      ctx.fillRect(dino.x + 28, y0, 22, 16);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(dino.x + 39, y0 + 4, 4, 4);
      ctx.fillStyle = '#2952ff';
      ctx.fillRect(dino.x + (stride === 0 ? 6 : 16), dino.y - 8, 6, 8);
      ctx.fillRect(dino.x + (stride === 0 ? 20 : 10), dino.y - 6, 6, 6);
    } else {
      const y0 = dino.y - 46;
      ctx.fillRect(dino.x + 12, y0, 24, 18); // head
      ctx.fillRect(dino.x + 4, y0 + 16, 24, 20); // body
      ctx.fillRect(dino.x - 4, y0 + 20, 10, 8); // tail
      ctx.fillRect(dino.x + 26, y0 + 20, 7, 5); // tiny arm
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(dino.x + 26, y0 + 4, 4, 4); // eye
      ctx.fillStyle = '#2952ff';
      if (stride === 0) {
        ctx.fillRect(dino.x + 8, dino.y - 11, 6, 11);
        ctx.fillRect(dino.x + 19, dino.y - 7, 6, 7);
      } else if (stride === 1) {
        ctx.fillRect(dino.x + 8, dino.y - 7, 6, 7);
        ctx.fillRect(dino.x + 19, dino.y - 11, 6, 11);
      } else {
        ctx.fillRect(dino.x + 8, dino.y - 10, 6, 10);
        ctx.fillRect(dino.x + 19, dino.y - 10, 6, 10);
      }
    }
  }

  /* ========================================================================
     GAME 2: 🍄 超级冒险 (SUPER ufufu — 5 Handcrafted Themed Stages!)
     Stages:
       1-1 阳光草地 · 1-2 地下矿洞 · 1-3 云端天桥 · 1-4 霓虹夜城 · 1-5 熔岩城堡
     Mechanics:
       ? Blocks · ★ Shield Star · Bounce Springs · Moving Lifts ·
       Patrol Mushrooms · Winged Hoppers · Lava Fireballs · Midpoint Checkpoint
     ======================================================================== */
  const MARIO_STAGES = [
    {
      code: '1-1',
      name: '阳光草地',
      theme: 'plains',
      flagX: 3180,
      checkpointX: 1620,
      grounds: [
        { x: 0, w: 720 },
        { x: 825, w: 540 },
        { x: 1475, w: 620 },
        { x: 2205, w: 460 },
        { x: 2770, w: 620 },
      ],
      blocks: [
        [230, 212, 'q'],
        [360, 212, 'brick'],
        [394, 212, 'q'],
        [428, 212, 'brick'],
        [462, 212, 'star'],
        [496, 212, 'brick'],
        [428, 114, 'q'],
        [940, 212, 'brick'],
        [974, 212, 'q'],
        [1008, 212, 'brick'],
        [1160, 168, 'q'],
        [1194, 168, 'q'],
        [1680, 212, 'brick'],
        [1714, 212, 'q'],
        [1748, 212, 'brick'],
        [1782, 212, 'q'],
        [1910, 146, 'q'],
        [2320, 206, 'brick'],
        [2354, 206, 'star'],
        [2388, 206, 'brick'],
        [2860, 290, 'brick'],
        [2894, 256, 'brick'],
        [2928, 222, 'brick'],
        [2962, 188, 'brick'],
      ],
      pipes: [
        [585, 268, 48, 56],
        [1255, 254, 48, 70],
        [2010, 260, 48, 64],
        [2560, 252, 48, 72],
      ],
      springs: [
        [1105, 308],
        [2475, 308],
      ],
      moving: [],
      coins: [
        [247, 170], [755, 220], [785, 206], [1085, 190], [1120, 140],
        [1405, 206], [1435, 192], [1860, 196], [2130, 206], [2165, 194],
        [2485, 155], [2705, 205], [2735, 195],
      ],
      enemies: [
        ['goomba', 450, 296, -70, 270, 560],
        ['goomba', 1030, 296, -72, 845, 1230],
        ['goomba', 1760, 296, -76, 1510, 1980],
        ['goomba', 1900, 296, 76, 1510, 1980],
        ['goomba', 2390, 296, -80, 2225, 2535],
      ],
      fireballs: [],
    },
    {
      code: '1-2',
      name: '地下矿洞',
      theme: 'cave',
      flagX: 3500,
      checkpointX: 1780,
      grounds: [
        { x: 0, w: 660 },
        { x: 890, w: 500 },
        { x: 1620, w: 520 },
        { x: 2380, w: 460 },
        { x: 3040, w: 660 },
      ],
      blocks: [
        [220, 212, 'brick'], [254, 212, 'q'], [288, 212, 'q'], [322, 212, 'star'],
        [450, 156, 'brick'], [484, 156, 'brick'], [518, 156, 'brick'],
        [980, 212, 'brick'], [1014, 212, 'q'], [1048, 212, 'q'], [1082, 212, 'brick'],
        [1140, 128, 'brick'], [1174, 128, 'brick'], [1208, 128, 'brick'], [1242, 128, 'q'],
        [1850, 212, 'brick'], [1884, 212, 'star'], [1918, 212, 'q'], [1952, 212, 'brick'],
        [2480, 212, 'brick'], [2514, 212, 'q'], [2548, 212, 'brick'],
        [2630, 148, 'brick'], [2664, 148, 'q'], [2698, 148, 'brick'],
        [3140, 290, 'brick'], [3174, 256, 'brick'], [3208, 222, 'brick'], [3242, 188, 'brick'],
      ],
      pipes: [
        [570, 260, 48, 64],
        [1300, 252, 48, 72],
        [2045, 256, 48, 68],
      ],
      springs: [
        [410, 308],
        [1105, 308],
        [2585, 308],
      ],
      moving: [
        // [x, y, w, h, axis('x'|'y'), amp, speed, phase]
        [730, 268, 92, 16, 'x', 54, 1.8, 0],
        [1465, 252, 92, 16, 'x', 56, 2.0, 1.2],
        [2220, 258, 92, 16, 'x', 58, 2.1, 0.4],
        [2895, 254, 92, 16, 'y', 56, 2.1, 0.8],
      ],
      coins: [
        [466, 118], [500, 118], [534, 118], [760, 216], [790, 216],
        [1156, 92], [1190, 92], [1224, 92], [1495, 200], [1525, 200],
        [2250, 206], [2280, 206], [2646, 110], [2680, 110], [2920, 175],
      ],
      enemies: [
        ['goomba', 360, 296, -80, 180, 540],
        ['goomba', 1020, 296, -84, 910, 1275],
        ['goomba', 1200, 296, 84, 910, 1275],
        ['goomba', 1920, 296, -88, 1660, 2020],
        ['hopper', 2520, 296, -72, 2400, 2810],
      ],
      fireballs: [],
    },
    {
      code: '1-3',
      name: '云端天桥',
      theme: 'sky',
      flagX: 3680,
      checkpointX: 1860,
      grounds: [
        { x: 0, w: 500 },
        { x: 610, w: 300 },
        { x: 1030, w: 340 },
        { x: 1620, w: 460 },
        { x: 2320, w: 340 },
        { x: 2920, w: 280 },
        { x: 3320, w: 560 },
      ],
      blocks: [
        [240, 212, 'q'], [274, 212, 'star'], [308, 212, 'q'],
        [700, 194, 'brick'], [734, 194, 'q'], [768, 194, 'brick'],
        [1140, 202, 'brick'], [1174, 202, 'q'], [1208, 202, 'q'],
        [1720, 206, 'brick'], [1754, 206, 'star'], [1788, 206, 'brick'],
        [2410, 186, 'q'], [2444, 186, 'brick'], [2478, 186, 'q'],
        [3010, 206, 'q'], [3044, 206, 'q'],
        [3400, 290, 'brick'], [3434, 256, 'brick'], [3468, 222, 'brick'],
      ],
      pipes: [
        [845, 270, 48, 54],
        [1990, 260, 48, 64],
      ],
      springs: [
        [445, 308],
        [1300, 308],
        [2585, 308],
      ],
      moving: [
        [1455, 250, 92, 16, 'y', 64, 2.2, 0],
        [2165, 256, 92, 16, 'x', 62, 2.1, 0.5],
        [2755, 244, 92, 16, 'x', 66, 2.2, 1.4],
        [3215, 254, 86, 16, 'y', 52, 2.3, 0.3],
      ],
      coins: [
        [530, 165], [560, 150], [590, 165], [955, 200], [985, 190],
        [1365, 140], [1400, 130], [1490, 180], [2185, 196], [2215, 196],
        [2640, 145], [2675, 135], [2785, 186], [3245, 178],
      ],
      enemies: [
        ['hopper', 720, 296, -75, 625, 825],
        ['goomba', 1170, 296, -86, 1045, 1280],
        ['hopper', 1800, 296, -82, 1645, 1965],
        ['goomba', 2450, 296, -90, 2340, 2565],
        ['hopper', 3040, 296, -84, 2935, 3180],
      ],
      fireballs: [],
    },
    {
      code: '1-4',
      name: '霓虹夜城',
      theme: 'neon',
      flagX: 3920,
      checkpointX: 1960,
      grounds: [
        { x: 0, w: 580 },
        { x: 695, w: 460 },
        { x: 1380, w: 430 },
        { x: 1920, w: 520 },
        { x: 2680, w: 480 },
        { x: 3390, w: 720 },
      ],
      blocks: [
        [200, 210, 'q'], [234, 210, 'brick'], [268, 210, 'star'],
        [400, 162, 'brick'], [434, 162, 'q'], [468, 162, 'brick'],
        [810, 212, 'brick'], [844, 212, 'q'], [878, 212, 'q'], [912, 212, 'brick'],
        [1500, 196, 'q'], [1534, 196, 'brick'], [1568, 196, 'q'],
        [2050, 210, 'brick'], [2084, 210, 'star'], [2118, 210, 'brick'], [2152, 210, 'q'],
        [2810, 198, 'brick'], [2844, 198, 'q'], [2878, 198, 'q'], [2912, 198, 'brick'],
        [3520, 290, 'brick'], [3554, 256, 'brick'], [3588, 222, 'brick'], [3622, 188, 'brick'], [3656, 154, 'brick'],
      ],
      pipes: [
        [500, 256, 48, 68],
        [1065, 250, 48, 74],
        [1730, 256, 48, 68],
        [2350, 248, 48, 76],
        [3070, 254, 48, 70],
      ],
      springs: [
        [355, 308],
        [1650, 308],
        [2990, 308],
      ],
      moving: [
        [1235, 250, 92, 16, 'x', 58, 2.3, 0],
        [2525, 250, 92, 16, 'x', 60, 2.4, 1.0],
        [3240, 246, 92, 16, 'y', 62, 2.5, 0.2],
      ],
      coins: [
        [416, 122], [450, 122], [625, 200], [655, 188],
        [1255, 194], [1285, 194], [1695, 145], [1850, 198],
        [2545, 192], [2575, 192], [3045, 142], [3265, 165],
      ],
      enemies: [
        ['goomba', 320, 296, -92, 160, 480],
        ['hopper', 860, 296, -86, 715, 1040],
        ['goomba', 980, 296, 92, 715, 1040],
        ['hopper', 1540, 296, -90, 1400, 1705],
        ['goomba', 2140, 296, -96, 1960, 2320],
        ['hopper', 2260, 296, 88, 1960, 2320],
        ['goomba', 2880, 296, -98, 2700, 3040],
      ],
      fireballs: [],
    },
    {
      code: '1-5',
      name: '熔岩城堡',
      theme: 'castle',
      flagX: 4160,
      checkpointX: 2080,
      grounds: [
        { x: 0, w: 560 },
        { x: 700, w: 420 },
        { x: 1360, w: 460 },
        { x: 2020, w: 480 },
        { x: 2740, w: 440 },
        { x: 3420, w: 920 },
      ],
      blocks: [
        [220, 212, 'brick'], [254, 212, 'star'], [288, 212, 'q'],
        [810, 202, 'brick'], [844, 202, 'q'], [878, 202, 'brick'],
        [1480, 206, 'brick'], [1514, 206, 'q'], [1548, 206, 'q'], [1582, 206, 'brick'],
        [2180, 206, 'brick'], [2214, 206, 'star'], [2248, 206, 'brick'],
        [2860, 200, 'q'], [2894, 200, 'brick'], [2928, 200, 'q'],
        [3680, 290, 'brick'], [3714, 256, 'brick'], [3748, 222, 'brick'], [3782, 188, 'brick'], [3816, 154, 'brick'],
      ],
      pipes: [
        [480, 260, 48, 64],
        [1730, 256, 48, 68],
        [3090, 254, 48, 70],
      ],
      springs: [
        [1035, 308],
        [2420, 308],
        [3540, 308],
      ],
      moving: [
        [1205, 252, 92, 16, 'x', 52, 2.3, 0],
        [1885, 254, 90, 16, 'y', 56, 2.4, 0.7],
        [2585, 250, 92, 16, 'x', 58, 2.5, 1.3],
        [3265, 250, 92, 16, 'x', 58, 2.6, 0.4],
      ],
      coins: [
        [625, 196], [655, 186], [1065, 145], [1230, 196],
        [1915, 184], [2445, 145], [2615, 194], [3295, 194], [3575, 145],
      ],
      enemies: [
        ['goomba', 340, 296, -95, 170, 460],
        ['hopper', 860, 296, -90, 720, 1015],
        ['goomba', 1560, 296, -98, 1380, 1705],
        ['hopper', 1650, 296, 92, 1380, 1705],
        ['goomba', 2280, 296, -102, 2060, 2395],
        ['hopper', 2920, 296, -96, 2760, 3065],
        ['goomba', 3490, 296, -104, 3440, 3660],
      ],
      fireballs: [
        // [x, speed, phase, maxJump]
        [630, 2.4, 0.0, 210],
        [1240, 2.5, 1.4, 215],
        [1915, 2.6, 2.3, 215],
        [2620, 2.7, 0.6, 220],
        [3300, 2.8, 1.9, 220],
      ],
    },
  ];

  const mario = {
    camX: 0,
    stageIdx: 0, // 0..4
    loopCount: 0,
    time: 0,
    checkpointReached: false,
    p: {
      x: 70, y: 240, vx: 0, vy: 0, w: 26, h: 32,
      onGround: false, face: 1, coyote: 0, leg: 0,
      shield: false, invuln: 0, ridingLift: null,
    },
    grounds: [],
    blocks: [],
    pipes: [],
    springs: [],
    moving: [],
    coins: [],
    stars: [],
    enemies: [],
    fireballs: [],
    pops: [],
    flagX: 3180,
    checkpointX: 1620,
    theme: 'plains',
    code: '1-1',
    stageName: '阳光草地',
  };

  function syncMarioStagePills() {
    if (!stageBar) return;
    stageBar.hidden = state.activeGame !== 'mario';
    stageBar.querySelectorAll('[data-mario-stage]').forEach((btn) => {
      const idx = parseInt(btn.dataset.marioStage || '0', 10);
      const active = idx === mario.stageIdx;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function buildMarioStage(idx, useCheckpoint) {
    const safeIdx = ((idx % MARIO_STAGES.length) + MARIO_STAGES.length) % MARIO_STAGES.length;
    const def = MARIO_STAGES[safeIdx];
    const speedBoost = 1 + mario.loopCount * 0.18;

    mario.stageIdx = safeIdx;
    mario.theme = def.theme;
    mario.code = mario.loopCount > 0 ? `${mario.loopCount + 1}-${safeIdx + 1}` : def.code;
    mario.stageName = def.name;
    mario.flagX = def.flagX;
    mario.checkpointX = def.checkpointX;
    mario.time = 0;

    if (!useCheckpoint) {
      mario.checkpointReached = false;
    }

    const spawnX = useCheckpoint && mario.checkpointReached ? def.checkpointX + 12 : 70;
    mario.camX = Math.max(0, spawnX - W * 0.36);
    mario.p = {
      x: spawnX, y: 236, vx: 0, vy: 0, w: 26, h: 32,
      onGround: false, face: 1, coyote: 0, leg: 0,
      shield: false, invuln: 0.6, ridingLift: null,
    };
    mario.pops = [];
    mario.stars = [];

    mario.grounds = def.grounds.map((g) => ({ ...g }));
    mario.blocks = def.blocks.map(([x, y, type]) => ({ x, y, w: 34, h: 34, type, hit: false, bump: 0 }));
    mario.pipes = def.pipes.map(([x, y, w, h]) => ({ x, y, w, h }));
    mario.springs = def.springs.map(([x, y]) => ({ x, y, w: 30, h: 16, bounce: 0 }));
    mario.moving = def.moving.map(([bx, by, w, h, axis, amp, spd, phase]) => {
      const initWave = Math.sin(phase) * amp;
      const ix = axis === 'x' ? bx + initWave : bx;
      const iy = axis === 'y' ? by + initWave : by;
      return {
        bx, by, x: ix, y: iy, prevX: ix, prevY: iy, dx: 0, dy: 0,
        w, h, axis, amp, spd: spd * speedBoost, phase,
      };
    });
    mario.coins = def.coins.map(([x, y]) => ({ x, y, taken: false }));
    mario.enemies = def.enemies.map(([kind, x, y, vx, minX, maxX]) => ({
      kind, x, y, vx: vx * speedBoost, vy: 0, w: 28, h: 28, alive: true, minX, maxX, hopTimer: Math.random() * 1.1,
    }));
    mario.fireballs = def.fireballs.map(([x, spd, phase, maxJump]) => ({
      x, y: 390, spd: spd * speedBoost, phase, maxJump,
    }));

    syncMarioStagePills();
  }

  function resetMario(fromCheckpoint) {
    if (!fromCheckpoint) {
      mario.checkpointReached = false;
    }
    buildMarioStage(mario.stageIdx, Boolean(fromCheckpoint));
  }

  function getMarioStaticSolids() {
    const solids = [];
    mario.grounds.forEach((g) => solids.push({ x: g.x, y: 324, w: g.w, h: 80, kind: 'ground' }));
    mario.pipes.forEach((p) => solids.push({ ...p, kind: 'pipe' }));
    mario.blocks.forEach((b) => solids.push({ ...b, kind: 'block', ref: b }));
    return solids;
  }

  function hurtMario(msg) {
    const p = mario.p;
    if (p.invuln > 0) return;
    if (p.shield) {
      p.shield = false;
      p.invuln = 1.4;
      p.vy = -360;
      p.ridingLift = null;
      sfx('shieldHit');
      mario.pops.push({ x: p.x + 13, y: p.y - 10, text: '护盾抵挡!', life: 0.9 });
      return;
    }
    triggerGameOver(msg);
  }

  function hitMarioBlock(blk) {
    blk.bump = 1;
    if (blk.type === 'star' && !blk.hit) {
      blk.hit = true;
      sfx('powerup');
      mario.stars.push({ x: blk.x + 17, y: blk.y - 18, vx: 95, vy: -220, alive: true });
      mario.pops.push({ x: blk.x + 17, y: blk.y - 10, text: '★ 护盾星!', life: 0.9 });
    } else if (blk.type === 'q' && !blk.hit) {
      blk.hit = true;
      state.score += 100;
      sfx('coin');
      mario.pops.push({ x: blk.x + 17, y: blk.y - 6, text: '+100', life: 0.75 });
    } else {
      sfx('bump');
    }
  }

  function stepMarioPhysics(stepDt, solids, left, right, jump) {
    const p = mario.p;
    mario.time += stepDt;

    // 1. Advance moving platforms and record exact per-substep delta
    for (let i = 0; i < mario.moving.length; i += 1) {
      const m = mario.moving[i];
      m.prevX = m.x;
      m.prevY = m.y;
      const wave = Math.sin(mario.time * m.spd + m.phase) * m.amp;
      if (m.axis === 'x') m.x = m.bx + wave;
      else m.y = m.by + wave;
      m.dx = m.x - m.prevX;
      m.dy = m.y - m.prevY;
    }

    // 2. Carry player seamlessly with currently ridden moving platform BEFORE input & jump
    if (p.ridingLift) {
      const lift = p.ridingLift;
      if (lift.dx) {
        p.x += lift.dx;
        if (p.x < 10) p.x = 10;
        for (let i = 0; i < solids.length; i += 1) {
          const s = solids[i];
          if (p.x < s.x + s.w && p.x + p.w > s.x && p.y < s.y + s.h && p.y + p.h > s.y) {
            if (lift.dx > 0) p.x = s.x - p.w;
            else p.x = s.x + s.w;
          }
        }
      }
      p.y = lift.y - p.h;
      p.onGround = true;
    }

    // 3. Horizontal acceleration & jump trigger
    const maxSpeed = 258;
    if (left) {
      p.vx = Math.max(-maxSpeed, p.vx - 1480 * stepDt);
      p.face = -1;
    } else if (right) {
      p.vx = Math.min(maxSpeed, p.vx + 1480 * stepDt);
      p.face = 1;
    } else {
      p.vx *= Math.pow(0.0008, stepDt);
      if (Math.abs(p.vx) < 8) p.vx = 0;
    }

    if (p.onGround) p.coyote = 0.11;
    else p.coyote = Math.max(0, p.coyote - stepDt);

    if (jump && p.coyote > 0) {
      p.vy = -575;
      p.onGround = false;
      p.coyote = 0;
      p.ridingLift = null;
      sfx('jump');
    }

    const activeLift = p.ridingLift;

    // 4. Horizontal movement & STATIC solid collision only
    //    (Moving platforms are one-way lifts so they NEVER eject/teleport the player sideways!)
    p.x += p.vx * stepDt;
    if (p.x < 10) p.x = 10;
    for (let i = 0; i < solids.length; i += 1) {
      const s = solids[i];
      if (p.x < s.x + s.w && p.x + p.w > s.x && p.y < s.y + s.h && p.y + p.h > s.y) {
        if (p.vx > 0) p.x = s.x - p.w;
        else if (p.vx < 0) p.x = s.x + s.w;
        p.vx = 0;
      }
    }

    // 5. Vertical movement & collision
    if (activeLift && p.x + p.w > activeLift.x + 2 && p.x < activeLift.x + activeLift.w - 2) {
      // Remain cleanly seated on the lift through both upward and downward travel
      p.y = activeLift.y - p.h;
      p.vy = 0;
      p.onGround = true;
      p.ridingLift = activeLift;
      for (let i = 0; i < solids.length; i += 1) {
        const s = solids[i];
        if (p.x < s.x + s.w && p.x + p.w > s.x && p.y < s.y + s.h && p.y + p.h > s.y) {
          if (activeLift.dy < 0) {
            p.y = s.y + s.h;
            p.ridingLift = null;
            p.onGround = false;
          } else {
            p.y = s.y - p.h;
            p.ridingLift = null;
            p.onGround = true;
          }
        }
      }
    } else {
      p.ridingLift = null;
      const prevBottom = p.y + p.h;
      p.vy = Math.min(760, p.vy + 1480 * stepDt);
      p.y += p.vy * stepDt;
      p.onGround = false;

      // 5a. Static solids vertical collision
      for (let i = 0; i < solids.length; i += 1) {
        const s = solids[i];
        if (p.x < s.x + s.w && p.x + p.w > s.x && p.y < s.y + s.h && p.y + p.h > s.y) {
          if (p.vy >= 0) {
            p.y = s.y - p.h;
            p.vy = 0;
            p.onGround = true;
          } else if (p.vy < 0) {
            p.y = s.y + s.h;
            p.vy = 40;
            if (s.kind === 'block' && s.ref) hitMarioBlock(s.ref);
          }
        }
      }

      // 5b. One-way swept landing onto moving platforms (anti-tunneling, zero edge teleport)
      if (!p.onGround && p.vy >= 0) {
        for (let i = 0; i < mario.moving.length; i += 1) {
          const m = mario.moving[i];
          if (p.x + p.w > m.x + 2 && p.x < m.x + m.w - 2) {
            if (prevBottom <= m.prevY + 8 && p.y + p.h >= m.y - 1) {
              p.y = m.y - p.h;
              p.vy = 0;
              p.onGround = true;
              p.ridingLift = m;
              break;
            }
          }
        }
      }
    }

    // 6. Bounce Springs (checked per substep so high falls never tunnel past springs)
    for (let i = 0; i < mario.springs.length; i += 1) {
      const sp = mario.springs[i];
      if (sp.bounce > 0) sp.bounce = Math.max(0, sp.bounce - stepDt * 5);
      if (p.vy >= -20 && p.x + p.w > sp.x && p.x < sp.x + sp.w && p.y + p.h >= sp.y - 2 && p.y + p.h <= sp.y + sp.h + 10) {
        p.y = sp.y - p.h;
        p.vy = -790;
        p.onGround = false;
        p.ridingLift = null;
        sp.bounce = 1;
        sfx('spring');
        mario.pops.push({ x: sp.x + 15, y: sp.y - 12, text: 'BOING!', life: 0.6 });
      }
    }
  }

  function updateMario(dt) {
    const p = mario.p;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);

    const left = keys.ArrowLeft || keys.KeyA;
    const right = keys.ArrowRight || keys.KeyD;
    const jump = keys.Space || keys.ArrowUp || keys.KeyW;

    const solids = getMarioStaticSolids();
    const subSteps = Math.max(1, Math.ceil(dt / 0.01));
    const stepDt = dt / subSteps;
    for (let step = 0; step < subSteps; step += 1) {
      stepMarioPhysics(stepDt, solids, left, right, jump);
    }

    // Bouncing Shield Stars
    mario.stars.forEach((st) => {
      if (!st.alive) return;
      st.vy += 900 * dt;
      st.x += st.vx * dt;
      st.y += st.vy * dt;
      if (st.y > 312) {
        st.y = 312;
        st.vy = -310;
      }
      if (Math.hypot(p.x + p.w * 0.5 - st.x, p.y + p.h * 0.5 - st.y) < 26) {
        st.alive = false;
        p.shield = true;
        state.score += 200;
        sfx('powerup');
        mario.pops.push({ x: p.x + 13, y: p.y - 12, text: '★ 护盾开启!', life: 1.0 });
      }
    });

    if (Math.abs(p.vx) > 20 && p.onGround) p.leg += dt * 14;
    if (p.y > H + 52) {
      const pitMsg = mario.theme === 'castle' ? '掉进熔岩啦！' : '掉进深坑啦！';
      triggerGameOver(`${pitMsg}${mario.checkpointReached ? '（将从存档点复活）' : ''} 得分 ${Math.floor(state.score)}`);
      return;
    }

    // Halfway Checkpoint Flag
    if (!mario.checkpointReached && p.x + p.w >= mario.checkpointX) {
      mario.checkpointReached = true;
      state.score += 150;
      sfx('checkpoint');
      mario.pops.push({ x: mario.checkpointX + 8, y: 230, text: 'CHECKPOINT!', life: 1.2 });
    }

    // Block bump animation
    mario.blocks.forEach((b) => {
      if (b.bump > 0) b.bump = Math.max(0, b.bump - dt * 5);
    });

    // Coins
    mario.coins.forEach((c) => {
      if (c.taken) return;
      if (Math.hypot(p.x + p.w * 0.5 - c.x, p.y + p.h * 0.5 - c.y) < 24) {
        c.taken = true;
        state.score += 50;
        sfx('coin');
        mario.pops.push({ x: c.x, y: c.y - 8, text: '+50', life: 0.65 });
      }
    });

    // Enemies (Patrolling Mushrooms & Winged Hoppers)
    for (let i = 0; i < mario.enemies.length; i += 1) {
      const e = mario.enemies[i];
      if (!e.alive) continue;
      e.x += e.vx * dt;
      if (e.x < e.minX) {
        e.x = e.minX;
        e.vx = Math.abs(e.vx);
      } else if (e.x > e.maxX) {
        e.x = e.maxX;
        e.vx = -Math.abs(e.vx);
      }

      if (e.kind === 'hopper') {
        e.hopTimer -= dt;
        if (e.hopTimer <= 0 && e.y >= 295.5) {
          e.vy = -340;
          e.hopTimer = 1.25 + Math.random() * 0.5;
        }
        e.vy += 980 * dt;
        e.y += e.vy * dt;
        if (e.y > 296) {
          e.y = 296;
          e.vy = 0;
        }
      }

      if (p.x + 4 < e.x + e.w && p.x + p.w - 4 > e.x && p.y + 4 < e.y + e.h && p.y + p.h > e.y) {
        if (p.vy > 0 && p.y + p.h - p.vy * dt <= e.y + 16) {
          e.alive = false;
          p.vy = -390;
          p.ridingLift = null;
          state.score += e.kind === 'hopper' ? 200 : 150;
          sfx('stomp');
          mario.pops.push({ x: e.x + 14, y: e.y - 6, text: e.kind === 'hopper' ? '+200' : '+150', life: 0.75 });
        } else {
          hurtMario(`被怪物撞到了！${mario.checkpointReached ? '（将从存档点复活）' : ''} 得分 ${Math.floor(state.score)}`);
          if (state.status !== 'playing') return;
        }
      }
    }

    // Castle Lava Fireballs
    for (let i = 0; i < mario.fireballs.length; i += 1) {
      const fb = mario.fireballs[i];
      const arc = Math.max(0, Math.sin(mario.time * fb.spd + fb.phase));
      fb.y = 385 - arc * fb.maxJump;
      if (arc > 0.08 && Math.hypot(p.x + p.w * 0.5 - fb.x, p.y + p.h * 0.5 - fb.y) < 20) {
        hurtMario(`被熔岩火球烫到了！${mario.checkpointReached ? '（将从存档点复活）' : ''} 得分 ${Math.floor(state.score)}`);
        if (state.status !== 'playing') return;
      }
    }

    // Floating score popups
    for (let i = mario.pops.length - 1; i >= 0; i -= 1) {
      mario.pops[i].y -= dt * 48;
      mario.pops[i].life -= dt;
      if (mario.pops[i].life <= 0) mario.pops.splice(i, 1);
    }

    // Flagpole Win -> Advance to Next Stage!
    if (p.x + p.w >= mario.flagX) {
      const isFinal = mario.stageIdx === MARIO_STAGES.length - 1;
      state.score += isFinal ? 1000 : 500;
      saveBest('mario', state.score);
      sfx('win');
      if (window.UfufuPlayground) {
        window.UfufuPlayground.burstConfetti(window.innerWidth * 0.5, window.innerHeight * 0.4, isFinal ? 52 : 34);
      }
      if (isFinal) {
        mario.loopCount += 1;
        buildMarioStage(0, false);
        mario.pops.push({ x: 130, y: 185, text: `全关通关! 进入二周目 ${mario.code}`, life: 2.0 });
      } else {
        buildMarioStage(mario.stageIdx + 1, false);
        mario.pops.push({ x: 130, y: 185, text: `STAGE ${mario.code} ${mario.stageName}!`, life: 1.6 });
      }
      updateHud();
    }

    // Smooth camera follow
    const targetCam = Math.max(0, Math.min(mario.flagX - W + 240, p.x - W * 0.36));
    mario.camX += (targetCam - mario.camX) * Math.min(1, dt * 8);
  }

  function renderMario() {
    const theme = mario.theme;
    const darkUi = document.documentElement.dataset.theme === 'dark';

    // 1. Stage-specific Atmospheric Backdrop
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    if (theme === 'cave') {
      sky.addColorStop(0, '#090d1f');
      sky.addColorStop(1, '#162145');
    } else if (theme === 'sky') {
      sky.addColorStop(0, '#ff8e53');
      sky.addColorStop(0.55, '#a86ee8');
      sky.addColorStop(1, '#5d8bff');
    } else if (theme === 'neon') {
      sky.addColorStop(0, '#09061a');
      sky.addColorStop(0.65, '#1d1145');
      sky.addColorStop(1, '#2d1659');
    } else if (theme === 'castle') {
      sky.addColorStop(0, '#17080b');
      sky.addColorStop(0.7, '#341012');
      sky.addColorStop(1, '#5c1910');
    } else if (darkUi) {
      sky.addColorStop(0, '#101936');
      sky.addColorStop(1, '#1f2c56');
    } else {
      sky.addColorStop(0, '#6eb9ff');
      sky.addColorStop(1, '#bfe3ff');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // 2. Parallax Scenery per World
    if (theme === 'neon') {
      // Glowing synthwave city skyline
      for (let i = 0; i < 12; i += 1) {
        const bx = ((i * 110 - mario.camX * 0.22) % 1320 + 1320) % 1320 - 110;
        const bh = 90 + (i * 37) % 120;
        ctx.fillStyle = 'rgba(13, 10, 36, 0.72)';
        ctx.fillRect(bx, H - bh, 72, bh);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(56, 232, 255, 0.35)' : 'rgba(255, 77, 166, 0.35)';
        for (let wy = H - bh + 14; wy < H - 40; wy += 18) {
          ctx.fillRect(bx + 12, wy, 10, 8);
          ctx.fillRect(bx + 34, wy, 10, 8);
          ctx.fillRect(bx + 54, wy, 8, 8);
        }
      }
    } else if (theme === 'cave') {
      // Underground stone ceiling & subtle glowing crystals
      ctx.fillStyle = '#1f2b52';
      ctx.fillRect(0, 0, W, 20);
      ctx.fillStyle = 'rgba(56, 232, 255, 0.25)';
      for (let i = 0; i < 10; i += 1) {
        const cx = ((i * 140 - mario.camX * 0.3) % 1400 + 1400) % 1400 - 80;
        ctx.beginPath();
        ctx.moveTo(cx, 20);
        ctx.lineTo(cx + 8, 42);
        ctx.lineTo(cx + 16, 20);
        ctx.fill();
      }
    } else if (theme === 'castle') {
      // Castle masonry arches in background
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      for (let i = 0; i < 8; i += 1) {
        const ax = ((i * 180 - mario.camX * 0.2) % 1440 + 1440) % 1440 - 100;
        ctx.fillRect(ax, 60, 44, 240);
      }
    } else {
      // Clouds for Plains & Sky
      ctx.fillStyle = theme === 'sky' ? 'rgba(255,244,230,0.72)' : darkUi ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 8; i += 1) {
        const cx = ((i * 220 - mario.camX * 0.25) % 1760 + 1760) % 1760 - 80;
        const cy = 50 + (i % 3) * 34;
        ctx.beginPath();
        ctx.roundRect(cx, cy, 66, 20, 10);
        ctx.roundRect(cx + 14, cy - 11, 36, 18, 9);
        ctx.fill();
      }
    }

    ctx.save();
    ctx.translate(-Math.round(mario.camX), 0);

    // 3. Castle Glowing Lava Pit Floor
    if (theme === 'castle') {
      const lavaGrad = ctx.createLinearGradient(0, 344, 0, H);
      lavaGrad.addColorStop(0, '#ff6b1a');
      lavaGrad.addColorStop(1, '#c91c08');
      ctx.fillStyle = lavaGrad;
      ctx.fillRect(mario.camX - 20, 346, W + 40, 40);
      ctx.fillStyle = '#ffd43b';
      for (let lx = Math.floor(mario.camX / 40) * 40; lx < mario.camX + W + 40; lx += 40) {
        const ly = 346 + Math.sin(mario.time * 4 + lx * 0.05) * 3;
        ctx.fillRect(lx, ly, 20, 4);
      }
    }

    // 4. Grounds per Theme
    const turfColor = theme === 'cave' ? '#38bdf8' : theme === 'sky' ? '#ffd43b' : theme === 'neon' ? '#00e599' : theme === 'castle' ? '#9ca3af' : '#00c47a';
    const dirtColor = theme === 'cave' ? '#253563' : theme === 'sky' ? '#c97a40' : theme === 'neon' ? '#1b1d38' : theme === 'castle' ? '#4b5563' : '#b45a2a';

    mario.grounds.forEach((g) => {
      ctx.fillStyle = dirtColor;
      ctx.fillRect(g.x, 324, g.w, 60);
      ctx.fillStyle = turfColor;
      ctx.fillRect(g.x, 324, g.w, 10);
      ctx.fillStyle = '#0d0e10';
      ctx.fillRect(g.x, 334, g.w, 2);
    });

    // 5. Moving Platforms
    mario.moving.forEach((m) => {
      ctx.fillStyle = theme === 'neon' ? '#38e8ff' : theme === 'castle' ? '#94a3b8' : '#ffd43b';
      ctx.beginPath();
      ctx.roundRect(m.x, m.y, m.w, m.h, 5);
      ctx.fill();
      ctx.strokeStyle = '#0d0e10';
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // 6. Pipes
    mario.pipes.forEach((pipe) => {
      ctx.fillStyle = theme === 'neon' ? '#7c3aed' : theme === 'castle' ? '#64748b' : '#00b874';
      ctx.fillRect(pipe.x + 4, pipe.y + 12, pipe.w - 8, pipe.h - 12);
      ctx.fillStyle = theme === 'neon' ? '#a855f7' : theme === 'castle' ? '#94a3b8' : '#00d98b';
      ctx.fillRect(pipe.x, pipe.y, pipe.w, 14);
      ctx.strokeStyle = '#0d0e10';
      ctx.lineWidth = 2;
      ctx.strokeRect(pipe.x, pipe.y, pipe.w, 14);
      ctx.strokeRect(pipe.x + 4, pipe.y + 14, pipe.w - 8, pipe.h - 14);
    });

    // 7. Bounce Springs
    mario.springs.forEach((sp) => {
      const comp = sp.bounce * 5;
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(sp.x + 6, sp.y + 6 + comp, sp.w - 12, sp.h - 6 - comp);
      ctx.fillStyle = '#ff4d1c';
      ctx.fillRect(sp.x, sp.y + comp, sp.w, 7);
      ctx.strokeStyle = '#0d0e10';
      ctx.lineWidth = 2;
      ctx.strokeRect(sp.x, sp.y + comp, sp.w, 7);
    });

    // 8. Blocks (? Coin, ★ Star Shield, Brick)
    mario.blocks.forEach((b) => {
      const by = b.y - Math.sin(b.bump * Math.PI) * 9;
      if (b.type === 'q' || b.type === 'star') {
        ctx.fillStyle = b.hit ? '#6e685f' : b.type === 'star' ? '#ff922b' : '#ffd43b';
        ctx.fillRect(b.x, by, b.w, b.h);
        ctx.strokeStyle = '#0d0e10';
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x, by, b.w, b.h);
        if (!b.hit) {
          ctx.fillStyle = '#0d0e10';
          ctx.font = '800 17px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(b.type === 'star' ? '★' : '?', b.x + b.w * 0.5, by + 23);
        }
      } else {
        ctx.fillStyle = theme === 'cave' ? '#3b528c' : theme === 'neon' ? '#2952ff' : theme === 'castle' ? '#6b7280' : '#d46336';
        ctx.fillRect(b.x, by, b.w, b.h);
        ctx.strokeStyle = '#0d0e10';
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x, by, b.w, b.h);
        ctx.beginPath();
        ctx.moveTo(b.x, by + 17);
        ctx.lineTo(b.x + b.w, by + 17);
        ctx.stroke();
      }
    });

    // 9. Midpoint Checkpoint Flag
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(mario.checkpointX, 248, 4, 76);
    ctx.fillStyle = mario.checkpointReached ? '#00e599' : '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(mario.checkpointX + 4, 250);
    ctx.lineTo(mario.checkpointX + 30, 260);
    ctx.lineTo(mario.checkpointX + 4, 270);
    ctx.closePath();
    ctx.fill();

    // 10. Coins & Bouncing Shield Stars
    const pulse = Math.abs(Math.cos(performance.now() * 0.005));
    mario.coins.forEach((c) => {
      if (c.taken) return;
      ctx.fillStyle = '#ffd43b';
      ctx.strokeStyle = '#0d0e10';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 4 + pulse * 6, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    mario.stars.forEach((st) => {
      if (!st.alive) return;
      ctx.save();
      ctx.fillStyle = '#ffd43b';
      ctx.shadowColor = '#ffd43b';
      ctx.shadowBlur = 12;
      ctx.font = '800 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', st.x, st.y + 6);
      ctx.restore();
    });

    // 11. Castle Lava Fireballs
    mario.fireballs.forEach((fb) => {
      if (fb.y > 365) return;
      ctx.save();
      ctx.fillStyle = '#ff4d1c';
      ctx.shadowColor = '#ff7b00';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(fb.x, fb.y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd43b';
      ctx.beginPath();
      ctx.arc(fb.x, fb.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // 12. Flagpole & Mini Finish Banner
    ctx.fillStyle = '#eef1f8';
    ctx.fillRect(mario.flagX, 112, 6, 212);
    ctx.fillStyle = mario.stageIdx === MARIO_STAGES.length - 1 ? '#ffd43b' : '#ff4d1c';
    ctx.beginPath();
    ctx.moveTo(mario.flagX + 6, 116);
    ctx.lineTo(mario.flagX + 54, 134);
    ctx.lineTo(mario.flagX + 6, 152);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd43b';
    ctx.beginPath();
    ctx.arc(mario.flagX + 3, 108, 7, 0, Math.PI * 2);
    ctx.fill();

    // 13. Enemies (Mushrooms & Winged Hoppers)
    mario.enemies.forEach((e) => {
      if (!e.alive) return;
      if (e.kind === 'hopper') {
        // Red winged hopping beetle
        ctx.fillStyle = '#ff3b30';
        ctx.beginPath();
        ctx.arc(e.x + 14, e.y + 14, 12, Math.PI, 0);
        ctx.lineTo(e.x + 26, e.y + 24);
        ctx.lineTo(e.x + 2, e.y + 24);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        const wingY = e.y + 4 + Math.sin(mario.time * 16) * 4;
        ctx.fillRect(e.x - 4, wingY, 8, 6);
        ctx.fillRect(e.x + 24, wingY, 8, 6);
        ctx.fillStyle = '#0d0e10';
        ctx.fillRect(e.x + 8, e.y + 13, 3, 4);
        ctx.fillRect(e.x + 17, e.y + 13, 3, 4);
      } else {
        ctx.fillStyle = theme === 'cave' ? '#3b82f6' : theme === 'neon' ? '#ec4899' : '#8b4513';
        ctx.beginPath();
        ctx.arc(e.x + 14, e.y + 12, 13, Math.PI, 0);
        ctx.lineTo(e.x + 27, e.y + 20);
        ctx.lineTo(e.x + 1, e.y + 20);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f5d2a8';
        ctx.fillRect(e.x + 7, e.y + 18, 14, 10);
        ctx.fillStyle = '#0d0e10';
        ctx.fillRect(e.x + 8, e.y + 11, 3, 4);
        ctx.fillRect(e.x + 17, e.y + 11, 3, 4);
      }
    });

    // 14. Player (ufufu Runner + Optional Golden Shield Aura)
    const p = mario.p;
    const blinkHide = p.invuln > 0 && Math.floor(mario.time * 18) % 2 === 0;
    if (!blinkHide) {
      if (p.shield) {
        ctx.save();
        ctx.strokeStyle = '#ffd43b';
        ctx.lineWidth = 2.5;
        ctx.shadowColor = '#ffd43b';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(p.x + p.w * 0.5, p.y + p.h * 0.5, 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = p.shield ? '#ffd43b' : '#ff4d1c';
      ctx.fillRect(p.x + 2, p.y, 22, 8);
      ctx.fillRect(p.face > 0 ? p.x + 14 : p.x - 2, p.y + 4, 14, 4);
      ctx.fillStyle = '#ffd6b0';
      ctx.fillRect(p.x + 4, p.y + 8, 18, 10);
      ctx.fillStyle = '#0d0e10';
      ctx.fillRect(p.face > 0 ? p.x + 16 : p.x + 7, p.y + 10, 3, 4);
      ctx.fillStyle = '#2952ff';
      ctx.fillRect(p.x + 3, p.y + 18, 20, 10);
      const swing = p.onGround && Math.abs(p.vx) > 20 ? Math.sin(p.leg) * 3 : 0;
      ctx.fillStyle = '#0d0e10';
      ctx.fillRect(p.x + 4 + swing, p.y + 27, 7, 5);
      ctx.fillRect(p.x + 15 - swing, p.y + 27, 7, 5);
    }

    // Floating score popups
    ctx.font = '800 13px monospace';
    ctx.textAlign = 'center';
    mario.pops.forEach((pop) => {
      ctx.fillStyle = '#ffd43b';
      ctx.fillText(pop.text, pop.x, pop.y);
    });

    ctx.restore();

    // 15. Stage Name Badge & Progress Mini-Bar
    ctx.fillStyle = 'rgba(13, 14, 16, 0.62)';
    ctx.beginPath();
    ctx.roundRect(14, 12, 134, 24, 999);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${mario.code} ${mario.stageName}`, 24, 28);

    // Shield indicator if active
    if (mario.p.shield) {
      ctx.fillStyle = 'rgba(255, 212, 59, 0.92)';
      ctx.beginPath();
      ctx.roundRect(156, 12, 70, 24, 999);
      ctx.fill();
      ctx.fillStyle = '#0d0e10';
      ctx.font = '800 10.5px monospace';
      ctx.fillText('★ SHIELD', 165, 28);
    }

    // Distance progress bar top-right
    const prog = Math.max(0, Math.min(1, mario.p.x / mario.flagX));
    const barW = 120;
    const barX = W - barW - 18;
    ctx.fillStyle = 'rgba(13, 14, 16, 0.52)';
    ctx.beginPath();
    ctx.roundRect(barX, 19, barW, 8, 999);
    ctx.fill();
    ctx.fillStyle = '#00e599';
    ctx.beginPath();
    ctx.roundRect(barX, 19, Math.max(8, barW * prog), 8, 999);
    ctx.fill();
  }

  /* ========================================================================
     GAME 3: 🧱 霓虹打砖块 (HYPER BREAKOUT)
     ======================================================================== */
  const brk = {
    paddleW: 112,
    paddleX: W * 0.5 - 56,
    paddleY: H - 28,
    ball: { x: W * 0.5, y: H - 46, vx: 210, vy: -290, r: 7 },
    bricks: [],
    sparks: [],
    powerups: [],
    wideTimer: 0,
    combo: 0,
  };

  function seedBricks() {
    brk.bricks = [];
    const colors = ['#ff4d1c', '#ffd43b', '#00d98b', '#2952ff', '#a855f7'];
    const cols = 10;
    const rows = 5;
    const pad = 8;
    const marginX = 32;
    const bw = (W - marginX * 2 - pad * (cols - 1)) / cols;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        brk.bricks.push({
          x: marginX + c * (bw + pad),
          y: 44 + r * 26,
          w: bw,
          h: 18,
          color: colors[r % colors.length],
          alive: true,
        });
      }
    }
  }

  function resetBreakout() {
    state.score = 0;
    brk.paddleW = 112;
    brk.paddleX = W * 0.5 - 56;
    brk.wideTimer = 0;
    brk.combo = 0;
    brk.sparks = [];
    brk.powerups = [];
    brk.ball = { x: W * 0.5, y: H - 46, vx: (Math.random() > 0.5 ? 1 : -1) * 215, vy: -305, r: 7 };
    seedBricks();
  }

  function updateBreakout(dt) {
    if (brk.wideTimer > 0) {
      brk.wideTimer -= dt;
      brk.paddleW = 164;
    } else {
      brk.paddleW = 112;
    }

    if (keys.ArrowLeft || keys.KeyA) state.pointerX -= 520 * dt;
    if (keys.ArrowRight || keys.KeyD) state.pointerX += 520 * dt;
    state.pointerX = Math.max(brk.paddleW * 0.5, Math.min(W - brk.paddleW * 0.5, state.pointerX));
    brk.paddleX = state.pointerX - brk.paddleW * 0.5;

    const b = brk.ball;
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    if (b.x - b.r < 0) {
      b.x = b.r;
      b.vx = Math.abs(b.vx);
      sfx('click');
    } else if (b.x + b.r > W) {
      b.x = W - b.r;
      b.vx = -Math.abs(b.vx);
      sfx('click');
    }
    if (b.y - b.r < 0) {
      b.y = b.r;
      b.vy = Math.abs(b.vy);
      sfx('click');
    }

    // Paddle bounce
    if (b.vy > 0 && b.y + b.r >= brk.paddleY && b.y - b.r <= brk.paddleY + 14 && b.x >= brk.paddleX - 4 && b.x <= brk.paddleX + brk.paddleW + 4) {
      const rel = ((b.x - (brk.paddleX + brk.paddleW * 0.5)) / (brk.paddleW * 0.5));
      const spd = Math.min(540, Math.hypot(b.vx, b.vy) * 1.015);
      const angle = rel * 1.1;
      b.vx = Math.sin(angle) * spd;
      b.vy = -Math.abs(Math.cos(angle) * spd);
      b.y = brk.paddleY - b.r;
      brk.combo = 0;
      sfx('jump');
    }

    if (b.y - b.r > H) {
      triggerGameOver(`球掉下去啦！本局得分 ${Math.floor(state.score)}`);
      return;
    }

    // Brick hits
    let aliveCount = 0;
    for (let i = 0; i < brk.bricks.length; i += 1) {
      const br = brk.bricks[i];
      if (!br.alive) continue;
      aliveCount += 1;
      if (b.x + b.r > br.x && b.x - b.r < br.x + br.w && b.y + b.r > br.y && b.y - b.r < br.y + br.h) {
        br.alive = false;
        aliveCount -= 1;
        b.vy *= -1;
        brk.combo += 1;
        state.score += 20 + brk.combo * 5;
        sfx('brick', brk.combo);
        for (let k = 0; k < 8; k += 1) {
          brk.sparks.push({
            x: br.x + br.w * 0.5,
            y: br.y + br.h * 0.5,
            vx: (Math.random() - 0.5) * 240,
            vy: (Math.random() - 0.5) * 240,
            color: br.color,
            life: 0.45,
          });
        }
        if (Math.random() < 0.14) {
          brk.powerups.push({ x: br.x + br.w * 0.5, y: br.y + br.h, vy: 150 });
        }
        break;
      }
    }

    // Refill bricks if cleared!
    if (aliveCount === 0) {
      state.score += 300;
      sfx('win');
      seedBricks();
    }

    // Powerups
    for (let i = brk.powerups.length - 1; i >= 0; i -= 1) {
      const pw = brk.powerups[i];
      pw.y += pw.vy * dt;
      if (pw.y > H) {
        brk.powerups.splice(i, 1);
      } else if (pw.y >= brk.paddleY - 6 && pw.x >= brk.paddleX && pw.x <= brk.paddleX + brk.paddleW) {
        brk.wideTimer = 8;
        state.score += 50;
        sfx('powerup');
        brk.powerups.splice(i, 1);
      }
    }

    for (let i = brk.sparks.length - 1; i >= 0; i -= 1) {
      const sp = brk.sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.life -= dt;
      if (sp.life <= 0) brk.sparks.splice(i, 1);
    }
  }

  function renderBreakout() {
    ctx.fillStyle = '#0e1018';
    ctx.fillRect(0, 0, W, H);

    // Subtle grid
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 38) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }

    brk.bricks.forEach((br) => {
      if (!br.alive) return;
      ctx.fillStyle = br.color;
      ctx.beginPath();
      ctx.roundRect(br.x, br.y, br.w, br.h, 5);
      ctx.fill();
    });

    brk.powerups.forEach((pw) => {
      ctx.fillStyle = '#00e599';
      ctx.beginPath();
      ctx.roundRect(pw.x - 16, pw.y - 7, 32, 14, 7);
      ctx.fill();
      ctx.fillStyle = '#0d0e10';
      ctx.font = '800 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('WIDE', pw.x, pw.y + 3);
    });

    brk.sparks.forEach((sp) => {
      ctx.globalAlpha = Math.max(0, sp.life * 2.2);
      ctx.fillStyle = sp.color;
      ctx.fillRect(sp.x, sp.y, 4, 4);
    });
    ctx.globalAlpha = 1;

    // Paddle
    ctx.fillStyle = brk.wideTimer > 0 ? '#00e599' : '#ffffff';
    ctx.beginPath();
    ctx.roundRect(brk.paddleX, brk.paddleY, brk.paddleW, 12, 6);
    ctx.fill();

    // Glowing Ball
    ctx.save();
    ctx.fillStyle = '#38e8ff';
    ctx.shadowColor = '#38e8ff';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(brk.ball.x, brk.ball.y, brk.ball.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /* ========================================================================
     GAME 4: 🐍 霓虹贪吃蛇 (NEON SNAKE)
     ======================================================================== */
  const snk = {
    cell: 20,
    cols: Math.floor(W / 20),
    rows: Math.floor(H / 20),
    body: [],
    dir: { x: 1, y: 0 },
    nextDir: { x: 1, y: 0 },
    food: { x: 24, y: 9 },
    timer: 0,
    stepTime: 0.115,
  };

  function spawnSnakeFood() {
    for (let tries = 0; tries < 80; tries += 1) {
      const fx = Math.floor(Math.random() * snk.cols);
      const fy = Math.floor(Math.random() * snk.rows);
      if (!snk.body.some((seg) => seg.x === fx && seg.y === fy)) {
        snk.food = { x: fx, y: fy };
        return;
      }
    }
  }

  function resetSnake() {
    state.score = 0;
    snk.dir = { x: 1, y: 0 };
    snk.nextDir = { x: 1, y: 0 };
    snk.stepTime = 0.115;
    snk.timer = 0;
    snk.body = [
      { x: 12, y: 9 },
      { x: 11, y: 9 },
      { x: 10, y: 9 },
      { x: 9, y: 9 },
    ];
    spawnSnakeFood();
  }

  function handleSnakeDirKey(code) {
    const map = {
      ArrowUp: { x: 0, y: -1 },
      KeyW: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 },
      KeyS: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 },
      KeyA: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
      KeyD: { x: 1, y: 0 },
    };
    const d = map[code];
    if (!d) return;
    if (d.x === -snk.dir.x && d.y === -snk.dir.y) return;
    snk.nextDir = d;
  }

  function updateSnake(dt) {
    snk.timer += dt;
    if (snk.timer < snk.stepTime) return;
    snk.timer -= snk.stepTime;

    snk.dir = snk.nextDir;
    const head = {
      x: (snk.body[0].x + snk.dir.x + snk.cols) % snk.cols,
      y: (snk.body[0].y + snk.dir.y + snk.rows) % snk.rows,
    };

    if (snk.body.some((seg) => seg.x === head.x && seg.y === head.y)) {
      triggerGameOver(`撞到自己啦！长度 ${snk.body.length}，得分 ${Math.floor(state.score)}`);
      return;
    }

    snk.body.unshift(head);
    if (head.x === snk.food.x && head.y === snk.food.y) {
      state.score += 25;
      snk.stepTime = Math.max(0.062, snk.stepTime - 0.0022);
      sfx('coin');
      spawnSnakeFood();
    } else {
      snk.body.pop();
    }
  }

  function renderSnake() {
    ctx.fillStyle = '#0e1018';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += snk.cell) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y <= H; y += snk.cell) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Glowing Apple
    ctx.save();
    ctx.fillStyle = '#ff4d1c';
    ctx.shadowColor = '#ff4d1c';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(snk.food.x * snk.cell + snk.cell * 0.5, snk.food.y * snk.cell + snk.cell * 0.5, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Snake Body
    snk.body.forEach((seg, idx) => {
      const t = idx / Math.max(1, snk.body.length);
      ctx.fillStyle = idx === 0 ? '#38e8ff' : `rgba(0, 224, 145, ${(1 - t * 0.55).toFixed(2)})`;
      ctx.beginPath();
      ctx.roundRect(seg.x * snk.cell + 2, seg.y * snk.cell + 2, snk.cell - 4, snk.cell - 4, 5);
      ctx.fill();
    });
  }

  /* ========================================================================
     Engine Control, Switching & Loop
     ======================================================================== */
  function resetCurrent(fromCheckpoint) {
    if (state.activeGame === 'dino') resetDino();
    else if (state.activeGame === 'mario') {
      if (!fromCheckpoint) {
        state.score = 0;
        mario.loopCount = 0;
      }
      resetMario(Boolean(fromCheckpoint));
    } else if (state.activeGame === 'breakout') resetBreakout();
    else resetSnake();
    updateHud();
  }

  function selectGame(id, autoStart) {
    if (!GAME_META[id]) return;
    state.activeGame = id;
    state.status = 'ready';
    gameTabs.forEach((tab) => {
      const active = tab.dataset.gameId === id;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    if (id === 'mario') {
      mario.stageIdx = 0;
      mario.loopCount = 0;
      mario.checkpointReached = false;
    }
    syncMarioStagePills();
    resetCurrent(false);
    renderTouchControls();
    if (autoStart) {
      startGame(false);
    } else {
      const title = id === 'mario' ? `🍄 ${mario.code} ${mario.stageName}` : GAME_META[id].name;
      setOverlay(true, title, GAME_META[id].hint, '开始游戏 ▶');
    }
  }

  function startGame(fromCheckpoint) {
    const resumeCp = Boolean(fromCheckpoint && state.activeGame === 'mario' && mario.checkpointReached);
    resetCurrent(resumeCp);
    state.status = 'playing';
    setOverlay(false);
    sfx('pop');
  }

  function triggerGameOver(reason) {
    state.status = 'gameover';
    saveBest(state.activeGame, state.score);
    updateHud();
    sfx('crash');
    const canResume = state.activeGame === 'mario' && mario.checkpointReached;
    setOverlay(true, 'GAME OVER', reason, canResume ? '从存档点继续 ↺' : '再来一局 ↺');
  }

  // Mario stage selector bar clicks
  if (stageBar) {
    stageBar.querySelectorAll('[data-mario-stage]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.dataset.marioStage || '0', 10);
        sfx('tab');
        mario.loopCount = 0;
        mario.checkpointReached = false;
        state.score = 0;
        buildMarioStage(idx, false);
        state.status = 'ready';
        updateHud();
        setOverlay(true, `🍄 ${mario.code} ${mario.stageName}`, GAME_META.mario.hint, '挑战本关 ▶');
      });
    });
  }

  // Input listeners
  window.addEventListener('keydown', (e) => {
    if (!state.isArcadeVisible) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      if (!document.activeElement || !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
        e.preventDefault();
      }
    }
    keys[e.code] = true;
    if (state.activeGame === 'snake') handleSnakeDirKey(e.code);

    if (e.code === 'Space' && state.status !== 'playing') {
      startGame(state.status === 'gameover');
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    state.pointerX = ((e.clientX - rect.left) / rect.width) * W;
  });

  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width) state.pointerX = ((e.clientX - rect.left) / rect.width) * W;
    if (state.status !== 'playing') {
      startGame(state.status === 'gameover');
      return;
    }
    if (state.activeGame === 'dino') {
      keys.Space = true;
      window.setTimeout(() => {
        keys.Space = false;
      }, 120);
    }
  });

  if (overlayBtn) overlayBtn.addEventListener('click', () => startGame(state.status === 'gameover'));
  if (restartBtn) {
    restartBtn.addEventListener('click', () => {
      if (state.activeGame === 'mario') mario.checkpointReached = false;
      startGame(false);
    });
  }

  gameTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      sfx('click');
      selectGame(tab.dataset.gameId, false);
    });
  });

  let lastTs = performance.now();
  function frame(now) {
    const dt = Math.min(0.04, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;

    if (state.isArcadeVisible) {
      if (state.status === 'playing') {
        if (state.activeGame === 'dino') updateDino(dt);
        else if (state.activeGame === 'mario') updateMario(dt);
        else if (state.activeGame === 'breakout') updateBreakout(dt);
        else updateSnake(dt);
        saveBest(state.activeGame, state.score);
        updateHud();
      }

      if (state.activeGame === 'dino') renderDino();
      else if (state.activeGame === 'mario') renderMario();
      else if (state.activeGame === 'breakout') renderBreakout();
      else renderSnake();
    }

    window.requestAnimationFrame(frame);
  }

  setupCanvasHiDPI();
  syncHomeBestBadges();
  selectGame('dino', false);
  window.requestAnimationFrame(frame);

  window.UfufuArcade = {
    setVisible: (vis) => {
      state.isArcadeVisible = Boolean(vis);
      if (!vis) {
        Object.keys(keys).forEach((k) => {
          keys[k] = false;
        });
      }
    },
    launch: (id) => {
      selectGame(id, false);
    },
  };
})();
