const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const STATES = {
  BOOT: 'boot',
  PLAY: 'play',
  WIN: 'win',
  LOSE: 'lose',
};

const VALID_STATES = new Set(Object.values(STATES));

const MIN_SPEED = 0.25;
const MAX_SPEED = 4.0;
const SPEED_STEP = 0.25;
const BELT_STEP = 20;
const BELT_LIMIT = 300;
const BELT_SPAN = 480;
const BELT_ITEM_WIDTH = 44;
const BELT_ITEM_HEIGHT = 18;
const BELT_ITEM_COUNT = 5;

const LEVELS = [
  {
    level: 1,
    name: 'Level 1: Timing Tutorial',
    mechanic: 'expand',
    timeLimit: 30,
    northSpeed: 80,
    southSpeed: -60,
    meterSpeed: 1.0,
    perfectWindow: 14,
    goodWindow: 30,
    targetScore: 100,
    itemCount: 5,
    hint: 'Expanding Ring: Press SPACE as the ring expands onto the golden circle',
  },
  {
    level: 2,
    name: 'Level 2: Reverse Pulse',
    mechanic: 'shrink',
    timeLimit: 35,
    northSpeed: 90,
    southSpeed: 90,
    meterSpeed: 1.0,
    perfectWindow: 12,
    goodWindow: 26,
    targetScore: 150,
    itemCount: 4,
    hint: 'Shrinking Ring: Both belts flow right — match the inward-shrinking ring!',
  },
  {
    level: 3,
    name: 'Level 3: Pendulum Swing',
    mechanic: 'pendulum',
    timeLimit: 40,
    northSpeed: 110,
    southSpeed: -110,
    meterSpeed: 1.1,
    perfectWindow: 11,
    goodWindow: 24,
    targetScore: 200,
    itemCount: 6,
    hint: 'Pendulum Ring: The ring bounces back and forth across the golden target!',
  },
  {
    level: 4,
    name: 'Level 4: Shifting Target',
    mechanic: 'movingTarget',
    timeLimit: 45,
    northSpeed: 50,
    southSpeed: -140,
    meterSpeed: 1.0,
    perfectWindow: 12,
    goodWindow: 24,
    targetScore: 200,
    itemCount: 7,
    hint: 'Moving Target: The golden ring itself drifts in and out — track it!',
  },
  {
    level: 5,
    name: 'Level 5: Twin Echo',
    mechanic: 'doubleRing',
    timeLimit: 50,
    northSpeed: 125,
    southSpeed: -125,
    meterSpeed: 1.15,
    perfectWindow: 11,
    goodWindow: 22,
    targetScore: 250,
    itemCount: 8,
    hint: 'Twin Echo: Two rings pulse out of phase — match either one!',
  },
];

function createBeltItems(count = BELT_ITEM_COUNT) {
  const items = [];
  const spacing = BELT_SPAN / count;
  for (let i = 0; i < count; i++) {
    items.push({
      x: -BELT_SPAN / 2 + i * spacing,
      width: BELT_ITEM_WIDTH,
      height: BELT_ITEM_HEIGHT,
    });
  }
  return items;
}

const belts = {
  north: {
    yOffset: -165,
    speed: 80,
    defaultSpeed: 80,
    color: '#58a6ff',
    items: createBeltItems(),
  },
  south: {
    yOffset: 147,
    speed: -60,
    defaultSpeed: -60,
    color: '#ff7b72',
    items: createBeltItems(),
  },
};

const TARGET_FPS = 60;
const FIXED_DT = 1 / TARGET_FPS;

