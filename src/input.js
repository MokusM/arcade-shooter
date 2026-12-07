import { fireShot, setPaused, toggleSound } from './commands.js';
import { restartGame, startGame } from './levels.js';
import { toggleXray } from './xray.js';

// Keyboard, the on-screen buttons and the touch pad, all turned into the same commands.

const MOVE_KEYS = new Map([['ArrowLeft', 'left'], ['ArrowRight', 'right']]);

function holdSide(state, side, down) {
  state.input[side] = down;
  if (down) {
    state.input.latest = side;
  }
}

function stopMoving(state) {
  state.input.left = false;
  state.input.right = false;
}

// Keys are read by their place on the keyboard (event.code), so P, M and X work in any layout.
// Shortcuts with Ctrl, Cmd or Alt belong to the browser: Ctrl+P prints, it does not pause.
function onKeyDown(game, event) {
  const { state } = game;
  if (event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }

  const key = event.code;
  const firstPress = !event.repeat;

  if (key === 'Escape' || key === 'KeyP') {
    if (firstPress) {
      setPaused(game, !state.paused);
    }
    return;
  }
  if (key === 'KeyM') {
    if (firstPress) {
      toggleSound(game);
    }
    return;
  }
  if (key === 'KeyX') {
    if (firstPress) {
      toggleXray(game);
    }
    return;
  }

  if ((key === 'Enter' || key === 'NumpadEnter') && firstPress) {
    if (state.paused) {
      setPaused(game, false);
    } else if (!state.started) {
      startGame(game);
    } else {
      restartGame(game);
    }
    return;
  }

  if (!state.started) {
    if (key === 'Space' && firstPress) {
      event.preventDefault();
      startGame(game);
    }
    return;
  }

  if (state.ended || state.paused) {
    if (key === 'Space') {
      event.preventDefault();
    }
    return;
  }

  if (MOVE_KEYS.has(key)) {
    event.preventDefault();
    holdSide(state, MOVE_KEYS.get(key), true);
  }

  if (key === 'Space') {
    event.preventDefault();
    if (firstPress) {
      fireShot(game);
    }
  }
}

export function bindInput(game) {
  const { state, ui } = game;

  window.addEventListener('keydown', (event) => onKeyDown(game, event));
  window.addEventListener('keyup', (event) => {
    if (MOVE_KEYS.has(event.code)) {
      holdSide(state, MOVE_KEYS.get(event.code), false);
    }
  });
  window.addEventListener('blur', () => stopMoving(state));

  ui.onStart(() => startGame(game));
  ui.onRestart(() => restartGame(game));
  ui.onResume(() => setPaused(game, false));
  ui.onPauseButton(() => setPaused(game, true));
  ui.onSoundButton(() => toggleSound(game));

  // a hidden tab pauses the level, so the clock does not run out behind the player's back
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      setPaused(game, true);
    }
  });

  // the pad moves the ship only while a level is actually being played
  const canMove = () => state.started && !state.ended && !state.paused;
  ui.bindPad({
    onLeft: (down) => holdSide(state, 'left', down && canMove()),
    onRight: (down) => holdSide(state, 'right', down && canMove()),
    onFire: () => fireShot(game),
  });
}
