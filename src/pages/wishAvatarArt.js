import { turnedOutfit, turnedHead } from "./gardenProfile.js";
import figureArtwork from "../assets/wish-garden/collectible-figures.png";
import figureColorMasks from "../assets/wish-garden/collectible-color-masks.png";
import maleArtwork from "../assets/wish-garden/male-figures.png";
import maleColorMasks from "../assets/wish-garden/male-color-masks.png";
import rearArtwork from "../assets/wish-garden/rear-figures.webp";
import rearColorMasks from "../assets/wish-garden/rear-color-masks.png";
import extraStyles from "../assets/wish-garden/extra-styles.webp";
import extraMasks from "../assets/wish-garden/extra-style-masks.png";
import { avatarStyle, avatarOptions } from "./wishAvatarOptions.js";

const tileWidth = 136;
const tileHeight = 132;

export const avatarWidth = 160;
export const avatarHeight = 208;

const sheets = {
  female: [figureArtwork, figureColorMasks],
  male: [maleArtwork, maleColorMasks],
  rear: [rearArtwork, rearColorMasks],
  extra: [extraStyles, extraMasks],
};

const skinOffsets = {
  porcelain: [0, 0, 0],
  golden: [-12, -22, -28],
  umber: [-35, -53, -59],
  deep: [-65, -89, -94],
};

const hairOffsets = {
  chestnut: [0, 0, 0],
  espresso: [-27, -24, -21],
  honey: [50, 34, 12],
  silver: [41, 47, 61],
};

const atlases = new Map();

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  });
}

function loadAtlas(style) {
  if (!atlases.has(style)) {
    const atlasPromise = Promise.all(sheets[style].map(loadImage))
      .then(([artwork, masks]) => ({ artwork, masks, pieces: new Map() }))
      .catch((error) => {
        atlases.delete(style);
        throw error;
      });
    atlases.set(style, atlasPromise);
  }
  return atlases.get(style);
}

export async function loadWishAvatarArt(avatar, rear = false) {
  const style = avatarStyle(avatar);
  const hair = avatarOptions[style].hair.findIndex(([id]) => id === avatar.hair);
  const [base, extra] = await Promise.all([
    loadAtlas(rear ? "rear" : style),
    hair >= 4 ? loadAtlas("extra") : null,
  ]);
  return { base, extra, hair: Math.max(0, hair) };
}

function tileContext() {
  const canvas = document.createElement("canvas");
  canvas.width = tileWidth;
  canvas.height = tileHeight;
  return canvas.getContext("2d", { willReadFrequently: true });
}

function drawTile(context, atlas, row, column) {
  context.drawImage(atlas, column * tileWidth, row * tileHeight, tileWidth, tileHeight, 0, 0, tileWidth, tileHeight);
}

function tintedPiece(atlas, row, column, skin, hair) {
  const key = [row, column, skin, hair].join(":");
  const cached = atlas.pieces.get(key);
  if (cached) return cached;

  const artContext = tileContext();
  const maskContext = tileContext();
  drawTile(artContext, atlas.artwork, row, column);
  drawTile(maskContext, atlas.masks, row, column);
  const artwork = artContext.getImageData(0, 0, tileWidth, tileHeight);
  const pixels = artwork.data;
  const coverage = maskContext.getImageData(0, 0, tileWidth, tileHeight).data;
  const skinTint = skinOffsets[skin] ?? skinOffsets.porcelain;
  const hairTint = hairOffsets[hair] ?? hairOffsets.chestnut;

  // Red mask coverage identifies skin; green identifies hair.
  for (let index = 0; index < pixels.length; index += 4) {
    const skinAmount = coverage[index] / 255;
    const hairAmount = coverage[index + 1] / 255;
    for (let channel = 0; channel < 3; channel++) {
      pixels[index + channel] += skinAmount * skinTint[channel] + hairAmount * hairTint[channel];
    }
  }

  artContext.putImageData(artwork, 0, 0);
  atlas.pieces.set(key, artContext.canvas);
  return artContext.canvas;
}

