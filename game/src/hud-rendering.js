// HUD and screens: health/hunger/stamina bars, day clock, score, hotbar
// inventory, crafting panel with tooltips, minimap, title screen and the
// game-over score screen. All canvas-drawn.
import { VIEW, WORLD, RECIPES } from './game-config.js';
import { clockLabel, isDaytime } from './day-night-cycle.js';
import { canAfford, costText } from './inventory-and-crafting.js';

const FONT = '"Segoe UI", system-ui, sans-serif';

export function drawHud(ctx, state, ui) {
  const p = state.player;
  // Top-left stat panel
  panel(ctx, 14, 14, 248, 96);
  bar(ctx, 26, 26, 224, 16, p.health / p.maxHealth, '#e5484d', `❤ Health ${Math.ceil(p.health)}`);
  bar(ctx, 26, 48, 224, 16, p.hunger / p.maxHunger, '#f5a524', `🍖 Hunger ${Math.ceil(p.hunger)}`);
  bar(ctx, 26, 70, 224, 12, p.stamina / p.maxStamina, '#46a758', `⚡ Stamina`);
  if (p.hunger <= 0) {
    ctx.fillStyle = '#ff8a80';
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('STARVING — eat a berry (Q)!', 26, 104);
  }
  // Top-centre clock + score
  panel(ctx, VIEW.width / 2 - 130, 14, 260, 52);
  ctx.fillStyle = '#fff';
  ctx.font = `bold 19px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${isDaytime(state.clock) ? '☀' : '🌙'} ${clockLabel(state.clock)}`, VIEW.width / 2, 38);
  ctx.font = `14px ${FONT}`;
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`Score ${state.score}   ·   Wolves tonight: ${state.wolves.length}`, VIEW.width / 2, 58);
  ctx.textAlign = 'left';
  // Hotbar (bottom centre)
  drawHotbar(ctx, state, ui);
  // Controls hint (bottom left)
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('WASD move · Shift sprint · E gather · Space/click attack · Q eat berry · C craft · M mute', 16, VIEW.height - 14);
  // Context prompt (with a dark backing plate so it reads over bright grass)
  if (ui.prompt) {
    ctx.font = `bold 15px ${FONT}`;
    const pw = ctx.measureText(ui.prompt).width + 28;
    ctx.fillStyle = 'rgba(10,16,28,0.72)';
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - pw / 2, VIEW.height - 112, pw, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(ui.prompt, VIEW.width / 2, VIEW.height - 94);
    ctx.textAlign = 'left';
  }
  // Toast message
  if (ui.toast && ui.toast.time > 0) {
    ctx.font = `bold 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const w = ctx.measureText(ui.toast.text).width + 32;
    ctx.fillRect(VIEW.width / 2 - w / 2, 84, w, 32);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(ui.toast.text, VIEW.width / 2, 106);
    ctx.textAlign = 'left';
  }
  drawMinimap(ctx, state);
  if (ui.craftOpen) drawCraftPanel(ctx, state, ui);
  if (ui.buildKind) {
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillStyle = '#a8e6a1';
    ctx.textAlign = 'center';
    ctx.fillText(`Placing ${ui.buildKind === 'campfire' ? 'Campfire 🔥' : 'Wood Wall 🧱'} — click to place, right-click/Esc to cancel`, VIEW.width / 2, VIEW.height - 118);
    ctx.textAlign = 'left';
  }
}

function drawHotbar(ctx, state, ui) {
  const inv = state.inventory;
  const slots = [
    { icon: '🪵', label: 'Wood', count: inv.wood },
    { icon: '🪨', label: 'Stone', count: inv.stone },
    { icon: '🫐', label: 'Berry', count: inv.berry },
    { icon: '🪓', label: 'Axe', count: inv.hasAxe ? '✓' : '—' },
    { icon: '🔦', label: 'Torch', count: inv.hasTorch ? '✓' : '—' },
  ];
  const w = slots.length * 62 + 12;
  const x0 = VIEW.width / 2 - w / 2;
  const y0 = VIEW.height - 78;
  panel(ctx, x0, y0, w, 64);
  slots.forEach((s, i) => {
    const x = x0 + 8 + i * 62;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x, y0 + 6, 54, 52);
    ctx.font = `22px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(s.icon, x + 27, y0 + 30);
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillStyle = '#fff';
    ctx.fillText(`${s.count}`, x + 27, y0 + 48);
    ctx.font = `10px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText(s.label, x + 27, y0 + 60);
    ctx.textAlign = 'left';
  });
}

function drawCraftPanel(ctx, state, ui) {
  const w = 430, h = 66 + RECIPES.length * 62;
  const x = VIEW.width / 2 - w / 2;
  const y = VIEW.height / 2 - h / 2;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = '#fff';
  ctx.font = `bold 20px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('🔨 Crafting  (C to close)', VIEW.width / 2, y + 32);
  ctx.textAlign = 'left';
  RECIPES.forEach((r, i) => {
    const ry = y + 48 + i * 62;
    const afford = canAfford(state.inventory, r);
    const owned = (r.id === 'axe' && state.inventory.hasAxe) || (r.id === 'torch' && state.inventory.hasTorch);
    const hover = ui.hoverRecipe === r.id;
    ctx.fillStyle = hover ? 'rgba(255,209,102,0.18)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(x + 12, ry, w - 24, 54);
    ctx.font = `26px ${FONT}`;
    ctx.fillText(r.icon, x + 22, ry + 36);
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillStyle = afford && !owned ? '#fff' : 'rgba(255,255,255,0.55)';
    ctx.fillText(`${i + 1}. ${r.name}`, x + 60, ry + 22);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = afford ? '#a8e6a1' : '#ff9d94';
    ctx.fillText(owned ? 'Already crafted' : `Cost: ${costText(r)}`, x + 60, ry + 40);
    ctx.font = `11px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillText(r.blurb, x + 60, ry + 52);
  });
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.textAlign = 'center';
  ctx.fillText('Press 1–4 or click a recipe to craft. Placeables then follow your mouse.', VIEW.width / 2, y + h - 12);
  ctx.textAlign = 'left';
}

/** Craft panel geometry shared with click handling. */
export function craftPanelRect() {
  const w = 430, h = 66 + RECIPES.length * 62;
  return { x: VIEW.width / 2 - w / 2, y: VIEW.height / 2 - h / 2, w, h, rowH: 62, rowTop: 48 };
}

function drawMinimap(ctx, state) {
  const w = 150, h = 112;
  const x = VIEW.width - w - 14, y = 14;
  panel(ctx, x, y, w, h);
  const sx = w / WORLD.width, sy = h / WORLD.height;
  ctx.fillStyle = '#2e6da8';
  ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
  ctx.fillStyle = '#4d8f3f';
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h / 2, w * 0.42, h * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  for (const s of state.structures) if (s.kind === 'campfire') ctx.fillRect(x + s.x * sx - 2, y + s.y * sy - 2, 4, 4);
  ctx.fillStyle = '#ff6b5e';
  for (const wl of state.wolves) ctx.fillRect(x + wl.x * sx - 2, y + wl.y * sy - 2, 4, 4);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(x + state.player.x * sx, y + state.player.y * sy, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.font = `10px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('MAP', x + 6, y + 14);
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(6,12,24,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb35c';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('EMBERFALL ISLE', VIEW.width / 2, 190);
  ctx.font = `20px ${FONT}`;
  ctx.fillStyle = '#e8f0e8';
  ctx.fillText('Gather by day. Build before dark. Survive the wolves.', VIEW.width / 2, 232);
  ctx.font = `17px ${FONT}`;
  const lines = [
    '🪵 Chop trees, mine rocks, pick berries  (walk close + E)',
    '🔨 Craft a campfire, walls, an axe and a torch  (C)',
    '🐺 Wolves hunt at night — campfire light and walls keep you alive',
    '🍖 Eat berries (Q) before hunger empties your health',
    '',
    'WASD / arrows — move      Shift — sprint      Space / click — attack',
    'E — gather      Q — eat berry      C — crafting      M — mute',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 300 + i * 30));
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillStyle = '#ffd166';
  ctx.fillText('Press ENTER or click to start', VIEW.width / 2, 560);
  ctx.font = `14px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText('Score = days survived × 1000 + resources × 10 + crafts × 50 + wolf kills × 120', VIEW.width / 2, 600);
  ctx.textAlign = 'left';
}

export function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(20,4,6,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6b5e';
  ctx.font = `bold 58px ${FONT}`;
  ctx.fillText('💀 YOU DIED', VIEW.width / 2, 200);
  ctx.font = `20px ${FONT}`;
  ctx.fillStyle = '#e8f0e8';
  ctx.fillText(`The isle claims another survivor on Day ${state.clock.day}.`, VIEW.width / 2, 244);
  const rows = [
    ['Days survived', `${state.clock.day - 1} full days`],
    ['Resources gathered', `${state.stats.gathered}`],
    ['Items crafted', `${state.stats.crafted}`],
    ['Wolves slain', `${state.stats.kills}`],
  ];
  ctx.font = `19px ${FONT}`;
  rows.forEach(([label, value], i) => {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(`${label}:`, VIEW.width / 2 - 30, 310 + i * 34);
    ctx.fillStyle = '#fff';
    ctx.fillText(value, VIEW.width / 2 + 130, 310 + i * 34);
  });
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`FINAL SCORE  ${state.score}`, VIEW.width / 2, 486);
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillStyle = '#a8e6a1';
  ctx.fillText('Press R or click to try again', VIEW.width / 2, 548);
  ctx.textAlign = 'left';
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,16,28,0.78)';
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill(); ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.font = `bold ${Math.max(10, h - 4)}px ${FONT}`;
  ctx.fillStyle = '#fff';
  ctx.fillText(label, x + 6, y + h - 3);
}
