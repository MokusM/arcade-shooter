import { ASTEROID, RULES } from './config.js';
import { randomBetween } from './math.js';

function createAsteroid({ state, textures, layers }, x, y, radius) {
  const index = state.asteroids.length;
  const sprite = new PIXI.Sprite(textures.asteroids[index % textures.asteroids.length]);
  sprite.anchor.set(0.5);
  sprite.width = radius * ASTEROID.spriteScale;
  sprite.height = radius * ASTEROID.spriteScale;
  sprite.zIndex = 10;

  // each rock leans its own way, sways slowly and fades in one after another
  const asteroid = {
    x,
    y,
    radius,
    baseScale: sprite.scale.x,
    baseRotation: randomBetween(-ASTEROID.maxTilt, ASTEROID.maxTilt),
    swaySpeed: randomBetween(0.0004, 0.0009),
    swayPhase: randomBetween(0, Math.PI * 2),
    appear: -index * 0.14,
    sprite,
  };
  sprite.position.set(x, y);
  sprite.rotation = asteroid.baseRotation;
  sprite.alpha = 0;

  layers.game.addChild(sprite);
  state.asteroids.push(asteroid);
}

// Scatter the asteroids over the upper part of the field, a little apart from each other.
export function spawnAsteroids(game) {
  const { asteroids, field } = game.state;
  let attempts = 0;

  while (asteroids.length < RULES.asteroids && attempts < 300) {
    attempts += 1;

    const radius = Math.round(randomBetween(ASTEROID.minRadius, ASTEROID.maxRadius));
    const x = randomBetween(radius + 20, field.width - radius - 20);
    const y = randomBetween(radius + 60, field.height * 0.55);

    const overlaps = asteroids.some((other) => {
      const dx = x - other.x;
      const dy = y - other.y;
      return Math.sqrt(dx * dx + dy * dy) < radius + other.radius + 12;
    });

    if (!overlaps) {
      createAsteroid(game, x, y, radius);
    }
  }
}

export function removeAsteroid({ state, layers }, index) {
  const { sprite } = state.asteroids[index];
  layers.game.removeChild(sprite);
  sprite.destroy();
  state.asteroids.splice(index, 1);
}

export function clearAsteroids(game) {
  for (let i = game.state.asteroids.length - 1; i >= 0; i -= 1) {
    removeAsteroid(game, i);
  }
}

// a shot landed: the rock bursts into chips and dust
export function shatterAsteroid(game, index) {
  const { fx, audio, ui } = game;
  const asteroid = game.state.asteroids[index];
  fx.burstAsteroid(asteroid.x, asteroid.y, asteroid.radius, asteroid.sprite.texture);
  audio.play('burst');
  ui.vibrate(18);
  removeAsteroid(game, index);
}

// slow sway, and the fade-in of a fresh field
export function animateAsteroids({ state }, deltaMS) {
  for (const asteroid of state.asteroids) {
    const { sprite } = asteroid;
    sprite.rotation = asteroid.baseRotation
      + Math.sin(state.sceneTime * asteroid.swaySpeed + asteroid.swayPhase) * 0.07;

    if (asteroid.appear < 1) {
      asteroid.appear = Math.min(1, asteroid.appear + deltaMS / 450);
      const shown = Math.max(0, asteroid.appear);
      const eased = 1 - (1 - shown) * (1 - shown);
      sprite.alpha = eased;
      sprite.scale.set(asteroid.baseScale * (0.72 + 0.28 * eased));
    }
  }
}

export function syncAsteroids({ state }) {
  for (const asteroid of state.asteroids) {
    asteroid.sprite.position.set(asteroid.x, asteroid.y);
  }
}
