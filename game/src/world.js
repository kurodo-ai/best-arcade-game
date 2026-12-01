// The game's rules and state, with no drawing and no browser in it: the player's ship, its
// bullets, three kinds of drone, the cores they drop, waves, the combo chain, the dash, score,
// lives and the wave number. step() advances one fixed step and returns what happened as bit
// flags, so the caller can react without the world knowing about screens or sound. Pools are
// allocated once, at boot; nothing here allocates while the game runs.

import { BULLET, COMBO_MAX, COMBO_STEP, COMBO_WINDOW, CORE, ENEMY, FIELD, LIVES, PLAYER, POOL, WAVE } from './config.js';

export const KIND_DRIFTER = 'drifter';
export const KIND_DARTER = 'darter';
export const KIND_WEAVER = 'weaver';

export const EVENT_HIT = 1;
export const EVENT_KILL = 2;
export const EVENT_CORE = 4;
export const EVENT_WAVE = 8;
export const EVENT_OVER = 16;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function burst(state, rnd, x, y, color, count, speed) {
  for (let n = 0; n < count; n += 1) {
    const p = freeParticle(state);
    if (p === null) return;
    const angle = rnd() * Math.PI * 2;
    const v = speed * (0.3 + rnd() * 0.7);
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = Math.cos(angle) * v;
    p.vy = Math.sin(angle) * v;
    p.life = 0.4 + rnd() * 0.35;
    p.maxLife = p.life;
    p.size = 2 + rnd() * 3;
    p.color = color;
  }
}

function freeParticle(state) {
  for (let i = 0; i < state.particles.length; i += 1) {
    if (!state.particles[i].active) return state.particles[i];
  }
  return null;
}

function floater(state, x, y, text, color) {
  for (let i = 0; i < state.floaters.length; i += 1) {
    const f = state.floaters[i];
    if (f.active) continue;
    f.active = true;
    f.x = x;
    f.y = y;
    f.text = text;
    f.life = 0.9;
    f.color = color;
    return;
  }
}

function freeBullet(state) {
  for (let i = 0; i < state.bullets.length; i += 1) {
    if (!state.bullets[i].active) return state.bullets[i];
  }
  return null;
}

function freeEnemy(state) {
  for (let i = 0; i < state.enemies.length; i += 1) {
    if (!state.enemies[i].active) return state.enemies[i];
  }
  return null;
}

