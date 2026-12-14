// Game state: units, the initiative queue and the seeded random source.
import { BOARD, CLASSES, TERRAIN } from './config.js';
import { MAP_ROWS, ROSTER } from './map.js';

let nextId = 1;

export function makeUnit(cls, name, col, row, side) {
  const base = CLASSES[cls];
  return {
    id: nextId++, cls, name, side, col, row,
    label: base.label, maxHp: base.hp, hp: base.hp,
    atk: base.atk, def: base.def, mov: base.mov, range: base.range, spd: base.spd,
    healer: !!base.healer, boss: !!base.boss,
    ability: base.ability ?? null, cooldown: 0, stunned: false, alive: true,
    px: col, py: row, flash: 0, lungeX: 0, lungeY: 0, fade: 1,
  };
}

export function terrainAt(col, row) {
  if (col < 0 || row < 0 || col >= BOARD.cols || row >= BOARD.rows) return null;
  return TERRAIN[MAP_ROWS[row][col]];
}

export function terrainChar(col, row) {
  return MAP_ROWS[row][col];
}

/** Deterministic RNG so screenshot scenes and replays are stable. */
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function newGame(seed = 1) {
  nextId = 1;
  const units = ROSTER.map(([cls, name, col, row, side]) => makeUnit(cls, name, col, row, side));
  const state = {
    units, round: 1, queue: [], activeId: null,
    phase: 'title', // title | select | move | target | ability | anim | over
    cursor: { col: 2, row: 4 }, hover: null,
    moveTiles: new Map(), attackTiles: [], forecast: null,
    pendingAbility: false, banner: null, log: [], shake: 0,
    rng: makeRng(seed), seed, winner: null, stats: { dealt: 0, taken: 0, kos: 0 },
    time: 0, muted: false,
  };
  buildQueue(state);
  return state;
}

/** Initiative: fastest first; allies win ties. The queue is the visible turn order. */
export function buildQueue(state) {
  state.queue = state.units
    .filter((u) => u.alive)
    .sort((a, b) => b.spd - a.spd || (a.side === b.side ? a.id - b.id : a.side === 'ally' ? -1 : 1))
    .map((u) => u.id);
}

export function unitById(state, id) {
  return state.units.find((u) => u.id === id) ?? null;
}

export function activeUnit(state) {
  return unitById(state, state.activeId);
}

export function unitAt(state, col, row) {
  return state.units.find((u) => u.alive && u.col === col && u.row === row) ?? null;
}

export function sideAlive(state, side) {
  return state.units.some((u) => u.alive && u.side === side);
}

export function pushLog(state, text) {
  state.log.unshift(text);
  if (state.log.length > 5) state.log.pop();
}
