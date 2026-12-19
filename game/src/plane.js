// Aurora Rings — the little aurora-painted aeroplane, drawn in screen space
// for the chase camera: shaded fuselage, swept wings, glass canopy, spinning
// propeller blur, blinking navigation lights and an exhaust trail.

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

// Draw the aircraft centred at (cx, cy), `s` = half wingspan in pixels.
// bank/pitch tilt the whole airframe; time drives prop + lights.
export function drawPlane(ctx, cx, cy, s, bank, pitch, time, throttle) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bank * 0.92);
  const squash = 1 - Math.abs(pitch) * 0.18;
  ctx.scale(1, squash);
  const u = s / 100; // design units: wingspan = 200

  // Soft drop shadow glow under the airframe.
  const glow = ctx.createRadialGradient(0, 26 * u, 4, 0, 26 * u, 105 * u);
  glow.addColorStop(0, 'rgba(8,30,50,0.28)');
  glow.addColorStop(1, 'rgba(8,30,50,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(0, 26 * u, 105 * u, 30 * u, 0, 0, Math.PI * 2);
  ctx.fill();

  const cream = '#f6f1e3', teal = '#0e7c86', deep = '#0a4a5e', coral = '#ff6b4a';

  // Tailplane (behind fuselage).
  poly(ctx, [[-46 * u, 34 * u], [-8 * u, 26 * u], [8 * u, 26 * u], [46 * u, 34 * u],
             [40 * u, 42 * u], [-40 * u, 42 * u]], shade(teal, 0.82));
  // Vertical fin with aurora stripe.
  poly(ctx, [[-3 * u, 40 * u], [0, 6 * u], [7 * u, 4 * u], [9 * u, 40 * u]], shade(deep, 1.05));
  poly(ctx, [[-1 * u, 30 * u], [2 * u, 12 * u], [6 * u, 11 * u], [6 * u, 30 * u]], '#3dffc8');

  // Main wings, swept slightly back, with coral tips.
  const wing = (side) => {
    const grad = ctx.createLinearGradient(0, -6 * u, 0, 30 * u);
    grad.addColorStop(0, shade(cream, 1.04));
    grad.addColorStop(0.55, cream);
    grad.addColorStop(1, shade(cream, 0.78));
    poly(ctx, [
      [side * 10 * u, -8 * u], [side * 98 * u, 14 * u], [side * 100 * u, 22 * u],
      [side * 92 * u, 30 * u], [side * 12 * u, 22 * u],
    ], grad);
    poly(ctx, [
      [side * 80 * u, 9 * u], [side * 98 * u, 14 * u], [side * 100 * u, 22 * u],
      [side * 92 * u, 30 * u], [side * 78 * u, 25 * u],
    ], coral);
    // Aurora cheatline along the wing.
    ctx.strokeStyle = 'rgba(61,255,200,0.85)';
    ctx.lineWidth = 2.4 * u;
    ctx.beginPath();
    ctx.moveTo(side * 16 * u, 6 * u);
    ctx.quadraticCurveTo(side * 55 * u, 12 * u, side * 92 * u, 21 * u);
    ctx.stroke();
    // Aileron hinge line.
    ctx.strokeStyle = 'rgba(30,60,80,0.35)';
    ctx.lineWidth = 1.2 * u;
    ctx.beginPath();
    ctx.moveTo(side * 40 * u, 15 * u);
    ctx.lineTo(side * 90 * u, 26 * u);
    ctx.stroke();
  };
  wing(-1); wing(1);

  // Fuselage: a tapered body seen from behind-above.
  const body = ctx.createLinearGradient(-16 * u, 0, 16 * u, 0);
  body.addColorStop(0, shade(teal, 0.72));
  body.addColorStop(0.32, shade(teal, 1.18));
  body.addColorStop(0.55, '#17a2b0');
  body.addColorStop(1, shade(teal, 0.66));
  ctx.beginPath();
  ctx.moveTo(0, -52 * u);
  ctx.bezierCurveTo(13 * u, -48 * u, 17 * u, -26 * u, 15 * u, -2 * u);
  ctx.bezierCurveTo(13 * u, 22 * u, 8 * u, 40 * u, 0, 46 * u);
  ctx.bezierCurveTo(-8 * u, 40 * u, -13 * u, 22 * u, -15 * u, -2 * u);
  ctx.bezierCurveTo(-17 * u, -26 * u, -13 * u, -48 * u, 0, -52 * u);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(6,40,56,0.45)';
  ctx.lineWidth = 1.4 * u;
  ctx.stroke();

  // Cream belly stripe + registration dot row.
  ctx.beginPath();
  ctx.ellipse(0, 18 * u, 8.5 * u, 24 * u, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(246,241,227,0.9)';
  ctx.fill();

  // Glass canopy with a bright sky reflection and a pilot silhouette.
  const glass = ctx.createLinearGradient(-10 * u, -44 * u, 10 * u, -8 * u);
  glass.addColorStop(0, '#bfe9ff');
  glass.addColorStop(0.45, '#4d9fd6');
  glass.addColorStop(1, '#1c5d8f');
  ctx.beginPath();
  ctx.ellipse(0, -26 * u, 10.5 * u, 19 * u, 0, 0, Math.PI * 2);
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,250,255,0.75)';
  ctx.lineWidth = 1.6 * u;
  ctx.stroke();
  ctx.beginPath(); // pilot helmet
  ctx.ellipse(0, -18 * u, 5.2 * u, 6 * u, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#274b63';
  ctx.fill();
  ctx.beginPath(); // visor glint
  ctx.ellipse(-1.6 * u, -20 * u, 2.6 * u, 3.4 * u, -0.4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fill();
  ctx.beginPath(); // canopy highlight streak
  ctx.ellipse(-4.5 * u, -34 * u, 2.2 * u, 9 * u, 0.25, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fill();

  // Engine cowling + spinner.
  ctx.beginPath();
  ctx.ellipse(0, -50 * u, 9 * u, 7 * u, 0, 0, Math.PI * 2);
  ctx.fillStyle = shade(coral, 1.02);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -54 * u, 3.4 * u, 4.4 * u, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd166';
  ctx.fill();

  // Propeller blur disc: translucent ellipse + two sweeping blades.
  const propR = (34 + throttle * 10) * u;
  ctx.beginPath();
  ctx.ellipse(0, -53 * u, propR, propR * 0.30, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(220,238,248,0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,250,255,0.35)';
  ctx.lineWidth = 1.6 * u;
  ctx.stroke();
  const a = time * (26 + throttle * 30);
  ctx.strokeStyle = 'rgba(40,55,70,0.55)';
  ctx.lineWidth = 3.4 * u;
  ctx.lineCap = 'round';
  for (let k = 0; k < 2; k++) {
    const ang = a + k * Math.PI;
    ctx.beginPath();
    ctx.moveTo(0, -53 * u);
    ctx.lineTo(Math.cos(ang) * propR, -53 * u + Math.sin(ang) * propR * 0.30);
    ctx.stroke();
  }

  // Landing gear legs + wheel spats (visible on approach).
  for (const side of [-1, 1]) {
    ctx.strokeStyle = 'rgba(30,45,60,0.8)';
    ctx.lineWidth = 2.6 * u;
    ctx.beginPath();
    ctx.moveTo(side * 13 * u, 16 * u);
    ctx.lineTo(side * 19 * u, 34 * u);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(side * 19 * u, 37 * u, 4.6 * u, 6.4 * u, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#22303c';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(side * 19 * u, 37 * u, 2 * u, 2.8 * u, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#cfd8de';
    ctx.fill();
  }

  // Navigation lights: red left, green right, white tail strobe.
  const blink = (Math.sin(time * 6) > 0.55) ? 1 : 0.25;
  const lamp = (x, y, colour, r, alpha) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
    g.addColorStop(0, colour);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r * 4, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, Math.PI * 2); ctx.fill();
  };
  lamp(-99 * u, 18 * u, 'rgba(255,60,60,0.9)', 3.2 * u, 0.95);
  lamp(99 * u, 18 * u, 'rgba(60,255,140,0.9)', 3.2 * u, 0.95);
  lamp(0, 45 * u, 'rgba(255,255,255,0.95)', 3 * u, blink);

  ctx.restore();
}

// Exhaust / vapour trail particles, kept in screen space behind the plane.
export class Trail {
  constructor() { this.puffs = []; }
  emit(x, y, bank, throttle) {
    this.puffs.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y + 34 + Math.random() * 8,
      vx: Math.sin(bank) * 26 + (Math.random() - 0.5) * 12,
      vy: 90 + throttle * 70,
      r: 3 + Math.random() * 5,
      life: 1,
    });
    if (this.puffs.length > 90) this.puffs.shift();
  }
  step(dt) {
    for (const p of this.puffs) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.r += dt * 16; p.life -= dt * 1.5;
    }
    this.puffs = this.puffs.filter((p) => p.life > 0);
  }
  draw(ctx) {
    for (const p of this.puffs) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(240,248,252,${0.20 * p.life})`;
      ctx.fill();
    }
  }
}
