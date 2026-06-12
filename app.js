async function initGame() { 
  const CANVAS_WIDTH = 1280;
  const CANVAS_HEIGHT = 720;
  const SHIP_TEXTURE_PATH = './assets/ship.png';
  const BG_TEXTURE_PATH = './assets/bg.jpg';
  const SHIP_DISPLAY_SIZE = 85;
  const SHIP_MAX_TILT = 18;
  const SHIP_TILT_LERP = 0.2;
  const SHIP_SPEED = 5;
  const SHIP_HIT_HALF_WIDTH = 30;
  const SHIP_HIT_HALF_HEIGHT = 30;
  const SHIP_BOUND_MARGIN = SHIP_DISPLAY_SIZE/2 + 5;
  const PLAYER_BULLET_HALF_WIDTH = 3;
  const PLAYER_BULLET_HALF_HEIGHT = 8;
  const BOSS_BULLET_HALF_WIDTH = 4;
  const BOSS_BULLET_HALF_HEIGHT = 8;
  const BULLET_SPEED = 12;  
  const MAX_SHOTS = 10;
  const GAME_TIME_SEC = 60;
  const ASTEROID_COUNT = 1;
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

  const app = new PIXI.Application();
  await app.init({
    backgroundColor: 0x000000,
    antialias: true,
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
    autoDensity: true,
  });

  app.canvas.style.display = 'block';
  document.getElementById('app').appendChild(app.canvas);

  app.stage.sortableChildren = true;

  await PIXI.Assets.load([SHIP_TEXTURE_PATH, BG_TEXTURE_PATH]);
  const shipTexture = PIXI.Assets.get(SHIP_TEXTURE_PATH);
  const bgTexture = PIXI.Assets.get(BG_TEXTURE_PATH);

  const background = new PIXI.Sprite(bgTexture);
  background.width = CANVAS_WIDTH;
  background.height = CANVAS_HEIGHT;
  background.zIndex = 0;
  app.stage.addChild(background);

  const hudStyle = new PIXI.TextStyle({
    fill: '#ffffff',
    fontSize: 20,
    fontFamily: 'Arial',
  });

  const levelText = new PIXI.Text('Level: 1', hudStyle);
  levelText.x = 16;
  levelText.y = 16;
  levelText.zIndex = 100;
  app.stage.addChild(levelText);

  const timerText = new PIXI.Text(`Time: ${GAME_TIME_SEC}`, hudStyle);
  timerText.x = 16;
  timerText.y = 44;
  timerText.zIndex = 100;
  app.stage.addChild(timerText);

  const shotsText = new PIXI.Text(`Shots: ${MAX_SHOTS}`, hudStyle);
  shotsText.x = 16;
  shotsText.y = 72;
  shotsText.zIndex = 100;
  app.stage.addChild(shotsText);

  const ship = new PIXI.Sprite(shipTexture);
  ship.anchor.set(0.5);
  ship.width = SHIP_DISPLAY_SIZE;
  ship.height = SHIP_DISPLAY_SIZE;
  ship.x = CANVAS_WIDTH / 2;
  ship.y = CANVAS_HEIGHT - 80;
  ship.zIndex = 20;
  app.stage.addChild(ship);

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
  let gameEnded = false;
  let levelStartTime = Date.now();

  let boss = null;
  let bossHp = BOSS_MAX_HP;
  let bossHpBarBg = null;
  let bossHpBarFill = null;
  let bossShootTimer = 0;
  let bossStateTimer = 0;
  let bossIsMoving = false;
  let bossMoveDirection = 1;

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function resetLevelTimer() {
    levelStartTime = Date.now();
    timeLeft = GAME_TIME_SEC;
    timerText.text = `Time: ${GAME_TIME_SEC}`;
  }

  function resetShots() {
    shotsLeft = MAX_SHOTS;
    shotsText.text = `Shots: ${shotsLeft}`;
  }

  function clearPlayerBullets() {
    for (let i = bullets.length - 1; i >= 0; i -= 1) {
      app.stage.removeChild(bullets[i]);
      bullets[i].destroy();
      bullets.splice(i, 1);
    }
  }

  function clearBossBullets() {
    for (let i = bossBullets.length - 1; i >= 0; i -= 1) {
      app.stage.removeChild(bossBullets[i]);
      bossBullets[i].destroy();
      bossBullets.splice(i, 1);
    }
  }

  function createAsteroid(x, y, radius) {
    const asteroid = new PIXI.Graphics()
      .circle(0, 0, radius)
      .fill(0x888888);
    asteroid.x = x;
    asteroid.y = y;
    asteroid.hitRadius = radius;
    asteroid.zIndex = 10;
    app.stage.addChild(asteroid);
    asteroids.push(asteroid);
  }

  function spawnRandomAsteroids() {
    let attempts = 0;

    while (asteroids.length < ASTEROID_COUNT && attempts < 300) {
      attempts += 1;

      const radius = Math.round(randomBetween(ASTEROID_MIN_RADIUS, ASTEROID_MAX_RADIUS));
      const x = randomBetween(radius + 20, CANVAS_WIDTH - radius - 20);
      const y = randomBetween(radius + 60, CANVAS_HEIGHT * 0.55);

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
    const bullet = new PIXI.Graphics()
      .rect(-3, -8, 6, 16)
      .fill(0xffff00);

    bullet.x = ship.x;
    bullet.y = ship.y - SHIP_DISPLAY_SIZE / 2 + 5;
    bullet.zIndex = 15;
    app.stage.addChild(bullet);
    bullets.push(bullet);
  }

  function destroyPlayerBullet(index) {
    const bullet = bullets[index];
    app.stage.removeChild(bullet);
    bullet.destroy();
    bullets.splice(index, 1);
  }

  function destroyBossBullet(index) {
    const bullet = bossBullets[index];
    app.stage.removeChild(bullet);
    bullet.destroy();
    bossBullets.splice(index, 1);
  }

  function destroyAsteroid(index) {
    const asteroid = asteroids[index];
    app.stage.removeChild(asteroid);
    asteroid.destroy();
    asteroids.splice(index, 1);
  }

  function createBoss() {
    boss = new PIXI.Graphics()
      .circle(0, 0, BOSS_RADIUS)
      .fill(0xcc2222);
    boss.x = CANVAS_WIDTH / 2;
    boss.y = 160;
    boss.hitRadius = BOSS_RADIUS;
    boss.zIndex = 10;
    app.stage.addChild(boss);

    bossHp = BOSS_MAX_HP;
    bossHpBarBg = new PIXI.Graphics()
      .rect(0, 0, BOSS_HP_BAR_WIDTH, 10)
      .fill(0x444444);
    bossHpBarFill = new PIXI.Graphics()
      .rect(0, 0, BOSS_HP_BAR_WIDTH, 10)
      .fill(0x22ff22);
    bossHpBarBg.zIndex = 11;
    bossHpBarFill.zIndex = 12;
    app.stage.addChild(bossHpBarBg);
    app.stage.addChild(bossHpBarFill);

    bossShootTimer = 0;
    bossStateTimer = 0;
    bossIsMoving = false;
    bossMoveDirection = 1;
    updateBossHpBar();
  }

  function updateBossHpBar() {
    if (!boss || !bossHpBarBg || !bossHpBarFill) {
      return;
    }

    const fillWidth = (bossHp / BOSS_MAX_HP) * BOSS_HP_BAR_WIDTH;
    const barX = boss.x - BOSS_HP_BAR_WIDTH / 2;
    const barY = boss.y - BOSS_RADIUS - 24;

    bossHpBarFill.clear()
      .rect(0, 0, fillWidth, 10)
      .fill(0x22ff22);

    bossHpBarBg.x = barX;
    bossHpBarBg.y = barY;
    bossHpBarFill.x = barX;
    bossHpBarFill.y = barY;
  }

  function createBossBullet() {
    if (!boss) {
      return;
    }

    const bullet = new PIXI.Graphics()
      .rect(-4, -8, 8, 16)
      .fill(0xff4444);

    bullet.x = boss.x;
    bullet.y = boss.y + BOSS_RADIUS;
    bullet.zIndex = 15;
    app.stage.addChild(bullet);
    bossBullets.push(bullet);
  }

  function showEndMessage(message) {
    gameEnded = true;

    const endText = new PIXI.Text(message, {
      fill: '#ffffff',
      fontSize: 72,
      fontFamily: 'Arial',
      fontWeight: 'bold',
    });
    endText.anchor.set(0.5);
    endText.x = CANVAS_WIDTH / 2;
    endText.y = CANVAS_HEIGHT / 2;
    endText.zIndex = 200;
    app.stage.addChild(endText);
  }

  function startLevel2() {
    currentLevel = 2;
    levelText.text = 'Level: 2';
    clearPlayerBullets();
    resetShots();
    resetLevelTimer();
    createBoss();
  }

  function circleHit(x1, y1, r1, x2, y2, r2) {
    const dx = x1 - x2;
    const dy = y1 - y2;
    return Math.sqrt(dx * dx + dy * dy) < r1 + r2;
  }

  function boxHit(x1, y1, hw1, hh1, x2, y2, hw2, hh2) {
    return Math.abs(x1 - x2) < hw1 + hw2 && Math.abs(y1 - y2) < hh1 + hh2;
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
      showEndMessage('YOU LOSE');
      return;
    }

    if (shotsLeft === 0 && bullets.length === 0) {
      showEndMessage('YOU LOSE');
    }
  }

  function checkLevel2Lose() {
    if (bossHp <= 0) {
      return;
    }

    if (timeLeft <= 0) {
      showEndMessage('YOU LOSE');
      return;
    }

    if (shotsLeft === 0 && bullets.length === 0) {
      showEndMessage('YOU LOSE');
    }
  }

  function checkLevel2Win() {
    if (bossHp <= 0) {
      showEndMessage('YOU WIN');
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
      const rightLimit = CANVAS_WIDTH - BOSS_RADIUS - 20;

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
      bullets[i].y -= BULLET_SPEED * delta;

      if (bullets[i].y < -20) {
        destroyPlayerBullet(i);
        continue;
      }

      if (currentLevel === 1) {
        for (let j = asteroids.length - 1; j >= 0; j -= 1) {
          if (circleHit(
            bullets[i].x,
            bullets[i].y,
            PLAYER_BULLET_HALF_WIDTH,
            asteroids[j].x,
            asteroids[j].y,
            asteroids[j].hitRadius,
          )) {
            destroyPlayerBullet(i);
            destroyAsteroid(j);
            break;
          }
        }
      }

      if (currentLevel === 2 && boss && bossHp > 0) {
        if (circleHit(
          bullets[i].x,
          bullets[i].y,
          PLAYER_BULLET_HALF_WIDTH,
          boss.x,
          boss.y,
          boss.hitRadius,
        )) {
          destroyPlayerBullet(i);
          bossHp -= 1;
          updateBossHpBar();
        }
      }
    }
  }

  function updateBossBullets(delta) {
    for (let i = bossBullets.length - 1; i >= 0; i -= 1) {
      bossBullets[i].y += BOSS_BULLET_SPEED * delta;

      if (bossBullets[i].y > CANVAS_HEIGHT + 20) {
        destroyBossBullet(i);
        continue;
      }

      for (let j = bullets.length - 1; j >= 0; j -= 1) {
        if (boxHit(
          bossBullets[i].x,
          bossBullets[i].y,
          BOSS_BULLET_HALF_WIDTH,
          BOSS_BULLET_HALF_HEIGHT,
          bullets[j].x,
          bullets[j].y,
          PLAYER_BULLET_HALF_WIDTH,
          PLAYER_BULLET_HALF_HEIGHT,
        )) {
          destroyBossBullet(i);
          destroyPlayerBullet(j);
          break;
        }
      }

      if (bossBullets[i] && boxHit(
        bossBullets[i].x,
        bossBullets[i].y,
        BOSS_BULLET_HALF_WIDTH,
        BOSS_BULLET_HALF_HEIGHT,
        ship.x,
        ship.y,
        SHIP_HIT_HALF_WIDTH,
        SHIP_HIT_HALF_HEIGHT,
      )) {
        destroyBossBullet(i);
        showEndMessage('YOU LOSE');
        return;
      }
    }
  }

  spawnRandomAsteroids();

  window.addEventListener('keydown', (event) => {
    if (gameEnded) {
      return;
    }

    if (event.key in keys) {
      keys[event.key] = true;
    }

    if (event.key === ' ' && shotsLeft > 0 && !event.repeat) {
      event.preventDefault();
      createPlayerBullet();
      shotsLeft -= 1;
      shotsText.text = `Shots: ${shotsLeft}`;
    }
  });

  window.addEventListener('keyup', (event) => {
    if (event.key in keys) {
      keys[event.key] = false;
    }
  });

  app.ticker.add((ticker) => {
    const delta = ticker.deltaTime;

    if (gameEnded) {
      return;
    }

    const elapsedSec = (Date.now() - levelStartTime) / 1000;
    timeLeft = Math.max(0, GAME_TIME_SEC - elapsedSec);
    timerText.text = `Time: ${Math.ceil(timeLeft)}`;

    let targetAngle = 0;

    if (keys.ArrowLeft) {
      ship.x -= SHIP_SPEED * delta;
      targetAngle = -SHIP_MAX_TILT;
    } else if (keys.ArrowRight) {
      ship.x += SHIP_SPEED * delta;
      targetAngle = SHIP_MAX_TILT;
    }

    ship.x = Math.max(SHIP_BOUND_MARGIN, Math.min(CANVAS_WIDTH - SHIP_BOUND_MARGIN, ship.x));
    ship.angle += (targetAngle - ship.angle) * SHIP_TILT_LERP;

    updatePlayerBullets(delta);

    if (currentLevel === 1) {
      checkLevel1Complete();
      checkLevel1Lose();
    }

    if (currentLevel === 2) {
      updateBoss(delta, ticker.deltaMS);
      updateBossBullets(delta);
      checkLevel2Win();
      checkLevel2Lose();
    }
  });
}

window.addEventListener('DOMContentLoaded', initGame);
