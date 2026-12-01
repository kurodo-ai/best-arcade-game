// The screenshot scenes behind ?shot=start|play|frenzy|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot, so
// the frame is what a short game really looks like and the same seed always gives the same
// frame. The play and frenzy pilots fly well — they chase cores, keep their distance and
// dash out of trouble — while the end pilot is careless, so it is caught out once the waves
// speed up, as a hurried player is.

import { FIELD, PLAYER, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 22;
const FRENZY_SECONDS = 42;
const END_LIMIT_SECONDS = 600;

/** The nearest live drone, or null when the field is empty. */
function nearestEnemy(state) {
  let best = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    if (!e.active || e.spawnIn > 0) continue;
    const dx = e.x - state.player.x;
    const dy = e.y - state.player.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

/** The nearest live core, or null. */
function nearestCore(state) {
  let best = null;
  let bestD = Infinity;
  for (const c of state.cores) {
    if (!c.active) continue;
    const dx = c.x - state.player.x;
    const dy = c.y - state.player.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

/** The careful pilot: chase cores, keep a little distance from drones, dash when cornered. */
function carefulPilot(state) {
  const p = state.player;
  const core = nearestCore(state);
  const enemy = nearestEnemy(state);
  let tx = FIELD.width / 2;
  let ty = FIELD.height / 2;
  let aimX = p.x;
  let aimY = p.y - 100;
  if (enemy !== null) {
    aimX = enemy.x;
    aimY = enemy.y;
  }
  if (core !== null) {
    tx = core.x;
    ty = core.y;
  } else if (enemy !== null) {
    // Hold a firing distance: close in when far, back off when crowded.
    const dx = p.x - enemy.x;
    const dy = p.y - enemy.y;
    const d = Math.hypot(dx, dy) || 1;
    const want = 260;
    tx = p.x + (dx / d) * (d - want) * 0.6;
    ty = p.y + (dy / d) * (d - want) * 0.6;
  }
  tx = Math.max(40, Math.min(FIELD.width - 40, tx));
  ty = Math.max(40, Math.min(FIELD.height - 40, ty));
  const mx = tx > p.x + 12 ? 1 : tx < p.x - 12 ? -1 : 0;
  const my = ty > p.y + 12 ? 1 : ty < p.y - 12 ? -1 : 0;
  let dash = false;
  if (enemy !== null && p.dashCooldown <= 0) {
    const d = Math.hypot(enemy.x - p.x, enemy.y - p.y);
    if (d < PLAYER.radius + enemy.radius + 46) dash = true;
  }
  return { mx, my, aimX, aimY, firing: enemy !== null, dash };
}

/** The careless pilot: it fires, but drifts toward the middle and never dashes. */
function carelessPilot(state) {
  const p = state.player;
  const enemy = nearestEnemy(state);
  const mx = p.x < FIELD.width / 2 - 20 ? 1 : p.x > FIELD.width / 2 + 20 ? -1 : 0;
  const my = p.y < FIELD.height / 2 - 20 ? 1 : p.y > FIELD.height / 2 + 20 ? -1 : 0;
  return {
    mx, my,
    aimX: enemy !== null ? enemy.x : p.x,
    aimY: enemy !== null ? enemy.y : p.y - 100,
    firing: enemy !== null,
    dash: false,
  };
}

function runFor(world, seconds, pilot) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.step(STEP, pilot(world.state), false) & EVENT_OVER) return true;
  }
  return world.state.lives === 0;
}

/** Live enemies on the field right now. */
function liveEnemies(state) {
  let count = 0;
  for (const e of state.enemies) if (e.active) count += 1;
  return count;
}

/**
 * Nudge the scene forward until it reads as action, not a lull: the wave is under way, at
 * least three drones are on the field, and none of them is crossing the HUD band at the top.
 * At most a few extra seconds, so the scene stays the one the fixed run reached.
 */
function settleForAction(world, pilot) {
  const limit = Math.floor(6 / STEP);
  for (let i = 0; i < limit; i += 1) {
    const s = world.state;
    if (s.wavePhase !== 'breather' && liveEnemies(s) >= 3) {
      let clear = true;
      for (const e of s.enemies) {
        if (e.active && e.y < 110) { clear = false; break; }
      }
      if (clear) return;
    }
    if (world.step(STEP, pilot(s), false) & EVENT_OVER) return;
  }
}

/**
 * Set `world` to the named scene (start, play, frenzy or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'frenzy' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { mx: 0, my: 0, aimX: FIELD.width / 2, aimY: 0, firing: false, dash: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    const died = runFor(world, END_LIMIT_SECONDS, carelessPilot);
    return { screen: died ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'frenzy') {
    runFor(world, FRENZY_SECONDS, carefulPilot);
    if (world.state.lives > 0) settleForAction(world, carefulPilot);
    return { screen: world.state.lives === 0 ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  const died = runFor(world, PLAY_SECONDS, carefulPilot);
  if (died) {
    // The pilot died early: restage a shorter, safer run so the play shot shows live play.
    world.reset();
    runFor(world, 10, carefulPilot);
  }
  if (world.state.lives > 0) settleForAction(world, carefulPilot);
  return { screen: SCREEN_PLAY, best: world.state.score };
}
