const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const MIN_SPEED = 0.25;
const MAX_SPEED = 4.0;
const SPEED_STEP = 0.25;
const BELT_STEP = 10;
const BELT_LIMIT = 150;

const state = {
  northBelt: 0,
  southBelt: 0,
  meterSpeed: 1.0,
  beatPhase: 0,
  targetRadius: 110,
  maxRingRadius: 170,
  score: 0,
  feedback: '',
  feedbackTimer: 0,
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

function adjustNorthBelt(delta) {
  state.northBelt = clamp(state.northBelt + delta, -BELT_LIMIT, BELT_LIMIT);
}

function adjustSouthBelt(delta) {
  state.southBelt = clamp(state.southBelt + delta, -BELT_LIMIT, BELT_LIMIT);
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
    state.feedback = 'MISS';
  }
  state.feedbackTimer = 0.8;
}

function handleKeyDown(event) {
  const key = event.key.toLowerCase();

  if (key === ' ' || key === 'arrowleft' || key === 'arrowright') {
    event.preventDefault();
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
  state.beatPhase = (state.beatPhase + dt * state.meterSpeed * 0.5) % 1;

  if (state.feedbackTimer > 0) {
    state.feedbackTimer = Math.max(0, state.feedbackTimer - dt);
    if (state.feedbackTimer === 0) {
      state.feedback = '';
    }
  }
}

function render() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const cx = width / 2;
  const cy = height / 2;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);

  // Target golden beat ring
  ctx.beginPath();
  ctx.arc(cx, cy, state.targetRadius, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 215, 0, 0.45)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Pulsing beat ring
  const ringRadius = getBeatRingRadius();
  ctx.beginPath();
  ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
  ctx.strokeStyle = '#ffd700';
  ctx.lineWidth = 2;
  ctx.stroke();

  // North belt bar (above center)
  ctx.fillStyle = '#58a6ff';
  ctx.fillRect(cx + state.northBelt - 40, cy - 160, 80, 12);

  // South belt bar (below center)
  ctx.fillStyle = '#ff7b72';
  ctx.fillRect(cx + state.southBelt - 40, cy + 148, 80, 12);

  // Feedback text
  if (state.feedback) {
    ctx.fillStyle = state.feedback === 'MISS' ? '#ff6b6b' : '#ffd700';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(state.feedback, cx, cy + 8);
  }

  // Minimal HUD
  ctx.fillStyle = '#d0d7de';
  ctx.font = '14px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`Speed: ${state.meterSpeed.toFixed(2)}x (W/S)`, 20, 30);
  ctx.fillText(`North Belt: ${state.northBelt} (A/Left)`, 20, 52);
  ctx.fillText(`South Belt: ${state.southBelt} (D/Right)`, 20, 74);
  ctx.fillText(`Score: ${state.score} (Space on ring)`, 20, 96);
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.1);
  lastTime = now;

  update(dt);
  render();
  requestAnimationFrame(loop);
}

window.addEventListener('resize', resizeCanvas);
window.addEventListener('keydown', handleKeyDown);
window.addEventListener('keyup', handleKeyUp);

resizeCanvas();
requestAnimationFrame(loop);
