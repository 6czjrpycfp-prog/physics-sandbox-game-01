// Topple Lab's physics: a small verlet particle engine, written from
// scratch. Nothing here is a library: particles carry a position and the
// position they had a step ago, so velocity is just the difference.
// Distance constraints hold parts together (a beam is two particles and one
// constraint, a box is four particles and five), and a constraint can snap
// when it is stretched too far, which is what makes a structure collapse
// instead of merely toppling.

import { AIR_DAMPING, BALLOON_CEILING_Y, BUMPER_MAX_SPEED, COLLISION_PASSES, CONSTRAINT_ITERATIONS, GRAVITY, GROUND_FRICTION, RESTITUTION, STEP } from './config.js';

let nextParticleId = 1;
let nextConstraintId = 1;

/** A point with mass. pinned points never move (invMass 0). `lift` is a
 * per-particle upward acceleration (a balloon); `bounce` is a restitution
 * over 1 for a pinball-style bumper pad; `pulse` flashes a bumper after a hit. */
export function makeParticle(x, y, invMass, radius, lift = 0, bounce = 0) {
  return {
    id: nextParticleId++,
    x,
    y,
    px: x,
    py: y,
    invMass,
    r: radius,
    pinned: invMass === 0,
    partId: -1,
    lift,
    bounce,
    pulse: 0,
  };
}

/** A distance constraint between two particles. breakAt is the stretch ratio
 * (current length / rest length) past which it snaps; 0 means it never snaps. */
export function makeConstraint(a, b, rest, stiff, breakAt) {
  return {
    id: nextConstraintId++,
    a,
    b,
    rest,
    stiff,
    breakAt: breakAt || 0,
    broken: false,
  };
}

/** A fixed segment in the world (a ramp, a platform, a cup wall). */
export function makeSegment(x1, y1, x2, y2) {
  return { x1, y1, x2, y2 };
}

/** The whole simulation state: the particles, the constraints between them,
 * and the fixed segments they can rest on. */
export function createEngine(width, groundY) {
  return {
    width,
    groundY,
    particles: [],
    constraints: [],
    segments: [],
    broken: [],
  };
}

export function addParticle(engine, particle) {
  engine.particles.push(particle);
  return particle;
}

export function addConstraint(engine, constraint) {
  engine.constraints.push(constraint);
  return constraint;
}

export function addSegment(engine, segment) {
  engine.segments.push(segment);
  return segment;
}

/** Move every particle one step: velocity from the last step, plus gravity. */
function integrate(engine, dt) {
  const gravityStep = GRAVITY * dt * dt;
  for (const p of engine.particles) {
    if (p.pinned) continue;
    const vx = (p.x - p.px) * AIR_DAMPING;
    const vy = (p.y - p.py) * AIR_DAMPING;
    p.px = p.x;
    p.py = p.y;
    p.x += vx;
    // A balloon's lift is an upward acceleration that fights gravity.
    p.y += vy + gravityStep + p.lift * dt * dt;
  }
}

/** Snap every constraint whose stretch is past its breaking point, and
 * remember what broke so the game can play a sound and a puff. */
function breakOverstressed(engine) {
  for (const c of engine.constraints) {
    if (c.broken || !c.breakAt) continue;
    const dx = c.b.x - c.a.x;
    const dy = c.b.y - c.a.y;
    const dist = Math.hypot(dx, dy);
    if (dist > c.rest * c.breakAt) {
      c.broken = true;
      engine.broken.push({ x: (c.a.x + c.b.x) / 2, y: (c.a.y + c.b.y) / 2 });
    }
  }
}

/** Pull every constraint back toward its rest length, a few times a step. */
function solveConstraints(engine) {
  for (let iter = 0; iter < CONSTRAINT_ITERATIONS; iter += 1) {
    for (const c of engine.constraints) {
      if (c.broken) continue;
      const a = c.a;
      const b = c.b;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.0001) continue;
      const w = a.invMass + b.invMass;
      if (w === 0) continue;
      const diff = ((dist - c.rest) / dist) * c.stiff;
      const wa = a.invMass / w;
      const wb = b.invMass / w;
      a.x += dx * diff * wa;
      a.y += dy * diff * wa;
      b.x -= dx * diff * wb;
      b.y -= dy * diff * wb;
    }
  }
}

