// START: switches screens, listens to taps and runs the main loop.

const PLAY = {
  update: updateGame,
  draw: drawGame,
  down(x, y) { if (!tapButton(x, y)) tapGame(); },
  key: tapGame,
};

let screen = MENU;
let fade = 1; // a new screen appears smoothly

function showScreen(next) {
  screen = next;
  buttons = [];
  fade = 1;
  if (screen.open) screen.open();
}

// From a level back to the map, from Endless back to the menu
function leaveGame() {
  if (game.level) quitLevel();
  showScreen(game.level ? MAP : MENU);
}

// ---------- Controls ----------
function toWorld(e) {
  const box = canvas.getBoundingClientRect();
  return [(e.clientX - box.left) / box.width * W, (e.clientY - box.top) / box.height * H];
}
addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button !== 0) return;
  e.preventDefault();
  const [x, y] = toWorld(e);
  if (screen !== PLAY && tapButton(x, y)) return;
  screen.down(x, y);
});
addEventListener('pointermove', e => { if (e.isPrimary && screen.move) screen.move(...toWorld(e)); });
addEventListener('pointerup', e => { if (e.isPrimary && screen.up) screen.up(...toWorld(e)); });
addEventListener('pointercancel', () => { if (screen.drag) screen.drag = null; });
addEventListener('wheel', e => { if (screen.scrollBy) screen.scrollBy(e.deltaY); }, { passive: true });
addEventListener('keydown', e => {
  if (e.code !== 'Space' || e.repeat) return;
  e.preventDefault();
  screen.key();
});
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('resize', () => {
  resizeCanvas();
  if (game) Object.assign(game, { camera: cameraTarget(), cameraSpeed: 0 });
});

// ---------- Main loop: move and draw many times per second ----------
let last = 0;
function frame(now) {
  // If the tab was in the background, don't jump ahead
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  screen.update(dt);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  buttons = [];
  screen.draw(now / 1000);
  if (fade > 0) {
    ctx.fillStyle = `rgba(0,0,0,${fade})`;
    ctx.fillRect(0, 0, W, H);
    fade = Math.max(0, fade - dt / 0.25);
  }
  requestAnimationFrame(frame);
}

resizeCanvas();
if (screen.open) screen.open();
requestAnimationFrame(frame);
