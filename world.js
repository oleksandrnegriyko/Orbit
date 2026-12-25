// PLANET FACTORY: creates random planets and makes sure each one can be reached.

const WORLD_WIDTH = 400;   // playfield width in game units
const EDGE = 8;            // margin between a capture zone and the screen edge
const TAU = Math.PI * 2;   // full circle
const PATTERNS = ['stripes', 'craters', 'dots', 'ring', 'swirl', 'plain'];
const ARC_TYPES = ['narrow', 'gap', 'melt'];

const random = (min, max) => min + Math.random() * (max - min);
const between = range => random(range.min, range.max);
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const mix = (range, t) => range.from + (range.to - range.from) * t;

// How far difficulty has grown at this score: 0 = just started, 1 = maximum.
// start is the score where the growth begins (each arc type has its own).
const progress = (score, start = 0) => clamp((score - start) / (SETTINGS.maxScore - start), 0, 1);

// ---------- Flight geometry ----------

// Angles used to test jumps: every half degree. Computed once for speed
const ANGLES = Array.from({ length: 720 }, (_, i) => ({ cos: Math.cos(i / 720 * TAU), sin: Math.sin(i / 720 * TAU) }));

// Whether an angle falls into the gap of the arc
function inGap(p, angle) {
  if (!p.gapSize) return false;
  const diff = Math.atan2(Math.sin(angle - p.gapAngle), Math.cos(angle - p.gapAngle));
  return Math.abs(diff) < p.gapSize / 2;
}

const isCrash = (p, distance) => distance <= p.radius + SETTINGS.crashGap;

// Where a straight flight crosses the arc line. null = it misses.
// Both the game and the fairness check use this calculation, so they always agree.
function crossArc(p, x, y, vx, vy) {
  const dx = p.x - x, dy = p.y - y;
  const along = dx * vx + dy * vy;             // distance to the point closest to the center
  const miss = Math.abs(dx * vy - dy * vx);    // how far from the center the ball will pass
  if (miss >= p.capture) return null;
  const half = Math.sqrt(p.capture ** 2 - miss ** 2);
  const angleAt = way => Math.atan2(y + vy * way - p.y, x + vx * way - p.x);
  const at = along - half;
  return {
    along, miss, at,
    angle: angleAt(at),               // where it flies in
    exitAngle: angleAt(along + half), // where it would fly out on the other side
  };
}

// What happens when flying straight from (x, y) (vx, vy is a unit direction).
// Returns the first planet in the list that catches the ball or that it crashes into.
function traceFlight(x, y, vx, vy, planets) {
  let first = null;
  for (const p of planets) {
    const cross = crossArc(p, x, y, vx, vy);
    if (!cross || cross.along <= 0 || (first && first.at < cross.at)) continue;
    if (!inGap(p, cross.angle)) first = { planet: p, at: cross.at, caught: true };
    // Flew in through the gap: it either crashes into the planet or is caught by the far side of the arc
    else if (isCrash(p, cross.miss)) first = { planet: p, at: cross.at, caught: false };
    else if (!inGap(p, cross.exitAngle)) first = { planet: p, at: cross.at, caught: true };
  }
  return first;
}

// For how many milliseconds in a row per turn a tap leads to a catch.
// Checks both spin directions and takes the worse one.
function tapWindowMs(from, targets) {
  const steps = ANGLES.length;
  let worst = Infinity;
  for (const dir of [1, -1]) {
    const good = [];
    for (const { cos, sin } of ANGLES) {
      const hit = traceFlight(from.x + cos * from.orbit, from.y + sin * from.orbit, -sin * dir, cos * dir, targets);
      good.push(Boolean(hit && hit.caught));
    }
    // Go around twice so the window is not cut where 360 degrees meets 0
    let run = 0, longest = 0;
    for (let i = 0; i < steps * 2; i++) {
      run = good[i % steps] ? run + 1 : 0;
      longest = Math.max(longest, run);
    }
    worst = Math.min(worst, longest);
  }
  return worst / steps * from.period * 1000;
}

