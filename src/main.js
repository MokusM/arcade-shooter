// Arcade Shooter: the entry point. Builds the Pixi scene, the game state and the input,
// then starts the loop. Rules live in levels.js and collisions.js, tuning in config.js.
import { createFx, createScenery } from './fx.js';
import { createUi } from './ui.js';
import { createAudio } from './audio.js';
import { FIELD_LANDSCAPE, FIELD_PORTRAIT, RULES } from './config.js';
import { createState } from './state.js';
import { loadTextures } from './assets.js';
import { createPlayer } from './player.js';
import { spawnAsteroids } from './asteroids.js';
import { bindInput } from './input.js';
import { setXray } from './xray.js';
import { resizeField, startLoop } from './loop.js';
import { exposeDebug } from './debug.js';

async function initGame() {
  const ui = createUi({ landscape: FIELD_LANDSCAPE, portrait: FIELD_PORTRAIT, rules: RULES });
  const audio = createAudio();
  ui.setSound(audio.isEnabled());

  const app = new PIXI.Application();
  await app.init({
    backgroundColor: 0x000000,
    antialias: true,
    width: ui.field.width,
    height: ui.field.height,
    resolution: ui.field.resolution,
    autoDensity: false,
  });
  app.canvas.style.display = 'block';
  document.getElementById('app').appendChild(app.canvas);

  const textures = await loadTextures();

  // Scene graph: `world` is what the camera shakes; vignette and grain sit on the lens above it.
  const world = new PIXI.Container();
  const gameLayer = new PIXI.Container();
  gameLayer.sortableChildren = true;
  const fxLayer = new PIXI.Container();
  const fx = createFx({ world, layer: fxLayer });
  const scenery = createScenery({ bgTexture: textures.background, textures: fx.textures });
  // x-ray draws above everything that shakes
  const xrayLayer = new PIXI.Graphics();
  xrayLayer.visible = false;
  world.addChild(scenery.backdrop, gameLayer, fxLayer, xrayLayer);
  app.stage.addChild(world, scenery.overlay);
  scenery.layout(ui.field.width, ui.field.height, ui.field.resolution);

  const game = {
    state: createState(ui.field),
    app,
    ui,
    audio,
    fx,
    scenery,
    textures,
    layers: { game: gameLayer, xray: xrayLayer },
  };

  createPlayer(game);
  ui.onFieldChange((field) => resizeField(game, field));
  spawnAsteroids(game);
  bindInput(game);
  if (ui.xrayFromUrl) {
    setXray(game, true);
  }
  startLoop(game);
  exposeDebug(game);

  // Show the title once the fonts are in, so the first frame is already set in them.
  await Promise.race([
    document.fonts ? document.fonts.ready : Promise.resolve(),
    new Promise((resolve) => setTimeout(resolve, 1500)),
  ]);
  ui.setShots(game.state.shotsLeft);
  ui.setTime(game.state.timeLeft);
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
