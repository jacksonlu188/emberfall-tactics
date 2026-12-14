// Emberfall Tactics: turn flow, combat resolution and abilities.
// Units act one at a time in initiative order; allies are player-controlled,
// the Ashen Host is driven by ai.js. Every action resolves through animations
// so the player always sees why a strike hit, missed or killed.

import { BOARD } from './config.js';
import { activeUnit, buildQueue, newGame, pushLog, sideAlive, terrainAt, unitAt, unitById } from './state.js';
import { attackTilesFrom, forecast, key, reachableTiles, rollStrike, targetsFrom } from './rules.js';
import { planEnemyTurn } from './ai.js';
import { animate, animating, burst, easeInOut, embers, floatText, updateEffects, wait } from './effects.js';
import { drawScene } from './render.js';
import { tileCenter } from './sprites.js';
import { attachInput } from './input.js';
import { setMuted, sfx } from './sound.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7) || 7;
let state = newGame(seed);
state.buttons = [];

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(innerWidth / 1280, innerHeight / 800);
  canvas.style.width = `${1280 * scale}px`;
  canvas.style.height = `${800 * scale}px`;
}
addEventListener('resize', fitCanvas);
fitCanvas();

// ---------------------------------------------------------------- turn flow

export function startBattle() {
  state.phase = 'anim';
  state.banner = { text: 'Round 1', sub: 'Pip the Gale Scout moves first — speed decides the order.', t: 0, ttl: 1.7 };
  pushLog(state, 'The Ashen Host crosses the meltwater!');
  sfx.turn();
  wait(1.15, () => nextTurn());
}

function nextTurn() {
  if (checkEnd()) return;
  let unit = null;
  while (!unit) {
    if (!state.queue.length) {
      state.round += 1;
      buildQueue(state);
      state.banner = { text: `Round ${state.round}`, sub: '', t: 0, ttl: 1.25 };
      sfx.turn();
    }
    const id = state.queue.shift();
    const candidate = unitById(state, id);
    if (candidate?.alive) unit = candidate;
  }
  state.activeId = unit.id;
  state.cursor = { col: unit.col, row: unit.row };
  state.forecast = null;
  state.pendingAbility = false;
  state.canUndo = false;
  if (unit.cooldown > 0) unit.cooldown -= 1;

  const terrain = terrainAt(unit.col, unit.row);
  if (terrain.heal && unit.hp < unit.maxHp) {
    const healed = Math.min(terrain.heal, unit.maxHp - unit.hp);
    unit.hp += healed;
    const c = tileCenter(unit.col, unit.row);
    floatText(c.x, c.y - 34, `+${healed}`, '#7dd87d', 24);
    embers(c.x, c.y, 10);
    pushLog(state, `${unit.name} rests at the shrine (+${healed} HP).`);
  }

  if (unit.stunned) {
    unit.stunned = false;
    pushLog(state, `${unit.name} is stunned and loses the turn!`);
    const c = tileCenter(unit.col, unit.row);
    floatText(c.x, c.y - 40, 'STUNNED', '#ffe98a', 24);
    state.phase = 'anim';
    wait(0.85, () => nextTurn());
    return;
  }

  if (unit.side === 'ally') beginAllyTurn(unit);
  else runEnemyTurn(unit);
}

export function beginAllyTurn(unit) {
  state.phase = 'select';
  state.moveTiles = reachableTiles(state, unit);
  state.threatTiles = threatTiles(unit);
  state.attackTiles = [];
  state.targetTiles = [];
  state.aoeTiles = null;
  state.hoverPath = null;
  updateForecast();
}

/** Every tile the unit could strike after any legal move — the red edge on the board. */
function threatTiles(unit) {
  const seen = new Map();
  for (const node of state.moveTiles.values()) {
    for (const t of attackTilesFrom(unit, node.col, node.row)) seen.set(key(t.col, t.row), t);
  }
  return [...seen.values()];
}

function enterAction(unit) {
  state.phase = 'action';
  state.moveTiles = new Map();
  state.threatTiles = [];
  state.hoverPath = null;
  state.attackTiles = attackTilesFrom(unit, unit.col, unit.row);
  state.targetTiles = targetsFrom(state, unit, unit.col, unit.row, 'foe');
  state.aoeTiles = null;
  updateForecast();
}

function enterAbility(unit) {
  if (!unit.ability || unit.cooldown > 0) return;
  state.phase = 'ability';
  state.pendingAbility = true;
  state.attackTiles = attackTilesFrom(unit, unit.col, unit.row);
  state.targetTiles = unit.healer
    ? targetsFrom(state, unit, unit.col, unit.row, 'ally')
    : targetsFrom(state, unit, unit.col, unit.row, 'foe');
  sfx.select();
  updateForecast();
}

