// REVERSE: the ball changes direction every couple of turns and blinks before it does.
addMechanic('reverse', {
  place: 'orbit',
  setup(p, hard) {
    p.reverseTurns = blend(this.set.turns, hard);
  },
  orbit(o, p, dt) {
    o.leg += dt / p.period; // turns made in this direction
    if (o.leg >= p.reverseTurns) {
      o.leg = 0;
      o.dir = -o.dir;
    }
    o.warn = (p.reverseTurns - o.leg) * p.period < this.set.warnSeconds;
  },
  // Two arrows pointing opposite ways
  drawArc(p, alpha, start, length) {
    const middle = start + length / 2;
    for (const side of [1, -1]) {
      const a = middle + side * 0.16;
      arrow(Math.cos(a) * p.capture, Math.sin(a) * p.capture, a + side * TAU / 4, 7);
    }
  },
});
