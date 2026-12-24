// САМА ИГРА: движение шарика, тапы, камера, счёт и рисование.

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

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
const testing = SETTINGS.startScore !== 0; // проверка с нужного счёта: рекорд не трогаем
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
    score: SETTINGS.startScore, record: false,
    wave: newWave(),
    dust: [], popup: null,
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
  while (list[list.length - 1].index < game.current.index + SETTINGS.planetsAhead) {
    const from = list[list.length - 1];
    // С каким счётом игрок будет прыгать на эту планету
    const score = game.score + from.index - game.current.index;
    list.push(nextPlanet(list[list.length - 2], from, score, game.wave));
  }
}

const cameraTarget = () => game.current.y - H * SETTINGS.planetAt;

// ---------- Управление ----------
function tap() {
  if (game.mode === 'orbit') {
    started = true;
    // Улетаем по касательной: туда, куда шарик двигался
    game.ball.vx = -Math.sin(game.angle) * game.dir * SETTINGS.flightSpeed;
    game.ball.vy = Math.cos(game.angle) * game.dir * SETTINGS.flightSpeed;
    game.current.leftAt = game.time;
    game.mode = 'fly';
  } else if (game.mode === 'dead') {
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
    g.dist += (p.orbit - g.dist) * (1 - Math.exp(-dt * SETTINGS.landingSpeed)); // плавно садимся на орбиту
    b.x = p.x + Math.cos(g.angle) * g.dist;
    b.y = p.y + Math.sin(g.angle) * g.dist;
    if (meltLeft(p) === 0) die(true); // дуга растаяла раньше тапа
  } else if (g.mode === 'fly') {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    fly();
  }

  g.camera += (cameraTarget() - g.camera) * (1 - Math.exp(-dt * SETTINGS.cameraSpeed));
  if (g.mode !== 'dead') g.trail.push({ x: b.x, y: b.y, t: g.time });
  while (g.trail.length && g.time - g.trail[0].t > SETTINGS.trailSeconds) g.trail.shift();
  g.planets = g.planets.filter(p => p.leftAt === null || g.time - p.leftAt < SETTINGS.fadeSeconds);
}

// Проверяем, что шарик встретил в полёте
function fly() {
  const b = game.ball;
  for (const p of game.planets) {
    if (p.leftAt !== null) continue;
    const dist = Math.hypot(b.x - p.x, b.y - p.y);
    const inside = dist < p.capture;
    if (p.passed || (!inside && !p.entered)) continue; // далеко от планеты или уже пролетел её
    const speed = SETTINGS.flightSpeed;
    const cross = crossArc(p, b.x, b.y, b.vx / speed, b.vy / speed);
    if (!inside) {
      // Был внутри и долетел до дальней стороны: дуга ловит и изнутри, если там не разрыв
      if (!inGap(p, cross.exitAngle)) return capture(p);
      p.passed = true;
      continue;
    }
    // Пересёк линию дуги снаружи: это захват или разрыв?
    if (!p.entered && !inGap(p, cross.angle)) return capture(p);
    // Влетел через разрыв: теперь можно врезаться в планету
    p.entered = true;
    if (isCrash(p, dist)) return die(true);
  }
  if (isOutside()) die(false);
}

// Какая доля тающей дуги осталась: от 1 до 0
function meltLeft(p) {
  if (!p.meltWanted || p.capturedAt === null) return 1;
  const until = p.leftAt === null ? game.time : p.leftAt;
  return clamp(1 - (until - p.capturedAt) / meltTime(p), 0, 1);
}

