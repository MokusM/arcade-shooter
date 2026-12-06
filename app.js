import { createFx, createScenery, COLORS } from './fx.js';
import { createUi } from './ui.js';
import { createAudio } from './audio.js';

async function initGame() {
  // The playfield has a fixed size in its own units and is scaled to the window.
  // A narrow, tall window gets the portrait field.
  const FIELD_LANDSCAPE = { width: 1280, height: 720 };
  const FIELD_PORTRAIT = { width: 540, height: 960 };
  const LEVEL_COUNT = 2;
  const SHIP_TEXTURE_PATH = './assets/ship.webp';
  const BG_TEXTURE_PATH = './assets/bg.webp';
  const BOSS_TEXTURE_PATH = './assets/boss.webp';
  const ASTEROID_TEXTURE_PATHS = [1, 2, 3, 4].map((n) => `./assets/asteroid-${n}.webp`);
  const DEBRIS_TEXTURE_PATHS = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `./assets/debris-${n}.webp`);
  const SHIP_DISPLAY_SIZE = 85;
  const SHIP_MAX_TILT = 18;
  const SHIP_TILT_LERP = 0.2;
  const SHIP_SPEED = 5;
  const SHIP_HIT_HALF_WIDTH = 30;
  const SHIP_HIT_HALF_HEIGHT = 30;
  const SHIP_BOUND_MARGIN = SHIP_DISPLAY_SIZE / 2 + 5;
  const SHIP_BOTTOM_OFFSET = 80;
  const PLAYER_BULLET_HALF_WIDTH = 3;
  const PLAYER_BULLET_HALF_HEIGHT = 8;
  const BOSS_BULLET_HALF_WIDTH = 4;
  const BOSS_BULLET_HALF_HEIGHT = 8;
  const BULLET_SPEED = 12;
  const MAX_SHOTS = 10;
  const GAME_TIME_SEC = 60;
  const ASTEROID_COUNT = 8;
  const ASTEROID_MIN_RADIUS = 20;
  const ASTEROID_MAX_RADIUS = 35;
  const BOSS_BULLET_SPEED = 4;
  const BOSS_MAX_HP = 4;
  const BOSS_RADIUS = 50;
  const BOSS_SPEED = 2;
  const BOSS_SHOOT_INTERVAL = 1200;
  const BOSS_IDLE_TIME = 2000;
  const BOSS_MOVE_TIME = 2000;
  const BOSS_HP_BAR_WIDTH = 100;
  const BOSS_Y = 160;

  // Presentation only: none of these touch the rules above.
  const SHIP_ENGINES = [{ x: -8.3, y: 40 }, { x: 8.3, y: 40 }]; // nozzle centres in ship.webp at 85 units
  const ASTEROID_SPRITE_SCALE = 2.2; // sprite size per unit of hit radius: the rock's body covers the hit circle
  const ASTEROID_MAX_TILT = 0.5; // the rocks are lit from the upper left, so they only lean a little
  const BOSS_SPRITE_ANCHOR = { x: 0.5013, y: 0.4667 }; // the reactor eye, centre of the hit circle
  const BOSS_SPRITE_DISC_PX = 466.5; // width of the armoured disc in boss.webp
  const BOSS_HP_SEGMENT_GAP = 4;
  const END_SCREEN_DELAY = { win: 1900, hit: 1100, time: 500, shots: 500 };
  const LEVEL_NAMES = { 1: 'Asteroid field', 2: 'The gunship' };

  const ui = createUi({
    landscape: FIELD_LANDSCAPE,
    portrait: FIELD_PORTRAIT,
    rules: { levels: LEVEL_COUNT, asteroids: ASTEROID_COUNT, bossHp: BOSS_MAX_HP, timeSec: GAME_TIME_SEC, shots: MAX_SHOTS },
  });

  const audio = createAudio();
  ui.setSound(audio.isEnabled());

  let fieldWidth = ui.field.width;
  let fieldHeight = ui.field.height;

  const app = new PIXI.Application();
  await app.init({
    backgroundColor: 0x000000,
    antialias: true,
    width: fieldWidth,
    height: fieldHeight,
    resolution: ui.field.resolution,
    autoDensity: false,
  });

  app.canvas.style.display = 'block';
  document.getElementById('app').appendChild(app.canvas);

  await PIXI.Assets.load([SHIP_TEXTURE_PATH, BG_TEXTURE_PATH, BOSS_TEXTURE_PATH, ...ASTEROID_TEXTURE_PATHS, ...DEBRIS_TEXTURE_PATHS]);
  const shipTexture = PIXI.Assets.get(SHIP_TEXTURE_PATH);
  const bgTexture = PIXI.Assets.get(BG_TEXTURE_PATH);
  const bossTexture = PIXI.Assets.get(BOSS_TEXTURE_PATH);
  const asteroidTextures = ASTEROID_TEXTURE_PATHS.map((path) => PIXI.Assets.get(path));
  const debrisTextures = DEBRIS_TEXTURE_PATHS.map((path) => PIXI.Assets.get(path));

  // Scene graph: `world` is what the camera shakes; vignette and grain sit on the lens above it.
  const world = new PIXI.Container();
  const gameLayer = new PIXI.Container();
  const fxLayer = new PIXI.Container();
  gameLayer.sortableChildren = true;

  const fx = createFx({ world, layer: fxLayer });
  const scenery = createScenery({ bgTexture, textures: fx.textures });

  // x-ray draws above everything that shakes
  const xrayLayer = new PIXI.Graphics();
  xrayLayer.visible = false;
  world.addChild(scenery.backdrop, gameLayer, fxLayer, xrayLayer);
  app.stage.addChild(world, scenery.overlay);
  scenery.layout(fieldWidth, fieldHeight, ui.field.resolution);

  const ship = new PIXI.Container();
  const shipBody = new PIXI.Container();
  const shipSprite = new PIXI.Sprite(shipTexture);
  shipSprite.anchor.set(0.5);
  shipSprite.width = SHIP_DISPLAY_SIZE;
  shipSprite.height = SHIP_DISPLAY_SIZE;
  const shipFlames = SHIP_ENGINES.map((engine) => {
    const flame = new PIXI.Sprite(fx.textures.glow);
    flame.anchor.set(0.5, 0.25);
    flame.position.set(engine.x, engine.y);
    flame.tint = COLORS.engine;
    flame.blendMode = 'add';
    shipBody.addChild(flame);
    return flame;
  });
  shipBody.addChild(shipSprite);
  ship.addChild(shipBody);
  ship.x = fieldWidth / 2;
  ship.y = fieldHeight - SHIP_BOTTOM_OFFSET;
  ship.zIndex = 20;
  gameLayer.addChild(ship);

  const keys = {
    ArrowLeft: false,
    ArrowRight: false,
  };

  const asteroids = [];
  const bullets = [];
  const bossBullets = [];

  let currentLevel = 1;
  let shotsLeft = MAX_SHOTS;
  let timeLeft = GAME_TIME_SEC;
  let gameStarted = false;
  let gameEnded = false;
  // the level clock counts ticker time, like everything else, so a frozen tab does not eat it
  let levelElapsedMS = 0;

  let boss = null;
  let bossHp = BOSS_MAX_HP;
  let bossHpBar = null;
  let bossShootTimer = 0;
  let bossStateTimer = 0;
  let bossIsMoving = false;
  let bossMoveDirection = 1;

  // animation state, no effect on the rules
  let sceneTime = 0;
  let shipRecoil = 0;
  let emberClock = 0;
  let bossDamageClock = 0;

  // pause, sound, x-ray
  let paused = false;
  let lastTickSecond = null;
  let xrayOn = ui.xrayFromUrl;
  let xrayTextClock = 0;

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function resetLevelTimer() {
    levelElapsedMS = 0;
    timeLeft = GAME_TIME_SEC;
    ui.setTime(timeLeft);
  }

  function resetShots() {
    shotsLeft = MAX_SHOTS;
    ui.setShots(shotsLeft);
  }

  function clearPlayerBullets() {
    for (let i = bullets.length - 1; i >= 0; i -= 1) {
      destroyPlayerBullet(i);
    }
  }

  function clearBossBullets() {
    for (let i = bossBullets.length - 1; i >= 0; i -= 1) {
      destroyBossBullet(i);
    }
  }

  function createAsteroid(x, y, radius) {
    const index = asteroids.length;
    const asteroid = new PIXI.Sprite(asteroidTextures[index % asteroidTextures.length]);
    asteroid.anchor.set(0.5);
    asteroid.width = radius * ASTEROID_SPRITE_SCALE;
    asteroid.height = radius * ASTEROID_SPRITE_SCALE;
    asteroid.x = x;
    asteroid.y = y;
    asteroid.hitRadius = radius;
    asteroid.zIndex = 10;

    // each rock leans its own way, sways slowly and fades in one after another
    asteroid.baseScale = asteroid.scale.x;
    asteroid.baseRotation = randomBetween(-ASTEROID_MAX_TILT, ASTEROID_MAX_TILT);
    asteroid.swaySpeed = randomBetween(0.0004, 0.0009);
    asteroid.swayPhase = randomBetween(0, Math.PI * 2);
    asteroid.appear = -index * 0.14;
    asteroid.rotation = asteroid.baseRotation;
    asteroid.alpha = 0;

    gameLayer.addChild(asteroid);
    asteroids.push(asteroid);
  }

  function spawnRandomAsteroids() {
    let attempts = 0;

    while (asteroids.length < ASTEROID_COUNT && attempts < 300) {
      attempts += 1;

      const radius = Math.round(randomBetween(ASTEROID_MIN_RADIUS, ASTEROID_MAX_RADIUS));
      const x = randomBetween(radius + 20, fieldWidth - radius - 20);
      const y = randomBetween(radius + 60, fieldHeight * 0.55);

      let overlaps = false;
      for (const asteroid of asteroids) {
        const dx = x - asteroid.x;
        const dy = y - asteroid.y;
        const minDistance = radius + asteroid.hitRadius + 12;

        if (Math.sqrt(dx * dx + dy * dy) < minDistance) {
          overlaps = true;
          break;
        }
      }

      if (!overlaps) {
        createAsteroid(x, y, radius);
      }
    }
  }

  function createPlayerBullet() {
    const bullet = fx.makeTracer(false);

    bullet.x = ship.x;
    bullet.y = ship.y - SHIP_DISPLAY_SIZE / 2 + 5;
    bullet.zIndex = 15;
    gameLayer.addChild(bullet);
    bullets.push(bullet);

    fx.muzzle(bullet.x, bullet.y, false);
    audio.play('shot');
    shipRecoil = 1;
  }

  function destroyPlayerBullet(index) {
    const bullet = bullets[index];
    gameLayer.removeChild(bullet);
    bullet.destroy({ children: true });
    bullets.splice(index, 1);
  }

  function destroyBossBullet(index) {
    const bullet = bossBullets[index];
    gameLayer.removeChild(bullet);
    bullet.destroy({ children: true });
    bossBullets.splice(index, 1);
  }

  function destroyAsteroid(index) {
    const asteroid = asteroids[index];
    gameLayer.removeChild(asteroid);
    asteroid.destroy();
    asteroids.splice(index, 1);
  }

  function createBoss() {
    const scale = (BOSS_RADIUS * 2) / BOSS_SPRITE_DISC_PX;

    const hull = new PIXI.Sprite(bossTexture);
    hull.anchor.set(BOSS_SPRITE_ANCHOR.x, BOSS_SPRITE_ANCHOR.y);
    hull.scale.set(scale);

    // an additive copy of the hull, shown for a moment when a shot lands
    const hitFlash = new PIXI.Sprite(bossTexture);
    hitFlash.anchor.set(BOSS_SPRITE_ANCHOR.x, BOSS_SPRITE_ANCHOR.y);
    hitFlash.scale.set(scale);
    hitFlash.tint = 0xffc4ac;
    hitFlash.blendMode = 'add';
    hitFlash.alpha = 0;

    // the reactor eye swells while the next shot charges
    const eye = new PIXI.Sprite(fx.textures.glow);
    eye.anchor.set(0.5);
    eye.tint = 0xff3a24;
    eye.blendMode = 'add';

    const body = new PIXI.Container();
    body.addChild(hull, eye, hitFlash);

    boss = new PIXI.Container();
    boss.addChild(body);
    boss.body = body;
    boss.eye = eye;
    boss.hitFlash = hitFlash;
    boss.flash = 0;
    boss.appear = 0;
    boss.alpha = 0;
    boss.x = fieldWidth / 2;
    boss.y = BOSS_Y;
    boss.hitRadius = BOSS_RADIUS;
    boss.zIndex = 10;
    gameLayer.addChild(boss);

    bossHp = BOSS_MAX_HP;
    bossHpBar = new PIXI.Graphics();
    bossHpBar.zIndex = 12;
    gameLayer.addChild(bossHpBar);

    bossShootTimer = 0;
    bossStateTimer = 0;
    bossIsMoving = false;
    bossMoveDirection = 1;
    drawBossHpBar();
    updateBossHpBar();
  }

  function destroyBoss() {
    if (boss) {
      gameLayer.removeChild(boss);
      boss.destroy({ children: true });
      boss = null;
    }
    if (bossHpBar) {
      gameLayer.removeChild(bossHpBar);
      bossHpBar.destroy();
      bossHpBar = null;
    }
  }

  // One segment per hit point.
  function drawBossHpBar() {
    if (!bossHpBar) {
      return;
    }

    const segmentWidth = (BOSS_HP_BAR_WIDTH - BOSS_HP_SEGMENT_GAP * (BOSS_MAX_HP - 1)) / BOSS_MAX_HP;

    bossHpBar.clear();
    for (let i = 0; i < BOSS_MAX_HP; i += 1) {
      bossHpBar
        .rect(i * (segmentWidth + BOSS_HP_SEGMENT_GAP), 0, segmentWidth, 5)
        .fill(i < bossHp ? { color: COLORS.enemy } : { color: 0xece5d6, alpha: 0.2 });
    }
  }

  function updateBossHpBar() {
    if (!boss || !bossHpBar) {
      return;
    }

    bossHpBar.x = boss.x - BOSS_HP_BAR_WIDTH / 2;
    bossHpBar.y = boss.y - BOSS_RADIUS - 24;
  }

  function createBossBullet() {
    if (!boss) {
      return;
    }

    const bullet = fx.makeTracer(true);

    bullet.x = boss.x;
    bullet.y = boss.y + BOSS_RADIUS;
    bullet.zIndex = 15;
    gameLayer.addChild(bullet);
    bossBullets.push(bullet);

    fx.muzzle(bullet.x, bullet.y, true);
    audio.play('enemyShot');
  }

  // reason: 'win', or why the player lost: 'time', 'shots', 'hit'
  function showEndMessage(reason) {
    if (gameEnded) {
      return;
    }

    gameEnded = true;
    keys.ArrowLeft = false;
    keys.ArrowRight = false;

    const summary = { reason, level: currentLevel, timeLeft, shotsLeft };
    audio.stopDrone(reason === 'win' ? 2 : 0.6);
    fx.later(END_SCREEN_DELAY[reason], () => {
      audio.play(reason === 'win' ? 'win' : 'lose');
      ui.showEnd(summary);
    });
  }

  function startLevel2() {
    currentLevel = 2;
    ui.setLevel(2, LEVEL_NAMES[2].toLowerCase());
    clearPlayerBullets();
    resetShots();
    resetLevelTimer();
    createBoss();
    ui.announce('Level 2', LEVEL_NAMES[2]);
    audio.play('level');
    audio.startDrone(2);
  }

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

  function checkLevel1Complete() {
    if (currentLevel === 1 && asteroids.length === 0) {
      startLevel2();
    }
  }

  function checkLevel1Lose() {
    if (currentLevel !== 1 || asteroids.length === 0) {
      return;
    }

    if (timeLeft <= 0) {
      showEndMessage('time');
      return;
    }

    if (shotsLeft === 0 && bullets.length === 0) {
      showEndMessage('shots');
    }
  }

  function checkLevel2Lose() {
    if (bossHp <= 0) {
      return;
    }

    if (timeLeft <= 0) {
      showEndMessage('time');
      return;
    }

    if (shotsLeft === 0 && bullets.length === 0) {
      showEndMessage('shots');
    }
  }

  function checkLevel2Win() {
    if (bossHp <= 0) {
      // the gunship goes down with its shots: a chain of blasts, then the hull disappears
      clearBossBullets();
      for (let i = 0; i < 5; i += 1) {
        fx.later(i * 150, () => audio.play('bossChain'));
      }
      fx.explodeBoss(boss.x, boss.y, BOSS_RADIUS, debrisTextures, () => {
        audio.play('bossDown');
        ui.vibrate([40, 30, 140]);
        if (boss) {
          boss.visible = false;
        }
      });
      if (bossHpBar) {
        bossHpBar.visible = false;
      }
      showEndMessage('win');
    }
  }

  function updateBoss(delta, deltaMS) {
    bossStateTimer += deltaMS;
    if (!bossIsMoving && bossStateTimer >= BOSS_IDLE_TIME) {
      bossIsMoving = true;
      bossStateTimer = 0;
    } else if (bossIsMoving && bossStateTimer >= BOSS_MOVE_TIME) {
      bossIsMoving = false;
      bossStateTimer = 0;
    }

    if (bossIsMoving) {
      boss.x += BOSS_SPEED * bossMoveDirection * delta;

      const leftLimit = BOSS_RADIUS + 20;
      const rightLimit = fieldWidth - BOSS_RADIUS - 20;

      if (boss.x <= leftLimit) {
        boss.x = leftLimit;
        bossMoveDirection = 1;
      }
      if (boss.x >= rightLimit) {
        boss.x = rightLimit;
        bossMoveDirection = -1;
      }
    }

    bossShootTimer += deltaMS;
    if (bossShootTimer >= BOSS_SHOOT_INTERVAL) {
      bossShootTimer = 0;
      createBossBullet();
    }

    updateBossHpBar();
  }

  function updatePlayerBullets(delta) {
    for (let i = bullets.length - 1; i >= 0; i -= 1) {
      bullets[i].prevY = bullets[i].y;
      bullets[i].y -= BULLET_SPEED * delta;

      if (bullets[i].y < -20) {
        destroyPlayerBullet(i);
        continue;
      }

      if (currentLevel === 1) {
        for (let j = asteroids.length - 1; j >= 0; j -= 1) {
          if (sweptCircleHit(
            bullets[i],
            PLAYER_BULLET_HALF_WIDTH,
            asteroids[j].x,
            asteroids[j].y,
            asteroids[j].hitRadius,
          )) {
            fx.burstAsteroid(asteroids[j].x, asteroids[j].y, asteroids[j].hitRadius, asteroids[j].texture);
            audio.play('burst');
            ui.vibrate(18);
            destroyPlayerBullet(i);
            destroyAsteroid(j);
            break;
          }
        }
      }

      if (currentLevel === 2 && boss && bossHp > 0) {
        if (sweptCircleHit(
          bullets[i],
          PLAYER_BULLET_HALF_WIDTH,
          boss.x,
          boss.y,
          boss.hitRadius,
        )) {
          fx.hitBoss(bullets[i].x, bullets[i].y, debrisTextures);
          audio.play('bossHit');
          ui.vibrate(35);
          boss.flash = 1;
          destroyPlayerBullet(i);
          bossHp -= 1;
          drawBossHpBar();
          updateBossHpBar();
        }
      }
    }
  }

  function updateBossBullets(delta) {
    const shipBox = { x: ship.x, y: ship.y, prevY: ship.y };

    for (let i = bossBullets.length - 1; i >= 0; i -= 1) {
      bossBullets[i].prevY = bossBullets[i].y;
      bossBullets[i].y += BOSS_BULLET_SPEED * delta;

      if (bossBullets[i].y > fieldHeight + 20) {
        destroyBossBullet(i);
        continue;
      }

      for (let j = bullets.length - 1; j >= 0; j -= 1) {
        if (sweptBoxHit(
          bossBullets[i],
          BOSS_BULLET_HALF_WIDTH,
          BOSS_BULLET_HALF_HEIGHT,
          bullets[j],
          PLAYER_BULLET_HALF_WIDTH,
          PLAYER_BULLET_HALF_HEIGHT,
        )) {
          fx.clash(bossBullets[i].x, (bossBullets[i].y + bullets[j].y) / 2);
          audio.play('clash');
          destroyBossBullet(i);
          destroyPlayerBullet(j);
          break;
        }
      }

      if (bossBullets[i] && sweptBoxHit(
        bossBullets[i],
        BOSS_BULLET_HALF_WIDTH,
        BOSS_BULLET_HALF_HEIGHT,
        shipBox,
        SHIP_HIT_HALF_WIDTH,
        SHIP_HIT_HALF_HEIGHT,
      )) {
        destroyBossBullet(i);
        fx.explodeShip(ship.x, ship.y);
        audio.play('shipDown');
        ui.vibrate([60, 40, 160]);
        ship.visible = false;
        showEndMessage('hit');
        return;
      }
    }
  }

  // ----- starting, shooting, restarting -----

  // The first press of Start: the asteroids are already on the field behind the title.
  function startGame() {
    if (gameStarted) {
      return;
    }

    gameStarted = true;
    resetShots();
    resetLevelTimer();
    ui.setLevel(1, LEVEL_NAMES[1].toLowerCase());
    ui.showPlaying();
    ui.announce('Level 1', LEVEL_NAMES[1]);
    audio.unlock();
    audio.play('start');
    audio.startDrone(1);
  }

  function restartGame() {
    if (!gameEnded || !ui.endScreenReady()) {
      return;
    }

    clearPlayerBullets();
    clearBossBullets();
    destroyBoss();
    for (let i = asteroids.length - 1; i >= 0; i -= 1) {
      destroyAsteroid(i);
    }
    fx.reset();

    currentLevel = 1;
    gameEnded = false;
    bossHp = BOSS_MAX_HP;
    ship.visible = true;
    ship.x = fieldWidth / 2;
    ship.angle = 0;

    spawnRandomAsteroids();
    resetShots();
    resetLevelTimer();
    ui.setLevel(1, LEVEL_NAMES[1].toLowerCase());
    ui.showPlaying();
    ui.announce('Level 1', LEVEL_NAMES[1]);
    audio.unlock();
    audio.play('start');
    audio.startDrone(1);
  }

  // ----- pause: the clock, the scene and the sound all hold -----

  function setPaused(value) {
    if (value === paused || !gameStarted || gameEnded) {
      return;
    }

    paused = value;
    keys.ArrowLeft = false;
    keys.ArrowRight = false;
    // the ticker stops too: under the blurred pause card the last frame just stays, nothing is rendered
    if (paused) {
      app.ticker.stop();
      audio.suspend();
      ui.showPause();
    } else {
      app.ticker.start();
      audio.resume();
      ui.showPlaying();
    }
  }

  function toggleSound() {
    // on pause the sound stays suspended: the new setting is heard once the game resumes
    if (!paused) {
      audio.unlock();
    }
    audio.toggle();
    ui.setSound(audio.isEnabled());
  }

  function toggleXray() {
    xrayOn = !xrayOn;
    ui.setXray(xrayOn);
    xrayLayer.visible = xrayOn;
    if (!xrayOn) {
      xrayLayer.clear();
    }
  }

  // ----- x-ray: the hit areas the rules actually use, and a few numbers -----

  function drawXray(deltaMS) {
    const ours = { width: 1.5 / ui.field.scale, color: 0x7dffc8, alpha: 0.9 };
    const theirs = { width: 1.5 / ui.field.scale, color: 0xff7a6a, alpha: 0.9 };

    xrayLayer.clear();
    for (const asteroid of asteroids) {
      xrayLayer.circle(asteroid.x, asteroid.y, asteroid.hitRadius).stroke(ours);
    }
    if (boss && boss.visible) {
      xrayLayer.circle(boss.x, boss.y, boss.hitRadius).stroke(theirs);
      xrayLayer.moveTo(boss.x, boss.y + BOSS_RADIUS).lineTo(boss.x, fieldHeight).stroke({ ...theirs, alpha: 0.25 });
    }
    if (ship.visible) {
      xrayLayer.rect(ship.x - SHIP_HIT_HALF_WIDTH, ship.y - SHIP_HIT_HALF_HEIGHT, SHIP_HIT_HALF_WIDTH * 2, SHIP_HIT_HALF_HEIGHT * 2).stroke(ours);
    }
    for (const bullet of bullets) {
      xrayLayer.rect(bullet.x - PLAYER_BULLET_HALF_WIDTH, bullet.y - PLAYER_BULLET_HALF_HEIGHT, PLAYER_BULLET_HALF_WIDTH * 2, PLAYER_BULLET_HALF_HEIGHT * 2).stroke(ours);
    }
    for (const bullet of bossBullets) {
      xrayLayer.rect(bullet.x - BOSS_BULLET_HALF_WIDTH, bullet.y - BOSS_BULLET_HALF_HEIGHT, BOSS_BULLET_HALF_WIDTH * 2, BOSS_BULLET_HALF_HEIGHT * 2).stroke(theirs);
    }

    xrayTextClock -= deltaMS;
    if (xrayTextClock > 0) {
      return;
    }
    xrayTextClock = 200;
    const rows = [
      `fps        ${Math.round(app.ticker.FPS)}`,
      `field      ${fieldWidth}x${fieldHeight}, scale ${ui.field.scale.toFixed(2)}, res ${ui.field.resolution}`,
      `asteroids  ${asteroids.length}/${ASTEROID_COUNT}`,
      `bullets    ${bullets.length} ours, ${bossBullets.length} theirs`,
      `particles  ${fx.count()}`,
      `time left  ${timeLeft.toFixed(2)} s`,
    ];
    if (boss) {
      const nextShot = Math.max(0, BOSS_SHOOT_INTERVAL - bossShootTimer).toFixed(0);
      rows.push(`boss       hp ${bossHp}/${BOSS_MAX_HP}, ${bossIsMoving ? 'moving' : 'holding'}, fires in ${nextShot} ms`);
    }
    ui.setXrayText(rows.join('\n'));
  }

  function firePlayerShot() {
    if (!gameStarted || gameEnded) {
      return;
    }

    if (paused) {
      return;
    }

    if (shotsLeft <= 0) {
      ui.denyShot();
      audio.play('deny');
      return;
    }

    createPlayerBullet();
    shotsLeft -= 1;
    ui.setShots(shotsLeft);
  }

  // ----- animation that runs whether or not a level is in progress -----

  function animateScene(delta, deltaMS) {
    sceneTime += deltaMS;
    scenery.update(delta, deltaMS);

    for (const asteroid of asteroids) {
      asteroid.rotation = asteroid.baseRotation
        + Math.sin(sceneTime * asteroid.swaySpeed + asteroid.swayPhase) * 0.07;

      if (asteroid.appear < 1) {
        asteroid.appear = Math.min(1, asteroid.appear + deltaMS / 450);
        const shown = Math.max(0, asteroid.appear);
        const eased = 1 - (1 - shown) * (1 - shown);
        asteroid.alpha = eased;
        asteroid.scale.set(asteroid.baseScale * (0.72 + 0.28 * eased));
      }
    }

    shipRecoil *= 0.82 ** delta;
    shipBody.y = shipRecoil * 5;
    for (const flame of shipFlames) {
      const flicker = Math.random();
      flame.scale.set(0.15 + flicker * 0.03, 0.3 + flicker * 0.14);
      flame.alpha = 0.75 + flicker * 0.25;
    }

    if (boss && boss.visible) {
      boss.appear = Math.min(1, boss.appear + deltaMS / 500);
      boss.alpha = boss.appear;

      const charge = gameEnded ? 0 : bossShootTimer / BOSS_SHOOT_INTERVAL;
      boss.eye.scale.set(0.3 + 0.36 * charge * charge);
      boss.eye.alpha = 0.55 + 0.45 * charge;

      boss.flash = Math.max(0, boss.flash - deltaMS / 280);
      boss.hitFlash.alpha = boss.flash * 0.9;
      const jolt = fx.calm ? 0 : boss.flash * boss.flash * 7;
      const hover = fx.calm ? 0 : Math.sin(sceneTime / 600) * 2.5;
      boss.body.position.set(randomBetween(-jolt, jolt), hover + randomBetween(-jolt, jolt));

      // a damaged gunship smokes and throws sparks
      if (bossHp <= BOSS_MAX_HP / 2) {
        bossDamageClock -= deltaMS;
        if (bossDamageClock <= 0) {
          bossDamageClock = bossHp <= 1 ? randomBetween(110, 240) : randomBetween(320, 640);
          fx.damageSmoke(boss.x + randomBetween(-32, 32), boss.y + randomBetween(-32, 32));
        }
      }
    }

    fx.update(delta, deltaMS);
  }

  function emitTrails(deltaMS) {
    emberClock += deltaMS;
    if (emberClock < 30) {
      return;
    }

    emberClock = 0;
    for (const bullet of bullets) {
      fx.ember(bullet.x, bullet.y + 16, COLORS.ember);
    }
    for (const bullet of bossBullets) {
      if (Math.random() < 0.5) {
        fx.ember(bullet.x, bullet.y - 12, COLORS.enemy);
      }
    }
  }

  // shots still in the air when the game ends burn out instead of hanging frozen
  function fadeLeftoverBullets(delta) {
    for (const bullet of bullets) {
      bullet.alpha = Math.max(0, bullet.alpha - 0.08 * delta);
    }
    for (const bullet of bossBullets) {
      bullet.alpha = Math.max(0, bullet.alpha - 0.08 * delta);
    }
  }

  // ----- window size -----

  ui.onFieldChange((field) => {
    const scaleX = field.width / fieldWidth;
    const scaleY = field.height / fieldHeight;

    fieldWidth = field.width;
    fieldHeight = field.height;
    app.renderer.resize(fieldWidth, fieldHeight, field.resolution);
    scenery.layout(fieldWidth, fieldHeight, field.resolution);

    // the field changed shape (the phone was turned): keep everything in the same relative place
    if (scaleX !== 1 || scaleY !== 1) {
      for (const item of [...asteroids, ...bullets, ...bossBullets]) {
        item.x *= scaleX;
        item.y *= scaleY;
      }
      ship.x = Math.max(SHIP_BOUND_MARGIN, Math.min(fieldWidth - SHIP_BOUND_MARGIN, ship.x * scaleX));
      ship.y = fieldHeight - SHIP_BOTTOM_OFFSET;
      if (boss) {
        boss.x = Math.max(BOSS_RADIUS + 20, Math.min(fieldWidth - BOSS_RADIUS - 20, boss.x * scaleX));
        updateBossHpBar();
      }
    }

    // a resized canvas is blank, and on pause the stopped ticker will not redraw it
    if (paused) {
      app.render();
    }
  });

  // ----- input -----

  spawnRandomAsteroids();

  // Keys are read by their place on the keyboard (event.code), so P, M and X work in any layout.
  // Shortcuts with Ctrl, Cmd or Alt belong to the browser: Ctrl+P prints, it does not pause.
  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }

    const key = event.code;

    if (key === 'Escape' || key === 'KeyP') {
      if (!event.repeat) {
        setPaused(!paused);
      }
      return;
    }
    if (key === 'KeyM') {
      if (!event.repeat) {
        toggleSound();
      }
      return;
    }
    if (key === 'KeyX') {
      if (!event.repeat) {
        toggleXray();
      }
      return;
    }

    if ((key === 'Enter' || key === 'NumpadEnter') && !event.repeat) {
      if (paused) {
        setPaused(false);
      } else if (!gameStarted) {
        startGame();
      } else {
        restartGame();
      }
      return;
    }

    if (!gameStarted) {
      if (key === 'Space' && !event.repeat) {
        event.preventDefault();
        startGame();
      }
      return;
    }

    if (gameEnded || paused) {
      if (key === 'Space') {
        event.preventDefault();
      }
      return;
    }

    if (key in keys) {
      event.preventDefault();
      keys[key] = true;
    }

    if (key === 'Space') {
      event.preventDefault();
      if (!event.repeat) {
        firePlayerShot();
      }
    }
  });

  window.addEventListener('keyup', (event) => {
    if (event.code in keys) {
      keys[event.code] = false;
    }
  });

  window.addEventListener('blur', () => {
    keys.ArrowLeft = false;
    keys.ArrowRight = false;
  });

  ui.onStart(startGame);
  ui.onRestart(restartGame);
  ui.onResume(() => setPaused(false));
  ui.onPauseButton(() => setPaused(true));
  ui.onSoundButton(toggleSound);

  // a hidden tab pauses the level, so the clock does not run out behind the player's back
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      setPaused(true);
    }
  });

  if (xrayOn) {
    ui.setXray(true);
    xrayLayer.visible = true;
  }
  ui.bindPad({
    onLeft: (down) => { keys.ArrowLeft = down && gameStarted && !gameEnded && !paused; },
    onRight: (down) => { keys.ArrowRight = down && gameStarted && !gameEnded && !paused; },
    onFire: firePlayerShot,
  });

  // ----- game loop -----

  app.ticker.add((ticker) => {
    const delta = ticker.deltaTime;

    if (paused) {
      return;
    }

    animateScene(delta, ticker.deltaMS);
    if (xrayOn) {
      drawXray(ticker.deltaMS);
    }

    if (!gameStarted) {
      return;
    }

    if (gameEnded) {
      fadeLeftoverBullets(delta);
      return;
    }

    levelElapsedMS += ticker.deltaMS;
    timeLeft = Math.max(0, GAME_TIME_SEC - levelElapsedMS / 1000);
    ui.setTime(timeLeft);

    // the last ten seconds tick
    const second = Math.ceil(timeLeft);
    if (second <= 10 && second > 0 && second !== lastTickSecond) {
      lastTickSecond = second;
      audio.play('tick');
    }

    let targetAngle = 0;

    if (keys.ArrowLeft) {
      ship.x -= SHIP_SPEED * delta;
      targetAngle = -SHIP_MAX_TILT;
    } else if (keys.ArrowRight) {
      ship.x += SHIP_SPEED * delta;
      targetAngle = SHIP_MAX_TILT;
    }

    ship.x = Math.max(SHIP_BOUND_MARGIN, Math.min(fieldWidth - SHIP_BOUND_MARGIN, ship.x));
    ship.angle += (targetAngle - ship.angle) * SHIP_TILT_LERP;

    updatePlayerBullets(delta);

    if (currentLevel === 1) {
      checkLevel1Complete();
      checkLevel1Lose();
    }

    if (currentLevel === 2) {
      // the win is settled first: once the gunship is down, its last shots cannot take the ship with it
      checkLevel2Win();
      if (!gameEnded) {
        updateBoss(delta, ticker.deltaMS);
        updateBossBullets(delta);
        checkLevel2Lose();
      }
    }

    emitTrails(ticker.deltaMS);
  });

  // Read-only view of the game for automated playthroughs: open the page with ?debug
  if (new URLSearchParams(window.location.search).has('debug')) {
    window.__arcadeShooter = {
      snapshot: () => ({
        started: gameStarted,
        ended: gameEnded,
        paused,
        sound: audio.isEnabled(),
        xray: xrayOn,
        level: currentLevel,
        timeLeft,
        shotsLeft,
        bossHp,
        field: { width: fieldWidth, height: fieldHeight },
        ship: { x: ship.x, y: ship.y },
        asteroids: asteroids.map((asteroid) => ({ x: asteroid.x, y: asteroid.y, r: asteroid.hitRadius })),
        bullets: bullets.map((bullet) => ({ x: bullet.x, y: bullet.y })),
        boss: boss ? { x: boss.x, y: boss.y, moving: bossIsMoving, direction: bossMoveDirection } : null,
        bossBullets: bossBullets.map((bullet) => ({ x: bullet.x, y: bullet.y })),
        particles: fx.count(),
      }),
    };
  }

  // Show the title once the fonts are in, so the first frame is already set in them.
  await Promise.race([
    document.fonts ? document.fonts.ready : Promise.resolve(),
    new Promise((resolve) => setTimeout(resolve, 1500)),
  ]);
  ui.setShots(shotsLeft);
  ui.setTime(timeLeft);
  ui.showTitle();
}

// No WebGL, a missing PixiJS file or a sprite that failed to load: say so instead of "Loading" forever.
function showLoadError(error) {
  console.error(error);
  const loading = document.getElementById('loading');
  loading.textContent = 'The game could not load. Reload the page to try again.';
  loading.setAttribute('role', 'alert');
  loading.classList.add('loading--error');
}

window.addEventListener('DOMContentLoaded', () => {
  initGame().catch(showLoadError);
});
