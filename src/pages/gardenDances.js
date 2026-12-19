// Deal a shuffled set at a time so even a small group gets a mix.
export function assignDances(count) {
  const dances = [];
  let pool = [];
  while (dances.length < count) {
    if (!pool.length) pool = ["sway", "nod", "bounce", "shoulders"];
    const [style] = pool.splice(Math.floor(Math.random() * pool.length), 1);
    dances.push({ style, tempo: 380 + Math.random() * 100, offset: Math.random() * 2 * Math.PI });
  }
  return dances;
}

export function dancePose(style, phase) {
  const beat = Math.sin(phase);
  const dip = beat * beat;
  // Distances are in sprite pixels and angles are in radians.
  switch (style) {
    case "nod":
      return { sway: 0.7 * beat, bob: dip, tilt: 0.055 * beat,
        nod: 1.7 * Math.sin(phase * 2), left: 0.14, right: 0.14 };
    case "bounce":
      return { sway: 0, bob: 3.2 * dip, tilt: 0, nod: 0.6 * dip,
        left: 0.2 * dip, right: 0.2 * dip };
    case "shoulders":
      return { sway: -1.4 * beat, bob: 1.2 * dip, tilt: 0.028 * beat, nod: 0,
        left: 0.04 + 0.19 * beat, right: 0.04 - 0.19 * beat };
    default:
      return { sway: 2.2 * beat, bob: 1.8 * dip, tilt: 0.031 * beat, nod: 0,
        left: 0.12 - 0.1 * beat, right: 0.12 + 0.1 * beat };
  }
}
