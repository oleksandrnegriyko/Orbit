// THE CORE: the final level. Waves, checkpoints, losses and the mark for finishing it.

const CORE = LEVELS.find(level => level.waves);

// ---------- Attempts and the checkpoint ----------
// An attempt starts at the first wave with no losses. The checkpoint remembers the attempt that got
// the farthest: its wave and its losses. Continue goes on with that attempt, Start over begins another one,
// which takes the checkpoint over when it gets just as far. So the checkpoint is never lost.
const checkpoint = { wave: 0, losses: 0 };
if (journey.core) {
  checkpoint.wave = journey.core.wave || 0;
  checkpoint.losses = journey.core.losses ?? (journey.core.clean === false ? 1 : 0); // saved by an older version
}

function checkpointPlanet(level) {
  checkpoint.wave = Math.max(checkpoint.wave, Math.min(level.waves.length, SETTINGS.test.coreWave) - 1);
  return checkpoint.wave * level.wavePlanets;
}

function startAttempt() {
  const goesOn = checkpoint.wave > 0 && game.current.index === checkpoint.wave * CORE.wavePlanets;
  game.losses = goesOn ? checkpoint.losses : 0;
  game.ownsCheckpoint = goesOn;
  game.waveSince = 0;
}

// Called on every catch: each wave ends with a checkpoint
function reachPlanet(index, old) {
  const wave = waveOf(index);
  if (wave === waveOf(old)) return;
  game.flash = game.waveSince = game.time;
  if (wave < checkpoint.wave) return; // the saved checkpoint is farther
  checkpoint.wave = wave;
  checkpoint.losses = game.losses;
  game.ownsCheckpoint = true;
  saveJourney();
}

function countLoss() {
  game.losses++;
  if (!game.ownsCheckpoint) return; // nothing to go on with: the next attempt starts from zero
  checkpoint.losses = game.losses;
  saveJourney();
}

// Leaving in the middle of a wave counts as a loss
function quitCore() {
  const { mode, current } = game;
  if (mode === 'fly' || (mode === 'orbit' && current.index % CORE.wavePlanets)) countLoss();
}

function completeCore() {
  game.finish.losses = game.losses;
  game.finish.flawless = game.losses === 0;
  if (game.finish.flawless) journey.flawless = true;
  checkpoint.wave = checkpoint.losses = 0; // the next visit starts from the beginning
}

const waveOf = index => Math.min(Math.floor(index / CORE.wavePlanets), CORE.waves.length - 1);
const isCoreDone = () => journey.done >= LEVELS.length;

// ---------- Continue or Start over ----------
// The choice appears after a loss and when the level is opened from the map, if there is a checkpoint
const mustChoose = () => game.level === CORE && checkpoint.wave > 0 && (game.choosing || game.mode === 'dead');

function openCore(over) {
  startLevel(CORE, over);
  showScreen(PLAY); // also ignores an accidental second tap
}

function drawChoice(y) {
  const { name } = CORE.waves[checkpoint.wave];
  drawButton('Continue', W / 2, y, 250, 66, () => openCore(false), true, `Wave ${checkpoint.wave + 1} · ${name}`);
  drawButton('Start over', W / 2, y + 90, 250, 66, () => openCore(true), false, 'Wave 1, your checkpoint is kept');
}

// Over the darkened level when it is opened from the map
function drawCoreEntrance() {
  const y = H * 0.27;
  ctx.fillStyle = 'rgba(0,0,0,.8)';
  ctx.fillRect(0, 0, W, H);
  text(CORE.name, W / 2, y, 46, { weight: 200 });
  text('Where do you want to start?', W / 2, y + 62, 20, { color: SOFT });
  drawWaveBar(y + 104, checkpoint.wave);
  drawChoice(y + 180);
  drawBackButton(leaveGame);
}

// ---------- Look ----------
// Under the name on the map
function coreMark() {
  if (journey.flawless) return { text: '★ Flawless', color: GOLD };
  if (isCoreDone()) return { text: 'Complete', color: '#fff' };
  return checkpoint.wave ? { text: `Wave ${checkpoint.wave + 1}`, color: CORE.waves[checkpoint.wave].color } : null;
}

