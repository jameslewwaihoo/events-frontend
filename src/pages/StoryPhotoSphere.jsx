import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createPhoneSphereRenderer } from "./phoneSphereRenderer.js";
import { translate } from "./weddingLanguage.js";
import WeddingPhotoThumbnails from "./WeddingPhotoThumbnails.jsx";

const frameDesigns = ["plum", "rose", "parchment", "garland"];
const rotationKeys = {
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
  ArrowUp: [1, 0],
  ArrowDown: [-1, 0],
};
const hoverEnlargement = .85;
const autoSpinSpeed = .085;
const swipeThreshold = 6;
const previewSwipeThreshold = 40;
const goldenAngle = Math.PI * (3 - Math.sqrt(5));

// Orientations use unit quaternions, so the sphere can rotate past its poles.
function normalizeRotation(x, y, z, w) {
  const scale = 1 / Math.hypot(x, y, z, w);
  return [x * scale, y * scale, z * scale, w * scale];
}

function axisRotation(x, y, z, angle) {
  const sine = Math.sin(angle / 2);
  return [x * sine, y * sine, z * sine, Math.cos(angle / 2)];
}

function rotate([x, y, z, w], [a, b, c, d]) {
  return normalizeRotation(
    w * a + x * d + y * c - z * b,
    w * b - x * c + y * d + z * a,
    w * c + x * b - y * a + z * d,
    w * d - x * a - y * b - z * c,
  );
}

function easeRotation(from, to, amount) {
  const [x, y, z, w] = from;
  const [a, b, c, d] = to;
  // Opposite signs represent the same orientation. Follow the shorter arc.
  const sign = x * a + y * b + z * c + w * d < 0 ? -1 : 1;
  return normalizeRotation(
    x + (sign * a - x) * amount,
    y + (sign * b - y) * amount,
    z + (sign * c - z) * amount,
    w + (sign * d - w) * amount,
  );
}

