// Topple Lab's input: mouse and keyboard, and the DOM toolbar. One clear
// job: turn a pointer into a build action, and never let a toolbar click
// leak into the game. In build mode the pointer places parts; in run mode it
// can grab a part and fling it.

import { FIELD, PARTS, TOWER_TOTAL } from './config.js';
import {
  SCREEN_BUILD,
  SCREEN_RESULT,
  SCREEN_RUN,
  SCREEN_TITLE,
  addBallPart,
  addBalloonPart,
  addBeamPart,
  addBoxPart,
  addBumperPart,
  addRocketPart,
  addRopePart,
  addWheelPart,
  backToBuild,
  clearPlayerParts,
  loadDemo,
  partAt,
  playerPartCount,
  pushUndo,
  removePart,
  startRun,
  undo,
} from './world.js';

const TOOLS = ['beam', 'plank', 'ball', 'box', 'wheel', 'rope', 'rocket', 'balloon', 'bumper', 'eraser'];

/** Where a pointer is in the game's logical coordinates. */
function toLogical(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * FIELD.width,
    y: ((clientY - rect.top) / rect.height) * FIELD.height,
  };
}

/** The nearest particle of any part to a point, for snapping a beam end. */
function nearestParticle(world, x, y, radius) {
  let best = null;
  let bestDist = radius;
  for (const p of world.engine.particles) {
    if (p.pinned) continue;
    const dist = Math.hypot(p.x - x, p.y - y);
    if (dist < bestDist) {
      bestDist = dist;
      best = p;
    }
  }
  return best;
}

/**
 * Wire up the canvas pointer, the keyboard and the DOM toolbar. Returns a
 * small handle the main loop uses to read the drag state.
 */
