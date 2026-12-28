// ATLAS: every mechanic as a small living planet, and a page with a scene to watch and to try.

const PAGES = [
  { id: 'normal', name: 'Normal', about: ['The ball flies the way it was moving.', 'Tap, and hit the next ring.'], level: 0 },
  ...Object.values(MECHANICS).map(m => ({ id: m.id, name: m.name, about: m.about, level: LEVELS.findIndex(l => l.mechanic === m.id) })),
].filter(page => page.level >= 0 && (page.id === 'normal' || isEnabled(page.id))).sort((a, b) => a.level - b.level);

// ---------- A small scene: the ball jumps by itself, or the player taps ----------
class Demo {
  constructor(id) {
    this.id = id;
    this.auto = true;
    this.goal = 'caught';  // the black hole shows both endings in turn
    this.sharp = false;    // mechanics with a sharp version show both in turn
    this.start();
  }

  start() {
    const { id, sharp } = this, m = MECHANICS[id];
    const leaves = Boolean(m && m.place === 'orbit'); // the point is to leave in time, so one more planet is needed
    const plan = own => ({ mechanics: own ? [{ id, hard: 0.6, sharp }] : [], orbitSeconds: 2, tapWindowMs: 100, distance: { min: 235, max: 235 } });
    // Random planets until one is about where the scene needs it
    const make = (index, own, from, x) => {
      for (;;) {
        const p = makePlanet(index, plan(own), from);
        const fits = p.radius > 26 && p.radius < 35 && !p.rejected && (!p.rocks || p.rocks.length > 1);
        if (fits && (!from || Math.abs(p.x - x) < 12)) return p;
      }
    };
    const first = make(0, false, null);
    first.x = 150;
    this.planets = [first, make(1, Boolean(m), first, 245)];
    if (leaves) this.planets.push(make(2, false, this.planets[1], 150));
    this.planets.forEach((p, i) => { p.hue = [212, 288, 168][i]; p.pattern = ['swirl', 'stripes', 'craters'][i]; });
    this.hole = this.planets[1].hole;
    Object.assign(this, { time: 0, spare: 0, trail: [], dust: [], near: 0, fall: null, shake: 0, pulse: null, current: first, was: null });
    this.orbit = startOrbit(first, Math.PI / 2, first.orbit, 1);
    this.ball = { x: first.x, y: first.y + first.orbit };
    this.set('orbit');
  }
  set(state) {
    this.state = state;
    this.since = 0;
  }
  next() {
    if (this.auto && this.hole) this.goal = this.goal === 'caught' ? 'hole' : 'caught';
    if (this.id !== 'normal' && MECHANICS[this.id].set.sharp) this.sharp = !this.sharp;
    this.start();
  }
  ahead() { return this.planets.filter(p => p.index > this.current.index); }

  tap() {
    if (this.state !== 'orbit' || this.current === this.planets.at(-1)) return;
    leaveOrbit(this);
    this.set('fly');
    this.step();
  }
  // Whether the scene should jump at this moment when it plays by itself
  isGoodMoment() {
    const o = shownOrbit(this), p = this.current, turns = o.turned / TAU;
    const wait = p.index === 0 ? 0.35
      : { melt: 1.1, accelerate: 3.6, reverse: this.sharp ? 2 : 2.6, spiral: p.spiralTurns * (this.sharp ? 0.25 : 0.45) }[this.id] ?? 0.5;
    if (turns < wait) return false;
    const path = [], r = fly(startFlight(o, p), shownTime(this) + STEP, p, this.ahead(), 760, path);
    if (this.goal === 'hole' && this.hole && p.index === 0) return Boolean(r && r.by === 'blackhole');
    if (!r || !r.caught) return false;
    // Prefer a beautiful flight close to the hole
    return !this.hole || turns > wait + 2 || path.some(q => nearHole(q, this.hole) > 0.42);
  }

