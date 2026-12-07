// Visual layer of Arcade Shooter: generated textures, a pooled particle system,
// tracers, explosions, screen shake and the scenery around the playfield.
// Nothing in this file changes game state; the game modules call it on game events.

const TAU = Math.PI * 2;
const MAX_PARTICLES = 520;

const rand = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export const COLORS = {
  tracer: 0xffb347,
  tracerCore: 0xfff3d6,
  enemy: 0xff4a36,
  enemyCore: 0xffe0d8,
  spark: 0xffd9a0,
  ember: 0xff9a3c,
  dust: 0x8f8a82,
  soot: 0x3b3b44,
  engine: 0x86c8ff,
};

function canvasTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  return PIXI.Texture.from(canvas);
}

function starTile(count, minRadius, maxRadius, glints) {
  return canvasTexture(512, 512, (ctx) => {
    for (let i = 0; i < count; i += 1) {
      const warm = Math.random() < 0.25;
      ctx.fillStyle = warm
        ? `rgba(255, 236, 214, ${rand(0.25, 0.9)})`
        : `rgba(214, 228, 255, ${rand(0.25, 0.9)})`;
      ctx.beginPath();
      ctx.arc(rand(6, 506), rand(6, 506), rand(minRadius, maxRadius), 0, TAU);
      ctx.fill();
    }
    for (let i = 0; i < glints; i += 1) {
      const x = rand(12, 500);
      const y = rand(12, 500);
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 7);
      glow.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      glow.addColorStop(0.25, 'rgba(190, 214, 255, 0.4)');
      glow.addColorStop(1, 'rgba(190, 214, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 7, y - 7, 14, 14);
    }
  });
}

function buildTextures() {
  return {
    // soft round light: flashes, glows, embers
    glow: canvasTexture(128, 128, (ctx, w) => {
      const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      g.addColorStop(0, 'rgba(255, 255, 255, 1)');
      g.addColorStop(0.22, 'rgba(255, 255, 255, 0.6)');
      g.addColorStop(0.55, 'rgba(255, 255, 255, 0.14)');
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, w);
    }),

    // a streak that is bright at its right end: sparks and tracer tails
    streak: canvasTexture(96, 12, (ctx, w, h) => {
      const along = ctx.createLinearGradient(0, 0, w, 0);
      along.addColorStop(0, 'rgba(255, 255, 255, 0)');
      along.addColorStop(0.7, 'rgba(255, 255, 255, 0.75)');
      along.addColorStop(1, 'rgba(255, 255, 255, 1)');
      ctx.fillStyle = along;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'destination-in';
      const across = ctx.createLinearGradient(0, 0, 0, h);
      across.addColorStop(0, 'rgba(0, 0, 0, 0)');
      across.addColorStop(0.5, 'rgba(0, 0, 0, 1)');
      across.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = across;
      ctx.fillRect(0, 0, w, h);
    }),

    // shock wave
    ring: canvasTexture(256, 256, (ctx) => {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 5;
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(128, 128, 108, 0, TAU);
      ctx.stroke();
    }),

    // lumpy puff: dust and smoke
    smoke: canvasTexture(128, 128, (ctx) => {
      for (let i = 0; i < 7; i += 1) {
        const x = 64 + rand(-20, 20);
        const y = 64 + rand(-20, 20);
        const r = rand(22, 40);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
      }
    }),

    // white-hot capsule: the body of a tracer round
    core: canvasTexture(24, 72, (ctx) => {
      ctx.strokeStyle = '#ffffff';
      ctx.lineCap = 'round';
      ctx.lineWidth = 10;
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 5;
      ctx.beginPath();
      ctx.moveTo(12, 13);
      ctx.lineTo(12, 59);
      ctx.stroke();
    }),

    starsFar: starTile(110, 0.4, 0.95, 0),
    starsNear: starTile(26, 0.8, 1.5, 5),

    vignette: canvasTexture(256, 256, (ctx) => {
      const g = ctx.createRadialGradient(128, 128, 128 * 0.66, 128, 128, 128 * 1.3);
      g.addColorStop(0, 'rgba(0, 0, 0, 0)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0.62)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
    }),

    // film grain: black and white specks with a random, low alpha
    grain: canvasTexture(256, 256, (ctx) => {
      const image = ctx.createImageData(256, 256);
      for (let i = 0; i < image.data.length; i += 4) {
        const value = Math.random() < 0.5 ? 0 : 255;
        image.data[i] = value;
        image.data[i + 1] = value;
        image.data[i + 2] = value;
        image.data[i + 3] = Math.random() * 30;
      }
      ctx.putImageData(image, 0, 0);
    }),
  };
}

