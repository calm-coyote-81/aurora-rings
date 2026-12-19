// Aurora Rings — game state, flight model and main loop.
// Chase-view dawn flight: thread eight aurora rings around the island,
// then land on the runway. Canvas 2D software 3D, no libraries, no assets.
import { WORLD, PLANE, RING_RADIUS } from './config.js';
import { buildWorld, terrainHeight, RUNWAY_Y } from './world.js';
import { drawScene, drawGuide } from './render.js';
import { drawPlane, Trail } from './plane.js';
import { drawHud, drawStart, drawEnd, drawPause } from './hud.js';
import { FlightAudio } from './audio.js';
import { Input } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const world = buildWorld();
const audio = new FlightAudio();
const trail = new Trail();

let W = 1280, H = 720;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function loadBest() {
  try { return Number(localStorage.getItem('aurora-rings-best')) || 0; }
  catch { return 0; }
}
function saveBest(value) {
  try { localStorage.setItem('aurora-rings-best', String(value)); } catch { /* private mode */ }
}

function freshState() {
  return {
    mode: 'start',           // start | fly | won | crashed
    paused: false,
    shot: null,
    pos: { x: 1120, y: 248, z: 820 },
    heading: -0.9,
    pitch: 0.02,
    bank: 0.16,
    speed: 104,              // knots
    vy: 0,                   // metres per second
    throttle: 0.62,
    boost: false,
    cameraMode: 0,
    ringsDone: 0,
    score: 0,
    elapsed: 0,
    accuracy: 0,
    accuracySum: 0,
    stars: 0,
    landingGrade: '',
    crashReason: '',
    message: null,
    flash: 0,
    time: 0,
    best: loadBest(),
  };
}
const state = freshState();

function say(text, sub = '', seconds = 2.1) {
  state.message = { text, sub, until: state.time + seconds };
}

function startFlight() {
  const best = state.best;
  Object.assign(state, freshState(), { best });
  state.mode = 'fly';
  // Airborne on the downwind leg, ring 1 ahead over the fields.
  state.pos = { x: WORLD.runway.x, y: 128, z: WORLD.runway.z + 210 };
  state.heading = 0;
  state.pitch = 0.03;
  state.bank = 0;
  state.speed = 102;
  state.throttle = 0.64;
  trail.puffs.length = 0;
  say('Ring 1 ahead', 'Thread the aurora rings, then land home');
  audio.ensure();
  audio.click();
}

function finishRun(won) {
  state.mode = won ? 'won' : 'crashed';
  if (state.score > state.best) {
    state.best = state.score;
    saveBest(state.best);
  }
}

function awardRing(ring, radial) {
  const accuracy = Math.max(0, 1 - radial / RING_RADIUS);
  state.accuracySum += accuracy;
  state.ringsDone += 1;
  state.accuracy = state.accuracySum / state.ringsDone;
  const centre = accuracy > 0.72;
  const points = 100 + Math.round(accuracy * 150) + (centre ? 50 : 0);
  state.score += points;
  state.flash = 0.55;
  audio.ringChime(centre);
  if (state.ringsDone >= world.rings.length) {
    say('All rings clear!', 'Bring her home — land on the runway', 3);
  } else if (centre) {
    say(`Ring ${ring.index + 1} — dead centre!`, `+${points} points`);
  } else {
    say(`Ring ${ring.index + 1} clear`, `+${points} points · accuracy ${Math.round(accuracy * 100)}%`);
  }
}

function checkRing(prev) {
  const ring = world.rings[state.ringsDone];
  if (!ring) return;
  const signed = (p) => (p.x - ring.x) * ring.nx + (p.y - ring.y) * ring.ny + (p.z - ring.z) * ring.nz;
  const before = signed(prev);
  const after = signed(state.pos);
  if (before === 0 || Math.sign(before) === Math.sign(after)) return;
  const t = before / (before - after);
  const hit = {
    x: prev.x + (state.pos.x - prev.x) * t,
    y: prev.y + (state.pos.y - prev.y) * t,
    z: prev.z + (state.pos.z - prev.z) * t,
  };
  const radial = Math.hypot(hit.x - ring.x, hit.y - ring.y, hit.z - ring.z);
  if (radial <= RING_RADIUS) awardRing(ring, radial);
  else if (radial <= RING_RADIUS * 2.1) say('So close!', 'Loop round and thread the ring', 1.6);
}

