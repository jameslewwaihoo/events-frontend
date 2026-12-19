const width = 136;
const center = width / 2;

// Keep the original silhouette, including loose curls. Project the face
// with one smooth curve across the entire head so the shape of the hair
// on a particular row cannot shift an eye, glasses, or the mouth.
const views = new WeakMap();
export function turnedHead(head, lateral, rear) {
  return project(head, lateral, rear, 48, rear ? 9 : 17);
}

// The whole outfit shares a single turn, so collars, waistlines and
// skirt pleats retain their original alignment as the shoulders move.
export function turnedOutfit(body, lateral, rear) {
  return project(body, lateral, rear, 32, 7);
}

function project(piece, lateral, rear, radius, shift) {
  const key = Math.round(lateral * 6) * (rear ? -1 : 1);
  if (!key) return piece;
  let angles = views.get(piece);
  if (!angles) {
    angles = new Map();
    views.set(piece, angles);
  }
  if (angles.has(key)) return angles.get(key);
  const canvas = document.createElement("canvas");
  canvas.width = piece.width;
  canvas.height = piece.height;
  const ctx = canvas.getContext("2d");
  const src = piece.getContext("2d").getImageData(0, 0, width, piece.height).data;
  const out = ctx.createImageData(width, piece.height);
  const turn = key / 6;
  const offset = turn * shift;
  // Invert the projection x = u + offset * (1 - u² / radius²) inside
  // the silhouette and sample between texels to keep thin features intact.
  const k = offset / (radius * radius);
  for (let x = 0; x < width; x++) {
    const dx = x + 0.5 - center;
    const u = Math.abs(dx) < radius ? (1 - Math.sqrt(1 - 4 * k * (dx - offset))) / (2 * k) : dx;
    const sample = u + center - 0.5;
    const left = Math.min(width - 2, Math.floor(sample));
    const mix = sample - left;
    const shade = 1 - 0.15 * Math.max(0, -dx * turn / radius);
    for (let y = 0; y < piece.height; y++) {
      const i = (y * width + left) * 4;
      const j = (y * width + x) * 4;
      for (let c = 0; c < 4; c++) {
        out.data[j + c] = (src[i + c] * (1 - mix) + src[i + c + 4] * mix) * (c === 3 ? 1 : shade);
      }
    }
  }
  ctx.putImageData(out, 0, 0);
  angles.set(key, canvas);
  return canvas;
}
