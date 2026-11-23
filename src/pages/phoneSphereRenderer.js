const frames = [
  ["rgba(187, 92, 101, .15)", "rgba(151, 74, 85, .35)", "#dca5a9", "#efd3ce"],
  ["rgba(204, 136, 150, .14)", "rgba(178, 102, 123, .34)", "#ca8f9d", "#f1dfe1"],
  ["rgba(246, 235, 215, .68)", "rgba(181, 152, 114, .44)", "#ba8588", "#eed6c7"],
  ["rgba(255, 250, 241, .70)", "rgba(176, 128, 119, .34)", "#dcaaa7", "#f6e5dd"],
];

const border = 5;
const overflow = 10;
const cornerRadius = 10;

function roundedFrame(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, width, height, radius);
  else ctx.rect(x, y, width, height);
}

function blossom(ctx, x, y, radius, dark, light) {
  for (let petal = 0; petal < 5; petal += 1) {
    const angle = petal * Math.PI * .4 - Math.PI / 2;
    ctx.fillStyle = petal % 2 ? dark : light;
    ctx.beginPath();
    ctx.arc(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, radius * .73, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#b48a55";
  ctx.beginPath();
  ctx.arc(x, y, radius * .33, 0, Math.PI * 2);
  ctx.fill();
}

function makeSprite(image, index, viewportWidth, ratio) {
  const maxWidth = Math.max(48, viewportWidth * .08);
  const maxHeight = Math.max(65, viewportWidth * .11);
  const fit = Math.min(maxWidth / image.naturalWidth, maxHeight / image.naturalHeight);
  const photoWidth = image.naturalWidth * fit;
  const photoHeight = image.naturalHeight * fit;
  const width = photoWidth + border * 2;
  const height = photoHeight + border * 2;

  const cached = document.createElement("canvas");
  cached.width = Math.ceil((width + overflow * 2) * ratio);
  cached.height = Math.ceil((height + overflow * 2) * ratio);
  const ctx = cached.getContext("2d");
  if (!ctx) return null;
  ctx.scale(ratio, ratio);
  ctx.translate(overflow, overflow);

  const design = index % frames.length;
  const [paper, line, dark, light] = frames[design];
  roundedFrame(ctx, .5, .5, width - 1, height - 1, cornerRadius);
  ctx.fillStyle = paper;
  ctx.fill();
  ctx.strokeStyle = line;
  ctx.stroke();
  roundedFrame(ctx, 2.5, 2.5, width - 5, height - 5, cornerRadius - 2);
  ctx.strokeStyle = "rgba(191, 153, 115, .35)";
  ctx.stroke();

  ctx.save();
  roundedFrame(ctx, border, border, photoWidth, photoHeight, cornerRadius - border);
  ctx.clip();
  ctx.drawImage(image, border, border, photoWidth, photoHeight);
  ctx.restore();

  const first = design === 1 ? width - 2 : design === 3 ? width / 2 : 2;
  blossom(ctx, first, 1, 3.1, dark, light);
  blossom(ctx, first + (design === 1 ? -7 : 7), 5, 1.7, dark, light);
  if (design !== 2) {
    blossom(ctx, width - first, height - 1, 2.4, dark, light);
  }

  return { image: cached, width, height };
}

export function createPhoneSphereRenderer(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const sprites = new Map();
  const hits = [];
  let width = 0;
  let height = 0;
  let ratio = 1;

  return {
    canvas,

    resize(viewportWidth, viewportHeight, radius) {
      const nextWidth = viewportWidth;
      const nextHeight = Math.min(viewportHeight, Math.ceil(2 * radius + 150));
      const nextRatio = Math.min(window.devicePixelRatio || 1, 2);
      if (nextWidth === width && nextHeight === height && nextRatio === ratio) return;
      if (nextWidth !== width || nextRatio !== ratio) sprites.clear();
      width = nextWidth;
      height = nextHeight;
      ratio = nextRatio;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    },

    paint(cards, focused) {
      if (!width || !height) return;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      hits.length = 0;
      let prepared = 0;
      for (const card of cards) {
        let sprite = sprites.get(card.index);
        if (!sprite && prepared < 8 && card.image.complete && card.image.naturalWidth) {
          prepared += 1;
          sprite = makeSprite(card.image, card.index, width, ratio);
          if (sprite) sprites.set(card.index, sprite);
        }
        if (!sprite) continue;

        const { offsetX, offsetY, scale, opacity, index } = card;
        const x = offsetX + width / 2;
        const y = offsetY + height / 2;
        const halfWidth = sprite.width * scale / 2;
        const halfHeight = sprite.height * scale / 2;
        const left = x - halfWidth;
        const top = y - halfHeight;
        const inset = overflow * scale;
        ctx.globalAlpha = opacity;
        ctx.drawImage(sprite.image, left - inset, top - inset, 2 * (halfWidth + inset), 2 * (halfHeight + inset));
        if (index === focused) {
          ctx.strokeStyle = "#652c3b";
          ctx.lineWidth = 2;
          roundedFrame(ctx, left - 2, top - 2, 2 * halfWidth + 4, 2 * halfHeight + 4, cornerRadius * scale + 2);
          ctx.stroke();
        }
        card.hitLeft = left;
        card.hitTop = top;
        card.hitRight = x + halfWidth;
        card.hitBottom = y + halfHeight;
        hits.push(card);
      }
      ctx.globalAlpha = 1;
    },

    photoAt(clientX, clientY) {
      const bounds = canvas.getBoundingClientRect();
      const x = clientX - bounds.left;
      const y = clientY - bounds.top;
      for (let i = hits.length - 1; i >= 0; i -= 1) {
        const { index, hitLeft, hitRight, hitTop, hitBottom } = hits[i];
        if (x >= hitLeft && x <= hitRight && y >= hitTop && y <= hitBottom) return index;
      }
      return null;
    },
  };
}
