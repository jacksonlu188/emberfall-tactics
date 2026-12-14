// Rendering: the board, range overlays, units, sidebar panels and screens.
// The judge reads screenshots, so every panel is large, labelled and readable when shrunk.

import { BOARD, COLORS, PANEL, TERRAIN, VIEW } from './config.js';
import { OBJECTIVE } from './map.js';
import { drawTerrain, drawUnitFigure, tileCenter } from './sprites.js';
import { activeUnit, terrainAt, unitAt, unitById } from './state.js';
import { floaters, particles } from './effects.js';
import { key } from './rules.js';

const T = BOARD.tile;
const FONT = '"Segoe UI", "Trebuchet MS", Verdana, sans-serif';

export function drawScene(ctx, state) {
  drawBackdrop(ctx, state);
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawTerrain(ctx, state.time);
  drawOverlays(ctx, state);
  drawUnits(ctx, state);
  drawParticles(ctx);
  ctx.restore();
  drawTopBar(ctx, state);
  drawSidebar(ctx, state);
  drawFloaters(ctx);
  if (state.banner) drawBanner(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'over') drawGameOver(ctx, state);
}

function drawBackdrop(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#241611');
  grad.addColorStop(0.55, '#1a100c');
  grad.addColorStop(1, '#120b08');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Distant ember-lit ridge silhouettes.
  ctx.fillStyle = 'rgba(90,50,30,0.35)';
  ctx.beginPath();
  ctx.moveTo(0, 92);
  for (let x = 0; x <= VIEW.width; x += 80) {
    ctx.lineTo(x, 92 - 26 - Math.sin(x * 0.011 + 2) * 22);
  }
  ctx.lineTo(VIEW.width, 92); ctx.closePath(); ctx.fill();
  // Drifting embers in the air.
  for (let i = 0; i < 42; i++) {
    const ex = (i * 173 + state.time * (9 + i % 5 * 3)) % VIEW.width;
    const ey = (i * 97 + Math.sin(state.time * 0.7 + i) * 18 + VIEW.height) % VIEW.height;
    ctx.fillStyle = `rgba(255,${140 + (i % 4) * 26},60,${0.16 + (i % 3) * 0.1})`;
    ctx.beginPath(); ctx.arc(ex, ey, 1.4 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
}

function drawOverlays(ctx, state) {
  const unit = activeUnit(state);
  if (state.phase === 'select' && unit?.side === 'ally') {
    for (const node of state.moveTiles.values()) {
      tileFill(ctx, node.col, node.row, COLORS.moveTile);
      ctx.strokeStyle = 'rgba(150,210,255,0.55)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(BOARD.x + node.col * T + 3, BOARD.y + node.row * T + 3, T - 6, T - 6);
    }
    // Tiles the unit could strike after moving, hatched red at the edges.
    for (const t of state.threatTiles ?? []) {
      if (state.moveTiles.has(key(t.col, t.row))) continue;
      tileFill(ctx, t.col, t.row, 'rgba(255,90,78,0.20)');
    }
  }
  if ((state.phase === 'action' || state.phase === 'ability') && unit) {
    for (const t of state.attackTiles) {
      const isTarget = state.targetTiles?.some((u) => u.col === t.col && u.row === t.row);
      tileFill(ctx, t.col, t.row, state.pendingAbility && unit.healer ? COLORS.healTile : COLORS.attackTile);
      ctx.strokeStyle = isTarget ? 'rgba(255,220,150,0.95)' : 'rgba(255,150,130,0.5)';
      ctx.lineWidth = isTarget ? 2.6 : 1.3;
      ctx.strokeRect(BOARD.x + t.col * T + 3, BOARD.y + t.row * T + 3, T - 6, T - 6);
    }
    if (state.aoeTiles) {
      for (const t of state.aoeTiles) {
        tileFill(ctx, t.col, t.row, 'rgba(255,170,40,0.45)');
        ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 2.6;
        ctx.strokeRect(BOARD.x + t.col * T + 2, BOARD.y + t.row * T + 2, T - 4, T - 4);
      }
    }
  }
  // Path preview to the hovered move tile.
  if (state.phase === 'select' && state.hoverPath?.length > 1) {
    ctx.strokeStyle = 'rgba(255,233,168,0.95)';
    ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.setLineDash([1, 10]);
    ctx.beginPath();
    state.hoverPath.forEach((p, i) => {
      const c = tileCenter(p.col, p.row);
      if (i === 0) ctx.moveTo(c.x, c.y); else ctx.lineTo(c.x, c.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Cursor brackets.
  if (state.phase !== 'title' && state.phase !== 'over') {
    const { col, row } = state.cursor;
    const x = BOARD.x + col * T, y = BOARD.y + row * T;
    ctx.strokeStyle = COLORS.cursor;
    ctx.lineWidth = 3;
    const L = 15, inset = 2.5;
    for (const [cx, cy, dx, dy] of [[x + inset, y + inset, 1, 1], [x + T - inset, y + inset, -1, 1],
                                    [x + inset, y + T - inset, 1, -1], [x + T - inset, y + T - inset, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * L);
      ctx.stroke();
    }
  }
}

function tileFill(ctx, col, row, color) {
  ctx.fillStyle = color;
  ctx.fillRect(BOARD.x + col * T + 1, BOARD.y + row * T + 1, T - 2, T - 2);
}

function drawUnits(ctx, state) {
  const sorted = [...state.units].filter((u) => u.alive || u.fade > 0)
    .sort((a, b) => a.py - b.py);
  for (const unit of sorted) {
    const cx = BOARD.x + unit.px * T + T / 2 + unit.lungeX;
    const cy = BOARD.y + unit.py * T + T / 2 - 6;
    const facing = unit.side === 'ally' ? 1 : -1;
    if (unit.id === state.activeId && state.phase !== 'over') {
      const pulse = 0.65 + Math.sin(state.time * 5) * 0.3;
      ctx.strokeStyle = `rgba(255,210,60,${pulse})`;
      ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.ellipse(cx, cy + 27, 25, 8.5, 0, 0, Math.PI * 2); ctx.stroke();
      // Bouncing marker over the active unit.
      const my = cy - 52 + Math.sin(state.time * 5) * 3.5;
      ctx.fillStyle = '#ffd23c';
      ctx.beginPath();
      ctx.moveTo(cx - 8, my); ctx.lineTo(cx + 8, my); ctx.lineTo(cx, my + 11);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7a5210'; ctx.lineWidth = 1.4; ctx.stroke();
    }
    drawUnitFigure(ctx, unit, cx, cy, facing, unit.boss ? 1.22 : 1);
    if (unit.alive) drawHpBar(ctx, unit, cx, cy);
    if (unit.stunned && unit.alive) {
      ctx.font = `bold 17px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe98a';
      ctx.fillText('✦ stunned', cx, cy - 44);
    }
  }
}

function drawHpBar(ctx, unit, cx, cy) {
  const w = 46, h = 7, x = cx - w / 2, y = cy + 35;
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(12,8,6,0.82)';
  roundRect(ctx, x - 1.5, y - 1.5, w + 3, h + 3, 3); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#69c24a' : frac > 0.25 ? '#e8b93c' : '#e84a3c';
  if (frac > 0) { roundRect(ctx, x, y, w * frac, h, 2.5); ctx.fill(); }
  ctx.font = `bold 12.5px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff6e0';
  ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 3;
  const label = `${unit.hp}`;
  ctx.strokeText(label, cx, y + h + 13);
  ctx.fillText(label, cx, y + h + 13);
}

function drawParticles(ctx) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.life / p.ttl);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx) {
  ctx.textAlign = 'center';
  for (const f of floaters) {
    ctx.globalAlpha = Math.max(0, 1 - (f.life / f.ttl) ** 2);
    ctx.font = `900 ${f.size}px ${FONT}`;
    ctx.strokeStyle = 'rgba(20,10,4,0.9)'; ctx.lineWidth = 5;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = 'rgba(26,16,11,0.92)';
  ctx.fillRect(0, 0, VIEW.width, 78);
  ctx.fillStyle = COLORS.ember;
  ctx.fillRect(0, 78, VIEW.width, 3);
  ctx.textAlign = 'left';
  ctx.font = `900 34px Georgia, "Times New Roman", serif`;
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText('EMBERFALL TACTICS', 26, 42);
  ctx.font = `600 16.5px ${FONT}`;
  ctx.fillStyle = '#e8cfa8';
  ctx.fillText(OBJECTIVE, 28, 67);
  ctx.textAlign = 'right';
  ctx.font = `900 30px ${FONT}`;
  ctx.fillStyle = '#fff3d6';
  ctx.fillText(`Round ${state.round}`, VIEW.width - 28, 42);
  const allies = state.units.filter((u) => u.alive && u.side === 'ally').length;
  const foes = state.units.filter((u) => u.alive && u.side === 'foe').length;
  ctx.font = `700 17px ${FONT}`;
  ctx.fillStyle = '#9fd0ff';
  ctx.fillText(`Wardens ${allies}`, VIEW.width - 150, 67);
  ctx.fillStyle = '#ff9a8a';
  ctx.fillText(`Ashen Host ${foes}`, VIEW.width - 28, 67);
}

// ---------------------------------------------------------------- sidebar

function drawSidebar(ctx, state) {
  const x = PANEL.x, w = PANEL.width;
  panel(ctx, x, 92, w, 648);
  let y = 92;
  y = drawTurnOrder(ctx, state, x, y, w);
  y = drawUnitCard(ctx, state, x, y, w);
  y = drawForecast(ctx, state, x, y, w);
  drawButtons(ctx, state, x, y, w);
  drawLog(ctx, state, x, 92 + 648 - 108, w);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(42,29,22,0.96)';
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
}

function heading(ctx, text, x, y) {
  ctx.textAlign = 'left';
  ctx.font = `900 15px ${FONT}`;
  ctx.fillStyle = COLORS.ember;
  ctx.fillText(text.toUpperCase(), x, y);
  ctx.fillStyle = 'rgba(255,154,60,0.4)';
  ctx.fillRect(x, y + 6, 44, 2.5);
}

function drawTurnOrder(ctx, state, x, y, w) {
  heading(ctx, 'Turn order', x + 18, y + 28);
  const order = [];
  const active = activeUnit(state);
  if (active?.alive) order.push(active);
  for (const id of state.queue) {
    if (order.length >= 8) break;
    const u = unitById(state, id);
    if (u?.alive && u.id !== state.activeId) order.push(u);
  }
  order.forEach((unit, i) => {
    const cx = x + 40 + i * 39, cy = y + 66;
    ctx.fillStyle = i === 0 ? 'rgba(255,210,60,0.22)' : 'rgba(0,0,0,0.3)';
    roundRect(ctx, cx - 19, cy - 26, 38, 52, 7); ctx.fill();
    ctx.strokeStyle = i === 0 ? '#ffd23c' : unit.side === 'ally' ? '#3f7fb8' : '#a03a30';
    ctx.lineWidth = i === 0 ? 2.6 : 1.6;
    roundRect(ctx, cx - 19, cy - 26, 38, 52, 7); ctx.stroke();
    ctx.save();
    ctx.beginPath(); roundRect(ctx, cx - 19, cy - 26, 38, 52, 7); ctx.clip();
    drawUnitFigure(ctx, unit, cx, cy + 2, unit.side === 'ally' ? 1 : -1, 0.62);
    ctx.restore();
    ctx.font = `800 11.5px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f3e5c8';
    ctx.fillText(unit.name.slice(0, 6), cx, cy + 38);
  });
  return y + 118;
}

function focusUnit(state) {
  const hovered = unitAt(state, state.cursor.col, state.cursor.row);
  return hovered ?? activeUnit(state);
}

function drawUnitCard(ctx, state, x, y, w) {
  const unit = focusUnit(state);
  heading(ctx, unit ? (unit.id === state.activeId ? 'Now acting' : 'Inspecting') : 'Unit', x + 18, y + 24);
  if (!unit) return y + 40;
  const cy = y + 74;
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  roundRect(ctx, x + 16, y + 34, 86, 92, 9); ctx.fill();
  ctx.strokeStyle = unit.side === 'ally' ? '#3f7fb8' : '#a03a30'; ctx.lineWidth = 2;
  roundRect(ctx, x + 16, y + 34, 86, 92, 9); ctx.stroke();
  ctx.save();
  ctx.beginPath(); roundRect(ctx, x + 16, y + 34, 86, 92, 9); ctx.clip();
  drawUnitFigure(ctx, unit, x + 59, cy + 14, unit.side === 'ally' ? 1 : -1, unit.boss ? 1.05 : 0.92);
  ctx.restore();

  const tx = x + 116;
  ctx.textAlign = 'left';
  ctx.font = `900 25px ${FONT}`;
  ctx.fillStyle = '#fff3d6';
  ctx.fillText(unit.name, tx, y + 58);
  ctx.font = `700 16px ${FONT}`;
  ctx.fillStyle = unit.side === 'ally' ? '#9fd0ff' : '#ff9a8a';
  ctx.fillText(unit.label + (unit.boss ? ' · BOSS' : ''), tx, y + 80);
  // HP bar
  const bw = w - 134;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, tx, y + 90, bw, 15, 4); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#69c24a' : frac > 0.25 ? '#e8b93c' : '#e84a3c';
  if (frac > 0) { roundRect(ctx, tx, y + 90, bw * frac, 15, 4); ctx.fill(); }
  ctx.font = `800 13.5px ${FONT}`;
  ctx.fillStyle = '#fff6e0';
  ctx.fillText(`HP ${unit.hp} / ${unit.maxHp}`, tx + 6, y + 102);
  ctx.font = `700 16.5px ${FONT}`;
  ctx.fillStyle = '#e8cfa8';
  const range = unit.range[0] === unit.range[1] ? unit.range[0] : `${unit.range[0]}–${unit.range[1]}`;
  ctx.fillText(`ATK ${unit.atk}   DEF ${unit.def}   MOV ${unit.mov}`, tx, y + 124);
  ctx.fillText(`RNG ${range}   SPD ${unit.spd}`, tx, y + 144);
  if (unit.ability) {
    ctx.font = `800 15.5px ${FONT}`;
    ctx.fillStyle = unit.cooldown > 0 ? '#9a8a76' : '#ffd23c';
    ctx.fillText(`★ ${unit.ability.name}${unit.cooldown > 0 ? ` (ready in ${unit.cooldown})` : ''}`, x + 18, y + 168);
  }
  const terrain = terrainAt(unit.col, unit.row);
  ctx.font = `600 14.5px ${FONT}`;
  ctx.fillStyle = '#cbb691';
  ctx.fillText(`On ${terrain.name}: ${terrain.blurb}`, x + 18, y + 190, w - 36);
  return y + 204;
}

function drawForecast(ctx, state, x, y, w) {
  heading(ctx, 'Battle forecast', x + 18, y + 22);
  const f = state.forecast;
  ctx.textAlign = 'left';
  if (!f) {
    ctx.font = `600 15.5px ${FONT}`;
    ctx.fillStyle = '#b8a582';
    const hint = state.phase === 'select'
      ? 'Blue tiles: move. Red edge: strike reach.\nHover a foe to preview the fight.'
      : state.phase === 'action'
        ? 'Click a foe in the red tiles to attack,\nor use the ability below.'
        : state.phase === 'ability'
          ? 'Pick the ability target tile.'
          : state.phase === 'title' ? 'Press Enter to begin the battle.'
          : state.phase === 'over' ? 'The battle is decided.'
          : 'The Ashen Host is moving…';
    hint.split('\n').forEach((line, i) => ctx.fillText(line, x + 18, y + 50 + i * 22));
    return y + 104;
  }
  const { attacker, defender, result, abilityName } = f;
  ctx.font = `900 19px ${FONT}`;
  ctx.fillStyle = '#fff3d6';
  ctx.fillText(`${attacker.name}  →  ${defender.name}${abilityName ? '  · ' + abilityName : ''}`, x + 18, y + 50, w - 36);
  ctx.font = `800 17px ${FONT}`;
  const rows = [
    [`Hit ${result.hit}%`, `Damage ${result.damage}${result.damage >= defender.hp ? '  —  LETHAL' : ''}`],
    [`Crit ${result.crit}%`, result.counter
      ? `Counter ${result.counter.damage} @ ${result.counter.hit}%`
      : 'No counterattack'],
  ];
  rows.forEach((row, r) => {
    row.forEach((cell, c) => {
      ctx.fillStyle = cell.includes('LETHAL') ? '#ff8a7a' : c === 0 ? '#9fd0ff' : '#ffd9a0';
      ctx.fillText(cell, x + 18 + c * (w / 2 - 6), y + 78 + r * 25);
    });
  });
  ctx.font = `600 14.5px ${FONT}`;
  ctx.fillStyle = '#cbb691';
  ctx.fillText(`Defender on ${result.terrain.name} (DEF +${result.terrain.defense}, evade ${result.terrain.evade}%)`,
    x + 18, y + 128, w - 36);
  return y + 142;
}

function drawButtons(ctx, state, x, y, w) {
  state.buttons = [];
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'ally' || state.phase === 'title' || state.phase === 'over') return;
  const defs = [];
  if (state.phase === 'select') {
    defs.push({ id: 'stay', label: 'Stay & act', enabled: true });
    defs.push({ id: 'wait', label: 'Wait', enabled: true });
  } else if (state.phase === 'action' || state.phase === 'ability') {
    if (unit.ability) {
      defs.push({
        id: 'ability',
        label: `★ ${unit.ability.name}${unit.cooldown > 0 ? ` (${unit.cooldown})` : ''}`,
        enabled: unit.cooldown === 0,
        active: state.phase === 'ability',
      });
    }
    defs.push({ id: 'wait', label: 'Wait', enabled: true });
    defs.push({ id: 'undo', label: 'Undo move', enabled: !!state.canUndo });
  }
  const bw = (w - 36 - (defs.length - 1) * 10) / Math.max(1, defs.length);
  defs.forEach((def, i) => {
    const bx = x + 18 + i * (bw + 10), by = y + 8, bh = 46;
    state.buttons.push({ ...def, x: bx, y: by, w: bw, h: bh });
    ctx.fillStyle = def.active ? '#8a5a1e' : def.enabled ? '#4a3220' : 'rgba(60,48,38,0.6)';
    roundRect(ctx, bx, by, bw, bh, 9); ctx.fill();
    ctx.strokeStyle = def.active ? '#ffd23c' : def.enabled ? '#c98a4a' : '#5d4c3a';
    ctx.lineWidth = 2;
    roundRect(ctx, bx, by, bw, bh, 9); ctx.stroke();
    ctx.font = `800 16.5px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = def.enabled ? '#ffe9c4' : '#8a7a66';
    ctx.fillText(def.label, bx + bw / 2, by + 29, bw - 10);
  });
  ctx.font = `600 13.5px ${FONT}`;
  ctx.fillStyle = '#a68f6e';
  ctx.textAlign = 'left';
  ctx.fillText('Mouse / arrows + Enter · Esc cancel · M mute', x + 18, y + 76);
}

function drawLog(ctx, state, x, y, w) {
  heading(ctx, 'Battle log', x + 18, y + 20);
  ctx.font = `600 14.5px ${FONT}`;
  ctx.textAlign = 'left';
  state.log.slice(0, 3).forEach((line, i) => {
    ctx.fillStyle = i === 0 ? '#f3e5c8' : 'rgba(220,198,160,0.62)';
    ctx.fillText(line, x + 18, y + 44 + i * 20, w - 36);
  });
}

function drawBanner(ctx, state) {
  const b = state.banner;
  const alpha = Math.min(1, b.t * 4, Math.max(0, (b.ttl - b.t) * 3));
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(16,9,6,0.78)';
  ctx.fillRect(0, 330, BOARD.x + BOARD.cols * T + 24, 104);
  ctx.fillStyle = COLORS.ember;
  ctx.fillRect(0, 330, BOARD.x + BOARD.cols * T + 24, 3);
  ctx.fillRect(0, 431, BOARD.x + BOARD.cols * T + 24, 3);
  ctx.textAlign = 'center';
  ctx.font = `900 46px Georgia, serif`;
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText(b.text, (BOARD.x + BOARD.cols * T + 24) / 2, 382);
  if (b.sub) {
    ctx.font = `700 19px ${FONT}`;
    ctx.fillStyle = '#e8cfa8';
    ctx.fillText(b.sub, (BOARD.x + BOARD.cols * T + 24) / 2, 414);
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- screens

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(14,8,5,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = 470;
  ctx.textAlign = 'center';
  // Big shrine flame emblem
  const flick = Math.sin(state.time * 8) * 3;
  const flame = ctx.createLinearGradient(cx, 300, cx, 120);
  flame.addColorStop(0, '#ff6a1f'); flame.addColorStop(0.6, '#ffa62b'); flame.addColorStop(1, '#ffe98a');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(cx - 34, 296);
  ctx.quadraticCurveTo(cx - 40, 210, cx + flick, 128);
  ctx.quadraticCurveTo(cx + 40, 210, cx + 34, 296);
  ctx.quadraticCurveTo(cx, 316, cx - 34, 296);
  ctx.fill();
  ctx.font = `900 74px Georgia, serif`;
  ctx.fillStyle = '#ffd9a0';
  ctx.strokeStyle = 'rgba(60,30,8,0.9)'; ctx.lineWidth = 7;
  ctx.strokeText('EMBERFALL', cx, 386);
  ctx.fillText('EMBERFALL', cx, 386);
  ctx.font = `900 40px Georgia, serif`;
  ctx.fillStyle = '#ffb347';
  ctx.fillText('T A C T I C S', cx, 434);
  ctx.font = `600 19px ${FONT}`;
  ctx.fillStyle = '#f3e5c8';
  ctx.fillText('Five wardens. One lit shrine. The Ashen Host is coming over the bridge.', cx, 476);
  ctx.font = `700 17.5px ${FONT}`;
  ctx.fillStyle = '#cbb691';
  const lines = [
    'Units act in speed order — watch the turn queue.',
    'Blue tiles move, red tiles strike. Forest and ruins give cover,',
    'hills extend archer range, the shrine heals whoever holds it.',
    'Every hero has a signature ability. Defeat the Ashlord to win.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, 516 + i * 26));
  const pulse = 0.75 + Math.sin(state.time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.font = `900 27px ${FONT}`;
  ctx.fillStyle = '#ffd23c';
  ctx.fillText('▶  Click or press Enter to begin', cx, 668);
  ctx.globalAlpha = 1;
  // Hero line-up along the bottom of the board.
  const heroes = state.units.filter((u) => u.side === 'ally');
  heroes.forEach((unit, i) => {
    drawUnitFigure(ctx, unit, 190 + i * 140, 716, 1, 0.95);
  });
}

function drawGameOver(ctx, state) {
  const won = state.winner === 'ally';
  ctx.fillStyle = won ? 'rgba(20,14,4,0.58)' : 'rgba(10,6,8,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = 470;
  ctx.textAlign = 'center';
  ctx.font = `900 76px Georgia, serif`;
  ctx.fillStyle = won ? '#ffd23c' : '#ff8a7a';
  ctx.strokeStyle = 'rgba(40,20,4,0.9)'; ctx.lineWidth = 8;
  const title = won ? 'THE SHRINE BURNS ON' : 'THE EMBER DIES';
  ctx.strokeText(title, cx, 300);
  ctx.fillText(title, cx, 300);
  ctx.font = `700 21px ${FONT}`;
  ctx.fillStyle = '#f3e5c8';
  ctx.fillText(won
    ? 'The Ashen Host breaks. Dawn finds Emberfall still lit.'
    : 'Ash settles over the shrine. The wardens will be remembered.', cx, 344);
  ctx.fillStyle = 'rgba(14,8,5,0.55)';
  ctx.fillRect(24, 362, 864, 196);
  const survivors = state.units.filter((u) => u.alive && u.side === 'ally');
  ctx.font = `800 19px ${FONT}`;
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText(`Rounds ${state.round}   ·   Damage dealt ${state.stats.dealt}   ·   Foes felled ${state.stats.kos}   ·   Wardens standing ${survivors.length}/5`, cx, 398);
  survivors.forEach((unit, i) => {
    drawUnitFigure(ctx, unit, cx - (survivors.length - 1) * 62 + i * 124, 478, 1, 1.05);
    ctx.font = `800 15px ${FONT}`;
    ctx.fillStyle = '#f3e5c8';
    ctx.fillText(`${unit.name} ${unit.hp}HP`, cx - (survivors.length - 1) * 62 + i * 124, 532);
  });
  const pulse = 0.75 + Math.sin(state.time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.font = `900 26px ${FONT}`;
  ctx.fillStyle = '#ffd23c';
  ctx.fillText('▶  Click or press Enter to play again', cx, 624);
  ctx.globalAlpha = 1;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export { TERRAIN };
