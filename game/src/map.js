// The battlefield: one hand-built map, the Shrine of the Last Ember.
// A meltwater river splits the field; the stone bridge and the northern ford of hills
// are the two crossings, cinderwoods guard the flanks and the shrine heals its holder.

export const MAP_ROWS = [
  '..F....W..F.',
  '.F..H..W.H..',
  '....F..W..R.',
  '..R....B....',
  '.F...S.B..F.',
  '....F..W....',
  '..H....W.RF.',
  '.F...F.W..H.',
  '....F..W..F.',
];

// Starting roster: [class, name, col, row]. Emberwardens west, Ashen Host east.
export const ROSTER = [
  ['scout', 'Pip', 1, 3, 'ally'],
  ['knight', 'Bram', 2, 4, 'ally'],
  ['archer', 'Sylvi', 1, 5, 'ally'],
  ['mage', 'Orin', 0, 4, 'ally'],
  ['cleric', 'Mira', 1, 6, 'ally'],
  ['wraith', 'Vex', 9, 2, 'foe'],
  ['brute', 'Ghor', 9, 4, 'foe'],
  ['husk', 'Sable', 10, 5, 'foe'],
  ['hexer', 'Morvain', 10, 3, 'foe'],
  ['brute', 'Ugg', 9, 6, 'foe'],
  ['ashlord', 'Ashlord', 11, 4, 'foe'],
];

export const OBJECTIVE = 'Defeat the Ashen Host — keep the shrine lit.';
