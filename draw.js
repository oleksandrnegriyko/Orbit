// DRAWING: the canvas, stars, planets, arcs and buttons shared by all screens.

const canvas = document.getElementById('game');
let ctx = canvas.getContext('2d');
// Some people ask their device for less motion: then nothing trembles
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FONT = '-apple-system, "Segoe UI", Roboto, sans-serif';
const SOFT = '#c3c8d4';    // calm text color
const GOLD = '#FFD36B';    // the logo and Flawless

// Randomness for looks only. Planets use their own dice (see world.js)
const random = (min, max) => min + Math.random() * (max - min);

let W = WORLD_WIDTH, H = 700, scale = 1;

function resizeCanvas() {
  const sw = innerWidth, sh = innerHeight;
  const cssW = Math.min(sw, sh * 0.6); // the playfield is always portrait
  const dpr = Math.min(devicePixelRatio || 1, 3);
  canvas.style.width = cssW + 'px';
  canvas.style.height = sh + 'px';
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(sh * dpr);
  canvas.classList.toggle('framed', cssW < sw - 1);
  scale = canvas.width / W;
  H = canvas.height / scale;
}

// ---------- Basics ----------

function circle(x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

// A small arrowhead pointing in the direction of angle
function arrow(x, y, angle, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.7, size * 0.8);
  ctx.lineTo(-size * 0.25, 0);
  ctx.lineTo(-size * 0.7, -size * 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function text(str, x, y, size, { weight = 400, color = '#fff', align = 'center' } = {}) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// Soft glows are painted once and then reused as pictures: this keeps phones fast
const glowPictures = new Map();
function drawGlow(x, y, r, color, alpha = 1) {
  if (!glowPictures.has(color)) {
    const size = 128, picture = document.createElement('canvas');
    picture.width = picture.height = size;
    const c = picture.getContext('2d');
    const shade = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    shade.addColorStop(0, color);
    shade.addColorStop(0.35, color + '66');
    shade.addColorStop(1, color + '00');
    c.fillStyle = shade;
    c.fillRect(0, 0, size, size);
    glowPictures.set(color, picture);
  }
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * alpha;
  ctx.drawImage(glowPictures.get(color), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = before;
}

// The glow color of a planet. Hues are rounded, so only a few ready-made glows are needed
function glowColor(hue, light = 0.6) {
  const h = Math.round(hue / 15) * 15 % 360, spread = 0.9 * Math.min(light, 1 - light);
  const part = n => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (light - spread * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
  };
  return '#' + part(0) + part(8) + part(4);
}

// ---------- Buttons ----------
// Each screen draws its buttons every frame, and taps are checked against that list.
let buttons = [];

// note: a small second line
function drawButton(label, x, y, w, h, action, main = false, note = '') {
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
  ctx.fillStyle = main ? '#ffffff' : 'rgba(255,255,255,.12)';
  ctx.fill();
  text(label, x, y + (note ? -9 : 1), note ? 19 : 17, { weight: 600, color: main ? '#000' : '#fff' });
  if (note) text(note, x, y + 14, 13.5, { color: main ? '#3a3f4b' : SOFT });
  buttons.push({ x: x - w / 2, y: y - h / 2, w, h, action });
}

// A short message on a dark background
function drawPill(str, y, height, size, color, border = false) {
  ctx.font = `600 ${size}px ${FONT}`;
  const width = ctx.measureText(str).width + height;
  ctx.fillStyle = 'rgba(0,0,0,.75)';
  ctx.beginPath();
  ctx.roundRect(W / 2 - width / 2, y - height / 2, width, height, height / 2);
  ctx.fill();
  ctx.strokeStyle = color + '88';
  ctx.lineWidth = 1.2;
  if (border) ctx.stroke();
  text(str, W / 2, y + 1, size, { weight: 600, color });
}

// An arrow in the top left corner: one step back
function drawBackButton(action) {
  ctx.strokeStyle = 'rgba(255,255,255,.8)';
  ctx.lineWidth = 2.5;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(31, 23);
  ctx.lineTo(21, 33);
  ctx.lineTo(31, 43);
  ctx.stroke();
  buttons.push({ x: 0, y: 0, w: 64, h: 66, action });
}

// Runs the button under the tap. Returns false if there is none
function tapButton(x, y) {
  const button = buttons.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (button) button.action();
  return Boolean(button);
}

// ---------- Stars ----------
const stars = Array.from({ length: 90 }, () => ({
  x: random(0, W), y: random(0, 2000), r: random(0.4, 1.3),
  depth: random(0.08, 0.35), phase: random(0, TAU),
}));

// holes: black holes on the screen, they bend the light of the stars
function drawStars(clock, camera, holes = []) {
  ctx.fillStyle = '#fff';
  const span = H + 10;
  for (const s of stars) {
    const y = (((s.y - camera * s.depth) % span) + span) % span; // distant stars move slower
    ctx.globalAlpha = 0.35 + s.depth + 0.2 * Math.sin(clock * 1.3 + s.phase);
    let moveX = 0, moveY = 0;
    for (const h of holes) {
      const dx = s.x - h.x, dy = y - 5 - h.y, d = Math.hypot(dx, dy);
      if (d > h.pull * 1.6) continue;
      const push = 0.065 * h.pull * h.pull * (1 + h.excite) / Math.max(d, 12) * (1 - d / (h.pull * 1.6));
      moveX += dx / d * push;
      moveY += dy / d * push;
    }
    circle(s.x + moveX, y - 5 + moveY, s.r);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------- Planets ----------

function drawRing(p, front) {
  const { saturation } = SETTINGS.planetLook;
  ctx.strokeStyle = `hsl(${p.hue + 35} ${saturation}% 68%)`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, p.radius * 1.36, p.radius * 0.36, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
  ctx.stroke();
}

function drawPattern(p) {
  const r = p.radius, { saturation, light } = SETTINGS.planetLook;
  ctx.fillStyle = ctx.strokeStyle = `hsl(${p.hue + 25} ${saturation}% ${light * 0.62}%)`;
  if (p.pattern === 'stripes') {
    for (const [y, h] of [[-0.62, 0.16], [-0.2, 0.26], [0.32, 0.14], [0.64, 0.2]]) {
      ctx.fillRect(-r, y * r, r * 2, h * r);
    }
  } else if (p.pattern === 'craters') {
    for (const s of p.spots.slice(0, 6)) { circle(s.x * r, s.y * r, s.r * r); ctx.fill(); }
  } else if (p.pattern === 'dots') {
    ctx.fillStyle = `hsl(${p.hue + 40} ${saturation}% 62%)`;
    for (const s of p.spots) { circle(s.x * r, s.y * r, r * 0.075); ctx.fill(); }
  } else if (p.pattern === 'swirl') {
    ctx.lineWidth = r * 0.17;
    ctx.beginPath();
    for (let a = 0; a < TAU * 2.3; a += 0.2) ctx.lineTo(Math.cos(a) * a * r / 13, Math.sin(a) * a * r / 13);
    ctx.stroke();
  }
}

// The ball of the planet itself, without its arc.
// It never changes, so every planet is painted once and then reused as a picture
const bodies = []; // the latest planets: { p, fill, scale, half, picture }
function drawBody(p, fill) {
  let body = bodies.find(b => b.p === p && b.fill === fill && b.scale === scale);
  if (!body) {
    const { a, b } = ctx.getTransform(), detail = Math.max(2, Math.hypot(a, b)); // sharp on any screen
    const half = p.radius * (p.pattern === 'ring' ? 1.42 : 1) + 1; // the ring is wider than the planet
    const picture = bodies.length < 40 ? document.createElement('canvas') : bodies.shift().picture;
    picture.width = picture.height = Math.ceil(half * 2 * detail);
    body = { p, fill, scale, half, picture };
    bodies.push(body);
    const main = ctx;
    ctx = picture.getContext('2d');
    ctx.scale(picture.width / (half * 2), picture.width / (half * 2));
    ctx.translate(half, half);
    paintBody(p, fill);
    ctx = main;
  }
  ctx.drawImage(body.picture, -body.half, -body.half, body.half * 2, body.half * 2);
}

function paintBody(p, fill) {
  const r = p.radius;
  ctx.save();
  ctx.rotate(p.tilt);
  if (p.pattern === 'ring') drawRing(p, false);
  ctx.save();
  circle(0, 0, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.clip();
  drawPattern(p);
  // Shade on one side makes the planet look round
  ctx.rotate(-p.tilt);
  const shade = ctx.createRadialGradient(-r * 0.4, -r * 0.45, r * 0.3, -r * 0.4, -r * 0.45, r * 1.7);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,.65)');
  ctx.fillStyle = shade;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
  if (p.pattern === 'ring') drawRing(p, true);
  ctx.restore();
}

function traceArc(p, start, length) {
  ctx.beginPath();
  // Draw a full circle exactly from 0: otherwise rounding sometimes makes it vanish
  if (length >= TAU) ctx.arc(0, 0, p.capture, 0, TAU);
  else ctx.arc(0, 0, p.capture, start, start + length);
}

// Capture arc: the color shows the main complication, the shape shows all of them.
// o is the state of the ball if it is orbiting this planet.
function drawArc(p, alpha, clock, t, o) {
  const start = p.gapAngle + p.gapSpin * t + p.gapSize / 2;  // the arc starts at the edge of the hole
  const full = TAU - p.gapSize;
  const length = full * (p.meltWanted ? meltLeft(p, o) : 1);
  const special = p.orbitMechanics.length > 0;               // the arc still matters while orbiting
  const blink = o && o.warn && Math.floor(clock * 14) % 2 ? 0.2 : 1;
  const visible = alpha * (o && !special ? 0.35 : 0.95) * blink;

  ctx.save();
  // Glow: a soft band, bright on the arc line and transparent at its edges
  if (length > 0) {
    const { width, strength } = SETTINGS.arcGlow;
    const glow = ctx.createRadialGradient(0, 0, p.capture - width, 0, 0, p.capture + width);
    glow.addColorStop(0, p.color + '00');
    glow.addColorStop(0.3, p.color + '2e');
    glow.addColorStop(0.5, p.color);
    glow.addColorStop(0.7, p.color + '2e');
    glow.addColorStop(1, p.color + '00');
    ctx.strokeStyle = glow;
    ctx.lineWidth = width * 2;
    ctx.lineCap = 'butt';
    // Where the arc has ends, the glow fades away step by step instead of being cut
    const open = p.gapSize || length < full, steps = 4;
    const part = open ? Math.min(width * 1.2 / p.capture, length / 2) / steps : 0;
    ctx.globalAlpha = visible * strength;
    traceArc(p, start + part * steps, length - 2 * part * steps);
    ctx.stroke();
    for (let i = 0; open && i < steps; i++) {
      ctx.globalAlpha = visible * strength * (i + 0.5) / steps;
      traceArc(p, start + part * i, part);
      ctx.stroke();
      traceArc(p, start + length - part * (i + 1), part);
      ctx.stroke();
    }
    ctx.lineCap = 'round';

    ctx.globalAlpha = visible;
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2.5;
    traceArc(p, start, length); // main arcs are always solid lines
    ctx.stroke();
  }
  ctx.strokeStyle = ctx.fillStyle = p.color;
  if (length < full) {
    // A faint trace where the arc has already melted
    ctx.globalAlpha = visible * 0.2;
    ctx.lineWidth = 1.5;
    traceArc(p, start + length, full - length);
    ctx.stroke();
  }
  ctx.globalAlpha = visible;
  if (p.gapSize && length > 0) {
    // Glowing dots at the ends make the hole easy to see
    for (const a of [start, start + length]) {
      drawGlow(Math.cos(a) * p.capture, Math.sin(a) * p.capture, 13, p.color, 0.8);
      circle(Math.cos(a) * p.capture, Math.sin(a) * p.capture, 3.5);
      ctx.fill();
    }
  }
  for (const id of p.mechanics) {
    if (MECHANICS[id].drawArc) MECHANICS[id].drawArc(p, visible, start, full, o, length, clock);
  }
  ctx.restore();
}

function drawPlanet(p, alpha, clock, t, o) {
  const { saturation, light, glow, glowSize } = SETTINGS.planetLook;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(p.x, p.y);
  // The glow breathes a little
  drawGlow(0, 0, p.radius * glowSize, glowColor(p.hue), glow * (1 + 0.12 * Math.sin(clock * 1.4 + p.hue)));
  drawBody(p, `hsl(${p.hue} ${saturation}% ${light}%)`);
  drawArc(p, alpha, clock, t, o);
  ctx.restore();
}

// A golden ring with a soft light on both sides: the logo and the mark for a flawless final
function drawGoldRing(r, line, far = 15) {
  const light = ctx.createRadialGradient(0, 0, r - far, 0, 0, r + far);
  for (const [at, tone] of [[0, '00'], [0.33, '1f'], [0.5, '80'], [0.67, '2b'], [1, '00']]) light.addColorStop(at, GOLD + tone);
  ctx.strokeStyle = light;
  ctx.lineWidth = far * 2;
  circle(0, 0, r);
  ctx.stroke();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = line;
  ctx.stroke();
}

// ---------- The ball ----------

function drawTrail(trail, time, color) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  for (let i = 1; i < trail.length && trail[i].t <= time; i++) {
    const k = 1 - (time - trail[i].t) / SETTINGS.trailSeconds;
    if (k <= 0) continue;
    ctx.globalAlpha = k * 0.7;
    ctx.lineWidth = SETTINGS.ballRadius * 1.7 * k;
    ctx.beginPath();
    ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
    ctx.lineTo(trail[i].x, trail[i].y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// near: from 0 to 1, how close a black hole is. fall: the ball is being swallowed
function drawBall(x, y, near = 0, hole = null, fall = null) {
  drawGlow(x, y, 20, '#ffffff', 0.45);
  ctx.fillStyle = '#fff';
  if (!near && !fall) {
    circle(x, y, SETTINGS.ballRadius);
    ctx.fill();
    return;
  }
  // The ball trembles and stretches towards the hole
  const n = fall ? 1 : near, k = fall ? fall.k : 0, r = SETTINGS.ballRadius, tremble = CALM ? 0 : n * 2.6;
  ctx.save();
  ctx.translate(x + random(-tremble, tremble), y + random(-tremble, tremble));
  ctx.rotate(Math.atan2(hole.y - y, hole.x - x) + k * 1.2);
  ctx.beginPath();
  ctx.ellipse(0, 0, r * (1 + n * 0.55 + k * 0.6) * (1 - k * k * 0.75), r * (1 - n * 0.3) * (1 - k * k * 0.8), 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}
