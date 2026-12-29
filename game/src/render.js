// Drawing the rink: a top-down sheet with a painted house, granite stones,
// brush trails, the club scoreboard and every screen overlay. The camera
// follows the delivered stone; a strip map along the bottom always shows
// the whole sheet, so the house is never out of mind.

import { MATCH, SHEET, TEAMS, VIEW, WEIGHT } from './config.js';
import { distToButton, inHouse, weightLabel } from './physics.js';
import { makeRng } from './rng.js';

export const BUTTONS = {
  playClub: { x: 470, y: 438, w: 340, h: 56, label: 'Play — Club match' },
  playPro: { x: 470, y: 504, w: 340, h: 48, label: 'Play — Pro (Maren is sharper)' },
  howTo: { x: 470, y: 560, w: 340, h: 40, label: 'How to play' },
  resume: { x: 490, y: 380, w: 300, h: 52, label: 'Resume' },
  restart: { x: 490, y: 446, w: 300, h: 48, label: 'Restart match' },
  rematch: { x: 490, y: 512, w: 300, h: 52, label: 'Rematch' },
  throwStone: { x: 1072, y: 648, w: 168, h: 52, label: 'Throw  (Space)' },
  nextEnd: { x: 490, y: 512, w: 300, h: 52, label: 'Next end' },
};

const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';
const pebbles = (() => {
  const rng = makeRng(987654);
  const dots = [];
  for (let i = 0; i < 1400; i++) {
    dots.push({ x: rng.range(SHEET.startX, SHEET.endX), y: rng.range(-SHEET.halfWidth, SHEET.halfWidth), r: rng.range(0.6, 1.8), a: rng.range(0.04, 0.13) });
  }
  return dots;
})();

export function worldToScreen(state, x, y) {
  const scale = state.camera.scale;
  return { x: VIEW.width / 2 + (x - state.camera.x) * scale, y: 382 + y * scale };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawButton(ctx, rect, primary = false) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fillStyle = primary ? '#c1272d' : 'rgba(16,32,54,0.92)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `600 ${rect.h > 50 ? 21 : 18}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(rect.label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  ctx.restore();
}

function drawHammer(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = color;
  roundRect(ctx, -size * 0.62, -size * 0.34, size * 1.24, size * 0.42, size * 0.1);
  ctx.fill();
  ctx.fillStyle = '#8a5a2b';
  roundRect(ctx, -size * 0.11, -size * 0.05, size * 0.22, size * 0.95, size * 0.08);
  ctx.fill();
  ctx.restore();
}

