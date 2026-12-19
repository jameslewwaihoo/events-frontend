import { useEffect, useRef } from "react";
import { dancePose } from "./gardenDances.js";
import { avatarWidth, avatarHeight, drawWishAvatar, loadWishAvatarArt } from "./wishAvatarArt.js";

export default function WishAvatar({ avatar, heading = 0, phase = 0, walking = false, action, offlineDance }) {
  const canvas = useRef(null);
  const lastStep = useRef(null);

  useEffect(() => {
    const context = canvas.current.getContext("2d");
    if (!context) return;
    let cancelled = false;
    let frame;
    let observer;

    const rear = Math.cos(heading) < -0.38;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const settle = !walking && !action && !reduced && lastStep.current;
    Promise.all([
      loadWishAvatarArt(avatar, rear),
      settle && Math.cos(settle.heading) < -0.38 ? loadWishAvatarArt(avatar, true) : null,
    ]).then(([atlas, opposite]) => {
      if (cancelled) return;
      const pose = { heading, phase, walking, rear };
      lastStep.current = walking ? { heading, phase } : null;
      if (settle) {
        const start = performance.now();
        function finish(now) {
          const t = Math.min(1, Math.max(0, (now - start) / 190));
          if (t === 1) return drawWishAvatar(context, atlas, avatar, pose);
          const angle = settle.heading * (1 - t * t * (3 - 2 * t));
          const behind = Math.cos(angle) < -0.38;
          drawWishAvatar(context, behind ? opposite : atlas, avatar, {
            heading: angle, phase: settle.phase, walking: true, rear: behind,
            effort: 1 - t,
          });
          frame = requestAnimationFrame(finish);
        }
        frame = requestAnimationFrame(finish);
        return;
      }
      if (walking || !["dance", "wave", "cheers"].includes(action) || reduced) {
        drawWishAvatar(context, atlas, avatar, pose);
        return;
      }
      const start = performance.now();
      let lastDraw = -Infinity;
      function animate(now) {
        frame = requestAnimationFrame(animate);
        // A slower rhythm and staggered beats for the stationary guests.
        if (offlineDance && now - lastDraw < 60) return;
        lastDraw = now;
        const beat = offlineDance ? now / offlineDance.tempo + offlineDance.offset : (now - start) / 120;
        drawWishAvatar(context, atlas, avatar, { ...pose, phase: beat, action: offlineDance ? "sway" : action,
          relaxed: offlineDance && dancePose(offlineDance.style, beat) });
      }
      if (offlineDance && typeof IntersectionObserver !== "undefined") {
        observer = new IntersectionObserver(([entry]) => {
          cancelAnimationFrame(frame);
          if (!cancelled && entry.isIntersecting) frame = requestAnimationFrame(animate);
        });
        observer.observe(context.canvas);
      } else {
        frame = requestAnimationFrame(animate);
      }
    }).catch((error) => {
      if (!cancelled) console.error("Could not draw the guestbook avatar.", error);
    });

    return () => { cancelled = true; observer?.disconnect(); cancelAnimationFrame(frame); };
  }, [avatar, heading, phase, walking, action, offlineDance]);

  return <canvas aria-hidden="true" className="wish-avatar" ref={canvas} width={avatarWidth} height={avatarHeight} />;
}
