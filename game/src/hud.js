// Aurora Rings — heads-up display, lit instrument panel and screens.
import { WORLD } from './config.js';
import { terrainHeight } from './world.js';

const INK = 'rgba(7,28,46,0.72)';
const CYAN = '#7df3ff';
const AURORA = '#3dffc8';
const AMBER = '#ffb347';

function pill(ctx, x, y, w, h, r = 14) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,225,255,0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function readout(ctx, x, y, label, value, unit) {
  pill(ctx, x, y, 132, 56);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(160,220,245,0.9)';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText(label, x + 14, y + 19);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.fillText(value, x + 14, y + 46);
  const vw = ctx.measureText(value).width;
  ctx.fillStyle = CYAN;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(unit, x + 20 + vw, y + 46);
}

export function headingDeg(state) {
  return ((state.heading * 180 / Math.PI) % 360 + 360) % 360;
}

let minimapCache = null;
function minimapBase(size) {
  if (minimapCache && minimapCache.size === size) return minimapCache.canvas;
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const c = canvas.getContext('2d');
  const cells = 56;
  const cell = size / cells;
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      const x = (i / (cells - 1) * 2 - 1) * 2400;
      const z = (j / (cells - 1) * 2 - 1) * 2400;
      const h = terrainHeight(x, z);
      let colour;
      if (h < 1.2) colour = '#1d6f9c';
      else if (h < 6) colour = '#ecd9a0';
      else if (h > 240) colour = '#eef4f8';
      else if (h > 150) colour = '#8a7f72';
      else if (h > 80) colour = '#4c8a50';
      else colour = '#6db35f';
      c.fillStyle = colour;
      c.fillRect(i * cell, j * cell, cell + 1, cell + 1);
    }
  }
  minimapCache = { size, canvas };
  return canvas;
}

function drawMinimap(ctx, W, state, world) {
  const size = 172;
  const x = W - size - 18, y = 18;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, size, size, 16); ctx.clip();
  ctx.drawImage(minimapBase(size), x, y);
  const toMap = (wx, wz) => [
    x + (wx / 2400 * 0.5 + 0.5) * size,
    y + (wz / 2400 * 0.5 + 0.5) * size,
  ];
  // Course line through remaining rings to the runway.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  let [px, py] = toMap(state.pos.x, state.pos.z);
  ctx.moveTo(px, py);
  for (let i = state.ringsDone; i < world.rings.length; i++) {
    const [rx, ry] = toMap(world.rings[i].x, world.rings[i].z);
    ctx.lineTo(rx, ry);
  }
  const [rwx, rwy] = toMap(WORLD.runway.x, WORLD.runway.z);
  ctx.lineTo(rwx, rwy);
  ctx.stroke();
  ctx.setLineDash([]);
  // Runway.
  ctx.save();
  ctx.translate(rwx, rwy);
  ctx.fillStyle = '#2c343c';
  ctx.fillRect(-2.4, -11, 4.8, 22);
  ctx.fillStyle = '#ffe082';
  ctx.fillRect(-0.7, -10, 1.4, 20);
  ctx.restore();
  // Rings.
  world.rings.forEach((ring, i) => {
    const [rx, ry] = toMap(ring.x, ring.z);
    const isNext = i === state.ringsDone;
    const done = i < state.ringsDone;
    ctx.beginPath(); ctx.arc(rx, ry, isNext ? 8.5 : 6.5, 0, Math.PI * 2);
    ctx.fillStyle = done ? 'rgba(120,200,190,0.75)' : isNext ? AURORA : 'rgba(11,34,57,0.85)';
    ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = isNext ? '#06382c' : '#ffffff';
    ctx.font = '800 9px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(done ? '✓' : String(i + 1), rx, ry + 0.5);
  });
  // Plane arrow.
  const [ax, ay] = toMap(state.pos.x, state.pos.z);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(state.heading);
  ctx.shadowColor = 'rgba(255,180,80,0.9)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.moveTo(0, -10); ctx.lineTo(6.5, 7); ctx.lineTo(0, 3.6); ctx.lineTo(-6.5, 7);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.3; ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.beginPath(); ctx.roundRect(x, y, size, size, 16);
  ctx.strokeStyle = 'rgba(160,225,255,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', x + size / 2, y + 17);
}