const LEVEL_THEMES = [
  { bgInner: '#0d1526', bgOuter: '#000000', north: '#58a6ff', south: '#ff7b72', accent: '#ffd700', dial: 'rgba(88, 166, 255, 0.22)', bgImage: 'assets/level1.jpg' },
  { bgInner: '#081d26', bgOuter: '#000000', north: '#39d0d8', south: '#f0883e', accent: '#ffcf40', dial: 'rgba(57, 208, 216, 0.24)', bgImage: 'assets/level2.jpg' },
  { bgInner: '#1a102b', bgOuter: '#000000', north: '#a371f7', south: '#f778ba', accent: '#ffd700', dial: 'rgba(163, 113, 247, 0.24)', bgImage: 'assets/level3.jpg' },
  { bgInner: '#240f1d', bgOuter: '#000000', north: '#ff7b72', south: '#d29922', accent: '#ffae42', dial: 'rgba(255, 123, 114, 0.25)', bgImage: 'assets/level4.jpg' },
  { bgInner: '#0a2118', bgOuter: '#000000', north: '#3fb950', south: '#58a6ff', accent: '#ffe066', dial: 'rgba(63, 185, 80, 0.28)', bgImage: 'assets/level5.jpg' },
];

const bgImages = [];
if (typeof Image === 'function') {
  for (let i = 0; i < LEVEL_THEMES.length; i++) {
    const img = new Image();
    img.src = LEVEL_THEMES[i].bgImage;
    bgImages.push(img);
  }
}

const HIGH_SCORE_KEY = 'compass_rheostat_high_scores';

function loadHighScores() {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(HIGH_SCORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length === LEVELS.length) {
          return parsed.map((n) => (Number.isFinite(n) && n >= 0 ? n : 0));
        }
      }
    }
  } catch (_) {}
  return LEVELS.map(() => 0);
}

function saveHighScores() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(HIGH_SCORE_KEY, JSON.stringify(state.highScores));
    }
  } catch (_) {}
}

function getLevelHighScore(levelNumber = state.level) {
  return state.highScores[clamp(levelNumber - 1, 0, LEVELS.length - 1)] || 0;
}

function updateHighScore() {
  const idx = clamp(state.level - 1, 0, LEVELS.length - 1);
  if (state.score > state.highScores[idx]) {
    state.highScores[idx] = state.score;
    saveHighScores();
  }
}

const state = {
  mode: STATES.BOOT,
  level: 1,
  unlockedLevel: 1,
  levelName: LEVELS[0].name,
  mechanic: LEVELS[0].mechanic,
  baseTargetRadius: 110,
  perfectWindow: LEVELS[0].perfectWindow,
  goodWindow: LEVELS[0].goodWindow,
  levelHint: LEVELS[0].hint,
  northBelt: 0,
  southBelt: 0,
  meterSpeed: 1.0,
  beatPhase: 0,
  targetRadius: 110,
  maxRingRadius: 170,
  score: 0,
  hits: 0,
  perfectHits: 0,
  streak: 0,
  highScores: loadHighScores(),
  targetScore: LEVELS[0].targetScore,
  timeLimit: LEVELS[0].timeLimit,
  timeLeft: LEVELS[0].timeLimit,
  misses: 0,
  maxMisses: 3,
  feedback: '',
  feedbackTimer: 0,
  dialAngle: 0,
  pulseFlash: 0,
  pulseColor: '#ffd700',
  ripples: [],
  particles: [],
  fps: TARGET_FPS,
  frameCount: 0,
  keys: {
    left: false,
    right: false,
    up: false,
    down: false,
  },
};

function getTheme() {
  return LEVEL_THEMES[clamp(state.level - 1, 0, LEVEL_THEMES.length - 1)];
}

function spawnHitEffect(color, count) {
  state.pulseFlash = 1.0;
  state.pulseColor = color;
  state.ripples.push({ radius: state.targetRadius, alpha: 0.9, color });
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
    const speed = 70 + Math.random() * 140;
    state.particles.push({
      x: Math.cos(angle) * state.targetRadius,
      y: Math.sin(angle) * state.targetRadius,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.5 + Math.random() * 0.35,
      maxLife: 0.85,
      size: 2.5 + Math.random() * 3,
      color,
    });
  }
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function unlockNextLevel() {
  if (state.level < LEVELS.length && state.unlockedLevel < state.level + 1) {
    state.unlockedLevel = state.level + 1;
  }
}

