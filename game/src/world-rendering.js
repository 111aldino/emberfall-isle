// World rendering: terrain tiles, resource nodes, structures, the survivor,
// wolves and particles — all drawn with canvas shapes (no image assets).
// Night is a dark overlay punched with radial light gradients around the
// player, torches and campfires.
import { WORLD, VIEW } from './game-config.js';
import { darkness } from './day-night-cycle.js';
import { STRUCTURE } from './building-placement.js';

const TILE_COLORS = {
  grass: '#4d8f3f',
  forest: '#3c7434',
  sand: '#d9c07a',
  water: '#2e6da8',
};

export function makeCamera() {
  return { x: 0, y: 0, shake: 0 };
}

export function followCamera(cam, state) {
  const p = state.player;
  cam.x = clamp(p.x - VIEW.width / 2, 0, Math.max(0, WORLD.width - VIEW.width));
  cam.y = clamp(p.y - VIEW.height / 2, 0, Math.max(0, WORLD.height - VIEW.height));
  if (cam.shake > 0) cam.shake = Math.max(0, cam.shake - 0.06);
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

export function drawWorld(ctx, state, cam, time) {
  const shX = cam.shake > 0 ? (Math.random() - 0.5) * 10 * cam.shake : 0;
  const shY = cam.shake > 0 ? (Math.random() - 0.5) * 10 * cam.shake : 0;
  ctx.save();
  ctx.translate(-cam.x + shX, -cam.y + shY);
  drawTerrain(ctx, state, cam);
  // Draw order by y so things overlap naturally.
  const drawables = [];
  for (const n of state.world.nodes) if (n.hp > 0) drawables.push({ y: n.y, draw: () => drawNode(ctx, n, time) });
  for (const s of state.structures) drawables.push({ y: s.y, draw: () => drawStructure(ctx, s, time) });
  for (const w of state.wolves) drawables.push({ y: w.y, draw: () => drawWolf(ctx, w) });
  drawables.push({ y: state.player.y, draw: () => drawPlayer(ctx, state) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();
  drawParticles(ctx, state);
  ctx.restore();
  drawNight(ctx, state, cam, time);
}

function drawTerrain(ctx, state, cam) {
  const { tiles, cols } = state.world;
  const t = WORLD.tile;
  const x0 = Math.max(0, Math.floor(cam.x / t));
  const y0 = Math.max(0, Math.floor(cam.y / t));
  const x1 = Math.min(cols - 1, Math.ceil((cam.x + VIEW.width) / t));
  const y1 = Math.min(state.world.rows - 1, Math.ceil((cam.y + VIEW.height) / t));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const kind = tiles[y * cols + x];
      ctx.fillStyle = TILE_COLORS[kind];
      ctx.fillRect(x * t, y * t, t + 1, t + 1);
      // Subtle checker so movement reads well.
      if ((x + y) % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.045)';
        ctx.fillRect(x * t, y * t, t, t);
      }
    }
  }
}

