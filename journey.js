// JOURNEY: levels, checkpoints and the finish line.

const LEVELS = SETTINGS.journey.levels;
const levelNumber = level => LEVELS.indexOf(level) + 1;
const levelPlanets = level => level.waves ? level.waves.length * level.wavePlanets : level.planets.length;
const levelSeed = (level, first) => levelNumber(level) * 100 + first;
const levelColor = level => level.color
  || (level.mechanic && level.mechanic !== 'blackhole' ? SETTINGS.mechanics[level.mechanic].color : SETTINGS.normalColor);

// ---------- Progress (stored in the browser) ----------
const JOURNEY_KEY = 'orbit-journey';
// done: how many levels are completed. flawless: the final level without a single loss.
const journey = { done: 0, flawless: false, ...load(JOURNEY_KEY, {}) };
// The final level: the wave to continue from, and whether there were no losses so far
const coreState = { wave: 0, clean: true, ...journey.core };
let justUnlocked = false; // the map shows the new line and planet once

// ---------- Atlas: which mechanics the player has already met in Journey ----------
const ATLAS_KEY = 'orbit-atlas';
const met = new Set(load(ATLAS_KEY, []));
const levelMechanics = level => (level.planets || []).flatMap(name => name.replace('!', '').split('+'));
const isKnown = id => id === 'normal' || SETTINGS.test.unlockAll || met.has(id)
  || LEVELS.some((level, i) => i < journey.done && levelMechanics(level).includes(id));

// Called when the next planet is in sight. A new mechanic opens its page in the Atlas
function meetNext() {
  const next = game.level && game.planets.find(p => p.index === game.current.index + 1);
  if (!next) return;
  const fresh = next.mechanics.filter(id => !isKnown(id));
  if (!fresh.length) return;
  fresh.forEach(id => met.add(id));
  save(ATLAS_KEY, [...met]);
  game.news = { text: `New in Atlas: ${fresh.map(id => MECHANICS[id].name).join(', ')}`, t: game.time };
}

const isOpen = i => SETTINGS.test.unlockAll || i <= journey.done;

function saveJourney() {
  save(JOURNEY_KEY, { done: journey.done, flawless: journey.flawless, core: { ...coreState } });
}

// ---------- Playing a level ----------
// The planet to start from: more than 0 after a checkpoint
function levelStart(level) {
  const { test } = SETTINGS;
  let first = 0;
  if (level.waves) {
    if (test.coreWave > 1 && coreState.wave < test.coreWave - 1) {
      coreState.wave = Math.min(level.waves.length, test.coreWave) - 1;
      coreState.clean = false;
    }
    first = coreState.wave * level.wavePlanets;
  }
  return test.startAtFinish ? levelPlanets(level) : first;
}
const startLevel = level => newGame(level, levelStart(level));

// Builds a level while the player is still on another screen
const prepareLevel = (level, milliseconds) => buildRoad(roadOf(level, levelStart(level)), milliseconds, Infinity);

function startCoreOver() {
  coreState.wave = 0;
  coreState.clean = true;
  saveJourney();
  newGame(game.level, 0);
}

// Leaving in the middle of a wave counts as a loss for the Flawless mark
function quitLevel() {
  const { level, mode, current } = game;
  if (level.waves && (mode === 'orbit' || mode === 'fly') && current.index > coreState.wave * level.wavePlanets) failLevel();
}

const levelProgress = () => `${Math.min(game.current.index, game.last)}/${game.last}`;

// Called on every catch: in the final level each wave ends with a checkpoint
function reachPlanet(index, old) {
  const { level } = game;
  if (!level.waves) return;
  const wave = Math.floor(index / level.wavePlanets);
  if (wave > Math.floor(old / level.wavePlanets) && wave < level.waves.length) {
    coreState.wave = wave;
    game.flash = game.time;
    saveJourney();
  }
}

function failLevel() {
  if (!game.level.waves) return;
  coreState.clean = false;
  saveJourney();
}

// ---------- Finish line ----------

// The line stands above the last planet. Until that planet exists it is out of reach
function finishY() {
  const newest = game.planets[game.planets.length - 1];
  if (game.line === null && newest.index === game.last) game.line = newest.y - SETTINGS.finish.distance;
  return game.line ?? -Infinity;
}

// The flight from the last planet: the line gently pulls the ball in, the sides cannot stop it
function flyHome(b, dt) {
  const speed = SETTINGS.flightSpeed;
  b.vx *= Math.exp(-dt * 3);
  b.vy = -Math.sqrt(speed * speed - Math.min(b.vx * b.vx, speed * speed * 0.98));
  b.x = clamp(b.x + b.vx * dt, 14, W - 14);
  b.y += b.vy * dt;
}

function startFinish(x) {
  const g = game, isCore = Boolean(g.level.waves), set = SETTINGS.finish;
  const colors = isCore
    ? Object.values(SETTINGS.mechanics).map(m => m.color).filter(c => c !== SETTINGS.mechanics.asteroids.color)
    : ['#ffffff'];
  const count = isCore ? set.coreRays : set.rays;
  g.mode = 'finish';
  g.finish = {
    x, y: finishY(), t: 0, isCore,
    seconds: isCore ? set.coreSeconds : set.seconds,
    // Rays burst out one after another, up and to the sides
    rays: Array.from({ length: count }, (_, i) => ({
      x: clamp(x + random(-190, 190), 5, W - 5), angle: -TAU / 4 + random(-1.15, 1.15),
      width: random(0.03, 0.09), start: 0.14 + 0.42 * i / count, color: colors[i % colors.length],
    })),
  };
}

