// Aurora Rings — deterministic procedural island.
// A seeded value-noise heightfield sculpted into an island with a mountain
// spine in the north-west, a river running to the south-east coast, patchwork
// fields on the lowland, a harbour town and a flat airfield shelf.
import { WORLD, RINGS } from './config.js';

// --- seeded random -----------------------------------------------------------
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix, iz) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function smooth(t) { return t * t * (3 - 2 * t); }

export function valueNoise(x, z, scale) {
  const gx = x / scale, gz = z / scale;
  const ix = Math.floor(gx), iz = Math.floor(gz);
  const fx = smooth(gx - ix), fz = smooth(gz - iz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

function fbm(x, z) {
  return valueNoise(x, z, 900) * 0.55
       + valueNoise(x + 5000, z - 3000, 420) * 0.28
       + valueNoise(x - 9000, z + 7000, 190) * 0.17;
}

function gauss(x, z, cx, cz, radius) {
  const dx = x - cx, dz = z - cz;
  return Math.exp(-(dx * dx + dz * dz) / (radius * radius));
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function lerp(a, b, t) { return a + (b - a) * t; }

// The river: a lazy S-curve from the mountains to the south-east sea.
export function riverDistance(x, z) {
  // centreline x as a function of z
  const cx = -700 + (z + 1100) * 0.52 + Math.sin(z * 0.0016) * 260;
  return Math.abs(x - cx);
}

const RUNWAY = WORLD.runway;
export const RUNWAY_Y = 14;

export function terrainHeight(x, z) {
  // Island dome, falling away into the sea on every side.
  const d = Math.hypot(x * 0.92, z) / 2350;
  let h = 150 * Math.max(0, 1 - d * d) - 26;
  // Rolling hills.
  h += (fbm(x, z) - 0.45) * 130 * clamp(1 - d, 0, 1);
  // Mountain spine, north-west.
  h += 330 * gauss(x, z, -1050, -950, 780);
  h += 240 * gauss(x, z, -620, -1420, 620);
  h += 190 * gauss(x, z, -1500, -350, 560);
  h += 120 * gauss(x, z, 350, -1500, 700);
  // Gentle eastern headland.
  h += 70 * gauss(x, z, 1250, -250, 650);
  // Carve the river valley (only where land is above the sea).
  const rd = riverDistance(x, z);
  if (h > 2 && rd < 190) {
    const t = smooth(clamp(rd / 190, 0, 1));
    h = lerp(Math.min(h, 3), h, t);
  }
  // Flatten the town shelf and the airfield shelf.
  const townT = smooth(clamp((Math.hypot(x - WORLD.town.x, z - WORLD.town.z) - 190) / 260, 0, 1));
  h = lerp(16, h, townT);
  const rx = Math.abs(x - RUNWAY.x), rz = Math.abs(z - RUNWAY.z);
  const airT = smooth(clamp((Math.max(rx - 130, rz - 380)) / 300, 0, 1));
  h = lerp(RUNWAY_Y, h, airT);
  return h;
}

export function isWater(x, z) { return terrainHeight(x, z) < 1.2; }

// --- scenery placement -------------------------------------------------------
function scatter(count, seed, accept) {
  const rand = mulberry32(seed);
  const out = [];
  let guard = count * 40;
  while (out.length < count && guard-- > 0) {
    const x = (rand() * 2 - 1) * 2300;
    const z = (rand() * 2 - 1) * 2300;
    const item = accept(x, z, rand);
    if (item) out.push(item);
  }
  return out;
}

export function buildWorld() {
  const trees = scatter(900, 1234567, (x, z, rand) => {
    const h = terrainHeight(x, z);
    if (h < 6 || h > 210) return null;
    if (riverDistance(x, z) < 55) return null;
    if (Math.abs(x - RUNWAY.x) < 120 && Math.abs(z - RUNWAY.z) < 420) return null;
    if (Math.hypot(x - WORLD.town.x, z - WORLD.town.z) < 210) return null;
    // Forest clumps: denser where the noise says woodland.
    if (valueNoise(x + 20000, z, 520) < 0.42 && rand() < 0.75) return null;
    return { x, z, y: h, s: 0.75 + rand() * 0.9, tone: rand() };
  });

  // Town: little houses on a loose street grid with coloured roofs.
  const rand = mulberry32(987654);
  const houses = [];
  const roofTones = ['#c4533a', '#a8402f', '#d97742', '#7a4a63', '#546e8a', '#b85c38'];
  const wallTones = ['#f3e6cf', '#eed9b8', '#f7efe0', '#e8cfae', '#dfe6ea'];
  for (let gx = -6; gx <= 6; gx++) {
    for (let gz = -5; gz <= 5; gz++) {
      if (rand() < 0.24) continue;
      const x = WORLD.town.x + gx * 44 + (rand() - 0.5) * 16;
      const z = WORLD.town.z + gz * 44 + (rand() - 0.5) * 16;
      if (Math.hypot(x - WORLD.town.x, z - WORLD.town.z) > 252) continue;
      if (riverDistance(x, z) < 70) continue;
      houses.push({
        x, z, y: terrainHeight(x, z),
        w: 15 + rand() * 9, d: 13 + rand() * 8, h: 9 + rand() * 10,
        rot: (rand() - 0.5) * 0.5 + (rand() < 0.5 ? 0 : Math.PI / 2),
        roof: roofTones[Math.floor(rand() * roofTones.length)],
        wall: wallTones[Math.floor(rand() * wallTones.length)],
      });
    }
  }
  // A lighthouse on the south-east point and a church tower in town.
  const lighthouse = { x: 1180, z: 1180, y: Math.max(terrainHeight(1180, 1180), 4) };
  const tower = { x: WORLD.town.x + 20, z: WORLD.town.z - 30, y: terrainHeight(WORLD.town.x + 20, WORLD.town.z - 30) };

  // Clouds drift slowly east; seeded so screenshots are reproducible.
  const clouds = scatter(70, 24680, (x, z, r) => ({
    x, z, y: 330 + r() * 190, s: 90 + r() * 170, puffs: 4 + Math.floor(r() * 4), seed: r() * 100,
  }));
  // A few hand-placed clouds so the scenic views always have company.
  clouds.push(
    { x: 350, z: 60, y: 360, s: 190, puffs: 6, seed: 3 },
    { x: -350, z: -650, y: 430, s: 230, puffs: 7, seed: 7 },
    { x: 900, z: 700, y: 330, s: 160, puffs: 5, seed: 11 },
    { x: -1150, z: -350, y: 470, s: 260, puffs: 7, seed: 13 },
    { x: 150, z: 1450, y: 300, s: 150, puffs: 5, seed: 17 },
  );

  // Ring orientations: each ring faces along the course direction.
  const rings = RINGS.map((r, i) => {
    const prev = i === 0 ? { x: RUNWAY.x, y: 90, z: RUNWAY.z + 520 } : RINGS[i - 1];
    const next = i === RINGS.length - 1 ? { x: RUNWAY.x, y: 80, z: RUNWAY.z + 650 } : RINGS[i + 1];
    let nx = next.x - prev.x, ny = (next.y - prev.y) * 0.35, nz = next.z - prev.z;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    return { ...r, nx, ny, nz, index: i };
  });

  return { trees, houses, clouds, lighthouse, tower, rings };
}

// Colour of a terrain quad from its height, slope and field patchwork.
export function terrainColour(x, z, h, slope) {
  if (h < 1.2) return null; // sea handles itself
  if (h < 5) return [236, 217, 160];                       // sand
  if (h > 265) return [244, 248, 251];                     // snow
  if (h > 215) return slope > 0.55 ? [128, 118, 108] : [226, 233, 238];
  if (slope > 0.85) return [138, 127, 114];                // bare rock
  if (slope > 0.5) return [112, 116, 92];                  // scree / scrub
  // Patchwork fields on the gentle lowland.
  if (h < 78) {
    const fx = Math.floor((x + 4000) / 150), fz = Math.floor((z + 4000) / 150);
    const pick = hash2(fx * 3 + 11, fz * 5 - 7);
    if (pick < 0.3) return [132, 194, 94];                 // meadow
    if (pick < 0.52) return [93, 166, 83];                 // pasture
    if (pick < 0.68) return [214, 190, 96];                // wheat
    if (pick < 0.82) return [168, 205, 105];               // young crop
    return [76, 143, 74];                                  // deep green
  }
  const wood = valueNoise(x + 20000, z, 520);
  if (wood > 0.55) return [47, 107, 60];                   // forest
  return [88, 152, 82];                                    // grass upland
}
