// GAME SETTINGS
// Change the numbers, save the file and refresh the page in the browser.
//
// The playfield is always 400 units wide, on any screen.
// from and to are the values where difficulty starts growing and where it stops (at maxScore).

const SETTINGS = {
  // ---------- TESTING ----------
  // The score to start from. Normally 0. If it is not 0, the best score is not saved.
  // 10: narrow arcs, 20: melting arcs, 30: gaps and long distances, 45: double arcs, 80: widest gaps.
  startScore: 0,

  // ---------- POINTS ----------
  points: {
    next: 1,     // caught the next planet
    flyover: 2,  // flew over a planet (this is the total, not a bonus on top)
  },

  // ---------- WHEN THINGS APPEAR (score) ----------
  unlock: { narrow: 10, melt: 20, gap: 30, far: 30, double: 45 },
  maxScore: 60,     // difficulty grows up to this score, then stays the same
  gapMaxScore: 80,  // gaps keep growing up to this score

  // ---------- ARCS ----------
  arcGap: 60,                             // normal distance between the planet and its arc
  narrowShare: { from: 0.4, to: 0.25 },   // narrow arc: share of the normal distance
  // The gap is always on the side facing the previous planet.
  gapDegrees: { from: 25, to: 100 },      // gap size in degrees: at unlock.gap and at gapMaxScore
  gapShiftMax: 40,                        // the gap is shifted left or right by up to this many degrees
  gapEdgeMax: 90,                         // no edge of the gap goes further than this: 90 = only the near side
  gapNoRepeatUntil: 50,                   // before this score two gaps never come in a row
  meltSeconds: { from: 5, to: 2.5 },      // how many seconds the arc takes to melt
  meltMinTurns: 1.2,                      // but never faster than this many turns

  arcGlow: { width: 11, strength: 0.4 },  // arc glow: width and brightness (0 turns it off)

  // Write colors with six digits after the #, as below
  arcColors: {
    normal: '#dfe6f5',  // normal: white
    narrow: '#ffb52e',  // narrow: orange
    gap: '#35c8ff',     // with a gap: light blue
    melt: '#ff5fa8',    // melting: pink
  },

  // ---------- SPIN SPEED ----------
  orbitSeconds: 2.0,      // seconds per turn at the start
  speedUp: 0.4,           // how much faster it gets by maxScore (0.4 = +40%)
  speedRandomness: 0.1,   // random slowdown of some planets (up to 10%)

  // ---------- DISTANCES ----------
  // Don't go above 330: the next planet may not fit on the screen.
  distance: { min: 205, max: 240 },
  farDistance: { min: 280, max: 330 },
  farChance: { before: 0.1, after: 0.6 }, // how often a hard planet is far away: before unlock.far and after it

  // ---------- WAVES ----------
  hardInWave: { min: 2, max: 3 },  // hard planets in a row, followed by one easy planet
  doubleChance: 0.35,              // how often two complications come at once

  // The first planets of each type in a game are big and slow: how many of them
  debutPlanets: { narrow: 1, melt: 1, gap: 3 },
  debutOrbitSeconds: 2.4,

  // ---------- FAIRNESS ----------
  // For how many milliseconds per turn a tap leads to a catch. Higher = easier.
  // If there is less time, the game picks another planet or slows the spin down.
  tapWindowMs: { easy: 220, hard: { from: 105, to: 80 } },
  // The same for arcs with a gap. Only hits on the solid part of the arc count here.
  gapTapWindowMs: { from: 120, to: 70 },

  // ---------- PLANETS AND THE BALL ----------
  planetRadius: { min: 20, max: 42 },
  narrowRadiusMin: 30,  // planets with a narrow arc are never smaller: they would be almost impossible to hit
  ballRadius: 7,
  orbitGap: 18,        // distance from the planet to the orbiting ball
  crashGap: 4,         // closer than this to the surface counts as a crash
  flightSpeed: 520,    // flight speed (units per second)
  landingSpeed: 9,     // how sharply the ball settles into orbit after a catch

  // ---------- SCREEN AND ANIMATION ----------
  planetsAhead: 3,       // how many planets to create in advance
  planetAt: 0.8,         // where the current planet sits on the screen (0 = top, 1 = bottom)
  cameraSpeed: 5,        // how fast the camera moves up
  trailSeconds: 0.45,    // trail length
  fadeSeconds: 0.5,      // how long a planet you left takes to fade
  dustSeconds: 0.5,      // how long the ball takes to crumble into dust
  dustParticles: 46,     // number of dust specks
  dustSpeed: 110,        // how far they fly apart
};