function loadLevel(levelNumber) {
  if (levelNumber > state.unlockedLevel) {
    return false;
  }
  const index = clamp(levelNumber - 1, 0, LEVELS.length - 1);
  const cfg = LEVELS[index];

  state.level = cfg.level;
  state.levelName = cfg.name;
  state.mechanic = cfg.mechanic;
  state.targetRadius = state.baseTargetRadius;
  state.perfectWindow = cfg.perfectWindow;
  state.goodWindow = cfg.goodWindow;
  state.targetScore = cfg.targetScore;
  state.timeLimit = cfg.timeLimit;
  state.timeLeft = cfg.timeLimit;
  state.levelHint = cfg.hint;
  state.meterSpeed = cfg.meterSpeed;

  const theme = getTheme();
  belts.north.speed = cfg.northSpeed;
  belts.north.defaultSpeed = cfg.northSpeed;
  belts.north.color = theme.north;
  belts.north.items = createBeltItems(cfg.itemCount);

  belts.south.speed = cfg.southSpeed;
  belts.south.defaultSpeed = cfg.southSpeed;
  belts.south.color = theme.south;
  belts.south.items = createBeltItems(cfg.itemCount);

  state.northBelt = belts.north.speed;
  state.southBelt = belts.south.speed;
  state.beatPhase = 0;
  state.score = 0;
  state.hits = 0;
  state.perfectHits = 0;
  state.streak = 0;
  state.misses = 0;
  state.feedback = '';
  state.feedbackTimer = 0;
  state.ripples = [];
  state.particles = [];
  state.pulseFlash = 0;
  return true;
}

function resetLevelData() {
  loadLevel(state.level);
}

function nextLevel() {
  if (state.level < LEVELS.length) {
    loadLevel(state.level + 1);
  } else {
    loadLevel(1);
  }
  setState(STATES.PLAY);
}

function setState(nextState) {
  if (!VALID_STATES.has(nextState)) {
    return false;
  }
  state.mode = nextState;
  if (nextState === STATES.PLAY) {
    state.feedbackTimer = 0;
  }
  return true;
}

function restartLevel() {
  resetLevelData();
  setState(STATES.PLAY);
}

function adjustNorthBelt(delta) {
  belts.north.speed = clamp(belts.north.speed + delta, -BELT_LIMIT, BELT_LIMIT);
  state.northBelt = belts.north.speed;
}

function adjustSouthBelt(delta) {
  belts.south.speed = clamp(belts.south.speed + delta, -BELT_LIMIT, BELT_LIMIT);
  state.southBelt = belts.south.speed;
}

function getEffectiveBeltSpeed(belt) {
  return belt.speed * state.meterSpeed;
}

function updateBelts(dt) {
  const halfSpan = BELT_SPAN / 2;
  for (const belt of [belts.north, belts.south]) {
    const effectiveSpeed = getEffectiveBeltSpeed(belt);
    for (const item of belt.items) {
      item.x += effectiveSpeed * dt;
      if (item.x > halfSpan) {
        item.x -= BELT_SPAN;
      } else if (item.x < -halfSpan) {
        item.x += BELT_SPAN;
      }
    }
  }
}

function isSpaceKey(event) {
  return event.code === 'Space' || event.key === ' ' || event.key === 'Spacebar';
}

function syncSpeeds() {
  state.northBelt = belts.north.speed;
  state.southBelt = belts.south.speed;
}

function adjustMeterSpeed(delta) {
  const next = state.meterSpeed + delta;
  state.meterSpeed = Math.round(clamp(next, MIN_SPEED, MAX_SPEED) * 100) / 100;
  syncSpeeds();
}

function getBeatRingRadius(phaseOffset = 0) {
  const phase = (state.beatPhase + phaseOffset) % 1;
  if (state.mechanic === 'shrink') {
    return (1 - phase) * state.maxRingRadius;
  }
  if (state.mechanic === 'pendulum') {
    return (0.5 - 0.5 * Math.cos(phase * Math.PI * 2)) * state.maxRingRadius;
  }
  return phase * state.maxRingRadius;
}

function getBeatRingRadii() {
  if (state.mechanic === 'doubleRing') {
    return [getBeatRingRadius(0), getBeatRingRadius(0.5)];
  }
  return [getBeatRingRadius(0)];
}

