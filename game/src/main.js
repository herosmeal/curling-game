// House & Hammer — match flow and input. Four ends against Maren, six
// stones each per end, hammer to the team that did not score. Fixed-step
// physics, seeded randomness, no network: the whole club fits in game/.

import { MATCH, SHEET, TEAMS, VIEW, WEIGHT } from './config.js';
import { chooseAiShot } from './ai.js';
import { SoundBank } from './audio.js';
import { inFreeGuardZone, outOfPlay, predictPath, speedOf, stepStones } from './physics.js';
import { BUTTONS, drawScene } from './render.js';
import { describeShot, nextHammer, scoreEnd, throwOrder } from './scoring.js';
import { applyShotScene } from './shots.js';
import { makeRng, seedFromQuery } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const sound = new SoundBank();
const params = new URLSearchParams(location.search);
const seed = seedFromQuery(location.search);

const state = {
  screen: 'title',
  phase: 'aim',
  stones: [],
  end: 1,
  hammer: 0,
  totals: [0, 0],
  endScores: [[], []],
  order: throwOrder(0),
  throwIndex: 0,
  currentTeam: 0,
  aimAngle: 0,
  weight: 5.25,
  turn: 1,
  preview: null,
  deliveredId: -1,
  sweeping: false,
  sweepStamina: 1,
  brushTrail: [],
  counting: [],
  message: '',
  banner: null,
  camera: { x: -0.6, scale: 74 },
  cameraMode: 'follow',
  difficulty: 'club',
  time: 0,
  frozen: false,
};

let rng = makeRng(seed);
let nextStoneId = 1;
let aiTimer = 0;
let aiPlan = null;
let bannerTimer = 0;
let beforeShot = [];
let deliveredHit = false;
let aiSweeps = false;
let trailTimer = 0;
let sweepSoundTimer = 0;
let returnScreen = 'title';
const keys = new Set();
let mouseDown = false;

function announce(text) {
  state.message = text;
  if (statusEl) statusEl.textContent = text;
}

function refreshCounting() {
  state.counting = scoreEnd(state.stones).counting;
}

function refreshPreview() {
  state.preview = predictPath(SHEET.hackX, 0, state.aimAngle, state.weight, state.turn);
}

function newMatch(difficulty) {
  state.difficulty = difficulty;
  rng = makeRng(seed);
  nextStoneId = 1;
  state.totals = [0, 0];
  state.endScores = [[], []];
  state.screen = 'play';
  state.banner = null;
  startEnd(1, 0);
  sound.ensure();
  sound.click();
}

function startEnd(end, hammer) {
  state.end = end;
  state.hammer = hammer;
  state.stones = [];
  state.order = throwOrder(hammer);
  state.throwIndex = 0;
  state.brushTrail = [];
  state.counting = [];
  state.banner = null;
  state.screen = 'play';
  setupThrow();
  announce(
    end > MATCH.ends
      ? `Extra end — tied ${state.totals[0]}–${state.totals[1]}. ${TEAMS[hammer].name} has the hammer.`
      : `End ${end}. ${TEAMS[hammer].name} has the hammer (last stone).`,
  );
}

function setupThrow() {
  state.currentTeam = state.order[state.throwIndex];
  state.sweeping = false;
  state.sweepStamina = 1;
  if (state.currentTeam === 0) {
    state.phase = 'aim';
    state.aimAngle = -state.turn * 0.048; // start aimed wide, against the curl
    state.weight = 5.25;
    refreshPreview();
    if (state.throwIndex > 0) announce('Your stone. Aim, set the weight, and throw.');
  } else {
    state.phase = 'aiThink';
    aiTimer = 1.15;
    const throwsLeft = state.order.length - state.throwIndex;
    aiPlan = chooseAiShot(state.stones, throwsLeft, state.hammer === 1, rng, state.difficulty);
    aiSweeps = rng.next() < 0.75;
    announce(aiPlan.call);
  }
}

