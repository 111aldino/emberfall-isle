// Night wolves: spawn at the island edge after dusk, hunt the player, bite
// on contact, shy away from campfire light, and flee at dawn. Walls block
// them (they chew through slowly), so a ring of walls genuinely helps.
import { WOLF, WORLD } from './game-config.js';
import { isDaytime } from './day-night-cycle.js';
import { collideStructures, STRUCTURE } from './building-placement.js';

export function makeWolf(x, y) {
  return {
    x, y,
    radius: WOLF.radius,
    hp: WOLF.hp, maxHp: WOLF.hp,
    biteTimer: 0,
    knockX: 0, knockY: 0,
    hurtFlash: 0,
    walkPhase: Math.random() * 6,
    facing: 1,
  };
}

/** How many wolves tonight brings, growing with the day count. */
export function wolvesTonight(day) {
  return Math.min(WOLF.maxAlive, WOLF.spawnPerNightBase + (day - 1) * WOLF.spawnPerNightGrowth);
}

/** Spawn tonight's pack just outside the camera view. Returns spawn count. */
export function spawnNightPack(state) {
  const want = wolvesTonight(state.clock.day);
  let spawned = 0;
  while (state.wolves.length < want) {
    const a = Math.random() * Math.PI * 2;
    const dist = 620 + Math.random() * 160;
    const x = Math.max(40, Math.min(WORLD.width - 40, state.player.x + Math.cos(a) * dist));
    const y = Math.max(40, Math.min(WORLD.height - 40, state.player.y + Math.sin(a) * dist));
    if (state.world.tileAt(x, y) === 'water') continue;
    state.wolves.push(makeWolf(x, y));
    spawned++;
  }
  return spawned;
}

/**
 * Advance every wolf one step. Returns a list of bite events
 * ({ wolf, damage }) for the caller to apply to the player.
 */
export function updateWolves(state, dt) {
  const bites = [];
  const p = state.player;
  const day = isDaytime(state.clock);
  for (const w of state.wolves) {
    w.biteTimer = Math.max(0, w.biteTimer - dt);
    w.hurtFlash = Math.max(0, w.hurtFlash - dt * 4);
    // Knockback decays fast.
    w.x += w.knockX * dt; w.y += w.knockY * dt;
    w.knockX *= Math.pow(0.001, dt); w.knockY *= Math.pow(0.001, dt);

    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const dist = Math.hypot(dx, dy) || 1;
    let mx = 0, my = 0;
    if (day) {
      // Dawn: run away from the player and despawn off-screen.
      mx = -(dx / dist); my = -(dy / dist);
      if (dist > 900) w.hp = 0;
    } else if (dist < WOLF.aggroRange) {
      mx = dx / dist; my = dy / dist;
      // Campfire light makes wolves hesitate at its edge.
      for (const s of state.structures) {
        if (s.kind !== 'campfire') continue;
        const fd = Math.hypot(w.x - s.x, w.y - s.y);
        if (fd < WOLF.campfireFearRadius) {
          mx += ((w.x - s.x) / (fd || 1)) * 0.9;
          my += ((w.y - s.y) / (fd || 1)) * 0.9;
        }
      }
    }
    const ml = Math.hypot(mx, my);
    if (ml > 0.01) {
      w.x += (mx / ml) * WOLF.speed * dt;
      w.y += (my / ml) * WOLF.speed * dt;
      w.facing = mx > 0 ? 1 : -1;
      w.walkPhase += dt * 9;
    }
    w.x = Math.max(24, Math.min(WORLD.width - 24, w.x));
    w.y = Math.max(24, Math.min(WORLD.height - 24, w.y));
    collideStructures(state, w);
    // Wolves chew through walls that block them.
    for (const s of state.structures) {
      if (s.kind !== 'wall') continue;
      if (Math.hypot(w.x - s.x, w.y - s.y) < STRUCTURE.wall.radius + w.radius + 4) {
        s.hp -= 5 * dt;
        s.shake = 0.5;
      }
    }
    // Bite on contact.
    if (!day && dist < w.radius + p.radius + 4 && w.biteTimer <= 0) {
      w.biteTimer = WOLF.biteCooldown;
      bites.push({ wolf: w, damage: WOLF.biteDamage });
    }
  }
  // Remove dead wolves and destroyed structures.
  const before = state.wolves.length;
  state.wolves = state.wolves.filter((w) => w.hp > 0);
  state.stats.kills += before - state.wolves.length;
  state.structures = state.structures.filter((s) => s.hp > 0);
  return bites;
}