function checkEnd() {
  if (!sideAlive(state, 'foe')) return finish('ally');
  if (!sideAlive(state, 'ally')) return finish('foe');
  return false;
}

function finish(winner) {
  state.winner = winner;
  state.phase = 'over';
  state.banner = null;
  if (winner === 'ally') sfx.victory(); else sfx.defeat();
  return true;
}

// ---------------------------------------------------------------- movement

function animateMove(unit, path, done) {
  if (!path || path.length < 2) { done(); return; }
  sfx.move();
  let step = 1;
  const walk = () => {
    if (step >= path.length) { unit.px = unit.col; unit.py = unit.row; done(); return; }
    const from = path[step - 1], to = path[step];
    sfx.step();
    animate(0.16, (p) => {
      unit.px = from.col + (to.col - from.col) * p;
      unit.py = from.row + (to.row - from.row) * p;
    }, () => { step += 1; walk(); });
  };
  walk();
}

function moveUnitTo(unit, node, done) {
  const path = node.path;
  unit.col = node.col; unit.row = node.row;
  animateMove(unit, path, done);
}

// ---------------------------------------------------------------- combat

function strikeFx(attacker, defender, result) {
  const c = tileCenter(defender.col, defender.row);
  if (!result.hit) {
    floatText(c.x, c.y - 42, 'MISS', '#cfd8e3', 25);
    pushLog(state, `${attacker.name} misses ${defender.name} — ${result.missReason}.`);
    sfx.miss();
    return;
  }
  burst(c.x, c.y - 8, result.crit ? '#ffd23c' : '#ff9a5e', result.crit ? 30 : 18, result.crit ? 190 : 140);
  floatText(c.x, c.y - 44, result.crit ? `${result.damage} CRIT!` : `${result.damage}`,
    result.crit ? '#ffd23c' : '#ffffff', result.crit ? 32 : 27);
  state.shake = result.crit ? 7 : 3.5;
  if (result.crit) sfx.crit(); else sfx.hit();
  pushLog(state, `${attacker.name} hits ${defender.name} for ${result.damage}${result.crit ? ' (critical!)' : ''}.`);
  if (attacker.side === 'ally') state.stats.dealt += result.damage;
  else state.stats.taken += result.damage;
  if (result.killed) {
    if (defender.side === 'foe') state.stats.kos += 1;
    pushLog(state, defender.boss ? 'The Ashlord falls! The host breaks!' : `${defender.name} is felled!`);
    sfx.death();
    burst(c.x, c.y - 10, '#b8a898', 34, 170);
    animate(0.7, (p) => { defender.fade = 1 - p; }, () => { defender.fade = 0; });
  }
}

/** Lunge (melee) or loose a projectile trail (ranged), then resolve the strike. */
function performStrike(attacker, defender, done, damageScale = 1) {
  const ranged = Math.abs(attacker.col - defender.col) + Math.abs(attacker.row - defender.row) > 1;
  const dir = Math.sign(defender.col - attacker.col) || (attacker.side === 'ally' ? 1 : -1);
  sfx.swing();
  if (ranged) {
    const from = tileCenter(attacker.col, attacker.row);
    const to = tileCenter(defender.col, defender.row);
    animate(0.34, (p) => {
      const x = from.x + (to.x - from.x) * p;
      const y = from.y - 18 + (to.y - 18 - (from.y - 18)) * p - Math.sin(p * Math.PI) * 42;
      burst(x, y, '#ffd9a0', 2, 26);
    }, () => {
      strikeFx(attacker, defender, rollStrike(state, attacker, defender, damageScale));
      wait(0.42, done);
    });
  } else {
    animate(0.16, (p) => { attacker.lungeX = dir * 17 * easeInOut(p); }, () => {
      strikeFx(attacker, defender, rollStrike(state, attacker, defender, damageScale));
      animate(0.24, (p) => { attacker.lungeX = dir * 17 * (1 - easeInOut(p)); }, () => {
        attacker.lungeX = 0;
        wait(0.3, done);
      });
    });
  }
}

/** Full attack exchange: strike, then counterattack if the defender survives in range. */
function performAttack(attacker, defender, done, opts = {}) {
  state.phase = 'anim';
  state.forecast = null;
  const afterStrike = () => {
    if (checkEnd()) return;
    const f = forecast(state, attacker, defender);
    const canCounter = defender.alive && !opts.noCounter && f.counter && !defender.stunned;
    if (!canCounter) { done(); return; }
    wait(0.22, () => performStrike(defender, attacker, () => {
      if (!checkEnd()) done();
    }));
  };
  if (opts.strikes === 2) {
    performStrike(attacker, defender, () => {
      if (!defender.alive) { if (!checkEnd()) done(); return; }
      performStrike(attacker, defender, afterStrike, 0.7);
    }, 0.7);
  } else {
    performStrike(attacker, defender, afterStrike, opts.damageScale ?? 1);
  }
}

