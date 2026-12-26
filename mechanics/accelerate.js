// ACCELERATING: every turn is faster, up to a limit.
addMechanic('accelerate', {
  place: 'orbit',
  setup(p, hard) {
    p.boost = blend(this.set.perTurn, hard);
    p.boostLimit = blend(this.set.limit, hard);
    p.dashed = true;
  },
  orbit(o, p) {
    o.speed = Math.min(p.boostLimit, p.boost ** (o.turned / TAU));
  },
});