function drawNode(ctx, n, time) {
  const shakeX = n.shake > 0 ? Math.sin(time * 40) * 3 * n.shake : 0;
  const x = n.x + shakeX;
  const y = n.y;
  ctx.save();
  ctx.translate(x, y);
  if (n.kind === 'tree') {
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(-4, -6, 8, 16);
    ctx.fillStyle = '#2f6b2a';
    circle(ctx, 0, -18, 20);
    ctx.fillStyle = '#3d8a35';
    circle(ctx, -10, -10, 13);
    circle(ctx, 10, -10, 13);
    ctx.fillStyle = '#55a848';
    circle(ctx, 0, -24, 11);
  } else if (n.kind === 'rock') {
    ctx.fillStyle = '#8b95a3';
    ctx.beginPath();
    ctx.moveTo(-16, 8); ctx.lineTo(-10, -8); ctx.lineTo(2, -14); ctx.lineTo(14, -6); ctx.lineTo(16, 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a9b4c2';
    ctx.beginPath();
    ctx.moveTo(-8, 2); ctx.lineTo(-3, -9); ctx.lineTo(6, -11); ctx.lineTo(10, -2); ctx.lineTo(2, 4);
    ctx.closePath(); ctx.fill();
  } else { // bush with berries
    ctx.fillStyle = '#35763a';
    circle(ctx, 0, 0, 15);
    ctx.fillStyle = '#458f49';
    circle(ctx, -8, -4, 9);
    circle(ctx, 8, -4, 9);
    ctx.fillStyle = '#e05a7a';
    for (const [bx, by] of [[-7, -2], [5, -8], [8, 3], [-3, 5], [0, -3]]) circle(ctx, bx, by, 2.6);
  }
  ctx.restore();
  // Damage bar once chipped.
  if (n.hp < n.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(n.x - 14, n.y - 34, 28, 4);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(n.x - 14, n.y - 34, 28 * (n.hp / n.maxHp), 4);
  }
}

function drawStructure(ctx, s, time) {
  ctx.save();
  ctx.translate(s.x, s.y);
  if (s.kind === 'campfire') {
    ctx.fillStyle = '#7a828c';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      circle(ctx, Math.cos(a) * 14, Math.sin(a) * 10, 4.5);
    }
    ctx.fillStyle = '#5a3d22';
    ctx.fillRect(-10, 2, 20, 5);
    ctx.fillRect(-3, -3, 6, 12);
    const fl = 1 + Math.sin(time * 9 + s.flicker) * 0.18;
    ctx.fillStyle = '#ff8c42';
    flame(ctx, 0, -2, 11 * fl);
    ctx.fillStyle = '#ffd166';
    flame(ctx, 0, -1, 7 * fl);
    ctx.fillStyle = '#fff3b0';
    flame(ctx, 0, 0, 3.5 * fl);
  } else { // wall
    ctx.fillStyle = '#8a6238';
    ctx.fillRect(-16, -18, 32, 24);
    ctx.fillStyle = '#a67c4a';
    ctx.fillRect(-16, -18, 32, 5);
    ctx.fillRect(-16, -8, 32, 4);
    ctx.fillRect(-16, 1, 32, 4);
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(-3, -22, 6, 28);
    if (s.hp < STRUCTURE.wall.hp * 0.5) {
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath(); ctx.moveTo(-10, -14); ctx.lineTo(2, -4); ctx.lineTo(-4, 4); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPlayer(ctx, state) {
  const p = state.player;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, 0, 13, 12, 4.5);
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : 0;
  ctx.translate(0, bob);
  ctx.scale(p.facing, 1);
  // Legs
  ctx.fillStyle = '#3b4a6b';
  const legSwing = p.moving ? Math.sin(p.walkPhase) * 5 : 0;
  ctx.fillRect(-7 + legSwing * 0.4, 4, 5, 9);
  ctx.fillRect(2 - legSwing * 0.4, 4, 5, 9);
  // Body (orange jacket)
  ctx.fillStyle = p.hurtFlash > 0.3 ? '#ff7b6b' : '#e07a3f';
  roundRect(ctx, -8, -10, 16, 16, 5); ctx.fill();
  // Head
  ctx.fillStyle = '#f2c79b';
  circle(ctx, 0, -16, 7.5);
  ctx.fillStyle = '#4a3521';
  ctx.beginPath(); ctx.arc(0, -18, 7.5, Math.PI, 0); ctx.fill();
  // Arm + tool swing
  const swingAngle = p.swing > 0 ? Math.sin(p.swing * Math.PI) * -1.5 : -0.3;
  ctx.save();
  ctx.translate(7, -6);
  ctx.rotate(swingAngle);
  ctx.fillStyle = '#f2c79b';
  ctx.fillRect(0, -2, 9, 4);
  if (state.inventory.hasAxe) {
    ctx.fillStyle = '#8a6238'; ctx.fillRect(7, -8, 3, 14);
    ctx.fillStyle = '#c8d2dc'; ctx.fillRect(5, -11, 9, 6);
  }
  ctx.restore();
  ctx.restore();
}

function drawWolf(ctx, w) {
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, 0, 10, 13, 4);
  ctx.scale(w.facing, 1);
  const body = w.hurtFlash > 0.3 ? '#c9d4e0' : '#5d6b7a';
  ctx.fillStyle = body;
  ellipse(ctx, 0, 0, 15, 8);
  // Head + snout
  circle(ctx, 13, -4, 7);
  ctx.fillRect(17, -5, 8, 5);
  // Ears
  ctx.beginPath();
  ctx.moveTo(9, -10); ctx.lineTo(11, -16); ctx.lineTo(14, -10);
  ctx.moveTo(14, -10); ctx.lineTo(17, -15); ctx.lineTo(19, -9);
  ctx.fill();
  // Tail
  ctx.fillRect(-20, -6, 8, 4);
  // Legs
  const ls = Math.sin(w.walkPhase) * 3;
  ctx.fillRect(-10 + ls * 0.4, 5, 4, 7);
  ctx.fillRect(6 - ls * 0.4, 5, 4, 7);
  // Glowing eyes at night
  ctx.fillStyle = '#ffd166';
  circle(ctx, 15, -6, 1.6);
  ctx.restore();
  if (w.hp < w.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(w.x - 14, w.y - 26, 28, 4);
    ctx.fillStyle = '#ff6b5e';
    ctx.fillRect(w.x - 14, w.y - 26, 28 * Math.max(0, w.hp / w.maxHp), 4);
  }
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life * 2.4));
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

