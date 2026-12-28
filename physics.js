// PHYSICS: how the ball orbits and flies.
// The game and the fairness check both use these functions, so they always agree.

const WORLD_WIDTH = 400;   // playfield width in game units
const TAU = Math.PI * 2;   // full circle
const STEP = 1 / 120;      // the game moves in equal small steps, seconds

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
// A value between easy (hard = 0) and hard (hard = 1)
const blend = (range, hard) => range.easy + (range.hard - range.easy) * hard;

// ---------- Mechanics ----------
// Every file in the mechanics folder registers itself here. A mechanic can have:
//   name, about   the title and two lines for the Atlas
//   place   'arc': changes the arc the ball flies to
//           'orbit': changes how the ball moves after a catch
//           'space': something between the planets
//   shape(planet, hard)           before the planet is placed (its size)
//   setup(planet, hard, from, sharp)   after it is placed. sharp: the strongest version
//   orbit(state, planet, dt)      every step while the ball orbits
//   flight(ball, planet, dt, t)   every step of a flight, returns true if the ball is destroyed
//   drawArc / drawSpace           its look
// Endless uses everything registered here, so new mechanics get there automatically.
const MECHANICS = {};
function addMechanic(id, mechanic) {
  MECHANICS[id] = { id, ...mechanic, set: SETTINGS.mechanics[id] };
}
const isEnabled = id => Boolean(MECHANICS[id] && MECHANICS[id].set.enabled);
const canJoin = (id, others) => !others.includes(id)
  && !SETTINGS.neverTogether.some(pair => pair.includes(id) && others.some(o => pair.includes(o)));

// ---------- In orbit ----------

// The state of a ball that has just touched the arc of planet p
function startOrbit(p, angle, dist, dir) {
  return { angle, dist, dir, time: 0, turned: 0, leg: 0, legs: 0, speed: 1, target: p.orbit, warn: false, ended: false };
}

// One step in orbit. state.ended becomes true when the time on this planet is over
function stepOrbit(o, p, dt) {
  o.time += dt;
  o.speed = 1;
  o.target = p.orbit;
  for (const m of p.orbitMechanics) m.orbit(o, p, dt);
  const turn = TAU / p.period * o.speed * dt;
  o.angle += o.dir * turn;
  o.turned += turn;
  o.dist += (o.target - o.dist) * (1 - Math.exp(-dt * SETTINGS.landingSpeed)); // settle smoothly
}

// The ball leaves along the tangent: the way it was moving
function startFlight(o, p) {
  const cos = Math.cos(o.angle), sin = Math.sin(o.angle), speed = SETTINGS.flightSpeed;
  return {
    x: p.x + cos * o.dist, y: p.y + sin * o.dist,
    vx: -sin * o.dir * speed, vy: cos * o.dir * speed,
    inside: null, // the planet whose arc we entered through a hole
  };
}

// ---------- Between two steps ----------
// The game moves in equal steps, but a screen can show a picture at any moment, 60 to 144 times a second.
// So the picture is always built from the last two steps. Without this the ball would twitch.
// s is a scene with a ball: { time, spare, ball, orbit, current, trail, was }. spare: time not used by steps yet

// Call before every step
function remember(s) {
  const { angle, dist, turned, time } = s.orbit;
  s.was = { x: s.ball.x, y: s.ball.y, of: s.orbit, angle, dist, turned, time };
}

const shownTime = s => s.time - STEP + s.spare;

function shownBall(s) {
  const { was, ball } = s, k = s.spare / STEP;
  return was ? { x: was.x + (ball.x - was.x) * k, y: was.y + (ball.y - was.y) * k } : ball;
}

function shownOrbit(s) {
  const { was, orbit } = s, k = s.spare / STEP;
  if (!was || was.of !== orbit) return orbit;
  const shown = { ...orbit };
  for (const key of ['angle', 'dist', 'turned', 'time']) shown[key] = was[key] + (orbit[key] - was[key]) * k;
  return shown;
}

// The ball leaves its planet exactly from the place where the player sees it
function leaveOrbit(s) {
  s.orbit = shownOrbit(s);
  s.time = shownTime(s);
  s.spare = 0;
  s.ball = startFlight(s.orbit, s.current);
  while (s.trail.length && s.trail[s.trail.length - 1].t > s.time) s.trail.pop();
}

