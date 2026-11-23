import { translate } from "./weddingLanguage.js";
import { useEffect, useRef, useState } from "react";
import WeddingPhotoThumbnails from "./WeddingPhotoThumbnails.jsx";

export default function WeddingPhotos({ language, reducedMotion, photos }) {
  const t = (text) => translate(language, text);
  const photoDescriptions = photos.map((photo, index) => (language === "zh" && photo.altZh) || photo.alt ||
    (language === "zh" ? `注册结婚纪念，照片 ${index + 1}` : `ROM day, photo ${index + 1}`));
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [keyboardFocus, setKeyboardFocus] = useState(false);
  const [holdingPhoto, setHoldingPhoto] = useState(false);
  const [inView, setInView] = useState(false);
  const [pageActive, setPageActive] = useState(() => !document.hidden);
  const [instantChange, setInstantChange] = useState(false);
  const carousel = useRef(null);
  const dialog = useRef(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const swipeStart = useRef(null);
  const suppressPhotoClick = useRef(false);
  const total = photos.length;
  const offsets = total > 2 ? [-1, 0, 1] : total === 2 ? [0, 1] : [0];

  function changePhoto(step, instant = false) {
    setInstantChange(instant);
    setIndex((current) => (current + step + total) % total);
  }

  function markPointerInput() {
    carousel.current.setAttribute("data-pointer-input", "");
    dialog.current.setAttribute("data-pointer-input", "");
    setKeyboardFocus(false);
  }

  function openGallery(photoIndex) {
    setIndex(photoIndex);
    dialog.current.showModal();
    setPreviewOpen(true);
  }

  function startSwipe(event) {
    if (!event.isPrimary || event.button !== 0 || swipeStart.current) return;
    const { target, pointerId, clientX, clientY } = event;
    suppressPhotoClick.current = false;
    swipeStart.current = {
      target, pointerId, x: clientX, y: clientY, stage: event.currentTarget,
      axis: null, frame: 0, offset: 0, travel: 0,
    };
    setHoldingPhoto(true);
    // Capture on the pressed photo so a tap still reaches its button.
    if (!target.hasPointerCapture(pointerId)) target.setPointerCapture(pointerId);
  }

  function moveSlideshowSwipe(event) {
    const swipe = swipeStart.current;
    if (reducedMotion || total < 2 || !swipe || event.pointerId !== swipe.pointerId) return;

    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    if (!swipe.axis && Math.max(Math.abs(dx), Math.abs(dy)) > 8) {
      swipe.axis = Math.abs(dx) > Math.abs(dy) ? "horizontal" : "vertical";
      if (swipe.axis === "horizontal") {
        swipe.travel = swipe.stage.clientWidth * .6;
        swipe.stage.dataset.dragging = "";
      }
    }
    if (swipe.axis !== "horizontal") return;

    suppressPhotoClick.current = true;
    swipe.offset = Math.max(-swipe.travel, Math.min(swipe.travel, dx));
    // Only move the cards once per frame, without re-rendering the slideshow.
    if (!swipe.frame) swipe.frame = requestAnimationFrame(() => {
      swipe.frame = 0;
      swipe.stage.style.setProperty("--slide-drag-x", `${swipe.offset}px`);
    });
  }

  function finishSwipe(event) {
    const start = swipeStart.current;
    if (!start || event.pointerId !== start.pointerId) return;
    if (event.type === "lostpointercapture" && event.target !== start.target) return;
    swipeStart.current = null;
    cancelAnimationFrame(start.frame);
    delete start.stage.dataset.dragging;
    start.stage.style.removeProperty("--slide-drag-x");
    setHoldingPhoto(false);
    if (event.type !== "pointerup") return;

    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    suppressPhotoClick.current ||= Math.max(Math.abs(dx), Math.abs(dy)) > 10;
    if (start.axis !== "vertical" && Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
      changePhoto(dx < 0 ? 1 : -1);
    }
  }

  useEffect(() => {
    const surface = carousel.current;
    if (!surface) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting));
    observer.observe(surface);
    function updateVisibility() {
      setPageActive(!document.hidden);
    }
    document.addEventListener("visibilitychange", updateVisibility);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(swipeStart.current?.frame ?? 0);
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  }, [total]);

  useEffect(() => {
    if (reducedMotion || hovered || keyboardFocus || holdingPhoto || previewOpen || !inView || !pageActive || total < 2) return;
    const timer = setTimeout(() => {
      if (swipeStart.current || dialog.current.open) return;
      setInstantChange(false);
      setIndex((index + 1) % total);
    }, 4500);
    return () => clearTimeout(timer);
  }, [index, reducedMotion, hovered, keyboardFocus, holdingPhoto, previewOpen, inView, pageActive, total]);

  useEffect(() => {
    const current = dialog.current;
    const surface = carousel.current;
    function restoreKeyboardFocus() {
      current.removeAttribute("data-pointer-input");
      surface?.removeAttribute("data-pointer-input");
    }
    function onKeyDown(event) {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        const step = event.key === "ArrowLeft" ? -1 : 1;
        setIndex((value) => (value + step + total) % total);
      }
    }
    window.addEventListener("keydown", restoreKeyboardFocus, true);
    current.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", restoreKeyboardFocus, true);
      current.removeEventListener("keydown", onKeyDown);
    };
  }, [total]);

  return (
    <>
      <div className="wedding-gallery__head">
        <h2 id="invite-photos-title">{t("Our ROM day")}</h2>
      </div>
      {total > 0 && (
        <div ref={carousel} className="wedding-slideshow" data-instant={instantChange || undefined} role="region"
          aria-roledescription={language === "zh" ? "轮播图" : "carousel"} aria-label={t("Our ROM day photo gallery")}
          tabIndex={-1}
          onPointerDownCapture={markPointerInput}
          onFocus={(event) => setKeyboardFocus(!event.currentTarget.hasAttribute("data-pointer-input") &&
            event.target.matches(":focus-visible"))}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setKeyboardFocus(false);
          }}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            event.currentTarget.focus({ preventScroll: true });
            changePhoto(event.key === "ArrowLeft" ? -1 : 1, true);
          }}>
          <div className="wedding-slideshow__stage"
            onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(true); }}
            onPointerLeave={(event) => { if (event.pointerType === "mouse") setHovered(false); }}
            onPointerDown={startSwipe} onPointerMove={moveSlideshowSwipe} onPointerUp={finishSwipe}
            onPointerCancel={finishSwipe} onLostPointerCapture={finishSwipe}
            onClickCapture={(event) => {
              if (!suppressPhotoClick.current || event.detail === 0) return;
              event.preventDefault();
              event.stopPropagation();
            }}>
            {offsets.map((offset) => {
              const photoIndex = (index + offset + total) % total;
              const photo = photos[photoIndex];
              const centered = offset === 0;
              return (
                <button key={photo.id} type="button" className="wedding-slideshow__card" data-position={offset}
                  aria-label={`${t(centered ? "View photo" : "Bring photo to front")} · ${photoDescriptions[photoIndex]}`}
                  aria-haspopup={centered ? "dialog" : undefined}
                  onClick={(event) => {
                    if (centered) openGallery(photoIndex);
                    else {
                      setInstantChange(event.detail === 0);
                      setIndex(photoIndex);
                    }
                  }}>
                  <img src={photo.src} alt="" width={photo.width} height={photo.height} loading="lazy" draggable="false" />
                </button>
              );
            })}
          </div>
        </div>
      )}
      <dialog ref={dialog} className="wedding-photo-dialog wedding-photo-dialog--rom"
        aria-label={t("Our ROM day photo gallery")} onClose={() => setPreviewOpen(false)}
        onPointerDownCapture={markPointerInput}>
        <div className="wedding-photo-dialog__bar">
          <span className="wedding-photo-dialog__count" aria-live="polite">{index + 1} / {total}</span>
          <button type="button" onClick={() => dialog.current.close()} aria-label={t("Close gallery")}><span className="wedding-close-icon" aria-hidden="true" /></button>
          <div className="wedding-photo-dialog__controls">
            <button type="button" onClick={() => changePhoto(-1)} aria-label={t("Previous")}>
              <span className="wedding-arrow wedding-arrow--left" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => changePhoto(1)} aria-label={t("Next")}>
              <span className="wedding-arrow" aria-hidden="true" />
            </button>
          </div>
        </div>
        {total > 0 && (
          <div className="wedding-photo-dialog__stage" onPointerDown={startSwipe} onPointerUp={finishSwipe}
            onPointerCancel={finishSwipe} onLostPointerCapture={finishSwipe}>
            <img src={photos[index].src} alt={photoDescriptions[index]} width={photos[index].width} height={photos[index].height} loading="lazy" draggable="false" />
          </div>
        )}
        {previewOpen && <WeddingPhotoThumbnails photos={photos} index={index} language={language}
          describePhoto={(_photo, photoIndex) => photoDescriptions[photoIndex]} onSelect={setIndex} />}
      </dialog>
    </>
  );
}
