// ASTEROIDS: rocks that repeat their path between two planets. They only hit a flying ball.
addMechanic('asteroids', {
  name: 'Asteroids',
  about: ['Rocks repeat the same path.', 'They are dangerous only in flight.'],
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
    const rock = path => ({ size: between(set.size), ...rockShape(pick(set.forms)), turn: rand(-1, 1), path });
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
      const dx = b.x - at.x, dy = b.y - at.y;
      if (dx * dx + dy * dy > 900) continue; // far away
      // The hit zone is an oval that turns together with the rock
      const cos = Math.cos(rock.turn * t), sin = Math.sin(rock.turn * t), extra = SETTINGS.ballRadius * 0.6;
      const along = (dx * cos + dy * sin) / (rock.size * rock.wide * this.set.hitShare + extra);
      const across = (dy * cos - dx * sin) / (rock.size * rock.tall * this.set.hitShare + extra);
      if (along * along + across * across < 1) return true;
    }
    return false;
  },
  drawSpace(p, alpha, t) {
    const color = glowColor(p.hue, 0.7);
    for (const rock of p.rocks) {
      const at = rock.path(t), size = rock.size;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(at.x, at.y);
      drawGlow(0, 0, size * 2.5, color, 0.42);
      // Harmless crumbs around the rock
      ctx.fillStyle = color;
      for (const c of rock.crumbs) {
        const a = c.angle + t * c.speed;
        ctx.globalAlpha = alpha * 0.5;
        circle(Math.cos(a) * size * c.far, Math.sin(a) * size * c.far, c.r);
        ctx.fill();
      }
      ctx.globalAlpha = alpha;
      ctx.rotate(rock.turn * t);
      ctx.beginPath();
      for (const c of rock.shape) ctx.lineTo(c.x * size, c.y * size);
      ctx.closePath();
      ctx.fillStyle = this.set.fill;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      for (const c of rock.craters) {
        circle(c.x * size, c.y * size, c.r * size);
        ctx.fill();
      }
      ctx.restore();
    }
  },
});

// A stone of the given form
function rockShape({ wide, tall, corners, rough, waist = 0 }) {
  return {
    wide, tall,
    shape: Array.from({ length: corners }, (_, i) => {
      const a = (i + rand(-0.2, 0.2)) / corners * TAU, r = 1 + rand(-rough, rough) - waist * Math.sin(a) ** 6;
      return { x: Math.cos(a) * r * wide, y: Math.sin(a) * r * tall };
    }),
    craters: [[-0.42, -0.15, 0.22], [0.4, 0.2, 0.17], [0.05, -0.42, 0.12]].map(([x, y, r]) => (
      { x: (x + rand(-0.1, 0.1)) * wide, y: (y + rand(-0.1, 0.1)) * tall, r: r * Math.min(wide, tall) })),
    crumbs: Array.from({ length: 3 }, () => ({ angle: rand(0, TAU), far: rand(1.6, 2.2), speed: rand(-0.8, 0.8), r: rand(0.7, 1.5) })),
  };
}