// ---------- In flight ----------

// Whether an angle falls into the hole of the arc at time t
function inGap(p, angle, t) {
  if (!p.gapSize) return false;
  const diff = angle - p.gapAngle - p.gapSpin * t;
  return Math.cos(diff) > Math.cos(p.gapSize / 2);
}

// One step of a flight. Returns null, or what happened: { caught: planet } or { crashed: true }
function stepFlight(b, dt, t, planets) {
  for (const p of planets) {
    for (const m of p.spaceMechanics) if (m.flight(b, p, dt, t)) return { crashed: true, by: m.id, at: p };
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  for (const p of planets) {
    const dx = b.x - p.x, dy = b.y - p.y, d2 = dx * dx + dy * dy;
    const within = d2 < p.capture * p.capture;
    if (within === (b.inside === p)) { // did not cross the arc line in this step
      if (within && d2 <= (p.radius + SETTINGS.crashGap) ** 2) return { crashed: true };
      continue;
    }
    // Crossed the line, from outside or from inside: the arc catches unless there is a hole
    if (!inGap(p, Math.atan2(dy, dx), t)) return { caught: p };
    b.inside = within ? p : null;
  }
  return null;
}

// After a catch the ball spins the way it was passing the center
function catchBall(b, p) {
  const dx = b.x - p.x, dy = b.y - p.y;
  return startOrbit(p, Math.atan2(dy, dx), Math.hypot(dx, dy), dx * b.vy - dy * b.vx >= 0 ? 1 : -1);
}

// Flies the whole way at once: returns the result, or null if the ball leaves the screen.
// path, if given, collects the points of the flight.
function fly(b, t, from, planets, height, path) {
  const top = from.y - height * SETTINGS.planetAt, bottom = top + height;
  for (let i = 0; i < 480; i++) {
    const result = stepFlight(b, STEP, t, planets);
    t += STEP;
    if (path && i % 3 === 0) path.push({ x: b.x, y: b.y });
    if (result) return result;
    if (b.x < 0 || b.x > WORLD_WIDTH || b.y < top || b.y > bottom) return null;
  }
  return null;
}

// ---------- Fairness ----------

// All the flights that can start from planet p during two parts of the wait (or until the time is over).
// They do not depend on the next planet, so they are remembered while the game looks for it.
function* orbitSamples(p, dir, entry, turned, length, timed) {
  const state = `${p.period} ${p.sharp}`, key = `${dir} ${entry} ${turned} ${length}`;
  if (!p.samples || p.samples.state !== state) p.samples = { state };
  if (p.samples[key]) return p.samples[key];
  const o = startOrbit(p, entry, p.capture, dir), parts = [[], []];
  o.turned = turned;
  for (let i = 1; !o.ended && (timed || o.turned < turned + 2 * length) && i < 2400; i++) {
    stepOrbit(o, p, STEP);
    if (i % 60 === 0) yield;
    if (i % 2) parts[timed || o.turned < turned + length ? 0 : 1].push({ ...startFlight(o, p), t: i * STEP });
  }
  return p.samples[key] = parts;
}

// How comfortable a jump is, up to 1. 1 means the right moment to tap lasts at least needMs
// and comes often enough, whichever way the ball spins and whenever it arrives.
// This is a generator: it pauses (yield) now and then so the game never freezes.
function* jumpComfort(from, to, needMs, others = []) {
  for (const id of to.mechanics) needMs *= MECHANICS[id].set.windowShare || 1; // some mechanics need more time to aim
  const planets = [to, ...others];
  const has = id => from.mechanics.includes(id);
  const timed = has('melt') || has('spiral');
  const moving = planets.some(p => p.gapSpin || p.rocks);
  const curved = planets.some(p => p.hole);

  // Where the ball may arrive. When time is very short, every side is checked
  const entries = from.sharp === 'spiral' ? [0, 1, 2, 3, 4, 5, 6, 7].map(i => Math.PI / 2 + i * TAU / 8)
    : timed || has('reverse') ? [Math.PI / 2 - 1.2, Math.PI / 2, Math.PI / 2 + 1.2] : [Math.PI / 2];
  // Moving obstacles are checked for arrivals at different moments. When time is limited, more of them
  const moments = !moving ? [0] : Array.from({ length: timed ? 10 : 4 }, (_, i) => i * (timed ? 1.37 : 7.3));
  // Below this even the slowest spin would not help, so there is no point in looking further
  const hopeless = from.period / SETTINGS.fairness.slowestOrbit;
  const often = moving ? SETTINGS.mechanics.asteroids.freeEveryTurns : has('reverse') ? 2 : 1.25;

  // Whether a tap at this moment leads to a catch. sample: the start of a flight and its time in orbit
  const leadsToCatch = (sample, moment) => {
    const b = { x: sample.x, y: sample.y, vx: sample.vx, vy: sample.vy, inside: null }, speed = SETTINGS.flightSpeed;
    // Skip flights that clearly go elsewhere: this makes the check many times faster
    const near = planets.some(p => {
      const dx = p.x - b.x, dy = p.y - b.y;
      const along = (dx * b.vx + dy * b.vy) / speed, miss = Math.abs(dx * b.vy - dy * b.vx) / speed;
      return along > 0 && miss < p.capture + (curved ? 230 : 0);
    });
    if (!near) return false;
    // The way to the first obstacle is a straight line, so jump right there
    let free = Infinity;
    for (const p of planets) {
      free = Math.min(free, Math.hypot(p.x - b.x, p.y - b.y) - p.capture);
      if (p.hole) free = Math.min(free, Math.hypot(p.hole.x - b.x, p.hole.y - b.y) - p.hole.pull);
      if (p.rocks) free = Math.min(free, Math.max(b.y - p.rocksBottom, p.rocksTop - b.y));
    }
    const skip = Math.max(0, Math.floor(free / (speed * STEP)) - 1);
    b.x += b.vx * STEP * skip;
    b.y += b.vy * STEP * skip;
    if (b.x < 0 || b.x > WORLD_WIDTH) return false;
    const result = fly(b, moment + sample.t + STEP * skip, from, planets, SETTINGS.fairness.screenHeight);
    return Boolean(result && result.caught);
  };

  // The longest row of good moments, up to enough. Looks at every stride-th moment first,
  // and only around a good one checks its neighbors
  const longestRow = function* (samples, enough, moment) {
    const stride = Math.max(1, Math.floor(enough * hopeless));
    let best = 0, checked = -1;
    for (let i = Math.min(stride, samples.length) - 1; i < samples.length; i += stride) {
      yield;
      if (!leadsToCatch(samples[i], moment)) { checked = i; continue; }
      let first = i, last = i;
      while (first - 1 > checked && last - first + 1 < enough && leadsToCatch(samples[first - 1], moment)) { first--; yield; }
      while (last + 1 < samples.length && last - first + 1 < enough && leadsToCatch(samples[last + 1], moment)) { last++; yield; }
      best = Math.max(best, last - first + 1);
      if (best >= enough) break;
      checked = last + 1;
      i = last + 1;
    }
    return best;
  };

  // Runs one arrival and returns the shortest "best moment" among equal parts of the wait
  const run = function* (dir, entry, moment, turned, share = 1) {
    const enough = Math.ceil(needMs * share / (STEP * 2000)), parts = moving && !timed ? 2 : 1;
    let worst = 1;
    for (let part = 0; part < parts && worst >= hopeless; part++) {
      const samples = (yield* orbitSamples(from, dir, entry, turned, often * TAU, timed))[part];
      worst = Math.min(worst, (yield* longestRow(samples, enough, moment)) / enough);
    }
    return worst;
  };

  let comfort = 1;
  for (const dir of [1, -1]) {
    for (const entry of entries) {
      for (const moment of moments) {
        comfort = Math.min(comfort, yield* run(dir, entry, moment, 0));
        if (comfort < hopeless) return comfort;
      }
    }
    // An accelerating arc must stay fair at its top speed too
    if (has('accelerate') && !timed) {
      comfort = Math.min(comfort, yield* run(dir, entries[0], 0, 8 * TAU, SETTINGS.fairness.fastShare));
    }
  }
  return comfort;
}
