// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to fit the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 14,
  speed: 360,
  /** Seconds between shots while the trigger is held. */
  fireInterval: 0.21,
  dashSpeed: 980,
  dashTime: 0.16,
  dashCooldown: 1.7,
  invulnerable: 1.6,
  /** A kill closer than this pays double: the risk-reward heart of the game. */
  riskRange: 150,
};

export const BULLET = { speed: 720, radius: 4, life: 0.9 };

export const LIVES = 3;

/** Seconds a kill or a core keeps the combo chain alive. */
export const COMBO_WINDOW = 2.5;
/** One multiplier step per this many chain links, capped below. */
export const COMBO_STEP = 5;
export const COMBO_MAX = 5;

export const ENEMY = {
  drifter: { radius: 20, speed: 125, hp: 1, score: 100, color: '#ff5d73' },
  darter: { radius: 15, speed: 95, hp: 1, score: 150, color: '#ff9f43' },
  weaver: { radius: 18, speed: 150, hp: 2, score: 200, color: '#c86bff' },
  /** How fast each kind gets per wave, and how many more spawn per wave. */
  speedPerWave: 16,
};

/** What a wave is made of: counts grow with the wave number, kinds unlock as waves pass. */
export const WAVE = {
  /** Seconds between the wave banner and the first spawn, and between waves. */
  breather: 2.2,
  baseDrifters: 6,
  driftersPerWave: 3,
  dartersFromWave: 2,
  dartersPerWave: 2,
  weaversFromWave: 3,
  weaversPerWave: 2,
  spawnInterval: 0.5,
  spawnIntervalMin: 0.15,
  /** Bonus for clearing a wave with no life lost since the last clear. */
  clearBonus: 250,
};

export const CORE = {
  radius: 9,
  score: 50,
  life: 7,
  magnetRange: 130,
  magnetSpeed: 420,
};

export const POOL = { bullets: 48, enemies: 40, cores: 40, particles: 220, floaters: 24 };

export const PALETTE = {
  backdrop: '#05070f',
  space: '#0a0f22',
  nebulaA: '#141b3d',
  nebulaB: '#241335',
  grid: '#131a33',
  player: '#3ee6ff',
  playerCore: '#eafcff',
  bullet: '#ffe66d',
  core: '#ffd23e',
  text: '#eef4ff',
  muted: '#8b98b8',
  danger: '#ff5d73',
  panel: 'rgba(10, 14, 32, 0.92)',
  panelEdge: '#2a3a6b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'void-harvest.best';
