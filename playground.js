/* ==========================================================================
   playground.js — 3 Playable Interactive Canvas/WebGL/Physics Worlds
   0 External Dependencies · Runs 100% on Visitor GPU/Canvas (0% Server CPU)
   Worlds:
     1. 'grid'     — 磁力点阵 (Spring-physics reactive dot field + click shockwaves)
     2. 'liquid'   — 液态极光 (WebGL GLSL vibrant cobalt/coral/mint fluid shader)
     3. 'stickers' — 重力贴纸 (2D rigid-body bouncing tech badges you can bat around!)
   ========================================================================== */
(() => {
  'use strict';

  const glCanvas = document.getElementById('gl-stage');
  const fxCanvas = document.getElementById('fx-stage');
  if (!fxCanvas) return;

  const fx = fxCanvas.getContext('2d', { alpha: true });
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const state = {
    world: 'grid', // 'grid' | 'liquid' | 'stickers'
    dark: false,
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: Math.min(window.devicePixelRatio || 1, 1.75),
    time: 0,
    mx: window.innerWidth * 0.5,
    my: window.innerHeight * 0.45,
    pmx: window.innerWidth * 0.5,
    pmy: window.innerHeight * 0.45,
    mvx: 0,
    mvy: 0,
    pointerIn: false,
    pulseX: 0.5,
    pulseY: 0.5,
    pulseAge: 99,
    hidden: false,
  };

  /* ========================================================================
     A. WebGL Vibrant Liquid Mesh Shader ('liquid')
     ======================================================================== */
  let gl = null;
  let glProgram = null;
  let glU = null;

  const VERT = `
    attribute vec2 a_pos;
    void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
  `;

  const FRAG = `
    precision highp float;
    uniform vec2 u_res;
    uniform float u_time;
    uniform vec2 u_mouse;
    uniform vec2 u_pulse;
    uniform float u_pulseAge;
    uniform float u_dark;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.52;
      mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p = rot * p * 2.01 + vec2(1.4, 7.1);
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec2 uv = gl_FragCoord.xy / u_res;
      float aspect = u_res.x / max(1.0, u_res.y);
      vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
      vec2 m = (vec2(u_mouse.x, 1.0 - u_mouse.y) - 0.5) * vec2(aspect, 1.0);

      // Magnetic liquid push around cursor
      vec2 dm = p - m;
      float distM = length(dm);
      float lens = exp(-distM * distM * 9.0);
      p += normalize(dm + vec2(0.0001)) * lens * 0.095 * sin(distM * 16.0 - u_time * 3.5);

      // Click expanding energy ripple
      vec2 dp = p - (vec2(u_pulse.x, 1.0 - u_pulse.y) - 0.5) * vec2(aspect, 1.0);
      float distP = length(dp);
      float ring = exp(-pow((distP - u_pulseAge * 1.1) * 14.0, 2.0)) * exp(-u_pulseAge * 1.5);
      p += normalize(dp + vec2(0.0001)) * ring * 0.05;

      float t = u_time * 0.28;
      vec2 q = vec2(fbm(p * 1.5 + vec2(t, -t * 0.5)), fbm(p * 1.5 + vec2(3.8 - t * 0.6, 1.9 + t * 0.4)));
      vec2 r = vec2(fbm(p * 1.9 + 2.8 * q + vec2(2.1 + t * 0.5, 6.2)), fbm(p * 1.9 + 2.8 * q + vec2(7.4, 1.5 + t * 0.5)));
      float f = fbm(p * 1.6 + 2.2 * r);

      // Youthful Electric Palette: Cobalt + Coral + Mint + Violet
      vec3 cCobalt = vec3(0.16, 0.34, 1.0);
      vec3 cMint   = vec3(0.04, 0.84, 0.58);
      vec3 cCoral  = vec3(1.0, 0.32, 0.14);
      vec3 cViolet = vec3(0.54, 0.25, 0.98);

      vec3 lightBase = vec3(0.955, 0.95, 0.935);
      vec3 darkBase  = vec3(0.045, 0.05, 0.08);
      vec3 base = mix(lightBase, darkBase, u_dark);

      vec3 ink = mix(cCobalt, cViolet, clamp(q.y * 1.2, 0.0, 1.0));
      ink = mix(ink, cMint, smoothstep(0.45, 0.82, r.x) * 0.72);
      ink = mix(ink, cCoral, smoothstep(0.55, 0.9, f) * 0.65);

      float blendAmt = mix(0.24 + 0.22 * smoothstep(0.32, 0.82, f), 0.52 + 0.34 * smoothstep(0.28, 0.85, f), u_dark);
      vec3 col = mix(base, ink, blendAmt);

      // Cursor specular halo
      float halo = exp(-pow((distM - 0.1) * 30.0, 2.0)) * 0.32;
      col += mix(vec3(0.16, 0.34, 1.0), vec3(0.25, 0.9, 1.0), u_dark) * (halo + ring * 0.5);

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  function initWebGL() {
    if (!glCanvas) return false;
    try {
      gl = glCanvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
      if (!gl) return false;
      const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          gl.deleteShader(s);
          return null;
        }
        return s;
      };
      const vs = compile(gl.VERTEX_SHADER, VERT);
      const fs = compile(gl.FRAGMENT_SHADER, FRAG);
      if (!vs || !fs) return false;
      glProgram = gl.createProgram();
      gl.attachShader(glProgram, vs);
      gl.attachShader(glProgram, fs);
      gl.linkProgram(glProgram);
      if (!gl.getProgramParameter(glProgram, gl.LINK_STATUS)) return false;

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(glProgram, 'a_pos');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      glU = {
        res: gl.getUniformLocation(glProgram, 'u_res'),
        time: gl.getUniformLocation(glProgram, 'u_time'),
        mouse: gl.getUniformLocation(glProgram, 'u_mouse'),
        pulse: gl.getUniformLocation(glProgram, 'u_pulse'),
        pulseAge: gl.getUniformLocation(glProgram, 'u_pulseAge'),
        dark: gl.getUniformLocation(glProgram, 'u_dark'),
      };
      return true;
    } catch {
      gl = null;
      return false;
    }
  }
  const webglReady = initWebGL();

  /* ========================================================================
     B. World 1: Spring-Physics Magnetic Dot Grid ('grid')
     ======================================================================== */
  const grid = {
    dots: [],
    waves: [],
  };

  function buildGrid() {
    grid.dots = [];
    const spacing = state.width < 640 ? 34 : 38;
    const cols = Math.ceil(state.width / spacing) + 1;
    const rows = Math.ceil(state.height / spacing) + 1;
    const offX = (state.width - (cols - 1) * spacing) * 0.5;
    const offY = (state.height - (rows - 1) * spacing) * 0.5;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const bx = offX + c * spacing;
        const by = offY + r * spacing;
        grid.dots.push({ bx, by, x: bx, y: by, vx: 0, vy: 0, energy: 0 });
      }
    }
  }

  function triggerGridWave(x, y, power) {
    grid.waves.push({ x, y, r: 10, maxR: Math.max(state.width, state.height) * 0.55, power: power || 1, alpha: 0.7 });
    if (grid.waves.length > 8) grid.waves.shift();
  }

  function renderGrid(w, h, dt) {
    fx.clearRect(0, 0, w, h);

    // Update waves
    for (let i = grid.waves.length - 1; i >= 0; i -= 1) {
      const wv = grid.waves[i];
      wv.r += dt * 520;
      wv.alpha *= Math.pow(0.16, dt);
      if (wv.r > wv.maxR || wv.alpha < 0.02) {
        grid.waves.splice(i, 1);
      }
    }

    const influenceR = 165;
    const stiffness = 140;
    const damping = Math.pow(0.0025, dt);

    // Subtle glowing radial aura under cursor
    if (state.pointerIn) {
      const aura = fx.createRadialGradient(state.mx, state.my, 4, state.mx, state.my, 190);
      aura.addColorStop(0, state.dark ? 'rgba(65, 114, 255, 0.14)' : 'rgba(41, 82, 255, 0.09)');
      aura.addColorStop(0.55, state.dark ? 'rgba(255, 77, 28, 0.06)' : 'rgba(255, 77, 28, 0.04)');
      aura.addColorStop(1, 'rgba(41, 82, 255, 0)');
      fx.fillStyle = aura;
      fx.beginPath();
      fx.arc(state.mx, state.my, 190, 0, Math.PI * 2);
      fx.fill();
    }

    // Draw expanding shockwave rings
    grid.waves.forEach((wv) => {
      fx.strokeStyle = state.dark
        ? `rgba(88, 138, 255, ${(wv.alpha * 0.65).toFixed(3)})`
        : `rgba(41, 82, 255, ${(wv.alpha * 0.45).toFixed(3)})`;
      fx.lineWidth = 1.6;
      fx.beginPath();
      fx.arc(wv.x, wv.y, wv.r, 0, Math.PI * 2);
      fx.stroke();
    });

    const baseColor = state.dark ? [132, 144, 170] : [145, 148, 158];
    const hotColor = [41, 82, 255]; // Electric Cobalt
    const coralColor = [255, 77, 28]; // Hyper Coral

    for (let i = 0; i < grid.dots.length; i += 1) {
      const d = grid.dots[i];

      // Spring return to home
      d.vx += (d.bx - d.x) * stiffness * dt;
      d.vy += (d.by - d.y) * stiffness * dt;

      // Cursor magnetic repulsion + swirl
      if (state.pointerIn) {
        const dx = d.x - state.mx;
        const dy = d.y - state.my;
        const dist = Math.hypot(dx, dy);
        if (dist < influenceR && dist > 0.5) {
          const force = (1 - dist / influenceR) * 1050 * dt;
          const nx = dx / dist;
          const ny = dy / dist;
          d.vx += nx * force + state.mvx * (1 - dist / influenceR) * 2.2;
          d.vy += ny * force + state.mvy * (1 - dist / influenceR) * 2.2;
          d.energy = Math.min(1, d.energy + (1 - dist / influenceR) * 3.5 * dt);
        }
      }

      // Shockwave blast on click
      for (let wi = 0; wi < grid.waves.length; wi += 1) {
        const wv = grid.waves[wi];
        const dx = d.x - wv.x;
        const dy = d.y - wv.y;
        const dist = Math.hypot(dx, dy);
        const band = Math.abs(dist - wv.r);
        if (band < 42 && dist > 1) {
          const kick = (1 - band / 42) * 1650 * wv.power * wv.alpha * dt;
          d.vx += (dx / dist) * kick;
          d.vy += (dy / dist) * kick;
          d.energy = Math.min(1, d.energy + (1 - band / 42) * 0.9);
        }
      }

      d.vx *= damping;
      d.vy *= damping;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.energy *= Math.pow(0.08, dt);

      const disp = Math.hypot(d.x - d.bx, d.y - d.by);
      const glow = Math.min(1, d.energy + disp / 26);

      // Draw crisp tiny spring vector tail when displaced
      if (disp > 3.5) {
        fx.strokeStyle =
          glow > 0.65
            ? `rgba(255, 77, 28, ${(glow * 0.48).toFixed(3)})`
            : `rgba(41, 82, 255, ${(glow * 0.42).toFixed(3)})`;
        fx.lineWidth = 1.15;
        fx.beginPath();
        fx.moveTo(d.bx, d.by);
        fx.lineTo(d.x, d.y);
        fx.stroke();
      }

      const target = glow > 0.68 ? coralColor : hotColor;
      const t = Math.min(1, glow * 1.15);
      const rCol = Math.round(baseColor[0] + (target[0] - baseColor[0]) * t);
      const gCol = Math.round(baseColor[1] + (target[1] - baseColor[1]) * t);
      const bCol = Math.round(baseColor[2] + (target[2] - baseColor[2]) * t);
      const alpha = (state.dark ? 0.34 : 0.42) + glow * 0.56;
      const radius = 1.6 + glow * 2.4;

      fx.fillStyle = `rgba(${rCol},${gCol},${bCol},${alpha.toFixed(3)})`;
      fx.beginPath();
      fx.arc(d.x, d.y, radius, 0, Math.PI * 2);
      fx.fill();
    }
  }

  /* ========================================================================
     C. World 3: 2D Physics Gravity Tech Stickers ('stickers')
     ======================================================================== */
  const STICKER_PRESETS = [
    { label: 'ufufu', bg: '#FF4D1C', fg: '#FFFFFF', shape: 'pill' },
    { label: 'PLAY!', bg: '#2952FF', fg: '#FFFFFF', shape: 'pill' },
    { label: 'GG EZ', bg: '#0D0E10', fg: '#FFFFFF', shape: 'pill' },
    { label: 'WIN ★', bg: '#00C97E', fg: '#091410', shape: 'pill' },
    { label: 'HELLO', bg: '#FFD43B', fg: '#14130D', shape: 'pill' },
    { label: 'ARCADE', bg: '#7C3AED', fg: '#FFFFFF', shape: 'pill' },
    { label: '⚡', bg: '#FF4D1C', fg: '#FFFFFF', shape: 'circle' },
    { label: '★', bg: '#2952FF', fg: '#FFFFFF', shape: 'circle' },
    { label: 'FUN', bg: '#0EA5E9', fg: '#FFFFFF', shape: 'pill' },
    { label: 'COOL', bg: '#16171A', fg: '#00E599', shape: 'pill' },
  ];

  const stickers = [];

  function spawnSticker(x, y, presetIdx) {
    const p = STICKER_PRESETS[typeof presetIdx === 'number' ? presetIdx % STICKER_PRESETS.length : Math.floor(Math.random() * STICKER_PRESETS.length)];
    const r = p.shape === 'circle' ? 24 : 28 + p.label.length * 4.2;
    stickers.push({
      x: typeof x === 'number' ? x : 100 + Math.random() * Math.max(120, state.width - 200),
      y: typeof y === 'number' ? y : 90 + Math.random() * 140,
      vx: (Math.random() - 0.5) * 320,
      vy: -80 - Math.random() * 180,
      rot: (Math.random() - 0.5) * 0.5,
      vrot: (Math.random() - 0.5) * 3.2,
      r,
      h: 40,
      w: p.shape === 'circle' ? 48 : Math.max(76, p.label.length * 11 + 34),
      ...p,
    });
    if (stickers.length > 26) stickers.shift();
  }

  function seedStickers() {
    stickers.length = 0;
    for (let i = 0; i < 10; i += 1) {
      spawnSticker(80 + ((state.width - 160) * i) / 9, 80 + (i % 3) * 48, i);
    }
  }

  function renderStickers(w, h, dt) {
    fx.clearRect(0, 0, w, h);

    // Light technical dot backdrop
    fx.fillStyle = state.dark ? 'rgba(255,255,255,0.06)' : 'rgba(13,14,16,0.08)';
    const step = 36;
    for (let y = 20; y < h; y += step) {
      for (let x = 20; x < w; x += step) {
        fx.fillRect(x, y, 2, 2);
      }
    }

    const gravity = 820;
    const floorY = h - 76;

    for (let i = 0; i < stickers.length; i += 1) {
      const s = stickers[i];
      s.vy += gravity * dt;

      // Mouse swat / bounce interaction!
      if (state.pointerIn) {
        const dx = s.x - state.mx;
        const dy = s.y - state.my;
        const dist = Math.hypot(dx, dy);
        const hitR = s.r + 36;
        if (dist < hitR && dist > 0.5) {
          const push = (hitR - dist) * 18;
          s.vx += (dx / dist) * push + state.mvx * 8;
          s.vy += (dy / dist) * push + state.mvy * 8 - 80;
          s.vrot += (Math.random() - 0.5) * 4;
        }
      }

      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.vrot * dt;
      s.vx *= Math.pow(0.75, dt);
      s.vrot *= Math.pow(0.45, dt);

      const halfW = s.w * 0.5;
      const halfH = s.h * 0.5;

      if (s.y + halfH > floorY) {
        const impact = Math.abs(s.vy);
        s.y = floorY - halfH;
        s.vy = -impact * 0.62;
        if (impact > 180 && window.UfufuSfx && window.UfufuSfx.stickerBounce) {
          window.UfufuSfx.stickerBounce(Math.min(1, impact / 600));
        }
        if (Math.abs(s.vy) < 28) s.vy = 0;
        s.vx *= 0.92;
      }
      if (s.y - halfH < 10) {
        s.y = 10 + halfH;
        s.vy = Math.abs(s.vy) * 0.6;
      }
      if (s.x - halfW < 10) {
        s.x = 10 + halfW;
        s.vx = Math.abs(s.vx) * 0.72;
      }
      if (s.x + halfW > w - 10) {
        s.x = w - 10 - halfW;
        s.vx = -Math.abs(s.vx) * 0.72;
      }

      // Simple circle-circle collision among stickers
      for (let j = i + 1; j < stickers.length; j += 1) {
        const o = stickers[j];
        const dx = o.x - s.x;
        const dy = o.y - s.y;
        const dist = Math.hypot(dx, dy);
        const minDist = (s.r + o.r) * 0.72;
        if (dist < minDist && dist > 0.1) {
          const overlap = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const ny = dy / dist;
          s.x -= nx * overlap;
          s.y -= ny * overlap;
          o.x += nx * overlap;
          o.y += ny * overlap;
          const relVx = o.vx - s.vx;
          const relVy = o.vy - s.vy;
          const sep = relVx * nx + relVy * ny;
          if (sep < 0) {
            const imp = sep * 0.75;
            s.vx += nx * imp;
            s.vy += ny * imp;
            o.vx -= nx * imp;
            o.vy -= ny * imp;
          }
        }
      }

      // Draw crisp chunky tactile sticker with bold offset shadow
      fx.save();
      fx.translate(s.x, s.y);
      fx.rotate(s.rot);

      fx.fillStyle = state.dark ? 'rgba(0,0,0,0.55)' : 'rgba(13,14,16,0.16)';
      drawRoundedBadge(fx, -halfW + 3, -halfH + 4, s.w, s.h, s.shape === 'circle' ? 24 : 20);
      fx.fill();

      fx.fillStyle = s.bg;
      fx.strokeStyle = state.dark ? 'rgba(255,255,255,0.22)' : '#0D0E10';
      fx.lineWidth = 2;
      drawRoundedBadge(fx, -halfW, -halfH, s.w, s.h, s.shape === 'circle' ? 24 : 20);
      fx.fill();
      fx.stroke();

      fx.fillStyle = s.fg;
      fx.font = '700 13px "JetBrains Mono", Consolas, "PingFang SC", sans-serif';
      fx.textAlign = 'center';
      fx.textBaseline = 'middle';
      fx.fillText(s.label, 0, 1);
      fx.restore();
    }
  }

  function drawRoundedBadge(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  /* ========================================================================
     D. Confetti / Spark Burst Overlay (Usable from ANY button or world!)
     ======================================================================== */
  const confetti = [];
  const CONFETTI_COLORS = ['#2952FF', '#FF4D1C', '#00D084', '#FFD43B', '#8B5CF6', '#EC4899'];

  function burstConfetti(x, y, count) {
    const cx = typeof x === 'number' ? x : state.width * 0.5;
    const cy = typeof y === 'number' ? y : state.height * 0.45;
    for (let i = 0; i < (count || 22); i += 1) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 110 + Math.random() * 290;
      confetti.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 90,
        size: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        life: 1,
      });
    }
    if (confetti.length > 140) confetti.splice(0, confetti.length - 140);
  }

  function renderConfetti(dt) {
    for (let i = confetti.length - 1; i >= 0; i -= 1) {
      const p = confetti[i];
      p.vy += 460 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      p.life -= dt * 1.05;
      if (p.life <= 0) {
        confetti.splice(i, 1);
        continue;
      }
      fx.save();
      fx.globalAlpha = Math.max(0, Math.min(1, p.life));
      fx.translate(p.x, p.y);
      fx.rotate(p.rot);
      fx.fillStyle = p.color;
      fx.fillRect(-p.size * 0.5, -p.size * 0.35, p.size, p.size * 0.7);
      fx.restore();
    }
  }

  /* ========================================================================
     E. Lifecycle, Resize & Public API
     ======================================================================== */
  function resize() {
    state.width = window.innerWidth;
    state.height = window.innerHeight;
    state.dpr = Math.min(window.devicePixelRatio || 1, 1.75);

    fxCanvas.width = Math.round(state.width * state.dpr);
    fxCanvas.height = Math.round(state.height * state.dpr);
    fx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    if (glCanvas && gl) {
      const s = Math.min(state.dpr, 1.25);
      glCanvas.width = Math.round(state.width * s);
      glCanvas.height = Math.round(state.height * s);
      gl.viewport(0, 0, glCanvas.width, glCanvas.height);
    }
    buildGrid();
  }

  function setWorld(world) {
    if (!['grid', 'liquid', 'stickers'].includes(world)) return;
    state.world = world;
    document.documentElement.dataset.world = world;
    if (glCanvas) {
      glCanvas.style.opacity = world === 'liquid' && webglReady ? '1' : '0';
    }
    if (world === 'stickers' && stickers.length === 0) {
      seedStickers();
    }
    try {
      localStorage.setItem('ufufu-world-v4', world);
    } catch {
      // ignore
    }
  }

  function syncTheme() {
    state.dark = document.documentElement.dataset.theme === 'dark';
  }

  let lastTs = performance.now();
  function loop(now) {
    const dt = Math.min(0.045, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;

    if (!state.hidden) {
      if (!reducedMotion) {
        state.time += dt;
        state.pulseAge += dt;
      }
      state.mvx = (state.mx - state.pmx) * 0.6;
      state.mvy = (state.my - state.pmy) * 0.6;
      state.pmx = state.mx;
      state.pmy = state.my;

      const w = state.width;
      const h = state.height;

      if (state.world === 'liquid') {
        fx.clearRect(0, 0, w, h);
        if (webglReady && gl && glProgram) {
          gl.useProgram(glProgram);
          gl.uniform2f(glU.res, glCanvas.width, glCanvas.height);
          gl.uniform1f(glU.time, state.time);
          gl.uniform2f(glU.mouse, state.mx / Math.max(1, w), state.my / Math.max(1, h));
          gl.uniform2f(glU.pulse, state.pulseX, state.pulseY);
          gl.uniform1f(glU.pulseAge, state.pulseAge);
          gl.uniform1f(glU.dark, state.dark ? 1.0 : 0.0);
          gl.drawArrays(gl.TRIANGLES, 0, 6);
        }
      } else if (state.world === 'stickers') {
        renderStickers(w, h, dt);
      } else {
        renderGrid(w, h, dt);
      }

      if (confetti.length) renderConfetti(dt);
    }

    window.requestAnimationFrame(loop);
  }

  window.addEventListener(
    'pointermove',
    (e) => {
      state.mx = e.clientX;
      state.my = e.clientY;
      state.pointerIn = true;
    },
    { passive: true }
  );

  document.addEventListener('mouseleave', () => {
    state.pointerIn = false;
  });

  window.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a, input, select, textarea, .modal-card, .bento-card, .topbar, .dock-shell')) {
      return;
    }
    state.pulseX = e.clientX / Math.max(1, state.width);
    state.pulseY = e.clientY / Math.max(1, state.height);
    state.pulseAge = 0;

    if (state.world === 'grid') {
      triggerGridWave(e.clientX, e.clientY, 1.15);
      if (window.UfufuSfx && window.UfufuSfx.wave) window.UfufuSfx.wave();
    } else if (state.world === 'stickers') {
      spawnSticker(e.clientX, e.clientY);
      if (window.UfufuSfx && window.UfufuSfx.stickerDrop) window.UfufuSfx.stickerDrop();
    } else {
      burstConfetti(e.clientX, e.clientY, 12);
      if (window.UfufuSfx && window.UfufuSfx.liquid) window.UfufuSfx.liquid();
    }
  });

  document.addEventListener('visibilitychange', () => {
    state.hidden = document.hidden;
    if (!state.hidden) lastTs = performance.now();
  });

  window.addEventListener('resize', resize, { passive: true });

  let initialWorld = 'grid';
  try {
    const saved = localStorage.getItem('ufufu-world-v4');
    if (saved === 'grid' || saved === 'liquid' || saved === 'stickers') initialWorld = saved;
  } catch {
    // ignore
  }

  resize();
  syncTheme();
  setWorld(initialWorld);
  window.requestAnimationFrame(loop);

  window.UfufuPlayground = {
    getWorld: () => state.world,
    setWorld,
    syncTheme,
    burstConfetti,
    triggerAction: () => {
      const cx = state.width * (0.3 + Math.random() * 0.4);
      const cy = state.height * (0.28 + Math.random() * 0.3);
      state.pulseX = cx / Math.max(1, state.width);
      state.pulseY = cy / Math.max(1, state.height);
      state.pulseAge = 0;
      if (state.world === 'grid') {
        triggerGridWave(cx, cy, 1.4);
        burstConfetti(cx, cy, 20);
      } else if (state.world === 'stickers') {
        for (let i = 0; i < 3; i += 1) {
          spawnSticker(cx + (i - 1) * 70, 90 + i * 24);
        }
      } else {
        burstConfetti(cx, cy, 24);
      }
    },
  };
})();
