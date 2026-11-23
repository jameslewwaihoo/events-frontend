import { useEffect, useRef } from "react";
import { translate } from "./weddingLanguage.js";

export default function WeddingPhotoThumbnails({ photos, index, describePhoto, onSelect, language }) {
  const strip = useRef(null);

  useEffect(() => {
    // Wait for the dialog to open before measuring its thumbnail strip.
    const frame = requestAnimationFrame(() => {
      const thumbnails = strip.current;
      const selected = thumbnails.children[index];
      if (!selected || !thumbnails.clientWidth) return;

      const bounds = thumbnails.getBoundingClientRect();
      const active = selected.getBoundingClientRect();
      if (active.left < bounds.left || active.right > bounds.right) {
        thumbnails.scrollLeft += active.left + active.width / 2 - (bounds.left + bounds.width / 2);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [index, photos.length]);

  return (
    <div className="wedding-photo-dialog__thumbs" ref={strip} role="group" aria-label={translate(language, "Photo thumbnails")}>
      {photos.map((photo, photoIndex) => (
        <button key={photo.id} type="button" onClick={() => onSelect(photoIndex)}
          aria-label={`${photoIndex + 1} / ${photos.length} · ${describePhoto(photo, photoIndex)}`}
          aria-current={photoIndex === index ? "true" : undefined}>
          <img src={photo.thumbnail} alt="" width="44" height="50" loading="lazy" />
        </button>
      ))}
    </div>
  );
}
