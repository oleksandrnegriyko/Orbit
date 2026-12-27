// MELTING: after a catch the arc disappears along the circle, like a timer.
addMechanic('melt', {
  name: 'Melting',
  about: ['The ring melts while you circle.', 'Leave before it is gone.'],
  place: 'orbit',
  setup(p, hard) {
    p.meltWanted = blend(this.set.seconds, hard);
  },
  orbit(o, p) {
    if (o.time >= meltSeconds(p)) o.ended = true;
  },
});

// Uses the final spin speed, so there is always time for minTurns turns
const meltSeconds = p => Math.max(p.meltWanted, p.period * SETTINGS.mechanics.melt.minTurns);

// How much of the arc is left: from 1 to 0
const meltLeft = (p, o) => p.meltWanted && o ? clamp(1 - o.time / meltSeconds(p), 0, 1) : 1;
