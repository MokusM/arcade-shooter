import { RULES } from './config.js';

// The whole game state in plain objects. Entities keep their Pixi display object in `sprite`;
// the rules work on the entity's own fields and the loop (loop.js) copies them onto the sprites each frame.
//
//   player      { x, y, tilt, alive, recoil, sprite, body, flames }
//   asteroids[] { x, y, radius, baseScale, baseRotation, swaySpeed, swayPhase, appear, sprite }
//   bullets[]   { x, y, prevY, sprite }   the player's shots
//   bossBullets[]                         the gunship's shots, same shape
//   boss        null on level 1, then { x, y, hp, moving, direction, shootTimer, stateTimer,
//               flash, appear, damageClock, wrecked, sprite, body, eye, hitFlash, hpBar }
export function createState(field) {
  return {
    field: { width: field.width, height: field.height },

    started: false, // Start was pressed once: the title screen is gone for good
    ended: false, // the round is decided, the end screen is on its way or shown
    paused: false,
    level: 1,
    shotsLeft: RULES.shots,
    timeLeft: RULES.timeSec,
    // the level clock counts ticker time, like everything else, so a frozen tab does not eat it
    levelElapsedMS: 0,
    lastTickSecond: null,

    input: { left: false, right: false, latest: null },

    player: null,
    asteroids: [],
    bullets: [],
    bossBullets: [],
    boss: null,

    // x-ray and animation clocks: no effect on the rules
    xray: false,
    xrayTextClock: 0,
    sceneTime: 0,
    emberClock: 0,
  };
}
