// Stone physics: sliding friction, curl from the turn put on the stone,
// sweeping, and elastic stone-on-stone collisions. Pure functions over plain
// stone objects ({x, y, vx, vy, team, turn, moving}) so the same code drives
// the game, the aim preview and the AI's shot planning.

import { ICE, SHEET } from './config.js';

export const speedOf = (s) => Math.hypot(s.vx, s.vy);
export const distToButton = (s) => Math.hypot(s.x - SHEET.teeX, s.y);
export const inHouse = (s) => distToButton(s) <= SHEET.houseR + SHEET.stoneR;
export const inFreeGuardZone = (s) =>
  s.x > SHEET.hogX && s.x < SHEET.teeX - SHEET.houseR && Math.abs(s.y) < SHEET.halfWidth && !inHouse(s);

/**
 * Advance every moving stone by dt seconds (call with a fixed small dt).
 * `sweeping` is true while brushes are down in front of the delivered stone;
 * it only helps the stone that is still travelling from the hack.
 * Returns collision events [{a, b, strength}] for sound and sparks.
 */
export function stepStones(stones, dt, sweeping, deliveredId) {
  const events = [];
  for (const s of stones) {
    if (!s.moving) continue;
    const speed = speedOf(s);
    if (speed <= ICE.stopSpeed) {
      s.vx = 0; s.vy = 0; s.moving = false;
      continue;
    }
    const swept = sweeping && s.id === deliveredId;
    const friction = swept ? ICE.sweptFriction : ICE.friction;
    // Curl: the turning stone grips and bends sideways, harder as it slows.
    // Sweeping warms the ice, so the stone runs straighter and farther.
    const curlAccel = s.turn * ICE.curl * (4.6 / Math.max(speed, 1.4)) * (swept ? ICE.sweptCurl : 1);
    const px = -s.vy / speed;
    const py = s.vx / speed;
    s.vx += px * curlAccel * dt;
    s.vy += py * curlAccel * dt;
    // Friction opposes travel; a swept stone keeps its weight far longer.
    const slowed = Math.max(0, speed - friction * dt);
    const scale = slowed / speedOf(s);
    s.vx *= scale;
    s.vy *= scale;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle = (s.angle || 0) + s.turn * dt * 1.15; // handle rotation, for show
    if (speedOf(s) <= ICE.stopSpeed) {
      s.vx = 0; s.vy = 0; s.moving = false;
    }
  }
  // Collisions: equal-mass discs, impulse along the line of centres.
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i];
      const b = stones[j];
      if (!a.moving && !b.moving) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minDist = SHEET.stoneR * 2;
      const d2 = dx * dx + dy * dy;
      if (d2 >= minDist * minDist || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      const overlap = (minDist - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (closing <= 0) continue;
      const impulse = ((1 + ICE.restitution) / 2) * closing;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A struck stone picks up a whisper of the shooter's turn.
      b.turn = b.turn * 0.4 + a.turn * 0.35;
      a.turn *= 0.55;
      a.moving = speedOf(a) > ICE.stopSpeed;
      b.moving = speedOf(b) > ICE.stopSpeed;
      events.push({ a, b, strength: closing });
    }
  }
  return events;
}

/** Stones that have left play: over a sideline or through the back boards. */
export function outOfPlay(s) {
  return Math.abs(s.y) > SHEET.halfWidth + 0.05 || s.x > SHEET.endX || s.x < SHEET.startX - 1;
}

/**
 * Simulate a lone stone's path for the aim preview and AI planning.
 * Returns sampled points and where the stone would come to rest.
 */
export function predictPath(x, y, angle, weight, turn) {
  const stone = {
    id: -1, x, y,
    vx: Math.cos(angle) * weight,
    vy: Math.sin(angle) * weight,
    turn, moving: true, angle: 0,
  };
  const points = [{ x, y }];
  const dt = 1 / 120;
  for (let step = 0; step < 120 * 20 && stone.moving; step++) {
    stepStones([stone], dt, false, -2);
    if (step % 14 === 0) points.push({ x: stone.x, y: stone.y });
    if (outOfPlay(stone)) break;
  }
  points.push({ x: stone.x, y: stone.y });
  return { points, rest: { x: stone.x, y: stone.y } };
}

/** Release speed that stops a stone after travelling `distance` metres. */
export function weightForDistance(distance) {
  return Math.sqrt(2 * ICE.friction * Math.max(distance, 0));
}

/** Human label for a weight, shown on the gauge. */
export function weightLabel(weight, restX) {
  if (restX < SHEET.hogX) return 'Hogged — too light';
  if (restX < -2.6) return 'Guard weight';
  if (restX < 1.6) return 'Draw weight';
  if (restX < 3.2) return 'Hack weight';
  return 'Take-out weight';
}