// Five short lines: the finished waves and the current one are in color
function drawWaveBar(y, now) {
  const width = 40, gap = 8, count = CORE.waves.length, left = (W - count * width - (count - 1) * gap) / 2;
  const before = ctx.globalAlpha;
  CORE.waves.forEach(({ color }, i) => {
    const x = left + i * (width + gap);
    if (i === now) drawGlow(x + width / 2, y, 26, color, 0.6);
    ctx.globalAlpha = before * (i < now ? 0.6 : 1);
    ctx.fillStyle = i <= now ? color : '#343947';
    ctx.beginPath();
    ctx.roundRect(x, y - 2, width, 4, 2);
    ctx.fill();
  });
  ctx.globalAlpha = before;
}

// The name of the wave at its start
function drawWaveName() {
  const t = game.time - game.waveSince, seconds = SETTINGS.waveNameSeconds;
  if (t > seconds) return;
  const wave = waveOf(game.current.index), { name, color } = CORE.waves[wave];
  ctx.globalAlpha = clamp(t * 4, 0, 1) * clamp((seconds - t) * 2.5, 0, 1);
  drawGlow(W / 2, 124, 120, color, 0.35);
  drawPill(`Wave ${wave + 1} · ${name}`, 124, 42, 19, color, true);
  ctx.globalAlpha = 1;
}

// A ring of five parts, one for each wave. gold: from 0 to 1, the whole ring for Flawless
function drawWaveRing(r, passed, gold = 0) {
  const before = ctx.globalAlpha, width = 3, part = TAU / CORE.waves.length;
  ctx.save();
  ctx.lineCap = 'round';
  if (gold < 1) CORE.waves.forEach(({ color }, i) => {
    const start = i * part - TAU / 4 + 0.095, lit = clamp(passed - i, 0, 1);
    ctx.beginPath();
    ctx.arc(0, 0, r, start, start + part - 0.19);
    ctx.globalAlpha = before * (1 - gold);
    ctx.strokeStyle = '#343947';
    ctx.lineWidth = width;
    ctx.stroke();
    if (!lit) return;
    ctx.strokeStyle = color;
    ctx.globalAlpha = before * (1 - gold) * lit;
    ctx.stroke();
    ctx.globalAlpha *= 0.25;
    ctx.lineWidth = width * 3.2;
    ctx.stroke();
  });
  ctx.globalAlpha = before * gold;
  if (gold > 0) drawGoldRing(r, width + 0.8);
  ctx.restore();
}

const corePlanet = { radius: 17, hue: 0, tilt: 0, pattern: 'plain', spots: [] };

// The last screen: the parts of the ring light up one by one. Without losses the ring turns to gold
function drawCoreResult(y, after, clock) {
  const { losses, flawless } = game.finish, before = ctx.globalAlpha, r = 33, a = clock * TAU / SETTINGS.menu.orbitSeconds;
  const passed = (after - 0.8) / 0.22, gold = flawless ? clamp((after - 2.1) / 0.6, 0, 1) : 0, told = clamp((after - 2) / 0.5, 0, 1);
  ctx.save();
  ctx.translate(W / 2, y);
  drawGlow(0, 0, 70 + 20 * gold, gold > 0.5 ? GOLD : '#ffffff', 0.35);
  drawBody(corePlanet, '#ffffff');
  drawWaveRing(r, passed, gold);
  drawGlow(Math.cos(a) * r, Math.sin(a) * r, 15, '#ffffff', 0.8);
  ctx.fillStyle = '#fff';
  circle(Math.cos(a) * r, Math.sin(a) * r, 4.4);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = before * told;
  if (flawless) {
    text('Flawless', W / 2, y + 68, 26, { weight: 600, color: GOLD });
    text('Not a single loss', W / 2, y + 94, 15, { color: SOFT });
  } else {
    text(`Losses: ${losses}`, W / 2, y + 66, 20, { weight: 600 });
    if (!journey.flawless) text('Finish with none to get Flawless', W / 2, y + 92, 15, { color: SOFT });
  }
}