function drawSheet(ctx, state) {
  const scale = state.camera.scale;
  const left = worldToScreen(state, SHEET.startX, -SHEET.halfWidth);
  const right = worldToScreen(state, SHEET.endX, SHEET.halfWidth);
  // Arena surround and boards.
  const arena = ctx.createLinearGradient(0, 84, 0, 600);
  arena.addColorStop(0, '#22364f');
  arena.addColorStop(0.5, '#16263c');
  arena.addColorStop(1, '#101d30');
  ctx.fillStyle = arena;
  ctx.fillRect(0, 84, VIEW.width, 516);
  ctx.fillStyle = '#0d2b4a';
  ctx.fillRect(0, left.y - 34, VIEW.width, 30);
  ctx.fillRect(0, right.y + 4, VIEW.width, 30);
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = `700 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const boards = ['FROSTMERE CURLING CLUB', 'HOUSE & HAMMER', 'EST. 1962', 'SWEEP HARD', 'FROSTMERE CURLING CLUB', 'HOUSE & HAMMER'];
  boards.forEach((text, i) => {
    const x = ((i * 330 - state.camera.x * scale * 0.92) % 1980 + 1980) % 1980 - 180;
    ctx.fillText(text, x, left.y - 19);
    ctx.fillText(boards[(i + 3) % boards.length], x, right.y + 19);
  });
  // Ice.
  const ice = ctx.createLinearGradient(0, left.y, 0, right.y);
  ice.addColorStop(0, '#dceef8');
  ice.addColorStop(0.5, '#f2f9fd');
  ice.addColorStop(1, '#d7e9f4');
  ctx.fillStyle = ice;
  ctx.fillRect(0, left.y, VIEW.width, right.y - left.y);
  ctx.fillStyle = 'rgba(70,120,160,0.5)';
  for (const dot of pebbles) {
    const p = worldToScreen(state, dot.x, dot.y);
    if (p.x < -4 || p.x > VIEW.width + 4) continue;
    ctx.globalAlpha = dot.a;
    ctx.beginPath();
    ctx.arc(p.x, p.y, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const line = (x, color, width, dash = []) => {
    const p = worldToScreen(state, x, 0);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(p.x, left.y);
    ctx.lineTo(p.x, right.y);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  // Centre line, hog line, tee line, back line.
  const centreA = worldToScreen(state, SHEET.startX, 0);
  const centreB = worldToScreen(state, SHEET.endX, 0);
  ctx.strokeStyle = 'rgba(30,90,150,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(centreA.x, centreA.y);
  ctx.lineTo(centreB.x, centreB.y);
  ctx.stroke();
  line(SHEET.hogX, '#c1272d', 5);
  line(SHEET.teeX, 'rgba(30,90,150,0.55)', 2);
  line(SHEET.backX, 'rgba(30,90,150,0.8)', 3);
  // Hack: two footholds at the delivery end.
  const hack = worldToScreen(state, SHEET.hackX, 0);
  ctx.fillStyle = '#33475e';
  roundRect(ctx, hack.x - 26, hack.y - 34, 52, 14, 5); ctx.fill();
  roundRect(ctx, hack.x - 26, hack.y + 20, 52, 14, 5); ctx.fill();
  ctx.fillStyle = 'rgba(20,50,80,0.65)';
  ctx.font = `700 13px ${FONT}`;
  const hogLabel = worldToScreen(state, SHEET.hogX, -SHEET.halfWidth + 0.28);
  ctx.fillText('HOG LINE', hogLabel.x, hogLabel.y);
  const backLabel = worldToScreen(state, SHEET.backX, SHEET.halfWidth - 0.28);
  ctx.fillText('BACK LINE', backLabel.x, backLabel.y);
  drawHouse(ctx, state);
}

function drawHouse(ctx, state) {
  const scale = state.camera.scale;
  const c = worldToScreen(state, SHEET.teeX, 0);
  const rings = [
    [SHEET.houseR, '#1d5fa8'],
    [1.22, '#f4f9fc'],
    [0.61, '#c1272d'],
    [0.15, '#f4f9fc'],
  ];
  for (const [r, color] of rings) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, r * scale, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,80,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(c.x, c.y, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#14304e';
  ctx.fill();
}

function drawBrushTrail(ctx, state) {
  if (state.brushTrail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 1; i < state.brushTrail.length; i++) {
    const a = state.brushTrail[i - 1];
    const b = state.brushTrail[i];
    const pa = worldToScreen(state, a.x, a.y);
    const pb = worldToScreen(state, b.x, b.y);
    ctx.strokeStyle = `rgba(255,255,255,${0.6 * b.alpha})`;
    ctx.lineWidth = SHEET.stoneR * 2.1 * state.camera.scale;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
    ctx.strokeStyle = `rgba(90,160,215,${0.85 * b.alpha})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y - SHEET.stoneR * state.camera.scale);
    ctx.lineTo(pb.x, pb.y - SHEET.stoneR * state.camera.scale);
    ctx.moveTo(pa.x, pa.y + SHEET.stoneR * state.camera.scale);
    ctx.lineTo(pb.x, pb.y + SHEET.stoneR * state.camera.scale);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawStone(ctx, state, stone) {
  const scale = state.camera.scale;
  const p = worldToScreen(state, stone.x, stone.y);
  const r = SHEET.stoneR * scale;
  if (p.x < -40 || p.x > VIEW.width + 40) return;
  const team = TEAMS[stone.team];
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + 5, r, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,45,70,0.3)';
  ctx.fill();
  const granite = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.15, p.x, p.y, r);
  granite.addColorStop(0, '#9fb2bf');
  granite.addColorStop(0.65, '#5d7182');
  granite.addColorStop(1, '#3d4e5e');
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = granite;
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,30,45,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Polished running band and granite speckle.
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.8, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(230,242,250,0.5)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(240,248,252,0.55)';
  for (let i = 0; i < 7; i++) {
    const a = stone.id * 2.39 + i * 0.9;
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(a) * r * 0.58, p.y + Math.sin(a) * r * 0.58, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Handle, turned with the stone.
  ctx.translate(p.x, p.y);
  ctx.rotate(stone.angle || 0);
  ctx.fillStyle = team.handleDark;
  roundRect(ctx, -r * 0.62, -r * 0.2, r * 1.24, r * 0.4, r * 0.18);
  ctx.fill();
  const handleGrad = ctx.createLinearGradient(0, -r * 0.2, 0, r * 0.2);
  handleGrad.addColorStop(0, team.light);
  handleGrad.addColorStop(0.45, team.handle);
  handleGrad.addColorStop(1, team.handleDark);
  ctx.fillStyle = handleGrad;
  roundRect(ctx, -r * 0.62, -r * 0.24, r * 1.24, r * 0.4, r * 0.18);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
  ctx.fillStyle = '#e8eef2';
  ctx.fill();
  ctx.restore();
  if (state.counting.includes(stone.id)) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 5 + Math.sin(state.time * 4) * 1.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,190,40,0.95)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
}