function throwStone(team, angle, weight, turn) {
  beforeShot = state.stones.map((s) => ({ ...s }));
  deliveredHit = false;
  const stone = {
    id: nextStoneId++,
    team,
    x: SHEET.hackX,
    y: 0,
    vx: Math.cos(angle) * weight,
    vy: Math.sin(angle) * weight,
    turn,
    moving: true,
    angle: 0,
  };
  state.stones.push(stone);
  state.deliveredId = stone.id;
  state.phase = 'sliding';
  state.brushTrail = [];
  state.sweepStamina = 1;
  sound.ensure();
  sound.release();
  announce(team === 0 ? 'Away she goes — sweep to bend the line!' : 'Maren delivers…');
}

function resolveShot() {
  const delivered = state.stones.find((s) => s.id === state.deliveredId);
  const notes = [];
  // Free guard zone: removing an opponent guard with one of the first four
  // stones restores the guard and burns the delivered stone.
  const throwNumber = state.throwIndex + 1;
  let violation = false;
  if (throwNumber <= MATCH.freeGuardThrows && delivered) {
    for (const before of beforeShot) {
      if (before.team === state.currentTeam || !inFreeGuardZone(before)) continue;
      const now = state.stones.find((s) => s.id === before.id);
      if (!now || outOfPlay(now)) {
        violation = true;
        state.stones = state.stones.filter((s) => s.id !== before.id && s.id !== delivered.id);
        state.stones.push({ ...before, vx: 0, vy: 0, moving: false });
        notes.push('Free-guard rule: the guard is restored and the shooter is removed.');
        break;
      }
    }
  }
  if (!violation) {
    const removed = state.stones.filter((s) => outOfPlay(s));
    if (removed.some((s) => s.id === state.deliveredId)) notes.push('Through the back — that stone is gone.');
    else if (removed.length) notes.push('A stone leaves the sheet and is removed.');
    state.stones = state.stones.filter((s) => !outOfPlay(s));
    const mine = state.stones.find((s) => s.id === state.deliveredId);
    if (mine && mine.x < SHEET.hogX && !deliveredHit) {
      state.stones = state.stones.filter((s) => s.id !== mine.id);
      notes.push('Hogged! Short of the hog line, so it comes off.');
    }
  }
  for (const s of state.stones) { s.vx = 0; s.vy = 0; s.moving = false; }
  state.sweeping = false;
  sound.setRumble(0, false);
  refreshCounting();
  state.throwIndex++;
  if (state.throwIndex >= state.order.length) {
    finishEnd(notes);
    return;
  }
  const call = describeShot(beforeShot, state.stones, TEAMS[state.currentTeam].name);
  setupThrow();
  announce(notes.length ? `${notes.join(' ')} ${call}` : call);
}

function finishEnd(notes) {
  const result = scoreEnd(state.stones);
  state.endScores[0].push(result.scorer === 0 ? result.points : 0);
  state.endScores[1].push(result.scorer === 1 ? result.points : 0);
  state.totals[0] += result.scorer === 0 ? result.points : 0;
  state.totals[1] += result.scorer === 1 ? result.points : 0;
  const hammerNext = nextHammer(state.hammer, result);
  state.counting = result.counting;
  const title = result.scorer === null
    ? `END ${state.end} — BLANK END`
    : `END ${state.end} — ${TEAMS[result.scorer].club.toUpperCase()} SCORES ${result.points}`;
  state.banner = {
    title,
    lines: [
      `${notes.join(' ')} Crimson ${state.totals[0]} — ${state.totals[1]} Gold`.trim(),
      result.scorer === null
        ? `${TEAMS[state.hammer].name} keeps the hammer.`
        : `${TEAMS[hammerNext].name} takes the hammer into the next end.`,
    ],
  };
  state.pendingHammer = hammerNext;
  state.phase = 'banner';
  bannerTimer = 0.4;
  if (result.scorer === 0) sound.score(result.points);
  else if (result.scorer === 1) sound.sad();
  announce(title);
}

function advanceAfterEnd() {
  const tied = state.totals[0] === state.totals[1];
  if (state.end >= MATCH.ends && !tied) {
    state.screen = 'gameOver';
    state.banner = null;
    announce(state.totals[0] > state.totals[1] ? 'You win the match!' : 'Maren wins the match.');
    if (state.totals[0] > state.totals[1]) sound.score(4);
    return;
  }
  startEnd(state.end + 1, state.pendingHammer ?? state.hammer);
}

