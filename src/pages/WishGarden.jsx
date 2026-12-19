import { memo, useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import WishAvatar from "./WishAvatar.jsx";
import WishGardenScenery from "./WishGardenScenery.jsx";
import GardenSocial, { LiveVisitor, Reaction } from "./GardenSocial.jsx";
import { randomWishAvatar } from "./wishAvatarOptions.js";
import { assignDances } from "./gardenDances.js";
import { advancePlayer, beside, bubblePosition, clamp, gardenLayout, spawn, terracePoint } from "./gardenMotion.js";

const keys = {
  ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1],
  ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0],
};
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const Scenery = memo(WishGardenScenery);

function position({ x, y }) {
  return { left: x / 16 + "%", top: y / 10 + "%", zIndex: Math.round(y), "--size": (87 + y * 0.035) / 16 + "%" };
}

const Guest = memo(function Guest({ actor, wish, label, selected, speakerRef, onSelect, index, dance }) {
  return (
    <button className="wish-garden__guest" type="button" aria-expanded={selected} aria-label={label}
      ref={selected ? speakerRef : null}
      style={position(actor)}
      onClick={() => onSelect(index)}>
      <WishAvatar avatar={wish.avatar} action="dance" offlineDance={dance} />
    </button>
  );
});

function follow(stage, point, dt) {
  const view = stage.parentElement;
  const x = stage.offsetWidth * point.x / 1600;
  const y = stage.offsetHeight * point.y / 1000;
  const w = view.clientWidth;
  const h = view.clientHeight;
  const mx = Math.min(w * 0.36, 200);
  const my = Math.min(h * 0.58, 300);
  if (dt === undefined) {
    view.scrollTo(x - w / 2, y - h * 0.64);
    return;
  }
  // After manual panning, ease back to tracking at roughly the player's speed.
  const step = dt * 420 * stage.offsetWidth / 1600;
  const left = clamp(view.scrollLeft, x - w + mx, x - mx);
  const top = clamp(view.scrollTop, y - h + 78, y - my);
  view.scrollBy(clamp(left - view.scrollLeft, -step, step), clamp(top - view.scrollTop, -step, step));
}

