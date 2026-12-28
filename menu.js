// MAIN MENU: choose between Journey and Endless. Also the ball that flies between planets on menus.

// ---------- A ball that marks the chosen planet ----------
// Used by the main menu and by the map. spot(id) returns { x, y, r }: where to circle.
function createPicker(spot, chosen) {
  return { spot, chosen, angle: 0, from: null, flown: 1, quiet: 0, trail: [], x: 0, y: 0, time: 0 };
}

// Tap on a planet: fly to it, or launch it if the ball is already there.
// After a flight taps are ignored for a moment, so a double tap never launches anything.
function pickPlanet(picker, id, launch) {
  if (picker.flown < 1 || picker.quiet > 0) return;
  if (id === picker.chosen) return launch(id);
  flyPicker(picker, id);
}

function flyPicker(picker, id) {
  picker.from = { x: picker.x, y: picker.y, angle: picker.angle };
  picker.chosen = id;
  picker.flown = 0;
}

function updatePicker(picker, dt) {
  const set = SETTINGS.menu, spot = picker.spot(picker.chosen);
  picker.time += dt;
  picker.quiet = Math.max(0, picker.quiet - dt);
  if (picker.flown < 1) {
    picker.flown = Math.min(1, picker.flown + dt / set.flightSeconds);
    const k = picker.flown, smooth = k * k * (3 - 2 * k), f = picker.from;
    // Leave along the orbit, land on the orbit of the other planet
    const land = Math.atan2(f.y - spot.y, f.x - spot.x);
    const end = { x: spot.x + Math.cos(land) * spot.r, y: spot.y + Math.sin(land) * spot.r };
    const reach = Math.hypot(end.x - f.x, end.y - f.y) * 0.4;
    const bend = { x: f.x - Math.sin(f.angle) * reach, y: f.y + Math.cos(f.angle) * reach };
    picker.x = (1 - smooth) ** 2 * f.x + 2 * (1 - smooth) * smooth * bend.x + smooth ** 2 * end.x;
    picker.y = (1 - smooth) ** 2 * f.y + 2 * (1 - smooth) * smooth * bend.y + smooth ** 2 * end.y;
    if (picker.flown === 1) {
      picker.angle = land;
      picker.quiet = set.tapGuardSeconds;
    }
  } else {
    picker.angle += TAU / set.orbitSeconds * dt;
    picker.x = spot.x + Math.cos(picker.angle) * spot.r;
    picker.y = spot.y + Math.sin(picker.angle) * spot.r;
  }
  picker.trail.push({ x: picker.x, y: picker.y, t: picker.time });
  while (picker.time - picker.trail[0].t > SETTINGS.trailSeconds) picker.trail.shift();
}

function drawPicker(picker, color) {
  drawTrail(picker.trail, picker.time, color);
  drawBall(picker.x, picker.y);
}

// Under the chosen planet
function drawTapToPlay(picker, x, y, clock, label) {
  if (picker.flown < 1) return;
  ctx.globalAlpha = 0.65 + 0.35 * Math.sin(clock * 3.2);
  text(label, x, y, 15);
  ctx.globalAlpha = 1;
}

// ---------- Quiet life in the background ----------
// Small planets, some with a moon (its speed)
const spots = [{ x: 0.3, y: -0.3, r: 0.22 }, { x: -0.4, y: 0.2, r: 0.28 }, { x: 0.25, y: 0.5, r: 0.18 }];
const far = [
  { x: 0.86, y: 0.285, radius: 12, hue: 262, color: '#b08cff', pattern: 'ring', tilt: -0.35, moon: 0 },
  { x: 0.09, y: 0.565, radius: 9, hue: 326, color: '#ff5cae', pattern: 'swirl', tilt: 0.5, moon: 1.7 },
  { x: 0.88, y: 0.83, radius: 14, hue: 192, color: '#45d4ff', pattern: 'stripes', tilt: 0.4, moon: -1.1 },
  { x: 0.56, y: 0.93, radius: 7, hue: 350, color: '#ff7d8f', pattern: 'craters', tilt: 0, moon: 0 },
  { x: 0.1, y: 0.25, radius: 6, hue: 50, color: '#ffd45c', pattern: 'plain', tilt: 0, moon: 2.3 },
].map(p => ({ ...p, spots }));

