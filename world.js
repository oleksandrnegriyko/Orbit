// PLANET FACTORY: creates planets and makes sure each one can be reached.

const EDGE = 8;            // margin between a capture zone and the screen edge
const PATTERNS = ['stripes', 'craters', 'dots', 'ring', 'swirl', 'plain'];

// ---------- Randomness ----------
// Journey levels use a fixed seed, so a level always looks the same. Endless is truly random.
let dice = Math.random;
const rand = (min, max) => min + dice() * (max - min);
const between = range => rand(range.min, range.max);
const pick = list => list[Math.floor(dice() * list.length)];

function seededDice(seed) {
  let a = seed * 2654435761 >>> 0;
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let r = Math.imul(a ^ a >>> 15, 1 | a);
    r = r + Math.imul(r ^ r >>> 7, 61 | r) ^ r;
    return ((r ^ r >>> 14) >>> 0) / 4294967296;
  };
}

// ---------- Creating a planet ----------
// plan: { mechanics: [{ id, hard, sharp }], orbitSeconds, distance: { min, max }, tapWindowMs }

function makePlanet(index, plan, from) {
  const ids = plan.mechanics.map(m => m.id);
  const p = {
    index, mechanics: ids, tapWindowMs: plan.tapWindowMs,
    sharp: (plan.mechanics.find(m => m.sharp) || { id: '' }).id, // which mechanic is in its sharp version
    radius: between({ ...SETTINGS.planetRadius, ...(ids.includes('narrow') && { min: SETTINGS.narrowRadiusMin }) }),
    arcGap: SETTINGS.arcGap,
    period: plan.orbitSeconds,
    gapSize: 0, gapAngle: 0, gapSpin: 0,   // the hole in the arc
    room: 10,                              // free space needed before this planet
    x: WORLD_WIDTH / 2, y: 0,
    color: arcColor(ids),
    hue: rand(0, 360), pattern: pick(PATTERNS), tilt: rand(-0.7, 0.7),
    // Random spots for craters and dots (as a share of the radius)
    spots: Array.from({ length: 9 }, () => {
      const a = rand(0, TAU), r = Math.sqrt(dice()) * 0.85;
      return { x: Math.cos(a) * r, y: Math.sin(a) * r, r: rand(0.09, 0.24) };
    }),
    capturedAt: null, // when the ball was caught
    leftAt: null,     // when the ball left or flew over (the planet fades after that)
  };
  const each = action => {
    for (const { id, hard, sharp } of plan.mechanics) if (MECHANICS[id][action]) MECHANICS[id][action](p, hard, from, sharp);
  };
  each('shape');
  p.capture = p.radius + p.arcGap;
  p.orbit = p.radius + Math.min(SETTINGS.orbitGap, p.arcGap * 0.9);

  if (from) {
    // Capture zones of neighboring planets must not overlap
    const dist = Math.max(between(p.farther || plan.distance), from.capture + p.capture + p.room);
    // The sideways shift is random, but the whole capture zone stays on screen
    p.x = rand(
      Math.max(EDGE + p.capture, from.x - dist * 0.75),
      Math.min(WORLD_WIDTH - EDGE - p.capture, from.x + dist * 0.75));
    p.y = from.y - Math.sqrt(dist * dist - (p.x - from.x) ** 2); // the y axis points down, so higher = minus
  }
  each('setup');
  p.orbitMechanics = ids.map(id => MECHANICS[id]).filter(m => m.orbit);
  p.spaceMechanics = ids.map(id => MECHANICS[id]).filter(m => m.flight);
  return p;
}

// The most dangerous complication gives the arc its color
function arcColor(ids) {
  const main = ids.map(id => MECHANICS[id]).filter(m => m.place !== 'space').sort((a, b) => b.set.danger - a.set.danger)[0];
  return main ? main.set.color : SETTINGS.normalColor;
}