function checkGround() {
  const ground = terrainHeight(state.pos.x, state.pos.z);
  const floor = Math.max(ground, 0) + 3.2;
  if (state.pos.y > floor) return;
  const r = WORLD.runway;
  const onRunway = Math.abs(state.pos.x - r.x) < r.width / 2
    && Math.abs(state.pos.z - r.z) < r.length / 2;
  const headingError = Math.min(
    Math.abs(((state.heading % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)),
    Math.abs((((state.heading - Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)),
  );
  const gentle = state.pitch > -0.17 && state.speed < 128 && Math.abs(state.bank) < 0.4;
  if (onRunway && gentle && headingError < 0.38) {
    if (state.ringsDone < world.rings.length) {
      // A practice touchdown: bounce back into the circuit.
      state.pos.y = RUNWAY_Y + 26;
      state.pitch = 0.16;
      state.speed = Math.max(state.speed, 88);
      say('Nice touchdown — too soon!', `${world.rings.length - state.ringsDone} rings still to fly`, 2.6);
      return;
    }
    const centreBonus = Math.round(120 * (1 - Math.abs(state.pos.x - r.x) / (r.width / 2)));
    const softness = Math.round(180 * Math.max(0, 1 - Math.abs(state.pitch + 0.04) / 0.14));
    const timeBonus = Math.max(0, 700 - Math.round(state.elapsed * 2.4));
    state.score += 300 + centreBonus + softness + timeBonus;
    state.landingGrade = softness > 140 ? 'butter-smooth' : softness > 80 ? 'firm but tidy' : 'a bit of a thump';
    state.stars = state.score >= 2350 ? 3 : state.score >= 1750 ? 2 : 1;
    state.pos.y = RUNWAY_Y + 3.4;
    state.pitch = 0;
    state.bank = 0;
    audio.fanfare();
    finishRun(true);
    return;
  }
  state.crashReason = onRunway
    ? 'That arrival was too hard for the little aurora plane.'
    : ground < 1.2
      ? 'Splashdown in the harbour — the fish approve, the plane does not.'
      : 'The island terrain got in the way.';
  state.pos.y = floor;
  audio.thud();
  finishRun(false);
}

function stepFlight(dt) {
  const axes = input.axes();
  state.boost = axes.boost && state.throttle > 0.25;
  // Bank toward the commanded roll, springing back to level.
  const targetBank = axes.roll * PLANE.maxBank;
  state.bank += (targetBank - state.bank) * Math.min(1, dt * 3.4);
  // Pitch: direct control, gentle self-levelling, stall drops the nose.
  if (axes.pitch !== 0) state.pitch += axes.pitch * dt * 0.85;
  else state.pitch += (0 - state.pitch) * Math.min(1, dt * 0.55);
  if (state.speed < PLANE.minSpeed + 12) state.pitch -= dt * 0.5;
  state.pitch = Math.max(-PLANE.maxPitch, Math.min(PLANE.maxPitch, state.pitch));
  // Coordinated turn from bank.
  state.heading += Math.sin(state.bank) * PLANE.turnRate * (0.55 + state.speed / 150) * dt;
  // Throttle and airspeed energy model.
  state.throttle = Math.max(0, Math.min(1, state.throttle + axes.throttle * dt * 0.55));
  const targetSpeed = 36 + state.throttle * 128 + (state.boost ? 30 : 0) - state.pitch * 62;
  state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 0.5);
  state.speed = Math.max(24, Math.min(PLANE.maxSpeed + 24, state.speed));
  // Integrate position along the flight path.
  const prev = { ...state.pos };
  const ms = state.speed * 0.514;
  const cp = Math.cos(state.pitch);
  state.vy = Math.sin(state.pitch) * ms;
  state.pos.x += Math.sin(state.heading) * cp * ms * dt;
  state.pos.y += state.vy * dt;
  state.pos.z += -Math.cos(state.heading) * cp * ms * dt;
  // Soft world edge and ceiling.
  const dist = Math.hypot(state.pos.x, state.pos.z);
  if (dist > WORLD.bound) {
    const home = Math.atan2(-state.pos.x, state.pos.z);
    let diff = home - state.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    state.heading += diff * dt * 0.5;
    if (!state.message || state.time > state.message.until) {
      say('Open sea that way', 'Turn back toward Aurora Isle', 2);
    }
  }
  if (state.pos.y > 640) {
    state.pos.y = 640;
    state.pitch = Math.min(state.pitch, 0);
  }
  state.elapsed += dt;
  checkRing(prev);
  if (state.mode === 'fly') checkGround();
}

function stepStartBackdrop(dt) {
  if (state.shot) return; // staged screenshot pose stays composed
  // Slow scenic circuit of the island behind the title panel.
  const a = state.time * 0.045 + 0.7;
  state.pos.x = Math.cos(a) * 1280;
  state.pos.z = Math.sin(a) * 1280;
  state.pos.y = 250 + Math.sin(state.time * 0.3) * 26;
  state.heading = Math.atan2(-Math.sin(a), -Math.cos(a)) + Math.PI;
  state.bank = 0.2;
  state.pitch = 0.02;
}

const input = new Input(canvas, {
  onKey(key) {
    if (key === 'enter' || (key === ' ' && state.mode !== 'fly')) {
      if (state.mode === 'start' || state.mode === 'won' || state.mode === 'crashed') startFlight();
    } else if (key === 'p' && state.mode === 'fly') {
      state.paused = !state.paused;
    } else if (key === 'm') {
      audio.ensure();
      const muted = audio.toggleMute();
      say(muted ? 'Sound off' : 'Sound on', '', 1.2);
    } else if (key === 'c') {
      state.cameraMode = (state.cameraMode + 1) % 2;
      say(state.cameraMode ? 'Close camera' : 'Chase camera', '', 1.2);
    } else if (key === 'r' && state.mode !== 'start') {
      startFlight();
    }
  },
  onPointer() {
    audio.ensure();
    if (state.mode === 'start' || state.mode === 'won' || state.mode === 'crashed') startFlight();
  },
});

// Screenshot staging: ?shot=start|ring|bank|land
const shotName = new URLSearchParams(location.search).get('shot');
if (shotName && ['start', 'ring', 'bank', 'land'].includes(shotName)) {
  applyShot(state, world, shotName);
}

// Hooks for automated play-testing.
window.__aurora = {
  state,
  world,
  start: startFlight,
  debug: {
    // Fly the plane through the next ring centre.
    passNextRing() {
      const ring = world.rings[state.ringsDone];
      if (!ring) return false;
      const before = {
        x: ring.x - ring.nx * 30, y: ring.y - ring.ny * 30, z: ring.z - ring.nz * 30,
      };
      state.pos = {
        x: ring.x + ring.nx * 30, y: ring.y + ring.ny * 30, z: ring.z + ring.nz * 30,
      };
      state.heading = Math.atan2(ring.nx, -ring.nz);
      checkRing(before);
      return true;
    },
    // Set up a gentle final approach and touch down.
    landNow() {
      state.pos = { x: WORLD.runway.x, y: RUNWAY_Y + 3, z: WORLD.runway.z + 190 };
      state.heading = 0;
      state.pitch = -0.05;
      state.bank = 0;
      state.speed = 82;
      checkGround();
      return state.mode;
    },
    teleport(x, y, z, heading = 0) {
      state.pos = { x, y, z };
      state.heading = heading;
    },
  },
};

function planeScreenPos() {
  if (state.mode === 'start') return { x: W * 0.685, y: H * 0.50, s: Math.min(W, H) * 0.265 };
  if (state.cameraMode === 1) return { x: W / 2, y: H * 0.665, s: Math.min(W, H) * 0.17 };
  return { x: W / 2, y: H * 0.615, s: Math.min(W, H) * 0.285 };
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  state.flash = Math.max(0, state.flash - dt * 1.4);

  if (!state.paused) {
    if (state.mode === 'fly' && !state.shot) stepFlight(dt);
    else if (state.mode === 'start') stepStartBackdrop(dt);
    else if (state.mode === 'won') {
      // Roll out along the runway, slowing to a stop.
      state.speed = Math.max(0, state.speed - dt * 26);
      state.pos.z -= state.speed * 0.514 * dt;
      state.throttle = Math.max(0, state.throttle - dt * 0.4);
    }
  }
  audio.update(state);

  const cam = drawScene(ctx, W, H, state, world);

  // Guide arrow / distance tag toward the current objective.
  if (state.mode === 'fly') {
    const target = state.ringsDone < world.rings.length
      ? world.rings[state.ringsDone]
      : { x: WORLD.runway.x, y: RUNWAY_Y + 26, z: WORLD.runway.z + 180 };
    drawGuide(ctx, W, H, state, cam, target);
  }

  // Exhaust trail + the aircraft itself.
  const plane = planeScreenPos();
  if ((state.mode === 'fly' || state.mode === 'start') && !state.paused) {
    trail.emit(plane.x, plane.y + plane.s * 0.34, state.bank, state.throttle);
  }
  trail.step(dt);
  trail.draw(ctx);
  drawPlane(ctx, plane.x, plane.y, plane.s, state.bank, state.pitch, state.time, state.throttle);

  // Boost speed lines.
  if (state.boost && state.mode === 'fly') {
    ctx.strokeStyle = 'rgba(230,250,255,0.35)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + state.time * 2;
      const r0 = Math.min(W, H) * (0.34 + (i % 3) * 0.07);
      const r1 = r0 + 46 + (i % 4) * 16;
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * r0, H / 2 + Math.sin(a) * r0);
      ctx.lineTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1);
      ctx.stroke();
    }
  }

  // Ring-clear flash + gentle vignette.
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(61,255,200,${state.flash * 0.16})`;
    ctx.fillRect(0, 0, W, H);
  }
  const vignette = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.52, W / 2, H / 2, Math.max(W, H) * 0.78);
  vignette.addColorStop(0, 'rgba(4,18,34,0)');
  vignette.addColorStop(1, 'rgba(4,18,34,0.30)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  if (state.mode === 'start') drawStart(ctx, W, H, state);
  else {
    drawHud(ctx, W, H, state, world);
    if (state.mode === 'won') drawEnd(ctx, W, H, state, true);
    if (state.mode === 'crashed') drawEnd(ctx, W, H, state, false);
    if (state.paused) drawPause(ctx, W, H);
  }
}
requestAnimationFrame(frame);
