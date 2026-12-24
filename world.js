// ФАБРИКА ПЛАНЕТ: создаёт случайные планеты и следит, чтобы каждая была достижима.

const WORLD_WIDTH = 400;   // ширина поля в игровых единицах
const EDGE = 8;            // отступ зоны захвата от края экрана
const TAU = Math.PI * 2;   // полный круг
const PATTERNS = ['stripes', 'craters', 'dots', 'ring', 'swirl', 'plain'];
const ARC_TYPES = ['narrow', 'gap', 'melt'];

const random = (min, max) => min + Math.random() * (max - min);
const between = range => random(range.min, range.max);
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const mix = (range, t) => range.from + (range.to - range.from) * t;

// Насколько выросла сложность к этому счёту: 0 — только началась, 1 — максимум.
// start — счёт, с которого рост начинается (у каждого типа дуги свой).
const progress = (score, start = 0) => clamp((score - start) / (SETTINGS.maxScore - start), 0, 1);

// ---------- Геометрия полёта ----------

// Углы, под которыми проверяем прыжки: каждые полградуса. Считаем один раз для скорости
const ANGLES = Array.from({ length: 720 }, (_, i) => ({ cos: Math.cos(i / 720 * TAU), sin: Math.sin(i / 720 * TAU) }));

// Попадает ли угол в разрыв дуги
function inGap(p, angle) {
  if (!p.gapSize) return false;
  const diff = Math.atan2(Math.sin(angle - p.gapAngle), Math.cos(angle - p.gapAngle));
  return Math.abs(diff) < p.gapSize / 2;
}

const isCrash = (p, distance) => distance <= p.radius + SETTINGS.crashGap;

// Где прямой полёт пересекает линию дуги. null — пролетит мимо.
// Этим расчётом пользуются и сама игра, и проверка честности, поэтому они всегда согласны.
function crossArc(p, x, y, vx, vy) {
  const dx = p.x - x, dy = p.y - y;
  const along = dx * vx + dy * vy;             // сколько лететь до ближайшей к центру точки
  const miss = Math.abs(dx * vy - dy * vx);    // на каком расстоянии от центра пройдём
  if (miss >= p.capture) return null;
  const half = Math.sqrt(p.capture ** 2 - miss ** 2);
  const angleAt = way => Math.atan2(y + vy * way - p.y, x + vx * way - p.x);
  const at = along - half;
  return {
    along, miss, at,
    angle: angleAt(at),               // где влетает
    exitAngle: angleAt(along + half), // где вылетел бы с другой стороны
  };
}

// Что случится, если лететь из точки (x, y) по прямой (vx, vy — единичное направление).
// Возвращает первую планету из списка, которая поймает шарик или в которую он врежется.
function traceFlight(x, y, vx, vy, planets) {
  let first = null;
  for (const p of planets) {
    const cross = crossArc(p, x, y, vx, vy);
    if (!cross || cross.along <= 0 || (first && first.at < cross.at)) continue;
    if (!inGap(p, cross.angle)) first = { planet: p, at: cross.at, caught: true };
    // Влетел через разрыв: либо врежется в планету, либо его поймает дальняя сторона дуги
    else if (isCrash(p, cross.miss)) first = { planet: p, at: cross.at, caught: false };
    else if (!inGap(p, cross.exitAngle)) first = { planet: p, at: cross.at, caught: true };
  }
  return first;
}

// Сколько миллисекунд подряд за один оборот можно тапнуть и быть пойманным.
// Проверяем обе стороны вращения и берём худшую.
function tapWindowMs(from, targets) {
  const steps = ANGLES.length;
  let worst = Infinity;
  for (const dir of [1, -1]) {
    const good = [];
    for (const { cos, sin } of ANGLES) {
      const hit = traceFlight(from.x + cos * from.orbit, from.y + sin * from.orbit, -sin * dir, cos * dir, targets);
      good.push(Boolean(hit && hit.caught));
    }
    // Проходим круг дважды, чтобы не разрезать окно на стыке 0 и 360 градусов
    let run = 0, longest = 0;
    for (let i = 0; i < steps * 2; i++) {
      run = good[i % steps] ? run + 1 : 0;
      longest = Math.max(longest, run);
    }
    worst = Math.min(worst, longest);
  }
  return worst / steps * from.period * 1000;
}