// The supporting shoe travels backwards at walking speed. The free shoe
// eases through the passing pose, with the knee leading and toe trailing.
function drawStep(ctx, body, hem, side, phase, lateral, bob, effort) {
  const cycle = (phase / Math.PI + (side > 0 ? 0.5 : 1.5)) % 2;
  const swing = cycle < 1;
  const lift = swing ? effort * Math.sin(Math.PI * cycle) ** 2 : 0;
  const reach = swing ? -Math.cos(Math.PI * cycle) : 3 - 2 * cycle;
  const turn = Math.abs(lateral);
  const x = side > 0 ? 68 : 33;
  const center = 68 + side * 14;
  const hip = center - side * 8 * turn;
  const shoe = center - side * 10 * turn + lateral * reach * 18 * effort;
  const ankle = 103 - bob - lift * 7 - (1 + side * lateral) * 2;
  const knee = (hip + shoe) / 2 + lateral * lift * 5;
  const kneeY = (hem + ankle) / 2;
  const cut = (hem + 103) / 2;

  // Join the two leg segments at the knee, keeping the shoe rigid.
  function segment(from, to, ax, ay, bx, by) {
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(-Math.atan2(bx - ax, by - ay));
    ctx.scale(1 - turn * 0.13, Math.hypot(bx - ax, by - ay) / (to - from));
    ctx.drawImage(body, x, from - 2, 35, to - from + 4, x - center, -2, 35, to - from + 4);
    ctx.restore();
  }
  segment(hem, cut, hip, hem - 4, knee, kneeY);
  segment(cut, 103, knee, kneeY, shoe, ankle);
  ctx.save();
  ctx.translate(shoe + lateral * 3, ankle);
  ctx.scale(1 + turn * 0.05, 1);
  ctx.rotate(lateral * lift * (0.25 - 0.46 * reach));
  ctx.drawImage(body, x, 101, 35, 23, x - center, -2, 35, 23);
  ctx.restore();
}

function drawActionLeg(ctx, body, hem, side, phase, lateral, bob, action, reach) {
  const lift = action && action !== "dance" ? 0 : Math.max(0, side * Math.cos(phase));
  const hip = 68 + side * 13;
  const knee = (hem + 118) / 2;
  const x = side === 1 ? 68 : 33;

  ctx.save();
  ctx.translate(hip, hem);
  ctx.rotate(-reach * lateral * 0.38);
  ctx.translate(-hip, -hem);
  ctx.drawImage(body, x, hem - 5, 35, knee - hem + 7, x, hem - 5, 35, knee - hem + 7);
  ctx.translate(hip, knee - lift * 10 - bob);
  ctx.rotate(lift * lateral * 0.38 - side * lift * 0.11);
  ctx.drawImage(body, x, knee - 2, 35, 122 - knee, x - hip, -2, 35, 122 - knee);
  ctx.restore();
}

function drawArm(ctx, body, side, swing, lateral, action, relaxed) {
  const turn = Math.abs(lateral);
  const reach = side * swing;
  ctx.save();
  ctx.translate(68 - side * 3 * turn + lateral * 2, 0);
  ctx.scale(side, 1);
  ctx.translate(20, 25);
  if (relaxed) ctx.rotate(side < 0 ? relaxed.left : relaxed.right);
  else if (action === "dance") ctx.rotate(-0.84 + reach * 0.66);
  else if (action && side > 0) ctx.rotate(action === "wave" ? -1.3 + swing * 0.48 : -0.86 + swing * 0.15);
  else ctx.rotate(turn * 0.39 + swing * lateral * 0.36 + reach * (1 - turn) * 0.16);
  ctx.translate(-20, -25);
  ctx.beginPath();
  ctx.moveTo(18, 17);
  ctx.lineTo(58, 19);
  ctx.lineTo(58, 69);
  ctx.lineTo(38, 69);
  ctx.lineTo(23, 48);
  ctx.closePath();
  ctx.clip();
  ctx.scale(side, 1);
  ctx.drawImage(body, -68, 0);
  ctx.restore();
}