// ---------------------------------------------------------------------------
// Scenery: dimmed backdrop, two drifting star layers, vignette and grain.
// ---------------------------------------------------------------------------

export function createScenery({ bgTexture, textures }) {
  const OVERSCAN = 24; // the backdrop is larger than the field, so shake never shows an edge
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const backdrop = new PIXI.Container();
  const overlay = new PIXI.Container();

  const bg = new PIXI.Sprite(bgTexture);
  bg.anchor.set(0.5);
  bg.tint = 0xe4e6ee;

  const starsFar = new PIXI.TilingSprite({ texture: textures.starsFar, width: 16, height: 16 });
  starsFar.blendMode = 'add';
  starsFar.alpha = 0.6;

  const starsNear = new PIXI.TilingSprite({ texture: textures.starsNear, width: 16, height: 16 });
  starsNear.blendMode = 'add';
  starsNear.alpha = 0.6;

  backdrop.addChild(bg, starsFar, starsNear);

  const vignette = new PIXI.Sprite(textures.vignette);
  const grain = new PIXI.TilingSprite({ texture: textures.grain, width: 16, height: 16 });
  grain.alpha = 0.42;
  overlay.addChild(vignette, grain);

  let grainClock = 0;

  function layout(width, height, resolution) {
    const fullWidth = width + OVERSCAN * 2;
    const fullHeight = height + OVERSCAN * 2;
    bg.scale.set(Math.max(fullWidth / bgTexture.width, fullHeight / bgTexture.height));
    bg.position.set(width / 2, height / 2);
    for (const layer of [starsFar, starsNear]) {
      layer.position.set(-OVERSCAN, -OVERSCAN);
      layer.width = fullWidth;
      layer.height = fullHeight;
    }
    vignette.width = width;
    vignette.height = height;
    grain.width = width;
    grain.height = height;
    grain.tileScale.set(1 / resolution); // one speck per device pixel
  }

  function update(delta, deltaMS) {
    starsFar.tilePosition.y += 0.12 * delta;
    starsNear.tilePosition.y += 0.4 * delta;
    grainClock += deltaMS;
    if (!calm && grainClock > 50) {
      grainClock = 0;
      grain.tilePosition.set(Math.floor(rand(0, 256)), Math.floor(rand(0, 256)));
    }
  }

  return { backdrop, overlay, layout, update };
}

// ---------------------------------------------------------------------------
// Effects
// ---------------------------------------------------------------------------