// Насколько разрыв опасен: от 0 (в него не попасть) до 1 (риска достаточно, см. gapRisk).
// Проверяем обе стороны вращения: заранее неизвестно, в какую будет крутиться шарик.
function gapRisk(from, p) {
  const need = SETTINGS.gapRisk;
  let risk = 1;
    for (const dir of [1, -1]) {
    let all = 0, enter = 0, crash = 0;
    for (const { cos, sin } of ANGLES) {
      const cross = crossArc(p, from.x + cos * from.orbit, from.y + sin * from.orbit, -sin * dir, cos * dir);
      if (!cross || cross.along <= 0) continue;
      all++;
      if (!inGap(p, cross.angle)) continue;
      enter++;
      if (isCrash(p, cross.miss)) crash++;
    }
    risk = Math.min(risk, enter / all / need.enter, crash / all / need.crash);
  }
  return risk;
}

// ---------- Что за планета будет следующей ----------

// Память генератора на одну игру: какие типы уже были и сколько сложных осталось в волне
const newWave = () => ({ seen: new Set(), hardLeft: Math.round(between(SETTINGS.hardInWave)) });

const pick = list => list[Math.floor(Math.random() * list.length)];

function planPlanet(score, wave) {
  const plan = { score, types: [], easy: true, debut: false, far: false };
  const open = ARC_TYPES.filter(t => score >= SETTINGS.unlock[t]);
  if (!open.length) return plan;                 // начало игры: только обычные
  if (wave.hardLeft === 0) {                     // волна кончилась: лёгкая планета
    wave.hardLeft = Math.round(between(SETTINGS.hardInWave));
    return plan;
  }
  wave.hardLeft--;
  plan.easy = false;

  // Сначала знакомим с новыми типами, начиная с самого свежего
  const unseen = open.filter(t => !wave.seen.has(t)).sort((a, b) => SETTINGS.unlock[b] - SETTINGS.unlock[a]);
  if (unseen.length) {
    plan.debut = true;
    plan.types = [unseen[0]];
    wave.seen.add(unseen[0]);
    return plan;
  }

  plan.types = [pick(open)];
  if (score >= SETTINGS.unlock.double && Math.random() < SETTINGS.doubleChance) {
    plan.types.push(pick(open.filter(t => t !== plan.types[0])));
  }
  plan.far = Math.random() < (score >= SETTINGS.unlock.far ? SETTINGS.farChance.after : SETTINGS.farChance.before);
  return plan;
}

// ---------- Создание планеты ----------

