// REVERSE: the ball changes direction every couple of turns and blinks before it does.
addMechanic('reverse', {
  name: 'Reverse',
  about: ['The ball blinks, then turns back.', 'Double arrows: it happens more often.'],
  place: 'orbit',
  setup(p, hard, from, sharp) {
    const { turns, sharp: strong } = this.set;
    p.reverseTurns = blend(sharp ? strong.turns : turns, hard);
    // The way back is shorter in the sharp version. So the ball slowly moves around the planet
    // and never swings forever over the side with no good moment to jump
    p.reverseBack = sharp ? strong.back : 1;
    p.reverseFirst = sharp ? strong.first : 1;
  },
  orbit(o, p, dt) {
    const leg = p.reverseTurns * (o.legs === 0 ? p.reverseFirst : o.legs % 2 ? p.reverseBack : 1);
    o.leg += dt / p.period; // turns made in this direction
    if (o.leg >= leg) {
      o.leg = 0;
      o.legs++;
      o.dir = -o.dir;
    }
    o.warn = (leg - o.leg) * p.period < Math.min(this.set.warnSeconds, leg * p.period * 0.4);
  },
  // Arrows pointing opposite ways: double ones in the sharp version
  drawArc(p, alpha, start, full) {
    const middle = start + full / 2, arrows = p.sharp === 'reverse' ? 2 : 1;
    for (const side of [1, -1]) {
      for (let i = 0; i < arrows; i++) {
        const a = middle + side * (0.13 + i * 0.15);
        arrow(Math.cos(a) * p.capture, Math.sin(a) * p.capture, a + side * TAU / 4, 8);
      }
    }
  },
});
