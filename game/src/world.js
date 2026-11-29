// Topple Lab's world: the parts the player builds, the tower to knock down,
// the cup to land balls in, and the build/run/result flow. One clear job:
// hold the state and step it. The physics lives in physics.js; the drawing
// lives in render.js.

import {
  FIELD,
  MAX_PARTS,
  PARTS,
  POINTS_BLOCK,
  POINTS_CUP,
  RUN_LIMIT_SECONDS,
  SETTLE_SECONDS,
  SNAP_RADIUS,
  STILL_SPEED,
  TOWER_ROWS,
  TOWER_TOTAL,
} from './config.js';
import {
  addConstraint,
  addParticle,
  addSegment,
  createEngine,
  fastestSpeed,
  makeConstraint,
  makeParticle,
  makeSegment,
  particleSpeed,
  stepEngine,
} from './physics.js';
import { makeRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_BUILD = 'build';
export const SCREEN_RUN = 'run';
export const SCREEN_RESULT = 'result';

/** The ramp the cart rolls down: a slope high on the left, low on the right. */
export const RAMP = { x1: 60, y1: 460, x2: 340, y2: 640 };

/** The platform the tower stands on. */
export const PLATFORM = { x1: 940, y1: 540, x2: 1220, y2: 540 };

/** The cup: a U on the ground that catches balls. */
export const CUP = { x1: 1060, x2: 1140, topY: 600 };

/** Fixed points along the top a rope can hang from. */
export const HOOKS = [
  { x: 200, y: 92 },
  { x: 500, y: 92 },
  { x: 800, y: 92 },
  { x: 1100, y: 92 },
];

let nextPartId = 1;

/** Drifting clouds, placed by a seed so every fresh world has the same sky. */
function makeClouds(random) {
  const clouds = [];
  for (let i = 0; i < 5; i += 1) {
    clouds.push({
      x: random() * 1280,
      y: 60 + random() * 140,
      speed: 6 + random() * 10,
    });
  }
  return clouds;
}

/** Reset a world to a fresh build: a new tower, no player parts, no score. */
export function resetWorld(world, seed) {
  world.seed = seed;
  world.random = makeRandom(seed);
  world.clouds = makeClouds(makeRandom(seed + 7));
  world.engine = createEngine(FIELD.width, FIELD.groundY);
  world.parts.length = 0;
  world.undoStack.length = 0;
  world.effects.length = 0;
  world.buildSnapshot = null;
  world.runTime = 0;
  world.settleTime = 0;
  world.score = 0;
  world.blocksDown = 0;
  world.ballsInCup = 0;
  world.result = null;
  world.settled = false;
  world.shake = 0;
  addSegment(world.engine, makeSegment(RAMP.x1, RAMP.y1, RAMP.x2, RAMP.y2));
  addSegment(world.engine, makeSegment(PLATFORM.x1, PLATFORM.y1, PLATFORM.x2, PLATFORM.y2));
  addSegment(world.engine, makeSegment(CUP.x1, CUP.topY, CUP.x1, FIELD.groundY));
  addSegment(world.engine, makeSegment(CUP.x2, CUP.topY, CUP.x2, FIELD.groundY));
  buildTower(world);
}

/** A fresh world: empty build area, the tower stacked, the cup waiting. */
export function createWorld(seed) {
  const world = {
    seed,
    random: makeRandom(seed),
    engine: createEngine(FIELD.width, FIELD.groundY),
    parts: [],
    mode: SCREEN_TITLE,
    screen: SCREEN_TITLE,
    runTime: 0,
    settleTime: 0,
    score: 0,
    blocksDown: 0,
    ballsInCup: 0,
    best: 0,
    result: null,
    buildSnapshot: null,
    undoStack: [],
    ghost: null,
    effects: [],
    shake: 0,
    sound: true,
    selectedTool: 'beam',
    runCount: 0,
    settled: false,
    clouds: makeClouds(makeRandom(seed)),
  };
  addSegment(world.engine, makeSegment(RAMP.x1, RAMP.y1, RAMP.x2, RAMP.y2));
  addSegment(world.engine, makeSegment(PLATFORM.x1, PLATFORM.y1, PLATFORM.x2, PLATFORM.y2));
  addSegment(world.engine, makeSegment(CUP.x1, CUP.topY, CUP.x1, FIELD.groundY));
  addSegment(world.engine, makeSegment(CUP.x2, CUP.topY, CUP.x2, FIELD.groundY));
  buildTower(world);
  return world;
}

/** The tower: a pyramid of boxes on the platform, bottom row first. */
function buildTower(world) {
  const size = PARTS.box.size;
  // A box's corner particles have radius 2 and its edges are 2 px thick to
  // the collider, so two boxes at rest sit 4 px apart (2 + 2) and a box
  // rests 4 px above the edge below it. Place the tower exactly there —
  // bottom row 2 px above the platform (a static segment only needs the
  // corner radius), rows 50 px apart, boxes 50 px apart — so the stack
  // starts at rest and nothing pushes it apart on the first step.
  const gap = 4;
  const corner = 2;
  const step = size + gap;
  const baseY = PLATFORM.y1 - size / 2 - corner;
  for (let row = 0; row < TOWER_ROWS.length; row += 1) {
    const count = TOWER_ROWS[row];
    const rowWidth = count * step - gap;
    const startX = (PLATFORM.x1 + PLATFORM.x2) / 2 - rowWidth / 2 + size / 2;
    for (let i = 0; i < count; i += 1) {
      const cx = startX + i * step;
      const cy = baseY - row * step;
      addBoxPart(world, cx, cy, true);
    }
  }
}

/** A box part: four corner particles, four edges and one diagonal. */
export function addBoxPart(world, cx, cy, target) {
  const size = PARTS.box.size;
  const half = size / 2;
  const mass = 1 / PARTS.box.mass;
  const corners = [
    makeParticle(cx - half, cy - half, mass, 2),
    makeParticle(cx + half, cy - half, mass, 2),
    makeParticle(cx + half, cy + half, mass, 2),
    makeParticle(cx - half, cy + half, mass, 2),
  ];
  for (const p of corners) addParticle(world.engine, p);
  const constraints = [];
  const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2]];
  for (const [i, j] of edges) {
    const rest = Math.hypot(corners[j].x - corners[i].x, corners[j].y - corners[i].y);
    constraints.push(addConstraint(world.engine, makeConstraint(corners[i], corners[j], rest, 1, PARTS.box.breakAt)));
  }
  const part = { id: nextPartId, kind: 'box', target: !!target, particles: corners, constraints, cx, cy };
  for (const p of corners) p.partId = part.id;
  world.parts.push(part);
  return part;
}

