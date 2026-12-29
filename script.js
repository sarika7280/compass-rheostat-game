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
    northSpeed: 80,
    southSpeed: -60,
    meterSpeed: 1.0,
    perfectWindow: 14,
    goodWindow: 30,
    targetScore: 50,
    itemCount: 5,
    hint: 'Tutorial: Press SPACE when the ring aligns with the golden circle',
  },
  {
    level: 2,
    name: 'Level 2: Twin Pulleys',
    northSpeed: 120,
    southSpeed: -100,
    meterSpeed: 1.25,
    perfectWindow: 12,
    goodWindow: 24,
    targetScore: 150,
    itemCount: 6,
    hint: 'Faster belts and tighter ring window — hit 150 pts',
  },
  {
    level: 3,
    name: 'Level 3: Counter Drift',
    northSpeed: 160,
    southSpeed: -130,
    meterSpeed: 1.5,
    perfectWindow: 10,
    goodWindow: 20,
    targetScore: 200,
    itemCount: 7,
    hint: 'Asymmetric counter-drift — stay on the golden beat',
  },
  {
    level: 4,
    name: 'Level 4: Rheostat Rush',
    northSpeed: 200,
    southSpeed: -170,
    meterSpeed: 1.75,
    perfectWindow: 8,
    goodWindow: 16,
    targetScore: 250,
    itemCount: 8,
    hint: 'High velocity belts — precision timing required',
  },
  {
    level: 5,
    name: 'Level 5: Golden Equilibrium',
    northSpeed: 240,
    southSpeed: -210,
    meterSpeed: 2.0,
    perfectWindow: 6,
    goodWindow: 12,
    targetScore: 300,
    itemCount: 9,
    hint: 'Final challenge — master the tightest golden window',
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

const state = {
  mode: STATES.BOOT,
  level: 1,
  unlockedLevel: 1,
  levelName: LEVELS[0].name,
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
  targetScore: LEVELS[0].targetScore,
  misses: 0,
  maxMisses: 3,
  feedback: '',
  feedbackTimer: 0,
  fps: TARGET_FPS,
  frameCount: 0,
  keys: {
    left: false,
    right: false,
    up: false,
    down: false,
  },
};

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
  state.perfectWindow = cfg.perfectWindow;
  state.goodWindow = cfg.goodWindow;
  state.targetScore = cfg.targetScore;
  state.levelHint = cfg.hint;
  state.meterSpeed = cfg.meterSpeed;

  belts.north.speed = cfg.northSpeed;
  belts.north.defaultSpeed = cfg.northSpeed;
  belts.north.items = createBeltItems(cfg.itemCount);

  belts.south.speed = cfg.southSpeed;
  belts.south.defaultSpeed = cfg.southSpeed;
  belts.south.items = createBeltItems(cfg.itemCount);

  state.northBelt = belts.north.speed;
  state.southBelt = belts.south.speed;
  state.beatPhase = 0;
  state.score = 0;
  state.misses = 0;
  state.feedback = '';
  state.feedbackTimer = 0;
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

function getBeatRingRadius() {
  return state.beatPhase * state.maxRingRadius;
}

function matchBeatRing() {
  const ringRadius = getBeatRingRadius();
  const diff = Math.abs(ringRadius - state.targetRadius);

  if (diff <= state.perfectWindow) {
    state.score += 100;
    state.feedback = 'PERFECT!';
  } else if (diff <= state.goodWindow) {
    state.score += 50;
    state.feedback = 'GOOD';
  } else {
    state.misses += 1;
    state.feedback = 'MISS';
  }
  state.feedbackTimer = 0.8;

  if (state.score >= state.targetScore) {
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

function update(dt) {
  if (state.mode !== STATES.PLAY) {
    return;
  }

  updateBelts(dt);
  state.beatPhase = (state.beatPhase + dt * state.meterSpeed * 0.5) % 1;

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

function drawBeatRing(cx, cy) {
  const ringRadius = getBeatRingRadius();
  const diff = Math.abs(ringRadius - state.targetRadius);
  const inPerfect = diff <= state.perfectWindow;
  const inGood = diff <= state.goodWindow;

  // Target golden beat ring
  ctx.beginPath();
  ctx.arc(cx, cy, state.targetRadius, 0, Math.PI * 2);
  ctx.strokeStyle = inPerfect
    ? '#ffd700'
    : inGood
      ? 'rgba(255, 215, 0, 0.8)'
      : 'rgba(255, 215, 0, 0.4)';
  ctx.lineWidth = inPerfect ? 7 : 4;
  ctx.stroke();

  // Pulsing beat ring
  ctx.beginPath();
  ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
  ctx.strokeStyle = inPerfect ? '#fff3a0' : '#ffd700';
  ctx.lineWidth = inPerfect ? 3 : 2;
  ctx.stroke();
}

function drawBelt(belt, cx, cy, halfSpan) {
  const y = cy + belt.yOffset;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(cx - halfSpan, y + 6, BELT_SPAN, 6);

  ctx.fillStyle = belt.color;
  const items = belt.items;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    ctx.fillRect(cx + item.x - item.width / 2, y, item.width, item.height);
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
  ctx.fillText(`Score: ${state.score}/${state.targetScore}  Misses: ${state.misses}/${state.maxMisses} (Space on ring, R restart)`, 20, 118);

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

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);

  drawBeatRing(cx, cy);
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
      ? `Press SPACE for Level ${state.level + 1}  |  R to Restart`
      : 'All 5 Levels Complete! Press SPACE for Level 1';
    drawOverlay(`LEVEL ${state.level} COMPLETE`, winSubtitle, '#3fb950', cx, cy);
  } else if (state.mode === STATES.LOSE) {
    drawOverlay('YOU LOSE', 'Press R to Restart', '#ff6b6b', cx, cy);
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

resizeCanvas();
requestAnimationFrame(loop);