function capture(p) {
  const g = game, b = g.ball;
  const dx = b.x - p.x, dy = b.y - p.y;
  // С какой стороны от центра пролетает шарик — в ту сторону и закрутится
  g.dir = dx * b.vy - dy * b.vx >= 0 ? 1 : -1;
  g.angle = Math.atan2(dy, dx);
  g.dist = Math.hypot(dx, dy);
  const flyover = p.index > g.current.index + 1; // хотя бы одну планету перелетели
  const points = flyover ? SETTINGS.points.flyover : SETTINGS.points.next;
  g.current = p;
  g.mode = 'orbit';
  g.score += points;
  p.capturedAt = g.time;
  if (flyover) g.popup = { text: `+${points}`, x: p.x, y: p.y - p.radius - 14, t: g.time };
  g.pulse = { planet: p, t: g.time };
  // Если планету перескочили, она тоже гаснет
  for (const q of g.planets) if (q.index < p.index && q.leftAt === null) q.leftAt = g.time;
  if (!testing && g.score > best) { best = g.score; g.record = true; saveBest(); }
  addPlanets();
}

function isOutside() {
  const { x, y } = game.ball, r = SETTINGS.ballRadius;
  // Камера может ещё догонять планету, поэтому учитываем и её конечное положение:
  // быстрый тап сразу после захвата не должен считаться вылетом
  const top = Math.min(game.camera, cameraTarget());
  const bottom = Math.max(game.camera, cameraTarget()) + H;
  return x < -r || x > W + r || y < top - r || y > bottom + r;
}

