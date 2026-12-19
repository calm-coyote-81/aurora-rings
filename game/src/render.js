// Aurora Rings — software 3D renderer on a plain 2D canvas.
// Painter's algorithm over a heightfield island: dawn sky with aurora
// ribbons, fogged terrain quads, sparkling sea, town, trees, runway,
// glowing rings and drifting clouds. No libraries, no assets.
import { WORLD, RING_RADIUS } from './config.js';
import { terrainHeight, terrainColour, riverDistance, RUNWAY_Y, mulberry32 } from './world.js';

const FOG = [207, 228, 238];

function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
function css(c, alpha = 1) {
  return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;
}
function scaleColour(c, f) { return [c[0] * f, c[1] * f, c[2] * f]; }

// Camera basis from heading / pitch / bank. Heading 0 = north (-Z).
export function makeCamera(state, W, H) {
  const h = state.heading;
  const camPitch = state.pitch * 0.55 - 0.055;
  const fwdH = [Math.sin(h), 0, -Math.cos(h)];
  const back = state.cameraMode === 1 ? 34 : 58;
  const lift = state.cameraMode === 1 ? 11 : 19;
  const pos = [
    state.pos.x - fwdH[0] * back,
    state.pos.y + lift,
    state.pos.z - fwdH[2] * back,
  ];
  const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
  const fwd = [Math.sin(h) * cp, sp, -Math.cos(h) * cp];
  const right0 = [Math.cos(h), 0, Math.sin(h)];
  const up0 = [
    right0[1] * fwd[2] - right0[2] * fwd[1],
    right0[2] * fwd[0] - right0[0] * fwd[2],
    right0[0] * fwd[1] - right0[1] * fwd[0],
  ];
  const cb = Math.cos(state.bank), sb = Math.sin(state.bank);
  const right = right0.map((v, i) => v * cb - up0[i] * sb);
  const up = right0.map((v, i) => v * sb + up0[i] * cb);
  const focal = H * 1.02;
  return {
    pos, fwd, right, up, focal, camPitch,
    project(x, y, z) {
      const dx = x - pos[0], dy = y - pos[1], dz = z - pos[2];
      const cz = dx * fwd[0] + dy * fwd[1] + dz * fwd[2];
      const cx = dx * right[0] + dy * right[1] + dz * right[2];
      const cy = dx * up[0] + dy * up[1] + dz * up[2];
      return { x: W / 2 + (cx / cz) * focal, y: H / 2 - (cy / cz) * focal, z: cz };
    },
  };
}