/** A beam or plank: two end particles and one constraint between them. */
export function addBeamPart(world, x1, y1, x2, y2, kind) {
  const def = PARTS[kind];
  const mass = 1 / def.mass;
  const a = snapParticle(world, x1, y1, mass, 7);
  const b = snapParticle(world, x2, y2, mass, 7);
  const rest = Math.hypot(x2 - x1, y2 - y1);
  const constraint = addConstraint(world.engine, makeConstraint(a, b, rest, 1, def.breakAt));
  const part = { id: nextPartId, kind, target: false, particles: [a, b], constraints: [constraint] };
  for (const p of [a, b]) if (p.partId === -1) p.partId = part.id;
  world.parts.push(part);
  return part;
}

/** Find a particle near (x, y) to snap to, or make a new one there. */
export function snapParticle(world, x, y, invMass, radius) {
  let best = null;
  let bestDist = SNAP_RADIUS;
  for (const p of world.engine.particles) {
    if (p.pinned) continue;
    const dist = Math.hypot(p.x - x, p.y - y);
    if (dist < bestDist) {
      bestDist = dist;
      best = p;
    }
  }
  if (best !== null) return best;
  const p = makeParticle(x, y, invMass, radius);
  addParticle(world.engine, p);
  return p;
}

/** A ball: one heavy particle. */
export function addBallPart(world, x, y) {
  const p = makeParticle(x, y, 1 / PARTS.ball.mass, PARTS.ball.radius);
  addParticle(world.engine, p);
  const part = { id: nextPartId, kind: 'ball', target: false, particles: [p], constraints: [] };
  p.partId = part.id;
  world.parts.push(part);
  return part;
}

/**
 * A wheel: one round particle. When it is placed near a beam or plank end it
 * snaps onto it with an axle constraint, so a plank with two wheels is a cart
 * that rolls.
 */
