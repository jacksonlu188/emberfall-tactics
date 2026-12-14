// Canvas-drawn art: terrain tiles and unit figures, each class with its own silhouette.
// Everything is vector shapes at draw time — no image files, no network.

import { BOARD } from './config.js';
import { terrainChar } from './state.js';

const T = BOARD.tile;

// Small deterministic hash so tile decoration is stable frame to frame.
function hash(col, row, salt = 0) {
  let h = (col * 374761393 + row * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return ((h * 1274126177) >>> 0) / 4294967296;
}

export function tileCenter(col, row) {
  return { x: BOARD.x + col * T + T / 2, y: BOARD.y + row * T + T / 2 };
}

export function drawTerrain(ctx, time) {
  for (let row = 0; row < BOARD.rows; row++) {
    for (let col = 0; col < BOARD.cols; col++) {
      drawTile(ctx, col, row, terrainChar(col, row), time);
    }
  }
  // Board frame
  ctx.strokeStyle = '#0f0a07';
  ctx.lineWidth = 4;
  ctx.strokeRect(BOARD.x - 2, BOARD.y - 2, BOARD.cols * T + 4, BOARD.rows * T + 4);
  ctx.strokeStyle = 'rgba(255,180,90,0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(BOARD.x + 2, BOARD.y + 2, BOARD.cols * T - 4, BOARD.rows * T - 4);
}

function drawTile(ctx, col, row, ch, time) {
  const x = BOARD.x + col * T, y = BOARD.y + row * T;
  const checker = (col + row) % 2 === 0;
  const base = {
    '.': checker ? '#7d9b4e' : '#74924a',
    F: checker ? '#4d6b38' : '#476334',
    H: checker ? '#9a8a5e' : '#918154',
    W: '#2e6f8e', B: '#8a7a63', S: '#a8874f', R: checker ? '#8d8577' : '#847c6e',
  }[ch];
  ctx.fillStyle = base;
  ctx.fillRect(x, y, T, T);

  // Ground texture: soft blotches and grass strokes.
  for (let i = 0; i < 5; i++) {
    const gx = x + 6 + hash(col, row, i) * (T - 12);
    const gy = y + 8 + hash(col, row, i + 9) * (T - 16);
    ctx.fillStyle = `rgba(0,0,0,${0.05 + hash(col, row, i + 3) * 0.06})`;
    ctx.beginPath(); ctx.ellipse(gx, gy, 7 + hash(col, row, i + 5) * 9, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (ch === '.' || ch === 'F' || ch === 'H') {
    ctx.strokeStyle = 'rgba(38,64,24,0.55)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) {
      const gx = x + 5 + hash(col, row, i + 20) * (T - 10);
      const gy = y + T - 5 - hash(col, row, i + 30) * 14;
      const sway = Math.sin(time * 1.6 + col + i) * 1.6;
      ctx.beginPath(); ctx.moveTo(gx, gy);
      ctx.quadraticCurveTo(gx + sway, gy - 6, gx + sway * 1.6, gy - 10 - hash(col, row, i) * 5);
      ctx.stroke();
    }
  }

  if (ch === 'F') drawCinderwood(ctx, x, y, col, row);
  else if (ch === 'H') drawHill(ctx, x, y, col, row);
  else if (ch === 'W') drawWater(ctx, x, y, col, row, time);
  else if (ch === 'B') drawBridge(ctx, x, y);
  else if (ch === 'S') drawShrine(ctx, x, y, time);
  else if (ch === 'R') drawRuins(ctx, x, y, col, row);

  ctx.strokeStyle = 'rgba(20,14,8,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, T - 1, T - 1);
}

function drawCinderwood(ctx, x, y, col, row) {
  const trees = [[20, 46, 1], [48, 38, 1.15], [34, 58, 0.85]];
  for (const [tx, ty, s] of trees) {
    const cx = x + tx + (hash(col, row, tx) - 0.5) * 6, cy = y + ty;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 3, 13 * s, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a2f1c';
    ctx.fillRect(cx - 2.4 * s, cy - 12 * s, 4.8 * s, 13 * s);
    for (let layer = 0; layer < 3; layer++) {
      const w = (30 - layer * 7) * s, top = cy - 14 * s - layer * 12 * s;
      ctx.fillStyle = ['#2e5230', '#35603a', '#3f7045'][layer];
      ctx.beginPath();
      ctx.moveTo(cx - w / 2, top + 16 * s);
      ctx.lineTo(cx, top - 6 * s);
      ctx.lineTo(cx + w / 2, top + 16 * s);
      ctx.closePath(); ctx.fill();
    }
    // Ember tips: the cinderwood smoulders.
    ctx.fillStyle = 'rgba(255,150,60,0.9)';
    ctx.beginPath(); ctx.arc(cx, cy - 44 * s, 1.8, 0, Math.PI * 2); ctx.fill();
  }
}

function drawHill(ctx, x, y, col, row) {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x + T / 2, y + T - 12, 30, 8, 0, 0, Math.PI * 2); ctx.fill();
  const grad = ctx.createLinearGradient(x, y + 8, x, y + T);
  grad.addColorStop(0, '#c2ab72'); grad.addColorStop(1, '#8a7648');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x + 4, y + T - 8);
  ctx.quadraticCurveTo(x + T / 2, y - 6, x + T - 4, y + T - 8);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,40,0.55)';
  ctx.lineWidth = 2;
  // Contour terraces climbing to a lit peak.
  for (let i = 0; i < 3; i++) {
    const ry = y + 34 + i * 12, inset = 8 + i * 8;
    ctx.beginPath();
    ctx.moveTo(x + inset, ry + 14);
    ctx.quadraticCurveTo(x + T / 2, ry - 10, x + T - inset, ry + 14);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,236,180,0.85)';
  ctx.beginPath();
  ctx.moveTo(x + T / 2 - 9, y + 22);
  ctx.quadraticCurveTo(x + T / 2, y + 6, x + T / 2 + 9, y + 22);
  ctx.quadraticCurveTo(x + T / 2, y + 27, x + T / 2 - 9, y + 22);
  ctx.fill();
  ctx.fillStyle = '#6e5c38';
  for (let i = 0; i < 3; i++) {
    const rx = x + 12 + hash(col, row, i + 40) * (T - 24), ry = y + 40 + hash(col, row, i + 50) * 22;
    ctx.beginPath(); ctx.ellipse(rx, ry, 4.5, 3, 0.4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawWater(ctx, x, y, col, row, time) {
  const grad = ctx.createLinearGradient(x, y, x, y + T);
  grad.addColorStop(0, '#35809f'); grad.addColorStop(1, '#245d78');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, T, T);
  ctx.strokeStyle = 'rgba(190,235,255,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const wy = y + 16 + i * 20 + Math.sin(time * 2 + col * 1.7 + i * 2.1) * 2.5;
    const wx = x + 8 + hash(col, row, i + 60) * 18;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.quadraticCurveTo(wx + 10, wy - 4, wx + 20, wy);
    ctx.quadraticCurveTo(wx + 30, wy + 4, wx + 40, wy);
    ctx.stroke();
  }
  // Meltwater steam where it meets the ember banks.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath();
  ctx.ellipse(x + T / 2 + Math.sin(time + row) * 6, y + 14, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBridge(ctx, x, y) {
  ctx.fillStyle = '#2e6f8e';
  ctx.fillRect(x, y, T, T);
  ctx.fillStyle = '#9a8468';
  ctx.fillRect(x, y + 8, T, T - 16);
  ctx.strokeStyle = 'rgba(70,52,32,0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath(); ctx.moveTo(x + i * T / 4, y + 8); ctx.lineTo(x + i * T / 4, y + T - 8); ctx.stroke();
  }
  ctx.fillStyle = '#6e5638';
  ctx.fillRect(x, y + 4, T, 6); ctx.fillRect(x, y + T - 10, T, 6);
  for (const px of [6, T - 12]) {
    ctx.fillStyle = '#54402a';
    ctx.fillRect(x + px, y + 1, 6, 12); ctx.fillRect(x + px, y + T - 13, 6, 12);
  }
}

function drawShrine(ctx, x, y, time) {
  const cx = x + T / 2, cy = y + T / 2;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 40);
  glow.addColorStop(0, 'rgba(255,190,80,0.55)');
  glow.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, T, T);
  ctx.strokeStyle = 'rgba(120,84,36,0.8)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(cx, cy + 8, 24, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy + 8, 17, 0, Math.PI * 2); ctx.stroke();
  // Twin pillars and the ember flame between them.
  for (const dx of [-17, 13]) {
    ctx.fillStyle = '#7a6440';
    ctx.fillRect(cx + dx, cy - 22, 7, 38);
    ctx.fillStyle = '#96804f';
    ctx.fillRect(cx + dx - 2, cy - 26, 11, 6);
  }
  const flick = Math.sin(time * 9) * 2 + Math.sin(time * 23) * 1.2;
  const flame = ctx.createLinearGradient(cx, cy + 12, cx, cy - 24);
  flame.addColorStop(0, '#ff6a1f'); flame.addColorStop(0.6, '#ffa62b'); flame.addColorStop(1, '#ffe98a');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy + 12);
  ctx.quadraticCurveTo(cx - 9, cy - 4, cx + flick, cy - 22 - Math.abs(flick));
  ctx.quadraticCurveTo(cx + 9, cy - 4, cx + 8, cy + 12);
  ctx.quadraticCurveTo(cx, cy + 17, cx - 8, cy + 12);
  ctx.fill();
  ctx.fillStyle = '#5d4a2c';
  ctx.fillRect(cx - 11, cy + 13, 22, 5);
}

