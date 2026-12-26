// ASTEROIDS: rocks that repeat their path between two planets. They only hit a flying ball.
addMechanic('asteroids', {
  place: 'space',
  shape(p) {
    p.room = 62;
  },
  setup(p, hard, from) {
    const set = this.set, loop = blend(set.loopSeconds, hard) * rand(0.9, 1.1);
    // The middle of the free space between the two arcs
    const d = Math.hypot(from.x - p.x, from.y - p.y);
    const k = (p.capture + (d - p.capture - from.capture) / 2) / d;
    const mid = { x: p.x + (from.x - p.x) * k, y: p.y + (from.y - p.y) * k };
    const rock = path => ({ size: between(set.size), shape: rockShape(), turn: rand(-1, 1), path });
    const way = pick([1, -1]), shift = rand(0, 1);
    const kind = pick(['across', 'ring', 'belt']);

    const spread = kind === 'ring' ? p.capture + 45 : 40, center = kind === 'ring' ? p.y : mid.y;
    p.rocksTop = center - spread;
    p.rocksBottom = center + spread;

    if (kind === 'across') {
      // Back and forth across the way
      const count = hard > 0.5 ? 2 : 1;
      p.rocks = Array.from({ length: count }, (_, i) => rock(t => ({
        x: WORLD_WIDTH / 2 + 165 * Math.sin((t / loop + shift + i / count) * TAU) * way,
        y: mid.y + (i - (count - 1) / 2) * 26,
      })));
    } else if (kind === 'ring') {
      // Around the next planet
      const count = Math.round(blend(set.ringCount, hard)), r = p.capture + 24;
      p.rocks = Array.from({ length: count }, (_, i) => rock(t => {
        const a = way * (t / loop + shift + i / count) * TAU;
        return { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r };
      }));
    } else {
      // A belt with an opening that drifts sideways and comes back from the other side
      const step = 42, count = 9, length = step * count + blend(set.beltOpening, hard);
      p.rocks = Array.from({ length: count }, (_, i) => rock(t => {
        const place = (t / (loop * 1.6) + shift) * length * way + i * step;
        return { x: ((place % length) + length) % length - 40, y: mid.y + (i % 2 ? 5 : -5) };
      }));
    }
  },
  flight(b, p, dt, t) {
    if (b.y > p.rocksBottom || b.y < p.rocksTop) return false; // far from the rocks
    for (const rock of p.rocks) {
      const at = rock.path(t);
      const reach = rock.size * this.set.hitShare + SETTINGS.ballRadius * 0.6;
      if ((b.x - at.x) ** 2 + (b.y - at.y) ** 2 < reach * reach) return true;
    }
    return false;
  },
  drawSpace(p, alpha, t) {
    for (const rock of p.rocks) {
      const at = rock.path(t);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(at.x, at.y);
      ctx.rotate(rock.turn * t);
      ctx.beginPath();
      for (const c of rock.shape) ctx.lineTo(c.x * rock.size, c.y * rock.size);
      ctx.closePath();
      ctx.fillStyle = this.set.fill;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = this.set.color;
      ctx.stroke();
      ctx.restore();
    }
  },
});

// An angular stone
function rockShape() {
  const corners = 7;
  return Array.from({ length: corners }, (_, i) => {
    const a = (i + rand(-0.25, 0.25)) / corners * TAU, r = rand(0.8, 1.12);
    return { x: Math.cos(a) * r, y: Math.sin(a) * r };
  });
}