function trackballPoint(clientX, clientY, bounds) {
  const radius = Math.min(bounds.width, bounds.height) / 2;
  const x = (clientX - bounds.left - bounds.width / 2) / radius;
  const y = (clientY - bounds.top - bounds.height / 2) / radius;
  const distance = Math.hypot(x, y);
  // A curved edge keeps the drag continuous when the pointer leaves the sphere.
  const z = distance < Math.SQRT1_2 ? Math.sqrt(1 - distance * distance) : .5 / distance;
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

function trackballRotation([x, y, z], [a, b, c]) {
  return normalizeRotation(y * c - z * b, z * a - x * c, x * b - y * a, 1 + x * a + y * b + z * c);
}

const initialOrientation = axisRotation(1, 0, 0, .18);

function Blossoms() {
  return (
    <>
      <span className="wedding-stars__blossoms"><i /><i /><i /></span>
      <span className="wedding-stars__blossoms wedding-stars__blossoms--opposite">
        <i /><i /><i />
      </span>
    </>
  );
}

export default function StoryPhotoSphere({ visible, interactive, assemblyProgress, language, reducedMotion, images }) {
  const sphere = useRef(null);
  const phoneCanvas = useRef(null);
  const phoneRenderer = useRef(null);
  const dialog = useRef(null);
  const previewSwipeStart = useRef(null);
  const previewRail = useRef(null);
  const previewSettle = useRef(null);
  const pressedBackdrop = useRef(false);
  const rotation = useRef({ target: initialOrientation, rendered: initialOrientation, momentum: null });
  const sphereDrag = useRef(null);
  const suppressSwipeClick = useRef(false);
  const highlightedInFront = useRef(new Set());
  const interaction = useRef({ hovered: null });
  const [selected, setSelected] = useState(null);
  const [photos] = useState(() => {
    const shuffled = [...images];
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      [shuffled[index], shuffled[swap]] = [shuffled[swap], shuffled[index]];
    }
    return shuffled;
  });
  const previewOpen = selected !== null;
  const selectedPhoto = previewOpen ? photos[selected] : null;
  const photoDescription = (photo) => (language === "zh" && photo?.altZh) || photo?.alt || photo?.altZh;
  const genericPhotoDescription = (index) => language === "zh" ? `我们的回忆，照片 ${index + 1}` : `Our memories, photo ${index + 1}`;
  const description = photoDescription(selectedPhoto);
  const hasCaptions = photos.some((photo) => photo.alt || photo.altZh);
  const t = (text) => translate(language, text);

  function finishRotation() {
    const drag = sphereDrag.current;
    if (drag) delete drag.surface.dataset.dragging;
    sphereDrag.current = null;
    rotation.current.momentum = null;
  }

  function startSphereDrag(event) {
    if (!event.isPrimary || event.button !== 0 || sphereDrag.current) return;
    const { clientX, clientY, pointerId, target, currentTarget: surface } = event;
    suppressSwipeClick.current = false;
    rotation.current.momentum = null;
    rotation.current.target = rotation.current.rendered;
    const bounds = surface.getBoundingClientRect();
    sphereDrag.current = {
      pointerId, target, surface, bounds,
      startX: clientX, startY: clientY, lastX: clientX, lastY: clientY,
      point: trackballPoint(clientX, clientY, bounds),
      lastTime: event.timeStamp,
      momentum: null,
      moved: false,
    };
    hoverPhoto(null);
    // Keep capture on the pressed photo so a simple press can still open it.
    if (!target.hasPointerCapture(pointerId)) target.setPointerCapture(pointerId);
  }

  function moveSphereDrag(event) {
    const drag = sphereDrag.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const { clientX, clientY, timeStamp } = event;
    if (!drag.moved) {
      const dx = clientX - drag.startX;
      const dy = clientY - drag.startY;
      const distance = Math.hypot(dx, dy);
      if (distance <= swipeThreshold) return;

      drag.moved = true;
      suppressSwipeClick.current = true;
      drag.surface.dataset.dragging = "true";
      drag.point = trackballPoint(
        drag.startX + dx * swipeThreshold / distance,
        drag.startY + dy * swipeThreshold / distance,
        drag.bounds,
      );
    }
    if (clientX === drag.lastX && clientY === drag.lastY) return;

    const point = trackballPoint(clientX, clientY, drag.bounds);
    const delta = trackballRotation(drag.point, point);
    rotation.current.target = rotate(delta, rotation.current.target);
    const [x, y, z, w] = delta;
    const length = Math.hypot(x, y, z);
    const elapsed = (timeStamp - drag.lastTime) / 1000;
    if (length > 0 && elapsed > 0) {
      drag.momentum = {
        x: x / length, y: y / length, z: z / length,
        speed: Math.min(3.2, 2 * Math.atan2(length, w) / elapsed),
      };
    }
    drag.point = point;
    drag.lastX = clientX;
    drag.lastY = clientY;
    drag.lastTime = timeStamp;
  }

  function finishSphereDrag(event) {
    const drag = sphereDrag.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (event.type === "lostpointercapture" && event.target !== drag.target) return;

    // A quick swipe may reach pointerup before any pointermove is delivered.
    const released = event.type === "pointerup";
    if (released) moveSphereDrag(event);
    finishRotation();
    if (released && drag.momentum) {
      const idleTime = Math.max(0, event.timeStamp - drag.lastTime);
      rotation.current.momentum = {
        ...drag.momentum,
        speed: drag.momentum.speed * Math.max(0, 1 - idleTime / 90),
      };
    }
  }

  function spinSphere() {
    if (sphereDrag.current) return;
    hoverPhoto(null);
    rotation.current.momentum = { x: 0, y: 1, z: 0, speed: 4.8, damping: 4.2 };
  }

  function rotateWithKeys(event) {
    if (event.target !== event.currentTarget || !Object.hasOwn(rotationKeys, event.key)) return;
    event.preventDefault();
    const [x, y] = rotationKeys[event.key];
    const motion = rotation.current;
    motion.momentum = null;
    motion.target = rotate(axisRotation(x, y, 0, .24), motion.rendered);
    motion.rendered = motion.target;
  }

  function hoverPhoto(index) {
    interaction.current.hovered = index;
  }

  function markPointerInput() {
    sphere.current.setAttribute("data-pointer-input", "");
    dialog.current.setAttribute("data-pointer-input", "");
  }

  function openPhoto(index) {
    hoverPhoto(null);
    setSelected(index);
  }

  function closePhoto() {
    previewSwipeStart.current = null;
    finishPreviewSettle(false);
    hoverPhoto(null);
    setSelected(null);
  }

  function changePhoto(step) {
    setSelected((current) => current === null ? null : (current + step + photos.length) % photos.length);
  }

  function finishPreviewSettle(commit) {
    const settle = previewSettle.current;
    if (!settle) return;

    previewSettle.current = null;
    settle.animation.cancel();
    previewRail.current?.style.removeProperty("transform");
    if (commit && settle.step) changePhoto(settle.step);
  }

  function navigatePhoto(step) {
    finishPreviewSettle(true);
    changePhoto(step);
  }

  function startPreviewSwipe(event) {
    if (!event.isPrimary || event.button !== 0 || previewSwipeStart.current) return;
    finishPreviewSettle(true);
    const { pointerId, clientX, clientY } = event;
    previewSwipeStart.current = {
      pointerId, x: clientX, y: clientY,
      width: previewRail.current.clientWidth, offset: 0, axis: null,
    };
    event.currentTarget.setPointerCapture(pointerId);
  }

  function movePreviewSwipe(event) {
    const swipe = previewSwipeStart.current;
    if (!swipe || swipe.pointerId !== event.pointerId || reducedMotion) return;

    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    if (!swipe.axis && Math.max(Math.abs(dx), Math.abs(dy)) >= swipeThreshold) {
      swipe.axis = Math.abs(dx) > Math.abs(dy) ? "horizontal" : "vertical";
    }
    if (swipe.axis !== "horizontal") return;
    swipe.offset = Math.max(-swipe.width, Math.min(swipe.width, dx));
    previewRail.current.style.transform = `translate3d(${swipe.offset}px, 0, 0)`;
  }

  function finishPreviewSwipe(event) {
    const swipe = previewSwipeStart.current;
    if (!swipe || swipe.pointerId !== event.pointerId) return;
    if (event.type === "lostpointercapture" && event.target !== event.currentTarget) return;
    previewSwipeStart.current = null;

    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    const advances = event.type === "pointerup" && swipe.axis !== "vertical" &&
      Math.abs(dx) >= previewSwipeThreshold && Math.abs(dx) > Math.abs(dy);
    const step = advances ? (dx < 0 ? 1 : -1) : 0;
    const rail = previewRail.current;

    if (reducedMotion || (!step && !swipe.offset)) {
      rail.style.removeProperty("transform");
      if (step) changePhoto(step);
      return;
    }

    const animation = rail.animate([
      { transform: `translate3d(${swipe.offset}px, 0, 0)` },
      { transform: `translate3d(${-step * swipe.width}px, 0, 0)` },
    ], { duration: 200, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "forwards" });
    previewSettle.current = { animation, step };
    animation.onfinish = () => {
      // Recenter the rail and replace the active photo in the same paint.
      if (previewSettle.current?.animation === animation) flushSync(() => finishPreviewSettle(true));
    };
  }

  useEffect(() => {
    if (!visible && !previewOpen) return;
    const surface = sphere.current;
    const modal = dialog.current;
    function restoreKeyboardFocus() {
      surface.removeAttribute("data-pointer-input");
      modal.removeAttribute("data-pointer-input");
    }

    // Tab can enter the gallery from elsewhere on the page.
    window.addEventListener("keydown", restoreKeyboardFocus, true);
    return () => window.removeEventListener("keydown", restoreKeyboardFocus, true);
  }, [visible, previewOpen]);

  useEffect(() => {
    if (!previewOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current.showModal();
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [previewOpen]);

  useEffect(() => {
    const surface = sphere.current;
    if (!visible) {
      surface.removeAttribute("data-painted");
      return;
    }
    if (previewOpen || reducedMotion) return;
    let painted = surface.hasAttribute("data-painted");
    const phoneLayout = window.matchMedia("(max-width: 650px)");
    let renderer = null;
    let useCanvas = false;
    const cards = Array.from(surface.querySelectorAll(".wedding-stars__sphere-item"), (item, index) => {
      const y = 1 - 2 * (index + .5) / photos.length;
      const ring = Math.sqrt(1 - y * y);
      const angle = index * goldenAngle;
      return {
        item, index, image: item.querySelector("img"),
        x: Math.cos(angle) * ring,
        y,
        z: Math.sin(angle) * ring,
        entryX: Math.cos(angle + .4),
        entryY: Math.sin(angle + .4),
        entryDelay: (index * .618 % 1) * .32,
        screenX: 0, screenY: 0, depth: 0, rank: index,
        hoverAmount: 0, opacity: null, layer: null,
      };
    });
    const depthOrder = [...cards];
    const paintOrder = [...cards];
    let radius = 0;
    let entryWidth = 0;
    let entryHeight = 0;
    let frame;
    let lastTime = 0;
    let highlightTime = 0;
    let nextHighlight = .8;
    let highlightStrength = 0;
    const highlights = new Map();
    function resize() {
      const width = surface.clientWidth;
      const height = surface.clientHeight;
      radius = Math.min(width * .34, Math.max(1, height - 100) * .33, 330);
      entryWidth = width * .55;
      entryHeight = Math.min(height * .55, radius + 70);
      if (phoneLayout.matches && !renderer) {
        const canvas = phoneCanvas.current;
        if (phoneRenderer.current?.canvas !== canvas) {
          phoneRenderer.current = createPhoneSphereRenderer(canvas);
        }
        renderer = phoneRenderer.current;
      }
      useCanvas = phoneLayout.matches && renderer !== null;
      surface.toggleAttribute("data-phone-renderer", useCanvas);
      surface.style.setProperty("--sphere-drag-size", `${2 * radius + Math.min(140, width * .24)}px`);
      if (useCanvas) renderer.resize(width, height, radius);
      else {
        // The desktop cards may still have their last styles from before resizing.
        for (const card of cards) {
          card.opacity = null;
          card.layer = null;
        }
      }
    }
    const observer = new ResizeObserver(resize);
    resize();
    observer.observe(surface);
    phoneLayout.addEventListener("change", resize);
    window.addEventListener("blur", finishRotation);

    function draw(time) {
      const elapsed = lastTime ? Math.min(time - lastTime, 50) / 1000 : 0;
      lastTime = time;
      const { hovered: active } = interaction.current;
      const motion = rotation.current;
      const assembly = assemblyProgress.current;
      const canSpin = assembly === 1 && !sphereDrag.current && active === null && !document.hidden;
      const coasting = canSpin && motion.momentum?.speed > .02;
      const autoSpinning = canSpin && !coasting;
      if (coasting) {
        const { x, y, z, speed, damping = 11 } = motion.momentum;
        const decay = Math.exp(-elapsed * damping);
        motion.target = rotate(axisRotation(x, y, z, speed * (1 - decay) / damping), motion.target);
        motion.momentum.speed *= decay;
      } else if (autoSpinning) {
        motion.momentum = null;
        motion.target = rotate(axisRotation(0, 1, 0, autoSpinSpeed * elapsed), motion.target);
        highlightTime += elapsed;
      }

      motion.rendered = easeRotation(motion.rendered, motion.target, 1 - Math.exp(-elapsed * 45));
      highlightStrength += ((autoSpinning ? 1 : 0) - highlightStrength) * Math.min(1, elapsed * 8);
      const camera = radius * 4;
      const [x, y, z, w] = motion.rendered;
      const xx = 1 - 2 * (y * y + z * z);
      const xy = 2 * (x * y - z * w);
      const xz = 2 * (x * z + y * w);
      const yx = 2 * (x * y + z * w);
      const yy = 1 - 2 * (x * x + z * z);
      const yz = 2 * (y * z - x * w);
      const zx = 2 * (x * z - y * w);
      const zy = 2 * (y * z + x * w);
      const zz = 1 - 2 * (x * x + y * y);
      for (const card of cards) {
        card.screenX = xx * card.x + xy * card.y + xz * card.z;
        card.screenY = yx * card.x + yy * card.y + yz * card.z;
        card.depth = zx * card.x + zy * card.y + zz * card.z;
        if (card.depth <= 0) highlightedInFront.current.delete(card.index);
      }
      // Keep existing stacking ranks until two cards actually change order.
      if (depthOrder.some((card, index) => index > 0 && depthOrder[index - 1].depth > card.depth)) {
        depthOrder.sort((a, b) => a.depth - b.depth);
        depthOrder.forEach((card, index) => { card.rank = index; });
      }
      for (const [index, highlight] of highlights) {
        if (highlightTime - highlight.start >= 5) highlights.delete(index);
      }
      if (autoSpinning && highlightTime >= nextHighlight) {
        const candidates = cards.filter(({ index, depth }) =>
          depth > .35 && !highlights.has(index) && !highlightedInFront.current.has(index));
        if (candidates.length) {
          const { index } = candidates[Math.floor(Math.random() * candidates.length)];
          highlights.set(index, { start: highlightTime, amount: .65 + Math.random() * .15 });
          highlightedInFront.current.add(index);
        }
        nextHighlight = highlightTime + 5.6 + Math.random() * .7;
      }
      for (const card of cards) {
        const { item, index, screenX, screenY, depth } = card;
        const perspective = camera / (camera - depth * radius);
        const highlight = highlights.get(index);
        const pulse = highlight ? Math.sin(Math.PI * (highlightTime - highlight.start) / 5) ** 2 : 0;
        const autoEnlargement = pulse * (highlight?.amount ?? 0) * highlightStrength *
          Math.max(0, Math.min(1, (depth + .1) / .45));
        card.hoverAmount += ((index === active ? hoverEnlargement : 0) - card.hoverAmount) * Math.min(1, elapsed * 10);
        const enlargement = Math.max(autoEnlargement, card.hoverAmount);
        let size = (.77 + .16 * depth) * perspective * (1 + enlargement);
        let offsetX = screenX * radius * perspective;
        let offsetY = screenY * radius * perspective;
        let arrivalOpacity = 1;
        if (assembly < 1) {
          const travel = Math.max(0, Math.min(1, (assembly - card.entryDelay) / (1 - card.entryDelay)));
          const arrival = travel * travel * (3 - 2 * travel);
          offsetX = offsetX * arrival + card.entryX * entryWidth * (1 - arrival);
          offsetY = offsetY * arrival + card.entryY * entryHeight * (1 - arrival);
          size *= .7 + .3 * arrival;
          arrivalOpacity = Math.min(1, travel * 4);
        }
        const baseOpacity = .28 + .72 * (1 + Math.min(0, depth));
        const opacity = Math.round((baseOpacity + (1 - baseOpacity) * card.hoverAmount / hoverEnlargement) *
          arrivalOpacity * 100) / 100;
        let layer = card.rank;
        if (autoEnlargement > .01) layer = 2500 + card.rank;
        if (card.hoverAmount > .01) layer = 3500 + card.rank;

        if (useCanvas) {
          card.offsetX = offsetX;
          card.offsetY = offsetY;
          card.scale = size;
          card.layer = layer;
          card.opacity = opacity;
          continue;
        }

        item.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0) translate(-50%, -50%) scale(${size})`;
        if (opacity !== card.opacity) {
          item.style.opacity = opacity;
          card.opacity = opacity;
        }
        if (layer !== card.layer) {
          item.style.zIndex = layer;
          card.layer = layer;
        }
      }

      if (useCanvas) {
        paintOrder.sort((a, b) => a.layer - b.layer);
        const focused = surface.hasAttribute("data-pointer-input") ? null : active;
        renderer.paint(paintOrder, focused);
      }
      if (!painted) {
        surface.setAttribute("data-painted", "");
        painted = true;
      }
      frame = requestAnimationFrame(draw);
    }

    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      phoneLayout.removeEventListener("change", resize);
      window.removeEventListener("blur", finishRotation);
      finishRotation();
    };
  }, [visible, photos, previewOpen, reducedMotion, assemblyProgress]);

  const galleryLabel = language === "zh" ? "我们的回忆相册" : "Our memories photo sphere";
  const photoButtons = photos.map((photo, index) => (
    <div key={photo.id} className="wedding-stars__sphere-item">
      <button type="button" className="wedding-stars__photo"
        data-frame={frameDesigns[index % frameDesigns.length]}
        aria-label={language === "zh" ? `放大照片 ${index + 1} / ${photos.length}` : `Preview photo ${index + 1} of ${photos.length}`}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse" && !sphereDrag.current && !rotation.current.momentum) {
            hoverPhoto(index);
          }
        }}
        onPointerLeave={() => hoverPhoto(null)}
        onFocus={(event) => {
          if (!sphere.current.hasAttribute("data-pointer-input") && event.currentTarget.matches(":focus-visible")) {
            hoverPhoto(index);
          }
        }}
        onBlur={() => hoverPhoto(null)}
        onClick={() => openPhoto(index)}>
        <img src={photo.thumbnail} width={photo.width} height={photo.height} alt=""
          loading="lazy" decoding="async" draggable="false" />
        {!reducedMotion && <Blossoms />}
      </button>
    </div>
  ));

  return (
    <>
      <div ref={sphere} className="wedding-stars__sphere" data-still={reducedMotion || undefined}
        aria-hidden={!interactive} inert={!interactive}>
        {reducedMotion ? (
          <details className="wedding-stars__still-gallery" onPointerDownCapture={markPointerInput}>
            <summary>{language === "zh" ? `查看全部 ${photos.length} 张回忆照片` : `View all ${photos.length} photos`}</summary>
            <div className="wedding-stars__still-grid">{photoButtons}</div>
          </details>
        ) : (
          <>
            <div className="wedding-stars__sphere-track" tabIndex={0} role="group"
              aria-label={galleryLabel} aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"
              onKeyDown={rotateWithKeys}
              onPointerDownCapture={markPointerInput}
              onPointerDown={startSphereDrag} onPointerMove={moveSphereDrag}
              onPointerUp={finishSphereDrag} onPointerCancel={finishSphereDrag} onLostPointerCapture={finishSphereDrag}
              onClickCapture={(event) => {
                if (suppressSwipeClick.current && event.detail > 0) {
                  event.preventDefault();
                  event.stopPropagation();
                }
              }}
              onClick={(event) => {
                if (event.target !== event.currentTarget || !sphere.current.hasAttribute("data-phone-renderer")) return;
                const index = phoneRenderer.current?.photoAt(event.clientX, event.clientY);
                if (index != null) openPhoto(index);
              }}>
              <canvas ref={phoneCanvas} className="wedding-stars__phone-sphere" aria-hidden="true" />
              {photoButtons}
            </div>
            <button type="button" className="wedding-stars__spin" onClick={spinSphere}>
              <span aria-hidden="true">↻</span>
              {language === "zh" ? "转一转！" : "Spin Us!"}
            </button>
          </>
        )}
      </div>
      <dialog ref={dialog} className="wedding-photo-dialog wedding-stars__photo-dialog" data-has-captions={hasCaptions} onClose={closePhoto}
        onPointerDownCapture={(event) => {
          markPointerInput();
          if (event.isPrimary) pressedBackdrop.current = event.target === event.currentTarget;
        }}
        aria-label={language === "zh" ? "我们的回忆相册" : "Our memories photo preview"}
        onClick={(event) => {
          if (pressedBackdrop.current && event.target === event.currentTarget) dialog.current.close();
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            navigatePhoto(event.key === "ArrowLeft" ? -1 : 1);
          }
        }}>
        {selected !== null && (
          <>
            <div className="wedding-photo-dialog__bar">
              <span className="wedding-photo-dialog__count" aria-live="polite">{selected + 1} / {photos.length}</span>
              <button type="button" onClick={() => dialog.current.close()}
                aria-label={t("Close gallery")}><span className="wedding-close-icon" aria-hidden="true" /></button>
              <div className="wedding-photo-dialog__controls">
                <button type="button" onClick={() => navigatePhoto(-1)} aria-label={t("Previous")}>
                  <span className="wedding-arrow wedding-arrow--left" aria-hidden="true" />
                </button>
                <button type="button" onClick={() => navigatePhoto(1)} aria-label={t("Next")}>
                  <span className="wedding-arrow" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="wedding-photo-dialog__stage" onPointerDown={startPreviewSwipe}
              onPointerMove={movePreviewSwipe} onPointerUp={finishPreviewSwipe}
              onPointerCancel={finishPreviewSwipe} onLostPointerCapture={finishPreviewSwipe}>
              <div className="wedding-stars__preview-window">
                <div ref={previewRail} className="wedding-stars__preview-rail">
                  {(reducedMotion ? [0] : [-1, 0, 1]).map((offset) => {
                    const index = (selected + offset + photos.length) % photos.length;
                    const photo = photos[index];
                    return (
                      <div key={photos.length > 2 ? photo.id : offset} className="wedding-stars__preview-slide" aria-hidden={offset !== 0}>
                        <img src={offset === 0 ? photo.src : photo.thumbnail}
                          style={{
                            "--preview-photo-width": `${photo.width}px`,
                            "--preview-photo-ratio": photo.width / photo.height,
                          }}
                          width={photo.width} height={photo.height} draggable="false" alt={offset === 0 ? genericPhotoDescription(index) : ""} />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            {hasCaptions && <p className="wedding-photo-dialog__description" aria-live="polite">{description}</p>}
            <WeddingPhotoThumbnails photos={photos} index={selected} language={language}
              describePhoto={(photo, index) => photoDescription(photo) || genericPhotoDescription(index)}
              onSelect={(index) => {
                finishPreviewSettle(false);
                setSelected(index);
              }} />
          </>
        )}
      </dialog>
    </>
  );
}
