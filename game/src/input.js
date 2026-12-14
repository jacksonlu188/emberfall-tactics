// Input: mouse and keyboard translated into tile, button and action callbacks.
// The canvas is a fixed 1280x800 stage scaled by CSS, so pointer coordinates
// are mapped back into stage space before hit-testing.

import { BOARD } from './config.js';

export function attachInput(canvas, handlers) {
  const toStage = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * 1280 / rect.width,
      y: (event.clientY - rect.top) * 800 / rect.height,
    };
  };
  const toTile = ({ x, y }) => {
    const col = Math.floor((x - BOARD.x) / BOARD.tile);
    const row = Math.floor((y - BOARD.y) / BOARD.tile);
    if (col < 0 || row < 0 || col >= BOARD.cols || row >= BOARD.rows) return null;
    return { col, row };
  };

  canvas.addEventListener('pointermove', (event) => {
    const tile = toTile(toStage(event));
    if (tile) handlers.onHover(tile.col, tile.row);
  });

  canvas.addEventListener('pointerdown', (event) => {
    const pos = toStage(event);
    for (const button of handlers.buttons()) {
      if (button.enabled
        && pos.x >= button.x && pos.x <= button.x + button.w
        && pos.y >= button.y && pos.y <= button.y + button.h) {
        handlers.onButton(button.id);
        return;
      }
    }
    const tile = toTile(pos);
    if (tile) handlers.onTile(tile.col, tile.row);
    else handlers.onTile(-1, -1); // click anywhere advances title / game-over screens
  });

  const KEYS = {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
    a: 'left', d: 'right', w: 'up', s: 'down',
    Enter: 'confirm', ' ': 'confirm', Escape: 'cancel',
    q: 'ability', e: 'ability', '2': 'ability', Tab: 'wait', m: 'mute',
  };
  addEventListener('keydown', (event) => {
    const action = KEYS[event.key] ?? KEYS[event.key.toLowerCase()];
    if (!action) return;
    event.preventDefault();
    handlers.onKey(action);
  });
}