function cameraTarget() {
  if (state.screen === 'title' || state.screen === 'gameOver' || state.screen === 'endSummary') {
    return { x: -0.7, scale: 78 };
  }
  if (state.cameraMode === 'house') return { x: -0.7, scale: 80 };
  if (state.cameraMode === 'sheet') return { x: -10.4, scale: 48 };
  if (state.phase === 'aim') return { x: -10.4, scale: 48 };
  const delivered = state.stones.find((s) => s.id === state.deliveredId);
  if (state.phase === 'sliding' && delivered) {
    return { x: Math.max(-15.5, Math.min(-0.7, delivered.x + 2.2)), scale: 80 };
  }
  return { x: -0.7, scale: 80 };
}

function update(dt) {
  if (state.frozen) return;
  state.time += dt;
  const target = cameraTarget();
  const ease = Math.min(1, dt * 2.6);
  state.camera.x += (target.x - state.camera.x) * ease;
  state.camera.scale += (target.scale - state.camera.scale) * ease;
  for (const point of state.brushTrail) point.alpha = Math.max(0.18, point.alpha - dt * 0.05);

  if (state.screen !== 'play') return;
  if (state.phase === 'aiThink') {
    aiTimer -= dt;
    if (aiTimer <= 0 && aiPlan) throwStone(1, aiPlan.angle, aiPlan.weight, aiPlan.turn);
    return;
  }
  if (state.phase === 'banner') {
    bannerTimer -= dt;
    if (bannerTimer <= 0) state.screen = 'endSummary';
    return;
  }
  if (state.phase !== 'sliding') return;

  const delivered = state.stones.find((s) => s.id === state.deliveredId);
  const wantSweep = state.currentTeam === 0
    ? (keys.has(' ') || mouseDown) && state.sweepStamina > 0
    : aiSweeps && delivered && speedOf(delivered) < 2.7 && delivered.x < -2.5;
  state.sweeping = Boolean(wantSweep && delivered && delivered.moving);
  if (state.sweeping && state.currentTeam === 0) {
    state.sweepStamina = Math.max(0, state.sweepStamina - dt * 0.16);
    sweepSoundTimer -= dt;
    if (sweepSoundTimer <= 0) { sound.sweepTick(); sweepSoundTimer = 0.22; }
  } else if (state.currentTeam === 0) {
    state.sweepStamina = Math.min(1, state.sweepStamina + dt * 0.1);
  }
  trailTimer -= dt;
  if (state.sweeping && delivered && trailTimer <= 0) {
    state.brushTrail.push({ x: delivered.x, y: delivered.y, alpha: 1 });
    if (state.brushTrail.length > 90) state.brushTrail.shift();
    trailTimer = 0.07;
  }
  const fast = keys.has('f') ? 3 : 1;
  const steps = Math.round((dt * fast) / (1 / 240));
  for (let i = 0; i < steps; i++) {
    const events = stepStones(state.stones, 1 / 240, state.sweeping, state.deliveredId);
    for (const event of events) {
      if (event.a.id === state.deliveredId || event.b.id === state.deliveredId) deliveredHit = true;
      sound.clack(event.strength);
    }
  }
  sound.setRumble(delivered && delivered.moving ? speedOf(delivered) : 0, state.sweeping);
  if (!state.stones.some((s) => s.moving)) resolveShot();
}

// ---- input ---------------------------------------------------------------

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
    y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
  };
}

function hit(rect, point) {
  return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}

canvas.addEventListener('mousemove', (event) => {
  if (state.screen !== 'play' || state.phase !== 'aim') return;
  const point = canvasPoint(event);
  const worldX = state.camera.x + (point.x - VIEW.width / 2) / state.camera.scale;
  const worldY = (point.y - 382) / state.camera.scale;
  if (worldX > SHEET.hackX + 2) {
    state.aimAngle = Math.max(-0.07, Math.min(0.07, Math.atan2(worldY, worldX - SHEET.hackX)));
    refreshPreview();
  }
});

