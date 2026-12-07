import { END_SCREEN_DELAY, LEVEL_NAMES, RULES } from './config.js';
import { clearBullets } from './bullets.js';
import { clearAsteroids, spawnAsteroids } from './asteroids.js';
import { createBoss, removeBoss, updateBoss, wreckBoss } from './boss.js';
import { resetPlayer } from './player.js';
import { updateBossBullets, updatePlayerBullets } from './collisions.js';

// Level 1: shoot every asteroid. Level 2: bring the gunship down.
// Each level starts with a full clip and a full clock.

function beginLevel(game, level, sound) {
  const { state, ui, audio } = game;
  state.level = level;
  state.shotsLeft = RULES.shots;
  state.levelElapsedMS = 0;
  state.timeLeft = RULES.timeSec;
  ui.setShots(state.shotsLeft);
  ui.setTime(state.timeLeft);
  ui.setLevel(level, LEVEL_NAMES[level].toLowerCase());
  ui.announce(`Level ${level}`, LEVEL_NAMES[level]);
  audio.play(sound);
  audio.startDrone(level);
}

// The first press of Start: the asteroids are already on the field behind the title.
export function startGame(game) {
  if (game.state.started) {
    return;
  }
  game.state.started = true;
  game.ui.showPlaying();
  game.audio.unlock();
  beginLevel(game, 1, 'start');
}

export function restartGame(game) {
  const { state, ui, fx, audio } = game;
  if (!state.ended || !ui.endScreenReady()) {
    return;
  }

  clearBullets(game, state.bullets);
  clearBullets(game, state.bossBullets);
  removeBoss(game);
  clearAsteroids(game);
  fx.reset();

  state.ended = false;
  resetPlayer(game);
  spawnAsteroids(game);
  ui.showPlaying();
  audio.unlock();
  beginLevel(game, 1, 'start');
}

function startLevel2(game) {
  clearBullets(game, game.state.bullets);
  createBoss(game);
  beginLevel(game, 2, 'level');
}

// reason: 'win', or why the player lost: 'time', 'shots', 'hit'
function endGame(game, reason) {
  const { state, audio, fx, ui } = game;
  if (state.ended) {
    return;
  }

  state.ended = true;
  state.input.left = false;
  state.input.right = false;

  const summary = { reason, level: state.level, timeLeft: state.timeLeft, shotsLeft: state.shotsLeft };
  audio.stopDrone(reason === 'win' ? 2 : 0.6);
  fx.later(END_SCREEN_DELAY[reason], () => {
    audio.play(reason === 'win' ? 'win' : 'lose');
    ui.showEnd(summary);
  });
}

// the gunship goes down with its shots
function winGame(game) {
  clearBullets(game, game.state.bossBullets);
  wreckBoss(game);
  endGame(game, 'win');
}

// The same on both levels, checked while the level's target still stands:
// the clock ran out, or the clip is empty and the last shot is gone.
function checkOutOfTimeOrShots(game) {
  const { state } = game;
  if (state.timeLeft <= 0) {
    endGame(game, 'time');
  } else if (state.shotsLeft === 0 && state.bullets.length === 0) {
    endGame(game, 'shots');
  }
}

// The level clock runs on ticker time; the last ten seconds tick.
export function tickClock({ state, ui, audio }, deltaMS) {
  state.levelElapsedMS += deltaMS;
  state.timeLeft = Math.max(0, RULES.timeSec - state.levelElapsedMS / 1000);
  ui.setTime(state.timeLeft);

  const second = Math.ceil(state.timeLeft);
  if (second <= 10 && second > 0 && second !== state.lastTickSecond) {
    state.lastTickSecond = second;
    audio.play('tick');
  }
}

// One frame of the rules, after the ship has moved.
export function updateLevel(game, delta, deltaMS) {
  const { state } = game;
  updatePlayerBullets(game, delta);

  if (state.level === 1) {
    if (state.asteroids.length === 0) {
      startLevel2(game); // and level 2 plays from this very frame
    } else {
      checkOutOfTimeOrShots(game);
    }
  }

  if (state.level === 2) {
    // the win is settled first: once the gunship is down, its last shots cannot take the ship with it
    if (state.boss.hp <= 0) {
      winGame(game);
      return;
    }
    updateBoss(game, delta, deltaMS);
    if (updateBossBullets(game, delta)) {
      endGame(game, 'hit');
      return;
    }
    checkOutOfTimeOrShots(game);
  }
}