function getWinProgress() {
  if (state.level === 2) {
    return { met: state.perfectHits >= 2, label: `Goal: ${state.perfectHits}/2 PERFECT hits` };
  }
  if (state.level === 3) {
    return { met: state.streak >= 3, label: `Goal: ${state.streak}/3 hit streak` };
  }
  if (state.level === 4) {
    return { met: state.hits >= 3, label: `Goal: ${state.hits}/3 moving-target hits` };
  }
  if (state.level === 5) {
    const balanced = Math.abs(belts.north.speed + belts.south.speed) <= 40;
    return {
      met: state.score >= state.targetScore && balanced,
      label: `Goal: ${state.score}/${state.targetScore} pts + balanced belts (${balanced ? 'OK' : 'adjust A/D'})`,
    };
  }
  return { met: state.score >= state.targetScore, label: `Goal: ${state.score}/${state.targetScore} pts` };
}

function matchBeatRing() {
  const radii = getBeatRingRadii();
  let diff = Infinity;
  for (let i = 0; i < radii.length; i++) {
    diff = Math.min(diff, Math.abs(radii[i] - state.targetRadius));
  }

  if (diff <= state.perfectWindow) {
    state.score += 100;
    state.hits += 1;
    state.perfectHits += 1;
    state.streak += 1;
    state.feedback = 'PERFECT!';
    spawnHitEffect('#ffd700', 22);
  } else if (diff <= state.goodWindow) {
    state.score += 50;
    state.hits += 1;
    state.streak += 1;
    state.feedback = 'GOOD';
    spawnHitEffect('#3fb950', 12);
  } else {
    state.misses += 1;
    state.streak = 0;
    state.feedback = 'MISS';
    spawnHitEffect('#ff6b6b', 8);
  }
  state.feedbackTimer = 0.8;
  updateHighScore();

  if (getWinProgress().met) {
    unlockNextLevel();
    setState(STATES.WIN);
  } else if (state.misses >= state.maxMisses) {
    setState(STATES.LOSE);
  }
}

function handleKeyDown(event) {
  const key = (event.key || '').toLowerCase();
  const isSpace = isSpaceKey(event);

  if (isSpace || key === 'arrowleft' || key === 'arrowright' || key === 'arrowup' || key === 'arrowdown') {
    event.preventDefault();
  }

  if (key === 'r' && !event.repeat) {
    restartLevel();
    return;
  }

  if (state.mode === STATES.BOOT) {
    if ((isSpace || key === 'enter') && !event.repeat) {
      restartLevel();
    }
    return;
  }

  if (state.mode === STATES.WIN) {
    if ((isSpace || key === 'enter') && !event.repeat) {
      nextLevel();
    }
    return;
  }

  if (state.mode !== STATES.PLAY) {
    return;
  }

  if (key === 'a' || key === 'arrowleft') {
    state.keys.left = true;
    adjustNorthBelt(-BELT_STEP);
  } else if (key === 'd' || key === 'arrowright') {
    state.keys.right = true;
    adjustSouthBelt(BELT_STEP);
  } else if (key === 'w') {
    state.keys.up = true;
    adjustMeterSpeed(SPEED_STEP);
  } else if (key === 's') {
    state.keys.down = true;
    adjustMeterSpeed(-SPEED_STEP);
  } else if (isSpace && !event.repeat) {
    matchBeatRing();
  }
}

function handleKeyUp(event) {
  const key = event.key.toLowerCase();

  if (key === 'a' || key === 'arrowleft') {
    state.keys.left = false;
  } else if (key === 'd' || key === 'arrowright') {
    state.keys.right = false;
  } else if (key === 'w') {
    state.keys.up = false;
  } else if (key === 's') {
    state.keys.down = false;
  }
}

