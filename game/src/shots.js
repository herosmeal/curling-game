// Screenshot scenes (?shot=action|aim|title|end): real game states, posed
// deterministically so the cover shows a sheet, the house, both teams'
// stones, a brush trail, and the end, hammer and score at a glance.

let nextId = 1;
function stone(team, x, y, extra = {}) {
  return { id: nextId++, team, x, y, vx: 0, vy: 0, turn: 0, moving: false, angle: team ? 0.7 : -0.4, ...extra };
}

function houseStones() {
  return [
    stone(0, -0.28, 0.32),
    stone(0, 0.48, -0.58),
    stone(1, 0.18, 0.98),
    stone(1, -0.92, -0.78),
    stone(0, 1.18, 0.78),
    stone(1, -1.38, 0.92),
  ];
}

export function applyShotScene(state, name) {
  nextId = 1;
  state.frozen = true;
  if (name === 'title') {
    state.screen = 'title';
    state.phase = 'title';
    state.stones = [...houseStones(), stone(0, -3.1, 0.2), stone(1, -2.6, -1.15)];
    state.camera = { x: -0.6, scale: 74 };
    state.counting = [1, 2];
    state.message = '';
    return;
  }
  if (name === 'aim') {
    state.screen = 'play';
    state.phase = 'aim';
    state.end = 2;
    state.hammer = 1;
    state.totals = [2, 0];
    state.endScores = [[2], [0]];
    state.throwIndex = 5;
    state.currentTeam = 0;
    state.stones = [...houseStones().slice(0, 4), stone(1, -3.15, 0.25), stone(0, -2.55, -1.2)];
    state.camera = { x: -10.4, scale: 48 };
    state.aimAngle = -0.05;
    state.weight = 5.18;
    state.turn = 1;
    state.counting = [1];
    state.message = 'Your stone — draw around the guard to the button';
    return;
  }
  if (name === 'end') {
    state.screen = 'endSummary';
    state.phase = 'banner';
    state.end = 3;
    state.hammer = 1;
    state.totals = [5, 2];
    state.endScores = [[2, 1, 2], [0, 2, 0]];
    state.throwIndex = 12;
    state.stones = [...houseStones(), stone(0, -3.1, 0.2), stone(1, -2.6, -1.15), stone(0, -0.05, -1.25)];
    state.camera = { x: -0.7, scale: 78 };
    state.counting = [1, 2];
    state.banner = {
      title: 'END 3 — CRIMSON SCORES 2',
      lines: ['Crimson 5 — 2 Gold', 'Maren takes the hammer into end 4.'],
    };
    state.message = '';
    return;
  }
  // Default cover: mid-end, a Crimson stone travelling with brushes down.
  state.screen = 'play';
  state.phase = 'sliding';
  state.end = 3;
  state.hammer = 0;
  state.totals = [3, 2];
  state.endScores = [[2, 1], [0, 2]];
  state.throwIndex = 8;
  state.currentTeam = 0;
  const delivered = stone(0, -4.35, 0.42, { vx: 2.1, vy: 0.12, turn: 1, moving: true });
  state.stones = [
    ...houseStones(),
    stone(0, -3.15, -0.95),
    stone(1, -2.62, 1.18),
    delivered,
  ];
  state.deliveredId = delivered.id;
  state.sweeping = true;
  state.sweepStamina = 0.72;
  state.brushTrail = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    state.brushTrail.push({
      x: -10.5 + t * 6.15,
      y: -0.55 + t * 0.97 + Math.sin(t * 5) * 0.05,
      alpha: 0.25 + t * 0.75,
    });
  }
  state.camera = { x: -1.55, scale: 80 };
  state.counting = [1, 2];
  state.message = 'End 3 — Crimson sitting 2, hammer in hand. Sweep!';
}