function makePlanet(index, plan, from) {
  // Новый тип впервые показываем в самом лёгком виде
  const grown = type => plan.debut ? 0 : progress(plan.score, SETTINGS.unlock[type]);
  const has = type => plan.types.includes(type);
  const { max } = SETTINGS.planetRadius;
  const min = has('narrow') ? SETTINGS.narrowRadiusMin : SETTINGS.planetRadius.min;

  const radius = plan.debut ? max : random(min, max);
  const arcGap = SETTINGS.arcGap * (has('narrow') ? mix(SETTINGS.narrowShare, grown('narrow')) : 1);
  const capture = radius + arcGap;

  let x = WORLD_WIDTH / 2, y = 0;
  if (from) {
    // Зоны соседних планет не должны накладываться
    const wanted = between(plan.far ? SETTINGS.farDistance : SETTINGS.distance);
    const dist = Math.max(wanted, from.capture + capture + 10);
    // Сдвиг вбок случайный, но вся зона захвата остаётся на экране
    x = random(
      Math.max(EDGE + capture, from.x - dist * 0.75),
      Math.min(WORLD_WIDTH - EDGE - capture, from.x + dist * 0.75));
    y = from.y - Math.sqrt(dist * dist - (x - from.x) ** 2); // ось y направлена вниз, выше = минус
  }

  // Лёгкие планеты крутятся с начальной скоростью, сложные ускоряются со счётом
  const speed = 1 + SETTINGS.speedUp * (plan.easy && plan.score >= SETTINGS.unlock.narrow ? 0 : progress(plan.score));
  const period = plan.debut ? SETTINGS.debutOrbitSeconds
    : SETTINGS.orbitSeconds / speed * (from ? 1 + random(0, SETTINGS.speedRandomness) : 1);

  // Разрыв обращён к предыдущей планете (обычно это низ), но со случайным поворотом
  const gapSize = has('gap') ? mix(SETTINGS.gapDegrees, grown('gap')) * TAU / 360 : 0;
  // Чем дальше разрыв уходит вбок, тем чаще шарик вылетает через него обратно, поэтому есть предел.
  // У узкой дуги предела нет: иначе в неё почти не попасть
  const degree = TAU / 360;
  const wide = gapSize / 2 + SETTINGS.gapTurn * degree;
  const turn = has('narrow') ? wide : Math.min(wide, SETTINGS.gapEdgeMax * degree - gapSize / 2);
  const gapAngle = from ? Math.atan2(from.y - y, from.x - x) + random(-turn, turn) : 0;

  return {
    index, x, y, radius, capture, period, gapSize, gapAngle,
    types: plan.types, easy: plan.easy, debut: plan.debut, score: plan.score,
    orbit: radius + Math.min(SETTINGS.orbitGap, arcGap * 0.9),
    meltWanted: has('melt') ? mix(SETTINGS.meltSeconds, grown('melt')) : 0,
    needMs: plan.easy ? SETTINGS.tapWindowMs.easy : mix(SETTINGS.tapWindowMs.hard, progress(plan.score, SETTINGS.unlock.narrow)),
    hue: random(0, 360),
    pattern: pick(PATTERNS),
    tilt: random(-0.7, 0.7),
    // Случайные пятна для кратеров и точек (в долях радиуса)
    spots: Array.from({ length: 9 }, () => {
      const a = random(0, TAU), r = Math.sqrt(Math.random()) * 0.85;
      return { x: Math.cos(a) * r, y: Math.sin(a) * r, r: random(0.09, 0.24) };
    }),
    capturedAt: null, // когда шарик пойман (отсюда считаем таяние)
    leftAt: null,     // когда шарик улетел или перелетел (планета после этого гаснет)
    entered: false,   // шарик влетел внутрь через разрыв
    passed: false,    // и вылетел обратно тоже через разрыв
  };
}

// За сколько секунд растает дуга. Считаем по итоговой скорости вращения,
// чтобы времени всегда хватало на meltMinTurns оборотов.
const meltTime = p => p.meltWanted && Math.max(p.meltWanted, p.period * SETTINGS.meltMinTurns);

const firstPlanet = () => makePlanet(0, { score: 0, types: [], easy: true });

// Создаёт планету, следующую за from. before — планета перед from (если ещё есть).
function nextPlanet(before, from, score, wave) {
  const plan = planPlanet(score, wave);
  let best = null, bestShare = 0, bestValue = 0;
  // Пробуем разные случайные варианты, пока не выйдет честный
  for (let i = 0; i < 30 && bestValue < 1; i++) {
    const p = makePlanet(from.index + 1, plan, from);
    const share = tapWindowMs(from, [p]) / p.needMs;
    // Чем сильнее пришлось бы замедлять вращение, тем хуже оценка (поэтому квадрат).
    // Чем меньше риска в разрыве, тем хуже оценка: такой берём, только если лучше нет
    const value = Math.min(share, 1) ** 2 * (p.gapSize ? 0.5 + 0.5 * gapRisk(from, p) : 1);
    if (value <= bestValue) continue;
    // Новая планета не должна мешать предыдущему прыжку (помешать может только разрыв)
    if (before && p.gapSize && tapWindowMs(before, [from, p]) < before.windowNeed) continue;
    best = p;
    bestShare = share;
    bestValue = value;
  }
  // Запасной вариант, если новая планета всё время мешала: обычная дуга без разрыва не мешает никогда
  if (!best) {
    best = makePlanet(from.index + 1, { ...plan, types: [], easy: true, far: false }, from);
    bestShare = tapWindowMs(from, [best]) / best.needMs;
  }
  // Гарантия достижимости: времени на тап всё ещё мало — замедляем вращение
  if (bestShare < 1) from.period /= bestShare;
  from.windowNeed = Math.min(best.needMs, tapWindowMs(from, [best])) - 0.001;
  return best;
}
