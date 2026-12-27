// SPIRAL: the orbit slowly shrinks until the ball touches the planet.
addMechanic('spiral', {
  name: 'Spiral',
  about: ['The orbit shrinks with every turn.', 'The shorter the tail, the less time.'],
  place: 'orbit',
  setup(p, hard, from, sharp) {
    p.spiralTurns = blend(sharp ? this.set.sharp.turns : this.set.turns, hard);
    p.orbit = p.capture - Math.min(8, p.arcGap * 0.2); // starts right under the arc
  },
  orbit(o, p) {
    const k = o.turned / (p.spiralTurns * TAU);
    o.target = spiralDistance(p, k);
    if (k >= 1) o.ended = true;
  },
  // The path down to the planet: a glowing tail, thick at the ball and thin at the end
  drawArc(p, alpha, start, full, o) {
    const from = o ? o.turned / (p.spiralTurns * TAU) : 0;
    const angle = o ? o.angle : p.tilt, dir = o ? o.dir : 1, parts = Math.ceil(26 * p.spiralTurns * (1 - from));
    const points = Array.from({ length: parts + 1 }, (_, i) => {
      const k = from + (1 - from) * i / parts;
      const a = angle + dir * (k - from) * p.spiralTurns * TAU, d = spiralDistance(p, k);
      return { x: Math.cos(a) * d, y: Math.sin(a) * d };
    });
    const thick = Math.min(6, p.arcGap * 0.1 + 1);
    ctx.lineCap = 'butt';
    for (const [wide, strong] of [[3, 0.16], [1, 0.9]]) { // the glow, then the tail itself
      for (let i = 0; i < parts; i++) {
        const k = i / parts;
        ctx.globalAlpha = alpha * strong * (1 - 0.6 * k);
        ctx.lineWidth = thick * (1 - 0.7 * k) * wide;
        ctx.beginPath();
        ctx.moveTo(points[i].x, points[i].y);
        ctx.lineTo(points[i + 1].x, points[i + 1].y);
        ctx.stroke();
      }
    }
  },
});

const spiralDistance = (p, k) => p.orbit + (p.radius + SETTINGS.crashGap - p.orbit) * Math.min(k, 1);
