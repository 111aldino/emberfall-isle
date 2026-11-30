// Emberfall Isle — tuning constants. Every balance number lives here so the
// rest of the code reads as rules, not magic numbers.

export const WORLD = {
  width: 2560,
  height: 1920,
  tile: 32,
};

export const VIEW = {
  width: 1280,
  height: 720,
};

export const PLAYER = {
  radius: 14,
  speed: 210,          // px per second
  sprintSpeed: 300,
  maxHealth: 100,
  maxHunger: 100,
  maxStamina: 100,
  hungerPerSecond: 0.5,
  starveDamagePerSecond: 2.0,
  staminaDrain: 26,    // per second while sprinting
  staminaRegen: 16,
  gatherRange: 52,
  gatherCooldown: 0.32,
  attackRange: 58,
  attackCooldown: 0.38,
  attackDamage: 16,
  axeAttackDamage: 26,
  campfireHealPerSecond: 2.4,
  campfireHealRadius: 110,
};

export const CYCLE = {
  dayLength: 100,      // seconds per full day+night loop
  dayFraction: 0.55,   // share of the loop that is daylight
};

export const RESOURCES = {
  tree:  { hp: 5, yieldItem: 'wood',  yieldPerHit: 1, finalYield: 2, radius: 20 },
  rock:  { hp: 5, yieldItem: 'stone', yieldPerHit: 1, finalYield: 2, radius: 18 },
  bush:  { hp: 3, yieldItem: 'berry', yieldPerHit: 1, finalYield: 1, radius: 16 },
};

export const RECIPES = [
  { id: 'campfire', name: 'Campfire',  icon: '🔥', cost: { wood: 5, stone: 3 }, placeable: true,
    blurb: 'Light + warmth. Heals you nearby, scares wolves a little.' },
  { id: 'wall',     name: 'Wood Wall', icon: '🧱', cost: { wood: 4 },            placeable: true,
    blurb: 'Blocks wolves. Build a ring before night falls.' },
  { id: 'axe',      name: 'Stone Axe', icon: '🪓', cost: { wood: 3, stone: 2 }, placeable: false,
    blurb: 'Gather twice as fast, hit much harder.' },
  { id: 'torch',    name: 'Torch',     icon: '🔦', cost: { wood: 2 },            placeable: false,
    blurb: 'Carry light with you at night.' },
];

export const WOLF = {
  radius: 15,
  speed: 118,
  hp: 34,
  biteDamage: 9,
  biteCooldown: 0.9,
  aggroRange: 520,
  campfireFearRadius: 130,
  spawnPerNightBase: 2,
  spawnPerNightGrowth: 1,
  maxAlive: 8,
};

export const SCORE = {
  perDay: 1000,
  perResource: 10,
  perCraft: 50,
  perKill: 120,
};
