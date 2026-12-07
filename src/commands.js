import { firePlayerBullet } from './bullets.js';

// What the player's commands do, whichever key or button sent them (see input.js).

export function fireShot(game) {
  const { state, ui, audio } = game;
  if (!state.started || state.ended || state.paused) {
    return;
  }

  if (state.shotsLeft <= 0) {
    ui.denyShot();
    audio.play('deny');
    return;
  }

  firePlayerBullet(game);
  state.shotsLeft -= 1;
  ui.setShots(state.shotsLeft);
}

// Pause: the clock, the scene and the sound all hold.
export function setPaused(game, value) {
  const { state, app, audio, ui } = game;
  if (value === state.paused || !state.started || state.ended) {
    return;
  }

  state.paused = value;
  state.input.left = false;
  state.input.right = false;
  // the ticker stops too: under the blurred pause card the last frame just stays, nothing is rendered
  if (state.paused) {
    app.ticker.stop();
    audio.suspend();
    ui.showPause();
  } else {
    app.ticker.start();
    audio.resume();
    ui.showPlaying();
  }
}

export function toggleSound({ state, audio, ui }) {
  // on pause the sound stays suspended: the new setting is heard once the game resumes
  if (!state.paused) {
    audio.unlock();
  }
  audio.toggle();
  ui.setSound(audio.isEnabled());
}
