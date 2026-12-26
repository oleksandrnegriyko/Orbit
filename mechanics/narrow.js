// NARROW: the arc is close to the planet.
addMechanic('narrow', {
  place: 'arc',
  shape(p, hard) {
    p.arcGap *= blend(this.set.share, hard);
  },
});
