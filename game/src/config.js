// Emberfall Tactics: shared constants, terrain table and unit classes.
// The Emberwardens defend the last lit shrine of Emberfall from the Ashen Host.

export const VIEW = { width: 1280, height: 800 };
export const BOARD = { cols: 12, rows: 9, tile: 72, x: 24, y: 92 };
export const PANEL = { x: 912, width: 344 };

export const TERRAIN = {
  '.': { name: 'Embergrass', moveCost: 1, defense: 0, evade: 0, rangeBonus: 0, passable: true,
         blurb: 'Open ground. No cover.' },
  F: { name: 'Cinderwood', moveCost: 2, defense: 2, evade: 15, rangeBonus: 0, passable: true,
         blurb: '+2 defense, attackers -15% hit. Costs 2 to enter.' },
  H: { name: 'Ashen Hill', moveCost: 2, defense: 1, evade: 5, rangeBonus: 1, passable: true,
         blurb: '+1 defense, +1 attack range. Costs 2 to enter.' },
  W: { name: 'Meltwater', moveCost: 99, defense: 0, evade: 0, rangeBonus: 0, passable: false,
         blurb: 'Impassable. Cross at the bridge.' },
  B: { name: 'Stone Bridge', moveCost: 1, defense: 0, evade: 0, rangeBonus: 0, passable: true,
         blurb: 'The only way over the meltwater.' },
  S: { name: 'Ember Shrine', moveCost: 1, defense: 1, evade: 0, rangeBonus: 0, passable: true, heal: 6,
         blurb: '+1 defense. Restores 6 HP at turn start.' },
  R: { name: 'Ruined Wall', moveCost: 2, defense: 3, evade: 10, rangeBonus: 0, passable: true,
         blurb: '+3 defense, attackers -10% hit. Costs 2 to enter.' },
};

// Unit classes. range is [min, max] in tiles (Manhattan). ability is the special move on key 2.
export const CLASSES = {
  knight: { label: 'Ember Knight', hp: 40, atk: 11, def: 4, mov: 4, range: [1, 1], spd: 5,
            ability: { name: 'Shield Bash', cooldown: 3, blurb: 'Strike and stun: the target skips its next turn.' } },
  archer: { label: 'Sky Archer', hp: 25, atk: 11, def: 2, mov: 4, range: [2, 3], spd: 7,
            ability: { name: 'Ember Volley', cooldown: 3, blurb: 'Rain arrows on a tile and every enemy beside it.' } },
  mage:   { label: 'Pyre Mage', hp: 24, atk: 12, def: 1, mov: 3, range: [1, 2], spd: 6,
            ability: { name: 'Ember Nova', cooldown: 3, blurb: 'Blast a tile and all four neighbours.' } },
  cleric: { label: 'Dawn Cleric', hp: 26, atk: 6, def: 2, mov: 4, range: [1, 2], spd: 6, healer: true,
            ability: { name: 'Kindle', cooldown: 2, blurb: 'Restore 14 HP to an ally in range.' } },
  scout:  { label: 'Gale Scout', hp: 30, atk: 10, def: 2, mov: 6, range: [1, 1], spd: 9,
            ability: { name: 'Twin Fangs', cooldown: 2, blurb: 'Strike twice at 70% damage each.' } },
  brute:  { label: 'Ash Brute', hp: 34, atk: 11, def: 3, mov: 3, range: [1, 1], spd: 4 },
  husk:   { label: 'Husk Archer', hp: 22, atk: 9, def: 1, mov: 4, range: [2, 3], spd: 6 },
  hexer:  { label: 'Cinder Hexer', hp: 21, atk: 10, def: 1, mov: 3, range: [1, 2], spd: 5 },
  wraith: { label: 'Pale Wraith', hp: 22, atk: 10, def: 2, mov: 5, range: [1, 1], spd: 8 },
  ashlord:{ label: 'The Ashlord', hp: 46, atk: 12, def: 4, mov: 3, range: [1, 2], spd: 5, boss: true },
};

export const COLORS = {
  ink: '#1c1410', parchment: '#f3e5c8', panel: '#2a1d16', panelEdge: '#6b4a2f',
  ember: '#ff9a3c', emberBright: '#ffd23c', ally: '#3fa7ff', allyDark: '#1d5fa8',
  foe: '#ff5a4e', foeDark: '#8f2318', good: '#7dd87d', bad: '#ff6b5e',
  moveTile: 'rgba(63,167,255,0.25)', attackTile: 'rgba(255,90,78,0.34)',
  healTile: 'rgba(125,216,125,0.40)', cursor: '#ffe9a8',
};
