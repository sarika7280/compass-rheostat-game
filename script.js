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

function createBeltItems() {
  const items = [];
  const spacing = BELT_SPAN / BELT_ITEM_COUNT;
  for (let i = 0; i < BELT_ITEM_COUNT; i++) {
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
  levelName: 'Level 1: Timing Tutorial',
  northBelt: 0,
  southBelt: 0,
  meterSpeed: 1.0,
  beatPhase: 0,
  targetRadius: 110,
  maxRingRadius: 170,
  score: 0,
  targetScore: 50,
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

function resetLevelData() {
  belts.north.speed = belts.north.defaultSpeed;
  belts.north.items = createBeltItems();
  belts.south.speed = belts.south.defaultSpeed;
  belts.south.items = createBeltItems();
  state.northBelt = belts.north.speed;
  state.southBelt = belts.south.speed;
  state.meterSpeed = 1.0;
  state.beatPhase = 0;
  state.score = 0;
  state.misses = 0;
  state.feedback = '';
  state.feedbackTimer = 0;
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

function adjustMeterSpeed(delta) {
  const next = state.meterSpeed + delta;
  state.meterSpeed = Math.round(clamp(next, MIN_SPEED, MAX_SPEED) * 100) / 100;
}

function getBeatRingRadius() {
  return state.beatPhase * state.maxRingRadius;
}

function matchBeatRing() {
  const ringRadius = getBeatRingRadius();
  const diff = Math.abs(ringRadius - state.targetRadius);

  if (diff <= 14) {
    state.score += 100;
    state.feedback = 'PERFECT!';
  } else if (diff <= 30) {
    state.score += 50;
    state.feedback = 'GOOD';
  } else {
    state.misses += 1;
    state.feedback = 'MISS';
  }
  state.feedbackTimer = 0.8;

  if (state.score >= state.targetScore) {
    setState(STATES.WIN);
  } else if (state.misses >= state.maxMisses) {
    setState(STATES.LOSE);
  }
}

function handleKeyDown(event) {
  const key = event.key.toLowerCase();

  if (key === ' ' || key === 'arrowleft' || key === 'arrowright') {
    event.preventDefault();
  }

  if (key === 'r' && !event.repeat) {
    restartLevel();
    return;
  }

  if (state.mode === STATES.BOOT) {
    if ((key === ' ' || key === 'enter') && !event.repeat) {
      restartLevel();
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
  } else if (key === ' ' && !event.repeat) {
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

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const width = window.innerWidth;
  const height = window.innerHeight;

  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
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
  const inPerfect = diff <= 14;
  const inGood = diff <= 30;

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

function drawBelts(cx, cy) {
  const halfSpan = BELT_SPAN / 2;

  for (const belt of [belts.north, belts.south]) {
    const y = cy + belt.yOffset;

    // Conveyor belt track
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(cx - halfSpan, y + 6, BELT_SPAN, 6);

    // Moving belt rectangles
    ctx.fillStyle = belt.color;
    for (const item of belt.items) {
      ctx.fillRect(cx + item.x - item.width / 2, y, item.width, item.height);
    }
  }
}

function drawHUD() {
  ctx.fillStyle = '#d0d7de';
  ctx.font = '14px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${state.levelName}  |  State: ${state.mode.toUpperCase()}  FPS: ${Math.round(state.fps)}`, 20, 30);
  ctx.fillText(`Master Speed: ${state.meterSpeed.toFixed(2)}x (W/S)`, 20, 52);
  ctx.fillText(`North Belt: ${getEffectiveBeltSpeed(belts.north).toFixed(1)} px/s (base ${belts.north.speed}, A/Left)`, 20, 74);
  ctx.fillText(`South Belt: ${getEffectiveBeltSpeed(belts.south).toFixed(1)} px/s (base ${belts.south.speed}, D/Right)`, 20, 96);
  ctx.fillText(`Score: ${state.score}/${state.targetScore}  Misses: ${state.misses}/${state.maxMisses} (Space on ring, R restart)`, 20, 118);

  if (state.mode === STATES.PLAY) {
    ctx.fillStyle = '#ffd700';
    ctx.textAlign = 'center';
    ctx.fillText('Tutorial: Press SPACE when the ring aligns with the golden circle', window.innerWidth / 2, window.innerHeight - 36);
    ctx.textAlign = 'left';
  }
}

function render() {
  const width = window.innerWidth;
  const height = window.innerHeight;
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
    drawOverlay('LEVEL 1 COMPLETE', 'Tutorial Passed! Press R to Restart', '#3fb950', cx, cy);
  } else if (state.mode === STATES.LOSE) {
    drawOverlay('YOU LOSE', 'Press R to Restart', '#ff6b6b', cx, cy);
  }
}

let lastTime = performance.now();
let accumulator = 0;

function loop(now) {
  const rawDt = Math.max(0, Math.min((now - lastTime) / 1000, 0.1));
  lastTime = now;

  if (rawDt > 0) {
    const instantFps = 1 / rawDt;
    state.fps = state.fps * 0.9 + instantFps * 0.1;
  }

  accumulator += rawDt;
  while (accumulator >= FIXED_DT) {
    update(FIXED_DT);
    accumulator -= FIXED_DT;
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
