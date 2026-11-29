// Topple Lab's renderer: everything the player sees, drawn on one canvas.
// The world is a warm workshop yard — sky, sun and drifting clouds, a dirt
// ground with grass, a wooden ramp, a steel platform holding a brick tower,
// and a cup waiting for balls. Parts are drawn with weight: shadows under
// them, wood grain on beams, a hub and spokes on wheels.

import { FIELD, FONT, PALETTE, PARTS, TOWER_TOTAL } from './config.js';
import { CUP, HOOKS, PLATFORM, RAMP, SCREEN_BUILD, SCREEN_RESULT, SCREEN_RUN, SCREEN_TITLE, partCentre } from './world.js';

export const SCREEN_OVER = SCREEN_RESULT;
export const SCREEN_PLAY = SCREEN_RUN;

/** Round a rectangle path (no Path2D.roundRect in older browsers). */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The sky, sun, clouds, hills and ground. */
function drawBackground(ctx, world, time) {
  const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  gradient.addColorStop(0, PALETTE.skyTop);
  gradient.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  // The sun, with a soft glow.
  const sunGlow = ctx.createRadialGradient(1120, 110, 10, 1120, 110, 120);
  sunGlow.addColorStop(0, 'rgba(255, 217, 77, 0.9)');
  sunGlow.addColorStop(1, 'rgba(255, 217, 77, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(1000, 0, 240, 230);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(1120, 110, 42, 0, Math.PI * 2);
  ctx.fill();

  // Drifting clouds.
  ctx.fillStyle = PALETTE.cloud;
  for (const cloud of world.clouds) {
    const cx = ((cloud.x + time * cloud.speed) % (FIELD.width + 240)) - 120;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.ellipse(cx, cloud.y, 52, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 38, cloud.y + 6, 38, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 38, cloud.y + 7, 34, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Distant hills.
  ctx.fillStyle = '#9ec98f';
  ctx.beginPath();
  ctx.moveTo(0, 600);
  ctx.quadraticCurveTo(220, 520, 460, 592);
  ctx.quadraticCurveTo(700, 540, 940, 596);
  ctx.quadraticCurveTo(1120, 560, 1280, 600);
  ctx.lineTo(1280, 640);
  ctx.lineTo(0, 640);
  ctx.closePath();
  ctx.fill();

  // The dirt ground and its grass top.
  ctx.fillStyle = PALETTE.ground;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  ctx.fillStyle = PALETTE.dirt;
  for (let i = 0; i < 40; i += 1) {
    const px = ((i * 173) % FIELD.width) + 10;
    const py = FIELD.groundY + 14 + ((i * 47) % 56);
    ctx.fillRect(px, py, 8, 3);
  }
  ctx.fillStyle = PALETTE.groundTop;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, 10);
  ctx.fillStyle = '#4c8a3e';
  for (let x = 8; x < FIELD.width; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, FIELD.groundY);
    ctx.lineTo(x + 3, FIELD.groundY - 8);
    ctx.lineTo(x + 6, FIELD.groundY);
    ctx.closePath();
    ctx.fill();
  }

  // The ramp: a wooden slope with planks and posts.
  ctx.strokeStyle = PALETTE.rampEdge;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(RAMP.x1, RAMP.y1);
  ctx.lineTo(RAMP.x2, RAMP.y2);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.ramp;
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(RAMP.x1, RAMP.y1);
  ctx.lineTo(RAMP.x2, RAMP.y2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.lineWidth = 2;
  for (let t = 0.15; t < 1; t += 0.15) {
    const x = RAMP.x1 + (RAMP.x2 - RAMP.x1) * t;
    const y = RAMP.y1 + (RAMP.y2 - RAMP.y1) * t;
    ctx.beginPath();
    ctx.moveTo(x - 4, y + 8);
    ctx.lineTo(x + 4, y - 8);
    ctx.stroke();
  }

  // The platform and its posts.
  ctx.fillStyle = PALETTE.platformEdge;
  ctx.fillRect(PLATFORM.x1 - 4, PLATFORM.y1 - 6, PLATFORM.x2 - PLATFORM.x1 + 8, 10);
  ctx.fillStyle = PALETTE.platform;
  ctx.fillRect(PLATFORM.x1, PLATFORM.y1 - 4, PLATFORM.x2 - PLATFORM.x1, 6);
  ctx.fillStyle = PALETTE.platformEdge;
  ctx.fillRect(PLATFORM.x1 + 10, PLATFORM.y1 + 4, 8, FIELD.groundY - PLATFORM.y1 - 4);
  ctx.fillRect(PLATFORM.x2 - 18, PLATFORM.y1 + 4, 8, FIELD.groundY - PLATFORM.y1 - 4);
  ctx.fillStyle = '#8b98a8';
  for (let x = PLATFORM.x1 + 24; x < PLATFORM.x2 - 10; x += 26) {
    ctx.fillRect(x, PLATFORM.y1 - 4, 3, 6);
  }

  // The cup: a U that catches balls, with a star on it.
  ctx.strokeStyle = PALETTE.cup;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(CUP.x1, CUP.topY);
  ctx.lineTo(CUP.x1, FIELD.groundY - 4);
  ctx.lineTo(CUP.x2, FIELD.groundY - 4);
  ctx.lineTo(CUP.x2, CUP.topY);
  ctx.stroke();
  ctx.fillStyle = PALETTE.cup;
  ctx.font = `bold 22px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('★', (CUP.x1 + CUP.x2) / 2, FIELD.groundY - 14);

  // Ceiling hooks for ropes.
  ctx.strokeStyle = '#7a6a55';
  ctx.lineWidth = 4;
  for (const hook of HOOKS) {
    ctx.beginPath();
    ctx.arc(hook.x, hook.y, 8, Math.PI * 0.15, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(hook.x, hook.y - 8);
    ctx.lineTo(hook.x, hook.y - 16);
    ctx.stroke();
  }
}

/** A soft shadow under a part, on the ground or on the platform it rests on. */
function drawShadow(ctx, x, y, width, groundY) {
  const dy = groundY - y;
  if (dy < 0 || dy > 260) return;
  const alpha = Math.max(0.05, 0.22 - dy / 1300);
  ctx.fillStyle = `rgba(40, 24, 10, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, groundY + 4, width / 2, 5, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** A beam or plank: a thick wooden bar between its two end particles. */
function drawBeam(ctx, part) {
  const a = part.particles[0];
  const b = part.particles[1];
  const def = PARTS[part.kind];
  const midX = (a.x + b.x) / 2;
  const midY = (a.y + b.y) / 2;
  drawShadow(ctx, midX, midY, def.len, FIELD.groundY);
  ctx.lineCap = 'round';
  ctx.strokeStyle = def === PARTS.beam ? PALETTE.beamEdge : PALETTE.plankEdge;
  ctx.lineWidth = def.width + 4;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.strokeStyle = def === PARTS.beam ? PALETTE.beam : PALETTE.plank;
  ctx.lineWidth = def.width;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  // Wood grain along the bar.
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  // Joint bolts.
  ctx.fillStyle = '#5d3d20';
  for (const p of [a, b]) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A ball: a round weight with a shine. */
function drawBall(ctx, part) {
  const p = part.particles[0];
  drawShadow(ctx, p.x, p.y, p.r * 2, FIELD.groundY);
  ctx.fillStyle = PALETTE.ballEdge;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ball;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r - 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.arc(p.x - p.r * 0.35, p.y - p.r * 0.4, p.r * 0.28, 0, Math.PI * 2);
  ctx.fill();
}

/** A box: a quad through its four corners, with a tape stripe. */
function drawBox(ctx, part) {
  const c = part.particles;
  const centre = partCentre(part);
  drawShadow(ctx, centre.x, centre.y, PARTS.box.size, FIELD.groundY);
  ctx.beginPath();
  ctx.moveTo(c[0].x, c[0].y);
  for (let i = 1; i < 4; i += 1) ctx.lineTo(c[i].x, c[i].y);
  ctx.closePath();
  ctx.fillStyle = part.target ? PALETTE.towerBox : PALETTE.box;
  ctx.fill();
  ctx.strokeStyle = PALETTE.boxEdge;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Tape across the middle.
  ctx.strokeStyle = 'rgba(120, 80, 30, 0.45)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo((c[0].x + c[3].x) / 2, (c[0].y + c[3].y) / 2);
  ctx.lineTo((c[1].x + c[2].x) / 2, (c[1].y + c[2].y) / 2);
  ctx.stroke();
  // Corner rivets.
  ctx.fillStyle = PALETTE.boxEdge;
  for (const p of c) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A wheel: a tyre, a hub and spokes, turning as it rolls. */
function drawWheel(ctx, part, time) {
  const p = part.particles[0];
  drawShadow(ctx, p.x, p.y, p.r * 2, FIELD.groundY);
  ctx.fillStyle = PALETTE.wheel;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3d424b';
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r - 4, 0, Math.PI * 2);
  ctx.fill();
  const angle = (p.x / p.r) * 0.6 + time * 0.2;
  ctx.strokeStyle = '#9aa2ae';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i += 1) {
    const a = angle + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(a) * (p.r - 6), p.y + Math.sin(a) * (p.r - 6));
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.wheelHub;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a6d1f';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

/** A rope: a sagging line through its links, with a weight on the end. */
function drawRope(ctx, part) {
  const ps = part.particles;
  ctx.strokeStyle = PALETTE.rope;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ps[0].x, ps[0].y);
  for (let i = 1; i < ps.length - 1; i += 1) ctx.lineTo(ps[i].x, ps[i].y);
  ctx.stroke();
  const weight = ps[ps.length - 1];
  ctx.fillStyle = '#6b5a44';
  ctx.beginPath();
  ctx.arc(weight.x, weight.y, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a755a';
  ctx.beginPath();
  ctx.arc(weight.x, weight.y, 9, 0, Math.PI * 2);
  ctx.fill();
}

/** The ghost of the part being placed: the same shape, translucent. */
function drawGhost(ctx, ghost) {
  if (ghost === null) return;
  ctx.save();
  ctx.globalAlpha = 0.55;
  if (ghost.kind === 'beam' || ghost.kind === 'plank') {
    const def = PARTS[ghost.kind];
    ctx.lineCap = 'round';
    ctx.strokeStyle = def === PARTS.beam ? PALETTE.beam : PALETTE.plank;
    ctx.lineWidth = def.width;
    ctx.beginPath();
    ctx.moveTo(ghost.x1, ghost.y1);
    ctx.lineTo(ghost.x2, ghost.y2);
    ctx.stroke();
  } else if (ghost.kind === 'rope') {
    ctx.strokeStyle = PALETTE.rope;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ghost.x1, ghost.y1);
    ctx.lineTo(ghost.x2, ghost.y2);
    ctx.stroke();
  } else if (ghost.kind === 'ball' || ghost.kind === 'wheel') {
    ctx.fillStyle = ghost.kind === 'ball' ? PALETTE.ball : PALETTE.wheel;
    ctx.beginPath();
    ctx.arc(ghost.x1, ghost.y1, 20, 0, Math.PI * 2);
    ctx.fill();
  } else if (ghost.kind === 'box') {
    const half = PARTS.box.size / 2;
    ctx.fillStyle = PALETTE.box;
    ctx.fillRect(ghost.x1 - half, ghost.y1 - half, PARTS.box.size, PARTS.box.size);
  }
  ctx.restore();
}

/** Dust, break bursts and floating score text. */
function drawEffects(ctx, world) {
  for (const effect of world.effects) {
    if (effect.kind === 'break') {
      const alpha = Math.max(0, effect.life / 0.6);
      ctx.fillStyle = `rgba(139, 94, 52, ${alpha})`;
      for (let i = 0; i < 8; i += 1) {
        const angle = (i / 8) * Math.PI * 2;
        const dist = (0.6 - effect.life) * 60;
        ctx.beginPath();
        ctx.arc(effect.x + Math.cos(angle) * dist, effect.y + Math.sin(angle) * dist, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (effect.kind === 'score') {
      const alpha = Math.max(0, effect.life);
      ctx.fillStyle = `rgba(62, 142, 79, ${alpha})`;
      ctx.font = `bold 26px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(effect.text, effect.x, effect.y - (1 - effect.life) * 40);
    }
  }
}

/** A cream panel with a title, used by the title and result screens. */
function drawPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(30, 20, 10, 0.35)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.stroke();
}

/** The title screen: the name, what to do, and how to play. */
function drawTitle(ctx, world) {
  drawPanel(ctx, 300, 150, 680, 380);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `bold 64px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('TOPPLE LAB', 640, 235);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `28px ${FONT}`;
  ctx.fillText('A physics sandbox — build it, run it, break it', 640, 285);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `20px ${FONT}`;
  ctx.fillText('Pick a part from the toolbar, click and drag to place it.', 640, 335);
  ctx.fillText('Press ▶ Run and watch gravity take over.', 640, 365);
  ctx.fillText('Knock the tower off its platform, land balls in the cup.', 640, 395);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('Click anywhere to build', 640, 470);
  if (world.best > 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `20px ${FONT}`;
    ctx.fillText(`Best score: ${world.best}`, 640, 505);
  }
}

/** The result screen: what happened, the score, and what to do next. */
function drawResult(ctx, world) {
  const result = world.result;
  drawPanel(ctx, 330, 170, 620, 340);
  ctx.fillStyle = result.blocksDown >= TOWER_TOTAL ? PALETTE.good : PALETTE.accent;
  ctx.font = `bold 52px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(result.verdict, 640, 245);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `26px ${FONT}`;
  ctx.fillText(`Tower blocks down: ${result.blocksDown} / ${TOWER_TOTAL}`, 640, 305);
  ctx.fillText(`Balls in the cup: ${result.ballsInCup}`, 640, 345);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText(`Score ${result.score}`, 640, 405);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `20px ${FONT}`;
  ctx.fillText(`Best ${world.best} · Click to build again, or press ▶ Run to retry`, 640, 455);
}

/** A hint line at the bottom while building, and a settling note while running. */
function drawHint(ctx, world) {
  ctx.font = `18px ${FONT}`;
  ctx.textAlign = 'center';
  if (world.screen === SCREEN_BUILD) {
    ctx.fillStyle = 'rgba(58, 44, 28, 0.75)';
    const tool = world.selectedTool;
    const hint = tool === 'eraser'
      ? 'Click a part to remove it · keys 1–7 pick a tool · R runs'
      : tool === 'rope'
        ? 'Drag from a hook or a part to hang a rope · R runs'
        : 'Drag to place and aim · snap ends onto other parts · R runs';
    ctx.fillText(hint, 640, 706);
  } else if (world.screen === SCREEN_RUN) {
    ctx.fillStyle = 'rgba(58, 44, 28, 0.75)';
    ctx.fillText('Running — grab a part to fling it · B goes back to building', 640, 706);
  }
}

/**
 * Draw the whole game: the world, the parts, the effects, the ghost, and
 * whichever screen is on top. time is seconds since the page loaded.
 */
export function drawWorld(ctx, world, ghost, time) {
  ctx.save();
  if (world.shake > 0) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawBackground(ctx, world, time);
  for (const part of world.parts) {
    if (part.kind === 'beam' || part.kind === 'plank') drawBeam(ctx, part);
    else if (part.kind === 'ball') drawBall(ctx, part);
    else if (part.kind === 'box') drawBox(ctx, part);
    else if (part.kind === 'wheel') drawWheel(ctx, part, time);
    else if (part.kind === 'rope') drawRope(ctx, part);
  }
  drawEffects(ctx, world);
  drawGhost(ctx, ghost);
  ctx.restore();
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world);
  else if (world.screen === SCREEN_RESULT) drawResult(ctx, world);
  else drawHint(ctx, world);
}
