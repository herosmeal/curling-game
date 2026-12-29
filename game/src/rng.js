// Deterministic seeded random numbers (mulberry32). Every random choice in
// the game — AI error, ice pebble, screenshot scenes — comes from one of
// these, so a seed always replays the same match.

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + next() * (hi - lo),
    // Roughly bell-shaped error in [-1, 1], for the AI skip's delivery.
    bell: () => (next() + next() + next()) / 1.5 - 1,
    pick: (items) => items[Math.floor(next() * items.length)],
  };
}

export function seedFromQuery(search) {
  const params = new URLSearchParams(search || '');
  const raw = Number(params.get('seed'));
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 20261229;
}