function freeCore(state) {
  for (let i = 0; i < state.cores.length; i += 1) {
    if (!state.cores[i].active) return state.cores[i];
  }
  return null;
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2, y: FIELD.height / 2, vx: 0, vy: 0,
    angle: -Math.PI / 2, fireTimer: 0, dashTimer: 0, dashCooldown: 0,
    dashX: 0, dashY: -1, invulnerable: 0,
  };
  const bullets = [];
  for (let i = 0; i < POOL.bullets; i += 1) bullets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 });
  const enemies = [];
  for (let i = 0; i < POOL.enemies; i += 1) {
    enemies.push({ active: false, kind: KIND_DRIFTER, x: 0, y: 0, vx: 0, vy: 0, hp: 1, radius: 20, speed: 100, t: 0, phase: 0, lockX: 0, lockY: 0, spawnIn: 0, spin: 0 });
  }
  const cores = [];
  for (let i = 0; i < POOL.cores; i += 1) cores.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 });
  const particles = [];
  for (let i = 0; i < POOL.particles; i += 1) particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#fff' });
  const floaters = [];
  for (let i = 0; i < POOL.floaters; i += 1) floaters.push({ active: false, x: 0, y: 0, text: '', life: 0, color: '#fff' });

  const state = {
    player, bullets, enemies, cores, particles, floaters,
    score: 0, chain: 0, chainTimer: 0, lives: LIVES, wave: 0,
    wavePhase: 'breather', breatherTimer: WAVE.breather, spawnQueue: [], spawnTimer: 0,
    elapsed: 0, shake: 0, flash: 0, kills: 0, coresGot: 0,
  };

  function multiplier() {
    return Math.min(COMBO_MAX, 1 + Math.floor(state.chain / COMBO_STEP));
  }

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2;
    player.vx = 0;
    player.vy = 0;
    player.angle = -Math.PI / 2;
    player.fireTimer = 0;
    player.dashTimer = 0;
    player.dashCooldown = 0;
    player.invulnerable = 0;
    for (const b of bullets) b.active = false;
    for (const e of enemies) e.active = false;
    for (const c of cores) c.active = false;
    for (const p of particles) p.active = false;
    for (const f of floaters) f.active = false;
    state.score = 0;
    state.chain = 0;
    state.chainTimer = 0;
    state.lives = LIVES;
    state.wave = 0;
    state.wavePhase = 'breather';
    state.breatherTimer = WAVE.breather;
    state.spawnQueue = [];
    state.spawnTimer = 0;
    state.elapsed = 0;
    state.shake = 0;
    state.flash = 0;
    state.kills = 0;
    state.coresGot = 0;
  }

  function edgePoint() {
    const side = Math.floor(random() * 4);
    const m = 30;
    if (side === 0) return { x: m + random() * (FIELD.width - 2 * m), y: m };
    if (side === 1) return { x: m + random() * (FIELD.width - 2 * m), y: FIELD.height - m };
    if (side === 2) return { x: m, y: m + random() * (FIELD.height - 2 * m) };
    return { x: FIELD.width - m, y: m + random() * (FIELD.height - 2 * m) };
  }

  function spawnEnemy(kind) {
    const e = freeEnemy(state);
    if (e === null) return;
    const spec = ENEMY[kind];
    const at = edgePoint();
    e.active = true;
    e.kind = kind;
    e.x = at.x;
    e.y = at.y;
    e.vx = 0;
    e.vy = 0;
    e.hp = spec.hp + (kind === KIND_DRIFTER ? Math.floor((state.wave - 1) / 4) : 0);
    e.radius = spec.radius;
    e.speed = spec.speed + ENEMY.speedPerWave * (state.wave - 1) + random() * 20;
    e.t = 0;
    e.phase = random() * Math.PI * 2;
    e.spawnIn = 0.5;
    e.spin = 0;
  }

  function buildWave(n) {
    const queue = [];
    const drifters = WAVE.baseDrifters + WAVE.driftersPerWave * (n - 1);
    for (let i = 0; i < drifters; i += 1) queue.push(KIND_DRIFTER);
    if (n >= WAVE.dartersFromWave) {
      const darters = WAVE.dartersPerWave * (n - WAVE.dartersFromWave + 1);
      for (let i = 0; i < darters; i += 1) queue.push(KIND_DARTER);
    }
    if (n >= WAVE.weaversFromWave) {
      const weavers = WAVE.weaversPerWave * (n - WAVE.weaversFromWave + 1);
      for (let i = 0; i < weavers; i += 1) queue.push(KIND_WEAVER);
    }
    // Shuffle the queue so the wave never arrives in one predictable block.
    for (let i = queue.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      const tmp = queue[i];
      queue[i] = queue[j];
      queue[j] = tmp;
    }
    return queue;
  }

  function startWave(n) {
    state.wave = n;
    state.spawnQueue = buildWave(n);
    state.spawnTimer = 0.4;
    state.wavePhase = 'spawning';
  }

  function dropCore(x, y) {
    const c = freeCore(state);
    if (c === null) return;
    c.active = true;
    c.x = x;
    c.y = y;
    const angle = random() * Math.PI * 2;
    c.vx = Math.cos(angle) * 60;
    c.vy = Math.sin(angle) * 60;
    c.life = CORE.life;
  }

  function addChain() {
    state.chain += 1;
    state.chainTimer = COMBO_WINDOW;
  }

  function killEnemy(e, events) {
    e.active = false;
    state.kills += 1;
    const spec = ENEMY[e.kind];
    const close = dist2(e.x, e.y, player.x, player.y) < PLAYER.riskRange * PLAYER.riskRange;
    const gained = spec.score * multiplier() * (close ? 2 : 1);
    state.score += gained;
    addChain();
    burst(state, random, e.x, e.y, spec.color, 16, 260);
    burst(state, random, e.x, e.y, "#ffffff", 5, 160);
    floater(state, e.x, e.y - 10, close ? `RISK x2 +${gained}` : `+${gained}`, close ? '#ffd23e' : '#eef4ff');
    if (random() < 0.65) dropCore(e.x, e.y);
    return events | EVENT_KILL;
  }

  function hitPlayer(e) {
    e.active = false;
    state.lives -= 1;
    state.chain = 0;
    state.chainTimer = 0;
    state.shake = 1;
    state.flash = 1;
    player.invulnerable = PLAYER.invulnerable;
    burst(state, random, player.x, player.y, "#ff5d73", 22, 320);
    floater(state, player.x, player.y - 30, 'HIT!', '#ff5d73');
    if (state.lives <= 0) return EVENT_HIT | EVENT_OVER;
    return EVENT_HIT;
  }

  function stepEnemy(e, dt) {
    e.t += dt;
    if (e.spawnIn > 0) e.spawnIn -= dt;
    e.spin += dt * 2;
    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    if (e.kind === KIND_DRIFTER) {
      // Slow chase, always closing in.
      e.vx = (dx / d) * e.speed;
      e.vy = (dy / d) * e.speed;
    } else if (e.kind === KIND_DARTER) {
      // Approach, lock on with a visible telegraph, then lunge.
      if (e.t < 1.1) {
        e.vx = (dx / d) * e.speed;
        e.vy = (dy / d) * e.speed;
      } else if (e.t < 1.6) {
        e.vx *= 0.9;
        e.vy *= 0.9;
        e.lockX = player.x;
        e.lockY = player.y;
      } else if (e.t < 1.95) {
        const lx = e.lockX - e.x;
        const ly = e.lockY - e.y;
        const ld = Math.hypot(lx, ly) || 1;
        e.vx = (lx / ld) * e.speed * 5.2;
        e.vy = (ly / ld) * e.speed * 5.2;
      } else {
        e.t = 0.4;
        e.vx *= 0.4;
        e.vy *= 0.4;
      }
    } else {
      // Weaver: holds a ring around the player, sliding sideways on a sine.
      const want = 240;
      const radial = (d - want) / want;
      const px = -dy / d;
      const py = dx / d;
      const sway = Math.sin(e.phase + e.t * 2.4);
      e.vx = (dx / d) * radial * e.speed + px * sway * e.speed * 0.9;
      e.vy = (dy / d) * radial * e.speed + py * sway * e.speed * 0.9;
    }
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    // Drones stay inside the arena, sliding along the walls.
    e.x = Math.max(e.radius, Math.min(FIELD.width - e.radius, e.x));
    e.y = Math.max(e.radius, Math.min(FIELD.height - e.radius, e.y));
  }

  /**
   * One fixed step. `input` is { mx, my, aimX, aimY, firing, dash } in field coordinates.
   * With `harmless` set (the title screen's backdrop) drones drift but nothing touches the
   * player and nothing scores.
   */
  function step(dt, input, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.2);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 3);
    if (state.chainTimer > 0) {
      state.chainTimer -= dt;
      if (state.chainTimer <= 0) state.chain = 0;
    }

    // ---- player ----
    const mag = Math.hypot(input.mx, input.my);
    let mx = 0;
    let my = 0;
    if (mag > 0) {
      mx = input.mx / mag;
      my = input.my / mag;
    }
    if (player.dashCooldown > 0) player.dashCooldown -= dt;
    if (player.invulnerable > 0) player.invulnerable -= dt;
    if (input.dash && player.dashCooldown <= 0 && player.dashTimer <= 0) {
      player.dashTimer = PLAYER.dashTime;
      player.dashCooldown = PLAYER.dashCooldown;
      player.dashX = mag > 0 ? mx : Math.cos(player.angle);
      player.dashY = mag > 0 ? my : Math.sin(player.angle);
      burst(state, random, player.x, player.y, "#3ee6ff", 8, 180);
    }
    if (player.dashTimer > 0) {
      player.dashTimer -= dt;
      player.vx = player.dashX * PLAYER.dashSpeed;
      player.vy = player.dashY * PLAYER.dashSpeed;
    } else {
      player.vx = mx * PLAYER.speed;
      player.vy = my * PLAYER.speed;
    }
    player.x = Math.max(PLAYER.radius, Math.min(FIELD.width - PLAYER.radius, player.x + player.vx * dt));
    player.y = Math.max(PLAYER.radius, Math.min(FIELD.height - PLAYER.radius, player.y + player.vy * dt));
    const aimDx = input.aimX - player.x;
    const aimDy = input.aimY - player.y;
    if (aimDx !== 0 || aimDy !== 0) player.angle = Math.atan2(aimDy, aimDx);

    // ---- firing ----
    player.fireTimer -= dt;
    if (input.firing && player.fireTimer <= 0 && !harmless) {
      player.fireTimer = PLAYER.fireInterval;
      const b = freeBullet(state);
      if (b !== null) {
        b.active = true;
        b.x = player.x + Math.cos(player.angle) * (PLAYER.radius + 6);
        b.y = player.y + Math.sin(player.angle) * (PLAYER.radius + 6);
        b.vx = Math.cos(player.angle) * BULLET.speed;
        b.vy = Math.sin(player.angle) * BULLET.speed;
        b.life = BULLET.life;
      }
    }

    // ---- waves ----
    if (!harmless) {
      if (state.wavePhase === 'breather') {
        state.breatherTimer -= dt;
        if (state.breatherTimer <= 0) startWave(state.wave + 1);
      } else if (state.wavePhase === 'spawning') {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0 && state.spawnQueue.length > 0) {
          spawnEnemy(state.spawnQueue.shift());
          const interval = Math.max(WAVE.spawnIntervalMin, WAVE.spawnInterval * Math.pow(0.88, state.wave - 1));
          state.spawnTimer = interval;
        }
        if (state.spawnQueue.length === 0) state.wavePhase = 'fighting';
      } else if (state.wavePhase === 'fighting') {
        let any = false;
        for (const e of enemies) if (e.active) { any = true; break; }
        if (!any) {
          const bonus = WAVE.clearBonus + state.wave * 50;
          state.score += bonus;
          floater(state, FIELD.width / 2, FIELD.height / 2 - 60, `WAVE ${state.wave} CLEAR +${bonus}`, '#ffd23e');
          events |= EVENT_WAVE;
          state.wavePhase = 'breather';
          state.breatherTimer = WAVE.breather;
        }
      }
    } else if (state.wave === 0) {
      // Title backdrop: a few drifters wandering, nothing else.
      let count = 0;
      for (const e of enemies) if (e.active) count += 1;
      if (count < 5 && random() < dt * 0.8) spawnEnemy(KIND_DRIFTER);
    }

    // ---- bullets ----
    for (const b of bullets) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < 0 || b.x > FIELD.width || b.y < 0 || b.y > FIELD.height) {
        b.active = false;
        continue;
      }
      for (const e of enemies) {
        if (!e.active || e.spawnIn > 0) continue;
        const rr = e.radius + BULLET.radius;
        if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
          b.active = false;
          e.hp -= 1;
          burst(state, random, b.x, b.y, "#ffe66d", 4, 120);
          if (e.hp <= 0) events = killEnemy(e, events);
          break;
        }
      }
    }

    // ---- enemies ----
    for (const e of enemies) {
      if (!e.active) continue;
      stepEnemy(e, dt);
      if (harmless) continue;
      const rr = e.radius + PLAYER.radius;
      if (e.spawnIn > 0) continue;
      if (dist2(e.x, e.y, player.x, player.y) < rr * rr) {
        if (player.dashTimer > 0) {
          // Dashing through a drone shreds it.
          e.hp -= 2;
          if (e.hp <= 0) events = killEnemy(e, events);
        } else if (player.invulnerable <= 0) {
          events |= hitPlayer(e);
          if (events & EVENT_OVER) break;
        }
      }
    }
    if (events & EVENT_OVER) return events;

    // ---- cores ----
    for (const c of cores) {
      if (!c.active) continue;
      c.life -= dt;
      if (c.life <= 0) {
        c.active = false;
        continue;
      }
      const d2 = dist2(c.x, c.y, player.x, player.y);
      if (d2 < CORE.magnetRange * CORE.magnetRange) {
        const d = Math.sqrt(d2) || 1;
        c.vx = ((player.x - c.x) / d) * CORE.magnetSpeed;
        c.vy = ((player.y - c.y) / d) * CORE.magnetSpeed;
      } else {
        c.vx *= 0.96;
        c.vy *= 0.96;
      }
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      const rr = CORE.radius + PLAYER.radius;
      if (d2 < rr * rr) {
        c.active = false;
        state.coresGot += 1;
        const gained = CORE.score * multiplier();
        state.score += gained;
        addChain();
        floater(state, c.x, c.y - 8, `+${gained}`, '#ffd23e');
        events |= EVENT_CORE;
      }
    }

    // ---- particles and floaters ----
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.985;
      p.vy *= 0.985;
    }
    for (const f of floaters) {
      if (!f.active) continue;
      f.life -= dt;
      f.y -= 34 * dt;
      if (f.life <= 0) f.active = false;
    }

    return events;
  }

  reset();
  return { state, reset, step, multiplier };
}
