// САМА ИГРА: движение шарика, тапы, камера, счёт и рисование.

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const TAU = Math.PI * 2;
const BALL_RADIUS = 7;
const PLANET_AT = 0.72;      // на какой высоте экрана держим текущую планету (0 верх, 1 низ)
const TRAIL_SECONDS = 0.45;  // длина следа
const PLANETS_AHEAD = 3;     // сколько планет создаём заранее
const FADE_SECONDS = 0.5;    // за сколько гаснет покинутая планета
const DEATH_PAUSE = 0.2;     // защита: лишний тап в момент проигрыша не пропустит итог
const FONT = '-apple-system, "Segoe UI", Roboto, sans-serif';

let W = WORLD_WIDTH, H = 700, scale = 1;

// ---------- Размер экрана ----------
function resize() {
  const sw = innerWidth, sh = innerHeight;
  const cssW = Math.min(sw, sh * 0.6); // поле всегда вертикальное
  const dpr = Math.min(devicePixelRatio || 1, 3);
  canvas.style.width = cssW + 'px';
  canvas.style.height = sh + 'px';
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(sh * dpr);
  canvas.classList.toggle('framed', cssW < sw - 1);
  scale = canvas.width / W;
  H = canvas.height / scale;
  if (game) game.camera = cameraTarget();
}

// ---------- Лучший счёт (хранится в браузере) ----------
const BEST_KEY = 'orbit-best';
let best = 0;
try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch { /* хранилище недоступно */ }
function saveBest() {
  try { localStorage.setItem(BEST_KEY, best); } catch { /* рекорд проживёт до закрытия */ }
}

// ---------- Состояние ----------
let game = null;
let started = false; // первый тап уже был (подсказку можно убрать)

function newGame() {
  const first = firstPlanet();
  game = {
    mode: 'orbit',       // orbit — крутится, fly — летит, dead — проигрыш
    time: 0, deadAt: 0,
    score: 0, record: false,
    planets: [first],
    current: first,
    angle: Math.PI / 2, dir: 1, dist: first.orbit,
    ball: { x: first.x, y: first.y + first.orbit, vx: 0, vy: 0 },
    trail: [], pulse: null, camera: 0,
  };
  addPlanets();
  game.camera = cameraTarget();
}

function addPlanets() {
  const list = game.planets;
  while (list[list.length - 1].index < game.current.index + PLANETS_AHEAD) {
    list.push(nextPlanet(list[list.length - 1]));
  }
}

const cameraTarget = () => game.current.y - H * PLANET_AT;

// ---------- Управление ----------
function tap() {
  if (game.mode === 'orbit') {
    started = true;
    // Улетаем по касательной: туда, куда шарик двигался
    game.ball.vx = -Math.sin(game.angle) * game.dir * SETTINGS.flightSpeed;
    game.ball.vy = Math.cos(game.angle) * game.dir * SETTINGS.flightSpeed;
    game.current.leftAt = game.time;
    game.mode = 'fly';
  } else if (game.mode === 'dead' && game.time - game.deadAt >= DEATH_PAUSE) {
    newGame();
  }
}

addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button !== 0) return;
  e.preventDefault();
  tap();
});
addEventListener('keydown', e => {
  if (e.code !== 'Space' || e.repeat) return;
  e.preventDefault();
  tap();
});
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('resize', resize);

// ---------- Движение ----------
function update(dt) {
  const g = game, b = g.ball;
  g.time += dt;

  if (g.mode === 'orbit') {
    const p = g.current;
    g.angle += g.dir * TAU / p.period * dt;
    g.dist += (p.orbit - g.dist) * (1 - Math.exp(-dt * 9)); // плавно садимся на орбиту
    b.x = p.x + Math.cos(g.angle) * g.dist;
    b.y = p.y + Math.sin(g.angle) * g.dist;
  } else if (g.mode === 'fly') {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const hit = g.planets.find(p => p.leftAt === null && Math.hypot(b.x - p.x, b.y - p.y) <= p.capture);
    if (hit) capture(hit);
    else if (isOutside()) die();
  }

  g.camera += (cameraTarget() - g.camera) * (1 - Math.exp(-dt * 5));
  if (g.mode !== 'dead') g.trail.push({ x: b.x, y: b.y, t: g.time });
  while (g.trail.length && g.time - g.trail[0].t > TRAIL_SECONDS) g.trail.shift();
  g.planets = g.planets.filter(p => p.leftAt === null || g.time - p.leftAt < FADE_SECONDS);
}