export function addWheelPart(world, x, y) {
  const p = makeParticle(x, y, 1 / PARTS.wheel.mass, PARTS.wheel.radius);
  addParticle(world.engine, p);
  const constraints = [];
  let anchor = null;
  let anchorDist = SNAP_RADIUS;
  for (const part of world.parts) {
    if (part.kind !== 'beam' && part.kind !== 'plank') continue;
    for (const q of part.particles) {
      const dist = Math.hypot(q.x - x, q.y - y);
      if (dist < anchorDist) {
        anchorDist = dist;
        anchor = q;
      }
    }
  }
  if (anchor !== null) {
    constraints.push(addConstraint(world.engine, makeConstraint(p, anchor, 0, 1, 0)));
  }
  const part = { id: nextPartId, kind: 'wheel', target: false, particles: [p], constraints };
  p.partId = part.id;
  world.parts.push(part);
  return part;
}

/**
 * A rope: a chain of small particles from an anchor to a free end. The
 * anchor is a particle (or a ceiling hook, which pins the first link); the
 * free end carries a small weight, or ties onto a part it is released near.
 */
export function addRopePart(world, ax, ay, bx, by) {
  const anchor = nearestAnchor(world, ax, ay);
  const link = PARTS.rope.link;
  const count = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / link));
  const particles = [];
  const constraints = [];
  for (let i = 0; i <= count; i += 1) {
    const t = i / count;
    const x = ax + (bx - ax) * t;
    const y = ay + (by - ay) * t;
    let p;
    if (i === 0 && anchor !== null && anchor.hook) {
      p = makeParticle(anchor.x, anchor.y, 0, 4);
    } else if (i === 0 && anchor !== null) {
      p = makeParticle(anchor.x, anchor.y, 1 / PARTS.rope.mass, 4);
    } else {
      p = makeParticle(x, y, 1 / PARTS.rope.mass, 4);
    }
    addParticle(world.engine, p);
    particles.push(p);
    if (i > 0) {
      const rest = Math.hypot(p.x - particles[i - 1].x, p.y - particles[i - 1].y);
      constraints.push(addConstraint(world.engine, makeConstraint(particles[i - 1], p, rest, 1, 0)));
    }
  }
  if (anchor !== null && !anchor.hook) {
    constraints.push(addConstraint(world.engine, makeConstraint(particles[0], anchor, 0, 1, 0)));
  }
  // The free end: a weight, or a tie onto a part it lands near.
  const endAnchor = nearestPartParticle(world, bx, by, particles);
  const weight = makeParticle(bx, by, 1 / 2, 12);
  addParticle(world.engine, weight);
  particles.push(weight);
  constraints.push(addConstraint(world.engine, makeConstraint(particles[particles.length - 2], weight, link, 1, 0)));
  if (endAnchor !== null) {
    constraints.push(addConstraint(world.engine, makeConstraint(weight, endAnchor, 0, 1, 0)));
  }
  const part = { id: nextPartId, kind: 'rope', target: false, particles, constraints };
  for (const p of particles) if (p.partId === -1) p.partId = part.id;
  world.parts.push(part);
  return part;
}

/** The nearest ceiling hook or part particle to a point, if one is close. */
function nearestAnchor(world, x, y) {
  for (const hook of HOOKS) {
    if (Math.hypot(hook.x - x, hook.y - y) < SNAP_RADIUS) return { ...hook, hook: true };
  }
  const p = nearestPartParticle(world, x, y, []);
  return p;
}

/** The nearest particle of any part to a point, skipping the given ones. */
function nearestPartParticle(world, x, y, skip) {
  let best = null;
  let bestDist = SNAP_RADIUS;
  for (const p of world.engine.particles) {
    if (p.pinned || skip.includes(p)) continue;
    const dist = Math.hypot(p.x - x, p.y - y);
    if (dist < bestDist) {
      bestDist = dist;
      best = p;
    }
  }
  return best;
}

/** Remove a part and every particle and constraint only it uses. */
export function removePart(world, part) {
  const index = world.parts.indexOf(part);
  if (index === -1) return;
  world.parts.splice(index, 1);
  for (const c of part.constraints) {
    const ci = world.engine.constraints.indexOf(c);
    if (ci !== -1) world.engine.constraints.splice(ci, 1);
  }
  for (const p of part.particles) {
    const stillUsed = world.parts.some((other) => other.particles.includes(p));
    if (stillUsed) continue;
    const pi = world.engine.particles.indexOf(p);
    if (pi !== -1) world.engine.particles.splice(pi, 1);
    // Any constraint of another part that names this particle goes too.
    world.engine.constraints = world.engine.constraints.filter((c) => c.a !== p && c.b !== p);
    for (const other of world.parts) {
      other.constraints = other.constraints.filter((c) => c.a !== p && c.b !== p);
    }
  }
}

