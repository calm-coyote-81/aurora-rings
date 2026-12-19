// Aurora Rings — shared tuning constants.
// World units are metres. Headings are radians, 0 = north (-Z), clockwise.
export const WORLD = {
  seaLevel: 0,
  bound: 2700,          // soft edge of the island world
  runway: { x: 650, z: 1050, length: 560, width: 48, heading: 0 },
  town: { x: 180, z: 620 },
};

export const PLANE = {
  minSpeed: 34,         // knots, below this the nose drops (stall)
  maxSpeed: 175,
  cruiseSpeed: 108,
  maxPitch: 0.62,
  maxBank: 1.05,
  turnRate: 0.85,       // rad/s at full bank
  climbFactor: 0.42,    // vertical speed per knot of pitch input
};

export const RING_RADIUS = 46;

// The eight aurora rings, flown in order, then home to the runway.
export const RINGS = [
  { x: 650, y: 165, z: 420 },
  { x: 210, y: 205, z: -30 },
  { x: -380, y: 245, z: -300 },
  { x: -980, y: 330, z: -720 },
  { x: -520, y: 285, z: -1280 },
  { x: 260, y: 235, z: -1120 },
  { x: 920, y: 195, z: -460 },
  { x: 980, y: 150, z: 330 },
];

export const PALETTE = {
  skyTop: '#2e6fd8',
  skyMid: '#7db9ec',
  skyHorizon: '#dff2fb',
  sun: '#fff3c4',
  seaDeep: '#14608f',
  seaShallow: '#2b93b8',
  sand: '#ecd9a0',
  grass: '#5da653',
  meadow: '#84c25e',
  forest: '#2f6b3c',
  rock: '#8a7f72',
  snow: '#f4f8fb',
  aurora: '#3dffc8',
  auroraHot: '#b6ffe9',
  amber: '#ffb347',
  ink: '#0b2239',
};
