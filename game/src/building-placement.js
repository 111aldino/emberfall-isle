// Placed structures: campfires (light, healing, wolf deterrent) and wood
// walls (solid blockers). Placement snaps to the tile grid and refuses
// water, existing structures and resource nodes.

export function makeStructures() {
  return []; // { kind: 'campfire'|'wall', x, y, hp, flicker }
}

export const STRUCTURE = {
  campfire: { hp: 60, radius: 18, lightRadius: 190 },
  wall: { hp: 90, radius: 16, lightRadius: 0 },
};

/** Snap a world point to the centre of its tile. */
export function snapToTile(x, y, tile) {
  return {
    x: Math.floor(x / tile) * tile + tile / 2,
    y: Math.floor(y / tile) * tile + tile / 2,
  };
}

/** Can `kind` be placed at (x, y)? Checks terrain, overlap and reach. */
export function canPlace(state, kind, x, y) {
  if (state.world.tileAt(x, y) === 'water') return false;
  const r = STRUCTURE[kind].radius;
  for (const s of state.structures) {
    if (Math.hypot(s.x - x, s.y - y) < r + STRUCTURE[s.kind].radius) return false;
  }
  for (const n of state.world.nodes) {
    if (n.hp > 0 && Math.hypot(n.x - x, n.y - y) < r + n.radius) return false;
  }
  const p = state.player;
  if (Math.hypot(p.x - x, p.y - y) < r + 16) return false;
  return true;
}

export function placeStructure(state, kind, x, y) {
  const s = { kind, x, y, hp: STRUCTURE[kind].hp, flicker: Math.random() * 10 };
  state.structures.push(s);
  return s;
}

/** Solid collision: push a circle (x, y, r) out of walls and campfires. */
export function collideStructures(state, body) {
  for (const s of state.structures) {
    const rr = STRUCTURE[s.kind].radius + body.radius;
    const dx = body.x - s.x;
    const dy = body.y - s.y;
    const d = Math.hypot(dx, dy);
    if (d > 0 && d < rr) {
      body.x = s.x + (dx / d) * rr;
      body.y = s.y + (dy / d) * rr;
    }
  }
}