// Big events come one at a time with pauses, so the sky stays calm. seconds: how long each one lasts
const EVENTS = {
  ufo: { seconds: 8, draw: drawUfo },
  comet: { seconds: 3.6, draw: drawComet },
  satellite: { seconds: 9, draw: drawSatellite },
  constellation: { seconds: 7, draw: drawConstellation },
};
const sky = { falling: null, fallingIn: random(1, 3), event: null, pause: random(1, 3), queue: [] };

function startEvent(id) {
  sky.event = { id, t: 0, seed: Math.random(), side: Math.random() < 0.5 ? -1 : 1, planet: far[Math.floor(Math.random() * 3)], scared: false };
}

function updateSky(dt) {
  const set = SETTINGS.menu;
  sky.fallingIn -= dt;
  if (sky.fallingIn <= 0) {
    sky.falling = { x: random(60, W + 60), y: random(-20, H * 0.45), t: 0 };
    sky.fallingIn = random(set.fallingStarEvery.min, set.fallingStarEvery.max);
  }
  if (sky.falling && (sky.falling.t += dt / 0.9) >= 1) sky.falling = null;

  const e = sky.event;
  if (e) {
    e.t += e.scared ? dt * 2.6 : dt;
    if (e.t < EVENTS[e.id].seconds) return;
    sky.event = null;
    sky.pause = random(set.eventPause.min, set.eventPause.max);
  } else if ((sky.pause -= dt) <= 0) {
    // Every event comes once before any of them repeats
    if (!sky.queue.length) sky.queue = Object.keys(EVENTS).sort(() => Math.random() - 0.5);
    startEvent(sky.queue.pop());
  }
}

// A tap on a landed saucer scares it away
function scareUfo(x, y) {
  const e = sky.event;
  if (!e || e.id !== 'ufo' || e.t < 2.4 || e.t > 5.6) return false;
  if (Math.hypot(x - e.planet.x * W, y - e.planet.y * H + e.planet.radius) > 34) return false;
  e.t = Math.max(e.t, 5.15);
  return e.scared = true;
}