const firstPlanet = (index = 0) => makePlanet(index, { mechanics: [], orbitSeconds: 2.2, tapWindowMs: 170 });

// Creates the planet that follows from. before is the planet preceding from, if there is one.
// A generator, like jumpComfort: long work is split into small pieces.
function* nextPlanet(before, from, plan) {
  const rules = SETTINGS.fairness;
  plan = { ...plan, mechanics: [...plan.mechanics] };
  for (let round = 0; ; round++) {
    let best = null, comfort = 0;
    // Try different random versions until a fair one comes up
    for (let i = 0; i < rules.attempts && comfort < 1; i++) {
      const p = makePlanet(from.index + 1, plan, from);
      if (p.rejected) continue; // a mechanic found no room for itself
      const c = yield* jumpComfort(from, p, plan.tapWindowMs);
      if (c <= comfort) continue;
      // The new planet must not get in the way of the previous jump
      const inTheWay = before && (p.gapSize || p.spaceMechanics.length);
      if (inTheWay && (yield* jumpComfort(before, from, before.nextWindowMs, [p])) < 0.95) continue;
      best = p;
      comfort = c;
    }
    // Almost fair: slow the spin down a little
    for (let i = 0; best && comfort < 1 && i < 3; i++) {
      const slower = from.period * Math.max(1.05, 1.03 / comfort);
      if (slower > rules.slowestOrbit) break;
      from.period = slower;
      comfort = yield* jumpComfort(from, best, plan.tapWindowMs);
    }
    if (best && comfort >= 1) {
      if (before) before.samples = null; // not needed any more
      from.nextWindowMs = plan.tapWindowMs;
      return best;
    }
    // Levels keep what was planned as long as possible: other random versions, a bit less time to tap
    if (plan.keep && round < rules.levelRounds) {
      plan.tapWindowMs = Math.max(rules.leastWindowMs, plan.tapWindowMs * 0.85);
      continue;
    }
    // Still too hard: make this jump simpler and try again
    const extra = plan.mechanics.findLastIndex(m => MECHANICS[m.id].place !== 'orbit');
    if (from.sharp && round > 0 && from.capturedAt === null) {
      MECHANICS[from.sharp].setup(from, 0.5, null, false); // the sharp version becomes a normal one
      from.sharp = '';
    } else if (extra >= 0) plan.mechanics.splice(extra, 1);
    else {
      plan.distance = SETTINGS.journey.parts[0].distance;
      plan.tapWindowMs *= 0.9;
      from.period = Math.min(rules.slowestOrbit, from.period * 1.1);
    }
  }
}

// ---------- Which complications a planet gets ----------

const known = ids => ids.filter(isEnabled);
// At most one of the mechanics becomes sharp
function withStrength(ids, hard, sharpChance) {
  const strong = ids.filter(id => MECHANICS[id].set.sharp);
  const sharp = strong.length && dice() < sharpChance ? pick(strong) : '';
  return ids.map(id => ({ id, hard: hard(), sharp: id === sharp }));
}

// Endless: any mix at any moment. Complications are counted per jump: some sit on the planet
// the ball leaves (orbit), others on the planet it flies to (arc and space).
function endlessPlan(from) {
  const set = SETTINGS.endless, only = SETTINGS.test.onlyMechanic;
  const all = known(Object.keys(MECHANICS)).filter(id => !only || id === only);
  const arriving = from.nextArrivals || []; // chosen earlier for the jump that leads here

  // Choose the complications of the jump that will start from this planet
  let left = weighted(set.complications);
  if (only) left = 1;
  const mine = [], arrivals = [];
  while (left-- > 0) {
    const options = all.filter(id => canJoin(id, [...mine, ...arrivals])
      && (MECHANICS[id].place !== 'orbit' || (canJoin(id, arriving)
        && [...arriving, ...mine].filter(o => MECHANICS[o].place !== 'space').length < set.maxPerArc)));
    if (!options.length) break;
    const id = pick(options);
    (MECHANICS[id].place === 'orbit' ? mine : arrivals).push(id);
  }
  return {
    mechanics: withStrength([...arriving, ...mine], dice, SETTINGS.test.onlySharp ? 1 : set.sharpChance),
    arrivals,
    orbitSeconds: between(set.orbitSeconds), distance: set.distance, tapWindowMs: set.tapWindowMs,
  };
}