function capture(p) {
  const g = game, b = g.ball;
  const dx = b.x - p.x, dy = b.y - p.y;
  // С какой стороны от центра пролетает шарик — в ту сторону и закрутится
  g.dir = dx * b.vy - dy * b.vx >= 0 ? 1 : -1;
  g.angle = Math.atan2(dy, dx);
  g.dist = Math.hypot(dx, dy);
  g.current = p;
  g.mode = 'orbit';
  g.score++;
  g.pulse = { planet: p, t: g.time };
  // Если планету перескочили, она тоже гаснет
  for (const q of g.planets) if (q.index < p.index && q.leftAt === null) q.leftAt = g.time;
  if (g.score > best) { best = g.score; g.record = true; saveBest(); }
  addPlanets();
}

function isOutside() {
  const { x, y } = game.ball, r = BALL_RADIUS;
  // Камера может ещё догонять планету, поэтому учитываем и её конечное положение:
  // быстрый тап сразу после захвата не должен считаться вылетом
  const top = Math.min(game.camera, cameraTarget());
  const bottom = Math.max(game.camera, cameraTarget()) + H;
  return x < -r || x > W + r || y < top - r || y > bottom + r;
}

function die() {
  game.mode = 'dead';
  game.deadAt = game.time;
}

// ---------- Рисование ----------
const stars = Array.from({ length: 90 }, () => ({
  x: random(0, W), y: random(0, 2000), r: random(0.4, 1.3),
  depth: random(0.08, 0.35), phase: random(0, TAU),
}));

