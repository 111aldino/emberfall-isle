// Deterministic island generation: a seeded RNG scatters terrain tiles and
// resource nodes (trees, rocks, berry bushes) so the same seed always builds
// the same island — screenshots and restarts are reproducible.
import { WORLD, RESOURCES } from './game-config.js';

/** Small fast seeded PRNG (mulberry32). */
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Build the island: terrain grid ('grass' | 'sand' | 'water' | 'forest'),
 * resource nodes, and a clear spawn clearing near the centre.
 */
export function generateWorld(seed) {
  const rng = makeRng(seed);
  const cols = Math.ceil(WORLD.width / WORLD.tile);
  const rows = Math.ceil(WORLD.height / WORLD.tile);
  const cx = WORLD.width / 2;
  const cy = WORLD.height / 2;

  // Terrain: island falloff from the centre + noise patches.
  const tiles = new Array(cols * rows);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const px = x * WORLD.tile + WORLD.tile / 2;
      const py = y * WORLD.tile + WORLD.tile / 2;
      const dx = (px - cx) / (WORLD.width * 0.52);
      const dy = (py - cy) / (WORLD.height * 0.52);
      const d = Math.sqrt(dx * dx + dy * dy) + (rng() - 0.5) * 0.16;
      let kind = 'grass';
      if (d > 0.97) kind = 'water';
      else if (d > 0.86) kind = 'sand';
      else if (rng() < 0.16) kind = 'forest';
      tiles[y * cols + x] = kind;
    }
  }

  const tileAt = (px, py) => {
    const tx = Math.floor(px / WORLD.tile);
    const ty = Math.floor(py / WORLD.tile);
    if (tx < 0 || ty < 0 || tx >= cols || ty >= rows) return 'water';
    return tiles[ty * cols + tx];
  };

  // Resource nodes, kept off the water and out of the spawn clearing.
  const nodes = [];
  const place = (kind, count) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 60) {
      guard++;
      const x = 80 + rng() * (WORLD.width - 160);
      const y = 80 + rng() * (WORLD.height - 160);
      const t = tileAt(x, y);
      if (t === 'water' || t === 'sand') continue;
      if (Math.hypot(x - cx, y - cy) < 150) continue;
      if (nodes.some((n) => Math.hypot(n.x - x, n.y - y) < 46)) continue;
      nodes.push({
        id: nodes.length,
        kind,
        x, y,
        hp: RESOURCES[kind].hp,
        maxHp: RESOURCES[kind].hp,
        radius: RESOURCES[kind].radius,
        shake: 0,
        wobble: rng() * Math.PI * 2,
      });
      placed++;
    }
  };
  place('tree', 90);
  place('rock', 46);
  place('bush', 40);

  return { tiles, cols, rows, nodes, tileAt, spawn: { x: cx, y: cy } };
}
