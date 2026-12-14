// Enemy AI: each foe weighs every tile it can reach and every target it can strike,
// then picks the move with the best expected damage, kill bonus and safety.

import { forecast, manhattan, reachableTiles, targetsFrom } from './rules.js';
import { terrainAt } from './state.js';

/**
 * Plan one enemy turn. Returns {path, dest, targetId|null}:
 * move along path to dest, then attack targetId if set.
 */
export function planEnemyTurn(state, unit) {
  const tiles = reachableTiles(state, unit);
  let best = null;

  for (const node of tiles.values()) {
    const terrain = terrainAt(node.col, node.row);
    const cover = terrain.defense * 1.6 + terrain.evade * 0.06;
    const targets = targetsFrom(state, unit, node.col, node.row, 'ally');
    for (const target of targets) {
      const f = forecast(state, unit, target, node.col, node.row);
      const expected = f.damage * f.hit / 100;
      const killBonus = f.damage >= target.hp ? 26 : 0;
      const focusBonus = (1 - target.hp / target.maxHp) * 7;
      const counterRisk = f.counter ? f.counter.damage * f.counter.hit / 100 * 0.55 : 0;
      const score = expected * 2.2 + killBonus + focusBonus + cover - counterRisk
        + (target.healer ? 5 : 0);
      if (!best || score > best.score) {
        best = { score, path: node.path, dest: { col: node.col, row: node.row }, targetId: target.id };
      }
    }
  }
  if (best) return best;

  // No one in reach: advance toward the nearest ally, preferring cover on the way.
  const allies = state.units.filter((u) => u.alive && u.side === 'ally');
  let bestAdvance = null;
  for (const node of tiles.values()) {
    const nearest = Math.min(...allies.map((a) => manhattan(node, a)));
    const terrain = terrainAt(node.col, node.row);
    const score = -nearest * 3 + terrain.defense * 1.4 + terrain.evade * 0.05
      - (unit.boss && state.round < 2 ? node.cost * 2 : 0);
    if (!bestAdvance || score > bestAdvance.score) {
      bestAdvance = { score, path: node.path, dest: { col: node.col, row: node.row }, targetId: null };
    }
  }
  return bestAdvance ?? { path: [{ col: unit.col, row: unit.row }], dest: { col: unit.col, row: unit.row }, targetId: null };
}