/** Push a particle out of the ground and walls, with friction and a small bounce. */
function collideBounds(engine, p) {
  // A balloon rises to a soft ceiling and hovers there, instead of
  // drifting up behind the toolbar.
  if (p.lift !== 0 && p.y < BALLOON_CEILING_Y) {
    p.y = BALLOON_CEILING_Y;
    const vy = p.y - p.py;
    if (vy < 0) p.py = p.y;
  }
  if (p.y + p.r > engine.groundY) {
    const vy = p.y - p.py;
    p.y = engine.groundY - p.r;
    // Friction: keep only part of the horizontal speed.
    p.px = p.x - (p.x - p.px) * GROUND_FRICTION;
    // Bounce: flip the vertical speed, keeping a little of it.
    if (vy > 0) p.py = p.y + vy * RESTITUTION;
  }
  if (p.x - p.r < 0) {
    const vx = p.x - p.px;
    p.x = p.r;
    if (vx < 0) p.px = p.x + vx * RESTITUTION;
  }
  if (p.x + p.r > engine.width) {
    const vx = p.x - p.px;
    p.x = engine.width - p.r;
    if (vx > 0) p.px = p.x + vx * RESTITUTION;
  }
}

/** Push a particle out of a fixed segment (a ramp, a platform, a cup wall). */
function collideSegment(engine, p, seg) {
  const dx = seg.x2 - seg.x1;
  const dy = seg.y2 - seg.y1;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((p.x - seg.x1) * dx + (p.y - seg.y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = seg.x1 + dx * t;
  const cy = seg.y1 + dy * t;
  const ox = p.x - cx;
  const oy = p.y - cy;
  const dist = Math.hypot(ox, oy);
  if (dist >= p.r) return;
  // One-sided: push the particle back to the side it came from, taken from
  // where it was a step ago. A plain push along the shortest way out would
  // shove a particle that a constraint nudged just under a platform further
  // down through it, and then it would fall free; the side it arrived from
  // is the side it belongs on.
  const pox = p.px - cx;
  const poy = p.py - cy;
  const pdist = Math.hypot(pox, poy);
  let nx;
  let ny;
  if (pdist < 0.0001) {
    if (dist < 0.0001) return;
    nx = ox / dist;
    ny = oy / dist;
  } else {
    nx = pox / pdist;
    ny = poy / pdist;
  }
  const push = p.r - dist;
  p.x += nx * push;
  p.y += ny * push;
  // Kill the velocity into the surface, keep the slide along it.
  const vx = p.x - p.px;
  const vy = p.y - p.py;
  const into = vx * nx + vy * ny;
  if (into < 0) {
    p.px = p.x - (vx - into * nx * (1 + RESTITUTION));
    p.py = p.y - (vy - into * ny * (1 + RESTITUTION));
  }
  // Friction: a particle resting on a segment resists sliding along it, so
  // a stack of boxes does not walk itself apart. Damp what is left of the
  // velocity (now mostly along the surface) the same way the ground does.
  const rvx = p.x - p.px;
  const rvy = p.y - p.py;
  p.px = p.x - rvx * GROUND_FRICTION;
  p.py = p.y - rvy * GROUND_FRICTION;
}

/** Push two round particles apart so they never overlap. A bumper pad
 * returns the hit with a pinball kick: the other particle's velocity along
 * the pad normal is reflected and amplified, then capped so the bounce
 * stays lively but cannot blow the simulation apart. Only applied while
 * the pair is approaching, so the kick fires once per contact, not on
 * every collision pass. */
function collidePair(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const min = a.r + b.r;
  const distSq = dx * dx + dy * dy;
  if (distSq >= min * min || distSq < 0.0001) return;
  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = min - dist;
  const w = a.invMass + b.invMass;
  if (w === 0) return;
  // Capture the velocities before the push: the push moves the particles,
  // so a velocity read after it is polluted by the correction — a fast
  // ball pushed out of a deep overlap would read as already moving away,
  // and the bumper kick below would never fire.
  const vax = a.x - a.px;
  const vay = a.y - a.py;
  const vbx = b.x - b.px;
  const vby = b.y - b.py;
  const wa = a.invMass / w;
  const wb = b.invMass / w;
  a.x -= nx * overlap * wa;
  a.y -= ny * overlap * wa;
  b.x += nx * overlap * wb;
  b.y += ny * overlap * wb;

  const e = Math.max(a.bounce || 0, b.bounce || 0);
  if (e > 0) {
    // The bumper is the pad; the other particle is the one that takes the
    // kick. The outward normal points from the bumper to the other.
    const bumperIsA = (a.bounce || 0) >= (b.bounce || 0);
    const other = bumperIsA ? b : a;
    const sx = bumperIsA ? nx : -nx;
    const sy = bumperIsA ? ny : -ny;
    // The other particle's velocity from before the push.
    const vx = bumperIsA ? vbx : vax;
    const vy = bumperIsA ? vby : vay;
    const vn = vx * sx + vy * sy;
    if (vn < 0) {
      const out = Math.min(-vn * e, BUMPER_MAX_SPEED * STEP);
      other.px = other.x - (vx + (out - vn) * sx);
      other.py = other.y - (vy + (out - vn) * sy);
      // Flash the pad so the hit reads on screen.
      const bumperP = bumperIsA ? a : b;
      bumperP.pulse = 1;
    }
  }
}

/** Push a particle out of a live segment (a beam, a plank, a box edge), and
 * shove the segment's own ends the other way, so a ball can rest on a beam. */
function collideLiveSegment(engine, p, a, b, halfWidth) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = a.x + dx * t;
  const cy = a.y + dy * t;
  const ox = p.x - cx;
  const oy = p.y - cy;
  const min = p.r + halfWidth;
  const dist = Math.hypot(ox, oy);
  if (dist >= min || dist < 0.0001) return;
  const nx = ox / dist;
  const ny = oy / dist;
  const push = min - dist;
  const w = p.invMass + a.invMass * (1 - t) + b.invMass * t;
  if (w === 0) return;
  p.x += nx * push * (p.invMass / w);
  p.y += ny * push * (p.invMass / w);
  const pushA = push * (a.invMass * (1 - t) / w);
  const pushB = push * (b.invMass * t / w);
  a.x -= nx * pushA;
  a.y -= ny * pushA;
  b.x -= nx * pushB;
  b.y -= ny * pushB;
  // Friction: a part resting on another part resists sliding along it, so a
  // stack of boxes stays put instead of walking itself off the edge. Damp
  // the particle's velocity along the segment.
  const segLen = Math.sqrt(lenSq);
  if (segLen > 0.0001) {
    const tx = dx / segLen;
    const ty = dy / segLen;
    const vx = p.x - p.px;
    const vy = p.y - p.py;
    const along = vx * tx + vy * ty;
    p.px = p.x - (vx - along * tx * (1 - GROUND_FRICTION));
    p.py = p.y - (vy - along * ty * (1 - GROUND_FRICTION));
  }
}

/** Run every collision pass for one step. */
function collide(engine, liveSegments) {
  // Pairs joined by a constraint (a wheel on its axle, a rope link on the
  // next, a box corner on its edge) are one rigid piece, so the circle
  // collision must not push them apart: build the set once per step.
  const joined = new Set();
  for (const c of engine.constraints) {
    if (c.broken) continue;
    joined.add(`${c.a.id}:${c.b.id}`);
    joined.add(`${c.b.id}:${c.a.id}`);
  }
  for (let pass = 0; pass < COLLISION_PASSES; pass += 1) {
    for (const p of engine.particles) {
      if (p.pinned) continue;
      collideBounds(engine, p);
      for (const seg of engine.segments) collideSegment(engine, p, seg);
    }
    const ps = engine.particles;
    for (let i = 0; i < ps.length; i += 1) {
      for (let j = i + 1; j < ps.length; j += 1) {
        if (ps[i].pinned && ps[j].pinned) continue;
        if (joined.has(`${ps[i].id}:${ps[j].id}`)) continue;
        collidePair(ps[i], ps[j]);
      }
    }
    for (const seg of liveSegments) {
      for (const p of engine.particles) {
        if (p === seg.a || p === seg.b || p.pinned) continue;
        collideLiveSegment(engine, p, seg.a, seg.b, seg.halfWidth);
      }
    }
  }
}

/**
 * Step the whole simulation forward by dt seconds. liveSegments are the
 * edges of beams, planks and boxes, so other parts can rest on them.
 * Returns the list of points where a constraint snapped this step.
 */
export function stepEngine(engine, dt, liveSegments) {
  engine.broken.length = 0;
  integrate(engine, dt);
  // A bumper's flash fades over about a quarter of a second.
  for (const p of engine.particles) {
    if (p.pulse > 0) p.pulse = Math.max(0, p.pulse - dt * 4);
  }
  breakOverstressed(engine);
  solveConstraints(engine);
  collide(engine, liveSegments);
  return engine.broken;
}

/** How fast a particle is moving, in px per second. */
export function particleSpeed(p) {
  return Math.hypot(p.x - p.px, p.y - p.py) / STEP;
}

/** The fastest particle in the engine, in px per second. */
export function fastestSpeed(engine) {
  let fastest = 0;
  for (const p of engine.particles) {
    if (p.pinned) continue;
    const speed = particleSpeed(p);
    if (speed > fastest) fastest = speed;
  }
  return fastest;
}
