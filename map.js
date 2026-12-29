// JOURNEY MAP: levels are planets joined into a constellation, from the bottom up.

const nodeAt = i => ({ x: SETTINGS.map.x[i % SETTINGS.map.x.length], y: -i * SETTINGS.map.spacing });
const nodeRadius = i => i === LEVELS.length - 1 ? 34 : 25;

const MAP = {
  picker: createPicker(i => ({ ...nodeAt(i), r: nodeRadius(i) + 13 }), Math.min(journey.done, LEVELS.length - 1)),
  scroll: 0, speed: 0, drag: null, unlock: 1, playNext: false,
  looks: LEVELS.map((level, i) => ({ // The Core has no belt, because it has a ring of waves
    hue: (i * 47 + 200) % 360, tilt: 0.3 - (i % 3) * 0.3,
    radius: nodeRadius(i), pattern: i % 3 === 1 && level !== CORE ? 'ring' : 'plain', spots: [], // simple looks keep the numbers readable
  })),

  open() {
    const newest = Math.min(journey.done, LEVELS.length - 1);
    this.unlock = justUnlocked ? 0 : 1; // draw the line to the new level first
    if (justUnlocked) this.jumpTo(newest - 1);
    else if (!isOpen(this.picker.chosen)) this.jumpTo(newest);
    justUnlocked = false;
    this.picker.launch = null;
    this.playNext = false;
    this.scroll = this.limit(nodeAt(this.picker.chosen).y - H * 0.55);
    this.speed = 0;
    this.drag = null;
  },
  // After a finished level the ball flies to the following one, and it starts by itself
  openAfter(level) {
    const next = LEVELS.indexOf(level) + 1, replay = !justUnlocked;
    showScreen(this);
    this.playNext = true;
    if (!replay) return; // the line to the new level lights up first, see update
    this.jumpTo(next - 1);
    this.scroll = this.limit(nodeAt(next - 1).y - H * 0.55);
    updatePicker(this.picker, 0);
    this.flyTo(next);
  },
  flyTo(i) {
    flyPicker(this.picker, i, this.playNext ? () => this.launch(i) : null);
  },
  jumpTo(i) {
    Object.assign(this.picker, { chosen: i, flown: 1, trail: [] });
  },
  limit(y) {
    return clamp(y, nodeAt(LEVELS.length - 1).y - 185, Math.max(nodeAt(LEVELS.length - 1).y - 185, 150 - H));
  },

  update(dt) {
    if (this.unlock < 1) {
      this.unlock = Math.min(1, this.unlock + dt / SETTINGS.map.unlockSeconds);
      if (this.unlock === 1) this.flyTo(Math.min(journey.done, LEVELS.length - 1));
    }
    updatePicker(this.picker, dt);
    prepareLevel(LEVELS[this.picker.chosen], this.picker.flown < 1 ? 2 : 4);
    if (!this.drag) {
      this.scroll = this.limit(this.scroll + this.speed * dt);
      this.speed *= Math.exp(-dt * 4);
      // Follow the ball when it flies to another level
      if (this.picker.flown < 1) {
        this.scroll += (this.limit(nodeAt(this.picker.chosen).y - H * 0.55) - this.scroll) * (1 - Math.exp(-dt * 6));
      }
    }
  },

  // A short touch is a tap, a long movement scrolls the map
  down(x, y) { this.drag = { x, y, last: y, moved: false, time: performance.now() }; },
  move(x, y) {
    const d = this.drag;
    if (!d) return;
    if (Math.hypot(x - d.x, y - d.y) > 9) d.moved = true;
    if (!d.moved) return;
    const now = performance.now();
    this.scroll = this.limit(this.scroll - (y - d.last));
    this.speed = clamp(-(y - d.last) / Math.max(8, now - d.time) * 1000, -2500, 2500);
    d.last = y;
    d.time = now;
  },
  up(x, y) {
    const d = this.drag;
    this.drag = null;
    if (!d || d.moved || this.unlock < 1) return;
    this.speed = 0;
    const i = LEVELS.findIndex((_, n) => {
      const node = nodeAt(n), dy = y + this.scroll - node.y;
      return Math.hypot(x - node.x, dy) < nodeRadius(n) + 24;
    });
    if (i >= 0 && isOpen(i)) pickPlanet(this.picker, i, () => this.launch(i));
  },
  scrollBy(amount) { this.scroll = this.limit(this.scroll + amount); },
  key() { if (this.unlock === 1) pickPlanet(this.picker, this.picker.chosen, i => this.launch(i)); },
  launch(i) {
    startLevel(LEVELS[i]);
    game.choosing = LEVELS[i] === CORE && checkpoint.wave > 0;
    showScreen(PLAY);
  },

  draw(clock) {
    drawStars(clock, this.scroll);
    ctx.save();
    ctx.translate(0, -this.scroll);
    // Lines of the constellation
    for (let i = 1; i < LEVELS.length; i++) {
      const a = nodeAt(i - 1), b = nodeAt(i), newest = i === journey.done && this.unlock < 1;
      this.drawLine(a, b, 'rgba(255,255,255,.13)', 1);
      if (i > journey.done) continue;
      const part = newest ? Math.min(1, this.unlock * 1.4) : 1, color = levelColor(LEVELS[i - 1]);
      this.drawLine(a, b, color + '2b', part, 8);  // a soft glow around the line
      this.drawLine(a, b, 'rgba(255,255,255,.8)', part);
      // A spark runs along the line
      const k = (clock * 0.22 + i * 0.37) % 1;
      if (k < part) drawGlow(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, 13, '#ffffff', Math.sin(k * Math.PI));
    }
    LEVELS.forEach((level, i) => this.drawLevel(level, i, clock));
    drawPicker(this.picker, levelColor(LEVELS[this.picker.chosen]));
    ctx.restore();

    const shade = ctx.createLinearGradient(0, 0, 0, 96);
    shade.addColorStop(0, 'rgba(0,0,0,.95)');
    shade.addColorStop(0.65, 'rgba(0,0,0,.7)');
    shade.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, 96);
    text('Journey', W / 2, 34, 24, { weight: 300 });
    drawBackButton(() => showScreen(MENU));
  },
  drawLine(a, b, color, part, width = 1.5) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(a.x + (b.x - a.x) * part, a.y + (b.y - a.y) * part);
    ctx.stroke();
  },
  drawLevel(level, i, clock) {
    const { x, y } = nodeAt(i), r = nodeRadius(i), color = levelColor(level);
    if (y - this.scroll < -90 || y - this.scroll > H + 90) return;
    // The newest planet lights up when the line reaches it
    const lit = !isOpen(i) ? 0 : i === journey.done && this.unlock < 1 ? clamp((this.unlock - 0.65) / 0.35, 0, 1) : 1;
    ctx.save();
    ctx.translate(x, y);
    circle(0, 0, r);
    ctx.fillStyle = '#23262f';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#3b404d';
    ctx.stroke();
    if (lit > 0) {
      ctx.globalAlpha = lit;
      drawGlow(0, 0, r * 2.9 + (1 - lit) * 50, color, 0.65 + 0.08 * Math.sin(clock * 1.5 + i));
      if (level === CORE && journey.flawless) drawGlow(0, 0, 120, GOLD, 0.5);
      drawBody(this.looks[i], color);
      if (level === CORE) drawWaveRing(r + 13, isCoreDone() ? CORE.waves.length : checkpoint.wave, journey.flawless ? 1 : 0);
    }
    ctx.restore();
    // Dark numbers are easy to read on every color
    text(i + 1, x, y + 1, r * 0.85, { weight: 700, color: lit > 0.5 ? '#0b0d12' : '#6b7180' });
    const right = x < W / 2, side = x + (right ? 1 : -1) * (r + (level === CORE ? 34 : 26)), align = right ? 'left' : 'right';
    const mark = level === CORE && lit > 0.5 ? coreMark() : null;
    text(level.name, side, y - (mark ? 10 : 0), 17, { weight: 600, align, color: lit > 0.5 ? '#fff' : '#6b7180' });
    if (mark) text(mark.text, side, y + 13, 15, { weight: 600, align, color: mark.color });
  },
};