// ---------------------------------------------------------------- abilities

function performAbility(unit, tile) {
  state.phase = 'anim';
  state.forecast = null;
  unit.cooldown = unit.ability.cooldown;
  const target = unitAt(state, tile.col, tile.row);
  const done = () => { if (!checkEnd()) nextTurn(); };

  switch (unit.cls) {
    case 'knight': // Shield Bash: damage + stun, no counter.
      pushLog(state, `${unit.name} uses Shield Bash on ${target.name}!`);
      performAttack(unit, target, () => {
        if (target.alive) {
          target.stunned = true;
          const c = tileCenter(target.col, target.row);
          floatText(c.x, c.y - 62, 'STUNNED', '#ffe98a', 24);
        }
        done();
      }, { noCounter: true });
      break;
    case 'scout': // Twin Fangs: two strikes.
      pushLog(state, `${unit.name} uses Twin Fangs on ${target.name}!`);
      performAttack(unit, target, done, { strikes: 2 });
      break;
    case 'cleric': { // Kindle: heal an ally.
      const healed = Math.min(14, target.maxHp - target.hp);
      target.hp += healed;
      const c = tileCenter(target.col, target.row);
      embers(c.x, c.y - 6, 22);
      floatText(c.x, c.y - 46, `+${healed}`, '#7dd87d', 28);
      pushLog(state, `${unit.name} kindles ${target.name} back to ${target.hp} HP.`);
      sfx.heal();
      wait(0.75, done);
      break;
    }
    case 'archer': case 'mage': { // Volley / Nova: splash around the target tile.
      const name = unit.ability.name;
      pushLog(state, `${unit.name} unleashes ${name}!`);
      sfx.nova();
      state.shake = 6;
      const centre = tileCenter(tile.col, tile.row);
      burst(centre.x, centre.y - 10, '#ffb347', 46, 230);
      burst(centre.x, centre.y - 10, '#ff6a1f', 30, 160);
      const victims = state.units.filter((u) => u.alive && u.side === 'foe'
        && Math.abs(u.col - tile.col) + Math.abs(u.row - tile.row) <= 1);
      let i = 0;
      const hitNext = () => {
        if (i >= victims.length) { wait(0.4, done); return; }
        const victim = victims[i++];
        strikeFx(unit, victim, rollStrike(state, unit, victim, unit.cls === 'archer' && victim !== target ? 0.7 : 1));
        wait(0.34, hitNext);
      };
      wait(0.3, hitNext);
      break;
    }
    default:
      done();
  }
}

// ---------------------------------------------------------------- enemy turn

function runEnemyTurn(unit) {
  state.phase = 'anim';
  const plan = planEnemyTurn(state, unit);
  wait(0.42, () => {
    const node = { col: plan.dest.col, row: plan.dest.row, path: plan.path };
    moveUnitTo(unit, node, () => {
      const target = plan.targetId ? unitById(state, plan.targetId) : null;
      if (target?.alive) {
        performAttack(unit, target, () => nextTurn());
      } else {
        pushLog(state, `${unit.name} advances.`);
        wait(0.3, () => nextTurn());
      }
    });
  });
}

// ---------------------------------------------------------------- input

function updateForecast() {
  const unit = activeUnit(state);
  state.forecast = null;
  state.aoeTiles = null;
  if (!unit || unit.side !== 'ally') return;
  const { col, row } = state.cursor;
  const hovered = unitAt(state, col, row);

  if (state.phase === 'select') {
    state.hoverPath = state.moveTiles.get(key(col, row))?.path ?? null;
    if (hovered?.side === 'foe') {
      const targets = targetsFrom(state, unit, unit.col, unit.row, 'foe');
      if (targets.includes(hovered)) {
        state.forecast = { attacker: unit, defender: hovered, result: forecast(state, unit, hovered) };
      }
    }
  } else if (state.phase === 'action') {
    if (hovered?.side === 'foe' && state.targetTiles.includes(hovered)) {
      state.forecast = { attacker: unit, defender: hovered, result: forecast(state, unit, hovered) };
    }
  } else if (state.phase === 'ability') {
    const inRange = state.attackTiles.some((t) => t.col === col && t.row === row);
    if (!inRange) return;
    if (unit.cls === 'mage' || unit.cls === 'archer') {
      state.aoeTiles = [{ col, row }, { col: col + 1, row }, { col: col - 1, row },
        { col, row: row + 1 }, { col, row: row - 1 }]
        .filter((t) => t.col >= 0 && t.row >= 0 && t.col < BOARD.cols && t.row < BOARD.rows);
    }
    if (hovered && state.targetTiles.includes(hovered) && !unit.healer) {
      state.forecast = {
        attacker: unit, defender: hovered,
        result: forecast(state, unit, hovered), abilityName: unit.ability.name,
      };
    }
  }
}

