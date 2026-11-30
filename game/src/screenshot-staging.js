// Deterministic screenshot staging behind ?shot=1..4&seed=N. Each scene
// arranges the real game state (same world, same renderer) so the frame
// shows exactly what that moment of play looks like:
//   1 — bright day: survivor mid-gather among trees/rocks/bushes, full HUD
//   2 — deep night: campfire lit, walls up, wolves closing in
//   3 — crafting panel open with a stocked inventory
//   4 — game-over score screen after a multi-day run
import { generateWorld } from './world-generation.js';
import { makeClock } from './day-night-cycle.js';
import { makePlayer } from './player-controller.js';
import { makeInventory } from './inventory-and-crafting.js';
import { makeWolf } from './enemy-ai.js';
import { placeStructure } from './building-placement.js';
import { SCORE } from './game-config.js';

export function freshState(seed) {
  const world = generateWorld(seed);
  return {
    world,
    clock: makeClock(0.12),
    player: makePlayer(world.spawn),
    inventory: makeInventory(),
    structures: [],
    wolves: [],
    particles: [],
    stats: { gathered: 0, crafted: 0, kills: 0 },
    score: 0,
    nightSpawned: false,
    over: false,
  };
}

function recomputeScore(state) {
  state.score =
    (state.clock.day - 1) * SCORE.perDay +
    state.stats.gathered * SCORE.perResource +
    state.stats.crafted * SCORE.perCraft +
    state.stats.kills * SCORE.perKill;
}

/** Put the survivor beside a cluster of nodes, mid-swing, pockets part-full. */
function stageGathering(state) {
  const p = state.player;
  // Find a tree with neighbours so the frame is busy.
  const tree = state.world.nodes.find((n) => n.kind === 'tree');
  p.x = tree.x + 40; p.y = tree.y + 26;
  p.facing = -1; p.swing = 0.7; p.moving = true; p.walkPhase = 2.1;
  tree.hp = 2; tree.shake = 0.6;
  state.inventory.wood = 7;
  state.inventory.stone = 3;
  state.inventory.berry = 4;
  state.stats.gathered = 14;
  state.clock.phase = 0.18; // late morning
  state.clock.day = 1;
  recomputeScore(state);
  return { screen: 'play', craftOpen: false, prompt: 'E — Gather Wood 🪵' };
}

/** Night: campfire burning inside a wall corner, three wolves approaching. */
function stageNight(state) {
  const p = state.player;
  p.x = state.world.spawn.x; p.y = state.world.spawn.y;
  p.health = 72; p.hunger = 58;
  state.inventory.wood = 9; state.inventory.stone = 5; state.inventory.berry = 2;
  state.inventory.hasAxe = true; state.inventory.hasTorch = true;
  placeStructure(state, 'campfire', p.x + 56, p.y + 10);
  placeStructure(state, 'wall', p.x - 48, p.y - 40);
  placeStructure(state, 'wall', p.x - 16, p.y - 56);
  placeStructure(state, 'wall', p.x + 16, p.y - 56);
  placeStructure(state, 'wall', p.x - 48, p.y + 24);
  const w1 = makeWolf(p.x - 150, p.y + 70); w1.facing = 1;
  const w2 = makeWolf(p.x + 180, p.y - 40); w2.facing = -1; w2.hp = 18;
  const w3 = makeWolf(p.x + 120, p.y + 140); w3.facing = -1;
  state.wolves = [w1, w2, w3];
  state.clock.phase = 0.78; // deep night
  state.clock.day = 2;
  state.stats.gathered = 38; state.stats.crafted = 3; state.stats.kills = 1;
  recomputeScore(state);
  return { screen: 'play', craftOpen: false, prompt: null };
}

/** Day 2 with a stocked inventory and the crafting panel open. */
function stageCrafting(state) {
  const p = state.player;
  p.x = state.world.spawn.x + 30; p.y = state.world.spawn.y + 20;
  p.health = 88; p.hunger = 74;
  state.inventory.wood = 14; state.inventory.stone = 8; state.inventory.berry = 6;
  placeStructure(state, 'campfire', p.x - 70, p.y - 30);
  state.clock.phase = 0.42; // afternoon, dusk approaching
  state.clock.day = 2;
  state.stats.gathered = 46; state.stats.crafted = 1;
  recomputeScore(state);
  return { screen: 'play', craftOpen: true, prompt: null };
}

/** A finished run: dead on day 4 with a respectable score. */
function stageGameOver(state) {
  const p = state.player;
  p.health = 0; p.hunger = 12;
  state.clock.phase = 0.8;
  state.clock.day = 4;
  state.stats.gathered = 132; state.stats.crafted = 6; state.stats.kills = 5;
  state.inventory.wood = 4; state.inventory.stone = 1;
  placeStructure(state, 'campfire', p.x + 60, p.y);
  state.wolves = [makeWolf(p.x - 120, p.y + 40), makeWolf(p.x + 160, p.y - 30)];
  recomputeScore(state);
  state.over = true;
  return { screen: 'over', craftOpen: false, prompt: null };
}

export function stageShot(name, seed) {
  const state = freshState(seed);
  switch (String(name)) {
    case '2': return { state, ...stageNight(state) };
    case '3': return { state, ...stageCrafting(state) };
    case '4': return { state, ...stageGameOver(state) };
    default: return { state, ...stageGathering(state) };
  }
}
