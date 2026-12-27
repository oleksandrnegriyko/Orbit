// NARROW: the arc is close to the planet.
addMechanic('narrow', {
  name: 'Narrow',
  about: ['The ring sits close to the planet.', 'Aim more carefully.'],
  place: 'arc',
  shape(p, hard) {
    p.arcGap *= blend(this.set.share, hard);
  },
});