function updateFinish(dt) {
  game.finish.t += dt / game.finish.seconds;
  if (game.finish.t >= 1) completeLevel();
}

function completeLevel() {
  const g = game, i = LEVELS.indexOf(g.level);
  g.mode = 'done';
  g.finish.t = 1;
  if (g.level.waves) {
    g.finish.flawless = coreState.clean;
    if (coreState.clean) journey.flawless = true;
    coreState.wave = 0; // the next visit starts from the beginning
    coreState.clean = true;
  }
  if (i === journey.done) {
    journey.done++;
    justUnlocked = journey.done < LEVELS.length;
  }
  saveJourney();
}

// Zoom and shake. Everywhere else the picture stands still
function finishView() {
  const g = game, view = { zoom: 1, y: H / 2, shakeX: 0, shakeY: 0 }, set = SETTINGS.finish;
  if (!g.level) return view;
  const line = finishY();
  view.y = clamp(line - g.camera, 0, H);
  if (g.mode === 'fly' && g.ball.home) {
    const k = clamp(1 - (g.ball.y - line) / (set.pullDistance * 1.6), 0, 1);
    view.zoom = 1 + (set.zoom - 1) * k;
  } else if (g.finish) {
    const { t, isCore } = g.finish;
    view.zoom = 1 + (set.zoom - 1) * (1 - clamp((t - 0.7) / 0.3, 0, 1));
    const force = (isCore ? set.coreShake : set.shake) * clamp((t - 0.12) * 12, 0, 1) * clamp((0.68 - t) * 4, 0, 1);
    view.shakeX = Math.sin(t * 190) * force;
    view.shakeY = Math.cos(t * 157) * force;
  }
  return view;
}

function drawFinishLine(clock) {
  const g = game, y = finishY();
  if (y === -Infinity || y < g.camera - 60) return;
  const f = g.finish, pulse = 0.75 + 0.25 * Math.sin(clock * 3);
  // Soft white light behind the line
  const light = ctx.createLinearGradient(0, y - 170, 0, y);
  light.addColorStop(0, 'rgba(255,255,255,0)');
  light.addColorStop(1, `rgba(255,255,255,${0.2 * pulse})`);
  ctx.fillStyle = light;
  ctx.fillRect(-60, y - 170, W + 120, 170);
  // The line and its glow
  const glow = ctx.createLinearGradient(0, y - 16, 0, y + 16);
  glow.addColorStop(0, 'rgba(255,255,255,0)');
  glow.addColorStop(0.5, `rgba(255,255,255,${0.55 * pulse})`);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-60, y - 16, W + 120, 32);
  ctx.fillStyle = '#fff';
  ctx.fillRect(-60, y - 1, W + 120, 2);
  if (!f) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // A wave of light runs along the line both ways
  const run = f.t / 0.3;
  if (run < 1.3) {
    for (const side of [1, -1]) {
      drawGlow(f.x + side * run * W, y, 70, '#ffffff', clamp(1.3 - run, 0, 1));
    }
    drawGlow(f.x, y, 60 + 80 * run, '#ffffff', clamp(1 - run, 0, 1));
  }
  // Rays
  for (const ray of f.rays) {
    const k = (f.t - ray.start) / 0.14;
    if (k <= 0) continue;
    const length = 900 * Math.min(1, k), fade = clamp((0.95 - f.t) * 6, 0, 1) * (0.55 + 0.25 * Math.sin(clock * 9 + ray.x));
    const beam = ctx.createLinearGradient(ray.x, y, ray.x + Math.cos(ray.angle) * length, y + Math.sin(ray.angle) * length);
    beam.addColorStop(0, ray.color);
    beam.addColorStop(1, ray.color + '00');
    ctx.globalAlpha = fade * 0.7;
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(ray.x, y);
    for (const side of [-1, 1]) {
      const a = ray.angle + side * ray.width;
      ctx.lineTo(ray.x + Math.cos(a) * length, y + Math.sin(a) * length);
    }
    ctx.fill();
  }
  ctx.restore();
}

function drawFinishScreen() {
  const g = game, f = g.finish, done = g.mode === 'done';
  // Light softly fills the screen and goes out
  const white = done ? 0 : clamp((f.t - 0.5) / 0.25, 0, 1) * clamp((1 - f.t) / 0.15, 0, 1);
  const dark = done ? 0.8 : clamp((f.t - 0.8) / 0.2, 0, 1) * 0.8;
  ctx.fillStyle = `rgba(0,0,0,${dark})`;
  ctx.fillRect(0, 0, W, H);
  if (white > 0) {
    ctx.fillStyle = `rgba(255,255,255,${white * 0.92})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (!done) return;
  const y = H * 0.34;
  drawGlow(W / 2, y, 190, levelColor(g.level), 0.25);
  text('Level complete', W / 2, y, 42, { weight: 300 });
  text(g.level.name, W / 2, y + 44, 20, { color: SOFT });
  text(f.flawless ? 'Flawless!' : `Points: ${g.score}`, W / 2, y + 76, 18, { color: f.flawless ? '#FFE27A' : SOFT });
  drawButton('Next', W / 2, y + 148, 180, 54, () => MAP.openAfter(g.level), true);
  drawButton('Menu', W / 2, y + 214, 180, 54, () => showScreen(MENU));
}
