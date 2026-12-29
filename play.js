// PLAYING: one run, in Endless or in a Journey level.

let game = null;

// ---------- Best score (stored in the browser) ----------
const anyTest = () => {
  const { unlockAll, coreWave, startAtFinish, onlyMechanic, onlySharp } = SETTINGS.test;
  return unlockAll || coreWave > 1 || startAtFinish || onlySharp || Boolean(onlyMechanic);
};
function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function save(key, value) {
  if (anyTest()) return; // a test run leaves saved results alone
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage is unavailable */ }
}
const BEST_KEY = 'orbit-endless-best';
let best = Number(load(BEST_KEY, 0)) || 0;

// ---------- Starting ----------
// level: a level from the settings, or null for Endless.
// first: the number of the planet to start from (more than 0 after a checkpoint).
function newGame(level = null, first = 0) {
  const road = roadOf(level, first), start = road.planets[0];
  if (!level) roads.delete(0); // Endless has a new road every time
  for (const p of road.planets) {
    p.capturedAt = p.leftAt = p.bornAt = null;
    if (p.hole) Object.assign(p.hole, { excite: 0, flash: 9 });
  }
  game = {
    level, road,
    last: road.last,     // the number of the last planet
    mode: 'orbit',       // orbit: circling a planet, fly: in flight, dead: game over, finish and done: level completed
    time: 0, spare: 0, deadAt: 0, was: null,
    score: 0, record: false, jumps: 0,
    planets: [start], current: start,
    orbit: startOrbit(start, Math.PI / 2, start.orbit, 1),
    ball: { x: start.x, y: start.y + start.orbit },
    trail: [], dust: [], pulse: null, popup: null, flash: -9,
    camera: 0, cameraSpeed: 0, line: null, finish: null,
    near: 0, hole: null, fall: null, shake: 0, // black holes
    news: null,          // "New in Atlas"
    losses: 0, ownsCheckpoint: false, waveSince: 0, choosing: false, // the final level, see core.js
  };
  buildAhead(road.planets.length > 4 ? 0 : 40); // the menu has probably prepared some of them already
  game.camera = cameraTarget();
  meetNext();
}

const cameraTarget = () => game.current.y - H * SETTINGS.planetAt;

// ---------- Planets ahead ----------
// Continues the road and takes the next planets from it. The one after the current is always ready
function buildAhead(milliseconds) {
  const g = game, { road, current } = g, visible = current.index + SETTINGS.planetsAhead;
  buildRoad(road, milliseconds, g.level ? road.last : visible + 4, current.index + 1);
  for (let i = g.planets[g.planets.length - 1].index + 1; i <= Math.min(visible, roadEnd(road)); i++) {
    const planet = road.planets[i - road.first];
    planet.bornAt = g.time || null;
    g.planets.push(planet);
  }
}

// Milliseconds of a frame for building. Nothing while the ball flies or lands, unless few planets are left
function timeToBuild() {
  const g = game, reserve = roadEnd(g.road) - g.current.index;
  if (reserve <= 1) return 10;
  if (reserve <= 3) return 3;
  return g.mode !== 'fly' && g.time - (g.current.capturedAt ?? -9) > 0.4 ? 4 : 0;
}

// ---------- Controls ----------
function tapGame() {
  const g = game;
  if (mustChoose()) return; // only the buttons work
  if (g.mode === 'orbit') {
    leaveOrbit(g);
    g.current.leftAt = g.time;
    g.mode = 'fly';
    // From the last planet every flight upwards reaches the finish line
    if (g.current.index >= g.last && g.ball.vy < 0) g.ball.home = true;
    stepGame();
  } else if (g.mode === 'dead') {
    restart();
  } else if (g.mode === 'finish') {
    completeLevel(); // skip the animation
  }
}

function restart() {
  if (game.level) startLevel(game.level);
  else newGame();
}

// ---------- Movement ----------
function updateGame(dt) {
  const g = game;
  const near = g.mode === 'fly' && g.ball.home && g.ball.y - finishY() < SETTINGS.finish.pullDistance;
  g.spare += dt * (near ? SETTINGS.finish.slowMotion : 1);
  while (g.spare >= STEP) {
    g.spare -= STEP;
    stepGame();
  }
  moveCamera(dt);
  while (g.trail.length && g.time - g.trail[0].t > SETTINGS.trailSeconds) g.trail.shift();
  g.planets = g.planets.filter(p => p === g.current || p.leftAt === null || g.time - p.leftAt < SETTINGS.fadeSeconds);
  if (g.mode === 'finish') updateFinish(dt);
  else if (g.mode === 'done') updateDawn(dt);
  updateHoles(dt);
  buildAhead(timeToBuild());
  if (g.mode === 'dead' && !g.level) buildRoad(roadOf(null), 3, 6); // the road of the next run
}