// How dangerous the gap is: from 0 (can't be entered) to 1 (risky enough, see gapRisk).
// Checks both spin directions: we don't know in advance which way the ball will spin.
function gapRisk(from, p) {
  const need = SETTINGS.gapRisk;
  let risk = 1;
    for (const dir of [1, -1]) {
    let all = 0, enter = 0, crash = 0;
    for (const { cos, sin } of ANGLES) {
      const cross = crossArc(p, from.x + cos * from.orbit, from.y + sin * from.orbit, -sin * dir, cos * dir);
      if (!cross || cross.along <= 0) continue;
      all++;
      if (!inGap(p, cross.angle)) continue;
      enter++;
      if (isCrash(p, cross.miss)) crash++;
    }
    risk = Math.min(risk, enter / all / need.enter, crash / all / need.crash);
  }
  return risk;
}

// ---------- What the next planet will be ----------

// Generator memory for one game: which types have appeared and how many hard planets are left in the wave
const newWave = () => ({ seen: new Set(), hardLeft: Math.round(between(SETTINGS.hardInWave)) });

const pick = list => list[Math.floor(Math.random() * list.length)];

function planPlanet(score, wave) {
  const plan = { score, types: [], easy: true, debut: false, far: false };
  const open = ARC_TYPES.filter(t => score >= SETTINGS.unlock[t]);
  if (!open.length) return plan;                 // start of the game: normal arcs only
  if (wave.hardLeft === 0) {                     // the wave is over: an easy planet
    wave.hardLeft = Math.round(between(SETTINGS.hardInWave));
    return plan;
  }
  wave.hardLeft--;
  plan.easy = false;

  // Introduce new types first, starting with the most recent one
  const unseen = open.filter(t => !wave.seen.has(t)).sort((a, b) => SETTINGS.unlock[b] - SETTINGS.unlock[a]);
  if (unseen.length) {
    plan.debut = true;
    plan.types = [unseen[0]];
    wave.seen.add(unseen[0]);
    return plan;
  }

  plan.types = [pick(open)];
  if (score >= SETTINGS.unlock.double && Math.random() < SETTINGS.doubleChance) {
    plan.types.push(pick(open.filter(t => t !== plan.types[0])));
  }
  plan.far = Math.random() < (score >= SETTINGS.unlock.far ? SETTINGS.farChance.after : SETTINGS.farChance.before);
  return plan;
}

// ---------- Creating a planet ----------

