// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Neon shapes on a deep-space field: a starfield, faint grid, glowing ships and
// drones, gold cores, score popups, and a HUD with the score at the top, lives in the
// top-left corner and the wave in the top-right.

import { COMBO_WINDOW, ENEMY, FIELD, FONT, LIVES, PALETTE, PLAYER } from './config.js';
import { KIND_DARTER, KIND_DRIFTER, KIND_WEAVER } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };
const LIFE_SIZE = 18;

/** Deterministic starfield: a tiny LCG, so every frame paints the same sky. */
function makeStars(count) {
  const stars = [];
  let s = 123456789;
  const next = () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    return ((s >>> 0) / 4294967296);
  };
  for (let i = 0; i < count; i += 1) {
    stars.push({ x: next() * FIELD.width, y: next() * FIELD.height, r: 0.6 + next() * 1.6, tw: next() * Math.PI * 2 });
  }
  return stars;
}

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function formatScore(n) {
  return n.toLocaleString('en-US');
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const stars = makeStars(130);
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const reachedLabel = cachedLabel('REACHED WAVE ');
  const comboLabel = cachedLabel('COMBO x');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight ?? ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawBackground(state) {
    context.fillStyle = PALETTE.space;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Two soft nebulae, fixed in place.
    const nebula = (x, y, r, color) => {
      const g = context.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = g;
      context.fillRect(x - r, y - r, r * 2, r * 2);
    };
    nebula(300, 180, 320, PALETTE.nebulaA);
    nebula(1020, 540, 360, PALETTE.nebulaB);
    // Faint grid.
    context.strokeStyle = PALETTE.grid;
    context.lineWidth = 1;
    context.beginPath();
    for (let x = 80; x < FIELD.width; x += 80) {
      context.moveTo(x, 0);
      context.lineTo(x, FIELD.height);
    }
    for (let y = 80; y < FIELD.height; y += 80) {
      context.moveTo(0, y);
      context.lineTo(FIELD.width, y);
    }
    context.stroke();
    // Twinkling stars.
    for (const star of stars) {
      const a = 0.35 + 0.4 * Math.abs(Math.sin(state.elapsed * 0.8 + star.tw));
      context.globalAlpha = a;
      context.fillStyle = '#cfe4ff';
      context.fillRect(star.x, star.y, star.r, star.r);
    }
    context.globalAlpha = 1;
  }

  function drawShip(x, y, angle, color, scale) {
    const s = scale ?? 1;
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.shadowColor = color;
    context.shadowBlur = 14;
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(20 * s, 0);
    context.lineTo(-13 * s, -12 * s);
    context.lineTo(-7 * s, 0);
    context.lineTo(-13 * s, 12 * s);
    context.closePath();
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = PALETTE.playerCore;
    context.beginPath();
    context.arc(2 * s, 0, 4 * s, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawField(state, screen) {
    drawBackground(state);

    // Cores: spinning gold diamonds.
    for (const c of state.cores) {
      if (!c.active) continue;
      const blink = c.life < 2 ? (Math.floor(c.life * 6) % 2 === 0 ? 0.35 : 1) : 1;
      context.save();
      context.translate(c.x, c.y);
      context.rotate(state.elapsed * 2 + c.x);
      context.globalAlpha = blink;
      context.shadowColor = PALETTE.core;
      context.shadowBlur = 10;
      context.fillStyle = PALETTE.core;
      context.beginPath();
      context.moveTo(0, -10);
      context.lineTo(7, 0);
      context.lineTo(0, 10);
      context.lineTo(-7, 0);
      context.closePath();
      context.fill();
      context.restore();
    }
    context.globalAlpha = 1;

    // Bullets: short bright streaks.
    context.strokeStyle = PALETTE.bullet;
    context.lineWidth = 3;
    context.lineCap = 'round';
    context.shadowColor = PALETTE.bullet;
    context.shadowBlur = 8;
    context.beginPath();
    for (const b of state.bullets) {
      if (!b.active) continue;
      context.moveTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016);
      context.lineTo(b.x, b.y);
    }
    context.stroke();
    context.shadowBlur = 0;

    // Drones: one shape per kind, so the threat reads at a glance.
    for (const e of state.enemies) {
      if (!e.active) continue;
      const spec = ENEMY[e.kind];
      const fade = e.spawnIn > 0 ? 1 - e.spawnIn / 0.5 : 1;
      context.save();
      context.globalAlpha = 0.35 + 0.65 * fade;
      context.translate(e.x, e.y);
      context.shadowColor = spec.color;
      context.shadowBlur = 12;
      context.fillStyle = spec.color;
      context.strokeStyle = spec.color;
      context.lineWidth = 2.5;
      if (e.kind === KIND_DRIFTER) {
        context.rotate(e.spin * 0.4);
        context.beginPath();
        for (let i = 0; i < 6; i += 1) {
          const a = (i / 6) * Math.PI * 2;
          const px = Math.cos(a) * e.radius;
          const py = Math.sin(a) * e.radius;
          if (i === 0) context.moveTo(px, py);
          else context.lineTo(px, py);
        }
        context.closePath();
        context.fill();
      } else if (e.kind === KIND_DARTER) {
        const lock = e.t >= 1.1 && e.t < 1.6;
        const angle = lock ? Math.atan2(e.lockY - e.y, e.lockX - e.x) : Math.atan2(state.player.y - e.y, state.player.x - e.x);
        context.rotate(angle);
        // Telegraph: the darter flashes white while it locks on.
        if (lock && Math.floor(e.t * 14) % 2 === 0) context.fillStyle = '#ffffff';
        context.beginPath();
        context.moveTo(e.radius + 6, 0);
        context.lineTo(-e.radius, -e.radius * 0.8);
        context.lineTo(-e.radius * 0.4, 0);
        context.lineTo(-e.radius, e.radius * 0.8);
        context.closePath();
        context.fill();
      } else if (e.kind === KIND_WEAVER) {
        context.rotate(e.spin);
        context.beginPath();
        context.rect(-e.radius * 0.8, -e.radius * 0.8, e.radius * 1.6, e.radius * 1.6);
        context.fill();
        context.fillStyle = '#0a0f22';
        context.beginPath();
        context.arc(0, 0, e.radius * 0.38, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
      // A darter's lock line: the warning before the lunge.
      if (e.kind === KIND_DARTER && e.t >= 1.1 && e.t < 1.6) {
        context.save();
        context.globalAlpha = 0.5;
        context.strokeStyle = '#ff9f43';
        context.setLineDash([6, 8]);
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(e.x, e.y);
        context.lineTo(e.lockX, e.lockY);
        context.stroke();
        context.restore();
      }
      // Weaver health: a second hit is visible as a cracked ring.
      if (e.kind === KIND_WEAVER && e.hp === 1) {
        context.save();
        context.globalAlpha = 0.8;
        context.strokeStyle = '#ffffff';
        context.lineWidth = 2;
        context.beginPath();
        context.arc(e.x, e.y, e.radius + 4, 0, Math.PI * 2);
        context.stroke();
        context.restore();
      }
    }

    // The player: a cyan dart, blinking while invulnerable, with a dash trail.
    const p = state.player;
    const blink = p.invulnerable > 0 && p.dashTimer <= 0 ? Math.floor(p.invulnerable * 10) % 2 === 0 : true;
    if (blink) {
      if (p.dashTimer > 0) {
        context.save();
        context.globalAlpha = 0.35;
        drawShip(p.x - p.vx * 0.03, p.y - p.vy * 0.03, p.angle, PALETTE.player, 0.9);
        context.restore();
      }
      drawShip(p.x, p.y, p.angle, PALETTE.player, 1);
    }

    // Particles.
    for (const pt of state.particles) {
      if (!pt.active) continue;
      context.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      context.fillStyle = pt.color;
      context.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    context.globalAlpha = 1;

    // Score popups: hidden behind the game-over panel, where they would only clutter it.
    if (screen !== SCREEN_OVER) {
      context.textBaseline = 'alphabetic';
      for (const f of state.floaters) {
        if (!f.active) continue;
        context.globalAlpha = Math.min(1, f.life / 0.4);
        text(f.text, f.x, f.y, 20, f.color, 'center', '700 ');
      }
      context.globalAlpha = 1;
    }
  }

  function drawHud(state, mult) {
    context.textBaseline = 'top';
    // Score, top centre, the biggest number on the screen.
    text(scoreLabel(state.score), FIELD.width / 2, 14, 30, PALETTE.text, 'center', '700 ');
    // Combo chain, under the score.
    if (state.chain > 0) {
      text(comboLabel(mult), FIELD.width / 2, 50, 20, '#ffd23e', 'center', '700 ');
      const w = 120;
      const frac = state.chainTimer / COMBO_WINDOW;
      context.fillStyle = 'rgba(255,210,62,0.25)';
      context.fillRect(FIELD.width / 2 - w / 2, 76, w, 5);
      context.fillStyle = '#ffd23e';
      context.fillRect(FIELD.width / 2 - w / 2, 76, w * Math.max(0, frac), 5);
    }
    // Lives, top-left corner, as little ships.
    text('LIVES', 24, 18, 20, PALETTE.muted, 'left', '700 ');
    for (let i = 0; i < LIVES; i += 1) {
      const x = 30 + i * 30;
      const y = 58;
      if (i < state.lives) {
        context.save();
        context.translate(x, y);
        context.fillStyle = PALETTE.player;
        context.beginPath();
        context.moveTo(9, 0);
        context.lineTo(-6, -6);
        context.lineTo(-3, 0);
        context.lineTo(-6, 6);
        context.closePath();
        context.fill();
        context.restore();
      } else {
        context.strokeStyle = PALETTE.muted;
        context.lineWidth = 1.5;
        context.beginPath();
        context.arc(x, y, 6, 0, Math.PI * 2);
        context.stroke();
      }
    }
    // Wave, top-right corner.
    text(waveLabel(Math.max(1, state.wave)), FIELD.width - 24, 14, 30, PALETTE.text, 'right', '700 ');
    text('WAVE', FIELD.width - 24, 50, 16, PALETTE.muted, 'right', '700 ');
    // Dash readiness, bottom-left.
    const ready = state.player.dashCooldown <= 0;
    const frac = ready ? 1 : 1 - state.player.dashCooldown / PLAYER.dashCooldown;
    text(ready ? 'DASH READY [SHIFT]' : 'DASH…', 24, FIELD.height - 34, 16, ready ? PALETTE.player : PALETTE.muted, 'left', '700 ');
    context.fillStyle = 'rgba(62,230,255,0.25)';
    context.fillRect(24, FIELD.height - 14, 110, 5);
    context.fillStyle = PALETTE.player;
    context.fillRect(24, FIELD.height - 14, 110 * frac, 5);
    // Controls reminder, bottom-right.
    text('WASD move · mouse aim · hold click to fire', FIELD.width - 24, FIELD.height - 34, 15, PALETTE.muted, 'right');
  }

  function drawWaveBanner(state) {
    if (state.wavePhase !== 'breather' || state.wave === 0) return;
    const show = state.breatherTimer > 0.6;
    if (!show) return;
    const alpha = Math.min(1, (state.breatherTimer - 0.6) * 2);
    context.save();
    context.globalAlpha = alpha;
    text(`WAVE ${state.wave + 1}`, FIELD.width / 2, 250, 64, PALETTE.text, 'center', '800 ');
    text('get ready', FIELD.width / 2, 320, 22, PALETTE.muted, 'center');
    context.restore();
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 82, 46, PALETTE.text, 'center', '800 ');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.core, 'center', '700 ');
  }

  const TITLE_LINES = [
    'Blast the drones. Grab their cores. Chain the combo.',
    'Close kills pay double — dash straight through danger.',
    'Move with WASD or arrows · aim with the mouse',
    'Hold click to fire · SHIFT or right-click to dash · P to pause',
    '',
  ];
  const PAUSED_LINES = ['The drones will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, mult) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Screen shake: deterministic, from the elapsed clock, so a screenshot never wobbles.
    const sh = state.shake * 9;
    const ox = sh * Math.sin(state.elapsed * 91.7);
    const oy = sh * Math.cos(state.elapsed * 83.3);
    context.setTransform(view.scale, 0, 0, view.scale, view.x + ox * view.scale, view.y + oy * view.scale);
    drawField(state, screen);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = best > 0 ? bestLabel(best) : 'No harvest yet — yours starts now.';
      drawPanel('VOID HARVEST', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state, mult);
    drawWaveBanner(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      OVER_LINES[2] = reachedLabel(state.wave);
      drawPanel('Game over', OVER_LINES, 'Press Space or click to play again');
    }
    // Hit flash: a red edge that says exactly why you lost a life. Only while playing:
    // the game-over panel needs a clean backdrop.
    if (state.flash > 0 && screen === SCREEN_PLAY) {
      context.fillStyle = `rgba(255, 60, 80, ${0.22 * state.flash})`;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