// The camera starts and stops softly, like a weight on a spring
function moveCamera(dt) {
  const g = game, target = cameraTarget(), k = SETTINGS.cameraSpeed;
  const far = g.camera - target, push = (g.cameraSpeed + k * far) * dt, calm = Math.exp(-k * dt);
  g.camera = target + (far + push) * calm;
  g.cameraSpeed = (g.cameraSpeed - k * push) * calm;
}

// The ball disturbs the black hole it flies past, and the picture trembles
function updateHoles(dt) {
  const g = game;
  g.near = 0;
  for (const p of g.planets) {
    if (!p.hole || (p.capturedAt ?? p.leftAt) !== null) continue;
    const near = g.mode === 'fly' ? nearHole(g.ball, p.hole) : 0;
    if (near > g.near) { g.near = near; g.hole = p.hole; }
    updateHole(p.hole, dt, g.fall && g.fall.hole === p.hole && g.fall.k < 1 ? 1 : near);
  }
  g.shake = Math.max(g.shake * Math.exp(-dt * 7), g.fall && g.fall.k === 1 ? 0 : holeShake(g.near, g.fall));
}

const isAhead = p => p.leftAt === null && p !== game.current;

function stepGame() {
  const g = game, b = g.ball;
  remember(g);
  g.time += STEP;
  if (g.mode === 'orbit') {
    const o = g.orbit, p = g.current;
    stepOrbit(o, p, STEP);
    b.x = p.x + Math.cos(o.angle) * o.dist;
    b.y = p.y + Math.sin(o.angle) * o.dist;
    if (o.ended) die(true); // the arc melted or the spiral ended before the tap
  } else if (g.mode === 'fly') {
    if (b.home) flyHome(b, STEP);
    else {
      const result = stepFlight(b, STEP, g.time, g.planets.filter(isAhead));
      if (result && result.caught) capture(result.caught);
      else if (result && result.by === 'blackhole') swallow(result.at.hole);
      else if (result) die(true);
    }
    if (g.level && g.mode === 'fly' && b.y <= finishY()) startFinish(b.x);
    else if (g.mode === 'fly' && !b.home && isOutside()) die(false);
  }
  if (g.fall && g.fall.k < 1) {
    if (stepFall(g.fall, b, STEP)) g.shake = 15;
    else g.trail.push({ x: b.x, y: b.y, t: g.time });
  }
  if (g.mode === 'orbit' || g.mode === 'fly') g.trail.push({ x: b.x, y: b.y, t: g.time });
}

function capture(p) {
  const g = game;
  g.orbit = catchBall(g.ball, p);
  const jump = Math.min(p.index - g.current.index, SETTINGS.points.length); // 1: the next planet, 2: flew over one...
  const points = SETTINGS.points[jump - 1], old = g.current.index;
  g.current = p;
  g.mode = 'orbit';
  g.score += points;
  g.jumps++;
  p.capturedAt = g.time;
  if (jump > 1) g.popup = { text: `+${points}`, jump, x: p.x, y: p.y - p.radius - 14, t: g.time };
  g.pulse = { planet: p, t: g.time };
  // Planets that were skipped fade out too
  for (const q of g.planets) if (q.index < p.index && q.leftAt === null) q.leftAt = g.time;
  meetNext();
  if (g.level === CORE) reachPlanet(p.index, old);
  else if (!g.level && g.score > best && !anyTest()) { best = g.score; g.record = true; save(BEST_KEY, best); }
}

function isOutside() {
  const { x, y } = game.ball, r = SETTINGS.ballRadius;
  // The camera may still be catching up, so its final position counts too:
  // a quick tap right after a catch must not count as leaving the screen
  const top = Math.min(game.camera, cameraTarget());
  const bottom = Math.max(game.camera, cameraTarget()) + H;
  return x < -r || x > W + r || y < top - r || y > bottom + r;
}

// dust = true: the ball crumbles into dust (it crashed or ran out of time)
function die(dust) {
  const g = game;
  g.mode = 'dead';
  g.deadAt = g.time;
  if (g.level === CORE) countLoss();
  if (!dust) return;
  g.dust = makeDust(g.ball);
}

