// ФАБРИКА ПЛАНЕТ: создаёт случайные планеты и следит, чтобы каждая была достижима.

const WORLD_WIDTH = 400;   // ширина поля в игровых единицах
const ORBIT_GAP = 18;      // расстояние от поверхности планеты до шарика
const EDGE = 8;            // отступ зоны захвата от края экрана
const PATTERNS = ['stripes', 'craters', 'dots', 'ring', 'swirl', 'plain'];

const random = (min, max) => min + Math.random() * (max - min);
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const mix = (range, d) => range.easy + (range.hard - range.easy) * d;
const jitter = () => 1 + random(-SETTINGS.randomness, SETTINGS.randomness);

// Сложность прыжка номер jump (1, 2, 3...): от 0 (легко) до 1 (трудно).
function difficulty(jump) {
  const n = jump - SETTINGS.easyJumps - 1;
  if (n < 0) return 0;
  const waveNumber = Math.floor(n / SETTINGS.wave.length);
  const strength = Math.min(1, SETTINGS.waveStart + SETTINGS.waveGrowth * waveNumber);
  return clamp(SETTINGS.wave[n % SETTINGS.wave.length] * strength, 0, 1);
}

// Сколько миллисекунд за один оборот можно тапнуть и попасть из from в to.
// Шарик улетает по касательной; считаем, при каких углах она заденет зону захвата.
function tapWindowMs(from, to) {
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  const first = Math.acos(clamp((from.orbit + to.capture) / d, -1, 1));
  const last = Math.acos(clamp((from.orbit - to.capture) / d, -1, 1));
  return (last - first) / (Math.PI * 2) * from.period * 1000;
}

function makePlanet(index, x, y, capture) {
  // Планета с орбитой обязана помещаться внутри своей зоны захвата
  const radius = Math.min(random(SETTINGS.planetRadius.min, SETTINGS.planetRadius.max), capture - ORBIT_GAP - 12);
  return {
    index, x, y, capture, radius,
    orbit: radius + ORBIT_GAP,
    period: SETTINGS.orbitSeconds.easy,
    hue: random(0, 360),
    pattern: PATTERNS[Math.floor(Math.random() * PATTERNS.length)],
    tilt: random(-0.7, 0.7),
    // Случайные пятна для кратеров и точек (в долях радиуса)
    spots: Array.from({ length: 9 }, () => {
      const a = random(0, Math.PI * 2), r = Math.sqrt(Math.random()) * 0.85;
      return { x: Math.cos(a) * r, y: Math.sin(a) * r, r: random(0.09, 0.24) };
    }),
    leftAt: null, // когда шарик улетел отсюда (планета после этого гаснет)
  };
}

function firstPlanet() {
  return makePlanet(0, WORLD_WIDTH / 2, 0, SETTINGS.captureRadius.easy);
}

// Создаёт планету, следующую за from. Ось y направлена вниз, поэтому «выше» = минус.
function nextPlanet(from) {
  const jump = from.index + 1;
  const d = difficulty(jump);
  const capture = Math.min(mix(SETTINGS.captureRadius, d) * jitter(), 104);
  // Зоны соседних планет не должны накладываться
  const dist = Math.max(Math.min(mix(SETTINGS.distance, d) * jitter(), 330), from.capture + capture + 10);

  // Сдвиг вбок случайный, но вся зона захвата остаётся на экране
  const x = random(
    Math.max(EDGE + capture, from.x - dist * 0.75),
    Math.min(WORLD_WIDTH - EDGE - capture, from.x + dist * 0.75));
  const y = from.y - Math.sqrt(dist * dist - (x - from.x) ** 2);
  const to = makePlanet(jump, x, y, capture);

  // Скорость вращения from зависит от того, насколько труден прыжок с неё.
  // Самый первый оборот всегда ровно такой, как в настройках.
  from.period = mix(SETTINGS.orbitSeconds, d) * (jump === 1 ? 1 : jitter());

  // Гарантия достижимости: если времени на тап мало, замедляем вращение
  const need = mix(SETTINGS.tapWindowMs, d);
  const have = tapWindowMs(from, to);
  if (have < need) from.period *= need / have;
  return to;
}