export function createFx({ world, layer }) {
  const textures = buildTextures();
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const particles = [];
  const free = [];
  const timers = [];
  let clock = 0;

  let shakeAmp = 0;
  let shakeLeft = 0;
  let shakeTotal = 1;

  function spawn(texture, o) {
    if (particles.length >= MAX_PARTICLES) {
      return;
    }
    const sprite = free.pop() || new PIXI.Sprite();
    const sx0 = o.sx0 ?? 1;
    const sy0 = o.sy0 ?? sx0;
    sprite.texture = texture;
    sprite.anchor.set(o.anchorX ?? 0.5, 0.5);
    sprite.blendMode = o.add ? 'add' : 'normal';
    sprite.tint = o.tint ?? 0xffffff;
    sprite.position.set(o.x, o.y);
    sprite.rotation = o.rotation ?? 0;
    sprite.alpha = o.alpha0 ?? 1;
    sprite.scale.set(sx0, sy0);
    sprite.visible = true;
    layer.addChild(sprite);
    particles.push({
      sprite,
      age: 0,
      life: o.life,
      vx: o.vx ?? 0,
      vy: o.vy ?? 0,
      drag: o.drag ?? 1,
      spin: o.spin ?? 0,
      align: o.align ?? false,
      sx0,
      sy0,
      sx1: o.sx1 ?? sx0,
      sy1: o.sy1 ?? o.sx1 ?? sy0,
      alpha0: o.alpha0 ?? 1,
      alpha1: o.alpha1 ?? 0,
      fadeFrom: o.fadeFrom ?? 0,
    });
  }

  function release(index) {
    const { sprite } = particles[index];
    sprite.visible = false;
    layer.removeChild(sprite);
    free.push(sprite);
    particles.splice(index, 1);
  }

  // ----- building blocks -----

  function flash(x, y, radius, tint, life = 240) {
    spawn(textures.glow, {
      x, y, tint, life, add: true,
      sx0: (radius * 2.4) / 128,
      sx1: (radius * (calm ? 2.4 : 5.2)) / 128,
      alpha0: calm ? 0.4 : 1,
    });
  }

  function ring(x, y, radius, tint, life = 380) {
    spawn(textures.ring, {
      x, y, tint, life, add: true,
      sx0: 0.08,
      sx1: radius / 108,
      alpha0: 0.75,
    });
  }

  function sparks(x, y, count, { speedMin, speedMax, tints, angle = 0, spread = TAU, lifeMin = 280, lifeMax = 620, length = 0.5 }) {
    for (let i = 0; i < count; i += 1) {
      const direction = angle + rand(-spread / 2, spread / 2);
      const speed = rand(speedMin, speedMax);
      spawn(textures.streak, {
        x, y, add: true,
        tint: pick(tints),
        anchorX: 1,
        rotation: direction,
        vx: Math.cos(direction) * speed,
        vy: Math.sin(direction) * speed,
        drag: 0.93,
        align: true,
        life: rand(lifeMin, lifeMax),
        sx0: length * rand(0.6, 1.2),
        sx1: 0.04,
        sy0: rand(0.28, 0.5),
        sy1: 0.12,
        fadeFrom: 0.4,
      });
    }
  }

  function puffs(x, y, count, radius, tint, alpha = 0.45) {
    for (let i = 0; i < count; i += 1) {
      spawn(textures.smoke, {
        x: x + rand(-radius, radius) * 0.4,
        y: y + rand(-radius, radius) * 0.4,
        tint,
        rotation: rand(0, TAU),
        spin: rand(-0.012, 0.012),
        vx: rand(-0.5, 0.5),
        vy: rand(-0.5, 0.5),
        drag: 0.98,
        life: rand(700, 1150),
        sx0: (radius / 64) * rand(0.5, 0.8),
        sx1: (radius / 64) * rand(1.5, 2.2),
        alpha0: alpha,
      });
    }
  }

  // small tumbling copies of a sprite: rock chips, hull debris
  function chips(x, y, count, texture, size, tint, speedMax = 5) {
    for (let i = 0; i < count; i += 1) {
      const direction = rand(0, TAU);
      const speed = rand(1.4, speedMax);
      const scale = (size * rand(0.12, 0.3)) / texture.width;
      spawn(texture, {
        x, y, tint,
        rotation: rand(0, TAU),
        spin: rand(-0.16, 0.16),
        vx: Math.cos(direction) * speed,
        vy: Math.sin(direction) * speed,
        drag: 0.975,
        life: rand(700, 1300),
        sx0: scale,
        sx1: scale * 0.8,
        fadeFrom: 0.55,
      });
    }
  }

  function shake(amplitude, durationMS) {
    if (calm) {
      return;
    }
    const k = shakeLeft > 0 ? shakeLeft / shakeTotal : 0;
    if (amplitude >= shakeAmp * k * k) {
      shakeAmp = amplitude;
      shakeLeft = durationMS;
      shakeTotal = durationMS;
    }
  }

  function later(delayMS, run) {
    timers.push({ at: clock + delayMS, run });
  }

  // ----- game events -----

  const ROCK_SPARKS = [COLORS.spark, 0xffffff, COLORS.ember];
  const HULL_SPARKS = [COLORS.spark, 0xffffff, 0xff6a4a];

  function burstAsteroid(x, y, radius, texture) {
    flash(x, y, radius * 1.1, 0xff8a2e, 340);
    flash(x, y, radius * 0.55, 0xffe6b8, 190);
    ring(x, y, radius * 2.4, COLORS.spark, 400);
    sparks(x, y, 18, { speedMin: 3, speedMax: 12, tints: ROCK_SPARKS });
    chips(x, y, 8, texture, radius * 2, 0xd8d2c8);
    puffs(x, y, 4, radius, COLORS.dust);
    shake(5, 220);
  }

  function hitBoss(x, y, debris = []) {
    flash(x, y, 30, 0xff6a30, 300);
    flash(x, y, 13, 0xffe6c8, 160);
    ring(x, y, 48, 0xff8a6a, 300);
    sparks(x, y, 18, { speedMin: 3, speedMax: 12, tints: HULL_SPARKS, angle: Math.PI / 2, spread: 2.6 });
    puffs(x, y, 2, 18, COLORS.soot, 0.5);
    if (debris.length) {
      // a plate or two knocked off the hull
      chips(x, y, 2, pick(debris), 70, 0xffffff, 4);
    }
    shake(8, 280);
  }

  function clash(x, y) {
    flash(x, y, 13, 0xffffff, 170);
    ring(x, y, 30, 0xffc0a0, 260);
    sparks(x, y, 10, { speedMin: 2, speedMax: 8, tints: HULL_SPARKS, lifeMin: 200, lifeMax: 420, length: 0.35 });
    shake(2, 120);
  }

  function muzzle(x, y, enemy) {
    flash(x, y, enemy ? 9 : 10, enemy ? 0xff5a40 : 0xffc070, 110);
    if (!enemy) {
      sparks(x, y, 3, { speedMin: 2, speedMax: 6, tints: [COLORS.spark], angle: -Math.PI / 2, spread: 0.9, lifeMin: 120, lifeMax: 220, length: 0.25 });
    }
  }

  function ember(x, y, tint) {
    spawn(textures.glow, {
      x: x + rand(-1.5, 1.5),
      y,
      tint,
      add: true,
      vx: rand(-0.2, 0.2),
      vy: rand(-0.2, 0.2),
      life: rand(180, 320),
      sx0: 0.11,
      sx1: 0.02,
      alpha0: 0.7,
    });
  }

  function damageSmoke(x, y) {
    puffs(x, y, 1, 12, COLORS.soot, 0.55);
    if (Math.random() < 0.6) {
      sparks(x, y, 2, { speedMin: 1, speedMax: 5, tints: HULL_SPARKS, lifeMin: 160, lifeMax: 320, length: 0.25 });
    }
  }

  function explodeShip(x, y) {
    flash(x, y, 60, 0xbfe2ff, 460);
    flash(x, y, 26, 0xffffff, 200);
    ring(x, y, 150, 0x9fd0ff, 520);
    ring(x, y, 80, 0xffffff, 320);
    sparks(x, y, 36, { speedMin: 3, speedMax: 14, tints: [0xbfe2ff, 0xffffff, COLORS.spark], lifeMin: 320, lifeMax: 800 });
    puffs(x, y, 8, 40, COLORS.soot, 0.6);
    shake(14, 520);
  }

  // A chain of small blasts across the hull, then the big one. onBlast fires with the big one.
  function explodeBoss(x, y, radius, debris, onBlast) {
    for (let i = 0; i < 5; i += 1) {
      later(i * 150, () => {
        const px = x + rand(-radius, radius) * 0.7;
        const py = y + rand(-radius, radius) * 0.7;
        if (!calm) {
          flash(px, py, 26, 0xff7a34, 300);
          flash(px, py, 11, 0xffe6c8, 150);
          sparks(px, py, 10, { speedMin: 2, speedMax: 9, tints: HULL_SPARKS });
        }
        puffs(px, py, 2, 20, COLORS.soot, 0.55);
        shake(6, 200);
      });
    }
    later(780, () => {
      flash(x, y, radius * 2.2, 0xff7a34, 760);
      flash(x, y, radius * 1.1, 0xffe6c8, 380);
      ring(x, y, radius * 5, 0xffb38a, 700);
      ring(x, y, radius * 2.6, 0xffffff, 420);
      sparks(x, y, 60, { speedMin: 3, speedMax: 17, tints: HULL_SPARKS, lifeMin: 380, lifeMax: 1000, length: 0.6 });
      debris.forEach((texture) => chips(x, y, 2, texture, radius * 2.4, 0xffffff, 8));
      puffs(x, y, 12, radius, COLORS.soot, 0.6);
      shake(18, 720);
      onBlast();
    });
  }

  // ----- tracer rounds -----

  // A bullet is a small container: tail, glow and a white-hot core.
  // The tail trails behind: under a player's round, above an enemy's.
  function makeTracer(enemy) {
    const tracer = new PIXI.Container();

    const tail = new PIXI.Sprite(textures.streak);
    tail.anchor.set(1, 0.5);
    tail.rotation = enemy ? Math.PI / 2 : -Math.PI / 2;
    tail.scale.set(enemy ? 0.62 : 1.25, enemy ? 0.55 : 0.5);
    tail.tint = enemy ? COLORS.enemy : COLORS.tracer;
    tail.blendMode = 'add';
    tail.alpha = 0.85;

    const glow = new PIXI.Sprite(textures.glow);
    glow.anchor.set(0.5);
    glow.scale.set(enemy ? 0.42 : 0.38);
    glow.tint = enemy ? COLORS.enemy : COLORS.tracer;
    glow.blendMode = 'add';

    const core = new PIXI.Sprite(textures.core);
    core.anchor.set(0.5);
    core.width = enemy ? 9 : 7;
    core.height = enemy ? 22 : 24;
    core.tint = enemy ? COLORS.enemyCore : COLORS.tracerCore;

    tracer.addChild(tail, glow, core);
    return tracer;
  }

  // ----- frame update -----

  function update(delta, deltaMS) {
    clock += deltaMS;

    for (let i = timers.length - 1; i >= 0; i -= 1) {
      if (timers[i].at <= clock) {
        const [timer] = timers.splice(i, 1);
        timer.run();
      }
    }

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.age += deltaMS;
      const t = p.age / p.life;
      if (t >= 1) {
        release(i);
        continue;
      }
      const sprite = p.sprite;
      const slow = p.drag ** delta;
      p.vx *= slow;
      p.vy *= slow;
      sprite.x += p.vx * delta;
      sprite.y += p.vy * delta;
      if (p.align) {
        sprite.rotation = Math.atan2(p.vy, p.vx);
      } else {
        sprite.rotation += p.spin * delta;
      }
      const grow = 1 - (1 - t) * (1 - t);
      sprite.scale.set(p.sx0 + (p.sx1 - p.sx0) * grow, p.sy0 + (p.sy1 - p.sy0) * grow);
      const fade = t <= p.fadeFrom ? 0 : (t - p.fadeFrom) / (1 - p.fadeFrom);
      sprite.alpha = p.alpha0 + (p.alpha1 - p.alpha0) * fade;
    }

    if (shakeLeft > 0) {
      shakeLeft -= deltaMS;
      const k = Math.max(0, shakeLeft / shakeTotal);
      const amplitude = shakeAmp * k * k;
      world.position.set(rand(-amplitude, amplitude), rand(-amplitude, amplitude));
    } else if (world.x !== 0 || world.y !== 0) {
      world.position.set(0, 0);
    }
  }

  function reset() {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      release(i);
    }
    timers.length = 0;
    shakeLeft = 0;
    world.position.set(0, 0);
  }

  return {
    textures,
    calm,
    update,
    reset,
    later,
    makeTracer,
    muzzle,
    ember,
    burstAsteroid,
    hitBoss,
    clash,
    damageSmoke,
    explodeShip,
    explodeBoss,
    count: () => particles.length,
  };
}