let viewWidth = window.innerWidth;
let viewHeight = window.innerHeight;

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  viewWidth = window.innerWidth;
  viewHeight = window.innerHeight;

  canvas.width = Math.floor(viewWidth * dpr);
  canvas.height = Math.floor(viewHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

const AMBIENT_COUNT = 28;
const ambientMotes = [];
for (let i = 0; i < AMBIENT_COUNT; i++) {
  ambientMotes.push({
    x: Math.random(),
    y: Math.random(),
    r: 1.2 + Math.random() * 2.2,
    vy: 0.012 + Math.random() * 0.025,
    vx: (Math.random() - 0.5) * 0.01,
    phase: Math.random() * Math.PI * 2,
  });
}

function updateEffects(dt) {
  state.dialAngle += dt * state.meterSpeed * (0.25 + state.level * 0.08);
  for (let i = 0; i < AMBIENT_COUNT; i++) {
    const m = ambientMotes[i];
    m.x += m.vx * dt;
    m.y -= m.vy * dt * (0.6 + state.meterSpeed * 0.35);
    if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
    if (m.x < -0.02) m.x = 1.02;
    if (m.x > 1.02) m.x = -0.02;
  }
  if (state.pulseFlash > 0) {
    state.pulseFlash = Math.max(0, state.pulseFlash - dt * 3.0);
  }
  for (let i = state.ripples.length - 1; i >= 0; i--) {
    const r = state.ripples[i];
    r.radius += dt * 160;
    r.alpha -= dt * 1.8;
    if (r.alpha <= 0) {
      state.ripples.splice(i, 1);
    }
  }
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.life -= dt;
    if (p.life <= 0) {
      state.particles.splice(i, 1);
    }
  }
}

function update(dt) {
  updateEffects(dt);

  if (state.mode !== STATES.PLAY) {
    return;
  }

  state.timeLeft = Math.max(0, state.timeLeft - dt);
  if (state.timeLeft === 0) {
    state.feedback = "TIME'S UP!";
    updateHighScore();
    setState(STATES.LOSE);
    return;
  }

  updateBelts(dt);
  state.beatPhase = (state.beatPhase + dt * state.meterSpeed * 0.5) % 1;

  if (state.mechanic === 'movingTarget') {
    state.targetRadius = state.baseTargetRadius + Math.sin(state.dialAngle * 1.1) * 34;
  } else {
    state.targetRadius = state.baseTargetRadius;
  }

  if (state.feedbackTimer > 0) {
    state.feedbackTimer = Math.max(0, state.feedbackTimer - dt);
    if (state.feedbackTimer === 0) {
      state.feedback = '';
    }
  }
}

function drawOverlay(title, subtitle, color, cx, cy) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
  ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);

  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.font = 'bold 36px monospace';
  ctx.fillText(title, cx, cy - 12);

  ctx.fillStyle = '#d0d7de';
  ctx.font = '16px monospace';
  ctx.fillText(subtitle, cx, cy + 24);
}