function drawSweepers(ctx, state) {
  const stone = state.stones.find((s) => s.id === state.deliveredId);
  if (!stone || state.phase !== 'sliding') return;
  const scale = state.camera.scale;
  const p = worldToScreen(state, stone.x, stone.y);
  const dir = Math.atan2(stone.vy, stone.vx);
  for (const side of [-1, 1]) {
    const wiggle = state.sweeping ? Math.sin(state.time * 26 + side) * 14 : Math.sin(state.time * 3 + side) * 3;
    const bx = p.x + Math.cos(dir) * SHEET.stoneR * scale * 1.7 + Math.cos(dir + Math.PI / 2) * side * 13 + wiggle * 0.4;
    const by = p.y + Math.sin(dir) * SHEET.stoneR * scale * 1.7 + Math.sin(dir + Math.PI / 2) * side * 13 + wiggle;
    ctx.save();
    ctx.strokeStyle = '#7a4a21';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx - 34, by + side * 40);
    ctx.stroke();
    ctx.translate(bx, by);
    ctx.rotate(dir + Math.PI / 2 + (state.sweeping ? Math.sin(state.time * 26 + side) * 0.35 : 0));
    roundRect(ctx, -20, -6, 40, 12, 4);
    ctx.fillStyle = state.sweeping ? '#f2b705' : '#c9a227';
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,10,0.6)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
  if (state.sweeping) {
    ctx.save();
    ctx.fillStyle = '#14304e';
    ctx.font = `800 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('SWEEPING!', p.x, p.y - 46);
    ctx.restore();
  }
}

function drawAim(ctx, state) {
  if (state.phase !== 'aim' || !state.preview) return;
  const scale = state.camera.scale;
  ctx.save();
  ctx.fillStyle = 'rgba(193,39,45,0.85)';
  state.preview.points.forEach((point, i) => {
    if (i % 2) return;
    const p = worldToScreen(state, point.x, point.y);
    if (p.x < 0 || p.x > VIEW.width) return;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  });
  const rest = worldToScreen(state, state.preview.rest.x, state.preview.rest.y);
  if (rest.x > -30 && rest.x < VIEW.width + 30) {
    ctx.beginPath();
    ctx.arc(rest.x, rest.y, SHEET.stoneR * scale, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(193,39,45,0.9)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(20,48,78,0.9)';
    ctx.font = `700 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('predicted rest', rest.x, rest.y - SHEET.stoneR * scale - 10);
  }
  ctx.restore();
}