  update(dt) {
    this.since += dt;
    for (this.spare += dt; this.spare >= STEP;) {
      this.spare -= STEP;
      this.step();
    }
    if (this.auto && this.state === 'orbit' && this.current !== this.planets.at(-1) && this.isGoodMoment()) this.tap();
    while (this.trail.length && this.time - this.trail[0].t > SETTINGS.trailSeconds) this.trail.shift();
    this.near = this.hole && this.state === 'fly' ? nearHole(this.ball, this.hole) : 0;
    if (this.hole) updateHole(this.hole, dt, this.state === 'fall' ? 1 : this.near);
    this.shake = Math.max(this.shake * Math.exp(-dt * 7), holeShake(this.near, this.state === 'fall' ? this.fall : null));
  }
  step() {
    remember(this);
    this.time += STEP;
    const { state, current: p, ball: b, orbit: o } = this;
    if (state === 'orbit') {
      stepOrbit(o, p, STEP);
      b.x = p.x + Math.cos(o.angle) * o.dist;
      b.y = p.y + Math.sin(o.angle) * o.dist;
      if (o.ended) return this.lose();
      if (p === this.planets.at(-1) && this.since > 1.7) return this.next();
    } else if (state === 'fly') {
      const r = stepFlight(b, STEP, this.time, this.ahead());
      if (r && r.caught) {
        this.current = r.caught;
        this.orbit = catchBall(b, r.caught);
        this.pulse = { planet: r.caught, t: this.time };
        this.set('orbit');
      } else if (r && r.by === 'blackhole') {
        this.fall = startFall(b, this.hole);
        this.set('fall');
      } else if (r) return this.lose();
      else if (b.x < -20 || b.x > W + 20 || b.y > this.planets[0].y + 200 || b.y < this.planets.at(-1).y - 260) this.set('out');
    } else if (state === 'fall') {
      if (stepFall(this.fall, b, STEP)) {
        this.shake = 13;
        this.set('gone');
      }
    } else if (this.since > (state === 'gone' ? 1.4 : 0.8)) return this.next();
    if (['orbit', 'fly', 'fall'].includes(this.state)) this.trail.push({ x: b.x, y: b.y, t: this.time });
  }
  lose() {
    this.dust = makeDust(this.ball);
    this.set('lost');
  }

  // Draws the scene with its middle at x, y
  draw(clock, x, y, scale) {
    const middle = (this.planets[0].y + this.planets.at(-1).y) / 2, shake = CALM ? 0 : this.shake;
    const now = shownTime(this), ball = shownBall(this), orbit = shownOrbit(this), inOrbit = this.state === 'orbit';
    ctx.save();
    ctx.translate(x + Math.sin(clock * 71) * shake, y + Math.cos(clock * 83) * shake);
    ctx.scale(scale, scale);
    ctx.translate(-W / 2, -middle);
    for (const p of this.planets) {
      drawPlanet(p, 1, clock, now, p === this.current && inOrbit ? orbit : null);
      for (const m of p.spaceMechanics) m.drawSpace(p, 1, now, clock);
    }
    drawPulse(this.pulse, now);
    if (inOrbit) drawHint(orbit, this.current, now, this.ahead(), 760);
    drawTrail(this.trail, now, `hsl(${this.current.hue} 80% 78%)`);
    if (['orbit', 'fly', 'fall'].includes(this.state)) drawBall(ball.x, ball.y, this.near, this.hole, this.state === 'fall' ? this.fall : null);
    if (this.state === 'lost') drawDust(this.dust, this.since);
    ctx.restore();
  }
}

