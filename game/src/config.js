// Topple Lab — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size. A DOM toolbar
// floats over the top of the canvas (about 56 px); the build area starts
// below it.

export const FIELD = { width: 1280, height: 720, groundY: 640, toolbarH: 100 };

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

/** Points for touching the star target high in the sky. */
export const POINTS_STAR = 50;

/** The rocket: how fast it climbs while its fuel burns, in px per second. */
export const ROCKET_RISE_SPEED = 450;

/** Seconds of fuel a rocket carries. */
export const ROCKET_FUEL = 1.8;

/** Seconds after Run before a rocket's fuse lights it on its own. */
export const ROCKET_FUSE = 0.8;

/** A rocket also lights early when a part moving this fast (px per second)
 * comes this close (px) — so a rolling ball can trigger a launch. */
export const ROCKET_IMPACT_SPEED = 250;
export const ROCKET_IMPACT_DIST = 42;

/** The balloon: upward acceleration, in px per second squared (negative is
 * up; gravity is +1500, so the balloon rises on a net -700). */
export const BALLOON_LIFT = -2200;

/** The height a balloon rises to and hovers at, in px from the top. */
export const BALLOON_CEILING_Y = 130;

/** The bumper: how much speed it returns on a hit (1 = a dead bounce,
 * above 1 = a pinball kick). */
export const BUMPER_BOUNCE = 1.3;

/** The fastest a bumper is allowed to send a part, in px per second. */
export const BUMPER_MAX_SPEED = 600;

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
  rocket: { label: 'Rocket', len: 44, mass: 0.8 },
  balloon: { label: 'Balloon', radius: 22, mass: 0.3 },
  bumper: { label: 'Bumper', radius: 18, mass: 0 },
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
  rocketBody: '#e5534b',
  rocketFin: '#8a2f26',
  rocketFlame: '#ff9f1c',
  rocketSmoke: '#b8b0a4',
  balloon: '#e86a92',
  balloonEdge: '#b84a6e',
  bumper: '#7c5cbf',
  bumperEdge: '#5a3f94',
  star: '#f2c94c',
  starEdge: '#c9930a',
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
