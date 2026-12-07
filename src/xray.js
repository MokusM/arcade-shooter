import { BOSS, BOSS_BULLET, PLAYER_BULLET, RULES, SHIP } from './config.js';

// X-ray: the hit areas the rules actually use, and a few numbers.

export function setXray({ state, ui, layers }, on) {
  state.xray = on;
  ui.setXray(on);
  layers.xray.visible = on;
  if (!on) {
    layers.xray.clear();
  }
}

export function toggleXray(game) {
  const { state, app } = game;
  setXray(game, !state.xray);
  if (state.paused) {
    if (state.xray) {
      state.xrayTextClock = 0;
      drawXray(game, 0);
    }
    app.render();
  }
}

function box(layer, x, y, halfWidth, halfHeight, style) {
  layer.rect(x - halfWidth, y - halfHeight, halfWidth * 2, halfHeight * 2).stroke(style);
}

export function drawXray({ state, app, ui, fx, layers }, deltaMS) {
  const layer = layers.xray;
  const { asteroids, bullets, bossBullets, boss, player, field } = state;
  const ours = { width: 1.5 / ui.field.scale, color: 0x7dffc8, alpha: 0.9 };
  const theirs = { width: 1.5 / ui.field.scale, color: 0xff7a6a, alpha: 0.9 };

  layer.clear();
  for (const asteroid of asteroids) {
    layer.circle(asteroid.x, asteroid.y, asteroid.radius).stroke(ours);
  }
  if (boss && !boss.wrecked) {
    layer.circle(boss.x, boss.y, BOSS.radius).stroke(theirs);
    layer.moveTo(boss.x, boss.y + BOSS.radius).lineTo(boss.x, field.height).stroke({ ...theirs, alpha: 0.25 });
  }
  if (player.alive) {
    box(layer, player.x, player.y, SHIP.hitHalfWidth, SHIP.hitHalfHeight, ours);
  }
  for (const bullet of bullets) {
    layer.circle(bullet.x, bullet.y, PLAYER_BULLET.halfWidth).stroke(ours);
    if (state.level === 2) {
      box(layer, bullet.x, bullet.y, PLAYER_BULLET.halfWidth, PLAYER_BULLET.halfHeight, { ...ours, alpha: 0.4 });
    }
  }
  for (const bullet of bossBullets) {
    box(layer, bullet.x, bullet.y, BOSS_BULLET.halfWidth, BOSS_BULLET.halfHeight, theirs);
  }

  // the numbers change five times a second, so they can be read
  state.xrayTextClock -= deltaMS;
  if (state.xrayTextClock > 0) {
    return;
  }
  state.xrayTextClock = 200;
  const rows = [
    `fps        ${Math.round(app.ticker.FPS)}`,
    `field      ${field.width}x${field.height}, scale ${ui.field.scale.toFixed(2)}, res ${ui.field.resolution}`,
    `asteroids  ${asteroids.length}/${RULES.asteroids}`,
    `bullets    ${bullets.length} ours, ${bossBullets.length} theirs`,
    `particles  ${fx.count()}`,
    `time left  ${state.timeLeft.toFixed(2)} s`,
  ];
  if (boss) {
    const nextShot = Math.max(0, BOSS.shootInterval - boss.shootTimer).toFixed(0);
    rows.push(`boss       hp ${boss.hp}/${RULES.bossHp}, ${boss.moving ? 'moving' : 'holding'}, fires in ${nextShot} ms`);
  }
  ui.setXrayText(rows.join('\n'));
}
