import { COLORS } from './fx.js';
import { BOSS, RULES } from './config.js';
import { clamp, randomBetween } from './math.js';
import { fireBossBullet } from './bullets.js';

// The gunship of level 2: it holds still, then drifts sideways, turning at the edges,
// and fires straight down on a fixed beat.
export function createBoss(game) {
  const { state, textures, fx, layers } = game;
  const scale = (BOSS.radius * 2) / BOSS.spriteDiscPx;

  const hull = new PIXI.Sprite(textures.boss);
  hull.anchor.set(BOSS.spriteAnchor.x, BOSS.spriteAnchor.y);
  hull.scale.set(scale);

  // an additive copy of the hull, shown for a moment when a shot lands
  const hitFlash = new PIXI.Sprite(textures.boss);
  hitFlash.anchor.set(BOSS.spriteAnchor.x, BOSS.spriteAnchor.y);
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

  const sprite = new PIXI.Container();
  sprite.addChild(body);
  sprite.alpha = 0;
  sprite.zIndex = 10;
  layers.game.addChild(sprite);

  const hpBar = new PIXI.Graphics();
  hpBar.zIndex = 12;
  layers.game.addChild(hpBar);

  state.boss = {
    x: state.field.width / 2,
    y: BOSS.y,
    hp: RULES.bossHp,
    moving: false,
    direction: 1,
    shootTimer: 0,
    stateTimer: 0,
    // presentation
    flash: 0, // 1 right after a hit, fades to 0
    appear: 0, // fade-in, 0 to 1
    damageClock: 0, // time to the next puff of smoke once the hull is damaged
    wrecked: false, // the final blast went off: the hull is gone
    sprite,
    body,
    eye,
    hitFlash,
    hpBar,
  };
  drawHpBar(state.boss);
  syncBoss(game);
}

export function removeBoss({ state, layers }) {
  const { boss } = state;
  if (!boss) {
    return;
  }
  layers.game.removeChild(boss.sprite);
  boss.sprite.destroy({ children: true });
  layers.game.removeChild(boss.hpBar);
  boss.hpBar.destroy();
  state.boss = null;
}

// One segment per hit point.
function drawHpBar(boss) {
  const segmentWidth = (BOSS.hpBarWidth - BOSS.hpBarGap * (RULES.bossHp - 1)) / RULES.bossHp;

  boss.hpBar.clear();
  for (let i = 0; i < RULES.bossHp; i += 1) {
    boss.hpBar
      .rect(i * (segmentWidth + BOSS.hpBarGap), 0, segmentWidth, 5)
      .fill(i < boss.hp ? { color: COLORS.enemy } : { color: 0xece5d6, alpha: 0.2 });
  }
}

function edgeLimits(field) {
  return { left: BOSS.radius + BOSS.edgeMargin, right: field.width - BOSS.radius - BOSS.edgeMargin };
}

export function updateBoss(game, delta, deltaMS) {
  const { boss, field } = game.state;

  boss.stateTimer += deltaMS;
  if (!boss.moving && boss.stateTimer >= BOSS.idleTime) {
    boss.moving = true;
    boss.stateTimer = 0;
  } else if (boss.moving && boss.stateTimer >= BOSS.moveTime) {
    boss.moving = false;
    boss.stateTimer = 0;
  }

  if (boss.moving) {
    boss.x += BOSS.speed * boss.direction * delta;

    const limits = edgeLimits(field);
    if (boss.x <= limits.left) {
      boss.x = limits.left;
      boss.direction = 1;
    }
    if (boss.x >= limits.right) {
      boss.x = limits.right;
      boss.direction = -1;
    }
  }

  boss.shootTimer += deltaMS;
  if (boss.shootTimer >= BOSS.shootInterval) {
    boss.shootTimer = 0;
    fireBossBullet(game);
  }
}

// a shot landed at (x, y)
export function damageBoss({ state, fx, audio, ui, textures }, x, y) {
  const { boss } = state;
  fx.hitBoss(x, y, textures.debris);
  audio.play('bossHit');
  ui.vibrate(35);
  boss.flash = 1;
  boss.hp -= 1;
  drawHpBar(boss);
}

// The gunship goes down: a chain of blasts, then the hull disappears in the big one.
export function wreckBoss({ state, fx, audio, ui, textures }) {
  const { boss } = state;
  for (let i = 0; i < 5; i += 1) {
    fx.later(i * 150, () => audio.play('bossChain'));
  }
  fx.explodeBoss(boss.x, boss.y, BOSS.radius, textures.debris, () => {
    audio.play('bossDown');
    ui.vibrate([40, 30, 140]);
    if (state.boss) {
      state.boss.wrecked = true;
    }
  });
}

// the field changed shape: keep the gunship at the same relative place, inside its lane
export function fitBossToField({ state }, scaleX) {
  const { boss, field } = state;
  if (!boss) {
    return;
  }
  const limits = edgeLimits(field);
  boss.x = clamp(boss.x * scaleX, limits.left, limits.right);
}

// fade-in, the charging eye, the hit flash, a slight hover and, once damaged, smoke
export function animateBoss({ state, fx }, deltaMS) {
  const { boss } = state;
  if (!boss || boss.wrecked) {
    return;
  }

  boss.appear = Math.min(1, boss.appear + deltaMS / 500);
  boss.sprite.alpha = boss.appear;

  const charge = state.ended ? 0 : boss.shootTimer / BOSS.shootInterval;
  boss.eye.scale.set(0.3 + 0.36 * charge * charge);
  boss.eye.alpha = 0.55 + 0.45 * charge;

  boss.flash = Math.max(0, boss.flash - deltaMS / 280);
  boss.hitFlash.alpha = boss.flash * 0.9;
  const jolt = fx.calm ? 0 : boss.flash * boss.flash * 7;
  const hover = fx.calm ? 0 : Math.sin(state.sceneTime / 600) * 2.5;
  boss.body.position.set(randomBetween(-jolt, jolt), hover + randomBetween(-jolt, jolt));

  // a damaged gunship smokes and throws sparks
  if (boss.hp <= RULES.bossHp / 2) {
    boss.damageClock -= deltaMS;
    if (boss.damageClock <= 0) {
      boss.damageClock = boss.hp <= 1 ? randomBetween(110, 240) : randomBetween(320, 640);
      fx.damageSmoke(boss.x + randomBetween(-32, 32), boss.y + randomBetween(-32, 32));
    }
  }
}

export function syncBoss({ state }) {
  const { boss } = state;
  if (!boss) {
    return;
  }
  boss.sprite.position.set(boss.x, boss.y);
  boss.sprite.visible = !boss.wrecked;
  // the bar goes with the last hit point
  boss.hpBar.visible = boss.hp > 0;
  boss.hpBar.position.set(boss.x - BOSS.hpBarWidth / 2, boss.y - BOSS.radius - 24);
}
