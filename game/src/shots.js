// Aurora Rings — staged scenic states for screenshots (?shot=start|ring|bank|land).
// Each pose is hand-composed: aircraft in frame, terrain rich, the next ring
// or the runway ahead (offset a touch so the fuselage never hides it),
// instruments lit.

function headingToward(from, to) {
  return Math.atan2(to.x - from.x, -(to.z - from.z));
}

export function applyShot(state, world, name) {
  state.shot = name;
  state.cameraMode = 0;
  if (name === 'start') {
    // Over the south-east fields looking north-west: town below-left,
    // ring 1 ahead, snowy peaks on the horizon.
    state.mode = 'start';
    state.pos = { x: 830, y: 272, z: 720 };
    state.heading = headingToward(state.pos, { x: -650, z: -650 });
    state.pitch = 0.02;
    state.bank = 0.16;
    state.speed = 104;
    state.throttle = 0.62;
    state.ringsDone = 0;
    state.score = 0;
    state.elapsed = 0;
  } else if (name === 'ring') {
    // South of ring 1, harbour town to port, coast to starboard.
    const ring = world.rings[0];
    state.mode = 'fly';
    state.pos = { x: ring.x + 26, y: ring.y - 14, z: ring.z + 348 };
    state.heading = headingToward(state.pos, ring) + 0.038;
    state.pitch = 0.045;
    state.bank = 0.13;
    state.speed = 112;
    state.throttle = 0.66;
    state.ringsDone = 0;
    state.score = 0;
    state.elapsed = 24;
  } else if (name === 'bank') {
    // Banking left up the river valley toward ring 3, peaks beyond.
    const ring = world.rings[2];
    state.mode = 'fly';
    state.pos = { x: ring.x + 498, y: ring.y - 12, z: ring.z + 262 };
    state.heading = headingToward(state.pos, ring) - 0.13;
    state.pitch = 0.05;
    state.bank = -0.48;
    state.speed = 118;
    state.throttle = 0.74;
    state.ringsDone = 2;
    state.score = 472;
    state.elapsed = 71;
    state.accuracy = 0.84;
  } else if (name === 'land') {
    // Short final: approach lights and runway centred ahead-left.
    state.mode = 'fly';
    state.pos = { x: 672, y: 54, z: 1535 };
    state.heading = headingToward(state.pos, { x: 650, z: 1080 });
    state.pitch = -0.07;
    state.bank = 0.04;
    state.speed = 84;
    state.throttle = 0.34;
    state.ringsDone = 8;
    state.score = 1840;
    state.elapsed = 187;
    state.accuracy = 0.78;
  }
  state.vy = Math.sin(state.pitch) * state.speed * 0.514;
  state.message = null;
  return state;
}