function circle(x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

function drawStars(clock) {
  ctx.fillStyle = '#fff';
  const span = H + 10;
  for (const s of stars) {
    const y = (((s.y - game.camera * s.depth) % span) + span) % span; // дальние звёзды едут медленнее
    ctx.globalAlpha = 0.35 + s.depth + 0.2 * Math.sin(clock * 1.3 + s.phase);
    circle(s.x, y - 5, s.r);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRing(p, front) {
  ctx.strokeStyle = `hsl(${p.hue + 35} 90% 78%)`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, p.radius * 1.36, p.radius * 0.36, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
  ctx.stroke();
}

function drawPattern(p) {
  const r = p.radius;
  ctx.fillStyle = ctx.strokeStyle = `hsl(${p.hue + 25} 85% 38%)`;
  if (p.pattern === 'stripes') {
    for (const [y, h] of [[-0.62, 0.16], [-0.2, 0.26], [0.32, 0.14], [0.64, 0.2]]) {
      ctx.fillRect(-r, y * r, r * 2, h * r);
    }
  } else if (p.pattern === 'craters') {
    for (const s of p.spots.slice(0, 6)) { circle(s.x * r, s.y * r, s.r * r); ctx.fill(); }
  } else if (p.pattern === 'dots') {
    ctx.fillStyle = `hsl(${p.hue + 40} 100% 82%)`;
    for (const s of p.spots) { circle(s.x * r, s.y * r, r * 0.075); ctx.fill(); }
  } else if (p.pattern === 'swirl') {
    ctx.lineWidth = r * 0.17;
    ctx.beginPath();
    for (let a = 0; a < TAU * 2.3; a += 0.2) ctx.lineTo(Math.cos(a) * a * r / 13, Math.sin(a) * a * r / 13);
    ctx.stroke();
  }
}

function drawPlanet(p, clock) {
  const g = game, r = p.radius;
  const alpha = p.leftAt === null ? 1 : clamp(1 - (g.time - p.leftAt) / FADE_SECONDS, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(p.x, p.y);

  // Свечение
  const glow = ctx.createRadialGradient(0, 0, r * 0.8, 0, 0, r * 1.9);
  glow.addColorStop(0, `hsla(${p.hue}, 100%, 60%, .35)`);
  glow.addColorStop(1, `hsla(${p.hue}, 100%, 60%, 0)`);
  ctx.fillStyle = glow;
  circle(0, 0, r * 1.9);
  ctx.fill();

  // Зона захвата (пунктир)
  ctx.save();
  ctx.rotate(clock * 0.12);
  ctx.globalAlpha = alpha * (p === g.current ? 0.25 : 0.75);
  ctx.strokeStyle = `hsl(${p.hue} 90% 75%)`;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 8]);
  circle(0, 0, p.capture);
  ctx.stroke();
  ctx.restore();

  // Сама планета
  ctx.rotate(p.tilt);
  if (p.pattern === 'ring') drawRing(p, false);
  ctx.save();
  circle(0, 0, r);
  ctx.fillStyle = `hsl(${p.hue} 90% 60%)`;
  ctx.fill();
  ctx.clip();
  drawPattern(p);
  // Тень с одной стороны, чтобы планета казалась объёмной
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

function drawPulse() {
  if (!game.pulse) return;
  const k = (game.time - game.pulse.t) / 0.45;
  if (k >= 1) return;
  const p = game.pulse.planet;
  ctx.globalAlpha = (1 - k) * 0.8;
  ctx.strokeStyle = `hsl(${p.hue} 100% 80%)`;
  ctx.lineWidth = 3 * (1 - k) + 0.5;
  circle(p.x, p.y, p.capture * (1 + k * 0.18));
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawBall() {
  const { trail, ball, time, current, mode } = game;
  ctx.lineCap = 'round';
  ctx.strokeStyle = `hsl(${current.hue} 100% 78%)`;
  for (let i = 1; i < trail.length; i++) {
    const k = 1 - (time - trail[i].t) / TRAIL_SECONDS;
    ctx.globalAlpha = k * 0.7;
    ctx.lineWidth = BALL_RADIUS * 1.7 * k;
    ctx.beginPath();
    ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
    ctx.lineTo(trail[i].x, trail[i].y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (mode === 'dead') return;
  ctx.fillStyle = '#fff';
  circle(ball.x, ball.y, BALL_RADIUS);
  ctx.fill();
}

function text(str, y, size, weight = 400, color = '#fff') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, W / 2, y);
}

// Затемняем верх экрана, чтобы дальние планеты не мешали читать счёт
function drawTopShade() {
  const shade = ctx.createLinearGradient(0, 0, 0, 110);
  shade.addColorStop(0, 'rgba(0,0,0,.9)');
  shade.addColorStop(0.65, 'rgba(0,0,0,.75)');
  shade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, 110);
}

function drawInterface() {
  if (game.mode !== 'dead') drawTopShade();
  if (game.mode === 'dead') {
    ctx.fillStyle = 'rgba(0,0,0,.72)';
    ctx.fillRect(0, 0, W, H);
    text(game.score, H * 0.38, 110, 200);
    text(game.record ? 'Новый рекорд!' : `Лучший счёт: ${best}`, H * 0.38 + 82, 20, 400, game.record ? '#ffe066' : '#c3c8d4');
    text('Тапни, чтобы сыграть ещё', H * 0.38 + 150, 18);
  } else if (!started) {
    text('orbit', 44, 40, 200);
    text('Тапни, чтобы отпустить шарик', H - 62, 18);
    text('Попади в пунктирный круг', H - 36, 15, 400, '#c3c8d4');
  } else {
    text(game.score, 36, 44, 200);
    text(`Лучший: ${best}`, 68, 13, 400, '#c3c8d4');
  }
}

function draw(clock) {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  drawStars(clock);
  ctx.save();
  ctx.translate(0, -game.camera);
  for (const p of game.planets) drawPlanet(p, clock);
  drawPulse();
  drawBall();
  ctx.restore();
  drawInterface();
}

// ---------- Главный цикл: много раз в секунду двигаем и рисуем ----------
let last = 0;
function frame(now) {
  // Если вкладку сворачивали, не перескакиваем вперёд
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  const steps = Math.max(1, Math.ceil(dt * 120)); // мелкие шаги = точное попадание
  for (let i = 0; i < steps; i++) update(dt / steps);
  draw(now / 1000);
  requestAnimationFrame(frame);
}

newGame();
resize();
requestAnimationFrame(frame);
