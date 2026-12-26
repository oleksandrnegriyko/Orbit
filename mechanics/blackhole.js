// BLACK HOLE: bends the flight of the ball, but only inside its dashed circle.
addMechanic('blackhole', {
  place: 'space',
  shape(p) {
    p.room = 66;
  },
  setup(p, hard, from) {
    const set = this.set, pull = blend(set.pullRadius, hard);
    // Beside the way between the planets, never inside an arc
    for (let i = 0; i < 25; i++) {
      const k = rand(0.35, 0.65), side = rand(35, 110) * pick([1, -1]);
      const dx = p.x - from.x, dy = p.y - from.y, d = Math.hypot(dx, dy);
      const hole = { x: from.x + dx * k - dy / d * side, y: from.y + dy * k + dx / d * side, pull, force: blend(set.force, hard) };
      const free = q => Math.hypot(hole.x - q.x, hole.y - q.y) > q.capture + set.core + 14;
      if (hole.x > 30 && hole.x < WORLD_WIDTH - 30 && free(from) && free(p)) {
        p.hole = hole;
        return;
      }
    }
    p.rejected = true;
  },
  flight(b, p, dt) {
    const dx = p.hole.x - b.x, dy = p.hole.y - b.y, d = Math.hypot(dx, dy);
    if (d > p.hole.pull) return false;
    if (d < this.set.core) return true;
    b.vx += dx / d * p.hole.force * dt;
    b.vy += dy / d * p.hole.force * dt;
    return false;
  },
  drawSpace(p, alpha, t) {
    const { x, y, pull } = p.hole, core = this.set.core;
    ctx.save();
    ctx.translate(x, y);
    const shade = ctx.createRadialGradient(0, 0, core, 0, 0, pull);
    shade.addColorStop(0, 'rgba(255,255,255,.2)');
    shade.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = shade;
    circle(0, 0, pull);
    ctx.fill();
    ctx.strokeStyle = this.set.color;
    ctx.globalAlpha = alpha * 0.55;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 7]);
    ctx.lineDashOffset = t * 10;
    circle(0, 0, pull);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#000';
    circle(0, 0, core);
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  },
});
