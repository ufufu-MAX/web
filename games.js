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

  const GAME_META = {
    dino: {
      name: '🦖 小恐龙狂奔',
      hint: '空格 / ↑ 跳跃 · ↓ 下蹲躲飞鸟 · 手机点画布或下方按键',
      controls: 'dino',
    },
    mario: {
      name: '🍄 超级冒险',
      hint: '← → / A D 移动 · 空格 / ↑ 跳跃 · 顶问号箱、踩蘑菇怪、冲旗杆！',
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

  const sfx = (fn) => {
    if (window.UfufuSfx && typeof window.UfufuSfx[fn] === 'function') {
      window.UfufuSfx[fn]();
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
     GAME 2: 🍄 超级冒险 (SUPER ufufu — Side-Scrolling Platformer)
     ======================================================================== */
  const mario = {
    camX: 0,
    stage: 1,
    p: { x: 70, y: 240, vx: 0, vy: 0, w: 26, h: 32, onGround: false, face: 1, coyote: 0, leg: 0 },
    grounds: [],
    blocks: [],
    pipes: [],
    coins: [],
    enemies: [],
    pops: [],
    flagX: 2560,
  };

  function buildMarioStage(stageNum) {
    mario.stage = stageNum || 1;
    mario.camX = 0;
    mario.p = { x: 70, y: 240, vx: 0, vy: 0, w: 26, h: 32, onGround: false, face: 1, coyote: 0, leg: 0 };
    mario.pops = [];

    // Ground segments with fun jumpable pits
    mario.grounds = [
      { x: 0, w: 720 },
      { x: 820, w: 540 },
      { x: 1470, w: 580 },
      { x: 2150, w: 660 },
    ];

    // Bricks & ? Mystery blocks
    const mkB = (x, y, type) => ({ x, y, w: 34, h: 34, type, hit: false, bump: 0 });
    mario.blocks = [
      mkB(240, 212, 'q'),
      mkB(380, 212, 'brick'),
      mkB(414, 212, 'q'),
      mkB(448, 212, 'brick'),
      mkB(482, 212, 'q'),
      mkB(414, 114, 'q'),
      mkB(950, 212, 'brick'),
      mkB(984, 212, 'q'),
      mkB(1018, 212, 'brick'),
      mkB(1180, 170, 'q'),
      mkB(1214, 170, 'q'),
      mkB(1620, 212, 'brick'),
      mkB(1654, 212, 'q'),
      mkB(1688, 212, 'brick'),
      mkB(1840, 148, 'q'),
      mkB(2260, 250, 'brick'),
      mkB(2294, 216, 'brick'),
      mkB(2328, 182, 'brick'),
    ];

    mario.pipes = [
      { x: 590, y: 268, w: 48, h: 56 },
      { x: 1260, y: 254, w: 48, h: 70 },
      { x: 1920, y: 260, w: 48, h: 64 },
    ];

    mario.coins = [
      { x: 257, y: 170, taken: false },
      { x: 755, y: 216, taken: false },
      { x: 785, y: 204, taken: false },
      { x: 1095, y: 216, taken: false },
      { x: 1125, y: 216, taken: false },
      { x: 1405, y: 210, taken: false },
      { x: 1755, y: 180, taken: false },
      { x: 1785, y: 180, taken: false },
      { x: 2085, y: 210, taken: false },
    ];

    const spd = 65 + (mario.stage - 1) * 22;
    mario.enemies = [
      { x: 460, y: 296, vx: -spd, w: 28, h: 28, alive: true, minX: 280, maxX: 560 },
      { x: 1040, y: 296, vx: -spd, w: 28, h: 28, alive: true, minX: 840, maxX: 1230 },
      { x: 1680, y: 296, vx: -spd, w: 28, h: 28, alive: true, minX: 1500, maxX: 1890 },
      { x: 1810, y: 296, vx: spd, w: 28, h: 28, alive: true, minX: 1500, maxX: 1890 },
    ];
    mario.flagX = 2560;
  }

  function resetMario() {
    state.score = 0;
    buildMarioStage(1);
  }

  function getMarioSolids() {
    const solids = [];
    mario.grounds.forEach((g) => solids.push({ x: g.x, y: 324, w: g.w, h: 80, kind: 'ground' }));
    mario.pipes.forEach((p) => solids.push({ ...p, kind: 'pipe' }));
    mario.blocks.forEach((b) => solids.push({ ...b, kind: 'block', ref: b }));
    return solids;
  }

  function updateMario(dt) {
    const p = mario.p;
    const left = keys.ArrowLeft || keys.KeyA;
    const right = keys.ArrowRight || keys.KeyD;
    const jump = keys.Space || keys.ArrowUp || keys.KeyW;

    const maxSpeed = 248;
    if (left) {
      p.vx = Math.max(-maxSpeed, p.vx - 1400 * dt);
      p.face = -1;
    } else if (right) {
      p.vx = Math.min(maxSpeed, p.vx + 1400 * dt);
      p.face = 1;
    } else {
      p.vx *= Math.pow(0.0008, dt);
      if (Math.abs(p.vx) < 8) p.vx = 0;
    }

    if (p.onGround) p.coyote = 0.1;
    else p.coyote = Math.max(0, p.coyote - dt);

    if (jump && p.coyote > 0) {
      p.vy = -565;
      p.onGround = false;
      p.coyote = 0;
      sfx('jump');
    }

    p.vy += 1480 * dt;
    const solids = getMarioSolids();

    // Horizontal move & collision
    p.x += p.vx * dt;
    if (p.x < 10) p.x = 10;
    solids.forEach((s) => {
      if (p.x < s.x + s.w && p.x + p.w > s.x && p.y < s.y + s.h && p.y + p.h > s.y) {
        if (p.vx > 0) p.x = s.x - p.w;
        else if (p.vx < 0) p.x = s.x + s.w;
        p.vx = 0;
      }
    });

    // Vertical move & collision
    p.y += p.vy * dt;
    p.onGround = false;
    solids.forEach((s) => {
      if (p.x < s.x + s.w && p.x + p.w > s.x && p.y < s.y + s.h && p.y + p.h > s.y) {
        if (p.vy > 0) {
          p.y = s.y - p.h;
          p.vy = 0;
          p.onGround = true;
        } else if (p.vy < 0) {
          p.y = s.y + s.h;
          p.vy = 40;
          if (s.kind === 'block' && s.ref) {
            const blk = s.ref;
            blk.bump = 1;
            if (blk.type === 'q' && !blk.hit) {
              blk.hit = true;
              state.score += 100;
              sfx('coin');
              mario.pops.push({ x: blk.x + 17, y: blk.y - 6, text: '+100', life: 0.75 });
            } else {
              sfx('click');
            }
          }
        }
      }
    });

    if (Math.abs(p.vx) > 20 && p.onGround) p.leg += dt * 14;
    if (p.y > H + 50) {
      triggerGameOver(`掉进深坑啦！本局得分 ${Math.floor(state.score)}`);
      return;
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

    // Enemies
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

      if (p.x + 4 < e.x + e.w && p.x + p.w - 4 > e.x && p.y + 4 < e.y + e.h && p.y + p.h > e.y) {
        if (p.vy > 0 && p.y + p.h - p.vy * dt <= e.y + 14) {
          // Stomp!
          e.alive = false;
          p.vy = -370;
          state.score += 150;
          sfx('pop');
          mario.pops.push({ x: e.x + 14, y: e.y - 6, text: '+150', life: 0.75 });
        } else {
          triggerGameOver(`被蘑菇怪撞到了！得分 ${Math.floor(state.score)}`);
          return;
        }
      }
    }

    // Floating score popups
    for (let i = mario.pops.length - 1; i >= 0; i -= 1) {
      mario.pops[i].y -= dt * 48;
      mario.pops[i].life -= dt;
      if (mario.pops[i].life <= 0) mario.pops.splice(i, 1);
    }

    // Flagpole Win!
    if (p.x + p.w >= mario.flagX) {
      state.score += 500;
      saveBest('mario', state.score);
      sfx('win');
      if (window.UfufuPlayground) window.UfufuPlayground.burstConfetti(window.innerWidth * 0.5, window.innerHeight * 0.4, 34);
      buildMarioStage(mario.stage + 1);
      mario.pops.push({ x: 110, y: 190, text: `STAGE ${mario.stage}!`, life: 1.4 });
    }

    // Smooth camera follow
    const targetCam = Math.max(0, Math.min(mario.flagX - W + 220, p.x - W * 0.36));
    mario.camX += (targetCam - mario.camX) * Math.min(1, dt * 8);
  }

  function renderMario() {
    const dark = document.documentElement.dataset.theme === 'dark';
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    if (dark) {
      sky.addColorStop(0, '#101936');
      sky.addColorStop(1, '#1f2c56');
    } else {
      sky.addColorStop(0, '#6eb9ff');
      sky.addColorStop(1, '#bfe3ff');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Distant parallax hills & clouds
    ctx.fillStyle = dark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 8; i += 1) {
      const cx = (i * 220 - mario.camX * 0.25 + 1800) % 1600 - 80;
      const cy = 52 + (i % 3) * 32;
      ctx.beginPath();
      ctx.roundRect(cx, cy, 62, 20, 10);
      ctx.roundRect(cx + 14, cy - 11, 34, 18, 9);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(-Math.round(mario.camX), 0);

    // Ground with green turf top
    mario.grounds.forEach((g) => {
      ctx.fillStyle = '#b45a2a';
      ctx.fillRect(g.x, 324, g.w, 60);
      ctx.fillStyle = '#00c47a';
      ctx.fillRect(g.x, 324, g.w, 10);
      ctx.fillStyle = '#0d0e10';
      ctx.fillRect(g.x, 334, g.w, 2);
    });

    // Pipes
    mario.pipes.forEach((pipe) => {
      ctx.fillStyle = '#00b874';
      ctx.fillRect(pipe.x + 4, pipe.y + 12, pipe.w - 8, pipe.h - 12);
      ctx.fillStyle = '#00d98b';
      ctx.fillRect(pipe.x, pipe.y, pipe.w, 14);
      ctx.strokeStyle = '#0d0e10';
      ctx.lineWidth = 2;
      ctx.strokeRect(pipe.x, pipe.y, pipe.w, 14);
      ctx.strokeRect(pipe.x + 4, pipe.y + 14, pipe.w - 8, pipe.h - 14);
    });

    // Blocks
    mario.blocks.forEach((b) => {
      const by = b.y - Math.sin(b.bump * Math.PI) * 9;
      if (b.type === 'q') {
        ctx.fillStyle = b.hit ? '#7e7366' : '#ffd43b';
        ctx.fillRect(b.x, by, b.w, b.h);
        ctx.strokeStyle = '#0d0e10';
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x, by, b.w, b.h);
        if (!b.hit) {
          ctx.fillStyle = '#0d0e10';
          ctx.font = '800 18px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('?', b.x + b.w * 0.5, by + 24);
        }
      } else {
        ctx.fillStyle = '#d46336';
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

    // Coins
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

    // Flagpole
    ctx.fillStyle = '#eef1f8';
    ctx.fillRect(mario.flagX, 118, 6, 206);
    ctx.fillStyle = '#ff4d1c';
    ctx.beginPath();
    ctx.moveTo(mario.flagX + 6, 122);
    ctx.lineTo(mario.flagX + 52, 138);
    ctx.lineTo(mario.flagX + 6, 154);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd43b';
    ctx.beginPath();
    ctx.arc(mario.flagX + 3, 114, 7, 0, Math.PI * 2);
    ctx.fill();

    // Mushroom enemies
    mario.enemies.forEach((e) => {
      if (!e.alive) return;
      ctx.fillStyle = '#8b4513';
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
    });

    // Player (cute cap-wearing ufufu runner)
    const p = mario.p;
    ctx.fillStyle = '#ff4d1c';
    ctx.fillRect(p.x + 2, p.y, 22, 8); // red cap
    ctx.fillRect(p.face > 0 ? p.x + 14 : p.x - 2, p.y + 4, 14, 4); // cap visor
    ctx.fillStyle = '#ffd6b0';
    ctx.fillRect(p.x + 4, p.y + 8, 18, 10); // face
    ctx.fillStyle = '#0d0e10';
    ctx.fillRect(p.face > 0 ? p.x + 16 : p.x + 7, p.y + 10, 3, 4); // eye
    ctx.fillStyle = '#2952ff';
    ctx.fillRect(p.x + 3, p.y + 18, 20, 10); // overalls
    const swing = p.onGround && Math.abs(p.vx) > 20 ? Math.sin(p.leg) * 3 : 0;
    ctx.fillStyle = '#0d0e10';
    ctx.fillRect(p.x + 4 + swing, p.y + 27, 7, 5);
    ctx.fillRect(p.x + 15 - swing, p.y + 27, 7, 5);

    // Floating score popups
    ctx.font = '800 13px monospace';
    ctx.textAlign = 'center';
    mario.pops.forEach((pop) => {
      ctx.fillStyle = '#ffd43b';
      ctx.fillText(pop.text, pop.x, pop.y);
    });

    ctx.restore();

    // Stage badge
    ctx.fillStyle = 'rgba(13, 14, 16, 0.55)';
    ctx.beginPath();
    ctx.roundRect(14, 12, 84, 24, 999);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`STAGE 0${mario.stage}`, 56, 28);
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
        sfx('coin');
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
        sfx('pop');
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
  function resetCurrent() {
    if (state.activeGame === 'dino') resetDino();
    else if (state.activeGame === 'mario') resetMario();
    else if (state.activeGame === 'breakout') resetBreakout();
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
    resetCurrent();
    renderTouchControls();
    if (autoStart) {
      startGame();
    } else {
      setOverlay(true, GAME_META[id].name, GAME_META[id].hint, '开始游戏 ▶');
    }
  }

  function startGame() {
    resetCurrent();
    state.status = 'playing';
    setOverlay(false);
    sfx('pop');
  }

  function triggerGameOver(reason) {
    state.status = 'gameover';
    saveBest(state.activeGame, state.score);
    updateHud();
    sfx('crash');
    setOverlay(true, 'GAME OVER', reason, '再来一局 ↺');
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
      startGame();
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
      startGame();
      return;
    }
    if (state.activeGame === 'dino') {
      keys.Space = true;
      window.setTimeout(() => {
        keys.Space = false;
      }, 120);
    }
  });

  if (overlayBtn) overlayBtn.addEventListener('click', startGame);
  if (restartBtn) {
    restartBtn.addEventListener('click', () => {
      startGame();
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