/** The part whose body is nearest to a point, within a small reach. */
export function partAt(world, x, y) {
  let best = null;
  let bestDist = 34;
  for (const part of world.parts) {
    if (part.target) continue;
    for (const p of part.particles) {
      const dist = Math.hypot(p.x - x, p.y - y);
      if (dist < bestDist) {
        bestDist = dist;
        best = part;
      }
    }
  }
  return best;
}

/** The centre of a part, for scoring and drawing. */
export function partCentre(part) {
  let x = 0;
  let y = 0;
  for (const p of part.particles) {
    x += p.x;
    y += p.y;
  }
  return { x: x / part.particles.length, y: y / part.particles.length };
}

/** How many player parts are on the field. */
export function playerPartCount(world) {
  return world.parts.filter((part) => !part.target).length;
}

/** A demo build: a cart on the ramp, a beam bridge and a ball, so the title
 * screen already shows something moving. */
export function loadDemo(world) {
  clearPlayerParts(world);
  // A cart: a plank with a wheel on each end, parked on the ramp. The ramp
  // runs from (60,460) to (340,640), so its direction is (280,180); the
  // plank sits parallel to it, 20 px above it along the ramp normal (the
  // wheel radius), so the wheels rest on the ramp and the cart rolls instead
  // of dropping onto it.
  const plank = addBeamPart(world, 106, 466, 204, 529, 'plank');
  void plank;
  addWheelPart(world, 106, 466);
  addWheelPart(world, 204, 529);
  // A beam bridge across the middle, and a ball waiting above it.
  addBeamPart(world, 520, 633, 648, 633, 'beam');
  addBallPart(world, 584, 606);
  // A rope hanging from a hook with a weight on its end.
  addRopePart(world, 800, 92, 800, 220);
}

/** Remove every player part, leaving the tower and the static world. */
export function clearPlayerParts(world) {
  for (const part of [...world.parts]) {
    if (!part.target) removePart(world, part);
  }
}

/** The live edges of beams, planks and boxes, so other parts can rest on them. */
export function liveSegments(world) {
  const segments = [];
  for (const part of world.parts) {
    if (part.kind === 'beam' || part.kind === 'plank') {
      segments.push({ a: part.particles[0], b: part.particles[1], halfWidth: PARTS[part.kind].width / 2 });
    } else if (part.kind === 'box') {
      const c = part.particles;
      const edges = [[0, 1], [1, 2], [2, 3], [3, 0]];
      for (const [i, j] of edges) {
        segments.push({ a: c[i], b: c[j], halfWidth: 2 });
      }
    }
  }
  return segments;
}

/** Count the tower blocks knocked off the platform and the balls in the cup. */
export function scoreWorld(world) {
  let blocksDown = 0;
  for (const part of world.parts) {
    if (!part.target) continue;
    const centre = partCentre(part);
    const offPlatform = centre.x < PLATFORM.x1 - 12 || centre.x > PLATFORM.x2 + 12;
    const below = centre.y > PLATFORM.y1 + 24;
    if (offPlatform || below) blocksDown += 1;
  }
  let ballsInCup = 0;
  for (const part of world.parts) {
    if (part.kind !== 'ball') continue;
    const p = part.particles[0];
    const inside = p.x > CUP.x1 + 6 && p.x < CUP.x2 - 6 && p.y > CUP.topY + 6 && p.y < FIELD.groundY - 4;
    if (inside && particleSpeed(p) < 60) ballsInCup += 1;
  }
  const gainedBlocks = blocksDown - world.blocksDown;
  if (gainedBlocks > 0) {
    world.effects.push({ kind: 'score', x: 1080, y: 500, text: `+${gainedBlocks * POINTS_BLOCK}`, life: 1 });
  }
  world.blocksDown = blocksDown;
  world.ballsInCup = ballsInCup;
  world.score = blocksDown * POINTS_BLOCK + ballsInCup * POINTS_CUP;
}

/** Start a run: remember the build, then let gravity take over. */
export function startRun(world) {
  world.buildSnapshot = serializeWorld(world);
  world.mode = SCREEN_RUN;
  world.screen = SCREEN_RUN;
  world.runTime = 0;
  world.settleTime = 0;
  world.settled = false;
  world.result = null;
  world.runCount += 1;
}

