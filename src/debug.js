import { RULES } from './config.js';

// Read-only view of the game for automated playthroughs: open the page with ?debug
export function exposeDebug({ state, audio, fx }) {
  if (!new URLSearchParams(window.location.search).has('debug')) {
    return;
  }

  const point = ({ x, y }) => ({ x, y });
  window.__arcadeShooter = {
    snapshot: () => ({
      started: state.started,
      ended: state.ended,
      paused: state.paused,
      sound: audio.isEnabled(),
      xray: state.xray,
      level: state.level,
      timeLeft: state.timeLeft,
      shotsLeft: state.shotsLeft,
      bossHp: state.boss ? state.boss.hp : RULES.bossHp,
      field: { width: state.field.width, height: state.field.height },
      ship: point(state.player),
      asteroids: state.asteroids.map((asteroid) => ({ x: asteroid.x, y: asteroid.y, r: asteroid.radius })),
      bullets: state.bullets.map(point),
      boss: state.boss
        ? { x: state.boss.x, y: state.boss.y, moving: state.boss.moving, direction: state.boss.direction }
        : null,
      bossBullets: state.bossBullets.map(point),
      particles: fx.count(),
    }),
  };
}
