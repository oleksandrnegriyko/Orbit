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
    const from = o ? Math.min(1, o.turned / (p.spiralTurns * TAU)) : 0;
    const angle = o ? o.angle : p.tilt, dir = o ? o.dir : 1, parts = Math.ceil(40 * p.spiralTurns * (1 - from)) + 1;
    const between = (p.orbit - p.radius) / p.spiralTurns; // the space from one turn to the next
    const thick = Math.min(6, between * 0.42);
    // One closed shape, so there are no seams: along the outer side and back along the inner side
    const trace = width => {
      ctx.beginPath();
      for (let n = 0; n <= parts * 2 + 1; n++) {
        const i = n <= parts ? n : parts * 2 + 1 - n, k = i / parts, all = from + (1 - from) * k;
        const a = angle + dir * (all - from) * p.spiralTurns * TAU;
        const d = spiralDistance(p, all) + (n <= parts ? 0.5 : -0.5) * width * (1 - 0.7 * k);
        ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
      }
      ctx.closePath();
      ctx.fill();
    };
    const fade = ctx.createRadialGradient(0, 0, p.radius, 0, 0, p.orbit); // weaker close to the planet
    fade.addColorStop(0, this.set.color + '55');
    fade.addColorStop(1, this.set.color);
    ctx.fillStyle = p.color === this.set.color ? fade : p.color;
    ctx.globalAlpha = alpha * 0.17;
    trace(Math.min(thick * 3, between * 0.95));
    ctx.globalAlpha = alpha * 0.9;
    trace(thick);
  },
});

const spiralDistance = (p, k) => p.orbit + (p.radius + SETTINGS.crashGap - p.orbit) * Math.min(k, 1);