function gaugeFace(ctx, cx, cy, r, label) {
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#1d425f');
  g.addColorStop(0.75, '#102a42');
  g.addColorStop(1, '#081a2c');
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(125,243,255,0.55)';
  ctx.lineWidth = 1.6; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, r - 3.5, 0, Math.PI * 2); ctx.stroke();
  if (label) {
    ctx.fillStyle = 'rgba(170,225,250,0.95)';
    ctx.font = `700 ${Math.max(8.5, r * 0.21)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy + r * 0.78);
  }
}

function needle(ctx, cx, cy, r, angle, colour = AMBER) {
  ctx.save();
  ctx.shadowColor = colour;
  ctx.shadowBlur = 7;
  ctx.strokeStyle = colour;
  ctx.lineWidth = Math.max(2, r * 0.07);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(angle) * r * 0.18, cy - Math.sin(angle) * r * 0.18);
  ctx.lineTo(cx + Math.cos(angle) * r * 0.78, cy + Math.sin(angle) * r * 0.78);
  ctx.stroke();
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.11, 0, Math.PI * 2);
  ctx.fillStyle = '#eaf6ff'; ctx.fill();
}

function ticks(ctx, cx, cy, r, from, to, count, majorEvery = 5) {
  for (let i = 0; i <= count; i++) {
    const a = from + (to - from) * (i / count);
    const major = i % majorEvery === 0;
    ctx.strokeStyle = major ? 'rgba(230,248,255,0.95)' : 'rgba(160,210,235,0.55)';
    ctx.lineWidth = major ? 2 : 1.1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * (major ? 0.78 : 0.85), cy + Math.sin(a) * r * (major ? 0.78 : 0.85));
    ctx.lineTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94);
    ctx.stroke();
  }
}

function drawInstruments(ctx, W, H, state) {
  const panelW = Math.min(920, W - 36);
  const panelH = 124;
  const x = (W - panelW) / 2, y = H - panelH - 14;
  // Panel with a soft top highlight.
  const grad = ctx.createLinearGradient(0, y, 0, y + panelH);
  grad.addColorStop(0, 'rgba(16,44,68,0.88)');
  grad.addColorStop(1, 'rgba(6,22,38,0.92)');
  ctx.beginPath(); ctx.roundRect(x, y, panelW, panelH, 20);
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = 'rgba(125,243,255,0.4)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(x + 8, y + 5, panelW - 16, 16, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fill();

  const cy = y + panelH / 2 + 4;
  const slot = panelW / 6;
  const cx = (i) => x + slot * (i + 0.5);
  const r = 44;

  // 1 — Artificial horizon.
  gaugeFace(ctx, cx(0), cy, r, '');
  ctx.save();
  ctx.beginPath(); ctx.arc(cx(0), cy, r - 4, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx(0), cy);
  ctx.rotate(-state.bank);
  const pitchPx = state.pitch * r * 1.15;
  ctx.fillStyle = '#3d8fd1';
  ctx.fillRect(-r, -r + pitchPx, r * 2, r);
  ctx.fillStyle = '#8a6a44';
  ctx.fillRect(-r, pitchPx, r * 2, r);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-r, pitchPx - 1.2, r * 2, 2.4);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.4;
  for (const off of [-22, -11, 11, 22]) {
    ctx.beginPath();
    ctx.moveTo(-13, pitchPx + off); ctx.lineTo(13, pitchPx + off);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol.
  ctx.strokeStyle = AMBER; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.shadowColor = AMBER; ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.moveTo(cx(0) - 24, cy); ctx.lineTo(cx(0) - 8, cy); ctx.lineTo(cx(0) - 8, cy + 6);
  ctx.moveTo(cx(0) + 24, cy); ctx.lineTo(cx(0) + 8, cy); ctx.lineTo(cx(0) + 8, cy + 6);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.arc(cx(0), cy, 2.6, 0, Math.PI * 2);
  ctx.fillStyle = AMBER; ctx.fill();
  ctx.fillStyle = 'rgba(240,250,255,0.95)';
  ctx.font = '700 9.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(4,20,36,0.9)';
  ctx.shadowBlur = 4;
  ctx.fillText('HORIZON', cx(0), cy + r * 0.78);
  ctx.shadowBlur = 0;

  // 2 — Altimeter (feet, one sweep = 1000 ft).
  gaugeFace(ctx, cx(1), cy, r, 'ALT FT');
  ticks(ctx, cx(1), cy, r, -Math.PI / 2, Math.PI * 1.5, 20, 2);
  const altFt = Math.max(0, state.pos.y * 3.281);
  needle(ctx, cx(1), cy, r, -Math.PI / 2 + ((altFt % 1000) / 1000) * Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(altFt)), cx(1), cy + r * 0.40);

  // 3 — Airspeed (knots).
  gaugeFace(ctx, cx(2), cy, r, 'SPEED KT');
  // Coloured arcs: green cruise, amber caution, red never-exceed.
  const arc = (from, to, colour) => {
    ctx.beginPath();
    ctx.arc(cx(2), cy, r * 0.86, from, to);
    ctx.strokeStyle = colour; ctx.lineWidth = 4.5; ctx.stroke();
  };
  const spdAngle = (kt) => Math.PI * 0.75 + (kt / 200) * Math.PI * 1.5;
  arc(spdAngle(45), spdAngle(130), 'rgba(80,220,130,0.85)');
  arc(spdAngle(130), spdAngle(165), 'rgba(255,179,71,0.9)');
  arc(spdAngle(165), spdAngle(200), 'rgba(255,90,80,0.9)');
  ticks(ctx, cx(2), cy, r, spdAngle(0), spdAngle(200), 20, 2);
  needle(ctx, cx(2), cy, r, spdAngle(Math.min(200, state.speed)));
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(String(Math.round(state.speed)), cx(2), cy + r * 0.40);

  // 4 — Compass card.
  gaugeFace(ctx, cx(3), cy, r, '');
  ctx.save();
  ctx.translate(cx(3), cy);
  ctx.rotate(-state.heading);
  const points = ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'];
  points.forEach((label, i) => {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.save();
    ctx.translate(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
    ctx.rotate(state.heading);
    ctx.fillStyle = label === 'N' ? '#ff8a70' : '#eaf6ff';
    ctx.font = `800 ${label.length === 1 ? 15 : 11}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 0);
    ctx.restore();
  });
  ticks(ctx, 0, 0, r, 0, Math.PI * 2, 36, 3);
  ctx.restore();
  // Lubber line + digital heading.
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(cx(3) - 6, cy - r + 2); ctx.lineTo(cx(3) + 6, cy - r + 2); ctx.lineTo(cx(3), cy - r + 13);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${String(Math.round(headingDeg(state))).padStart(3, '0')}°`, cx(3), cy + 5);

  // 5 — Vertical speed.
  gaugeFace(ctx, cx(4), cy, r, 'VERT FT/M');
  ticks(ctx, cx(4), cy, r, Math.PI * 0.75, Math.PI * 2.25, 12, 3);
  const vsi = Math.max(-2000, Math.min(2000, state.vy * 196.85));
  needle(ctx, cx(4), cy, r, Math.PI + (vsi / 2000) * Math.PI * 0.75, CYAN);
  ctx.fillStyle = vsi >= 0 ? AURORA : AMBER;
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText(`${vsi >= 0 ? '+' : ''}${Math.round(vsi / 50) * 50}`, cx(4), cy + r * 0.38);

  // 6 — Throttle + boost.
  const tx = cx(5);
  ctx.fillStyle = 'rgba(170,225,250,0.95)';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THROTTLE', tx, cy - r + 6);
  const barW = 34, barH = 74, barX = tx - barW / 2, barY = cy - barH / 2 + 8;
  ctx.beginPath(); ctx.roundRect(barX, barY, barW, barH, 9);
  ctx.fillStyle = 'rgba(8,26,42,0.9)'; ctx.fill();
  ctx.strokeStyle = 'rgba(125,243,255,0.45)'; ctx.lineWidth = 1.4; ctx.stroke();
  const fillH = barH * state.throttle;
  const tGrad = ctx.createLinearGradient(0, barY + barH, 0, barY);
  tGrad.addColorStop(0, '#1fae8a');
  tGrad.addColorStop(0.7, AURORA);
  tGrad.addColorStop(1, AMBER);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(barX + 3, barY + 3, barW - 6, barH - 6, 7); ctx.clip();
  ctx.fillStyle = tGrad;
  ctx.shadowColor = AURORA; ctx.shadowBlur = 12;
  ctx.fillRect(barX + 3, barY + barH - fillH, barW - 6, fillH);
  ctx.restore();
  for (let i = 1; i < 5; i++) {
    ctx.fillStyle = 'rgba(6,22,38,0.55)';
    ctx.fillRect(barX + 3, barY + (barH / 5) * i, barW - 6, 2);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillText(`${Math.round(state.throttle * 100)}%`, tx, cy + r + 2);
  if (state.boost) {
    ctx.fillStyle = AMBER;
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.fillText('BOOST', tx, barY - 8);
  }
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function drawHud(ctx, W, H, state, world) {
  const altFt = Math.round(Math.max(0, state.pos.y * 3.281));
  readout(ctx, 18, 18, 'ALTITUDE', String(altFt), 'ft');
  readout(ctx, 18, 84, 'AIRSPEED', String(Math.round(state.speed)), 'kt');
  readout(ctx, 18, 150, 'HEADING', `${String(Math.round(headingDeg(state))).padStart(3, '0')}°`, '');

  // Objective banner, top centre.
  const objective = state.ringsDone < world.rings.length
    ? `Fly through ring ${state.ringsDone + 1} of ${world.rings.length}`
    : 'All rings clear — land on the runway';
  ctx.font = '800 19px system-ui, sans-serif';
  const ow = ctx.measureText(objective).width + 52;
  pill(ctx, (W - ow) / 2, 18, ow, 46, 23);
  ctx.fillStyle = AURORA;
  ctx.beginPath(); ctx.arc((W - ow) / 2 + 24, 41, 7, 0, Math.PI * 2);
  ctx.strokeStyle = AURORA; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText(objective, (W - ow) / 2 + 40, 48);

  // Score cluster under the minimap.
  drawMinimap(ctx, W, state, world);
  const sx = W - 190, sy = 202;
  pill(ctx, sx, sy, 172, 92);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(160,220,245,0.9)';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('SCORE', sx + 14, sy + 20);
  ctx.fillText('TIME', sx + 96, sy + 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 23px system-ui, sans-serif';
  ctx.fillText(String(state.score), sx + 14, sy + 48);
  ctx.fillText(formatTime(state.elapsed), sx + 96, sy + 48);
  // Ring progress dots.
  for (let i = 0; i < world.rings.length; i++) {
    const dx = sx + 20 + i * 18, dy = sy + 72;
    ctx.beginPath(); ctx.arc(dx, dy, 6.5, 0, Math.PI * 2);
    if (i < state.ringsDone) { ctx.fillStyle = AURORA; ctx.fill(); }
    else {
      ctx.strokeStyle = i === state.ringsDone ? AURORA : 'rgba(180,220,240,0.6)';
      ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.fillStyle = i < state.ringsDone ? '#06382c' : '#dff4ff';
    ctx.font = '800 8px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), dx, dy + 3);
  }

  drawInstruments(ctx, W, H, state);

  // Stall warning.
  if (state.mode === 'fly' && state.speed < 46 && Math.sin(state.time * 9) > -0.2) {
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5a50';
    ctx.shadowColor = 'rgba(255,60,50,0.8)';
    ctx.shadowBlur = 16;
    ctx.fillText('STALL — NOSE DOWN · ADD POWER', W / 2, H * 0.30);
    ctx.shadowBlur = 0;
  }
  // Toast message (ring cleared, etc.).
  if (state.message && state.time < state.message.until) {
    const remain = state.message.until - state.time;
    const pop = 1 + Math.max(0, remain - 1.7) * 0.35;
    ctx.save();
    ctx.translate(W / 2, H * 0.22);
    ctx.scale(pop, pop);
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(61,255,200,0.85)';
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#eafff6';
    ctx.fillText(state.message.text, 0, 0);
    if (state.message.sub) {
      ctx.font = '700 17px system-ui, sans-serif';
      ctx.fillStyle = AURORA;
      ctx.fillText(state.message.sub, 0, 30);
    }
    ctx.restore();
  }
  // Controls hint, bottom-left above the panel.
  if (state.mode === 'fly' && state.elapsed < 14) {
    ctx.font = '600 13.5px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(235,248,255,0.92)';
    ctx.shadowColor = 'rgba(4,20,36,0.8)';
    ctx.shadowBlur = 6;
    ctx.fillText('← → bank · ↑ ↓ pitch · W/S throttle · Space boost · C camera · P pause', 20, H - 152);
    ctx.shadowBlur = 0;
  }
}

// --- screens -----------------------------------------------------------------
function panel(ctx, x, y, w, h) {
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, 'rgba(10,34,58,0.86)');
  grad.addColorStop(1, 'rgba(6,22,40,0.92)');
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 26);
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = 'rgba(125,243,255,0.45)';
  ctx.lineWidth = 1.6; ctx.stroke();
}

export function drawStart(ctx, W, H, state) {
  const w = Math.min(560, W * 0.52), h = Math.min(560, H - 70);
  const x = 42, y = (H - h) / 2;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  // Eyebrow + title with aurora gradient.
  ctx.fillStyle = AURORA;
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillText('D A W N   P A T R O L   O V E R   A U R O R A   I S L E', x + 38, y + 52);
  const titleGrad = ctx.createLinearGradient(x + 38, y + 60, x + w - 38, y + 150);
  titleGrad.addColorStop(0, '#ffffff');
  titleGrad.addColorStop(0.55, '#b6ffe9');
  titleGrad.addColorStop(1, '#3dffc8');
  ctx.fillStyle = titleGrad;
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(61,255,200,0.45)';
  ctx.shadowBlur = 24;
  ctx.fillText('AURORA', x + 36, y + 122);
  ctx.fillText('RINGS', x + 36, y + 186);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(220,242,252,0.95)';
  ctx.font = '500 17.5px system-ui, sans-serif';
  const lines = [
    'Thread eight glowing rings around the island —',
    'over the harbour town, the river valley and the',
    'snowy peaks — then grease the landing home.',
    'Centre hits and a smooth touchdown earn bonus.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 38, y + 228 + i * 25));

  // Controls table.
  const rows = [
    ['Arrows / A D', 'bank & turn'],
    ['Up / Down · mouse', 'pitch'],
    ['W / S', 'throttle'],
    ['Space', 'boost'],
    ['C · P · M · R', 'camera · pause · mute · restart'],
  ];
  let ry = y + 348;
  for (const [key, what] of rows) {
    ctx.fillStyle = AMBER;
    ctx.font = '800 15.5px system-ui, sans-serif';
    ctx.fillText(key, x + 38, ry);
    ctx.fillStyle = 'rgba(205,235,250,0.92)';
    ctx.font = '500 15.5px system-ui, sans-serif';
    ctx.fillText(what, x + 208, ry);
    ry += 27;
  }
  // Start button.
  const bw = 300, bh = 54, bx = x + 38, by = y + h - bh - 30;
  const pulse = 0.85 + Math.sin(state.time * 3.2) * 0.15;
  const bGrad = ctx.createLinearGradient(bx, by, bx + bw, by);
  bGrad.addColorStop(0, '#12b886');
  bGrad.addColorStop(1, '#3dffc8');
  ctx.save();
  ctx.shadowColor = `rgba(61,255,200,${0.55 * pulse})`;
  ctx.shadowBlur = 22;
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 27);
  ctx.fillStyle = bGrad; ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#04352a';
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▶  TAKE OFF', bx + bw / 2, by + 36);
  ctx.textAlign = 'left';
  if (state.best > 0) {
    ctx.fillStyle = 'rgba(255,209,102,0.95)';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(`Best score ${state.best}`, bx + bw + 22, by + 35);
  }
}

export function drawEnd(ctx, W, H, state, won) {
  const w = 520, h = won ? 430 : 330;
  const x = (W - w) / 2, y = (H - h) / 2 - 30;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  if (won) {
    ctx.fillStyle = AURORA;
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText('C O U R S E   C O M P L E T E', W / 2, y + 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 46px system-ui, sans-serif';
    ctx.fillText('Smooth landing!', W / 2, y + 100);
    // Stars.
    for (let i = 0; i < 3; i++) {
      const sx = W / 2 + (i - 1) * 74, sy = y + 152;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate((i - 1) * 0.16);
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + k * Math.PI / 5;
        const rr = k % 2 ? 13 : 30;
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      if (i < state.stars) {
        ctx.fillStyle = '#ffd166';
        ctx.shadowColor = 'rgba(255,209,102,0.8)';
        ctx.shadowBlur = 18;
        ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(200,225,240,0.5)';
        ctx.lineWidth = 2; ctx.stroke();
      }
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(220,242,252,0.95)';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText(`Score ${state.score}   ·   Time ${formatTime(state.elapsed)}`, W / 2, y + 222);
    ctx.font = '500 16px system-ui, sans-serif';
    ctx.fillText(`Ring accuracy ${Math.round(state.accuracy * 100)}%   ·   Touchdown ${state.landingGrade}`, W / 2, y + 252);
    if (state.best > 0) {
      ctx.fillStyle = 'rgba(255,209,102,0.95)';
      ctx.fillText(`Best score ${state.best}`, W / 2, y + 284);
    }
  } else {
    ctx.fillStyle = '#ff8a70';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText('F L I G H T   E N D E D', W / 2, y + 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.fillText('Down in the drink', W / 2, y + 102);
    ctx.fillStyle = 'rgba(220,242,252,0.95)';
    ctx.font = '500 17px system-ui, sans-serif';
    ctx.fillText(state.crashReason || 'The island wins this round.', W / 2, y + 146);
    ctx.fillText(`Rings cleared ${state.ringsDone} of 8   ·   Score ${state.score}`, W / 2, y + 180);
  }
  const bw = 280, bh = 52, bx = (W - bw) / 2, by = y + h - bh - 28;
  const bGrad = ctx.createLinearGradient(bx, by, bx + bw, by);
  bGrad.addColorStop(0, '#12b886');
  bGrad.addColorStop(1, '#3dffc8');
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 26);
  ctx.fillStyle = bGrad; ctx.fill();
  ctx.fillStyle = '#04352a';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillText(won ? '↻  FLY AGAIN' : '↻  TRY AGAIN', W / 2, by + 35);
}

export function drawPause(ctx, W, H) {
  ctx.fillStyle = 'rgba(5,18,32,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText('Paused', W / 2, H / 2 - 8);
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(220,242,252,0.95)';
  ctx.fillText('Press P to keep flying', W / 2, H / 2 + 30);
}
