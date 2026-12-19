// Positions mark the soles of the shoes on a 1600 × 1000 terrace.
const seats = [
  [610, 528], [1010, 556], [375, 423], [1215, 425], [440, 707], [1120, 729],
  [183, 569], [1395, 615], [733, 385], [875, 417], [563, 800], [1019, 820],
  [358, 564], [1226, 602], [227, 735], [1325, 770], [752, 671], [882, 639], [537, 374],
];

export const clamp = (v, min, max) => Math.max(min, Math.min(v, max));

// Use viewport coordinates so the bubble can move without scrolling the garden.
export function bubblePosition(guest, bubble, view, tools) {
  const gap = 10;
  const above = guest.top - gap - bubble.height;
  const below = guest.bottom + gap;
  const flip = above < gap && below + bubble.height <= view.height - gap;
  const top = clamp(flip ? below : above, gap, view.height - gap - bubble.height);
  const right = top < tools.bottom + gap ? tools.left : view.width;
  const left = clamp(guest.x - bubble.width / 2, gap, right - bubble.width - gap);
  const tip = clamp(guest.x - left, 20, bubble.width - 20);
  return { top, left, tip, flip };
}

export function terracePoint(x, y) {
  // The low wall curves at each end, with steps in the middle of the near edge.
  x = clamp(x, 72, 1528);
  const side = Math.abs(x - 800);
  const min = 321 + clamp((side - 600) * 0.32, 0, 45);
  const max = 933 - clamp((side - 248) * 1.2, 0, 76);
  return { x, y: clamp(y, min, max) };
}

export function spawn(position = { x: 800, y: 859 }) {
  return { ...position, heading: 0, phase: 0, walking: false };
}

export function guestAt(index) {
  const [x, y] = seats[index];
  return spawn({ x, y });
}

// Keep a shared coordinate system for live visitors at every zoom level.
// Grow both axes with the square root of attendance to preserve floor area per guest.
export function gardenLayout(count) {
  if (count <= seats.length) {
    return { scale: 1, spots: Array.from({ length: count }, (_, i) => guestAt(i)) };
  }
  const scale = Math.sqrt(count / seats.length);
  // Reserve the steps for arriving players and their name tags.
  const span = (850 - 365) * scale - 209;
  const rows = Math.max(3, 1 + Math.floor(span / 161));
  const rowGap = span / (rows - 1);
  const jitter = Math.min(12, (rowGap - 138) / 2);
  const spots = [];
  for (let row = 0; row < rows; row++) {
    const columns = Math.floor(count / rows) + Number(row < count % rows);
    const left = Math.floor((columns + row % 2) / 2);
    const y = 365 + row * rowGap / scale;
    // Leave the middle aisle clear and stagger the rows a little.
    for (let col = 0; col < columns; col++) {
      const side = col < left ? -1 : 1;
      const n = side < 0 ? left : columns - left;
      const rank = side < 0 ? left - 1 - col : col - left;
      const gap = 105 / scale;
      const offset = gap + rank * (677 - gap) / (n - 1);
      const x = 800 + side * offset + 12 * Math.sin(row * 4 + col * 7) / scale;
      spots.push(spawn(terracePoint(x, y + jitter * Math.cos(row * 7 + col * 4) / scale)));
    }
  }
  return { scale, spots };
}

export const walkingSpeed = 155;

// Keep the same pace across garden sizes. A turn or a new tap while
// moving preserves momentum, but arriving, pausing or hitting a wall resets it.
export function advancePlayer(actor, target, dt, scale = 1) {
  if (!Number.isFinite(dt)) return spawn(target);
  const elapsed = actor.walking ? actor.movingSeconds ?? 0 : 0;
  const t = clamp((elapsed - 1.2) / 1.2, 0, 1);
  const boost = t * t * (3 - 2 * t);
  const speed = walkingSpeed * (1 + 1.5 * boost);
  const next = walk(actor, target, dt * speed / scale, scale);
  if (next.walking) next.movingSeconds = Math.min(2.4, elapsed + dt);
  return next;
}

export function walk(actor, target, distance, scale = 1) {
  const dx = target.x - actor.x;
  const dy = target.y - actor.y;
  const remaining = Math.hypot(dx, dy);
  if (remaining <= distance) return spawn(target);

  const point = terracePoint(actor.x + dx * distance / remaining, actor.y + dy * distance / remaining);
  const travelled = scale * Math.hypot(point.x - actor.x, point.y - actor.y);
  // Continue along the terrace edge when leaving the entrance steps diagonally.
  if (travelled < 0.01) return spawn(point);
  // Ease the turn over a short distance, including immediate reversals.
  const desired = Math.atan2(dx, dy);
  const turn = desired - actor.heading;
  const heading = Math.abs(dx) > Math.abs(dy) && Math.cos(actor.heading) > -0.38
    ? actor.heading + clamp(turn, -travelled / 10, travelled / 10)
    : desired;
  return {
    ...point,
    heading,
    phase: (actor.phase + travelled * Math.PI / 45) % (Math.PI * 2),
    walking: true,
  };
}

// Leave more room vertically than horizontally for the height of the figures.
export function overlaps(point, actors, exclude = -1, scale = 1) {
  return actors.some((other, i) => i !== exclude &&
    Math.abs(point.x - other.x) < 93 / scale && Math.abs(point.y - other.y) < 137 / scale);
}

export function beside(guest, guests, scale = 1) {
  const side = guest.x < 800 ? 103 : -103;
  const options = [[side, 52], [-side, 52], [side, -38], [-side, -38], [0, 155]];
  const places = options.map(([dx, dy]) => terracePoint(guest.x + dx / scale, guest.y + dy / scale));
  return places.find(point => !overlaps(point, guests, -1, scale)) ?? places[0];
}
