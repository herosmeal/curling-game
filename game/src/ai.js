// Maren, the Gold skip: reads the house, calls a shot — draw, guard,
// freeze or take-out — then delivers it with a human amount of error.
// She plans with the same physics the player previews with.

import { MATCH, SHEET } from './config.js';
import { distToButton, inHouse, predictPath, weightForDistance } from './physics.js';
import { scoreEnd } from './scoring.js';

const HACK = { x: SHEET.hackX, y: 0 };

/** Find aim angle + weight whose predicted rest spot lands near a target. */
function planToRest(target, turn, extraWeight = 0) {
  let angle = Math.atan2(target.y - HACK.y, target.x - HACK.x);
  let weight = weightForDistance(Math.hypot(target.x - HACK.x, target.y - HACK.y)) + extraWeight;
  // Nudge the aim against the curl until the preview settles on the target.
  for (let i = 0; i < 5; i++) {
    const { rest } = predictPath(HACK.x, HACK.y, angle, weight, turn);
    const errY = target.y - rest.y;
    const errX = target.x - rest.x;
    if (Math.abs(errY) < 0.03 && Math.abs(errX) < 0.05) break;
    angle += errY / Math.max(target.x - HACK.x, 8);
    weight += Math.sign(errX) * Math.min(Math.abs(errX) * 0.09, 0.35);
  }
  return { angle, weight };
}

/** Aim straight at a stone with take-out weight, allowing for curl. */
function planTakeout(victim, turn) {
  let angle = Math.atan2(victim.y - HACK.y, victim.x - HACK.x);
  const weight = weightForDistance(Math.hypot(victim.x - HACK.x, victim.y)) + 2.1;
  for (let i = 0; i < 4; i++) {
    const { points } = predictPath(HACK.x, HACK.y, angle, weight, turn);
    let closest = null;
    for (const p of points) {
      const d = Math.hypot(p.x - victim.x, p.y - victim.y);
      if (!closest || d < closest.d) closest = { d, y: p.y };
    }
    const errY = victim.y - closest.y;
    if (Math.abs(errY) < 0.04) break;
    angle += errY / Math.max(victim.x - HACK.x, 8);
  }
  return { angle, weight };
}

/**
 * Choose Maren's shot. `stones` are the stones in play, `throwsLeft`
 * includes this one, `hammer` says whether she throws last this end.
 * Returns { kind, call, angle, weight, turn }.
 */
export function chooseAiShot(stones, throwsLeft, hammer, rng, difficulty) {
  const mine = stones.filter((s) => s.team === 1);
  const theirs = stones.filter((s) => s.team === 0);
  const result = scoreEnd(stones);
  const myBest = mine.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b))[0];
  const theirBest = theirs.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b))[0];
  const lastStone = throwsLeft === 1;
  const turn = rng.next() < 0.5 ? -1 : 1;
  let plan;

  if (theirBest && (!myBest || distToButton(theirBest) < distToButton(myBest))) {
    // Losing the end: remove their shot stone, or freeze onto it late.
    if (lastStone && hammer && distToButton(theirBest) < 0.55) {
      plan = { kind: 'freeze', call: 'Maren calls the freeze — draw right onto it.', ...planToRest({ x: theirBest.x - 0.42, y: theirBest.y }, turn) };
    } else if (throwsLeft <= 2 || distToButton(theirBest) < 0.8) {
      plan = { kind: 'takeout', call: 'Maren calls the take-out. “Hit it and roll!”', ...planTakeout(theirBest, turn) };
    } else {
      plan = { kind: 'draw', call: 'Maren draws around the guard.', ...planToRest({ x: -0.35, y: theirBest.y > 0 ? -0.55 : 0.55 }, turn) };
    }
  } else if (myBest) {
    // Sitting shot: protect it with a guard, or add a second counter.
    const guarded = stones.some((s) => s.team === 1 && s.x < -2.2 && Math.abs(s.y - myBest.y) < 0.7);
    if (!guarded && !lastStone) {
      plan = { kind: 'guard', call: 'Maren puts a guard up in front of hers.', ...planToRest({ x: -3.1, y: myBest.y * 0.85 }, turn) };
    } else if (theirBest) {
      plan = { kind: 'takeout', call: 'Maren clears their counter out.', ...planTakeout(theirBest, turn) };
    } else {
      plan = { kind: 'draw', call: 'Maren draws for a second point.', ...planToRest({ x: 0.55, y: myBest.y > 0 ? -0.6 : 0.6 }, turn) };
    }
  } else if (throwsLeft === MATCH.stonesPerEnd * 2 || (hammer && throwsLeft > 3)) {
    plan = { kind: 'guard', call: 'Maren opens with a centre guard.', ...planToRest({ x: -3.4, y: rng.range(-0.25, 0.25) }, turn) };
  } else {
    plan = { kind: 'draw', call: 'Maren draws to the button.', ...planToRest({ x: rng.range(-0.3, 0.35), y: rng.range(-0.45, 0.45) }, turn) };
  }

  // Delivery error: smaller on the harder setting, never zero.
  const spread = difficulty === 'pro' ? 0.55 : 1;
  plan.angle += rng.bell() * 0.0038 * spread;
  plan.weight += rng.bell() * 0.16 * spread;
  plan.turn = turn * rng.range(0.75, 1);
  return plan;
}
