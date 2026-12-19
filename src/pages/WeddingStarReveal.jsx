import { translate } from "./weddingLanguage.js";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import StoryPhotoSphere from "./StoryPhotoSphere.jsx";
import {
  calendarLines, countdownAccents, coupleLines, doubleHappinessPath, heartLines,
  invitationEnvelopeLines, marinaRingLines, portraitLines, skylineLines,
} from "./weddingStarDrawings.js";
import { remainingWeddingDays } from "./weddingCountdown.js";
import "./WeddingStarReveal.css";

const starCount = 3000;
const burgundy = "#652c3b";
const rose = "#97616a";
const weddingCharacters = ["喜", "囍", "合", "缘", "爱", "❤️"];

function ease(t) {
  return t * t * (3 - 2 * t);
}

function randomSequence() {
  let seed = 42;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function sample(points, count = starCount) {
  return Array.from({ length: count }, (_, index) =>
    points[Math.floor((index + .5) * points.length / count)]);
}

function textPoints(lines, centerX = 195, centerY = 246, maxWidth = 372, fontSize = 64, fontFamily = 'Georgia, "Songti SC", "PingFang SC", serif') {
  const surface = document.createElement("canvas");
  surface.width = 780;
  surface.height = 1040;
  const ctx = surface.getContext("2d");
  ctx.scale(2, 2);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff";
  lines.forEach((line, index) => {
    ctx.font = `400 ${fontSize}px ${fontFamily}`;
    const width = ctx.measureText(line).width;
    if (width > maxWidth) ctx.font = ctx.font.replace(`${fontSize}px`, `${fontSize * maxWidth / width}px`);
    ctx.fillText(line, centerX, centerY + (index - (lines.length - 1) / 2) * fontSize * 1.15);
  });
  return filledPoints(ctx, surface);
}

function captionPoints(lines, centerY) {
  return textPoints(lines, 195, centerY, 360, 34, '"DM Sans", "PingFang SC", sans-serif')
    .map((point) => ({ ...point, particleScale: .78, caption: true }));
}

function filledPoints(ctx, surface, step = 3) {
  const { data } = ctx.getImageData(0, 0, surface.width, surface.height);
  const points = [];
  for (let y = 0; y < surface.height; y += step) {
    for (let x = 0; x < surface.width; x += step) {
      if (data[(y * surface.width + x) * 4 + 3] > 150) {
        points.push({ x: x / 2, y: y / 2, color: burgundy });
      }
    }
  }
  return points;
}

function doubleHappinessPoints() {
  const surface = document.createElement("canvas");
  surface.width = 780;
  surface.height = 1040;
  const ctx = surface.getContext("2d");
  ctx.setTransform(1.82, 0, 0, 1.82, 299, 360);
  ctx.lineWidth = 1.5;
  ctx.lineJoin = "round";
  ctx.stroke(new Path2D(doubleHappinessPath));
  return filledPoints(ctx, surface, 3);
}

function linePoints(lines, color = rose, yOffset = 0) {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  return lines.flatMap((line) => {
    path.setAttribute("d", line);
    const length = path.getTotalLength();
    const count = Math.ceil(length / 2);
    return Array.from({ length: count }, (_, index) => {
      const point = path.getPointAtLength(index * length / count);
      return { x: point.x, y: point.y + yOffset, color };
    });
  });
}

export default function WeddingStarReveal({ weddingDate, startsAt, language, reducedMotion, photos, portrait }) {
  const t = (text) => translate(language, text);
  const ceremonyCaption = t("To Our Wedding Ceremony");
  const sceneRef = useRef(null);
  const canvasRef = useRef(null);
  const assemblyProgress = useRef(0);
  const galleryHoldRef = useRef(null);
  const [now, setNow] = useState(Date.now);
  const [photoPhase, setPhotoPhase] = useState("hidden");
  const [photosReady, setPhotosReady] = useState(false);
  const hasPhotos = Boolean(photos?.length);
  const start = Date.parse(startsAt);
  const days = remainingWeddingDays(start, now);
  const countdown = days === null ? null : `${days} ${days === 1 ? "DAY" : "DAYS"} LEFT`;
  const date = language === "zh" ? weddingDate?.replace(/^(\d{4}年)(.+)$/, "$2|$1") : weddingDate?.replace(/^(\d+) (.+) (\d{4})$/, "$1 $2|$3");

  useEffect(() => {
    if (!Number.isFinite(start)) return;
    const timer = setInterval(() => setNow((previous) => {
      const current = Date.now();
      return remainingWeddingDays(start, previous) === remainingWeddingDays(start, current) ? previous : current;
    }), 1000);
    return () => clearInterval(timer);
  }, [start]);

  const canAnimate = !reducedMotion && Boolean(date);

  useLayoutEffect(() => {
    const scene = sceneRef.current;
    if (!canAnimate || !canvasRef.current.getContext("2d")) return;

    // Apply the canvas layout before paint so the text fallback never flashes.
    scene.dataset.animated = "true";
    return () => { delete scene.dataset.animated; };
  }, [canAnimate]);

  useEffect(() => {
    const scene = sceneRef.current;
    if (scene.dataset.animated !== "true") return;
    const canvas = canvasRef.current;
    const galleryHold = galleryHoldRef.current;
    const ctx = canvas.getContext("2d");

    const random = randomSequence();
    const stars = Array.from({ length: starCount }, () => ({
      x: random(), y: random(), size: .8 + random() ** 3 * .55,
      opacity: .48 + random() * .52,
      offsetX: 0, offsetY: 0,
    })).map((star) => ({
      ...star, driftX: Math.sin(star.y * 12), driftY: Math.cos(star.x * 12),
    }));
    const coupleChapter = sample([
      ...linePoints(coupleLines, burgundy), ...linePoints(heartLines, rose), ...doubleHappinessPoints(),
    ], 1800).concat(sample(captionPoints([ceremonyCaption], 410), 1200));
    const chapters = [
      sample(textPoints(["James", language === "zh" ? "与" : "&", "Poh Yee", language === "zh" ? "婚礼" : "Wedding"], 195, 246, 372, 64)),
      sample([...linePoints(portraitLines, burgundy, -55), ...linePoints(skylineLines, rose, -55), ...linePoints(marinaRingLines, burgundy, -55)]
        .map((point) => ({
          ...point,
          x: 195 + (point.x - 195) * 1.16,
          y: 220 + (point.y - 250) * 1.16,
        })), 1400).concat(sample(captionPoints(
          language === "zh" ? ["注册结婚纪念", "2026年10月17日"] : ["Our ROM", "17 October 2026"], 487,
        ), 1600)),
      sample([
        ...linePoints(invitationEnvelopeLines),
        ...textPoints(language === "zh" ? ["诚挚", "邀请你"] : ["You are", "invited"], 195, 226, 156, 42),
      ]),
      coupleChapter,
      sample([
        ...linePoints(calendarLines),
        ...textPoints([date.split("|")[0]], 195, 212, 232, 34),
        ...(date.includes("|") ? textPoints([date.split("|")[1]], 195, 293, 230, 80) : []),
      ]),
    ];
    // A date-only invitation can still show the story through the calendar.
    if (days !== null) {
      chapters.push(sample([
        ...linePoints(countdownAccents),
        ...textPoints([String(days)], 195, 225, 215, 112),
        ...textPoints([language === "zh" ? "天后举行婚礼" : days === 1 ? "Day left" : "Days left"], 195, 318, 228, 43),
      ]));
    }

    const particleCharacters = language === "zh" ? weddingCharacters : ["L", "O", "V", "E", "❤️"];
    const glyphs = new Map([burgundy, rose].map((color) => [
      color,
      particleCharacters.map((character) => {
        const glyph = document.createElement("canvas");
        glyph.width = glyph.height = 64;
        const ink = glyph.getContext("2d");
        ink.font = '500 54px "Songti SC", "PingFang SC", "Noto Serif CJK SC", serif';
        ink.textAlign = "center";
        ink.textBaseline = "middle";
        ink.fillStyle = color;
        ink.fillText(character, 32, 32);
        return glyph;
      }),
    ]));
    const stageCount = chapters.length + (hasPhotos ? 2 : 0);
    let frame = 0;
    let width = 0;
    let height = 0;
    let ratio = 1;
    let lastPaint = null;
    let lastPhotoReveal = -1;
    let lastPhotoPhase;
    let photosPrepared = false;
    let interactionMoving = false;
    const sprites = new Map();

    // Cache glyphs at their actual display resolution instead of repeatedly
    // shrinking a 64px texture for every particle on every scroll frame.
    function spriteFor(color, characterIndex, pixels) {
      const key = ((color === burgundy ? 0 : 1) * particleCharacters.length + characterIndex) * 256 + pixels;
      if (!sprites.has(key)) {
        const sprite = document.createElement("canvas");
        sprite.width = sprite.height = pixels;
        sprite.getContext("2d").drawImage(glyphs.get(color)[characterIndex], 0, 0, pixels, pixels);
        sprites.set(key, sprite);
      }
      return sprites.get(key);
    }

    const pointer = { x: 0, y: 0, active: false, dragId: null, pitch: 0, yaw: 0 };

    let pitch = 0;
    let yaw = 0;

    function movePointer(event) {
      if (event.pointerType === "touch") return;
      const bounds = canvas.getBoundingClientRect();
      const x = event.clientX - bounds.left;
      const y = event.clientY - bounds.top;
      if (pointer.dragId === event.pointerId) {
        pointer.yaw = Math.max(-1.05, Math.min(1.05, pointer.yaw + (x - pointer.x) * .007));
        pointer.pitch = Math.max(-.85, Math.min(.85, pointer.pitch - (y - pointer.y) * .007));
      }
      pointer.x = x;
      pointer.y = y;
      pointer.active = true;
      scheduleDraw();
    }

    function startDrag(event) {
      if (event.pointerType === "touch" || event.button !== 0) return;
      movePointer(event);
      pointer.dragId = event.pointerId;
      canvas.setPointerCapture(event.pointerId);
      canvas.dataset.dragging = "true";
    }

    function leavePointer() {
      if (pointer.dragId !== null) return;
      pointer.active = false;
      scheduleDraw();
    }

    function stopDrag(event) {
      if (pointer.dragId !== event.pointerId) return;
      pointer.dragId = null;
      pointer.pitch = 0;
      pointer.yaw = 0;
      delete canvas.dataset.dragging;
      leavePointer();
    }

    function updatePhotoPhase(phase) {
      if (phase !== lastPhotoPhase) {
        lastPhotoPhase = phase;
        setPhotoPhase(phase);
      }
    }

    function draw() {
      frame = 0;
      const bounds = scene.getBoundingClientRect();
      if (bounds.bottom < 0 || bounds.top > window.innerHeight) {
        updatePhotoPhase("hidden");
        return;
      }
      // Keep the sphere fully revealed during the extra mobile scroll space.
      const scrollDistance = bounds.height - height - galleryHold.offsetHeight;
      const position = Math.min(stageCount, Math.max(0, -bounds.top / Math.max(1, scrollDistance) * stageCount));
      const stageIndex = Math.min(stageCount - 1, Math.floor(position));
      const stageProgress = position - stageIndex;
      const photoReveal = stageIndex > chapters.length ? Math.min(1, stageProgress / .85) : 0;
      const index = Math.min(stageIndex, chapters.length);
      const progress = stageIndex > index ? 1 : ease(Math.min(1, stageProgress / .65));
      const scale = Math.min(width * .91 / 390, height * 1.04 / 520, 1.55);
      // Leave room for the ceremony caption under the couple and hearts.
      const coupleScale = Math.min(width * .94 / 353, height * .78 / 326, 2.35);
      const fromCouple = chapters[index - 1] === coupleChapter;
      const toCouple = chapters[index] === coupleChapter;
      const marinaScale = Math.min(width * .91 / 430, height * .70 / 550, 1.55);
      const fromScale = fromCouple ? coupleScale : index - 1 === 1 ? marinaScale : scale;
      const toScale = toCouple ? coupleScale : index === 1 ? marinaScale : scale;
      const fromCenterY = fromCouple ? 268 : 260;
      const toCenterY = toCouple ? 268 : 260;
      const drift = Math.sin(Math.PI * progress) * Math.min(width, height) * .10;
      const scattered = index === 0 ? 1 - progress : index >= chapters.length ? (index === chapters.length ? progress : 1) : 0;
      // Prepare the gallery during the last available story chapter.
      if (hasPhotos && !photosPrepared && index >= chapters.length - 1) {
        photosPrepared = true;
        setPhotosReady(true);
      }
      if (photoReveal !== lastPhotoReveal) {
        assemblyProgress.current = photoReveal;
        canvas.style.opacity = String(1 - ease(photoReveal) * .7);
        lastPhotoReveal = photoReveal;
      }
      updatePhotoPhase(photoReveal === 1 ? "visible" : photoReveal > 0 ? "assembling" : "hidden");
      // The final part of each story is a still drawing. Scrolling through
      // that hold needs no repaint unless the pointer is interacting.
      if (lastPaint?.index === index && lastPaint.progress === progress &&
          !pointer.active && !interactionMoving) return;
      lastPaint = { index, progress };
      const glyphSize = Math.max(3, 4 * scale) + scattered * 5;
      ctx.clearRect(0, 0, width, height);

      const dragging = pointer.dragId !== null;
      pitch += (pointer.pitch - pitch) * .18;
      yaw += (pointer.yaw - yaw) * .18;
      const sinPitch = Math.sin(pitch);
      const cosPitch = Math.cos(pitch);
      const sinYaw = Math.sin(yaw);
      const cosYaw = Math.cos(yaw);
      const cameraDistance = Math.max(width, height) * 1.4;
      let particlesMoving = false;
      stars.forEach((star, i) => {
        const from = chapters[index - 1]?.[i];
        const to = chapters[index]?.[i];
        const fromX = from ? width / 2 + (from.x - 195) * fromScale : star.x * width;
        const fromY = from ? height / 2 + (from.y - fromCenterY) * fromScale : star.y * height;
        const toX = to ? width / 2 + (to.x - 195) * toScale : star.x * width;
        const toY = to ? height / 2 + (to.y - toCenterY) * toScale : star.y * height;
        const x = fromX + (toX - fromX) * progress + drift * star.driftX;
        const y = fromY + (toY - fromY) * progress + drift * star.driftY;
        const color = progress < .5 ? from?.color ?? rose : to?.color ?? rose;
        const particleScale = (from?.particleScale ?? 1) +
          ((to?.particleScale ?? 1) - (from?.particleScale ?? 1)) * progress;
        const size = glyphSize * star.size * particleScale;
        const captionStrength = (from?.caption ? 1 - progress : 0) + (to?.caption ? progress : 0);
        ctx.globalAlpha = (star.opacity + (1 - star.opacity) * captionStrength) * (1 - scattered * .25);
        let projectedX = x;
        let projectedY = y;
        let projectedSize = size;
        if (pointer.active || interactionMoving) {
          const dx = x - pointer.x;
          const dy = y - pointer.y;
          const distance = pointer.active && !dragging ? Math.hypot(dx, dy) : 0;
          const influence = pointer.active && !dragging ? Math.max(0, 1 - distance / 65) ** 2 : 0;
          const push = 14 / Math.max(distance, 10);
          const targetX = influence * dx * push;
          const targetY = influence * dy * push;
          star.offsetX += (targetX - star.offsetX) * .15;
          star.offsetY += (targetY - star.offsetY) * .15;
          particlesMoving ||= Math.abs(targetX - star.offsetX) + Math.abs(targetY - star.offsetY) > .08;
          const localX = x + star.offsetX - width / 2;
          const localY = y + star.offsetY - height / 2;
          const rotatedX = localX * cosYaw;
          const yawDepth = -localX * sinYaw;
          const rotatedY = localY * cosPitch - yawDepth * sinPitch;
          const depth = localY * sinPitch + yawDepth * cosPitch;
          const perspective = cameraDistance / (cameraDistance - depth);
          projectedSize *= perspective;
          projectedX = width / 2 + rotatedX * perspective;
          projectedY = height / 2 + rotatedY * perspective;
        }
        const pixels = Math.max(1, Math.round(projectedSize * ratio));
        const glyph = spriteFor(color, i % particleCharacters.length, pixels);
        const drawnSize = pixels / ratio;
        ctx.drawImage(glyph, Math.round((projectedX - drawnSize / 2) * ratio) / ratio,
          Math.round((projectedY - drawnSize / 2) * ratio) / ratio, drawnSize, drawnSize);
      });
      const sceneRotating = Math.abs(pointer.pitch - pitch) + Math.abs(pointer.yaw - yaw) > .001;
      interactionMoving = particlesMoving || sceneRotating;
      if (interactionMoving) scheduleDraw();
    }

    function scheduleDraw() {
      if (!frame) frame = requestAnimationFrame(draw);
    }

    function resize() {
      const nextWidth = canvas.clientWidth;
      const nextHeight = canvas.clientHeight;
      const nextRatio = Math.min(window.devicePixelRatio || 1, 2);
      // Mobile browser chrome can fire resize without changing our svh stage.
      // Keep the existing bitmap in that case instead of reallocating it.
      if (nextWidth === width && nextHeight === height && nextRatio === ratio) {
        scheduleDraw();
        return;
      }
      width = nextWidth;
      height = nextHeight;
      ratio = nextRatio;
      lastPaint = null;
      sprites.clear();
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      scheduleDraw();
    }

    window.addEventListener("scroll", scheduleDraw, { passive: true });
    window.addEventListener("resize", resize);
    canvas.addEventListener("pointermove", movePointer);
    canvas.addEventListener("pointerdown", startDrag);
    canvas.addEventListener("pointerleave", leavePointer);
    canvas.addEventListener("lostpointercapture", stopDrag);
    resize();
    return () => {
      canvas.removeEventListener("pointermove", movePointer);
      canvas.removeEventListener("pointerdown", startDrag);
      canvas.removeEventListener("pointerleave", leavePointer);
      canvas.removeEventListener("lostpointercapture", stopDrag);
      delete canvas.dataset.dragging;
      window.removeEventListener("scroll", scheduleDraw);
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(frame);

      canvas.style.removeProperty("opacity");
    };
  }, [date, days, language, canAnimate, ceremonyCaption, hasPhotos]);

  return (
    <section ref={sceneRef} className="wedding-stars" data-has-photos={hasPhotos} data-photos={photoPhase}
      aria-label={t("Our story")}>
      <div className="wedding-stars__stage">
        <canvas ref={canvasRef} aria-hidden="true" />
        <div className="wedding-stars__fallback">
          <p>{t("James & Poh Yee Wedding")}</p>
          {portrait && <img src={portrait.src} width={portrait.width} height={portrait.height} loading="lazy"
            alt={(language === "zh" && portrait.altZh) || portrait.alt || ""} />}
          <p>{language === "zh" ? "我们的注册结婚纪念 · 2026年10月17日" : "Our ROM · 17 October 2026"}</p>
          <p>{t("You are invited")}</p>
          <p lang="zh">囍</p>
          <p>{ceremonyCaption}</p>
          {weddingDate && <p>{weddingDate}</p>}
          {countdown && <p>{language === "zh" ? `距离婚礼还有 ${days} 天` : countdown}</p>}
        </div>
        <div className="wedding-stars__gallery">
          {hasPhotos && (photosReady || reducedMotion) && (
            <StoryPhotoSphere visible={photoPhase !== "hidden" || reducedMotion}
              interactive={photoPhase === "visible" || reducedMotion} assemblyProgress={assemblyProgress}
              language={language} reducedMotion={reducedMotion} images={photos} />
          )}
        </div>
      </div>
      <div ref={galleryHoldRef} className="wedding-stars__gallery-hold" aria-hidden="true" />
    </section>
  );
}
