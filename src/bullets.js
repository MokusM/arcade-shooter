import { COLORS } from './fx.js';
import { BOSS, SHIP } from './config.js';

// Shots of both sides are the same kind of entity: { x, y, prevY, sprite }.
// prevY is where the shot was a frame ago, for the swept hit tests in collisions.js.
function addBullet({ fx, layers }, list, x, y, enemy) {
  const sprite = fx.makeTracer(enemy);
  sprite.position.set(x, y);
  sprite.zIndex = 15;
  layers.game.addChild(sprite);
  list.push({ x, y, prevY: y, sprite });
  fx.muzzle(x, y, enemy);
}

export function firePlayerBullet(game) {
  const { player } = game.state;
  addBullet(game, game.state.bullets, player.x, player.y - SHIP.size / 2 + 5, false);
  game.audio.play('shot');
  player.recoil = 1;
}

export function fireBossBullet(game) {
  const { boss } = game.state;
  addBullet(game, game.state.bossBullets, boss.x, boss.y + BOSS.radius, true);
  game.audio.play('enemyShot');
}

export function removeBullet({ layers }, list, index) {
  const { sprite } = list[index];
  layers.game.removeChild(sprite);
  sprite.destroy({ children: true });
  list.splice(index, 1);
}

export function clearBullets(game, list) {
  for (let i = list.length - 1; i >= 0; i -= 1) {
    removeBullet(game, list, i);
  }
}

// Shots fly straight up (negative speed) or down; remembers where each was.
export function stepBullet(bullet, speed, delta) {
  bullet.prevY = bullet.y;
  bullet.y += speed * delta;
}

// glowing embers behind the shots, every 30 ms of game time
export function emitTrails({ state, fx }, deltaMS) {
  state.emberClock += deltaMS;
  if (state.emberClock < 30) {
    return;
  }

  state.emberClock = 0;
  for (const bullet of state.bullets) {
    fx.ember(bullet.x, bullet.y + 16, COLORS.ember);
  }
  for (const bullet of state.bossBullets) {
    if (Math.random() < 0.5) {
      fx.ember(bullet.x, bullet.y - 12, COLORS.enemy);
    }
  }
}

// shots still in the air when the game ends burn out instead of hanging frozen
export function fadeLeftoverBullets({ state }, delta) {
  for (const bullet of [...state.bullets, ...state.bossBullets]) {
    bullet.sprite.alpha = Math.max(0, bullet.sprite.alpha - 0.08 * delta);
  }
}

export function syncBullets({ state }) {
  for (const bullet of [...state.bullets, ...state.bossBullets]) {
    bullet.sprite.position.set(bullet.x, bullet.y);
  }
}
