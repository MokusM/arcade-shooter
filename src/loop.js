import { animateAsteroids, syncAsteroids } from './asteroids.js';
import { animateBoss, fitBossToField, syncBoss } from './boss.js';
import { emitTrails, fadeLeftoverBullets, syncBullets } from './bullets.js';
import { animatePlayer, fitPlayerToField, movePlayer, syncPlayer } from './player.js';
import { tickClock, updateLevel } from './levels.js';
import { drawXray } from './xray.js';

// Animation that runs whether or not a level is in progress.
function animateScene(game, delta, deltaMS) {
  game.state.sceneTime += deltaMS;
  game.scenery.update(delta, deltaMS);
  animateAsteroids(game, deltaMS);
  animatePlayer(game, delta);
  animateBoss(game, deltaMS);
  game.fx.update(delta, deltaMS);
}

// Copy positions from the state onto the Pixi objects, right before Pixi renders them.
function syncSprites(game) {
  syncPlayer(game);
  syncAsteroids(game);
  syncBullets(game);
  syncBoss(game);
}

function frame(game, ticker) {
  const { state } = game;
  const delta = ticker.deltaTime;
  const { deltaMS } = ticker;

  if (state.paused) {
    return;
  }

  animateScene(game, delta, deltaMS);
  if (state.xray) {
    drawXray(game, deltaMS);
  }

  if (state.started && state.ended) {
    fadeLeftoverBullets(game, delta);
  } else if (state.started) {
    tickClock(game, deltaMS);
    movePlayer(game, delta);
    updateLevel(game, delta, deltaMS);
    emitTrails(game, deltaMS);
  }

  syncSprites(game);
}

export function startLoop(game) {
  // the ticker is stopped on pause, so nothing here runs then
  game.app.ticker.add((ticker) => frame(game, ticker));
}

// The window changed size; a new field shape (the phone was turned) keeps everything in the same relative place.
export function resizeField(game, field) {
  const { state, app, scenery } = game;
  const scaleX = field.width / state.field.width;
  const scaleY = field.height / state.field.height;

  state.field.width = field.width;
  state.field.height = field.height;
  app.renderer.resize(field.width, field.height, field.resolution);
  scenery.layout(field.width, field.height, field.resolution);

  if (scaleX !== 1 || scaleY !== 1) {
    for (const item of [...state.asteroids, ...state.bullets, ...state.bossBullets]) {
      item.x *= scaleX;
      item.y *= scaleY;
    }
    fitPlayerToField(game, scaleX);
    fitBossToField(game, scaleX);
  }

  syncSprites(game);
  // a resized canvas is blank, and on pause the stopped ticker will not redraw it
  if (state.paused) {
    app.render();
  }
}
