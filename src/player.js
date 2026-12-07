import { COLORS } from './fx.js';
import { SHIP } from './config.js';
import { clamp } from './math.js';

// The player's ship: a container that tilts, with a body inside that kicks back on a shot.
export function createPlayer(game) {
  const { state, textures, fx, layers } = game;

  const sprite = new PIXI.Container();
  const body = new PIXI.Container();
  const hull = new PIXI.Sprite(textures.ship);
  hull.anchor.set(0.5);
  hull.width = SHIP.size;
  hull.height = SHIP.size;
  const flames = SHIP.engines.map((engine) => {
    const flame = new PIXI.Sprite(fx.textures.glow);
    flame.anchor.set(0.5, 0.25);
    flame.position.set(engine.x, engine.y);
    flame.tint = COLORS.engine;
    flame.blendMode = 'add';
    body.addChild(flame);
    return flame;
  });
  body.addChild(hull);
  sprite.addChild(body);
  sprite.zIndex = 20;
  layers.game.addChild(sprite);

  state.player = {
    x: state.field.width / 2,
    y: state.field.height - SHIP.bottomOffset,
    tilt: 0, // degrees
    alive: true,
    recoil: 0, // 1 right after a shot, eases back to 0
    sprite,
    body,
    flames,
  };
}

// a new round: back to the middle, level and whole
export function resetPlayer({ state }) {
  const { player } = state;
  player.alive = true;
  player.x = state.field.width / 2;
  player.tilt = 0;
}

export function movePlayer({ state }, delta) {
  const { player, input } = state;
  let targetTilt = 0;
  const bothHeld = input.left && input.right;
  const goLeft = bothHeld ? input.latest === 'left' : input.left;

  if (goLeft) {
    player.x -= SHIP.speed * delta;
    targetTilt = -SHIP.maxTilt;
  } else if (input.right) {
    player.x += SHIP.speed * delta;
    targetTilt = SHIP.maxTilt;
  }

  player.x = clamp(player.x, SHIP.boundMargin, state.field.width - SHIP.boundMargin);
  player.tilt += (targetTilt - player.tilt) * (1 - (1 - SHIP.tiltLerp) ** delta);
}

// the field changed shape: keep the ship at the same relative place, on its line near the bottom
export function fitPlayerToField({ state }, scaleX) {
  const { player } = state;
  player.x = clamp(player.x * scaleX, SHIP.boundMargin, state.field.width - SHIP.boundMargin);
  player.y = state.field.height - SHIP.bottomOffset;
}

export function destroyPlayer({ state, fx, audio, ui }) {
  const { player } = state;
  fx.explodeShip(player.x, player.y);
  audio.play('shipDown');
  ui.vibrate([60, 40, 160]);
  player.alive = false;
}

// recoil and engine flicker, every frame
export function animatePlayer({ state }, delta) {
  const { player } = state;
  player.recoil *= 0.82 ** delta;
  player.body.y = player.recoil * 5;
  for (const flame of player.flames) {
    const flicker = Math.random();
    flame.scale.set(0.15 + flicker * 0.03, 0.3 + flicker * 0.14);
    flame.alpha = 0.75 + flicker * 0.25;
  }
}

export function syncPlayer({ state }) {
  const { player } = state;
  player.sprite.position.set(player.x, player.y);
  player.sprite.angle = player.tilt;
  player.sprite.visible = player.alive;
}