function drawBackground(cx, cy, width, height) {
  const theme = getTheme();
  const radius = Math.max(width, height) * 0.7;
  if (typeof ctx.createRadialGradient === 'function') {
    const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, radius);
    grad.addColorStop(0, theme.bgInner);
    grad.addColorStop(0.65, '#070b14');
    grad.addColorStop(1, theme.bgOuter);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = theme.bgOuter;
  }
  ctx.fillRect(0, 0, width, height);

  // Animated level-specific background image (smooth zoom & pan drift)
  const bgImg = bgImages[clamp(state.level - 1, 0, bgImages.length - 1)];
  if (bgImg && bgImg.complete && bgImg.naturalWidth > 0 && typeof ctx.drawImage === 'function') {
    const t = state.dialAngle * 0.45;
    const zoom = 1.08 + Math.sin(t) * 0.04;
    const imgAspect = bgImg.naturalWidth / bgImg.naturalHeight;
    const viewAspect = width / height;
    let drawW = width * zoom;
    let drawH = height * zoom;
    if (viewAspect > imgAspect) {
      drawH = drawW / imgAspect;
    } else {
      drawW = drawH * imgAspect;
    }
    const panX = Math.cos(t * 0.8) * (drawW - width) * 0.25;
    const panY = Math.sin(t * 0.6) * (drawH - height) * 0.25;
    ctx.globalAlpha = 0.65 + Math.sin(t * 1.4) * 0.08;
    ctx.drawImage(bgImg, (width - drawW) / 2 + panX, (height - drawH) / 2 + panY, drawW, drawH);
    ctx.globalAlpha = 1;
  }

  // Subtle clean blueprint grid
  if (typeof ctx.moveTo === 'function') {
    const grid = 48;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = cx % grid; x < width; x += grid) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = cy % grid; y < height; y += grid) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  }

  // Faint concentric compass guide rings
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, state.maxRingRadius + 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, state.maxRingRadius + 96, 0, Math.PI * 2);
  ctx.stroke();

  // Rotating compass dial ticks
  if (typeof ctx.save === 'function' && typeof ctx.moveTo === 'function') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.dialAngle);
    const dialRadius = state.maxRingRadius + 24;
    ctx.strokeStyle = theme.dial;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 24; i++) {
      const angle = (Math.PI * 2 * i) / 24;
      const inner = i % 3 === 0 ? dialRadius - 14 : dialRadius - 7;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
      ctx.lineTo(Math.cos(angle) * dialRadius, Math.sin(angle) * dialRadius);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Ambient drifting light motes
  for (let i = 0; i < AMBIENT_COUNT; i++) {
    const m = ambientMotes[i];
    const alpha = 0.18 + 0.28 * Math.abs(Math.sin(state.dialAngle * 1.6 + m.phase));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = i % 2 === 0 ? theme.accent : theme.north;
    ctx.fillRect(m.x * width, m.y * height, m.r, m.r);
  }
  ctx.globalAlpha = 1;
}