export function createInput(world, canvas, onModeChange) {
  const input = {
    pointer: null,
    drag: null,
    grab: null,
    hover: { x: 0, y: 0 },
  };

  /** Place a part for the current tool at a point, with the drag's angle. */
  function placeAt(x, y, angle) {
    const tool = world.selectedTool;
    if (playerPartCount(world) >= 40 && tool !== 'eraser') return false;
    if (tool === 'beam' || tool === 'plank') {
      const len = PARTS[tool].len;
      const dx = Math.cos(angle) * len / 2;
      const dy = Math.sin(angle) * len / 2;
      pushUndo(world);
      addBeamPart(world, x - dx, y - dy, x + dx, y + dy, tool);
      return true;
    }
    if (tool === 'ball') {
      pushUndo(world);
      addBallPart(world, x, y);
      return true;
    }
    if (tool === 'box') {
      pushUndo(world);
      addBoxPart(world, x, y, false);
      return true;
    }
    if (tool === 'wheel') {
      pushUndo(world);
      addWheelPart(world, x, y);
      return true;
    }
    if (tool === 'rocket') {
      pushUndo(world);
      addRocketPart(world, x, y);
      return true;
    }
    if (tool === 'balloon') {
      pushUndo(world);
      addBalloonPart(world, x, y);
      return true;
    }
    if (tool === 'bumper') {
      pushUndo(world);
      addBumperPart(world, x, y);
      return true;
    }
    return false;
  }

  function canvasDown(event) {
    const pos = toLogical(canvas, event.clientX, event.clientY);
    input.pointer = pos;
    if (world.screen === SCREEN_TITLE) {
      onModeChange(SCREEN_BUILD);
      return;
    }
    if (world.screen === SCREEN_RESULT) {
      backToBuild(world);
      onModeChange(SCREEN_BUILD);
      refreshToolbar(world);
      return;
    }
    if (world.screen === SCREEN_RUN) {
      // Grab a part and fling it.
      const part = partAt(world, pos.x, pos.y);
      if (part !== null) {
        input.grab = { part, x: pos.x, y: pos.y, px: pos.x, py: pos.y };
      }
      return;
    }
    if (world.screen !== SCREEN_BUILD) return;
    if (pos.y < FIELD.toolbarH + 8) return;
    const tool = world.selectedTool;
    if (tool === 'eraser') {
      const part = partAt(world, pos.x, pos.y);
      if (part !== null) {
        pushUndo(world);
        removePart(world, part);
      }
      return;
    }
    if (tool === 'rope') {
      const anchor = nearestParticle(world, pos.x, pos.y, 30);
      const hook = anchor !== null ? anchor : null;
      input.drag = { tool, ax: hook !== null ? hook.x : pos.x, ay: hook !== null ? hook.y : pos.y, x: pos.x, y: pos.y };
      return;
    }
    if (tool === 'beam' || tool === 'plank') {
      const anchor = nearestParticle(world, pos.x, pos.y, 30);
      input.drag = {
        tool,
        ax: anchor !== null ? anchor.x : pos.x,
        ay: anchor !== null ? anchor.y : pos.y,
        x: pos.x,
        y: pos.y,
      };
      return;
    }
    input.drag = { tool, ax: pos.x, ay: pos.y, x: pos.x, y: pos.y };
  }

  function canvasMove(event) {
    const pos = toLogical(canvas, event.clientX, event.clientY);
    input.pointer = pos;
    input.hover = pos;
    if (input.grab !== null) {
      input.grab.px = input.grab.x;
      input.grab.py = input.grab.y;
      input.grab.x = pos.x;
      input.grab.y = pos.y;
      return;
    }
    if (input.drag === null) return;
    input.drag.x = pos.x;
    input.drag.y = pos.y;
  }

  function canvasUp(event) {
    const pos = toLogical(canvas, event.clientX, event.clientY);
    if (input.grab !== null) {
      // Let go: the part keeps the fling from the drag.
      for (const p of input.grab.part.particles) {
        if (p.pinned) continue;
        const vx = (input.grab.x - input.grab.px) * 2;
        const vy = (input.grab.y - input.grab.py) * 2;
        p.px = p.x - vx;
        p.py = p.y - vy;
      }
      input.grab = null;
      return;
    }
    if (input.drag === null) return;
    const drag = input.drag;
    input.drag = null;
    if (world.screen !== SCREEN_BUILD) return;
    if (drag.tool === 'rope') {
      if (Math.hypot(drag.x - drag.ax, drag.y - drag.ay) < 30) return;
      pushUndo(world);
      addRopePart(world, drag.ax, drag.ay, drag.x, drag.y);
      return;
    }
    if (drag.tool === 'beam' || drag.tool === 'plank') {
      const angle = Math.atan2(drag.y - drag.ay, drag.x - drag.ax);
      const cx = (drag.ax + drag.x) / 2;
      const cy = (drag.ay + drag.y) / 2;
      if (Math.hypot(drag.x - drag.ax, drag.y - drag.ay) < 12) {
        placeAt(drag.ax, drag.ay, 0);
      } else {
        placeAt(cx, cy, angle);
      }
      return;
    }
    placeAt(pos.x, pos.y, 0);
  }

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    canvasDown(event);
  });
  canvas.addEventListener('pointermove', canvasMove);
  canvas.addEventListener('pointerup', canvasUp);
  canvas.addEventListener('pointercancel', () => {
    input.drag = null;
    input.grab = null;
  });

  // While a part is grabbed, pin it to the pointer every frame.
  input.applyGrab = function applyGrab() {
    if (input.grab === null) return;
    for (const p of input.grab.part.particles) {
      if (p.pinned) continue;
      p.px = p.x;
      p.py = p.y;
      p.x = input.grab.x;
      p.y = input.grab.y;
    }
  };

  /** The ghost preview of the part being placed, for the renderer. */
  input.ghost = function ghost() {
    if (input.drag === null || world.screen !== SCREEN_BUILD) return null;
    const drag = input.drag;
    if (drag.tool === 'beam' || drag.tool === 'plank') {
      const angle = Math.atan2(drag.y - drag.ay, drag.x - drag.ax);
      const len = PARTS[drag.tool].len;
      const cx = (drag.ax + drag.x) / 2;
      const cy = (drag.ay + drag.y) / 2;
      const dx = Math.cos(angle) * len / 2;
      const dy = Math.sin(angle) * len / 2;
      return { kind: drag.tool, x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy };
    }
    if (drag.tool === 'rope') {
      return { kind: 'rope', x1: drag.ax, y1: drag.ay, x2: drag.x, y2: drag.y };
    }
    return { kind: drag.tool, x1: drag.x, y1: drag.y, x2: drag.x, y2: drag.y };
  };

  // ---- the DOM toolbar ----
  const toolbar = document.getElementById('toolbar');
  if (toolbar !== null) {
    toolbar.addEventListener('pointerdown', (event) => event.stopPropagation());
    toolbar.addEventListener('click', (event) => event.stopPropagation());
    for (const tool of TOOLS) {
      const button = document.getElementById(`tool-${tool}`);
      if (button === null) continue;
      button.addEventListener('click', () => {
        world.selectedTool = tool;
        refreshToolbar(world);
      });
    }
    const runButton = document.getElementById('action-run');
    if (runButton !== null) {
      runButton.addEventListener('click', () => {
        if (world.screen === SCREEN_BUILD) {
          startRun(world);
          onModeChange(SCREEN_RUN);
        } else if (world.screen === SCREEN_RUN) {
          backToBuild(world);
          onModeChange(SCREEN_BUILD);
        } else if (world.screen === SCREEN_RESULT) {
          backToBuild(world);
          onModeChange(SCREEN_BUILD);
        }
        refreshToolbar(world);
      });
    }
    const undoButton = document.getElementById('action-undo');
    if (undoButton !== null) {
      undoButton.addEventListener('click', () => {
        if (world.screen === SCREEN_BUILD) undo(world);
      });
    }
    const clearButton = document.getElementById('action-clear');
    if (clearButton !== null) {
      clearButton.addEventListener('click', () => {
        if (world.screen === SCREEN_BUILD) {
          pushUndo(world);
          clearPlayerParts(world);
        }
      });
    }
    const demoButton = document.getElementById('action-demo');
    if (demoButton !== null) {
      demoButton.addEventListener('click', () => {
        if (world.screen === SCREEN_BUILD) {
          pushUndo(world);
          loadDemo(world);
        }
      });
    }
    const soundButton = document.getElementById('action-sound');
    if (soundButton !== null) {
      soundButton.addEventListener('click', () => {
        world.sound = !world.sound;
        soundButton.textContent = world.sound ? '🔊' : '🔇';
      });
    }
  }

  // ---- the keyboard ----
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === 'r' && (world.screen === SCREEN_BUILD || world.screen === SCREEN_RESULT)) {
      startRun(world);
      onModeChange(SCREEN_RUN);
      refreshToolbar(world);
    } else if (key === 'b' && world.screen !== SCREEN_TITLE) {
      backToBuild(world);
      onModeChange(SCREEN_BUILD);
      refreshToolbar(world);
    } else if (key === 'u' && world.screen === SCREEN_BUILD) {
      undo(world);
    } else if (key === 'c' && world.screen === SCREEN_BUILD) {
      pushUndo(world);
      clearPlayerParts(world);
    } else if (key === 'd' && world.screen === SCREEN_BUILD) {
      pushUndo(world);
      loadDemo(world);
    } else if (key === 'm') {
      world.sound = !world.sound;
      const soundButton = document.getElementById('action-sound');
      if (soundButton !== null) soundButton.textContent = world.sound ? '🔊' : '🔇';
    } else if (key >= '1' && key <= '9') {
      const tool = TOOLS[Number(key) - 1];
      if (tool !== undefined) {
        world.selectedTool = tool;
        refreshToolbar(world);
      }
    } else if (key === '0') {
      const tool = TOOLS[9];
      if (tool !== undefined) {
        world.selectedTool = tool;
        refreshToolbar(world);
      }
    } else if (key === 'escape') {
      if (world.screen === SCREEN_RESULT || world.screen === SCREEN_RUN) {
        backToBuild(world);
        onModeChange(SCREEN_BUILD);
        refreshToolbar(world);
      }
    }
  });

  refreshToolbar(world);
  return input;
}

/** Mark the selected tool and the run button's label in the toolbar. */
export function refreshToolbar(world) {
  for (const tool of TOOLS) {
    const button = document.getElementById(`tool-${tool}`);
    if (button === null) continue;
    button.classList.toggle('selected', world.selectedTool === tool);
  }
  const runButton = document.getElementById('action-run');
  if (runButton !== null) {
    runButton.textContent = world.screen === SCREEN_RUN ? '⏸ Build' : '▶ Run';
    runButton.classList.toggle('running', world.screen === SCREEN_RUN);
  }
  const status = document.getElementById('status-line');
  if (status !== null) {
    status.textContent = `Tower ${world.blocksDown}/${TOWER_TOTAL} down · Cup ${world.ballsInCup} · Star ${world.starHit ? '★' : '☆'} · Score ${world.score}`;
  }
}
