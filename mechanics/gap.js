// GAP: a hole on the side facing the previous planet. The ball flies in through it.
addMechanic('gap', {
  name: 'Gap',
  about: ['Fly in through the hole, and the far', 'side catches you. Or you hit the planet.'],
  place: 'arc',
  setup(p, hard, from) {
    const degree = TAU / 360;
    p.gapSize = blend(this.set.degrees, hard) * degree;
    // Shifted left or right, but never onto the far side
    const shift = Math.min(this.set.shiftMax * degree, TAU / 4 - p.gapSize / 2);
    p.gapAngle = Math.atan2(from.y - p.y, from.x - p.x) + rand(-shift, shift);
  },
});