/** Go back to building with the layout as it was before the run. */
export function backToBuild(world) {
  if (world.buildSnapshot !== null) deserializeWorld(world, world.buildSnapshot);
  world.mode = SCREEN_BUILD;
  world.screen = SCREEN_BUILD;
  world.result = null;
  world.effects.length = 0;
}

/** Step the world one fixed step. Returns true while the run should keep going. */
export function stepWorld(world, dt) {
  if (world.mode !== SCREEN_RUN) return false;
  world.runTime += dt;
  const broken = stepEngine(world.engine, dt, liveSegments(world));
  for (const point of broken) {
    world.effects.push({ kind: 'break', x: point.x, y: point.y, life: 0.6 });
    world.shake = Math.max(world.shake, 5);
  }
  scoreWorld(world);
  const fastest = fastestSpeed(world.engine);
  if (fastest < STILL_SPEED) {
    world.settleTime += dt;
  } else {
    world.settleTime = 0;
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 14);
  for (const effect of world.effects) effect.life -= dt;
  world.effects = world.effects.filter((effect) => effect.life > 0);
  if (world.settleTime >= SETTLE_SECONDS || world.runTime >= RUN_LIMIT_SECONDS) {
    finishRun(world);
    return false;
  }
  return true;
}

/** The run is over: work out the result and show it. */
function finishRun(world) {
  world.settled = true;
  world.mode = SCREEN_RESULT;
  world.screen = SCREEN_RESULT;
  const allDown = world.blocksDown >= TOWER_TOTAL;
  const verdict = allDown
    ? 'TOWER DOWN!'
    : world.blocksDown >= 6
      ? 'A fine wreck!'
      : world.ballsInCup > 0
        ? 'Cup found!'
        : world.blocksDown > 0
          ? 'It wobbles…'
          : 'Still standing. Build bigger!';
  world.result = {
    blocksDown: world.blocksDown,
    ballsInCup: world.ballsInCup,
    score: world.score,
    verdict,
  };
  if (world.score > world.best) world.best = world.score;
}

/** A plain snapshot of the dynamic state, for undo and for going back to build. */
export function serializeWorld(world) {
  const particleIds = new Map();
  const particles = world.engine.particles.map((p, index) => {
    particleIds.set(p, index);
    return { x: p.x, y: p.y, px: p.px, py: p.py, invMass: p.invMass, r: p.r, partId: p.partId };
  });
  const constraints = world.engine.constraints.map((c) => ({
    a: particleIds.get(c.a),
    b: particleIds.get(c.b),
    rest: c.rest,
    stiff: c.stiff,
    breakAt: c.breakAt,
    broken: c.broken,
  }));
  const parts = world.parts.map((part) => ({
    kind: part.kind,
    target: part.target,
    particles: part.particles.map((p) => particleIds.get(p)),
    constraints: part.constraints.map((c) => world.engine.constraints.indexOf(c)),
  }));
  return { particles, constraints, parts };
}

/** Restore a snapshot taken by serializeWorld. */
export function deserializeWorld(world, snapshot) {
  world.engine.particles.length = 0;
  world.engine.constraints.length = 0;
  world.parts.length = 0;
  const particles = snapshot.particles.map((data) => {
    const p = makeParticle(data.x, data.y, data.invMass, data.r);
    p.px = data.px;
    p.py = data.py;
    p.partId = data.partId;
    return p;
  });
  for (const p of particles) addParticle(world.engine, p);
  const constraints = snapshot.constraints.map((data) => {
    const c = makeConstraint(particles[data.a], particles[data.b], data.rest, data.stiff, data.breakAt);
    c.broken = data.broken;
    return c;
  });
  for (const c of constraints) addConstraint(world.engine, c);
  for (const data of snapshot.parts) {
    const part = {
      id: nextPartId,
      kind: data.kind,
      target: data.target,
      particles: data.particles.map((index) => particles[index]),
      constraints: data.constraints.map((index) => constraints[index]),
    };
    world.parts.push(part);
  }
  world.blocksDown = 0;
  world.ballsInCup = 0;
  world.score = 0;
}

/** Remember the build before a change, for undo. */
export function pushUndo(world) {
  world.undoStack.push(serializeWorld(world));
  if (world.undoStack.length > 20) world.undoStack.shift();
}

/** Undo the last build change. */
export function undo(world) {
  const snapshot = world.undoStack.pop();
  if (!snapshot) return;
  deserializeWorld(world, snapshot);
}