function drawSky(clock) {
  // Faint colored clouds
  drawGlow(W * 0.85 + Math.sin(clock * 0.05) * 30, H * 0.3, 300, '#3b2a8c', 0.28);
  drawGlow(W * 0.1, H * 0.8 + Math.cos(clock * 0.06) * 30, 300, '#0c5a66', 0.28);
  drawStars(clock, 0);
  if (sky.falling) {
    const { x, y, t } = sky.falling, head = { x: x - t * 210, y: y + t * 130 };
    const tail = ctx.createLinearGradient(head.x, head.y, head.x + 62, head.y - 38);
    tail.addColorStop(0, 'rgba(255,255,255,.9)');
    tail.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = Math.sin(t * Math.PI) * 0.7;
    ctx.strokeStyle = tail;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(head.x, head.y);
    ctx.lineTo(head.x + 62, head.y - 38);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  const e = sky.event, behind = e && e.id === 'constellation';
  if (behind) drawConstellation(e, clock);
  for (const p of far) drawFarPlanet(p, clock);
  if (e && !behind) EVENTS[e.id].draw(e, clock);
  ctx.globalAlpha = 1;
}

function drawFarPlanet(p, clock) {
  const r = p.radius, a = clock * p.moon * 0.6, x = Math.cos(a) * r * 2.1, y = Math.sin(a) * r * 0.7;
  const moon = front => {
    if (!p.moon || y >= 0 !== front) return;
    drawGlow(x, y, 5, '#ffffff', 0.5);
    ctx.fillStyle = '#e8ecf6';
    circle(x, y, 1.7);
    ctx.fill();
  };
  ctx.save();
  ctx.globalAlpha = 0.8;
  ctx.translate(p.x * W, p.y * H);
  drawGlow(0, 0, r * 3.4, p.color, 0.75);
  moon(false);
  drawBody(p, p.color);
  moon(true);
  ctx.restore();
}

function drawComet({ t, seed }) {
  const k = t / EVENTS.comet.seconds, x = W + 120 - k * (W + 330), y = H * (0.2 + seed * 0.35) + k * 150;
  const tail = ctx.createLinearGradient(x, y, x + 150, y - 40);
  tail.addColorStop(0, 'rgba(150,215,255,.75)');
  tail.addColorStop(1, 'rgba(150,215,255,0)');
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = tail;
  ctx.beginPath();
  ctx.moveTo(x - 1, y + 3);
  ctx.quadraticCurveTo(x + 80, y - 14, x + 152, y - 52);
  ctx.quadraticCurveTo(x + 76, y - 32, x - 2, y - 3);
  ctx.fill();
  drawGlow(x, y, 20, '#9fdcff', 0.9);
  ctx.fillStyle = '#fff';
  circle(x, y, 2.8);
  ctx.fill();
}

function drawSatellite({ t, seed }, clock) {
  const k = t / EVENTS.satellite.seconds, x = -30 + k * (W + 60), y = H * (0.68 - seed * 0.2) - Math.sin(k * Math.PI) * 60;
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.translate(x, y);
  if (Math.floor(clock * 1.6) % 2) drawGlow(0, 0, 16, '#8fd3ff'); // a blinking light
  ctx.rotate(-0.35 + k * 0.7);
  ctx.fillStyle = '#5d86c9';
  ctx.fillRect(-12, -2.5, 8, 5);
  ctx.fillRect(4, -2.5, 8, 5);
  ctx.fillStyle = '#e4e9f3';
  ctx.fillRect(-4, -0.5, 8, 1);
  ctx.fillRect(-3, -3.5, 6, 7);
  ctx.restore();
}

// Stars light up one by one, joined by a line, and fade
function drawConstellation({ t }) {
  const points = [[0.47, 0.27], [0.58, 0.235], [0.68, 0.29], [0.8, 0.37], [0.92, 0.415], [0.62, 0.38]];
  const links = [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5]];
  const fade = clamp((EVENTS.constellation.seconds - t) / 1.5, 0, 1), lit = i => clamp(t / 0.6 - i, 0, 1);
  ctx.strokeStyle = 'rgba(190,210,255,.6)';
  ctx.lineWidth = 1;
  ctx.globalAlpha = fade * 0.8;
  links.forEach(([from, to], i) => {
    const [ax, ay] = points[from], [bx, by] = points[to];
    if (!lit(i)) return;
    ctx.beginPath();
    ctx.moveTo(ax * W, ay * H);
    ctx.lineTo((ax + (bx - ax) * lit(i)) * W, (ay + (by - ay) * lit(i)) * H);
    ctx.stroke();
  });
  ctx.fillStyle = '#fff';
  points.forEach(([x, y], i) => {
    ctx.globalAlpha = lit(i - 1) * fade;
    drawGlow(x * W, y * H, 9, '#cfe0ff');
    circle(x * W, y * H, 1.7);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

// A flying saucer lands on a distant planet, glows green for a while and leaves
function drawUfo({ t, planet, side, scared }, clock) {
  const ease = k => k * k * (3 - 2 * k);
  const home = { x: planet.x * W, y: planet.y * H - planet.radius - 5 };
  const away = 1 - ease(clamp(t / 2.8, 0, 1)) + ease(clamp((t - 5.2) / 2.8, 0, 1)); // 1: off screen, 0: landed
  const x = home.x + side * away * (W + 60), y = home.y - away * 130 + Math.sin(clock * 5) * 2 * Math.min(1, away * 9);
  const landed = clamp((t - 2.6) * 2, 0, 1) * clamp((5.4 - t) * 2, 0, 1);
  drawGlow(home.x, home.y + 6, 34 * landed + 1, '#4BFF7A', landed * 0.9);
  drawGlow(x, y + 3, 14, '#4BFF7A', 0.6);
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = '#bfeccb';
  ctx.beginPath();
  ctx.arc(x, y - 1.5, 4, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#8f99ab';
  ctx.beginPath();
  ctx.ellipse(x, y, 10, 3.2, 0, 0, TAU);
  ctx.fill();
  if (scared && t < 6.4) text('!', x, y - 20, 18, { weight: 800, color: '#4BFF7A' });
}

// ---------- The menu screen ----------
const CHOICES = {
  journey: { name: 'Journey', color: SETTINGS.menu.journeyColor, x: 0.29, y: 0.385, radius: 41, hue: 208, pattern: 'swirl', tilt: 0.3, spots: [] },
  endless: { name: 'Endless', color: SETTINGS.menu.endlessColor, x: 0.71, y: 0.555, radius: 41, hue: 288, pattern: 'stripes', tilt: -0.5, spots: [] },
  atlas: {
    name: 'Atlas', color: SETTINGS.menu.atlasColor, x: 0.3, y: 0.755, radius: 35, hue: 172, pattern: 'craters', tilt: 0.2,
    spots: [{ x: 0.3, y: -0.35, r: 0.2 }, { x: -0.38, y: 0.15, r: 0.26 }, { x: 0.3, y: 0.42, r: 0.16 }, { x: -0.1, y: -0.55, r: 0.1 }],
  },
};
const choiceSpot = id => ({ x: CHOICES[id].x * W, y: CHOICES[id].y * H, r: CHOICES[id].radius + 17 });

const MENU = {
  picker: createPicker(choiceSpot, load('orbit-mode', 'journey') === 'endless' ? 'endless' : 'journey'),
  open() {
    this.picker.quiet = SETTINGS.menu.tapGuardSeconds;
    this.picker.trail = [];
  },
  update(dt) {
    updateSky(dt);
    updatePicker(this.picker, dt);
    buildRoad(roadOf(null), 3, 6);
  },
  launch(id) {
    if (id !== 'atlas') save('orbit-mode', id);
    if (id === 'journey') return showScreen(MAP);
    if (id === 'atlas') return showScreen(ATLAS);
    newGame();
    showScreen(PLAY);
  },
  down(x, y) {
    if (scareUfo(x, y)) return;
    for (const id of Object.keys(CHOICES)) {
      const spot = choiceSpot(id);
      // The planet and the words under it
      const onPlanet = Math.hypot(x - spot.x, y - spot.y) < spot.r + 12;
      const onWords = Math.abs(x - spot.x) < 75 && y > spot.y && y < spot.y + spot.r + 70;
      if (onPlanet || onWords) return pickPlanet(this.picker, id, () => this.launch(id));
    }
  },
  key() { pickPlanet(this.picker, this.picker.chosen, id => this.launch(id)); },
  draw(clock) {
    drawSky(clock);
    this.drawLogo(clock);
    for (const [id, c] of Object.entries(CHOICES)) {
      const { x, y, r } = choiceSpot(id), chosen = id === this.picker.chosen;
      ctx.save();
      ctx.translate(x, y);
      drawGlow(0, 0, c.radius * 2.8, c.color, chosen ? 0.9 : 0.5);
      drawBody(c, c.color);
      ctx.globalAlpha = chosen ? 0.35 : 0.14;
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 1.5;
      circle(0, 0, r);
      ctx.stroke();
      ctx.restore();
      const under = { journey: `Level ${Math.min(journey.done + 1, LEVELS.length)}`, endless: `Best ${best}`, atlas: atlasProgress() }[id];
      text(c.name, x, y + r + 20, 22, { weight: 600 });
      text(under, x, y + r + 42, 15, { color: SOFT });
      if (chosen) drawTapToPlay(this.picker, x, y + r + 63, clock, id === 'atlas' ? 'Tap to open' : 'Tap to play');
    }
    drawPicker(this.picker, CHOICES[this.picker.chosen].color);
  },
  // An orange planet with golden rings stands for the letter O. A ball flies along the rings
  drawLogo(clock) {
    const { logoColor, logoRing } = SETTINGS.menu;
    const y = H * 0.135, size = 64, r = 17, half = r * 2.05;
    ctx.font = `300 ${size}px ${FONT}`;
    const word = ctx.measureText('rbit').width, gap = 9, left = (W - word - gap - half * 2) / 2;
    drawGlow(W / 2, y, 150, '#ffffff', 0.09);
    ctx.save();
    ctx.translate(left + half, y + 4);
    drawGlow(0, 0, r * 3, logoColor, 0.75);
    const a = clock * TAU / 2.4, tilt = -0.36;
    const rings = front => {
      ctx.save();
      ctx.rotate(tilt);
      ctx.strokeStyle = logoRing;
      for (const [size, width] of [[1.42, 2.6], [1.7, 1.3]]) {
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * size, r * size * 0.3, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
        ctx.stroke();
      }
      if (Math.sin(a) > 0 === front) {
        const x = Math.cos(a) * half, up = Math.sin(a) * half * 0.3;
        drawGlow(x, up, 11, '#ffffff', 0.6);
        ctx.fillStyle = '#fff';
        circle(x, up, 3.6);
        ctx.fill();
      }
      ctx.restore();
    };
    rings(false);
    drawBody({ radius: r, hue: 16, tilt, pattern: 'stripes', spots: [] }, logoColor);
    rings(true);
    ctx.restore();
    text('rbit', left + half * 2 + gap, y, size, { weight: 300, align: 'left' });
  },
};