// Across the terrace, the arm and leg on the camera side pass in front.
function drawStride(ctx, body, torso, hem, phase, lateral, bob, action, effort, relaxed) {
  const swing = effort * Math.sin(phase);
  const far = lateral < 0 ? -1 : 1;
  for (const side of [far, -far]) {
    ctx.save();
    if (side === far && Math.abs(lateral) > 0.4) ctx.filter = "brightness(0.82)";
    if (action) drawActionLeg(ctx, body, hem, side, phase, lateral, bob, action, side * swing);
    else drawStep(ctx, body, hem, side, phase, lateral, bob, effort);
    ctx.restore();
  }
  drawArm(ctx, body, far, swing, lateral, action, relaxed);
  const inFront = Math.abs(lateral) > 0.55;
  if (!inFront) drawArm(ctx, body, -far, swing, lateral, action, relaxed);
  ctx.save();
  ctx.translate(68, hem);
  ctx.rotate(lateral * 0.035);
  ctx.scale(1 - Math.abs(lateral) * 0.06, 1);
  ctx.translate(-68, -hem);
  ctx.beginPath();
  // Flare only below the cuffs, keeping the stationary hand pixels
  // outside the coat and trouser silhouette when the arms swing.
  const waist = hem === 86 ? 28 : 24;
  const edge = hem >= 80 ? 41 : 30;
  ctx.moveTo(42, 0);
  ctx.lineTo(94, 0);
  ctx.lineTo(68 + waist, 58);
  ctx.lineTo(68 + edge, 70);
  ctx.lineTo(68 + edge, hem);
  ctx.lineTo(68 - edge, hem);
  ctx.lineTo(68 - edge, 70);
  ctx.lineTo(68 - waist, 58);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(torso, 0, 0);
  ctx.restore();
  if (inFront) drawArm(ctx, body, -far, swing, lateral, action, relaxed);
}

export function drawWishAvatar(context, atlas, avatar, { heading, phase, walking, rear, action, relaxed, effort = 1 }) {
  const style = avatarStyle(avatar);
  const options = avatarOptions[style];
  const { base, extra, hair } = atlas;
  const outfit = Math.max(0, options.outfit.findIndex(([value]) => value === avatar.outfit));
  const row = style === "male" ? 1 : 0;
  // The original rear sheet uses columns 4–9 for clothing.
  let head = extra
    ? tintedPiece(extra, row * 2 + Number(rear), hair - 4, avatar.skin, avatar.hair_color)
    : tintedPiece(base, rear ? row : 0, hair, avatar.skin, avatar.hair_color);
  const body = tintedPiece(base, rear ? row : 1, rear ? 4 + outfit : outfit, avatar.skin);
  const lateral = Math.sin(heading);
  const dancing = action === "dance";
  const bob = relaxed ? relaxed.bob :
    dancing ? -7 * Math.cos(phase) ** 2 : walking ? -3.5 * effort * Math.cos(phase) ** 2 : 0;
  const sway = relaxed ? relaxed.sway :
    dancing ? 7 * Math.sin(phase) : walking ? effort * (2.5 - 2 * Math.abs(lateral)) * Math.sin(phase) : 0;
  context.clearRect(0, 0, avatarWidth, avatarHeight);
  context.save();
  context.fillStyle = "#50354532";
  context.beginPath();
  context.ellipse(80, 201, 43 + bob, 6, 0, 0, Math.PI * 2);
  context.fill();
  context.translate(12 + (relaxed ? 0 : sway), 85 + bob);
  // Lean from the ankles so the resting dance keeps both shoes planted.
  if (relaxed) context.transform(1, 0, -sway / 116, 1, sway, 0);
  if (walking || action) {
    context.save();
    const hem = row ? 73 : [81, 76, 80, 86, 86, 73][outfit];
    if (walking) head = turnedHead(head, lateral, rear);
    const torso = walking ? turnedOutfit(body, lateral, rear) : body;
    drawStride(context, body, torso, hem, phase, lateral, bob, action, effort, relaxed);
    context.restore();
  } else {
    context.drawImage(body, 0, 0);
  }
  context.translate(68 + 4 * lateral, 9 + (relaxed?.nod ?? 0));
  context.rotate(relaxed ? relaxed.tilt : lateral * 0.04 + sway * 0.014);
  context.drawImage(head, -68, -94);
  context.restore();
}
