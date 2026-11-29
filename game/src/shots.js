// Topple Lab — the screenshot scenes behind ?shot=chain|start|play|result.
// One clear job: stage a real frame of the game for a screenshot. Each scene
// plays the real rules forward from a fresh world for a fixed time, so the
// frame is what a short game really looks like and the same seed always gives
// the same frame.

import { STEP } from './config.js';
import {
  SCREEN_BUILD,
  SCREEN_RESULT,
  SCREEN_RUN,
  SCREEN_TITLE,
  addBallPart,
  addBeamPart,
  loadDemo,
  resetWorld,
  startRun,
  stepWorld,
} from './world.js';

const START_SECONDS = 2.5;
const PLAY_SECONDS = 1.2;
const CHAIN_SECONDS = 1.7;
const RESULT_LIMIT_SECONDS = 30;

/** Step the world forward for a number of seconds while it is running. */
function runFor(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (!stepWorld(world, STEP)) break;
  }
}

/** A heavy ball dropped onto the tower, to smash it for the collapse shot. */
function dropWrecker(world) {
  addBallPart(world, 1080, 180);
  addBallPart(world, 1000, 120);
}

/**
 * Set `world` to the named scene (chain, start, play or result) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world, seed = 1) {
  resetWorld(world, seed);
  if (name === 'chain') {
    // The cover: one chain reaction in a single frame. A ball rolls down
    // the ramp into the bumper, the bumper kicks it; the demo rocket fires
    // on its fuse and climbs to the star; wrecker balls smash the tower.
    // At 1.7 s the rocket is at the star (+50 just scored), the tower is
    // mid-collapse, and the ball is mid-bounce off the bumper.
    loadDemo(world);
    addBallPart(world, 110, 420);
    dropWrecker(world);
    startRun(world);
    runFor(world, CHAIN_SECONDS);
    return { screen: SCREEN_RUN, best: 0 };
  }
  if (name === 'play') {
    loadDemo(world);
    addBeamPart(world, 700, 480, 828, 480, 'beam');
    addBallPart(world, 764, 420);
    world.mode = SCREEN_RUN;
    world.screen = SCREEN_RUN;
    runFor(world, PLAY_SECONDS);
    world.mode = SCREEN_BUILD;
    world.screen = SCREEN_BUILD;
    return { screen: SCREEN_BUILD, best: 0 };
  }
  if (name === 'result') {
    loadDemo(world);
    dropWrecker(world);
    startRun(world);
    runFor(world, RESULT_LIMIT_SECONDS);
    return { screen: world.screen, best: world.best };
  }
  loadDemo(world);
  world.mode = SCREEN_RUN;
  world.screen = SCREEN_RUN;
  runFor(world, START_SECONDS);
  world.mode = SCREEN_TITLE;
  world.screen = SCREEN_TITLE;
  return { screen: SCREEN_TITLE, best: 0 };
}
