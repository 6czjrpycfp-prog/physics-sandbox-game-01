// Topple Lab — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size. A DOM toolbar
// floats over the top of the canvas (about 56 px); the build area starts
// below it.

export const FIELD = { width: 1280, height: 720, groundY: 640, toolbarH: 56 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Gravity, in px per second squared. */
export const GRAVITY = 1500;

/** How many times the constraint solver runs per step. */
export const CONSTRAINT_ITERATIONS = 5;

/** How many collision passes run per step. */
export const COLLISION_PASSES = 2;

/** Air drag: velocity kept per step (1 = none). */
export const AIR_DAMPING = 0.995;

/** Ground friction: horizontal velocity kept per step while touching the ground. */
export const GROUND_FRICTION = 0.86;

/** Bounce kept on a ground hit (0 = dead, 1 = perfectly elastic). */
export const RESTITUTION = 0.22;

/** How close two part ends must be to snap together, in px. */
export const SNAP_RADIUS = 26;

/** The most player parts on the field at once. */
export const MAX_PARTS = 40;

/** Run time before the result is forced, in seconds. */
export const RUN_LIMIT_SECONDS = 25;

/** Seconds of near-stillness that count as settled. */
export const SETTLE_SECONDS = 1;

/** Speed under which a particle counts as still, in px per second. */
export const STILL_SPEED = 10;

/** Points for each tower block knocked off its platform. */
export const POINTS_BLOCK = 10;

/** Points for each ball resting in the cup. */
export const POINTS_CUP = 25;

/** The tower: rows of boxes on the platform, bottom row first. */
export const TOWER_ROWS = [5, 4];

/** How many blocks the tower has in all. */
export const TOWER_TOTAL = TOWER_ROWS.reduce((sum, count) => sum + count, 0);

/** A part kind and what it is made of. */
export const PARTS = {
  beam: { label: 'Beam', len: 128, width: 14, breakAt: 1.32, mass: 1 },
  plank: { label: 'Plank', len: 76, width: 11, breakAt: 1.38, mass: 1 },
  ball: { label: 'Ball', radius: 20, mass: 3 },
  box: { label: 'Box', size: 46, breakAt: 1.5, mass: 1.4 },
  wheel: { label: 'Wheel', radius: 20, mass: 1.2 },
  rope: { label: 'Rope', link: 18, mass: 0.4 },
};

export const PALETTE = {
  skyTop: '#6fb7e8',
  skyBottom: '#dceffb',
  sun: '#ffd94d',
  cloud: '#ffffff',
  ground: '#8a5a33',
  groundTop: '#5da24a',
  dirt: '#7a4e2c',
  ramp: '#a0714a',
  rampEdge: '#7d5535',
  platform: '#6b7a8d',
  platformEdge: '#4e5a68',
  beam: '#8b5e34',
  beamEdge: '#6b4525',
  plank: '#b07a45',
  plankEdge: '#8a5f33',
  ball: '#e5534b',
  ballEdge: '#b03a32',
  box: '#d9a05b',
  boxEdge: '#a87a3e',
  towerBox: '#c98f4e',
  wheel: '#2f333a',
  wheelHub: '#f2c94c',
  rope: '#c9a86a',
  cup: '#4f9da6',
  panel: '#fff8e7',
  panelEdge: '#d9c9a3',
  text: '#3a2c1c',
  muted: '#8b7d68',
  accent: '#d94f3d',
  good: '#3e8e4f',
  gold: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'topple-lab.best';
