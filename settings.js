// GAME SETTINGS
// Change the numbers, save the file and refresh the page in the browser.
//
// The playfield is always 400 units wide, on any screen.
// Where there is easy and hard, the game picks a value between them.

const SETTINGS = {
  // ---------- TESTING (everything off by default) ----------
  // While any of these is on, nothing is saved on the device.
  test: {
    unlockAll: false,      // true: every Journey level is open
    coreWave: 1,           // 1 to 5: which wave of the final level to start from
    startAtFinish: false,  // true: a level starts on its last planet, right before the finish line
    onlySharp: false,      // Endless: mechanics always come in their sharp version, if they have one
    onlyMechanic: '',      // Endless shows only this one, for example 'spiral'. Names are in mechanics below
  },

  // ---------- POINTS ----------
  points: [1, 2, 3],       // the next planet, flying over one, flying over two or more
  popupColors: ['#ffffff', '#ffffff', '#FFE27A'],

  // ---------- MECHANICS ----------
  // enabled: false removes a mechanic from the whole game.
  // danger: when an arc has several complications, the highest one gives it its color.
  normalColor: '#C9D3E6',
  mechanics: {
    narrow: {
      enabled: true, danger: 1, color: '#35E0FF',
      share: { easy: 0.4, hard: 0.25 },      // share of the normal distance between planet and arc
    },
    melt: {
      enabled: true, danger: 6, color: '#FF8A2B',
      seconds: { easy: 5, hard: 2.6 },       // how long the arc takes to melt
      minTurns: 1.3,                         // but never faster than this many turns
    },
    gap: {
      enabled: true, danger: 4, color: '#A97BFF',
      degrees: { easy: 35, hard: 100 },      // size of the hole
      shiftMax: 40,                          // the hole is shifted left or right by up to this many degrees
      windowShare: 1.2,                      // the right moment to tap lasts longer than usual
    },
    accelerate: {
      enabled: true, danger: 2, color: '#B6F23C',
      perTurn: { easy: 1.15, hard: 1.35 },   // how many times faster after each turn
      limit: { easy: 1.5, hard: 1.9 },       // top speed compared to the start
      sharp: { perTurn: 1.8, limit: 2.4 },   // three arrows instead of two
    },
    reverse: {
      enabled: true, danger: 3, color: '#2EE6A6',
      turns: { easy: 2, hard: 1 },           // turns between direction changes
      // Double arrows. The first turn back comes early, and every second leg is shorter
      sharp: { turns: { easy: 0.8, hard: 0.6 }, first: 0.5, back: 0.75 },
      warnSeconds: 0.5,                      // blinks this long before the change
    },
    spin: {
      enabled: true, danger: 5, color: '#FF5FC4',
      degrees: { easy: 40, hard: 95 },       // size of the hole
      speed: { easy: 30, hard: 75 },         // how fast the hole moves, degrees per second
    },
    spiral: {
      enabled: true, danger: 7, color: '#4D7BFF',
      turns: { easy: 4, hard: 2 },           // turns until the ball touches the planet
      sharp: { turns: { easy: 1.3, hard: 1.15 } }, // a short tail
    },
    asteroids: {
      enabled: true, color: '#A9B2C6', fill: '#4b5160', // the outline has the color of the planet
      size: { min: 8, max: 15 },
      hitShare: 0.82,                        // the hit zone is a little smaller than the rock
      // Forms: width and height, corners, how uneven
      forms: [
        { name: 'round', wide: 1, tall: 1, corners: 11, rough: 0.07 },
        { name: 'angular', wide: 1.05, tall: 0.92, corners: 7, rough: 0.17 },
        { name: 'long', wide: 1.35, tall: 0.68, corners: 9, rough: 0.1 },
        { name: 'shard', wide: 1.2, tall: 0.72, corners: 5, rough: 0.16 },
        { name: 'double', wide: 1.35, tall: 0.82, corners: 14, rough: 0.05, waist: 0.3 },
      ],
      loopSeconds: { easy: 6.5, hard: 4 },   // time for a rock to repeat its path
      ringCount: { easy: 1, hard: 3 },       // rocks circling the next planet
      beltOpening: { easy: 170, hard: 115 }, // width of the free space in a belt
      freeEveryTurns: 2.5,                   // a free moment to jump comes at least this often
    },
    blackhole: {
      enabled: true, color: '#ffffff',
      distance: { min: 325, max: 385 },      // to the next planet: there must be a way around
      pullRadius: { easy: 96, hard: 116 },   // the circle of dust: no pull outside it
      bend: { edge: 0.4, center: 2.2 },      // how strongly the flight bends at the border and in the center
      coreShare: 0.145,                      // the black center, compared to the circle
      horizonShare: 0.245,                   // closer than this the ball is swallowed
      aside: { min: 8, max: 50 },            // how far from the straight way it stands
      windowShare: 1.35,                     // the right moment to tap must last longer than usual
      swallowSeconds: 0.75,
      dust: 180,                             // specks of dust
      // Dots of the future flight. danger: this way the ball crashes or gets swallowed
      hint: { size: 2.4, color: '#ffffff', danger: '#ff6474' },
    },
  },
  // These never appear together. (Of the sharp versions there is at most one per jump)
  neverTogether: [
    ['melt', 'spiral'], ['accelerate', 'reverse'], ['blackhole', 'asteroids'], ['gap', 'spin'],
  ],

  // ---------- ENDLESS ----------
  endless: {
    // How often a jump has 0, 1, 2 or 3 complications (any numbers, compared to each other)
    complications: [28, 38, 27, 6.6],
    maxPerArc: 2,                            // complications on one arc
    sharpChance: 0.3,                        // how often a mechanic comes in its sharp version, one per jump at most
    orbitSeconds: { min: 1.5, max: 2.4 },
    distance: { min: 205, max: 330 },
    tapWindowMs: 95,                         // see FAIRNESS
  },

  // ---------- JOURNEY ----------
  journey: {
    // Three parts of a level: up to which planet, how hard (0 to 1), and how fast
    parts: [
      { until: 4, hard: 0, orbitSeconds: 2.3, distance: { min: 205, max: 230 }, tapWindowMs: 170 },
      { until: 12, hard: 0.5, orbitSeconds: 2.0, distance: { min: 205, max: 265 }, tapWindowMs: 130 },
      { until: 20, hard: 0.75, orbitSeconds: 1.9, distance: { min: 210, max: 295 }, tapWindowMs: 110 },
    ],
    bothHard: 0.6,     // two mechanics at once are softer than one
    // The planets of each level in order. a+b: both at once, a!: the sharp version
    levels: [
      {
        name: 'First Orbit', mechanic: '',
        planets: [
          'normal', 'normal', 'normal', 'normal', 'normal', 'normal', 'normal', 'normal', 'normal', 'normal',
          'normal', 'normal', 'normal', 'normal', 'normal', 'normal', 'normal', 'normal', 'normal', 'normal',
        ],
      },
      {
        name: 'Precision', mechanic: 'narrow',
        planets: [
          'narrow', 'narrow', 'narrow', 'normal', 'narrow', 'narrow', 'normal', 'narrow', 'narrow', 'normal',
          'narrow', 'normal', 'narrow', 'normal', 'narrow', 'narrow', 'normal', 'narrow', 'narrow', 'normal',
        ],
      },
      {
        name: 'Meltdown', mechanic: 'melt',
        planets: [
          'melt', 'melt', 'melt', 'normal', 'narrow', 'melt', 'normal', 'melt', 'narrow', 'melt',
          'narrow+melt', 'normal', 'melt', 'narrow', 'narrow+melt', 'melt', 'normal', 'narrow+melt', 'narrow', 'narrow+melt',
        ],
      },
      {
        name: 'Broken Rings', mechanic: 'gap',
        planets: [
          'gap', 'gap', 'gap', 'normal', 'gap', 'melt', 'gap', 'narrow', 'gap', 'melt',
          'gap+melt', 'gap', 'narrow', 'gap', 'gap+melt', 'normal', 'gap', 'narrow', 'melt', 'gap+melt',
        ],
      },
      {
        name: 'Overdrive', mechanic: 'accelerate',
        planets: [
          'accelerate', 'accelerate', 'accelerate', 'normal', 'gap', 'accelerate', 'melt', 'accelerate', 'normal', 'gap',
          'narrow+accelerate', 'accelerate!', 'melt', 'narrow+accelerate', 'gap', 'accelerate!', 'normal', 'melt', 'narrow+accelerate', 'accelerate!',
        ],
      },
      {
        name: 'Reverse', mechanic: 'reverse',
        planets: [
          'reverse', 'reverse', 'reverse', 'narrow', 'accelerate', 'reverse', 'melt', 'reverse', 'narrow', 'accelerate',
          'gap+reverse', 'reverse!', 'melt', 'gap+reverse', 'narrow', 'reverse!', 'accelerate', 'melt', 'gap+reverse', 'reverse!',
        ],
      },
      {
        name: 'Spin', mechanic: 'spin',
        planets: [
          'spin', 'spin', 'spin', 'gap', 'reverse', 'spin', 'accelerate', 'spin', 'gap', 'reverse',
          'spin+melt', 'spin', 'accelerate!', 'spin+melt', 'gap', 'spin', 'reverse!', 'accelerate', 'spin+melt', 'spin',
        ],
      },
      {
        name: 'Asteroid Belt', mechanic: 'asteroids',
        planets: [
          'asteroids', 'asteroids', 'asteroids', 'spin', 'reverse', 'asteroids', 'accelerate', 'asteroids', 'spin', 'reverse',
          'narrow+asteroids', 'asteroids', 'accelerate!', 'spin', 'gap+asteroids', 'reverse!', 'accelerate', 'narrow+asteroids', 'asteroids', 'gap+asteroids',
        ],
      },
      {
        name: 'Spiral', mechanic: 'spiral',
        planets: [
          'spiral', 'spiral', 'spiral', 'melt', 'spin', 'spiral', 'asteroids', 'spiral', 'melt', 'spin',
          'gap+spiral', 'spiral!', 'asteroids', 'gap+spiral', 'melt', 'spiral!', 'spin', 'asteroids', 'gap+spiral', 'spiral!',
        ],
      },
      {
        name: 'Event Horizon', mechanic: 'blackhole',
        planets: [
          'blackhole', 'blackhole', 'blackhole', 'spiral', 'spin', 'blackhole', 'asteroids', 'blackhole', 'spin', 'spiral',
          'narrow+blackhole', 'blackhole', 'asteroids', 'blackhole+reverse', 'spin', 'narrow+blackhole', 'spiral!', 'blackhole', 'asteroids', 'blackhole+reverse',
        ],
      },
      {
        name: 'The Core',
        color: '#ffffff',
        // Five waves with a checkpoint after each. The first four have one rhythm:
        // 4 planets to warm up, both things together, a rest, 3 planets to speed up, the peak.
        // The last wave is an exam: its ten planets stand for levels 1 to 10
        waves: [
          {
            name: 'Velocity', color: '#B6F23C', hard: 0.4,
            planets: [
              'narrow', 'narrow', 'accelerate', 'accelerate', 'narrow+accelerate',
              'normal', 'accelerate', 'narrow', 'accelerate!', 'narrow+accelerate',
            ],
          },
          {
            name: 'Fracture', color: '#A97BFF', hard: 0.72,
            planets: [
              'gap', 'gap', 'reverse', 'reverse', 'gap+reverse',
              'normal', 'reverse', 'gap', 'reverse!', 'gap+reverse',
            ],
          },
          {
            name: 'Inferno', color: '#FF8A2B', hard: 0.95,
            planets: [
              'melt', 'melt', 'asteroids', 'asteroids', 'melt+asteroids',
              'normal', 'melt', 'asteroids', 'melt+asteroids', 'melt+asteroids',
            ],
          },
          {
            name: 'Abyss', color: '#4D7BFF', hard: 0.95,
            planets: [
              'spin', 'spiral', 'blackhole', 'spin', 'spin+spiral',
              'normal', 'blackhole', 'spiral!', 'spin+spiral', 'spin+blackhole',
            ],
          },
          {
            name: 'Singularity', color: '#ffffff', hard: 1,
            planets: [
              'normal', 'narrow', 'narrow+melt', 'gap+melt', 'accelerate!',
              'reverse!', 'spin', 'gap+asteroids', 'spiral!', 'blackhole+reverse',
            ],
          },
        ],
        wavePlanets: 10,
        // How it changes from the first planet of a wave to the last. hard is added to the wave's own
        rhythm: [-0.2, -0.15, -0.1, -0.1, -0.05, 0, 0, 0.05, 0.1, 0.15],
        orbitSeconds: { first: 1.95, last: 1.77 },
        tapWindowMs: { first: 110, last: 96 },
        bothHard: 0.8, distance: { min: 205, max: 290 },
      },
    ],
  },

  // ---------- FINISH LINE ----------
  finish: {
    distance: 235,        // from the last planet up to the line
    pullDistance: 110,    // where the ball starts to feel the line
    slowMotion: 0.55,     // speed of time close to the line
    zoom: 1.09,           // how close the camera comes
    seconds: 2,           // length of the animation
    coreSeconds: 3.4,     // the same for the final level
    rays: 14, coreRays: 26,
    shake: 5, coreShake: 9,
  },
  checkpointFlashSeconds: 0.45,
  waveNameSeconds: 2.6,   // the name of a wave at its start

  // ---------- FAIRNESS ----------
  // tapWindowMs (above) is how long the right moment to tap lasts. Higher = easier.
  // If a random jump is too hard, the game tries another one or slows the spin down.
  fairness: {
    attempts: 12,          // random versions to try before making the jump simpler
    levelRounds: 6,        // Journey tries this many times more, so levels keep their planets
    leastWindowMs: 95,     // and never goes below this
    slowestOrbit: 3.2,     // the spin is never slowed below this many seconds per turn
    fastShare: 0.6,        // at top speed an accelerating arc may leave this share of the window
    screenHeight: 667,     // the shortest screen the jumps must fit on
  },

  // ---------- PLANETS AND THE BALL ----------
  planetRadius: { min: 20, max: 42 },
  narrowRadiusMin: 30,     // planets with a narrow arc are never smaller
  arcGap: 60,              // normal distance between the planet and its arc
  ballRadius: 7,
  orbitGap: 18,            // distance from the planet to the orbiting ball
  crashGap: 4,             // closer than this to the surface counts as a crash
  flightSpeed: 520,        // units per second
  landingSpeed: 9,         // how sharply the ball settles into orbit

  // ---------- SCREEN AND ANIMATION ----------
  planetsAhead: 6,         // how many planets to create in advance
  planetAt: 0.8,           // where the current planet sits on the screen (0 = top, 1 = bottom)
  cameraSpeed: 9,          // how quickly it follows the ball. It always starts and stops softly
  trailSeconds: 0.45,
  fadeSeconds: 0.5,
  dustSeconds: 0.5,
  dustParticles: 46,
  dustSpeed: 110,
  arcGlow: { width: 17, strength: 0.5 },                                   // wide and soft
  planetLook: { saturation: 72, light: 53, glow: 0.5, glowSize: 3 },       // glowSize: compared to the planet

  // ---------- SCREENS ----------
  screens: {
    tapGuardSeconds: 0.35,      // a new screen ignores taps this long, so an accidental double tap does nothing
    darkSeconds: 0.18,          // the old screen goes dark after the ball lands on a menu planet
    lightSeconds: 0.25,         // the new screen appears
  },

  // ---------- MAIN MENU ----------
  menu: {
    journeyColor: '#3FA9FF',
    endlessColor: '#D04BFF',
    atlasColor: '#1FD6C1',
    logoColor: '#FF9838',
    logoPlanet: { radius: 7, hue: 16, tilt: 0, pattern: 'plain', spots: [] },
    orbitSeconds: 2.6,
    flightSeconds: 0.5,         // the ball flies to the other planet
    fallingStarEvery: { min: 1.5, max: 4 },
    eventPause: { min: 3, max: 6 }, // between the saucer, the comet, the satellite and the constellation
  },
  map: {
    spacing: 128,               // distance between levels, bottom to top
    x: [200, 112, 238, 306, 176, 92, 214, 312, 184, 96, 214],
    unlockSeconds: 1.3,         // the line is drawn and the next planet lights up
  },
};