function makePlanet(index, plan, from) {
  // A new type is first shown in its easiest form
  const grown = type => plan.debut ? 0 : progress(plan.score, SETTINGS.unlock[type]);
  const has = type => plan.types.includes(type);
  const { max } = SETTINGS.planetRadius;
  const min = has('narrow') ? SETTINGS.narrowRadiusMin : SETTINGS.planetRadius.min;

  const radius = plan.debut ? max : random(min, max);
  const arcGap = SETTINGS.arcGap * (has('narrow') ? mix(SETTINGS.narrowShare, grown('narrow')) : 1);
  const capture = radius + arcGap;

  let x = WORLD_WIDTH / 2, y = 0;
  if (from) {
    // Capture zones of neighboring planets must not overlap
    const wanted = between(plan.far ? SETTINGS.farDistance : SETTINGS.distance);
    const dist = Math.max(wanted, from.capture + capture + 10);
    // The sideways shift is random, but the whole capture zone stays on screen
    x = random(
      Math.max(EDGE + capture, from.x - dist * 0.75),
      Math.min(WORLD_WIDTH - EDGE - capture, from.x + dist * 0.75));
    y = from.y - Math.sqrt(dist * dist - (x - from.x) ** 2); // the y axis points down, so higher = minus
  }

  // Easy planets spin at the starting speed, hard ones speed up with the score
  const speed = 1 + SETTINGS.speedUp * (plan.easy && plan.score >= SETTINGS.unlock.narrow ? 0 : progress(plan.score));
  const period = plan.debut ? SETTINGS.debutOrbitSeconds
    : SETTINGS.orbitSeconds / speed * (from ? 1 + random(0, SETTINGS.speedRandomness) : 1);

  // The gap faces the previous planet (usually the bottom), but with a random turn
  const gapSize = has('gap') ? mix(SETTINGS.gapDegrees, grown('gap')) * TAU / 360 : 0;
  // The further the gap turns sideways, the more often the ball flies back out of it, hence the limit.
  // Narrow arcs have no limit: otherwise they would be almost impossible to hit
  const degree = TAU / 360;
  const wide = gapSize / 2 + SETTINGS.gapTurn * degree;
  const turn = has('narrow') ? wide : Math.min(wide, SETTINGS.gapEdgeMax * degree - gapSize / 2);
  const gapAngle = from ? Math.atan2(from.y - y, from.x - x) + random(-turn, turn) : 0;

  return {
    index, x, y, radius, capture, period, gapSize, gapAngle,
    types: plan.types, easy: plan.easy, debut: plan.debut, score: plan.score,
    orbit: radius + Math.min(SETTINGS.orbitGap, arcGap * 0.9),
    meltWanted: has('melt') ? mix(SETTINGS.meltSeconds, grown('melt')) : 0,
    needMs: plan.easy ? SETTINGS.tapWindowMs.easy : mix(SETTINGS.tapWindowMs.hard, progress(plan.score, SETTINGS.unlock.narrow)),
    hue: random(0, 360),
    pattern: pick(PATTERNS),
    tilt: random(-0.7, 0.7),
    // Random spots for craters and dots (as a share of the radius)
    spots: Array.from({ length: 9 }, () => {
      const a = random(0, TAU), r = Math.sqrt(Math.random()) * 0.85;
      return { x: Math.cos(a) * r, y: Math.sin(a) * r, r: random(0.09, 0.24) };
    }),
    capturedAt: null, // when the ball was caught (melting is timed from here)
    leftAt: null,     // when the ball left or flew over (the planet fades after that)
    entered: false,   // the ball flew in through the gap
    passed: false,    // and flew back out through the gap too
  };
}

// How many seconds the arc takes to melt. Uses the final spin speed,
// so there is always time for meltMinTurns turns.
const meltTime = p => p.meltWanted && Math.max(p.meltWanted, p.period * SETTINGS.meltMinTurns);

const firstPlanet = () => makePlanet(0, { score: 0, types: [], easy: true });

// Creates the planet that follows from. before is the planet preceding from (if it still exists).
function nextPlanet(before, from, score, wave) {
  const plan = planPlanet(score, wave);
  let best = null, bestShare = 0, bestValue = 0;
  // Try different random versions until a fair one comes up
  for (let i = 0; i < 30 && bestValue < 1; i++) {
    const p = makePlanet(from.index + 1, plan, from);
    const share = tapWindowMs(from, [p]) / p.needMs;
    // The more the spin would have to slow down, the worse the rating (hence the square).
    // The less risk in the gap, the worse the rating: such a planet is used only if there is nothing better
    const value = Math.min(share, 1) ** 2 * (p.gapSize ? 0.5 + 0.5 * gapRisk(from, p) : 1);
    if (value <= bestValue) continue;
    // The new planet must not get in the way of the previous jump (only a gap can do that)
    if (before && p.gapSize && tapWindowMs(before, [from, p]) < before.windowNeed) continue;
    best = p;
    bestShare = share;
    bestValue = value;
  }
  // Fallback if the new planet always got in the way: a normal arc without a gap never does
  if (!best) {
    best = makePlanet(from.index + 1, { ...plan, types: [], easy: true, far: false }, from);
    bestShare = tapWindowMs(from, [best]) / best.needMs;
  }
  // Reachability guarantee: if there is still too little time to tap, slow the spin down
  if (bestShare < 1) from.period /= bestShare;
  from.windowNeed = Math.min(best.needMs, tapWindowMs(from, [best])) - 0.001;
  return best;
}
