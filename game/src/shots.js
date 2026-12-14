// Screenshot scenes behind ?shot=cover|nova|title|victory.
// Each stages a real mid-battle position through the game's own rules —
// same movement flood-fill, ranges and forecasts a player would see —
// so the frame is honest and the same seed always gives the same picture.

import { buildQueue, pushLog, unitById } from './state.js';

function place(state, name, col, row, hp) {
  const unit = state.units.find((u) => u.name === name);
  unit.col = col; unit.row = row; unit.px = col; unit.py = row;
  if (hp !== undefined) unit.hp = hp;
  return unit;
}

/** A battle already joined: wardens across the bridge, host pressing the shrine. */
function stageBattle(state) {
  place(state, 'Pip', 7, 2, 19);
  place(state, 'Bram', 7, 4, 29);
  place(state, 'Sylvi', 4, 1, 24);
  place(state, 'Orin', 5, 5, 17);
  place(state, 'Mira', 4, 6, 26);
  place(state, 'Vex', 9, 2, 15);
  place(state, 'Ghor', 8, 4, 31);
  place(state, 'Sable', 10, 5, 22);
  place(state, 'Morvain', 9, 3, 21);
  place(state, 'Ugg', 8, 6, 36);
  place(state, 'Ashlord', 11, 4, 46);
  state.round = 3;
  state.stats = { dealt: 47, taken: 26, kos: 0 };
  state.log = [];
  pushLog(state, 'Sylvi hits Vex for 9 from the hill.');
  pushLog(state, 'Ghor lumbers onto the bridge.');
  pushLog(state, 'Bram holds the crossing — your move.');
  buildQueue(state);
}

export function stageShot(name, state, api) {
  state.time = 12.4;
  if (name === 'title') {
    state.phase = 'title';
    return;
  }
  stageBattle(state);
  if (name === 'victory') {
    for (const unit of state.units) {
      if (unit.side === 'foe') { unit.alive = false; unit.hp = 0; unit.fade = 0; }
    }
    place(state, 'Bram', 8, 4, 21);
    place(state, 'Pip', 9, 3, 12);
    place(state, 'Orin', 7, 5, 17);
    state.round = 7;
    state.stats = { dealt: 186, taken: 74, kos: 6 };
    state.winner = 'ally';
    state.phase = 'over';
    state.activeId = null;
    return;
  }
  if (name === 'nova') {
    const orin = place(state, 'Orin', 7, 5, 17);
    state.activeId = orin.id;
    state.queue = [orin.id, ...state.queue.filter((id) => id !== orin.id)];
    api.beginAllyTurn(orin);
    api.enterAction(orin);
    api.enterAbility(orin);
    state.cursor = { col: 8, row: 4 };
    api.updateForecast();
    pushLog(state, 'Orin gathers the ember nova…');
    return;
  }
  // cover: Bram on the bridge, move range shown, forecast against Ghor.
  const bram = unitById(state, state.units.find((u) => u.name === 'Bram').id);
  state.activeId = bram.id;
  state.queue = [bram.id, ...state.queue.filter((id) => id !== bram.id)];
  api.beginAllyTurn(bram);
  state.cursor = { col: 8, row: 4 };
  api.updateForecast();
}