// ---------- The screen ----------
const ATLAS = {
  page: null, demo: null, time: 0, icons: null,

  open() {
    this.page = null;
    this.icons ??= PAGES.map((page, i) => this.makeIcon(page, i));
  },
  // A small planet with its mechanic, always moving
  makeIcon({ id }, i) {
    const from = { index: 0, x: W / 2, y: 0, radius: 30, capture: 90 };
    const plan = { mechanics: id === 'normal' ? [] : [{ id, hard: 0.6 }], orbitSeconds: 2.2, tapWindowMs: 100, distance: { min: 235, max: 235 } };
    let p;
    do p = makePlanet(1, plan, from); while (p.rejected || p.radius < 31 || p.radius > 35);
    if (p.hole) Object.assign(p.hole, { x: 0, y: 0, pull: 104, core: 16, horizon: 26 });
    if (p.rocks) {
      p.rocks = [0, 1, 2].map(n => ({
        ...p.rocks[0], ...rockShape(SETTINGS.mechanics.asteroids.forms[n * 2]), size: 14,
        path: t => ({ x: Math.cos(t * 0.8 + n * TAU / 3) * 110, y: Math.sin(t * 0.8 + n * TAU / 3) * 110 }),
      }));
    }
    Object.assign(p, { x: 0, y: 0, hue: (195 + i * 41) % 360, pattern: ['swirl', 'stripes', 'craters', 'dots', 'plain'][i % 5] });
    return { p, o: p.orbitMechanics.length ? startOrbit(p, 1, p.capture, 1) : null };
  },
  spot(i) {
    const rows = Math.ceil(PAGES.length / 3), row = Math.floor(i / 3), inRow = Math.min(3, PAGES.length - row * 3);
    return { x: W / 2 + (i % 3 - (inRow - 1) / 2) * 128, y: 98 + (H - 100) / rows * (row + 0.4) };
  },
  openPage(i) {
    this.page = i;
    this.demo = new Demo(PAGES[i].id);
  },

  update(dt) {
    this.time += dt;
    if (this.page !== null) return this.demo.update(dt);
    for (const icon of this.icons) {
      if (icon.p.hole) updateHole(icon.p.hole, dt, 0);
      if (!icon.o) continue;
      stepOrbit(icon.o, icon.p, dt);
      if (icon.o.ended) icon.o = startOrbit(icon.p, 1, icon.p.capture, 1);
    }
  },
  down(x, y) {
    if (this.page !== null) {
      if (!this.demo.auto) this.demo.tap();
      return;
    }
    const i = PAGES.findIndex((_, n) => Math.hypot(x - this.spot(n).x, y - this.spot(n).y - 8) < 60);
    if (i >= 0 && isKnown(PAGES[i].id)) this.openPage(i);
  },
  key() { if (this.page !== null && !this.demo.auto) this.demo.tap(); },

  draw(clock) {
    drawStars(clock, 0);
    drawGlow(W / 2, -30, 260, SETTINGS.menu.atlasColor, 0.13);
    if (this.page !== null) return this.drawPage(clock);
    text('Atlas', W / 2, 32, 28, { weight: 300 });
    text(atlasProgress(), W / 2, 60, 15, { color: SETTINGS.menu.atlasColor, weight: 600 });
    drawBackButton(() => showScreen(MENU));
    PAGES.forEach((page, i) => {
      const { x, y } = this.spot(i), known = isKnown(page.id);
      ctx.save();
      ctx.translate(x, y);
      if (known) this.drawIcon(this.icons[i], clock);
      else {
        ctx.fillStyle = '#1b1e26';
        ctx.strokeStyle = '#3b404d';
        ctx.lineWidth = 1.5;
        circle(0, 0, 17);
        ctx.fill();
        ctx.stroke();
        ctx.globalAlpha = 0.6;
        circle(0, 0, 36);
        ctx.stroke();
        ctx.globalAlpha = 1;
        text('?', 0, 1, 18, { weight: 600, color: '#7b8294' });
      }
      ctx.restore();
      text(known ? page.name : `Level ${page.level + 1}`, x, y + 57, 14, { weight: known ? 600 : 400, color: known ? '#fff' : '#7b8294' });
    });
  },
  drawIcon({ p, o }, clock) {
    ctx.scale(0.4, 0.4);
    if (!p.hole) drawPlanet(p, 1, clock, this.time, o);
    for (const m of p.spaceMechanics) m.drawSpace(p, 1, this.time, clock);
    if (!o) return;
    ctx.fillStyle = '#fff';
    circle(Math.cos(o.angle) * o.dist, Math.sin(o.angle) * o.dist, 9);
    ctx.fill();
  },

  drawPage(clock) {
    const page = PAGES[this.page], d = this.demo, bottom = H - 218;
    const tall = d.planets[0].y - d.planets.at(-1).y + 215;
    d.draw(clock, W / 2, 34 + (bottom - 34) / 2, Math.min(0.95, (bottom - 50) / tall));
    // The text below always stays readable
    const shade = ctx.createLinearGradient(0, bottom - 26, 0, bottom + 8);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(1, '#000');
    ctx.fillStyle = shade;
    ctx.fillRect(0, bottom - 26, W, H);
    text(page.name, W / 2, bottom + 26, 30, { weight: 300 });
    text(`Level ${page.level + 1} · ${LEVELS[page.level].name}`, W / 2, bottom + 54, 14, { weight: 600, color: this.icons[this.page].p.color });
    if (d.auto) page.about.forEach((line, i) => text(line, W / 2, bottom + 84 + i * 22, 16, { color: SOFT }));
    else text('Tap to jump. You cannot lose here.', W / 2, bottom + 95, 16, { color: SOFT });
    drawButton(d.auto ? 'Try' : 'Watch', W / 2, H - 56, 150, 48, () => {
      d.auto = !d.auto;
      d.goal = 'caught';
      d.start();
    }, d.auto);
    drawBackButton(() => { this.page = null; });
  },
};

const atlasProgress = () => `${PAGES.filter(page => isKnown(page.id)).length}/${PAGES.length}`;