function drawSky(ctx, W, H, state, cam) {
  const horizonY = H / 2 + Math.tan(-cam.camPitch) * cam.focal * -1 + H * 0.02;
  const sky = ctx.createLinearGradient(0, 0, 0, Math.max(horizonY, H * 0.4));
  sky.addColorStop(0, '#24457f');
  sky.addColorStop(0.38, '#4d84c4');
  sky.addColorStop(0.72, '#9fd0ea');
  sky.addColorStop(1, '#ffe7bd');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Aurora ribbons: translucent curtains waving across the upper sky.
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-state.bank * 0.85);
  ctx.translate(-W / 2, -H / 2);
  const t = state.time;
  for (let band = 0; band < 3; band++) {
    const baseY = H * (0.03 + band * 0.075);
    const hue = band === 1 ? '150,120,255' : '61,255,200';
    const grad = ctx.createLinearGradient(0, baseY, 0, baseY + H * 0.22);
    grad.addColorStop(0, `rgba(${hue},${0.30 - band * 0.07})`);
    grad.addColorStop(1, `rgba(${hue},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-W * 0.2, baseY + Math.sin(t * 0.24 + band) * 14);
    for (let x = -W * 0.2; x <= W * 1.2; x += W / 24) {
      const y = baseY + Math.sin(x * 0.004 + t * 0.35 + band * 1.7) * 26
              + Math.sin(x * 0.011 - t * 0.2) * 10;
      ctx.lineTo(x, y);
    }
    for (let x = W * 1.2; x >= -W * 0.2; x -= W / 24) {
      const y = baseY + H * 0.20 + Math.sin(x * 0.005 + t * 0.3 + band) * 34;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Sun, low in the north-east, with a warm halo.
  const sunDir = [0.42, 0.34, -0.84];
  const sp = cam.project(
    cam.pos[0] + sunDir[0] * 5000,
    cam.pos[1] + sunDir[1] * 5000,
    cam.pos[2] + sunDir[2] * 5000,
  );
  if (sp.z > 0) {
    const r = H * 0.34;
    const halo = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, r);
    halo.addColorStop(0, 'rgba(255,244,200,0.95)');
    halo.addColorStop(0.12, 'rgba(255,224,150,0.55)');
    halo.addColorStop(1, 'rgba(255,214,140,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff8dc';
    ctx.beginPath(); ctx.arc(sp.x, sp.y, H * 0.032, 0, Math.PI * 2); ctx.fill();
  }

  // Distant sea base below the horizon (terrain draws over the land).
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-state.bank * 0.92);
  ctx.translate(-W / 2, -H / 2);
  const sea = ctx.createLinearGradient(0, horizonY, 0, H * 1.3);
  sea.addColorStop(0, '#7fb8cf');
  sea.addColorStop(0.25, '#2b84ad');
  sea.addColorStop(1, '#14597f');
  ctx.fillStyle = sea;
  ctx.fillRect(-W * 0.6, horizonY, W * 2.2, H * 1.6);
  ctx.restore();
  return horizonY;
}

function drawTerrain(ctx, W, H, state, cam) {
  const step = 58;
  const radius = 1950;
  const cx = Math.round(cam.pos[0] / step) * step;
  const cz = Math.round(cam.pos[2] / step) * step;
  const n = Math.ceil(radius / step);
  // Height cache for grid vertices.
  const heights = new Map();
  const heightAt = (gx, gz) => {
    const key = gx * 100000 + gz;
    let v = heights.get(key);
    if (v === undefined) { v = terrainHeight(gx * step, gz * step); heights.set(key, v); }
    return v;
  };
  const quads = [];
  const gx0 = Math.round(cx / step), gz0 = Math.round(cz / step);
  for (let gz = gz0 - n; gz < gz0 + n; gz++) {
    for (let gx = gx0 - n; gx < gx0 + n; gx++) {
      const x = gx * step, z = gz * step;
      const dx = x - cam.pos[0], dz = z - cam.pos[2];
      if (dx * dx + dz * dz > radius * radius) continue;
      const h00 = heightAt(gx, gz), h10 = heightAt(gx + 1, gz);
      const h01 = heightAt(gx, gz + 1), h11 = heightAt(gx + 1, gz + 1);
      const hAvg = (h00 + h10 + h01 + h11) / 4;
      const slope = Math.max(Math.abs(h10 - h00), Math.abs(h01 - h00),
        Math.abs(h11 - h10), Math.abs(h11 - h01)) / step;
      const mid = cam.project(x + step / 2, Math.max(hAvg, 0), z + step / 2);
      if (mid.z < 12) continue;
      if (mid.x < -W * 0.7 || mid.x > W * 1.7 || mid.y < -H * 0.7 || mid.y > H * 1.9) continue;
      quads.push({ x, z, h00, h10, h01, h11, hAvg, slope, depth: mid.z });
    }
  }
  quads.sort((a, b) => b.depth - a.depth);
  const sunX = 0.45, sunZ = -0.75;
  for (const q of quads) {
    const y = (h) => Math.max(h, 0);
    const p1 = cam.project(q.x, y(q.h00), q.z);
    const p2 = cam.project(q.x + step, y(q.h10), q.z);
    const p3 = cam.project(q.x + step, y(q.h11), q.z + step);
    const p4 = cam.project(q.x, y(q.h01), q.z + step);
    if (p1.z < 4 || p2.z < 4 || p3.z < 4 || p4.z < 4) continue;
    let colour;
    const mx = q.x + step / 2, mz = q.z + step / 2;
    if (q.hAvg < 1.2) {
      // Sea: depth-tinted with animated sparkle flecks.
      const depthT = Math.min(1, Math.max(0, -q.hAvg / 26));
      colour = mix([64, 164, 196], [18, 88, 128], depthT);
      const fleck = Math.sin(mx * 0.11 + state.time * 2.2) * Math.sin(mz * 0.13 - state.time * 1.7);
      if (fleck > 0.86) colour = mix(colour, [255, 246, 205], 0.55);
    } else if (riverDistance(mx, mz) < 34 && q.hAvg < 26) {
      colour = [52, 150, 190]; // river water
      const fleck = Math.sin(mz * 0.2 - state.time * 3);
      if (fleck > 0.8) colour = mix(colour, [230, 250, 255], 0.4);
    } else {
      colour = terrainColour(mx, mz, q.hAvg, q.slope) || [93, 166, 83];
      // Sun shading from the height gradient, plus a whisper of per-quad
      // variation so big rock and snow faces never read as flat slabs.
      const grad = ((q.h10 - q.h00) * sunX + (q.h01 - q.h00) * sunZ) / step;
      const grain = Math.abs(Math.sin(mx * 12.9898 + mz * 78.233) * 43758.5453) % 1;
      colour = scaleColour(colour,
        (1 + Math.max(-0.34, Math.min(0.34, grad * 0.55))) * (0.93 + grain * 0.14));
    }
    const fogT = Math.min(0.82, Math.pow(q.depth / 2100, 1.6));
    ctx.fillStyle = css(mix(colour, FOG, fogT));
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y); ctx.lineTo(p4.x, p4.y);
    ctx.closePath();
    ctx.fill();
    // Hairline stroke hides seams between quads.
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function projectPoly(ctx, cam, pts, fill, stroke) {
  const projected = pts.map((p) => cam.project(p[0], p[1], p[2]));
  if (projected.some((p) => p.z < 4)) return null;
  ctx.beginPath();
  ctx.moveTo(projected[0].x, projected[0].y);
  for (let i = 1; i < projected.length; i++) ctx.lineTo(projected[i].x, projected[i].y);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
  return projected;
}

function drawRunway(ctx, state, cam) {
  const r = WORLD.runway;
  const hw = r.width / 2, hl = r.length / 2, y = RUNWAY_Y + 0.6;
  const centre = cam.project(r.x, y, r.z);
  if (centre.z < 10 || centre.z > 2600) return;
  // Apron + taxiway.
  projectPoly(ctx, cam, [
    [r.x - hw - 46, y - 0.2, r.z - hl + 60], [r.x - hw, y - 0.2, r.z - hl + 60],
    [r.x - hw, y - 0.2, r.z + hl - 40], [r.x - hw - 46, y - 0.2, r.z + hl - 40],
  ], '#9aa3a8');
  // Asphalt strip.
  projectPoly(ctx, cam, [
    [r.x - hw, y, r.z - hl], [r.x + hw, y, r.z - hl],
    [r.x + hw, y, r.z + hl], [r.x - hw, y, r.z + hl],
  ], '#3c444c', 'rgba(255,255,255,0.5)');
  // Edge lines.
  for (const side of [-1, 1]) {
    projectPoly(ctx, cam, [
      [r.x + side * (hw - 2), y + 0.15, r.z - hl + 6], [r.x + side * (hw - 0.6), y + 0.15, r.z - hl + 6],
      [r.x + side * (hw - 0.6), y + 0.15, r.z + hl - 6], [r.x + side * (hw - 2), y + 0.15, r.z + hl - 6],
    ], 'rgba(245,248,250,0.92)');
  }
  // Threshold piano keys at both ends.
  for (const end of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      const kx = r.x + i * 6.4;
      const kz = r.z + end * (hl - 26);
      projectPoly(ctx, cam, [
        [kx - 1.8, y + 0.2, kz - 16], [kx + 1.8, y + 0.2, kz - 16],
        [kx + 1.8, y + 0.2, kz + 16], [kx - 1.8, y + 0.2, kz + 16],
      ], 'rgba(245,248,250,0.95)');
    }
  }
  // Centreline dashes.
  for (let d = -hl + 70; d < hl - 60; d += 46) {
    projectPoly(ctx, cam, [
      [r.x - 1.1, y + 0.2, r.z + d], [r.x + 1.1, y + 0.2, r.z + d],
      [r.x + 1.1, y + 0.2, r.z + d + 24], [r.x - 1.1, y + 0.2, r.z + d + 24],
    ], 'rgba(255,224,130,0.95)');
  }
  // Touchdown zone marks.
  for (const end of [-1, 1]) {
    for (const side of [-1, 1]) {
      const kz = r.z + end * (hl - 95);
      projectPoly(ctx, cam, [
        [r.x + side * 9 - 2.4, y + 0.2, kz - 20], [r.x + side * 9 + 2.4, y + 0.2, kz - 20],
        [r.x + side * 9 + 2.4, y + 0.2, kz + 20], [r.x + side * 9 - 2.4, y + 0.2, kz + 20],
      ], 'rgba(245,248,250,0.9)');
    }
  }
  // Glowing edge + threshold lights.
  const lamp = (x, z, colour, size) => {
    const p = cam.project(x, y + 1.2, z);
    if (p.z < 8) return;
    const rPx = Math.max(1.6, (size / p.z) * cam.focal);
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rPx * 4);
    g.addColorStop(0, colour);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y, rPx * 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(p.x, p.y, rPx * 0.7, 0, Math.PI * 2); ctx.fill();
  };
  for (let d = -hl; d <= hl; d += 56) {
    lamp(r.x - hw - 3, r.z + d, 'rgba(255,214,120,0.9)', 1.5);
    lamp(r.x + hw + 3, r.z + d, 'rgba(255,214,120,0.9)', 1.5);
  }
  for (let i = -3; i <= 3; i++) {
    lamp(r.x + i * 7, r.z + hl + 3, 'rgba(80,255,160,0.95)', 1.7);
    lamp(r.x + i * 7, r.z - hl - 3, 'rgba(255,90,80,0.95)', 1.7);
  }
  // Approach light gantry line south of the threshold, strobing inward.
  for (let i = 1; i <= 6; i++) {
    const strobe = ((state.time * 2.2 - i * 0.16) % 1 + 1) % 1 < 0.22;
    lamp(r.x, r.z + hl + i * 42, strobe ? 'rgba(255,255,255,1)' : 'rgba(180,220,255,0.75)', strobe ? 2.4 : 1.5);
  }
  // Hangars beside the apron.
  for (let i = 0; i < 3; i++) {
    const hx = r.x - hw - 78, hz = r.z - 120 + i * 110;
    const hy = RUNWAY_Y;
    projectPoly(ctx, cam, [
      [hx - 26, hy, hz - 34], [hx + 26, hy, hz - 34], [hx + 26, hy + 17, hz - 34], [hx - 26, hy + 17, hz - 34],
    ], i === 1 ? '#b8c4cc' : '#a7b6c0');
    projectPoly(ctx, cam, [
      [hx - 28, hy + 17, hz - 36], [hx + 28, hy + 17, hz - 36],
      [hx + 28, hy + 17, hz + 36], [hx - 28, hy + 17, hz + 36],
    ], i === 1 ? '#c4533a' : '#546e8a');
    projectPoly(ctx, cam, [
      [hx + 26, hy, hz - 34], [hx + 26, hy, hz + 34], [hx + 26, hy + 17, hz + 34], [hx + 26, hy + 17, hz - 34],
    ], '#8fa2ae');
  }
  // Windsock.
  const wx = r.x + hw + 34, wz = r.z + 60, wy = RUNWAY_Y;
  const poleBase = cam.project(wx, wy, wz);
  const poleTop = cam.project(wx, wy + 16, wz);
  if (poleBase.z > 8) {
    ctx.strokeStyle = '#e8eef2'; ctx.lineWidth = Math.max(1, 60 / poleBase.z);
    ctx.beginPath(); ctx.moveTo(poleBase.x, poleBase.y); ctx.lineTo(poleTop.x, poleTop.y); ctx.stroke();
    const sockEnd = cam.project(wx + 13, wy + 14.4 + Math.sin(state.time * 3) * 0.7, wz + 4);
    ctx.strokeStyle = '#ff7a3c'; ctx.lineWidth = Math.max(2, 260 / poleBase.z);
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(poleTop.x, poleTop.y); ctx.lineTo(sockEnd.x, sockEnd.y); ctx.stroke();
  }
}

function drawHouses(ctx, world, cam) {
  const items = [];
  for (const house of world.houses) {
    const p = cam.project(house.x, house.y, house.z);
    if (p.z > 26 && p.z < 1900) items.push({ house, depth: p.z });
  }
  items.sort((a, b) => b.depth - a.depth);
  for (const { house } of items) {
    const cos = Math.cos(house.rot), sin = Math.sin(house.rot);
    const corner = (lx, ly, lz) => [
      house.x + lx * cos - lz * sin, house.y + ly, house.z + lx * sin + lz * cos,
    ];
    const w = house.w / 2, d = house.d / 2, h = house.h;
    const fogT = Math.min(0.75, Math.pow(cam.project(house.x, house.y, house.z).z / 2100, 1.6));
    const tint = (hex) => {
      const n = parseInt(hex.slice(1), 16);
      const c = mix([(n >> 16) & 255, (n >> 8) & 255, n & 255], FOG, fogT);
      return css(c);
    };
    // Walls: south + east faces, then the pitched roof.
    projectPoly(ctx, cam, [corner(-w, 0, d), corner(w, 0, d), corner(w, h, d), corner(-w, h, d)], tint(house.wall));
    projectPoly(ctx, cam, [corner(w, 0, d), corner(w, 0, -d), corner(w, h, -d), corner(w, h, d)],
      tint(house.wall));
    projectPoly(ctx, cam, [corner(-w - 1.6, h, d + 1.6), corner(w + 1.6, h, d + 1.6),
      corner(w + 1.6, h + h * 0.52, 0), corner(-w - 1.6, h + h * 0.52, 0)], tint(house.roof));
    projectPoly(ctx, cam, [corner(w + 1.6, h, -d - 1.6), corner(-w - 1.6, h, -d - 1.6),
      corner(-w - 1.6, h + h * 0.52, 0), corner(w + 1.6, h + h * 0.52, 0)], tint(house.roof));
    // Warm lit windows on the south face.
    const win = cam.project(...corner(0, h * 0.52, d + 0.3));
    if (win.z > 30 && win.z < 900) {
      const s = Math.max(1.2, (2.4 / win.z) * cam.focal);
      ctx.fillStyle = 'rgba(255,205,110,0.95)';
      ctx.fillRect(win.x - s * 1.6, win.y - s / 2, s, s);
      ctx.fillRect(win.x + s * 0.6, win.y - s / 2, s, s);
    }
  }
  // Church tower with a spire.
  const t = world.tower;
  const tp = cam.project(t.x, t.y + 30, t.z);
  if (tp.z > 26 && tp.z < 2000) {
    projectPoly(ctx, cam, [
      [t.x - 8, t.y, t.z + 8], [t.x + 8, t.y, t.z + 8], [t.x + 8, t.y + 34, t.z + 8], [t.x - 8, t.y + 34, t.z + 8],
    ], '#efe3c8');
    projectPoly(ctx, cam, [
      [t.x - 9.5, t.y + 34, t.z + 9.5], [t.x + 9.5, t.y + 34, t.z + 9.5], [t.x, t.y + 58, t.z],
    ], '#3f6d8e');
    const clock = cam.project(t.x, t.y + 27, t.z + 8.4);
    const cr = Math.max(2, (3.4 / clock.z) * cam.focal);
    ctx.fillStyle = '#fff6da';
    ctx.beginPath(); ctx.arc(clock.x, clock.y, cr, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#274b63'; ctx.lineWidth = 1.4; ctx.stroke();
  }
  // Lighthouse with a rotating beam.
  const lh = world.lighthouse;
  const lp = cam.project(lh.x, lh.y + 26, lh.z);
  if (lp.z > 26 && lp.z < 2400) {
    for (let i = 0; i < 4; i++) {
      const y0 = lh.y + i * 11, y1 = y0 + 11;
      const w0 = 7.5 - i * 0.9, w1 = 7.5 - (i + 1) * 0.9;
      projectPoly(ctx, cam, [
        [lh.x - w0, y0, lh.z + w0 * 0.4], [lh.x + w0, y0, lh.z + w0 * 0.4],
        [lh.x + w1, y1, lh.z + w1 * 0.4], [lh.x - w1, y1, lh.z + w1 * 0.4],
      ], i % 2 ? '#e4573d' : '#f7f2e6');
    }
    const lampP = cam.project(lh.x, lh.y + 47, lh.z);
    const g = ctx.createRadialGradient(lampP.x, lampP.y, 0, lampP.x, lampP.y, 42);
    g.addColorStop(0, 'rgba(255,240,180,0.95)');
    g.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(lampP.x, lampP.y, 42, 0, Math.PI * 2); ctx.fill();
  }
}
function drawTrees(ctx, world, cam) {
  const items = [];
  for (const tree of world.trees) {
    const p = cam.project(tree.x, tree.y, tree.z);
    if (p.z > 34 && p.z < 1500 && p.x > -80 && p.x < cam.focal * 4) {
      items.push({ tree, p });
    }
  }
  items.sort((a, b) => b.p.z - a.p.z);
  for (const { tree, p } of items) {
    const hPx = (17 * tree.s / p.z) * cam.focal;
    if (hPx < 3) continue;
    const fogT = Math.min(0.72, Math.pow(p.z / 2100, 1.6));
    const greens = [[34, 96, 52], [47, 122, 60], [62, 140, 66], [28, 82, 58]];
    const base = greens[Math.floor(tree.tone * greens.length) % greens.length];
    const colour = css(mix(base, FOG, fogT));
    const dark = css(mix(scaleColour(base, 0.72), FOG, fogT));
    // Trunk.
    ctx.strokeStyle = css(mix([96, 68, 44], FOG, fogT));
    ctx.lineWidth = Math.max(1, hPx * 0.07);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - hPx * 0.24); ctx.stroke();
    // Three stacked conifer tiers, lit side + shadow side.
    for (let tier = 0; tier < 3; tier++) {
      const ty = p.y - hPx * (0.18 + tier * 0.27);
      const tw = hPx * (0.34 - tier * 0.085);
      const th = hPx * 0.42;
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.moveTo(p.x - tw, ty); ctx.lineTo(p.x, ty - th); ctx.lineTo(p.x, ty);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(p.x, ty); ctx.lineTo(p.x, ty - th); ctx.lineTo(p.x + tw, ty);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawClouds(ctx, world, state, cam, W, H) {
  const items = [];
  for (const cloud of world.clouds) {
    const driftX = ((cloud.x + state.time * 7 + 2800) % 5600) - 2800;
    const p = cam.project(driftX, cloud.y, cloud.z);
    if (p.z > 60 && p.z < 3200) items.push({ cloud, p });
  }
  items.sort((a, b) => b.p.z - a.p.z);
  for (const { cloud, p } of items) {
    const wPx = (cloud.s * 0.82 / p.z) * cam.focal;
    if (wPx < 14 || p.x < -wPx * 2 || p.x > W + wPx * 2 || p.y < -H * 0.4 || p.y > H * 1.1) continue;
    const rand = mulberry32(Math.floor(cloud.seed * 1000) + 5);
    const alpha = Math.max(0.22, Math.min(0.80, 780 / p.z));
    for (let i = 0; i < cloud.puffs; i++) {
      const ox = (rand() - 0.5) * wPx * 1.25;
      const oy = (rand() - 0.5) * wPx * 0.20 - Math.abs(ox) * 0.10;
      const rx = wPx * (0.30 + rand() * 0.26);
      const ry = rx * 0.42;
      const g = ctx.createRadialGradient(p.x + ox, p.y + oy - ry * 0.4, 0, p.x + ox, p.y + oy, rx);
      g.addColorStop(0, `rgba(255,252,246,${alpha})`);
      g.addColorStop(0.62, `rgba(238,246,252,${alpha * 0.82})`);
      g.addColorStop(1, 'rgba(220,236,248,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(p.x + ox, p.y + oy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Warm dawn underlight.
    const under = ctx.createRadialGradient(p.x, p.y + wPx * 0.10, 0, p.x, p.y + wPx * 0.10, wPx * 0.8);
    under.addColorStop(0, `rgba(255,205,150,${alpha * 0.28})`);
    under.addColorStop(1, 'rgba(255,205,150,0)');
    ctx.fillStyle = under;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + wPx * 0.10, wPx * 0.8, wPx * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRings(ctx, world, state, cam, W, H) {
  const sorted = [...world.rings].sort((a, b) => {
    const da = Math.hypot(a.x - cam.pos[0], a.z - cam.pos[2]);
    const db = Math.hypot(b.x - cam.pos[0], b.z - cam.pos[2]);
    return db - da;
  });
  for (const ring of sorted) {
    const centre = cam.project(ring.x, ring.y, ring.z);
    if (centre.z < 14 || centre.z > 3000) continue;
    const isNext = ring.index === state.ringsDone && state.mode === 'fly';
    const isDone = ring.index < state.ringsDone;
    // Basis vectors spanning the ring plane.
    let ux = -ring.nz, uz = ring.nx;
    const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
    const vx = ring.ny * uz - ring.nz * 0;
    const vy = ring.nz * ux - ring.nx * uz;
    const vz = ring.nx * 0 - ring.ny * ux;
    const pts = [];
    let visible = true;
    for (let i = 0; i <= 44; i++) {
      const a = (i / 44) * Math.PI * 2;
      const ca = Math.cos(a) * RING_RADIUS, sa = Math.sin(a) * RING_RADIUS;
      const p = cam.project(
        ring.x + ux * ca + vx * sa,
        ring.y + 0 * ca + vy * sa,
        ring.z + uz * ca + vz * sa,
      );
      if (p.z < 6) { visible = false; break; }
      pts.push(p);
    }
    if (!visible) continue;
    const pulse = isNext ? 0.78 + Math.sin(state.time * 4.2) * 0.22 : 1;
    // Beacon beam for the next ring: a pillar of aurora light.
    if (isNext) {
      const top = cam.project(ring.x, ring.y + 340, ring.z);
      const bottom = cam.project(ring.x, Math.max(terrainHeight(ring.x, ring.z), 0), ring.z);
      if (top.z > 6 && bottom.z > 6) {
        const beamW = Math.max(3, (7 / centre.z) * cam.focal);
        const grad = ctx.createLinearGradient(0, top.y, 0, bottom.y);
        grad.addColorStop(0, 'rgba(61,255,200,0)');
        grad.addColorStop(0.5, `rgba(61,255,200,${0.34 * pulse})`);
        grad.addColorStop(1, 'rgba(61,255,200,0.05)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(top.x - beamW, top.y); ctx.lineTo(top.x + beamW, top.y);
        ctx.lineTo(bottom.x + beamW * 1.7, bottom.y); ctx.lineTo(bottom.x - beamW * 1.7, bottom.y);
        ctx.closePath(); ctx.fill();
      }
    }
    const strokeRing = (width, style) => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      ctx.stroke();
    };
    const tube = Math.max(2, (3.4 / centre.z) * cam.focal);
    if (isDone) {
      strokeRing(tube * 1.5, 'rgba(120,200,190,0.30)');
      strokeRing(tube * 0.7, 'rgba(190,240,230,0.45)');
    } else if (isNext) {
      strokeRing(tube * 5.2, `rgba(61,255,200,${0.20 * pulse})`);
      strokeRing(tube * 2.6, `rgba(61,255,200,${0.55 * pulse})`);
      strokeRing(tube * 1.25, '#3dffc8');
      strokeRing(tube * 0.5, '#eafff6');
      // Orbiting sparkles.
      for (let i = 0; i < 10; i++) {
        const a = state.time * 1.8 + (i / 10) * Math.PI * 2;
        const idx = Math.floor(((a % (Math.PI * 2)) / (Math.PI * 2)) * 44 + 44) % 44;
        const p = pts[idx];
        ctx.fillStyle = 'rgba(220,255,244,0.95)';
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.4, tube * 0.55), 0, Math.PI * 2); ctx.fill();
      }
    } else {
      strokeRing(tube * 2.2, 'rgba(110,220,255,0.22)');
      strokeRing(tube * 1.05, 'rgba(140,230,255,0.75)');
      strokeRing(tube * 0.42, 'rgba(235,250,255,0.9)');
    }
    // Number badge at the top of the ring.
    if (centre.z < 1700) {
      const topPt = pts.reduce((best, p) => (p.y < best.y ? p : best), pts[0]);
      const rPx = Math.max(10, Math.min(24, (13 / centre.z) * cam.focal));
      ctx.beginPath(); ctx.arc(topPt.x, topPt.y - rPx * 0.4, rPx, 0, Math.PI * 2);
      ctx.fillStyle = isNext ? '#0a5c4a' : 'rgba(11,34,57,0.82)';
      ctx.fill();
      ctx.strokeStyle = isNext ? '#3dffc8' : 'rgba(160,225,255,0.9)';
      ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${rPx * 1.05}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(ring.index + 1), topPt.x, topPt.y - rPx * 0.38);
    }
  }
  void W; void H;
}

function drawBirds(ctx, state, cam) {
  // A loose skein of birds circling the harbour.
  for (let i = 0; i < 9; i++) {
    const a = state.time * 0.11 + i * 0.55;
    const x = WORLD.town.x + 420 + Math.cos(a) * (190 + i * 22);
    const z = WORLD.town.z + 260 + Math.sin(a) * (190 + i * 22);
    const y = 150 + Math.sin(state.time * 0.7 + i) * 12 + i * 3;
    const p = cam.project(x, y, z);
    if (p.z < 40 || p.z > 1600) continue;
    const s = Math.max(2.5, (4.2 / p.z) * cam.focal);
    const flap = Math.sin(state.time * 7 + i * 1.7) * s * 0.55;
    ctx.strokeStyle = 'rgba(28,48,66,0.8)';
    ctx.lineWidth = Math.max(1, s * 0.16);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - s, p.y + flap);
    ctx.quadraticCurveTo(p.x - s * 0.3, p.y - s * 0.25, p.x, p.y);
    ctx.quadraticCurveTo(p.x + s * 0.3, p.y - s * 0.25, p.x + s, p.y + flap);
    ctx.stroke();
  }
}

export function drawScene(ctx, W, H, state, world) {
  const cam = makeCamera(state, W, H);
  drawSky(ctx, W, H, state, cam);
  drawTerrain(ctx, W, H, state, cam);
  // Plane shadow on the ground below.
  const groundY = Math.max(terrainHeight(state.pos.x, state.pos.z), 0);
  const shadow = cam.project(state.pos.x, groundY + 0.8, state.pos.z);
  const agl = state.pos.y - groundY;
  if (shadow.z > 10 && agl < 260) {
    const rPx = Math.max(6, (26 / shadow.z) * cam.focal) * (1 + agl / 300);
    ctx.fillStyle = `rgba(10,32,44,${Math.max(0.05, 0.34 - agl / 700)})`;
    ctx.beginPath();
    ctx.ellipse(shadow.x, shadow.y, rPx, rPx * 0.34, -state.bank * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  drawRunway(ctx, state, cam);
  drawHouses(ctx, world, cam);
  drawTrees(ctx, world, cam);
  drawRings(ctx, world, state, cam, W, H);
  drawBirds(ctx, state, cam);
  drawClouds(ctx, world, state, cam, W, H);
  return cam;
}

// Screen-space guide arrow toward the current objective.
export function drawGuide(ctx, W, H, state, cam, target) {
  if (!target) return;
  const p = cam.project(target.x, target.y, target.z);
  const dist = Math.round(Math.hypot(
    target.x - state.pos.x, target.y - state.pos.y, target.z - state.pos.z));
  const onScreen = p.z > 0 && p.x > 70 && p.x < W - 70 && p.y > 90 && p.y < H - 190;
  ctx.save();
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  if (onScreen) {
    // Distance tag under the objective.
    const label = `${dist} m`;
    const w = ctx.measureText(label).width + 18;
    ctx.fillStyle = 'rgba(8,32,50,0.62)';
    ctx.beginPath(); ctx.roundRect(p.x - w / 2, p.y + 58, w, 24, 12); ctx.fill();
    ctx.fillStyle = '#c9ffef';
    ctx.fillText(label, p.x, p.y + 75);
  } else {
    // Clamp an arrow to the screen edge pointing the way.
    let dx = p.x - W / 2, dy = p.y - H / 2;
    if (p.z < 0) { dx = -dx; dy = Math.abs(dy) + 60; }
    const ang = Math.atan2(dy, dx);
    const ex = W / 2 + Math.cos(ang) * (W / 2 - 86);
    const ey = H / 2 + Math.sin(ang) * (H / 2 - 150);
    ctx.translate(ex, ey);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(61,255,200,0.92)';
    ctx.shadowColor = 'rgba(61,255,200,0.8)';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(20, 0); ctx.lineTo(-12, -13); ctx.lineTo(-5, 0); ctx.lineTo(-12, 13);
    ctx.closePath(); ctx.fill();
    ctx.rotate(-ang);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#eafff6';
    ctx.fillText(`${dist} m`, 0, 34);
  }
  ctx.restore();
}
