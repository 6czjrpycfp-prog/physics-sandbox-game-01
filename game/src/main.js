// Topple Lab — the entry point. One clear job: boot the game, run the loop,
// and stage a screenshot scene when the page is opened with ?shot=.
// The game is plain static files: a canvas, a DOM toolbar, and ES modules.

import { BEST_KEY, FIELD, STEP, TOWER_TOTAL } from './config.js';
import { createInput, refreshToolbar } from './input.js';
import { drawWorld } from './render.js';
import { stageShot } from './shots.js';
import { playBreak, playCup, playLaunch, playStar, playWin } from './audio.js';
import { SCREEN_BUILD, SCREEN_RESULT, SCREEN_RUN, SCREEN_TITLE, createWorld, loadDemo, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 1) || 1;

const world = createWorld(seed);
world.best = Number(window.localStorage.getItem(BEST_KEY) || 0) || 0;

let frozen = false;
let lastStatusText = '';
let lastCupCount = 0;
let lastBreakCount = 0;

if (shotName !== null) {
  // A screenshot scene: stage a real frame, then freeze it so the picture
  // is exactly the frame that was staged.
  const staged = stageShot(shotName, world, seed);
  world.screen = staged.screen;
  world.best = staged.best;
  frozen = true;
} else {
  loadDemo(world);
  world.screen = SCREEN_TITLE;
}

const input = createInput(world, canvas, (screen) => {
  world.screen = screen;
  if (screen === SCREEN_BUILD && world.mode === SCREEN_TITLE) world.mode = SCREEN_BUILD;
  refreshToolbar(world);
});

/** Save the best score for this browser. */
function saveBest() {
  window.localStorage.setItem(BEST_KEY, String(world.best));
}

let lastTime = 0;
let accumulator = 0;

/** One animation frame: step the sim on a fixed clock, then draw. */
function frame(timestamp) {
  const time = timestamp / 1000;
  if (lastTime === 0) lastTime = timestamp;
  let dt = (timestamp - lastTime) / 1000;
  lastTime = timestamp;
  if (dt > 0.25) dt = 0.25;

  if (!frozen && world.screen === SCREEN_RUN) {
    input.applyGrab();
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const before = world.engine.broken.length;
      stepWorld(world, STEP);
      if (world.engine.broken.length > before && world.sound) playBreak();
      if (world.ballsInCup > lastCupCount && world.sound) playCup();
      lastCupCount = world.ballsInCup;
      // Rocket launches and star hits arrive as events from the world.
      if (world.events.length > 0) {
        for (const event of world.events) {
          if (event === 'launch' && world.sound) playLaunch();
          if (event === 'star' && world.sound) playStar();
        }
        world.events.length = 0;
      }
      if (world.screen === SCREEN_RESULT) {
        saveBest();
        if (world.sound) playWin(world.blocksDown >= 6 || world.ballsInCup > 0);
        break;
      }
    }
    lastBreakCount = world.engine.broken.length;
  } else {
    accumulator = 0;
  }
  void lastBreakCount;

  // The status line in the toolbar follows the live score.
  const statusText = `Tower ${world.blocksDown}/${TOWER_TOTAL} down · Cup ${world.ballsInCup} · Star ${world.starHit ? '★' : '☆'} · Score ${world.score}`;
  if (statusText !== lastStatusText) {
    lastStatusText = statusText;
    const line = document.getElementById('status-line');
    if (line !== null) line.textContent = statusText;
  }
  if (status !== null) {
    status.textContent = `Topple Lab: ${world.blocksDown} of ${TOWER_TOTAL} tower blocks down, ${world.ballsInCup} balls in the cup, ${world.starHit ? 'star touched, ' : 'star not touched, '}score ${world.score}.`;
  }

  drawWorld(ctx, world, input.ghost(), time);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