/** Night overlay with light holes around player, torch and campfires.
 *  Drawn on a separate offscreen canvas first: punching holes with
 *  destination-out on the main canvas would erase the world itself. */
let nightCanvas = null;
function drawNight(ctx, state, cam, time) {
  const dark = darkness(state.clock);
  if (dark <= 0.01) return;
  if (!nightCanvas) {
    nightCanvas = document.createElement('canvas');
    nightCanvas.width = VIEW.width;
    nightCanvas.height = VIEW.height;
  }
  const nctx = nightCanvas.getContext('2d');
  nctx.clearRect(0, 0, VIEW.width, VIEW.height);
  nctx.globalCompositeOperation = 'source-over';
  nctx.fillStyle = `rgba(6, 10, 32, ${0.8 * dark})`;
  nctx.fillRect(0, 0, VIEW.width, VIEW.height);
  nctx.globalCompositeOperation = 'destination-out';
  const lights = [];
  const p = state.player;
  lights.push({ x: p.x - cam.x, y: p.y - cam.y, r: state.inventory.hasTorch ? 215 : 100 });
  for (const s of state.structures) {
    if (s.kind === 'campfire') {
      const fl = 1 + Math.sin(time * 7 + s.flicker) * 0.08;
      lights.push({ x: s.x - cam.x, y: s.y - cam.y, r: STRUCTURE.campfire.lightRadius * fl });
    }
  }
  for (const l of lights) {
    const g = nctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
    g.addColorStop(0, `rgba(0,0,0,${0.95 * dark})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    nctx.fillStyle = g;
    nctx.beginPath(); nctx.arc(l.x, l.y, l.r, 0, Math.PI * 2); nctx.fill();
  }
  ctx.drawImage(nightCanvas, 0, 0);
  // Warm tint inside campfire light.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of state.structures) {
    if (s.kind !== 'campfire') continue;
    const x = s.x - cam.x, y = s.y - cam.y;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 120);
    g.addColorStop(0, `rgba(255,150,50,${0.16 * dark})`);
    g.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 120, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function circle(ctx, x, y, r) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}
function flame(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x - r * 0.7, y + r * 0.6);
  ctx.quadraticCurveTo(x - r * 0.5, y - r * 0.6, x, y - r * 1.5);
  ctx.quadraticCurveTo(x + r * 0.5, y - r * 0.6, x + r * 0.7, y + r * 0.6);
  ctx.quadraticCurveTo(x, y + r * 0.9, x - r * 0.7, y + r * 0.6);
  ctx.fill();
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
