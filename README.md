# calm-coyote-81/aurora-rings
[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/calm-coyote-81/aurora-rings/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/calm-coyote-81/aurora-rings/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**Aurora Rings** is a dawn-patrol flight game over Aurora Isle, a procedurally
generated island rendered with a hand-written software 3D engine on a plain
2D canvas — no libraries, no assets, no network. Aurora ribbons ripple over a
harbour town with lit windows and a church spire, a river winds from
snow-capped peaks to a sparkling coast, patchwork fields roll past below, and
eight glowing rings hang in the morning sky waiting to be threaded.

Fly the little aurora-painted aeroplane — glass canopy, spinning propeller,
blinking navigation lights, vapour trail and all — through all eight rings in
sequence, then grease the landing on the home runway. Centre hits earn bonus
points, a butter-smooth touchdown earns more, and the clock is always ticking.
The cockpit is fully lit: artificial horizon, altimeter, airspeed, compass
card, vertical-speed gauge and throttle bar, plus a live minimap, objective
banner and guide arrow. Engine hum, wind rush, ring chimes and a landing
fanfare are all synthesized live with WebAudio.

## Run it

```sh
node serve.ts          # then open the printed local address, port 8080
node serve.ts --port 8099
```

Or simply open `game/index.html` in a desktop browser — everything runs
offline from static files. Node 22+ is only needed for the tiny server and
for `main.ts`, which assembles the submission bundle.

## How to play

- **← →** or **A / D** — bank and turn (or steer with the mouse)
- **↑ ↓** — pitch (mouse up/down works too)
- **W / S** — throttle up / down
- **Space** — boost
- **C** — chase / close camera · **P** — pause · **M** — mute · **R** — restart
- Touch: hold the left/right edges to bank, top/bottom to pitch, centre to boost

Thread rings 1–8 in order (the next one glows with a beacon of aurora light),
watch your airspeed — too slow and she stalls — then line up on the runway,
keep the descent gentle, and touch down between the lights. Three stars await
a fast, accurate, smooth flight.

## Donate

[Donate with Solana Pay](solana:DQM8neQdx1rnCTsjQDJEj2gNrXjYoewkcVdvptoqm3c3) or send directly to `DQM8neQdx1rnCTsjQDJEj2gNrXjYoewkcVdvptoqm3c3` (SOL/USDT welcome).

<sub>Entered on [make.fun](https://make.fun/?ref={referral_code}&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