function drawEffects(cx, cy) {
  if (state.pulseFlash > 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, state.targetRadius + 8, 0, Math.PI * 2);
    ctx.strokeStyle = state.pulseColor;
    ctx.globalAlpha = state.pulseFlash * 0.55;
    ctx.lineWidth = 10 * state.pulseFlash;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  for (let i = 0; i < state.ripples.length; i++) {
    const r = state.ripples[i];
    ctx.beginPath();
    ctx.arc(cx, cy, r.radius, 0, Math.PI * 2);
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = Math.max(0, r.alpha);
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  for (let i = 0; i < state.particles.length; i++) {
    const p = state.particles[i];
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(cx + p.x - p.size / 2, cy + p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawBeatRing(cx, cy) {
  const theme = getTheme();
  const radii = getBeatRingRadii();
  let diff = Infinity;
  for (let i = 0; i < radii.length; i++) {
    diff = Math.min(diff, Math.abs(radii[i] - state.targetRadius));
  }
  const inPerfect = diff <= state.perfectWindow;
  const inGood = diff <= state.goodWindow;

  // Soft outer aura ring
  ctx.beginPath();
  ctx.arc(cx, cy, state.targetRadius, 0, Math.PI * 2);
  ctx.strokeStyle = theme.accent;
  ctx.globalAlpha = inPerfect ? 0.35 : inGood ? 0.2 : 0.1;
  ctx.lineWidth = inPerfect ? 20 : 12;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Target golden beat ring
  ctx.beginPath();
  ctx.arc(cx, cy, state.targetRadius, 0, Math.PI * 2);
  ctx.strokeStyle = inPerfect
    ? theme.accent
    : inGood
      ? 'rgba(255, 215, 0, 0.85)'
      : 'rgba(255, 215, 0, 0.45)';
  ctx.lineWidth = inPerfect ? 7 : 4;
  ctx.stroke();

  // Pulsing beat ring(s)
  for (let i = 0; i < radii.length; i++) {
    ctx.beginPath();
    ctx.arc(cx, cy, radii[i], 0, Math.PI * 2);
    ctx.strokeStyle = inPerfect ? '#fff3a0' : (i === 0 ? theme.accent : theme.north);
    ctx.lineWidth = inPerfect ? 3.5 : 2;
    ctx.stroke();
  }

  // Counter-rotating orbiting energy arcs
  ctx.strokeStyle = theme.north;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, state.targetRadius + 18, state.dialAngle * 1.4, state.dialAngle * 1.4 + 1.1);
  ctx.stroke();
  ctx.strokeStyle = theme.south;
  ctx.beginPath();
  ctx.arc(cx, cy, state.targetRadius + 18, -state.dialAngle * 1.4 + Math.PI, -state.dialAngle * 1.4 + Math.PI + 1.1);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Center compass needle reacting to belt balance
  if (typeof ctx.save === 'function' && typeof ctx.moveTo === 'function') {
    const balance = (belts.north.speed + belts.south.speed) / 200;
    const needleAngle = balance * Math.PI * 0.6 + Math.sin(state.dialAngle * 0.9) * 0.08;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(needleAngle);
    ctx.strokeStyle = theme.north;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -34);
    ctx.stroke();
    ctx.strokeStyle = theme.south;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 34);
    ctx.stroke();
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawBelt(belt, cx, cy, halfSpan) {
  const y = cy + belt.yOffset;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(cx - halfSpan, y + 3, BELT_SPAN, 12);

  // Moving rail dashes
  const dashCount = 12;
  const dashSpacing = BELT_SPAN / dashCount;
  const offset = ((state.dialAngle * belt.speed * 0.4) % dashSpacing + dashSpacing) % dashSpacing;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  for (let i = 0; i < dashCount; i++) {
    const dx = -halfSpan + ((i * dashSpacing + offset) % BELT_SPAN);
    ctx.fillRect(cx + dx - 6, y + 7, 12, 4);
  }

  // Glowing moving blocks with specular top strip
  const items = belt.items;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const rx = cx + item.x - item.width / 2;
    ctx.fillStyle = belt.color;
    ctx.fillRect(rx, y, item.width, item.height);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(rx + 2, y + 2, item.width - 4, 4);
  }
}

function drawBelts(cx, cy) {
  const halfSpan = BELT_SPAN / 2;
  drawBelt(belts.north, cx, cy, halfSpan);
  drawBelt(belts.south, cx, cy, halfSpan);
}

function drawHUD() {
  ctx.fillStyle = '#d0d7de';
  ctx.font = '14px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${state.levelName}  |  Unlocked: ${state.unlockedLevel}/${LEVELS.length}  |  State: ${state.mode.toUpperCase()}  FPS: ${Math.round(state.fps)}`, 20, 30);
  ctx.fillText(`Master Speed: ${state.meterSpeed.toFixed(2)}x (W/S)`, 20, 52);
  ctx.fillText(`North Belt: ${getEffectiveBeltSpeed(belts.north).toFixed(1)} px/s (base ${belts.north.speed}, A/Left)`, 20, 74);
  ctx.fillText(`South Belt: ${getEffectiveBeltSpeed(belts.south).toFixed(1)} px/s (base ${belts.south.speed}, D/Right)`, 20, 96);
  ctx.fillText(`Score: ${state.score}/${state.targetScore}  Best: ${getLevelHighScore()}  Misses: ${state.misses}/${state.maxMisses}`, 20, 118);
  ctx.fillStyle = '#ffd700';
  ctx.fillText(getWinProgress().label, 20, 140);
  ctx.fillStyle = '#d0d7de';

  // Level countdown timer (top-center)
  const timeRatio = state.timeLimit > 0 ? clamp(state.timeLeft / state.timeLimit, 0, 1) : 0;
  const timerColor = state.timeLeft <= 5 ? '#ff6b6b' : state.timeLeft <= 10 ? '#facc15' : '#3fb950';
  const barW = 180;
  const barX = viewWidth / 2 - barW / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = timerColor;
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`Time: ${state.timeLeft.toFixed(1)}s`, viewWidth / 2, 30);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(barX, 38, barW, 8);
  ctx.fillStyle = timerColor;
  ctx.fillRect(barX, 38, barW * timeRatio, 8);
  ctx.font = '14px monospace';

  // Per-level high scores summary (top-right)
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd700';
  ctx.fillText('HIGH SCORES', viewWidth - 20, 30);
  ctx.fillStyle = '#d0d7de';
  for (let i = 0; i < LEVELS.length; i++) {
    const marker = state.level === i + 1 ? '▸ ' : '';
    ctx.fillText(`${marker}L${i + 1}: ${state.highScores[i]}`, viewWidth - 20, 52 + i * 20);
  }
  ctx.textAlign = 'left';

  if (state.mode === STATES.PLAY) {
    ctx.fillStyle = '#ffd700';
    ctx.textAlign = 'center';
    ctx.fillText(state.levelHint, window.innerWidth / 2, window.innerHeight - 36);
    ctx.textAlign = 'left';
  }
}

function render() {
  const width = viewWidth;
  const height = viewHeight;
  const cx = width / 2;
  const cy = height / 2;

  drawBackground(cx, cy, width, height);
  drawBeatRing(cx, cy);
  drawEffects(cx, cy);
  drawBelts(cx, cy);

  // Feedback text
  if (state.feedback && state.mode === STATES.PLAY) {
    ctx.fillStyle = state.feedback === 'MISS' ? '#ff6b6b' : '#ffd700';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(state.feedback, cx, cy + 8);
  }

  drawHUD();

  if (state.mode === STATES.BOOT) {
    drawOverlay('COMPASS RHEOSTAT', `${state.levelName} — Press SPACE or R to Start`, '#ffd700', cx, cy);
  } else if (state.mode === STATES.WIN) {
    const winSubtitle = state.level < LEVELS.length
      ? `Final: ${state.score}  |  Best: ${getLevelHighScore()}  —  SPACE: Level ${state.level + 1}  |  R: Restart`
      : `Final: ${state.score}  |  Best: ${getLevelHighScore()}  —  All 5 Complete! SPACE: Level 1`;
    drawOverlay(`LEVEL ${state.level} COMPLETE`, winSubtitle, '#3fb950', cx, cy);
  } else if (state.mode === STATES.LOSE) {
    drawOverlay('YOU LOSE', `Final: ${state.score}  |  Best: ${getLevelHighScore()}  —  Press R to Restart`, '#ff6b6b', cx, cy);
  }
}

let lastTime = performance.now();
let accumulator = 0;
const MAX_STEPS_PER_FRAME = 5;

function loop(now) {
  const rawDt = Math.max(0, Math.min((now - lastTime) / 1000, 0.1));
  lastTime = now;

  if (rawDt > 0) {
    const instantFps = 1 / rawDt;
    state.fps = state.fps * 0.9 + instantFps * 0.1;
  }

  accumulator += rawDt;
  let steps = 0;
  while (accumulator >= FIXED_DT && steps < MAX_STEPS_PER_FRAME) {
    update(FIXED_DT);
    accumulator -= FIXED_DT;
    steps += 1;
  }

  render();
  state.frameCount += 1;
  requestAnimationFrame(loop);
}

window.addEventListener('resize', resizeCanvas);
window.addEventListener('keydown', handleKeyDown);
window.addEventListener('keyup', handleKeyUp);

function triggerButtonAction(action) {
  if (action === 'restart') {
    restartLevel();
    return;
  }
  if (action === 'match') {
    if (state.mode === STATES.BOOT) {
      restartLevel();
    } else if (state.mode === STATES.WIN) {
      nextLevel();
    } else if (state.mode === STATES.PLAY) {
      matchBeatRing();
    }
    return;
  }
  if (state.mode !== STATES.PLAY) {
    return;
  }
  if (action === 'north') {
    adjustNorthBelt(-BELT_STEP);
  } else if (action === 'south') {
    adjustSouthBelt(BELT_STEP);
  } else if (action === 'speedUp') {
    adjustMeterSpeed(SPEED_STEP);
  } else if (action === 'speedDown') {
    adjustMeterSpeed(-SPEED_STEP);
  }
}

const controlsEl = document.getElementById('controls');
if (controlsEl && typeof controlsEl.addEventListener === 'function') {
  controlsEl.addEventListener('click', (event) => {
    const btn = event.target && event.target.closest ? event.target.closest('[data-action]') : null;
    if (btn) {
      triggerButtonAction(btn.dataset.action);
    }
  });
}

resizeCanvas();
requestAnimationFrame(loop);