function drawRuins(ctx, x, y, col, row) {
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(x + T / 2, y + T - 10, 30, 7, 0, 0, Math.PI * 2); ctx.fill();
  const blocks = [[6, 30, 26, 34], [30, 18, 20, 46], [48, 38, 18, 26]];
  for (const [bx, by, bw, bh] of blocks) {
    ctx.fillStyle = '#9b9282';
    ctx.fillRect(x + bx, y + by, bw, bh);
    ctx.fillStyle = '#7e7666';
    ctx.fillRect(x + bx, y + by + bh - 6, bw, 6);
    ctx.strokeStyle = 'rgba(60,52,40,0.65)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x + bx + 0.5, y + by + 0.5, bw - 1, bh - 1);
    ctx.beginPath();
    ctx.moveTo(x + bx, y + by + bh / 2); ctx.lineTo(x + bx + bw, y + by + bh / 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(80,110,60,0.8)';
  for (let i = 0; i < 4; i++) {
    const vx = x + 8 + hash(col, row, i + 70) * (T - 16);
    ctx.beginPath(); ctx.arc(vx, y + 30 + hash(col, row, i + 80) * 26, 3.4, 0, Math.PI * 2); ctx.fill();
  }
}

// ---------------------------------------------------------------- units

const PALETTES = {
  ally: { main: '#2f6fb8', dark: '#1d4a7d', trim: '#ffd23c', skin: '#f2c79b', cloth: '#e8dcc0' },
  foe: { main: '#5a4a52', dark: '#33272e', trim: '#ff5a4e', skin: '#c9b8a6', cloth: '#3a2f36' },
};

/** Draw one unit figure centred at (cx, cy) with feet near cy+26. facing: 1 east, -1 west. */
export function drawUnitFigure(ctx, unit, cx, cy, facing = 1, scale = 1) {
  const p = PALETTES[unit.side];
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(facing * scale, scale);
  ctx.globalAlpha = unit.fade;

  // Ground shadow + faction ring
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(0, 27, 19, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'ally' ? 'rgba(80,180,255,0.95)' : 'rgba(255,96,80,0.95)';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(0, 27, 20, 6.5, 0, 0, Math.PI * 2); ctx.stroke();

  const bob = Math.sin(performance.now() / 480 + unit.id * 1.7) * 1.1;
  ctx.translate(0, bob);

  const draw = {
    knight: drawKnight, archer: drawArcher, mage: drawMage, cleric: drawCleric,
    scout: drawScout, brute: drawBrute, husk: drawHusk, hexer: drawHexer,
    wraith: drawWraith, ashlord: drawAshlord,
  }[unit.cls];
  draw(ctx, p, unit);

  if (unit.flash > 0) {
    ctx.globalAlpha = unit.flash * 0.75;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(0, 2, 19, 30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = unit.fade;
  }
  ctx.restore();
}

function body(ctx, p, robeColor, width = 15) {
  ctx.fillStyle = robeColor;
  ctx.beginPath();
  ctx.moveTo(-width, 26); ctx.lineTo(-width * 0.72, -8); ctx.lineTo(width * 0.72, -8);
  ctx.lineTo(width, 26); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.moveTo(0, -8); ctx.lineTo(width * 0.72, -8); ctx.lineTo(width, 26); ctx.lineTo(0, 26);
  ctx.closePath(); ctx.fill();
}

function head(ctx, p, hoodColor = null) {
  ctx.fillStyle = p.skin;
  ctx.beginPath(); ctx.arc(0, -17, 8.6, 0, Math.PI * 2); ctx.fill();
  if (hoodColor) {
    ctx.fillStyle = hoodColor;
    ctx.beginPath(); ctx.arc(0, -18.5, 10.4, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-10.4, -18); ctx.lineTo(-7, -4); ctx.lineTo(-3.4, -12); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(10.4, -18); ctx.lineTo(7, -4); ctx.lineTo(3.4, -12); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#241a12';
  ctx.beginPath(); ctx.arc(3.2, -17.5, 1.35, 0, Math.PI * 2); ctx.fill();
}

function drawKnight(ctx, p) {
  // Plume, helm, shield with ember sigil, sword.
  ctx.fillStyle = '#ff8a3c';
  ctx.beginPath(); ctx.ellipse(-3, -31, 9, 4.4, -0.5, 0, Math.PI * 2); ctx.fill();
  body(ctx, p, p.main, 16);
  ctx.fillStyle = p.trim; ctx.fillRect(-11, 6, 22, 3.4);
  head(ctx, p);
  ctx.fillStyle = '#b9c4cc';
  ctx.beginPath(); ctx.arc(0, -19, 9.6, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillRect(-9.6, -19, 19.2, 3);
  ctx.fillStyle = '#8d99a3'; ctx.fillRect(1, -16, 3, 7);
  // Shield
  ctx.fillStyle = p.dark;
  ctx.beginPath();
  ctx.moveTo(-19, -6); ctx.lineTo(-6, -6); ctx.lineTo(-6, 12);
  ctx.quadraticCurveTo(-12.5, 22, -19, 12); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = p.trim; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffa62b';
  ctx.beginPath();
  ctx.moveTo(-12.5, -1); ctx.quadraticCurveTo(-8, 5, -12.5, 11);
  ctx.quadraticCurveTo(-17, 5, -12.5, -1); ctx.fill();
  // Sword raised
  ctx.strokeStyle = '#d7e2ea'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(13, 2); ctx.lineTo(24, -20); ctx.stroke();
  ctx.strokeStyle = '#7a5a30'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(10, 6); ctx.lineTo(15, -1); ctx.stroke();
}

function drawArcher(ctx, p) {
  body(ctx, p, '#3e7d4e', 13);
  head(ctx, p, '#2e5d3a');
  ctx.fillStyle = '#8a5a2e';
  ctx.fillRect(-13, -10, 5, 16); // quiver
  ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(-12 + i * 2.4, -10); ctx.lineTo(-13 + i * 2.4, -17); ctx.stroke();
  }
  // Bow with nocked arrow
  ctx.strokeStyle = '#7a4a22'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(13, -2, 17, -1.25, 1.25); ctx.stroke();
  ctx.strokeStyle = 'rgba(240,240,240,0.85)'; ctx.lineWidth = 1.3;
  const bx = 13 + Math.cos(1.25) * 17, by = Math.sin(1.25) * 17;
  ctx.beginPath(); ctx.moveTo(bx, -2 - by); ctx.lineTo(6, -2); ctx.lineTo(bx, -2 + by); ctx.stroke();
  ctx.strokeStyle = '#d7e2ea'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(6, -2); ctx.lineTo(27, -2); ctx.stroke();
  ctx.fillStyle = '#d7e2ea';
  ctx.beginPath(); ctx.moveTo(27, -5); ctx.lineTo(33, -2); ctx.lineTo(27, 1); ctx.closePath(); ctx.fill();
}

function drawMage(ctx, p) {
  body(ctx, p, '#6b3fa0', 15);
  ctx.fillStyle = '#ffd23c';
  for (const [sx, sy] of [[-7, 8], [5, 15], [-2, 21]]) {
    ctx.beginPath(); ctx.arc(sx, sy, 1.9, 0, Math.PI * 2); ctx.fill();
  }
  head(ctx, p);
  // Pointed hat
  ctx.fillStyle = '#54307e';
  ctx.beginPath();
  ctx.moveTo(-13, -22); ctx.quadraticCurveTo(2, -30, 7, -46);
  ctx.quadraticCurveTo(11, -30, 13, -22); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6b3fa0';
  ctx.beginPath(); ctx.ellipse(0, -21.5, 14.5, 3.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd23c'; ctx.fillRect(-8, -26, 16, 3);
  // Staff with ember orb
  ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(15, 24); ctx.lineTo(19, -22); ctx.stroke();
  const glow = ctx.createRadialGradient(20, -27, 1, 20, -27, 13);
  glow.addColorStop(0, 'rgba(255,220,120,0.95)');
  glow.addColorStop(0.45, 'rgba(255,140,40,0.75)');
  glow.addColorStop(1, 'rgba(255,110,30,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(20, -27, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(20, -27, 4.2, 0, Math.PI * 2); ctx.fill();
}

function drawCleric(ctx, p) {
  body(ctx, p, '#e6ddc8', 14);
  ctx.fillStyle = '#c9a13c'; ctx.fillRect(-3, -8, 6, 34);
  head(ctx, p, '#f2ead2');
  ctx.strokeStyle = '#c9a13c'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, -30, 7.5, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  // Lantern staff
  ctx.strokeStyle = '#7a5a30'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(15, 24); ctx.lineTo(17, -16); ctx.stroke();
  ctx.strokeStyle = '#8a6a34'; ctx.lineWidth = 2;
  ctx.strokeRect(11, -26, 12, 14);
  const glow = ctx.createRadialGradient(17, -19, 1, 17, -19, 12);
  glow.addColorStop(0, 'rgba(255,240,180,0.95)');
  glow.addColorStop(1, 'rgba(255,190,80,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(17, -19, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff8dc';
  ctx.beginPath(); ctx.arc(17, -19, 3.6, 0, Math.PI * 2); ctx.fill();
}

function drawScout(ctx, p) {
  // Crouching pose, twin daggers, wind scarf.
  ctx.fillStyle = '#ff9a3c';
  ctx.beginPath();
  ctx.moveTo(-4, -12); ctx.quadraticCurveTo(-24, -16, -28, -6);
  ctx.quadraticCurveTo(-18, -4, -6, -4); ctx.closePath(); ctx.fill();
  body(ctx, p, '#2e8f86', 12.5);
  head(ctx, p, '#1f6a63');
  ctx.strokeStyle = '#d7e2ea'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(11, 4); ctx.lineTo(23, -6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-11, 6); ctx.lineTo(-21, 14); ctx.stroke();
  ctx.fillStyle = p.trim; ctx.fillRect(-9, 4, 18, 3);
}

function drawBrute(ctx, p) {
  body(ctx, p, '#4a3a40', 19);
  ctx.fillStyle = '#6b565e';
  ctx.beginPath(); ctx.ellipse(-15, -8, 9, 7, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(15, -8, 9, 7, -0.4, 0, Math.PI * 2); ctx.fill();
  head(ctx, p);
  // Horned helm
  ctx.fillStyle = '#3a2f36';
  ctx.beginPath(); ctx.arc(0, -19, 10, Math.PI, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#d8cbb2'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-9, -23); ctx.quadraticCurveTo(-17, -28, -16, -36); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(9, -23); ctx.quadraticCurveTo(17, -28, 16, -36); ctx.stroke();
  ctx.fillStyle = '#ff5a4e';
  ctx.beginPath(); ctx.arc(3.4, -17.5, 1.7, 0, Math.PI * 2); ctx.fill();
  // Slab maul
  ctx.strokeStyle = '#5d4630'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(14, 8); ctx.lineTo(24, -14); ctx.stroke();
  ctx.fillStyle = '#7e7666';
  ctx.save(); ctx.translate(26, -19); ctx.rotate(0.5); ctx.fillRect(-8, -8, 16, 15); ctx.restore();
  ctx.strokeStyle = 'rgba(255,120,60,0.8)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-6, 2); ctx.lineTo(-2, 10); ctx.lineTo(-7, 17); ctx.stroke();
}

function drawHusk(ctx, p) {
  body(ctx, p, '#4c4238', 13);
  head(ctx, p, '#33291f');
  ctx.fillStyle = '#ff5a4e';
  ctx.beginPath(); ctx.arc(3.4, -17.5, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#3a2c1e'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(13, -2, 17, -1.25, 1.25); ctx.stroke();
  ctx.strokeStyle = 'rgba(200,190,170,0.8)'; ctx.lineWidth = 1.3;
  const bx = 13 + Math.cos(1.25) * 17, by = Math.sin(1.25) * 17;
  ctx.beginPath(); ctx.moveTo(bx, -2 - by); ctx.lineTo(6, -2); ctx.lineTo(bx, -2 + by); ctx.stroke();
  ctx.strokeStyle = '#a89a86'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(6, -2); ctx.lineTo(27, -2); ctx.stroke();
}

function drawHexer(ctx, p) {
  body(ctx, p, '#3d2b4a', 15);
  head(ctx, p, '#2c1e38');
  ctx.fillStyle = '#ff5a4e';
  ctx.beginPath(); ctx.arc(3.4, -17.5, 1.7, 0, Math.PI * 2); ctx.fill();
  // Twisted staff with cinder crystal
  ctx.strokeStyle = '#2c2018'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(15, 24); ctx.quadraticCurveTo(13, 0, 19, -20); ctx.stroke();
  ctx.fillStyle = '#ff7a4e';
  ctx.beginPath();
  ctx.moveTo(19, -33); ctx.lineTo(25, -24); ctx.lineTo(19, -15); ctx.lineTo(13, -24);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,190,120,0.9)';
  ctx.beginPath();
  ctx.moveTo(19, -29); ctx.lineTo(22, -24); ctx.lineTo(19, -19); ctx.lineTo(16, -24);
  ctx.closePath(); ctx.fill();
}

function drawWraith(ctx, p) {
  // Tattered cloak, no legs, pale mask, long claws.
  ctx.fillStyle = 'rgba(70,80,96,0.92)';
  ctx.beginPath();
  ctx.moveTo(-13, 24);
  ctx.lineTo(-8, 14); ctx.lineTo(-3, 25); ctx.lineTo(2, 13); ctx.lineTo(7, 24); ctx.lineTo(12, 12);
  ctx.lineTo(10, -10); ctx.quadraticCurveTo(0, -16, -10, -10);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8e2d4';
  ctx.beginPath(); ctx.ellipse(0, -19, 8, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#14100e';
  ctx.beginPath(); ctx.ellipse(3, -20, 1.8, 2.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(2.6, -12.5, 1.5, 2.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#d8d2c2'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(11, 0 + i * 3); ctx.lineTo(23, 4 + i * 4); ctx.stroke();
  }
}

function drawAshlord(ctx, p) {
  // Crown of cinders, great cloak, ember greatsword. Drawn larger via scale at call site.
  ctx.fillStyle = '#241a20';
  ctx.beginPath();
  ctx.moveTo(-20, 27); ctx.lineTo(-14, -12); ctx.lineTo(14, -12); ctx.lineTo(20, 27);
  ctx.closePath(); ctx.fill();
  body(ctx, p, '#4a2430', 16);
  ctx.fillStyle = '#ff7a2f';
  ctx.beginPath();
  ctx.moveTo(-6, -4); ctx.quadraticCurveTo(0, 4, 6, -4); ctx.quadraticCurveTo(0, 12, -6, -4);
  ctx.fill();
  head(ctx, p);
  ctx.fillStyle = '#ff5a4e';
  ctx.beginPath(); ctx.arc(3.4, -17.5, 1.9, 0, Math.PI * 2); ctx.fill();
  // Crown spikes
  ctx.fillStyle = '#2c2126';
  for (let i = -2; i <= 2; i++) {
    const cx = i * 5.4, h = 15 - Math.abs(i) * 3;
    ctx.beginPath();
    ctx.moveTo(cx - 2.6, -24); ctx.lineTo(cx, -24 - h); ctx.lineTo(cx + 2.6, -24);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffa62b';
    ctx.beginPath(); ctx.arc(cx, -25 - h, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2c2126';
  }
  // Greatsword, blade down in both hands
  ctx.strokeStyle = '#c8ccd4'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(16, -8); ctx.lineTo(20, 22); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,140,60,0.85)'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(17.4, -4); ctx.lineTo(20.6, 20); ctx.stroke();
  ctx.strokeStyle = '#7a5a30'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(10, -12); ctx.lineTo(21, -9); ctx.stroke();
}
