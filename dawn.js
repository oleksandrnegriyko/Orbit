// DAWN: the screen after a finished level. The flash of the finish line turns into a sunrise
// over the planet of this level, in its color.

const nextLevel = level => LEVELS[LEVELS.indexOf(level) + 1];

function updateDawn(dt) {
  const next = nextLevel(game.level);
  game.finish.after += dt;
  if (next) prepareLevel(next, 4); // a good moment to get the next level ready
}

function drawDawn(clock) {
  const { level, jumps, finish: { after, white, flawless } } = game, isCore = level === CORE;
  const color = isCore && flawless ? GOLD : levelColor(level), next = nextLevel(level), grow = 1 - clamp(after / 1.6, 0, 1);
  const show = (from, seconds) => clamp((after - from) / seconds, 0, 1);
  drawStars(clock, 0);
  drawSunrise(color, 1 - grow ** 3, after);

  ctx.globalAlpha = show(0.4, 0.5);
  text(isCore ? 'Journey complete' : 'Level complete', W / 2, H * 0.18 - 34, 16, { color: SOFT });
  text(level.name, W / 2, H * 0.18 + 6, 42, { weight: 200 });
  const shown = show(0.6, 0.6);
  ctx.globalAlpha = shown;
  if (isCore) drawCoreResult(H * 0.18 + 92, after, clock);
  else text(`${Math.round(jumps * shown)} jumps`, W / 2, H * 0.18 + 50, 18, { color });

  ctx.globalAlpha = shown;
  if (next) {
    const y = H * 0.74, push = 37 + Math.sin(clock * 3) * 2.5;
    text('Next', W / 2 - 8, y, 32, { weight: 300 });
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(W / 2 + push, y - 8);
    ctx.lineTo(W / 2 + push + 8, y);
    ctx.lineTo(W / 2 + push, y + 8);
    ctx.stroke();
    text(next.name, W / 2, y + 32, 16, { color: SOFT });
  }
  const again = H * (next ? 0.91 : 0.74);
  text('Again', W / 2, again, next ? 17 : 32, next ? { color: SOFT } : { weight: 300 });
  // Nothing can be pressed before it is seen
  if (shown > 0.3) {
    if (next) buttons.push({ x: W / 2 - 110, y: H * 0.74 - 38, w: 220, h: 92, action: () => MAP.openAfter(level) });
    buttons.push({ x: W / 2 - 70, y: again - 28, w: 140, h: 56, action: () => MAP.launch(LEVELS.indexOf(level)) });
    drawBackButton(() => showScreen(MAP));
  }
  ctx.globalAlpha = 1;

  // What is left of the flash
  ctx.fillStyle = `rgba(255,255,255,${white * (1 - show(0, 0.7)) ** 2})`;
  ctx.fillRect(0, 0, W, H);
}

// The edge of a huge planet and a small white sun moving along it. rise: from 0 to 1
function drawSunrise(color, rise, time) {
  const R = 520, x = W / 2, top = H * (0.86 - 0.26 * rise), y = top + R;
  const a = 0.34 * Math.sin(time * 0.35) - TAU / 4, sun = { x: x + Math.cos(a) * R, y: y + Math.sin(a) * R };
  drawGlow(x, top + 10, 330 * rise + 60, color, 0.5 * rise);
  drawGlow(sun.x, sun.y, 170, '#ffffff', 0.5 * rise);
  ctx.fillStyle = '#000';
  circle(x, y, R);
  ctx.fill();
  // Light under the edge
  const inside = ctx.createRadialGradient(x, y, R - 60, x, y, R);
  inside.addColorStop(0, color + '00');
  inside.addColorStop(1, color + '38');
  ctx.fillStyle = inside;
  ctx.fill();
  // The edge is bright near the sun and dark far from it
  for (const [far, tone, width] of [[280, color, 5], [170, '#ffffff', 2.5]]) {
    const edge = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, far);
    edge.addColorStop(0, tone);
    edge.addColorStop(1, tone + '00');
    ctx.strokeStyle = edge;
    ctx.lineWidth = width;
    circle(x, y, R - width / 2 + 1);
    ctx.stroke();
  }
  drawGlow(sun.x, sun.y, 40, '#ffffff', 0.9);
  ctx.fillStyle = '#fff';
  circle(sun.x, sun.y, 7);
  ctx.fill();
}
