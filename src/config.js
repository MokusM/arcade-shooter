// Every number the game is tuned by. Distances are in field units, times in milliseconds
// unless the name says otherwise, speeds in units per frame at 60 fps (Pixi's deltaTime).

// The playfield has a fixed size in its own units and is scaled to the window.
// A narrow, tall window gets the portrait field.
export const FIELD_LANDSCAPE = { width: 1280, height: 720 };
export const FIELD_PORTRAIT = { width: 540, height: 960 };

// The rules, also shown on the title screen.
export const RULES = {
  levels: 2,
  asteroids: 8,
  bossHp: 4,
  timeSec: 60,
  shots: 10,
};

export const LEVEL_NAMES = { 1: 'Asteroid field', 2: 'The gunship' };

export const SHIP = {
  size: 85, // the sprite is drawn 85 × 85
  speed: 5,
  maxTilt: 18, // degrees
  tiltLerp: 0.2,
  hitHalfWidth: 30,
  hitHalfHeight: 30,
  boundMargin: 85 / 2 + 5, // how close to the edge the ship's center may come
  bottomOffset: 80, // distance from the bottom of the field to the ship's center
  engines: [{ x: -8.3, y: 40 }, { x: 8.3, y: 40 }], // nozzle centers in ship.webp at 85 units
};

export const PLAYER_BULLET = { speed: 12, halfWidth: 3, halfHeight: 8 };
export const BOSS_BULLET = { speed: 4, halfWidth: 4, halfHeight: 8 };

export const ASTEROID = {
  minRadius: 20,
  maxRadius: 35,
  spriteScale: 2.2, // sprite size per unit of hit radius: the rock's body covers the hit circle
  maxTilt: 0.5, // the rocks are lit from the upper left, so they only lean a little
};

export const BOSS = {
  radius: 50,
  y: 160,
  speed: 2,
  shootInterval: 1200,
  idleTime: 2000,
  moveTime: 2000,
  edgeMargin: 20, // the hull stops this far from the side of the field
  hpBarWidth: 100,
  hpBarGap: 4,
  spriteAnchor: { x: 0.5013, y: 0.4667 }, // the reactor eye, center of the hit circle
  spriteDiscPx: 466.5, // width of the armored disc in boss.webp
};

// How long the end screen waits after the deciding moment, so the explosion plays out first.
export const END_SCREEN_DELAY = { win: 1900, hit: 1100, time: 500, shots: 500 };
