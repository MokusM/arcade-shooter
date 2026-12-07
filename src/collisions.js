import { BOSS, BOSS_BULLET, PLAYER_BULLET, SHIP } from './config.js';
import { removeBullet, stepBullet } from './bullets.js';
import { shatterAsteroid } from './asteroids.js';
import { damageBoss } from './boss.js';
import { destroyPlayer } from './player.js';

// ----- geometry: the hit areas the rules use (the x-ray draws the same ones) -----

function circleHit(x1, y1, r1, x2, y2, r2) {
  const dx = x1 - x2;
  const dy = y1 - y2;
  return Math.sqrt(dx * dx + dy * dy) < r1 + r2;
}

// Shots fly straight up or down, so over one frame a shot sweeps the vertical segment from prevY to y.
// Hits are tested against that whole segment: at a low frame rate a shot cannot skip through a target.
function sweptCircleHit(bullet, r1, x2, y2, r2) {
  const top = Math.min(bullet.prevY, bullet.y);
  const bottom = Math.max(bullet.prevY, bullet.y);
  return circleHit(bullet.x, Math.max(top, Math.min(bottom, y2)), r1, x2, y2, r2);
}

// Two boxes moving vertically: the gap between them changes linearly over the frame,
// so they touched if the gap passed through the overlap range at any moment.
function sweptBoxHit(a, hw1, hh1, b, hw2, hh2) {
  if (Math.abs(a.x - b.x) >= hw1 + hw2) {
    return false;
  }
  const reach = hh1 + hh2;
  const gapBefore = a.prevY - b.prevY;
  const gapNow = a.y - b.y;
  return Math.min(gapBefore, gapNow) < reach && Math.max(gapBefore, gapNow) > -reach;
}

function shotsMeet(enemyShot, playerShot) {
  return sweptBoxHit(
    enemyShot, BOSS_BULLET.halfWidth, BOSS_BULLET.halfHeight,
    playerShot, PLAYER_BULLET.halfWidth, PLAYER_BULLET.halfHeight,
  );
}

// ----- one frame of the player's shots: fly, leave the field, or hit -----

export function updatePlayerBullets(game, delta) {
  const { state } = game;
  const { bullets, asteroids, boss } = state;

  for (let i = bullets.length - 1; i >= 0; i -= 1) {
    const bullet = bullets[i];
    stepBullet(bullet, -PLAYER_BULLET.speed, delta);

    if (bullet.y < -20) {
      removeBullet(game, bullets, i);
      continue;
    }

    if (state.level === 1) {
      for (let j = asteroids.length - 1; j >= 0; j -= 1) {
        const asteroid = asteroids[j];
        if (sweptCircleHit(bullet, PLAYER_BULLET.halfWidth, asteroid.x, asteroid.y, asteroid.radius)) {
          removeBullet(game, bullets, i);
          shatterAsteroid(game, j);
          break;
        }
      }
    } else if (boss && boss.hp > 0
      && sweptCircleHit(bullet, PLAYER_BULLET.halfWidth, boss.x, boss.y, BOSS.radius)) {
      damageBoss(game, bullet.x, bullet.y);
      removeBullet(game, bullets, i);
    }
  }
}

// ----- one frame of the gunship's shots: fly, leave the field, meet a player's shot or hit the ship -----

// Returns true when a shot took the ship down.
export function updateBossBullets(game, delta) {
  const { state, fx, audio } = game;
  const { bossBullets, bullets, player } = state;
  const shipBox = { x: player.x, y: player.y, prevY: player.y };

  for (let i = bossBullets.length - 1; i >= 0; i -= 1) {
    const shot = bossBullets[i];
    stepBullet(shot, BOSS_BULLET.speed, delta);

    if (shot.y > state.field.height + 20) {
      removeBullet(game, bossBullets, i);
      continue;
    }

    // two shots that meet destroy each other
    let j = bullets.length - 1;
    while (j >= 0 && !shotsMeet(shot, bullets[j])) {
      j -= 1;
    }
    if (j >= 0) {
      fx.clash(shot.x, (shot.y + bullets[j].y) / 2);
      audio.play('clash');
      removeBullet(game, bossBullets, i);
      removeBullet(game, bullets, j);
      continue;
    }

    if (sweptBoxHit(shot, BOSS_BULLET.halfWidth, BOSS_BULLET.halfHeight, shipBox, SHIP.hitHalfWidth, SHIP.hitHalfHeight)) {
      removeBullet(game, bossBullets, i);
      destroyPlayer(game);
      return true;
    }
  }
  return false;
}
