// The survivor: movement, sprint stamina, hunger/health upkeep, gathering
// swings and melee attacks. Pure state updates — rendering lives elsewhere.
import { PLAYER, WORLD, RESOURCES } from './game-config.js';
import { addItem, eatBerry } from './inventory-and-crafting.js';
import { collideStructures } from './building-placement.js';

export function makePlayer(spawn) {
  return {
    x: spawn.x, y: spawn.y,
    radius: PLAYER.radius,
    health: PLAYER.maxHealth, maxHealth: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger, maxHunger: PLAYER.maxHunger,
    stamina: PLAYER.maxStamina, maxStamina: PLAYER.maxStamina,
    facing: 1, // 1 = right, -1 = left
    walkPhase: 0,
    moving: false,
    gatherTimer: 0,
    attackTimer: 0,
    swing: 0,       // 0..1 swing animation progress
    hurtFlash: 0,
  };
}

/** Move by input vector, clamped to the island and pushed out of solids. */
export function movePlayer(state, input, dt) {
  const p = state.player;
  const len = Math.hypot(input.x, input.y);
  p.moving = len > 0.01;
  if (p.moving) {
    const sprinting = input.sprint && p.stamina > 1;
    const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.speed;
    p.x += (input.x / len) * speed * dt;
    p.y += (input.y / len) * speed * dt;
    if (input.x !== 0) p.facing = input.x > 0 ? 1 : -1;
    p.walkPhase += dt * (sprinting ? 11 : 8);
    if (sprinting) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
  }
  if (!input.sprint || !p.moving) {
    p.stamina = Math.min(p.maxStamina, p.stamina + PLAYER.staminaRegen * dt);
  }
  p.x = Math.max(24, Math.min(WORLD.width - 24, p.x));
  p.y = Math.max(24, Math.min(WORLD.height - 24, p.y));
  if (state.world.tileAt(p.x, p.y) === 'water') {
    // Shallow water slows you; deep water pushes you back to shore.
    p.x -= (input.x || 0) * 60 * dt;
    p.y -= (input.y || 0) * 60 * dt;
  }
  collideStructures(state, p);
  // Resource nodes are soft blockers too.
  for (const n of state.world.nodes) {
    if (n.hp <= 0) continue;
    const rr = n.radius * 0.55 + p.radius;
    const dx = p.x - n.x, dy = p.y - n.y;
    const d = Math.hypot(dx, dy);
    if (d > 0 && d < rr) { p.x = n.x + (dx / d) * rr; p.y = n.y + (dy / d) * rr; }
  }
}

/** Hunger drains, starvation hurts, campfires heal. Returns events. */
export function upkeepPlayer(state, dt) {
  const p = state.player;
  const events = [];
  p.hunger = Math.max(0, p.hunger - PLAYER.hungerPerSecond * dt);
  if (p.hunger <= 0) {
    p.health -= PLAYER.starveDamagePerSecond * dt;
    events.push('starving');
  }
  for (const s of state.structures) {
    if (s.kind !== 'campfire') continue;
    if (Math.hypot(p.x - s.x, p.y - s.y) < PLAYER.campfireHealRadius && p.hunger > 10) {
      p.health = Math.min(p.maxHealth, p.health + PLAYER.campfireHealPerSecond * dt);
    }
  }
  p.gatherTimer = Math.max(0, p.gatherTimer - dt);
  p.attackTimer = Math.max(0, p.attackTimer - dt);
  p.hurtFlash = Math.max(0, p.hurtFlash - dt * 3);
  if (p.swing > 0) p.swing = Math.max(0, p.swing - dt * 4.5);
  return events;
}

/** Nearest living resource node in gather range, or null. */
export function nearestNode(state) {
  const p = state.player;
  let best = null;
  let bestD = PLAYER.gatherRange;
  for (const n of state.world.nodes) {
    if (n.hp <= 0) continue;
    const d = Math.hypot(n.x - p.x, n.y - p.y) - n.radius;
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

/**
 * One gather swing at `node`. Yields resources, shakes the node, and fells
 * it at 0 hp with a bonus drop. Returns the item gained (or null).
 */
export function gatherSwing(state, node) {
  const p = state.player;
  if (p.gatherTimer > 0 || !node) return null;
  const axe = state.inventory.hasAxe;
  p.gatherTimer = PLAYER.gatherCooldown * (axe ? 0.55 : 1);
  p.swing = 1;
  node.shake = 1;
  const spec = RESOURCES[node.kind];
  node.hp -= axe ? 2 : 1;
  let gained = spec.yieldPerHit * (axe ? 2 : 1);
  if (node.hp <= 0) gained += spec.finalYield;
  addItem(state.inventory, spec.yieldItem, gained);
  state.stats.gathered += gained;
  spawnParticles(state, node.x, node.y, node.kind);
  return spec.yieldItem;
}

/** Melee swing: hits every wolf in range in front of the player. */
export function attackSwing(state) {
  const p = state.player;
  if (p.attackTimer > 0) return [];
  p.attackTimer = PLAYER.attackCooldown;
  p.swing = 1;
  const dmg = state.inventory.hasAxe ? PLAYER.axeAttackDamage : PLAYER.attackDamage;
  const hit = [];
  for (const w of state.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < PLAYER.attackRange + w.radius) {
      w.hp -= dmg;
      w.knockX = ((w.x - p.x) / (d || 1)) * 160;
      w.knockY = ((w.y - p.y) / (d || 1)) * 160;
      w.hurtFlash = 1;
      hit.push(w);
      spawnParticles(state, w.x, w.y, 'hit');
    }
  }
  return hit;
}

export function tryEat(state) {
  return eatBerry(state.inventory, state.player);
}

/** Little burst of leaf/rock/spark particles, purely cosmetic. */
export function spawnParticles(state, x, y, kind) {
  const colors = { tree: '#7ec850', rock: '#b8c0cc', bush: '#e05a7a', hit: '#ff6b5e', spark: '#ffc857' };
  const color = colors[kind] || '#ffffff';
  for (let i = 0; i < 7; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 30 + Math.random() * 70;
    state.particles.push({
      x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
      life: 0.45 + Math.random() * 0.3,
      color, size: 2 + Math.random() * 3,
    });
  }
}
