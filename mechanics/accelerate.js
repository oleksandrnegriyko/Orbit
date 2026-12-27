// ACCELERATING: every turn is faster, up to a limit.
addMechanic('accelerate', {
  name: 'Accelerating',
  about: ['Every turn is faster, up to a limit.', 'Three arrows: twice as sharp.'],
  place: 'orbit',
  setup(p, hard, from, sharp) {
    p.boost = sharp ? this.set.sharp.perTurn : blend(this.set.perTurn, hard);
    p.boostLimit = sharp ? this.set.sharp.limit : blend(this.set.limit, hard);
  },
  orbit(o, p) {
    o.speed = Math.min(p.boostLimit, p.boost ** (o.turned / TAU));
  },
  // Arrows run along the arc, faster together with the ball
  drawArc(p, alpha, start, full, o, left, clock) {
    const dir = o ? o.dir : 1, run = clock * 0.25 + (o ? o.dir * o.turned * 0.6 : 0);
    const groups = 3, arrows = p.sharp === 'accelerate' ? 3 : 2, step = 0.14;
    for (let g = 0; g < groups; g++) {
      const place = (((run + g * left / groups) % left) + left) % left;
      for (let i = 0; i < arrows; i++) {
        if (place + i * step > left && left < TAU) continue; // no arrows in a hole
        const a = start + place + i * step;
        arrow(Math.cos(a) * p.capture, Math.sin(a) * p.capture, a + dir * TAU / 4, 8);
      }
    }
  },
});