export default function WishGarden({ wishes, featuredId, t, live, overview = false }) {
  const [avatar] = useState(randomWishAvatar);
  const [dances] = useState(() => assignDances(wishes.length));
  const joined = useRef(null);
  const [recipientId, setRecipientId] = useState(null);
  const [hasWalked, setHasWalked] = useState(false);
  const online = [live.self, ...live.others].filter(Boolean);
  const onlineWishes = new Set(online.map(p => p.wish?.id).filter(Boolean));
  function reactionFor(member) {
    if (!member) return;
    const received = Object.values(live.reactions).filter(event => event.to === member.id)
      .sort((a, b) => b.at - a.at)[0];
    const sent = live.reactions[member.id];
    if (received && (!sent || received.at > sent.at)) {
      return { ...received, from: online.find(p => p.id === received.id)?.name };
    }
    return sent;
  }
  const reaction = reactionFor(live.self);
  const [player, setPlayer] = useState(spawn);
  const { scale, spots } = useMemo(() => gardenLayout(wishes.length), [wishes.length]);
  const guests = wishes.map((wish, index) => live.positions[wish.id] ?? spots[index]);
  const minZoom = scale === 1 ? 0 : -Math.max(1, Math.round(Math.log(scale) / Math.log(1.32)));
  const [selected, setSelected] = useState(() => wishes.findIndex(wish => wish.id === featuredId));
  const [zoom, setZoom] = useState(overview ? minZoom : 0);
  const stage = useRef(null);
  const speakerRef = useRef(null);
  const bubble = useRef(null);
  const tools = useRef(null);
  const target = useRef(null);
  const held = useRef(new Set());
  const keyboardWalk = useRef(false);
  const drag = useRef(null);
  const [marker, setMarker] = useState(null);
  const [dismissed, setDismissed] = useState(-1);

  const recipient = live.others.find(p => p.id === recipientId ||
    (p.wish && p.wish.id === wishes[selected]?.id));
  const near = !hasWalked ? -1 : guests.findIndex(({ x, y }, i) => !onlineWishes.has(wishes[i].id) &&
    Math.hypot(player.x - x, player.y - y) < 100 / scale);
  const active = recipient ? -1 : selected >= 0 ? selected : !player.walking && near !== dismissed ? near : -1;
  const wish = wishes[active];
  const ownWish = wish && wish.id === live.self?.wish?.id;
  const speaker = ownWish ? player : guests[active];

  const placeWish = useEffectEvent(() => {
    const node = bubble.current;
    if (!node || !speakerRef.current) return;
    const view = stage.current.parentElement;
    const bounds = view.getBoundingClientRect();
    const guest = speakerRef.current.getBoundingClientRect();
    const controls = tools.current.getBoundingClientRect();
    const { top, left, tip, flip } = bubblePosition({
      x: guest.left + guest.width / 2 - bounds.left,
      top: guest.top - bounds.top,
      bottom: guest.bottom - bounds.top,
    }, node.getBoundingClientRect(), bounds, {
      left: controls.left - bounds.left, bottom: controls.bottom - bounds.top,
    });
    node.style.left = (left + view.scrollLeft) + "px";
    node.style.top = (top + view.scrollTop) + "px";
    node.style.setProperty("--tip", tip + "px");
    node.toggleAttribute("data-below", flip);
  });

  const centerView = useEffectEvent(() => {
    follow(stage.current, speaker ?? player);
    placeWish();
  });
  useLayoutEffect(() => {
    const observer = new ResizeObserver(centerView);
    observer.observe(stage.current);
    observer.observe(stage.current.parentElement);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    if (!bubble.current) return;
    placeWish();
    const observer = new ResizeObserver(placeWish);
    observer.observe(bubble.current);
    return () => observer.disconnect();
  }, [active, ownWish]);

  const tick = useEffectEvent((dt) => {
    if (live.self && joined.current !== live.self) {
      joined.current = live.self;
      const { x, y } = live.lastPosition.current;
      setPlayer(spawn({ x, y }));
      return;
    }
    if (held.current.size) {
      let dx = 0, dy = 0;
      for (const key of held.current) {
        dx += keys[key][0];
        dy += keys[key][1];
      }
      target.current = terracePoint(player.x + dx * 48 / scale, player.y + dy * 48 / scale);
    }
    const still = reducedMotion();
    if (target.current) {
      if (target.current.guestIndex != null) {
        target.current = beside(guests[target.current.guestIndex], guests, scale);
      }
      const next = advancePlayer(player, target.current, still ? Infinity : dt, scale);
      if (!next.walking) {
        target.current = null;
        setMarker(null);
      }
      // A tapped destination is already in view. Only keyboard walking needs tracking.
      if (keyboardWalk.current && !drag.current?.moving) follow(stage.current, next, dt);
      live.report(next);
      setPlayer(next);
    }
  });

  useEffect(() => {
    let frame;
    let last = performance.now();
    function advance(now) {
      frame = requestAnimationFrame(advance);
      if (now - last < 15) return;
      const dt = Math.min(0.065, (now - last) / 1000);
      last = now;
      tick(dt);
    }
    frame = requestAnimationFrame(advance);
    const pressed = held.current;
    const reset = () => pressed.clear();
    window.addEventListener("blur", reset);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("blur", reset);
    };
  }, []);

  function closeWish() {
    setRecipientId(null);
    setDismissed(active);
    setSelected(-1);
    stage.current.focus({ preventScroll: true });
  }

  function moveWithKeyboard(event) {
    if (event.key === "Escape" && (wish || recipient)) return closeWish();
    if (event.target !== stage.current || event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const step = keys[key];
    if (!step) return;
    event.preventDefault();
    if (event.repeat) return;
    held.current.add(key);
    setHasWalked(true);
    setRecipientId(null);
    keyboardWalk.current = true;
    setSelected(-1);
    setDismissed(-1);
    setMarker(null);
    target.current = terracePoint(player.x + step[0] * 48 / scale, player.y + step[1] * 48 / scale);
  }

  function moveWithPointer(event) {
    if (event.target !== stage.current || drag.current?.moved) return;
    const bounds = stage.current.getBoundingClientRect();
    stage.current.focus({ preventScroll: true });
    const goal = terracePoint((event.clientX - bounds.left) / bounds.width * 1600,
      (event.clientY - bounds.top) / bounds.height * 1000);
    setHasWalked(true);
    setRecipientId(null);
    setSelected(-1);
    setDismissed(-1);
    keyboardWalk.current = false;
    target.current = goal;
    setMarker(goal);
  }

  function startPan(event) {
    drag.current = null;
    if (event.pointerType !== "mouse" || event.button !== 0 || event.target !== stage.current) return;
    const view = stage.current.parentElement;
    if (view.scrollWidth <= view.clientWidth && view.scrollHeight <= view.clientHeight) return;
    drag.current = { x: event.clientX, y: event.clientY, left: view.scrollLeft, top: view.scrollTop };
    stage.current.setPointerCapture(event.pointerId);
  }

  function pan(event) {
    const start = drag.current;
    if (!start || !stage.current.hasPointerCapture(event.pointerId)) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!start.moved && Math.hypot(dx, dy) < 5) return;
    start.moved = true;
    start.moving = true;
    stage.current.parentElement.scrollTo(start.left - dx, start.top - dy);
  }

  const selectGuest = useCallback(i => {
    setRecipientId(null);
    keyboardWalk.current = false;
    setSelected(i);
    setMarker(null);
    target.current = { guestIndex: i };
  }, []);
  const selectLive = useCallback(id => {
    setSelected(-1);
    setRecipientId(previous => previous === id ? null : id);
  }, []);

  return (
    <div className="garden-view">
      <div className="garden-scroll">
        <div className="wish-garden" ref={stage} role="region" aria-label={t("Walkable guestbook")}
          style={{ "--zoom": zoom === minZoom ? 1 : scale * 1.32 ** zoom, "--garden-scale": scale }}
          aria-describedby="garden-controls" tabIndex={0} onKeyDown={moveWithKeyboard}
          onPointerDown={startPan} onPointerMove={pan}
          onLostPointerCapture={() => { if (drag.current) drag.current.moving = false; }}
          onKeyUp={e => held.current.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key)}
          onBlur={() => held.current.clear()} onClick={moveWithPointer}>
          <Scenery />
          {marker && <div className="garden-target" style={position(marker)} aria-hidden="true" />}
          {guests.map((actor, i) => !onlineWishes.has(wishes[i].id) && (
            <Guest key={wishes[i].id} actor={actor} wish={wishes[i]} index={i} speakerRef={speakerRef}
              label={t("Read {name}’s wish").replace("{name}", () => wishes[i].name)} selected={active === i}
              dance={dances[i]} onSelect={selectGuest} />
          ))}
          {live.others.map(member => (
            <LiveVisitor key={member.id} member={member} selected={member.id === recipientId}
              onSelect={selectLive} position={position} scale={scale} reaction={reactionFor(member)} t={t} />
          ))}
          <div className="wish-garden__player" ref={ownWish ? speakerRef : null}
            aria-hidden="true" style={position(player)} data-action={reaction?.action}>
            <span className="wish-garden__you">
              {live.self && <i className="garden-online-dot" aria-hidden="true" />}
              {t("You")}
            </span>
            <WishAvatar avatar={live.self?.avatar ?? avatar} {...player} action={reaction?.action} />
            <Reaction event={reaction} t={t} />
          </div>
          <span className="wish-garden__announcement" role="status">
            {wish && t("{name}’s wish is open.").replace("{name}", () => wish.name)}
          </span>
          {wish && (
            <section key={wish.id} ref={bubble} className="wish-garden__bubble" aria-labelledby="garden-wish-author">
              <div className="wish-garden__bubble-heading">
                <strong id="garden-wish-author" dir="auto" title={wish.name}>{wish.name}</strong>
                <button type="button" aria-label={t("Close wish")} onClick={closeWish}>×</button>
              </div>
              <blockquote dir="auto" tabIndex={0} aria-labelledby="garden-wish-author">{wish.message}</blockquote>
            </section>
          )}
        </div>
      </div>
      {live.enabled && <GardenSocial live={live} t={t} recipient={recipient} select={selectLive} clear={closeWish} />}
      <div className="garden-tools" ref={tools}>
        <button type="button" aria-label={t("Zoom in")} title={t("Zoom in")} disabled={zoom === 2} onClick={() => setZoom(zoom + 1)}>+</button>
        <button type="button" aria-label={t("Zoom out")} title={t("Zoom out")} disabled={zoom <= minZoom} onClick={() => setZoom(zoom - 1)}>−</button>
        <button type="button" aria-label={t("Find me")} title={t("Find me")}
          onClick={() => { closeWish(); follow(stage.current, player); }}>
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <circle cx="12" cy="12" r="7.5" /><circle cx="12" cy="12" r="2.5" fill="currentColor" />
            <path d="M12 1v4m0 14v4M1 12h4m14 0h4" />
          </svg>
        </button>
      </div>
    </div>
  );
}
