// Emberfall Isle — main game loop. Wires input, simulation and rendering
// together: title screen → survival play (gather, craft, build, fight) →
// game over → restart. ?shot=1..4 stages a deterministic frame instead.
import { VIEW, WORLD, RECIPES, SCORE } from './game-config.js';
import { advanceClock, isDaytime } from './day-night-cycle.js';
import { movePlayer, upkeepPlayer, nearestNode, gatherSwing, attackSwing, tryEat, spawnParticles } from './player-controller.js';
import { spawnNightPack, updateWolves } from './enemy-ai.js';
import { canAfford, payCost, recipeById } from './inventory-and-crafting.js';
import { canPlace, placeStructure, snapToTile } from './building-placement.js';
import { makeCamera, followCamera, drawWorld } from './world-rendering.js';
import { drawHud, drawTitle, drawGameOver, craftPanelRect } from './hud-rendering.js';
import { makeInput, moveVector, wasPressed, endFrame } from './input-handling.js';
import { sfx, setMuted, isMuted } from './sound-effects.js';
import { freshState, stageShot } from './screenshot-staging.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;
const shot = params.get('shot');

const input = makeInput(canvas);
const cam = makeCamera();

let state = freshState(seed);
let screen = 'title'; // 'title' | 'play' | 'over'
let ui = { craftOpen: false, buildKind: null, hoverRecipe: null, prompt: null, toast: null };
let elapsed = 0;

function toast(text) {
  ui.toast = { text, time: 3.2 };
  if (statusEl) statusEl.textContent = text;
}

function reset() {
  state = freshState(seed);
  screen = 'play';
  ui = { craftOpen: false, buildKind: null, hoverRecipe: null, prompt: null, toast: null };
  toast('Day 1 — gather wood and stone before dark!');
}

function computeScore() {
  state.score =
    (state.clock.day - 1) * SCORE.perDay +
    state.stats.gathered * SCORE.perResource +
    state.stats.crafted * SCORE.perCraft +
    state.stats.kills * SCORE.perKill;
}

function craft(recipe) {
  if (!recipe) return;
  if (recipe.id === 'axe' && state.inventory.hasAxe) { toast('You already have a Stone Axe 🪓'); sfx.deny(); return; }
  if (recipe.id === 'torch' && state.inventory.hasTorch) { toast('You already have a Torch 🔦'); sfx.deny(); return; }
  if (!canAfford(state.inventory, recipe)) { toast(`Not enough resources for ${recipe.name}`); sfx.deny(); return; }
  payCost(state.inventory, recipe);
  state.stats.crafted += 1;
  if (recipe.id === 'axe') { state.inventory.hasAxe = true; toast('Crafted Stone Axe 🪓 — gather faster!'); sfx.craft(); }
  else if (recipe.id === 'torch') { state.inventory.hasTorch = true; toast('Crafted Torch 🔦 — light at night!'); sfx.craft(); }
  else {
    ui.buildKind = recipe.id;
    ui.craftOpen = false;
    toast(`Placing ${recipe.name} — click a spot on the ground`);
    sfx.craft();
  }
}

function mouseWorld() {
  return { x: input.mouse.x + cam.x, y: input.mouse.y + cam.y };
}