function onTile(col, row) {
  if (state.phase === 'title') { startBattle(); return; }
  if (state.phase === 'over') { restart(); return; }
  if (animating() || state.phase === 'anim') return;
  if (col < 0 || row < 0) return;
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'ally') return;
  state.cursor = { col, row };
  const clicked = unitAt(state, col, row);

  if (state.phase === 'select') {
    if (clicked?.side === 'foe' && targetsFrom(state, unit, unit.col, unit.row, 'foe').includes(clicked)) {
      performAttack(unit, clicked, () => nextTurn());
      return;
    }
    const node = state.moveTiles.get(key(col, row));
    if (node) {
      state.phase = 'anim';
      state.canUndo = true;
      state.undoFrom = { col: unit.col, row: unit.row };
      moveUnitTo(unit, node, () => enterAction(unit));
    }
    return;
  }

  if (state.phase === 'action') {
    if (clicked?.side === 'foe' && state.targetTiles.includes(clicked)) {
      performAttack(unit, clicked, () => nextTurn());
    }
    return;
  }

  if (state.phase === 'ability') {
    const inRange = state.attackTiles.some((t) => t.col === col && t.row === row);
    if (!inRange) return;
    if (unit.cls === 'mage' || unit.cls === 'archer') { performAbility(unit, { col, row }); return; }
    if (clicked && state.targetTiles.includes(clicked)) performAbility(unit, { col, row });
  }
}

function onButton(id) {
  const unit = activeUnit(state);
  if (!unit || animating()) return;
  sfx.select();
  if (id === 'stay') enterAction(unit);
  else if (id === 'wait') {
    pushLog(state, `${unit.name} holds position.`);
    state.phase = 'anim';
    wait(0.3, () => nextTurn());
  } else if (id === 'ability') {
    if (state.phase === 'ability') enterAction(unit);
    else enterAbility(unit);
  } else if (id === 'undo' && state.canUndo) {
    unit.col = state.undoFrom.col; unit.row = state.undoFrom.row;
    unit.px = unit.col; unit.py = unit.row;
    state.canUndo = false;
    beginAllyTurn(unit);
  }
}

function onKey(action) {
  if (action === 'mute') {
    state.muted = !state.muted;
    setMuted(state.muted);
    pushLog(state, state.muted ? 'Sound off.' : 'Sound on.');
    return;
  }
  if (state.phase === 'title' && action === 'confirm') { startBattle(); return; }
  if (state.phase === 'over' && action === 'confirm') { restart(); return; }
  if (animating() || state.phase === 'anim') return;
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'ally') return;
  const { col, row } = state.cursor;
  if (action === 'left') state.cursor.col = Math.max(0, col - 1);
  else if (action === 'right') state.cursor.col = Math.min(BOARD.cols - 1, col + 1);
  else if (action === 'up') state.cursor.row = Math.max(0, row - 1);
  else if (action === 'down') state.cursor.row = Math.min(BOARD.rows - 1, row + 1);
  else if (action === 'confirm') { onTile(col, row); return; }
  else if (action === 'cancel') {
    if (state.phase === 'ability') enterAction(unit);
    else if (state.phase === 'action' && state.canUndo) onButton('undo');
    return;
  } else if (action === 'ability') {
    if (state.phase === 'select') enterAction(unit);
    if (state.phase === 'action') enterAbility(unit);
    return;
  } else if (action === 'wait') { onButton('wait'); return; }
  updateForecast();
}

function restart() {
  const muted = state.muted;
  state = newGame(seed + Math.floor(Math.random() * 100000));
  state.muted = muted;
  state.buttons = [];
  startBattle();
}

attachInput(canvas, {
  onTile,
  onHover: (col, row) => {
    if (state.phase === 'title' || state.phase === 'over') return;
    if (state.cursor.col !== col || state.cursor.row !== row) {
      state.cursor = { col, row };
      updateForecast();
    }
  },
  onButton,
  onKey,
  buttons: () => state.buttons ?? [],
});

// Screenshot scenes stage a deterministic frame through the same rules.
const shot = params.get('shot');
if (shot) {
  stageShot(shot, state, { beginAllyTurn, enterAction, enterAbility, updateForecast });
}

// ---------------------------------------------------------------- main loop

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  if (state.banner) {
    state.banner.t += dt;
    if (state.banner.t > state.banner.ttl) state.banner = null;
  }
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);
  for (const unit of state.units) {
    if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - dt * 3.2);
  }
  updateEffects(dt);
  // Ambient shrine embers.
  if (Math.random() < 0.35) {
    const c = tileCenter(5, 4);
    embers(c.x, c.y - 12, 1);
  }
  ctx.setTransform(canvas.width / 1280, 0, 0, canvas.height / 800, 0, 0);
  drawScene(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
