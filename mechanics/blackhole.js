// BLACK HOLE: strongly bends the flight of the ball inside its circle of dust, and swallows it in the center.
addMechanic('blackhole', {
  name: 'Black hole',
  about: ['The dust shows where the pull begins.', 'Go around: the center swallows the ball.'],
  place: 'space',
  shape(p) {
    p.farther = this.set.distance; // more space, so there is a way around
  },
  setup(p, hard, from) {
    const set = this.set, pull = blend(set.pullRadius, hard), horizon = pull * set.horizonShare;
    // Near the middle of the way, never inside an arc
    for (let i = 0; i < 25; i++) {
      const k = rand(0.4, 0.6), side = rand(set.aside.min, set.aside.max) * pick([1, -1]);
      const dx = p.x - from.x, dy = p.y - from.y, d = Math.hypot(dx, dy);
      const hole = {
        x: from.x + dx * k - dy / d * side, y: from.y + dy * k + dx / d * side,
        pull, horizon, core: pull * set.coreShare,
        excite: 0, flash: 9, dust: null, // only for the look
      };
      const free = q => Math.hypot(hole.x - q.x, hole.y - q.y) > q.capture + horizon + 12;
      if (hole.x > horizon + 20 && hole.x < WORLD_WIDTH - horizon - 20 && free(from) && free(p)) {
        p.hole = hole;
        return;
      }
    }
    p.rejected = true;
  },
  // The closer, the stronger. Outside the circle there is no pull at all
  flight(b, p, dt) {
    const { x, y, pull, horizon } = p.hole, dx = x - b.x, dy = y - b.y, d = Math.hypot(dx, dy);
    if (d > pull) return false;
    if (d < horizon) return true;
    const force = SETTINGS.flightSpeed ** 2 / pull * blend({ easy: this.set.bend.edge, hard: this.set.bend.center }, 1 - d / pull);
    b.vx += dx / d * force * dt;
    b.vy += dy / d * force * dt;
    return false;
  },
  drawSpace(p, alpha, t, clock) {
    drawHole(p.hole, alpha, clock);
  },
});

// How deep a point is inside the pull: 0 at the border and outside, 1 in the center
const nearHole = (b, h) => clamp(1 - Math.hypot(b.x - h.x, b.y - h.y) / h.pull, 0, 1);

// ---------- Swallowing the ball ----------
function startFall(b, h) {
  const dx = b.x - h.x, dy = b.y - h.y;
  return { hole: h, angle: Math.atan2(dy, dx), dist: Math.hypot(dx, dy), dir: dx * b.vy - dy * b.vx >= 0 ? 1 : -1, k: 0 };
}

// One step of the way down. Returns true when the ball is gone
function stepFall(fall, b, dt) {
  const { hole } = fall;
  fall.k = Math.min(1, fall.k + dt / SETTINGS.mechanics.blackhole.swallowSeconds);
  fall.angle += fall.dir * (9 + 34 * fall.k ** 2) * dt;
  const d = fall.dist * (1 - fall.k ** 2);
  b.x = hole.x + Math.cos(fall.angle) * d;
  b.y = hole.y + Math.sin(fall.angle) * d;
  if (fall.k === 1) hole.flash = 0;
  return fall.k === 1;
}

// How strongly the picture trembles
const holeShake = (near, fall) => (fall ? 4 + 6 * fall.k : near * 5);

// ---------- Look ----------
// excite: from 0 to 1, how much the ball disturbs the hole
function updateHole(h, dt, excite) {
  h.excite += (excite - h.excite) * (1 - Math.exp(-dt * 9));
  h.flash += dt;
  // Half of the dust keeps to the border of the pull, the rest slowly falls in
  const count = SETTINGS.mechanics.blackhole.dust;
  h.dust ??= Array.from({ length: count }, (_, i) => ({
    rim: i < count / 2, a: random(0, TAU), wide: random(-1, 1),
    r: i < count / 2 ? h.pull : random(h.core * 1.3, h.pull),
    size: random(0.5, 1.5), light: random(0.35, 1),
  }));
  const hurry = 1 + h.excite * 3.5;
  for (const s of h.dust) {
    const k = h.pull / s.r;
    s.a += 0.42 * k ** 1.35 * hurry * dt;
    if (s.rim) continue;
    s.r -= (5 + 13 * (k - 1)) * hurry * dt * h.pull / 118;
    if (s.r < h.core * 1.05) {
      s.r = h.pull;
      s.a = random(0, TAU);
    }
  }
}

function drawHole(h, alpha, clock) {
  const size = h.pull / 118;
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.globalAlpha = alpha;
  drawGlow(0, 0, h.pull * 1.12, '#aebfff', 0.2 + h.excite * 0.2);

  // Dust: specks at the border, longer streaks near the center
  ctx.strokeStyle = '#fff';
  ctx.lineCap = 'round';
  for (const s of h.dust || []) {
    const wave = s.rim ? (s.wide * 6 + Math.sin(clock * 1.7 + s.a * 3) * 1.6) * size : 0;
    const k = h.pull / s.r, fade = s.rim ? 0.85 : clamp((h.pull - s.r) / (h.pull * 0.15), 0, 1) * 0.75;
    ctx.globalAlpha = alpha * fade * s.light;
    ctx.lineWidth = s.size * 1.7 * Math.min(1, size + 0.25);
    ctx.beginPath();
    ctx.arc(0, 0, s.r + wave, s.a - 0.012 * k * k * (1 + h.excite * 1.5), s.a);
    ctx.stroke();
  }

  // Light bent around the center
  const core = h.core * (1 + 0.03 * Math.sin(clock * 5) + h.excite * 0.1);
  const halo = ctx.createRadialGradient(0, 0, core, 0, 0, core * 2.3);
  halo.addColorStop(0, 'rgba(255,255,255,.95)');
  halo.addColorStop(0.18, 'rgba(230,236,255,.5)');
  halo.addColorStop(1, 'rgba(170,190,255,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = halo;
  circle(0, 0, core * 2.3);
  ctx.fill();
  drawDisc(core, alpha, false, clock);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#000';
  circle(0, 0, core);
  ctx.fill();
  ctx.lineWidth = 1.6;
  circle(0, 0, core + 0.5);
  ctx.stroke();
  drawDisc(core, alpha, true, clock);

  // The moment after it swallows the ball
  const k = h.flash / 0.7;
  if (k < 1) {
    ctx.globalAlpha = alpha * (1 - k);
    ctx.lineWidth = 5 * (1 - k) + 0.5;
    circle(0, 0, core + (h.pull * 1.5 - core) * (1 - (1 - k) ** 3));
    ctx.stroke();
    drawGlow(0, 0, core * (3 + 5 * k), '#ffffff');
  }
  ctx.restore();
}

// A bright tilted disc. Its front half passes in front of the center
function drawDisc(core, alpha, front, clock) {
  ctx.save();
  ctx.rotate(-0.38);
  ctx.lineCap = 'butt';
  for (let i = 0; i < 7; i++) {
    const rx = core * (1.45 + i * 0.26), light = ctx.createLinearGradient(-rx, 0, rx, 0);
    light.addColorStop(0, '#ffffff');
    light.addColorStop(0.55, 'rgba(214,224,255,.75)');
    light.addColorStop(1, 'rgba(150,170,255,.25)');
    ctx.strokeStyle = light;
    ctx.globalAlpha = alpha * (0.95 - i * 0.125) * (0.9 + 0.1 * Math.sin(clock * 4 + i * 1.3));
    ctx.lineWidth = core * (0.16 - i * 0.008);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, rx * 0.23, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
    ctx.stroke();
  }
  ctx.restore();
}