function weighted(weights) {
  let roll = dice() * weights.reduce((a, b) => a + b, 0);
  return weights.findIndex(w => (roll -= w) < 0);
}

// Journey: the settings say what each planet of a level has
function journeyPlan(level, index) {
  if (level.waves) return wavePlan(level, index);
  const part = SETTINGS.journey.parts.find(p => index <= p.until) || SETTINGS.journey.parts.at(-1);
  return { ...part, mechanics: planned(level.planets[index - 1], part.hard, SETTINGS.journey.bothHard), keep: true };
}

// The final level: every wave gets harder from its first planet to the last
function wavePlan(level, index) {
  const i = (index - 1) % level.wavePlanets, wave = level.waves[Math.floor((index - 1) / level.wavePlanets)];
  const along = range => range.first + (range.last - range.first) * i / (level.wavePlanets - 1);
  return {
    mechanics: planned(wave.planets[i], clamp(wave.hard + level.rhythm[i], 0, 1), level.bothHard),
    orbitSeconds: along(level.orbitSeconds), tapWindowMs: along(level.tapWindowMs), distance: level.distance, keep: true,
  };
}

// 'gap+melt!' turns into a list of mechanics
function planned(planet, hard, bothHard) {
  const names = planet.split('+');
  return names.map(name => ({ id: name.replace('!', ''), hard: hard * (names.length > 1 ? bothHard : 1), sharp: name.endsWith('!') }))
    .filter(m => isEnabled(m.id)); // 'normal' is not a mechanic, so it gives a plain arc
}

// ---------- The road: planets in the order the ball meets them ----------
// Finding a fair planet takes time, so a road is built in small pieces, ahead of the ball and in calm moments.
// A Journey level always looks the same, so it is built once and then used again.
const roads = new Map();

// level: a level from the settings, or null for Endless. first: the number of the planet it starts from
function roadOf(level, first = 0) {
  const seed = level ? levelSeed(level, first) : 0;
  if (!roads.has(seed)) {
    dice = level ? seededDice(seed + 50) : Math.random; // the first planet of a level is always the same too
    const start = firstPlanet(first);
    dice = Math.random;
    roads.set(seed, {
      level, first, last: level ? levelPlanets(level) : Infinity,
      planets: [start], dice: level ? seededDice(seed) : Math.random, builder: null,
    });
  }
  return roads.get(seed);
}
const roadEnd = road => road.planets[road.planets.length - 1].index;

function* buildOne(road) {
  const { level, planets } = road, from = planets[planets.length - 1], index = from.index + 1;
  // Each wave of the final level has its own fixed dice
  if (level && level.waves && index % level.wavePlanets === 1) dice = seededDice(levelSeed(level, from.index));
  const plan = level ? journeyPlan(level, index) : endlessPlan(from);
  const planet = yield* nextPlanet(planets[planets.length - 2], from, plan);
  planet.nextArrivals = plan.arrivals;
  planets.push(planet);
}

// Works for the given time, until planet number upTo is ready. atLeast: this one cannot wait
function buildRoad(road, milliseconds, upTo, atLeast = 0) {
  const end = Math.min(upTo, road.last), until = performance.now() + milliseconds;
  dice = road.dice;
  while (roadEnd(road) < end && (roadEnd(road) < atLeast || performance.now() < until)) {
    road.builder ??= buildOne(road);
    if (road.builder.next().done) road.builder = null;
  }
  road.dice = dice;
  dice = Math.random;
}