const makeDust = ball => Array.from({ length: SETTINGS.dustParticles }, () => {
  const a = random(0, TAU), far = Math.sqrt(Math.random()) * SETTINGS.ballRadius;
  const speed = random(0.15, 1) * SETTINGS.dustSpeed;
  return {
    x: ball.x + Math.cos(a) * far, y: ball.y + Math.sin(a) * far,
    vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
    r: random(1.2, 3),
  };
});

// The black hole spins the ball around and swallows it. The result appears after that
function swallow(hole) {
  const g = game;
  die(false);
  g.fall = startFall(g.ball, hole);
  g.deadAt = g.time + SETTINGS.mechanics.blackhole.swallowSeconds + 0.35; // a moment for the flash
}

// ---------- Drawing ----------
function drawPulse(pulse, time) {
  if (!pulse) return;
  const k = Math.max(0, time - pulse.t) / 0.45, p = pulse.planet;
  if (k >= 1) return;
  ctx.globalAlpha = (1 - k) * 0.8;
  ctx.strokeStyle = p.color;
  ctx.lineWidth = 3 * (1 - k) + 0.5;
  circle(p.x, p.y, p.capture * (1 + k * 0.18));
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// White dust: the specks fly apart, slow down and fade
function drawDust(dust, seconds) {
  const k = seconds / SETTINGS.dustSeconds;
  if (!dust.length || k >= 1) return;
  const moved = (1 - (1 - k) ** 2) * SETTINGS.dustSeconds;
  ctx.fillStyle = '#fff';
  ctx.globalAlpha = 1 - k;
  for (const d of dust) {
    circle(d.x + d.vx * moved, d.y + d.vy * moved, d.r * (1 - k * 0.5));
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// "+2" or a bright "+3" that pops up for flying over planets
function drawPopup() {
  const { popup, time } = game;
  if (!popup) return;
  const big = popup.jump >= 3, k = (time - popup.t) / (big ? 1.3 : 0.9);
  if (k >= 1) return;
  const color = SETTINGS.popupColors[popup.jump - 1], y = popup.y - k * 26;
  ctx.globalAlpha = 1 - k * k;
  if (big) drawGlow(popup.x, y, 60, color, 0.6);
  text(popup.text, popup.x, y, big ? 52 * Math.min(1, 0.6 + k * 4) : 30, { weight: big ? 800 : 600, color });
  ctx.globalAlpha = 1;
}

// The dotted line of the future flight. It shows up when a black hole is on the way to the next planet
function drawHint(orbit, from, time, ahead, height) {
  if (!ahead.some(p => p.index === from.index + 1 && p.hole)) return;
  const { size, color, danger } = SETTINGS.mechanics.blackhole.hint;
  const path = [], end = fly(startFlight(orbit, from), time + STEP, from, ahead, height, path);
  ctx.fillStyle = end && end.crashed ? danger : color;
  path.forEach((point, i) => {
    ctx.globalAlpha = 0.95 - 0.35 * i / path.length;
    circle(point.x, point.y, size);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

function drawGame(clock) {
  const g = game, now = shownTime(g), ball = shownBall(g), orbit = shownOrbit(g);
  if (g.mode === 'done') return drawDawn(clock);
  const view = finishView(); // zoom and shake near the finish line
  drawStars(clock, g.camera, g.planets.filter(p => p.hole && (p.capturedAt ?? p.leftAt) === null)
    .map(p => ({ ...p.hole, y: p.hole.y - g.camera })));
  ctx.save();
  ctx.translate(view.shakeX, view.shakeY);
  if (!CALM) ctx.translate(Math.sin(clock * 71) * g.shake, Math.cos(clock * 83) * g.shake);
  ctx.translate(W / 2, view.y);
  ctx.scale(view.zoom, view.zoom);
  ctx.translate(-W / 2, -view.y);
  ctx.translate(0, -g.camera);
  for (const p of g.planets) {
    if (p.y < g.camera - 130) continue; // still above the screen
    const born = p.bornAt ? clamp((now - p.bornAt) / 0.3, 0, 1) : 1;
    const alpha = p.leftAt === null ? born : clamp(1 - (now - p.leftAt) / SETTINGS.fadeSeconds, 0, 1);
    drawPlanet(p, alpha, clock, now, p === g.current ? orbit : null);
    // Obstacles are in the way only until the ball reaches their planet
    const since = p.capturedAt ?? p.leftAt;
    const spaceAlpha = since === null ? born : clamp(1 - (now - since) / 0.3, 0, 1);
    if (spaceAlpha > 0) for (const m of p.spaceMechanics) m.drawSpace(p, spaceAlpha, now, clock);
  }
  drawPulse(g.pulse, now);
  if (g.mode === 'orbit') drawHint(orbit, g.current, now, g.planets.filter(isAhead), H);
  if (g.level) drawFinishLine(clock);
  drawTrail(g.trail, now, `hsl(${g.current.hue} 70% 78%)`);
  if (g.mode === 'orbit' || g.mode === 'fly' || (g.fall && g.fall.k < 1)) drawBall(ball.x, ball.y, g.near, g.fall ? g.fall.hole : g.hole, g.fall);
  drawPopup();
  ctx.restore();

  // Checkpoint: a short flash
  const flash = 1 - (g.time - g.flash) / SETTINGS.checkpointFlashSeconds;
  if (flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${flash * 0.5})`;
    ctx.fillRect(0, 0, W, H);
  }
  drawGameText();
  ctx.save();
  ctx.translate(0, -g.camera);
  drawDust(g.dust, g.time - g.deadAt); // last, on top of the darkening
  ctx.restore();
}

function drawGameText() {
  const g = game, { level } = g;
  if (g.mode === 'finish') return drawFinishLight();
  if (g.choosing) return drawCoreEntrance();
  if (g.mode === 'dead' && g.time >= g.deadAt) {
    // The screen darkens gradually to keep the dust visible. This does not delay a restart
    const k = clamp((g.time - g.deadAt) / SETTINGS.dustSeconds, 0, 1);
    ctx.fillStyle = `rgba(0,0,0,${g.dust.length || g.fall ? 0.78 * k * k : 0.78})`;
    ctx.fillRect(0, 0, W, H);
    const choice = mustChoose(), y = H * (choice ? 0.27 : 0.36);
    if (level) {
      text(levelProgress(), W / 2, y, 76, { weight: 200 });
      text(level.name, W / 2, y + 66, 20, { color: SOFT });
    } else {
      text(g.score, W / 2, y, 110, { weight: 200 });
      const note = SETTINGS.test.onlyMechanic ? 'Test mode: best score is not saved' : g.record ? 'New best!' : `Best score: ${best}`;
      text(note, W / 2, y + 82, 20, { color: g.record ? '#FFE27A' : SOFT });
    }
    if (level === CORE) drawWaveBar(y + 104, waveOf(g.current.index));
    if (choice) {
      // Late enough for a tap that was meant for the ball not to press anything
      if (g.time - g.deadAt < SETTINGS.screens.tapGuardSeconds) return;
      drawChoice(y + 180);
    } else text(level ? 'Tap to try again' : 'Tap to play again', W / 2, y + 140, 18);
    drawButton('Menu', W / 2, y + (choice ? 352 : 206), 130, 48, leaveGame);
    return;
  }
  // Slightly darken the top of the screen so distant planets don't hide the score
  const shade = ctx.createLinearGradient(0, 0, 0, 96);
  shade.addColorStop(0, 'rgba(0,0,0,.9)');
  shade.addColorStop(0.7, 'rgba(0,0,0,.72)');
  shade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, 96);
  if (level) {
    text(`Level ${levelNumber(level)}`, W / 2, 26, 15, { color: SOFT });
    text(levelProgress(), W / 2, 54, 32, { weight: 300 });
  } else {
    text(g.score, W / 2, 36, 44, { weight: 200 });
    text(SETTINGS.test.onlyMechanic ? 'Test mode' : `Best: ${best}`, W / 2, 68, 13, { color: SOFT });
  }
  if (level === CORE) {
    drawWaveBar(84, waveOf(g.current.index));
    drawWaveName();
  }
  drawBackButton(leaveGame);
  drawNews();
}

// "New in Atlas" for a few seconds
function drawNews() {
  const { news, time } = game;
  if (!news || time - news.t > 3.5) return;
  const color = SETTINGS.menu.atlasColor, t = time - news.t;
  ctx.globalAlpha = clamp(t * 3, 0, 1) * clamp((3.5 - t) * 2, 0, 1);
  drawPill(news.text, 99, 30, 15, color);
  ctx.globalAlpha = 1;
}