canvas.addEventListener('mousedown', (event) => {
  sound.ensure();
  const point = canvasPoint(event);
  mouseDown = true;
  if (state.screen === 'title') {
    if (hit(BUTTONS.playClub, point)) newMatch('club');
    else if (hit(BUTTONS.playPro, point)) newMatch('pro');
    else if (hit(BUTTONS.howTo, point)) { returnScreen = 'title'; state.screen = 'help'; }
  } else if (state.screen === 'help') {
    state.screen = returnScreen;
  } else if (state.screen === 'pause') {
    if (hit(BUTTONS.resume, point)) state.screen = 'play';
    else if (hit(BUTTONS.restart, point)) newMatch(state.difficulty);
  } else if (state.screen === 'gameOver') {
    if (hit(BUTTONS.rematch, point)) newMatch(state.difficulty);
  } else if (state.screen === 'endSummary') {
    if (hit(BUTTONS.nextEnd, point)) advanceAfterEnd();
  } else if (state.screen === 'play' && state.phase === 'aim' && hit(BUTTONS.throwStone, point)) {
    throwStone(0, state.aimAngle, state.weight, state.turn);
  }
});
window.addEventListener('mouseup', () => { mouseDown = false; });

canvas.addEventListener('wheel', (event) => {
  if (state.screen !== 'play' || state.phase !== 'aim') return;
  event.preventDefault();
  state.weight = clampWeight(state.weight - Math.sign(event.deltaY) * WEIGHT.step * 2);
  refreshPreview();
}, { passive: false });

function clampWeight(w) {
  return Math.max(WEIGHT.min, Math.min(WEIGHT.max, Math.round(w * 20) / 20));
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
  if (event.repeat) { keys.add(key); return; }
  keys.add(key);
  sound.ensure();
  if (key === 'm') { sound.muted = !sound.muted; announce(sound.muted ? 'Sound off.' : 'Sound on.'); return; }
  if (key === 'h') {
    if (state.screen === 'help') state.screen = returnScreen;
    else { returnScreen = state.screen; state.screen = 'help'; }
    return;
  }
  if (key === 'p' || key === 'escape') {
    if (state.screen === 'play') state.screen = 'pause';
    else if (state.screen === 'pause') state.screen = 'play';
    return;
  }
  if (key === 'v') {
    state.cameraMode = state.cameraMode === 'follow' ? 'house' : state.cameraMode === 'house' ? 'sheet' : 'follow';
    announce(`Camera: ${state.cameraMode === 'sheet' ? 'whole sheet' : state.cameraMode}.`);
    return;
  }
  if (state.screen === 'title' && (key === 'enter' || key === ' ')) { newMatch('club'); return; }
  if (state.screen === 'endSummary' && (key === 'enter' || key === ' ')) { advanceAfterEnd(); return; }
  if (state.screen === 'gameOver' && key === 'enter') { newMatch(state.difficulty); return; }
  if (state.screen !== 'play' || state.phase !== 'aim') return;
  if (key === 'arrowleft' || key === 'a') state.aimAngle -= 0.0016;
  else if (key === 'arrowright' || key === 'd') state.aimAngle += 0.0016;
  else if (key === 'arrowup' || key === 'w') state.weight = clampWeight(state.weight + WEIGHT.step);
  else if (key === 'arrowdown' || key === 's') state.weight = clampWeight(state.weight - WEIGHT.step);
  else if (key === 'q') state.turn = Math.max(-1.5, state.turn - 0.25);
  else if (key === 'e') state.turn = Math.min(1.5, state.turn + 0.25);
  else if (key === ' ' || key === 'enter') { throwStone(0, state.aimAngle, state.weight, state.turn); return; }
  else return;
  state.aimAngle = Math.max(-0.07, Math.min(0.07, state.aimAngle));
  refreshPreview();
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));

// ---- boot ----------------------------------------------------------------

const shot = params.get('shot');
if (shot) {
  applyShotScene(state, shot);
  if (state.phase === 'aim') refreshPreview();
  refreshCounting();
  if (shot === 'action' || shot === 'end') state.counting = scoreEnd(state.stones).counting;
} else {
  // A dressed house behind the title screen.
  applyShotScene(state, 'title');
  state.frozen = false;
  state.screen = 'title';
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.screen !== 'pause' && state.screen !== 'help') update(dt);
  drawScene(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Small handle for automated checks; harmless in play.
window.__curling = { state, scoreEnd, predictPath, newMatch, throwStone };