function drawScoreboard(ctx, state) {
  ctx.fillStyle = '#0c1d33';
  ctx.fillRect(0, 0, VIEW.width, 84);
  ctx.fillStyle = '#c1272d';
  ctx.fillRect(0, 82, VIEW.width, 3);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 23px ${FONT}`;
  ctx.fillText('HOUSE & HAMMER', 22, 30);
  ctx.fillStyle = '#9fc3e2';
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText('Frostmere Curling Club', 23, 58);
  // End and hammer, centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 30px ${FONT}`;
  const endLabel = state.end > MATCH.ends ? `EXTRA END` : `END ${state.end} of ${MATCH.ends}`;
  ctx.fillText(endLabel, 500, 32);
  ctx.font = `600 15px ${FONT}`;
  ctx.fillStyle = '#ffd968';
  ctx.fillText(`Hammer: ${TEAMS[state.hammer].name} (${TEAMS[state.hammer].club})`, 500, 62);
  drawHammer(ctx, 366, 56, 20, '#ffd968');
  // Per-end table and totals, right.
  const tableX = 700;
  const cellW = 52;
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = '#9fc3e2';
  for (let e = 0; e < Math.max(MATCH.ends, state.endScores[0].length); e++) {
    ctx.fillText(String(e + 1), tableX + 92 + e * cellW + cellW / 2, 16);
  }
  ctx.fillText('TOTAL', tableX + 92 + Math.max(MATCH.ends, state.endScores[0].length) * cellW + 34, 16);
  TEAMS.forEach((team, t) => {
    const y = 40 + t * 30;
    ctx.beginPath();
    ctx.arc(tableX + 12, y, 9, 0, Math.PI * 2);
    ctx.fillStyle = team.handle;
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 17px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(team.name, tableX + 28, y);
    
    ctx.textAlign = 'center';
    ctx.font = `600 18px ${FONT}`;
    for (let e = 0; e < Math.max(MATCH.ends, state.endScores[0].length); e++) {
      const v = state.endScores[t][e];
      ctx.fillStyle = e === state.end - 1 ? '#ffd968' : '#dbeaf6';
      ctx.fillText(v === undefined ? '·' : String(v), tableX + 92 + e * cellW + cellW / 2, y);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText(String(state.totals[t]), tableX + 92 + Math.max(MATCH.ends, state.endScores[0].length) * cellW + 34, y);
  });
  // Stones remaining this end, under the title block.
  const thrown = [0, 0];
  state.order.slice(0, state.throwIndex).forEach((t) => thrown[t]++);
  TEAMS.forEach((team, t) => {
    for (let i = 0; i < MATCH.stonesPerEnd; i++) {
      ctx.beginPath();
      ctx.arc(252 + i * 16, 34 + t * 26, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = i < MATCH.stonesPerEnd - thrown[t] ? team.handle : 'rgba(255,255,255,0.18)';
      ctx.fill();
    }
  });
}

function drawMinimap(ctx, state) {
  const x0 = 24;
  const y0 = 618;
  const w = 720;
  const h = 78;
  roundRect(ctx, x0, y0, w, h, 10);
  ctx.fillStyle = 'rgba(10,26,44,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.stroke();
  const mapX = (wx) => x0 + 14 + ((wx - SHEET.startX) / (SHEET.endX - SHEET.startX)) * (w - 28);
  const mapY = (wy) => y0 + h / 2 + (wy / SHEET.halfWidth) * (h / 2 - 10);
  ctx.fillStyle = '#dceef8';
  roundRect(ctx, x0 + 10, y0 + 8, w - 20, h - 26, 6);
  ctx.fill();
  // House and hog line on the strip.
  ctx.beginPath();
  ctx.arc(mapX(0), mapY(0), 17, 0, Math.PI * 2);
  ctx.fillStyle = '#1d5fa8'; ctx.fill();
  ctx.beginPath();
  ctx.arc(mapX(0), mapY(0), 10, 0, Math.PI * 2);
  ctx.fillStyle = '#f4f9fc'; ctx.fill();
  ctx.beginPath();
  ctx.arc(mapX(0), mapY(0), 5.5, 0, Math.PI * 2);
  ctx.fillStyle = '#c1272d'; ctx.fill();
  ctx.strokeStyle = '#c1272d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(mapX(SHEET.hogX), y0 + 8);
  ctx.lineTo(mapX(SHEET.hogX), y0 + h - 18);
  ctx.stroke();
  for (const s of state.stones) {
    ctx.beginPath();
    ctx.arc(mapX(s.x), mapY(s.y), 4.6, 0, Math.PI * 2);
    ctx.fillStyle = TEAMS[s.team].handle;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,40,60,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // Camera window.
  const halfView = VIEW.width / 2 / state.camera.scale;
  ctx.strokeStyle = 'rgba(20,48,78,0.75)';
  ctx.lineWidth = 2;
  ctx.strokeRect(mapX(state.camera.x - halfView), y0 + 6, mapX(state.camera.x + halfView) - mapX(state.camera.x - halfView), h - 22);
  ctx.fillStyle = '#9fc3e2';
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('HACK', mapX(SHEET.hackX) - 14, y0 + h - 9);
  ctx.fillText('HOUSE', mapX(0) - 18, y0 + h - 9);
}

function drawControlPanel(ctx, state) {
  const x0 = 768;
  const y0 = 618;
  roundRect(ctx, x0, y0, 488, 78, 10);
  ctx.fillStyle = 'rgba(10,26,44,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.stroke();
  ctx.textBaseline = 'middle';
  if (state.phase === 'aim') {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(`WEIGHT  ${state.weight.toFixed(2)} m/s — ${weightLabel(state.weight, state.preview ? state.preview.rest.x : 0)}`, x0 + 16, y0 + 18);
    // Gauge with guard / draw / take-out zones.
    const gx = x0 + 16;
    const gw = 268;
    const frac = (v) => gx + ((v - WEIGHT.min) / (WEIGHT.max - WEIGHT.min)) * gw;
    const zones = [[WEIGHT.min, 4.55, '#7fb2d9'], [4.55, 5.85, '#57b06a'], [5.85, 7.0, '#e8c33a'], [7.0, WEIGHT.max, '#c1272d']];
    for (const [lo, hi, color] of zones) {
      ctx.fillStyle = color;
      ctx.fillRect(frac(lo), y0 + 34, frac(hi) - frac(lo), 14);
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(frac(state.weight) - 2, y0 + 30, 4, 22);
    ctx.font = `600 11px ${FONT}`;
    ctx.fillStyle = '#cfe4f4';
    ctx.fillText('GUARD', frac(4.0) - 16, y0 + 57);
    ctx.fillText('DRAW', frac(5.2) - 14, y0 + 57);
    ctx.fillText('HACK', frac(6.4) - 13, y0 + 57);
    ctx.fillText('TAKE-OUT', frac(8.2) - 24, y0 + 57);
    const curlText = state.turn === 0 ? 'no turn' : state.turn > 0 ? `in-turn ↷ ${Math.abs(state.turn).toFixed(1)}` : `out-turn ↶ ${Math.abs(state.turn).toFixed(1)}`;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillStyle = '#ffd968';
    ctx.fillText(`Curl: ${curlText} (Q/E) · ←/→ aim`, x0 + 16, y0 + 70);
    drawButton(ctx, BUTTONS.throwStone, true);
  } else if (state.phase === 'sliding') {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 18px ${FONT}`;
    const mine = state.currentTeam === 0;
    ctx.fillText(mine ? 'Hold SPACE / mouse to sweep!' : 'Maren’s stone is away…', x0 + 16, y0 + 22);
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = '#cfe4f4';
    ctx.fillText('Sweeping: farther and straighter.  F = fast-forward', x0 + 16, y0 + 46);
    // Sweep stamina.
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    roundRect(ctx, x0 + 16, y0 + 58, 300, 10, 5); ctx.fill();
    ctx.fillStyle = state.sweeping ? '#ffd968' : '#57b06a';
    roundRect(ctx, x0 + 16, y0 + 58, 300 * Math.max(0, Math.min(1, state.sweepStamina)), 10, 5); ctx.fill();
    ctx.fillStyle = '#cfe4f4';
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('brushes', x0 + 326, y0 + 64);
  } else {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText(state.message || '', x0 + 16, y0 + 26, 456);
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = '#cfe4f4';
    ctx.fillText('←/→ aim · ↑/↓ or wheel weight · Q/E curl · P pause · H help · M sound', x0 + 16, y0 + 54);
  }
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const { title, lines } = state.banner;
  ctx.save();
  roundRect(ctx, 340, 132, 600, 108 + lines.length * 30, 16);
  ctx.fillStyle = 'rgba(10,26,44,0.94)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,104,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd968';
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText(title, 640, 174);
  ctx.fillStyle = '#ffffff';
  ctx.font = `600 19px ${FONT}`;
  lines.forEach((line, i) => ctx.fillText(line, 640, 218 + i * 30));
  ctx.restore();
}

function drawMessagePill(ctx, state) {
  if (!state.message || state.screen !== 'play') return;
  ctx.save();
  ctx.font = `700 18px ${FONT}`;
  const w = Math.min(900, ctx.measureText(state.message).width + 44);
  roundRect(ctx, 640 - w / 2, 98, w, 38, 19);
  ctx.fillStyle = 'rgba(10,26,44,0.88)';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.message, 640, 118, w - 30);
  ctx.restore();
}

function dim(ctx, alpha = 0.55) {
  ctx.fillStyle = `rgba(6,16,30,${alpha})`;
  ctx.fillRect(0, 84, VIEW.width, 516);
}

function drawTitle(ctx, state) {
  dim(ctx, 0.42);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 76px ${FONT}`;
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 14;
  ctx.fillText('HOUSE & HAMMER', 640, 196);
  ctx.shadowBlur = 0;
  ctx.font = `700 24px ${FONT}`;
  ctx.fillStyle = '#ffd968';
  ctx.fillText('A Frostmere curling match — four ends against Maren of the Gold rink', 640, 248);
  ctx.font = `600 18px ${FONT}`;
  ctx.fillStyle = '#e6f2fb';
  ctx.fillText('Draw to the button, guard your shot stone, sweep it home — and mind the hammer.', 640, 284);
  drawButton(ctx, BUTTONS.playClub, true);
  drawButton(ctx, BUTTONS.playPro);
  drawButton(ctx, BUTTONS.howTo);
}

function drawHelp(ctx) {
  dim(ctx, 0.72);
  roundRect(ctx, 250, 118, 780, 452, 16);
  ctx.fillStyle = 'rgba(10,26,44,0.97)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,104,0.7)';
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd968';
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText('How to play', 292, 156);
  const rows = [
    ['Aim', 'Mouse, or ← / → for fine aim. The dotted line previews the curl.'],
    ['Weight', '↑ / ↓ or mouse wheel. Guard, draw, hack and take-out zones are marked.'],
    ['Curl', 'Q / E sets the turn. A turning stone bends more as it slows.'],
    ['Throw', 'Space, Enter, or the Throw button.'],
    ['Sweep', 'Hold Space or the mouse while your stone slides: farther, straighter.'],
    ['Scoring', 'Only the team closest to the button scores — one per stone inside'],
    ['', 'the opponent’s best. The team that did not score gets the hammer'],
    ['', '(last stone) next end. A blank end keeps the hammer where it is.'],
    ['Rules', 'Stones stopping short of the hog line, or leaving the sheet, are'],
    ['', 'removed. Guards are protected for the first four stones of an end.'],
    ['Keys', 'P pause · H help · M sound · V camera (follow / house / whole sheet) · F fast'],
  ];
  ctx.font = `600 17px ${FONT}`;
  rows.forEach(([key, text], i) => {
    const y = 200 + i * 31;
    ctx.fillStyle = '#ffd968';
    ctx.fillText(key, 292, y);
    ctx.fillStyle = '#e6f2fb';
    ctx.fillText(text, 392, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fc3e2';
  ctx.font = `600 15px ${FONT}`;
  ctx.fillText('Press H or click to go back', 640, 548);
}

function drawPause(ctx) {
  dim(ctx, 0.6);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 54px ${FONT}`;
  ctx.fillText('PAUSED', 640, 300);
  drawButton(ctx, BUTTONS.resume, true);
  drawButton(ctx, BUTTONS.restart);
}

function drawGameOver(ctx, state) {
  dim(ctx, 0.55);
  const winner = state.totals[0] === state.totals[1] ? null : state.totals[0] > state.totals[1] ? 0 : 1;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd968';
  ctx.font = `900 58px ${FONT}`;
  ctx.fillText(winner === 0 ? 'YOU WIN THE MATCH!' : winner === 1 ? 'MAREN TAKES IT' : 'A DRAWN MATCH', 640, 238);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText(`Crimson ${state.totals[0]} — ${state.totals[1]} Gold`, 640, 300);
  ctx.font = `600 19px ${FONT}`;
  ctx.fillStyle = '#e6f2fb';
  const ends = state.endScores[0].map((v, i) => `${v}–${state.endScores[1][i]}`).join('   ·   ');
  ctx.fillText(`Ends: ${ends}`, 640, 346);
  ctx.fillText(winner === 0 ? 'The Frostmere trophy shelf has a new name on it.' : 'Shake hands, chalk it up, and run it back.', 640, 388);
  drawButton(ctx, BUTTONS.rematch, true);
}

export function drawScene(ctx, state) {
  ctx.fillStyle = '#0c1d33';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawSheet(ctx, state);
  drawBrushTrail(ctx, state);
  drawAim(ctx, state);
  const sorted = [...state.stones].sort((a, b) => a.y - b.y);
  for (const stone of sorted) drawStone(ctx, state, stone);
  drawSweepers(ctx, state);
  // Delivered stone waiting at the hack while aiming.
  if (state.phase === 'aim' && state.screen === 'play') {
    drawStone(ctx, state, { id: 99, team: 0, x: SHEET.hackX, y: 0, angle: state.turn * 0.5 });
  }
  drawScoreboard(ctx, state);
  ctx.fillStyle = '#0c1d33';
  ctx.fillRect(0, 600, VIEW.width, 120);
  drawMinimap(ctx, state);
  drawControlPanel(ctx, state);
  drawMessagePill(ctx, state);
  drawBanner(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state);
  else if (state.screen === 'help') drawHelp(ctx);
  else if (state.screen === 'pause') drawPause(ctx);
  else if (state.screen === 'gameOver') drawGameOver(ctx, state);
  else if (state.screen === 'endSummary') drawButton(ctx, BUTTONS.nextEnd, true);
}

export { inHouse, distToButton };
