// SPINNING GAP: the hole travels around the planet at a constant speed.
addMechanic('spin', {
  name: 'Spinning gap',
  about: ['The hole travels around the planet.', 'The arrow shows which way.'],
  place: 'arc',
  setup(p, hard) {
    const degree = TAU / 360;
    p.gapSize = blend(this.set.degrees, hard) * degree;
    p.gapSpin = blend(this.set.speed, hard) * degree * pick([1, -1]);
    p.gapAngle = rand(0, TAU);
  },
  // An arrow in the hole shows where it is going
  drawArc(p, alpha, start) {
    const a = start - p.gapSize / 2, way = Math.sign(p.gapSpin);
    arrow(Math.cos(a) * p.capture, Math.sin(a) * p.capture, a + way * TAU / 4, 7);
  },
});