function update(dt) {
  elapsed += dt;
  if (ui.toast) ui.toast.time -= dt;

  if (screen === 'title') {
    if (wasPressed(input, 'enter') || input.mouse.clicked) reset();
    return;
  }
  if (screen === 'over') {
    if (wasPressed(input, 'r') || input.mouse.clicked) reset();
    return;
  }

  // --- play ---
  const newDay = advanceClock(state.clock, dt);
  if (newDay) { toast(`☀ Day ${state.clock.day} — you survived the night!`); sfx.dawn(); state.nightSpawned = false; }
  if (!isDaytime(state.clock) && !state.nightSpawned) {
    state.nightSpawned = true;
    const n = spawnNightPack(state);
    if (n > 0) { toast(`🌙 Night falls… ${n} wolves are hunting!`); sfx.howl(); }
  }

  movePlayer(state, moveVector(input), dt);
  upkeepPlayer(state, dt);

  // Particles
  for (const pt of state.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 140 * dt; pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const n of state.world.nodes) n.shake = Math.max(0, n.shake - dt * 3);

  // Wolves + bites
  const bites = updateWolves(state, dt);
  for (const b of bites) {
    state.player.health -= b.damage;
    state.player.hurtFlash = 1;
    cam.shake = 0.7;
    sfx.hurt();
    toast('🐺 A wolf bit you! Fight back with Space!');
  }

  // Gathering
  const node = nearestNode(state);
  ui.prompt = null;
  if (node && !ui.craftOpen && !ui.buildKind) {
    const what = node.kind === 'tree' ? 'Wood 🪵' : node.kind === 'rock' ? 'Stone 🪨' : 'Berries 🫐';
    ui.prompt = `E — Gather ${what}`;
  }
  if ((wasPressed(input, 'e') || input.keys.has('e')) && node && !ui.craftOpen && !ui.buildKind) {
    const item = gatherSwing(state, node);
    if (item) {
      if (item === 'wood') sfx.chop();
      else if (item === 'stone') sfx.mine();
      else sfx.pick();
      if (node.hp <= 0) toast(`+${item} — ${node.kind} depleted`);
    }
  }

  // Attack
  if (wasPressed(input, ' ') || (input.mouse.clicked && !ui.craftOpen && !ui.buildKind)) {
    const hit = attackSwing(state);
    if (hit.length > 0) {
      sfx.hit();
      for (const w of hit) if (w.hp <= 0) toast('🐺 Wolf slain! +120');
    }
  }

  // Eat
  if (wasPressed(input, 'q')) {
    if (tryEat(state)) { sfx.eat(); toast('🫐 Berry eaten — hunger restored'); }
    else { sfx.deny(); toast('No berries! Pick them from bushes 🫐'); }
  }

  // Crafting panel
  if (wasPressed(input, 'c') || wasPressed(input, 'tab')) ui.craftOpen = !ui.craftOpen;
  if (ui.craftOpen) {
    const rect = craftPanelRect();
    ui.hoverRecipe = null;
    RECIPES.forEach((r, i) => {
      const ry = rect.y + rect.rowTop + i * rect.rowH;
      if (input.mouse.x >= rect.x + 12 && input.mouse.x <= rect.x + rect.w - 12 &&
          input.mouse.y >= ry && input.mouse.y <= ry + 54) {
        ui.hoverRecipe = r.id;
        if (input.mouse.clicked) craft(r);
      }
      if (wasPressed(input, String(i + 1))) craft(r);
    });
  }

  // Building placement
  if (ui.buildKind) {
    const mw = mouseWorld();
    const snapped = snapToTile(mw.x, mw.y, WORLD.tile);
    if (input.mouse.clicked) {
      if (canPlace(state, ui.buildKind, snapped.x, snapped.y)) {
        placeStructure(state, ui.buildKind, snapped.x, snapped.y);
        spawnParticles(state, snapped.x, snapped.y, 'spark');
        sfx.place();
        toast(ui.buildKind === 'campfire' ? '🔥 Campfire placed — stand near it to heal' : '🧱 Wall placed');
        ui.buildKind = null;
      } else {
        sfx.deny();
        toast('Cannot build there — try open ground');
      }
    }
    if (input.mouse.rightClicked || wasPressed(input, 'escape')) {
      // Refund the recipe cost on cancel.
      const recipe = recipeById(ui.buildKind);
      if (recipe) for (const [item, need] of Object.entries(recipe.cost)) state.inventory[item] += need;
      state.stats.crafted = Math.max(0, state.stats.crafted - 1);
      ui.buildKind = null;
      toast('Placement cancelled — resources refunded');
    }
  }

  if (wasPressed(input, 'm')) { setMuted(!isMuted()); toast(isMuted() ? '🔇 Sound off' : '🔊 Sound on'); }

  computeScore();
  if (state.player.health <= 0) {
    state.player.health = 0;
    state.over = true;
    screen = 'over';
    sfx.death();
    if (statusEl) statusEl.textContent = `Game over. Final score ${state.score}.`;
  }
}

function drawBuildGhost() {
  if (!ui.buildKind || screen !== 'play') return;
  const mw = mouseWorld();
  const snapped = snapToTile(mw.x, mw.y, WORLD.tile);
  const ok = canPlace(state, ui.buildKind, snapped.x, snapped.y);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = ok ? '#7ee787' : '#ff6b5e';
  ctx.fillRect(snapped.x - 16, snapped.y - 16, 32, 32);
  ctx.restore();
}

function render() {
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  followCamera(cam, state);
  drawWorld(ctx, state, cam, elapsed);
  drawBuildGhost();
  if (screen === 'title') {
    drawHud(ctx, state, ui);
    drawTitle(ctx, state);
  } else if (screen === 'over') {
    drawHud(ctx, state, ui);
    drawGameOver(ctx, state);
  } else {
    drawHud(ctx, state, ui);
  }
}

if (shot) {
  // Screenshot mode: stage once, draw a few frames so particles/animation
  // settle, then flag readiness for the capture script.
  const staged = stageShot(shot, seed);
  state = staged.state;
  screen = staged.screen;
  ui.craftOpen = staged.craftOpen;
  ui.prompt = staged.prompt;
  elapsed = 12.5;
  let frames = 0;
  const stepShot = () => {
    render();
    frames++;
    if (frames < 6) requestAnimationFrame(stepShot);
    else window.__shotReady = true;
  };
  requestAnimationFrame(stepShot);
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    endFrame(input);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