// dust = true: шарик рассыпается в прах (врезался или дуга растаяла)
function die(dust) {
  game.mode = 'dead';
  game.deadAt = game.time;
  if (!dust) return;
  game.dust = Array.from({ length: SETTINGS.dustParticles }, () => {
    const a = random(0, TAU), far = Math.sqrt(Math.random());
    const speed = random(0.15, 1) * SETTINGS.dustSpeed;
    return {
      x: game.ball.x + Math.cos(a) * far * SETTINGS.ballRadius,
      y: game.ball.y + Math.sin(a) * far * SETTINGS.ballRadius,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      r: random(1.2, 3),
    };
  });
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

function traceArc(p, start, length) {
  ctx.beginPath();
  // Полный круг рисуем ровно от 0: иначе из-за округления он иногда пропадает
  if (length >= TAU) ctx.arc(0, 0, p.capture, 0, TAU);
  else ctx.arc(0, 0, p.capture, start, start + length);
}

// Дуга захвата: цвет показывает тип, у двойной чередуются два цвета
function drawArc(p, alpha, clock) {
  const melting = p.meltWanted && p.capturedAt !== null;
  const start = p.gapAngle + p.gapSize / 2;                  // дуга начинается у края разрыва
  const length = (TAU - p.gapSize) * meltLeft(p);
  if (length <= 0) return;
  const colors = (p.types.length ? p.types : ['normal']).map(t => SETTINGS.arcColors[t]);
  const dash = 6, space = 7, step = dash + space;

  // Свечение: мягкая полоса, яркая на линии дуги и прозрачная по краям
  const { width, strength } = SETTINGS.arcGlow;
  const visible = alpha * (p === game.current && !melting ? 0.3 : 0.9);
  const glow = ctx.createRadialGradient(0, 0, p.capture - width, 0, 0, p.capture + width);
  glow.addColorStop(0, colors[0] + '00');
  glow.addColorStop(0.5, colors[0]);
  if (colors[1]) glow.addColorStop(0.5, colors[1]); // у двойной дуги снаружи второй цвет
  glow.addColorStop(1, (colors[1] || colors[0]) + '00');

  ctx.save();
  ctx.globalAlpha = visible * strength;
  ctx.strokeStyle = glow;
  ctx.lineWidth = width * 2;
  traceArc(p, start, length);
  ctx.stroke();

  ctx.globalAlpha = visible;
  ctx.lineWidth = melting ? 3.5 : 2;
  ctx.lineCap = 'butt';
  colors.forEach((color, i) => {
    ctx.strokeStyle = color;
    ctx.setLineDash([dash, step * colors.length - dash]);
    ctx.lineDashOffset = -step * i - clock * 8;
    traceArc(p, start, length);
    ctx.stroke();
  });
  if (p.gapSize) {
    // Точки на краях, чтобы разрыв был хорошо виден
    ctx.fillStyle = SETTINGS.arcColors.gap;
    for (const a of [start, start + length]) {
      circle(Math.cos(a) * p.capture, Math.sin(a) * p.capture, 3.5);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawPlanet(p, clock) {
  const g = game, r = p.radius;
  const alpha = p.leftAt === null ? 1 : clamp(1 - (g.time - p.leftAt) / SETTINGS.fadeSeconds, 0, 1);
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

  drawArc(p, alpha, clock);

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
  ctx.strokeStyle = SETTINGS.arcColors[p.types[0] || 'normal'];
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
    const k = 1 - (time - trail[i].t) / SETTINGS.trailSeconds;
    ctx.globalAlpha = k * 0.7;
    ctx.lineWidth = SETTINGS.ballRadius * 1.7 * k;
    ctx.beginPath();
    ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
    ctx.lineTo(trail[i].x, trail[i].y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (mode === 'dead') return;
  ctx.fillStyle = '#fff';
  circle(ball.x, ball.y, SETTINGS.ballRadius);
  ctx.fill();
}

// Белый прах: пылинки разлетаются, замедляются и гаснут
function drawDust() {
  const k = (game.time - game.deadAt) / SETTINGS.dustSeconds;
  if (!game.dust.length || k >= 1) return;
  const moved = (1 - (1 - k) ** 2) * SETTINGS.dustSeconds;
  ctx.fillStyle = '#fff';
  ctx.globalAlpha = 1 - k;
  for (const d of game.dust) {
    circle(d.x + d.vx * moved, d.y + d.vy * moved, d.r * (1 - k * 0.5));
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Всплывающее «+2» за перелёт
function drawPopup() {
  if (!game.popup) return;
  const k = (game.time - game.popup.t) / 0.9;
  if (k >= 1) return;
  ctx.globalAlpha = 1 - k * k;
  text(game.popup.text, game.popup.y - k * 26, 30, 600, '#fff', game.popup.x);
  ctx.globalAlpha = 1;
}

function text(str, y, size, weight = 400, color = '#fff', x = W / 2) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// Слегка затемняем верх экрана, чтобы дальние планеты не мешали читать счёт
function drawTopShade() {
  const shade = ctx.createLinearGradient(0, 0, 0, 90);
  shade.addColorStop(0, 'rgba(0,0,0,.8)');
  shade.addColorStop(0.7, 'rgba(0,0,0,.55)');
  shade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, 90);
}

function drawInterface() {
  if (game.mode === 'dead') {
    // Экран темнеет постепенно, чтобы был виден прах. Рестарт это не задерживает
    const k = clamp((game.time - game.deadAt) / SETTINGS.dustSeconds, 0, 1);
    ctx.fillStyle = `rgba(0,0,0,${game.dust.length ? 0.78 * k * k : 0.78})`;
    ctx.fillRect(0, 0, W, H);
    const note = testing ? 'Проверка: рекорд не сохраняется' : game.record ? 'Новый рекорд!' : `Лучший счёт: ${best}`;
    text(game.score, H * 0.38, 110, 200);
    text(note, H * 0.38 + 82, 20, 400, game.record ? '#ffe066' : '#c3c8d4');
    text('Тапни, чтобы сыграть ещё', H * 0.38 + 150, 18);
    return;
  }
  drawTopShade();
  if (!started) {
    text('orbit', 44, 40, 200);
    text('Тапни, чтобы отпустить шарик', H - 46, 18);
    text('Попади в пунктирный круг', H - 22, 15, 400, '#c3c8d4');
  } else {
    text(game.score, 36, 44, 200);
    text(testing ? 'Проверка' : `Лучший: ${best}`, 68, 13, 400, '#c3c8d4');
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
  drawPopup();
  ctx.restore();
  drawInterface();
  // Прах рисуем последним, поверх затемнения
  ctx.save();
  ctx.translate(0, -game.camera);
  drawDust();
  ctx.restore();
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
