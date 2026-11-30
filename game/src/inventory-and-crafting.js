// Inventory stacks and the crafting rules. Items: wood, stone, berry, plus
// the crafted axe and torch (flags, not stacks). Recipes come from
// game-config.js; this module only checks costs and applies them.
import { RECIPES } from './game-config.js';

export function makeInventory() {
  return { wood: 0, stone: 0, berry: 0, hasAxe: false, hasTorch: false };
}

export function addItem(inv, item, amount) {
  inv[item] = (inv[item] || 0) + amount;
}

export function canAfford(inv, recipe) {
  for (const [item, need] of Object.entries(recipe.cost)) {
    if ((inv[item] || 0) < need) return false;
  }
  return true;
}

export function payCost(inv, recipe) {
  for (const [item, need] of Object.entries(recipe.cost)) inv[item] -= need;
}

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id) || null;
}

/** "5 wood · 3 stone" for tooltips and the craft panel. */
export function costText(recipe) {
  return Object.entries(recipe.cost).map(([item, need]) => `${need} ${item}`).join(' · ');
}

/** Eat one berry: restores hunger. Returns true if eaten. */
export function eatBerry(inv, player) {
  if (inv.berry <= 0) return false;
  inv.berry -= 1;
  player.hunger = Math.min(player.maxHunger, player.hunger + 26);
  player.health = Math.min(player.maxHealth, player.health + 4);
  return true;
}
