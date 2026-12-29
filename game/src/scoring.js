// End scoring, hammer rotation and shot narration — the sport's own rules,
// kept apart from rendering so they can be tested on their own.

import { MATCH } from './config.js';
import { distToButton, inHouse } from './physics.js';

/**
 * Score a finished end. Only the team with the stone closest to the button
 * scores, one point per stone closer than the opponent's best.
 * Returns { scorer: 0|1|null, points, counting: [stoneIds], best: [d0, d1] }.
 */
export function scoreEnd(stones) {
  const inPlay = stones.filter((s) => inHouse(s));
  const best = [Infinity, Infinity];
  for (const s of inPlay) best[s.team] = Math.min(best[s.team], distToButton(s));
  if (best[0] === Infinity && best[1] === Infinity) {
    return { scorer: null, points: 0, counting: [], best };
  }
  const scorer = best[0] < best[1] ? 0 : 1;
  const counting = inPlay
    .filter((s) => s.team === scorer && distToButton(s) < best[1 - scorer])
    .sort((a, b) => distToButton(a) - distToButton(b));
  return { scorer, points: counting.length, counting: counting.map((s) => s.id), best };
}

/** Who holds the hammer next end: the team that did not score (blank: same). */
export function nextHammer(hammer, result) {
  if (result.scorer === null) return hammer;
  return 1 - result.scorer;
}

/** Throwing order for an end: hammer team throws last, stones alternate. */
export function throwOrder(hammer) {
  const first = 1 - hammer;
  const order = [];
  for (let i = 0; i < MATCH.stonesPerEnd; i++) order.push(first, hammer);
  return order;
}

/** A short, honest call of what a shot just did, for the banner. */
export function describeShot(before, after, teamName) {
  const was = scoreEnd(before);
  const now = scoreEnd(after);
  if (now.scorer === null) return `${teamName}: the house is empty — a blank in the making.`;
  const mine = now.scorer !== null && now.points > 0;
  if (was.scorer !== now.scorer && mine) {
    return `${teamName} takes the shot stone — sitting ${now.points}.`;
  }
  if (now.points > was.points) return `${teamName} lies ${now.points} now.`;
  if (now.points < was.points) return `${teamName} cuts it down to ${now.points}.`;
  return `${teamName} is sitting ${now.points}.`;
}

export function matchWinner(totals) {
  if (totals[0] === totals[1]) return null;
  return totals[0] > totals[1] ? 0 : 1;
}
