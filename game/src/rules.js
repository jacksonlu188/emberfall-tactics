// Tactics rules: movement flood-fill, attack ranges, combat forecasts and resolution.
import { BOARD } from './config.js';
import { terrainAt, unitAt } from './state.js';

export const key = (col, row) => col + ',' + row;
export const manhattan = (a, b) => Math.abs(a.col - b.col) + Math.abs(a.row - b.row);

/**
 * Tiles `unit` can reach this turn: Dijkstra over terrain move costs.
 * Enemies block passage entirely; allies can be passed but not stopped on.
 * Returns a Map of "col,row" -> {col,row,cost,path:[{col,row}...]}.
 */
export function reachableTiles(state, unit) {
  const start = { col: unit.col, row: unit.row };
  const best = new Map([[key(start.col, start.row), { ...start, cost: 0, path: [start] }]]);
  const frontier = [best.get(key(start.col, start.row))];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const col = cur.col + dc, row = cur.row + dr;
      if (col < 0 || row < 0 || col >= BOARD.cols || row >= BOARD.rows) continue;
      const terrain = terrainAt(col, row);
      if (!terrain.passable) continue;
      const occupant = unitAt(state, col, row);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + terrain.moveCost;
      if (cost > unit.mov) continue;
      const k = key(col, row);
      if (best.has(k) && best.get(k).cost <= cost) continue;
      const node = { col, row, cost, path: [...cur.path, { col, row }] };
      best.set(k, node);
      frontier.push(node);
    }
  }
  for (const [k, node] of best) {
    const occupant = unitAt(state, node.col, node.row);
    if (occupant && occupant.id !== unit.id) best.delete(k);
  }
  return best;
}

/** Effective [min,max] attack range from a tile, counting hill range bonus for ranged units. */
export function rangeFrom(unit, col, row) {
  const bonus = unit.range[1] > 1 ? terrainAt(col, row).rangeBonus : 0;
  return [unit.range[0], unit.range[1] + bonus];
}

/** Every tile `unit` could strike standing on (col,row). */
export function attackTilesFrom(unit, col, row) {
  const [min, max] = rangeFrom(unit, col, row);
  const tiles = [];
  for (let c = 0; c < BOARD.cols; c++) {
    for (let r = 0; r < BOARD.rows; r++) {
      const d = Math.abs(c - col) + Math.abs(r - row);
      if (d >= min && d <= max) tiles.push({ col: c, row: r });
    }
  }
  return tiles;
}

/** Enemies (or allies, for a healer) `unit` could target from (col,row). */
export function targetsFrom(state, unit, col, row, wantSide) {
  const [min, max] = rangeFrom(unit, col, row);
  return state.units.filter((u) => {
    if (!u.alive || u.id === unit.id || u.side !== wantSide) return false;
    const d = Math.abs(u.col - col) + Math.abs(u.row - row);
    return d >= min && d <= max;
  });
}

/**
 * Combat forecast shown before committing: hit chance, damage, crit chance and the
 * counterattack the defender would answer with. Terrain and speed both matter.
 */
export function forecast(state, attacker, defender, fromCol = attacker.col, fromRow = attacker.row) {
  const defTerrain = terrainAt(defender.col, defender.row);
  const hit = clamp(92 - defTerrain.evade - (defender.spd - attacker.spd) * 2, 55, 100);
  const damage = Math.max(1, attacker.atk - defender.def - defTerrain.defense);
  const crit = clamp(8 + (attacker.spd - defender.spd), 3, 25);
  let counter = null;
  const [cMin, cMax] = rangeFrom(defender, defender.col, defender.row);
  const dist = Math.abs(defender.col - fromCol) + Math.abs(defender.row - fromRow);
  if (dist >= cMin && dist <= cMax && !defender.stunned) {
    const atkTerrain = terrainAt(fromCol, fromRow);
    counter = {
      hit: clamp(92 - atkTerrain.evade - (attacker.spd - defender.spd) * 2, 55, 100),
      damage: Math.max(1, defender.atk - attacker.def - atkTerrain.defense),
    };
  }
  return { hit, damage, crit, counter, terrain: defTerrain };
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/** Roll one strike. Returns {hit, crit, damage, killed, missReason}. */
export function rollStrike(state, attacker, defender, damageScale = 1) {
  const f = forecast(state, attacker, defender);
  if (state.rng() * 100 >= f.hit) {
    const reason = f.terrain.evade >= 15 ? 'the cinderwood cover'
      : f.terrain.evade > 0 ? 'the broken ground' : `${defender.name}'s speed`;
    return { hit: false, crit: false, damage: 0, killed: false, missReason: reason };
  }
  const crit = state.rng() * 100 < f.crit;
  const damage = Math.max(1, Math.round(f.damage * damageScale * (crit ? 1.6 : 1)));
  defender.hp -= damage;
  defender.flash = 1;
  const killed = defender.hp <= 0;
  if (killed) { defender.hp = 0; defender.alive = false; }
  return { hit: true, crit, damage, killed, missReason: null };
}
