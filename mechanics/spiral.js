// SPIRAL: the orbit slowly shrinks until the ball touches the planet.
addMechanic('spiral', {
  place: 'orbit',
  setup(p, hard) {
    p.spiralTurns = Math.max(this.set.minTurns, blend(this.set.turns, hard));
    p.orbit = p.capture - Math.min(8, p.arcGap * 0.2); // starts right under the arc
  },
  orbit(o, p) {
    const k = o.turned / (p.spiralTurns * TAU);
    o.target = spiralDistance(p, k);
    if (k >= 1) o.ended = true;
  },
  // The path the ball will follow down to the planet
  drawArc(p, alpha, start, length, o) {
    const from = o ? o.turned / (p.spiralTurns * TAU) : 0;
    const angle = o ? o.angle : p.tilt, dir = o ? o.dir : 1;
    ctx.globalAlpha = alpha * 0.55;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let k = from; k <= 1; k += 0.01) {
      const a = angle + dir * (k - from) * p.spiralTurns * TAU, d = spiralDistance(p, k);
      ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    ctx.stroke();
  },
});

const spiralDistance = (p, k) => p.orbit + (p.radius + SETTINGS.crashGap - p.orbit) * Math.min(k, 1);
