// Sprites drawn in advance; the rest of the textures are generated in fx.js.
const PATHS = {
  ship: './assets/ship.webp',
  background: './assets/bg.webp',
  boss: './assets/boss.webp',
  asteroids: [1, 2, 3, 4].map((n) => `./assets/asteroid-${n}.webp`),
  debris: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `./assets/debris-${n}.webp`),
};

export async function loadTextures() {
  await PIXI.Assets.load([PATHS.ship, PATHS.background, PATHS.boss, ...PATHS.asteroids, ...PATHS.debris]);
  const get = (path) => PIXI.Assets.get(path);
  return {
    ship: get(PATHS.ship),
    background: get(PATHS.background),
    boss: get(PATHS.boss),
    asteroids: PATHS.asteroids.map(get),
    debris: PATHS.debris.map(get),
  };
}
