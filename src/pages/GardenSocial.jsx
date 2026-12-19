import { memo, useEffect, useRef, useState } from "react";
import WishAvatar from "./WishAvatar.jsx";
import { spawn, walk, walkingSpeed } from "./gardenMotion.js";
import { actions, greetings } from "./gardenActions.js";
import "./GardenSocial.css";

export function Reaction({ event, t }) {
  if (!event) return null;
  const [icon, label] = actions[event.action] ?? ["", greetings[event.action]];
  return (
    <span className="live-reaction" key={event.at} data-action={event.action}>
      {event.from && <small>{event.from}</small>}
      {icon ? <span aria-label={t(label)}>{icon}</span> : t(label)}
      {event.action === "heart" && <i aria-hidden="true">♥</i>}
    </span>
  );
}

export const LiveVisitor = memo(function LiveVisitor({ member, selected, onSelect, reaction, position, scale, t }) {
  const [actor, setActor] = useState(() => spawn({ x: member.x, y: member.y }));
  const current = useRef(actor);
  useEffect(() => {
    const target = { x: member.x, y: member.y };
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame;
    let last = performance.now();
    function advance(now) {
      const distance = Math.hypot(target.x - current.current.x, target.y - current.current.y);
      const speed = Math.max(walkingSpeed / scale, distance * 6);
      const dt = Math.min(0.08, (now - last) / 1000);
      last = now;
      current.current = walk(current.current, target, still || distance < 1 ? Infinity : Math.max(1, dt * speed), scale);
      setActor(current.current);
      if (current.current.walking) frame = requestAnimationFrame(advance);
    }
    frame = requestAnimationFrame(advance);
    return () => cancelAnimationFrame(frame);
  }, [member.x, member.y, scale]);

  return (
    <button type="button" className="wish-garden__guest live-visitor" style={position(actor)}
      aria-pressed={selected} aria-label={t("Interact with {name}").replace("{name}", () => member.name)}
      onClick={() => onSelect(member.id)} data-action={reaction?.action}>
      <span className="live-name">
        <i className="garden-online-dot" aria-hidden="true" />
        <span dir="auto">{member.name}</span>
      </span>
      <WishAvatar avatar={member.avatar} {...actor} action={reaction?.action} />
      <Reaction event={reaction} t={t} />
    </button>
  );
});

export default function GardenSocial({ live, t, recipient, select, clear }) {
  const [menu, setMenu] = useState("");
  const [cooldown, setCooldown] = useState(false);
  const wait = useRef(null);
  useEffect(() => () => clearTimeout(wait.current), []);
  const members = [live.self, ...live.others].filter(Boolean);

  function send(action) {
    if (cooldown) return;
    live.react(action, recipient?.id);
    setMenu("");
    setCooldown(true);
    wait.current = setTimeout(() => setCooldown(false), 950);
  }
  const toggle = name => setMenu(menu === name ? "" : name);
  const online = live.self && t("{count} online").replace("{count}", members.length);
  return (
    <>
      <div className="garden-presence">
        <button type="button" className="presence-count" aria-expanded={menu === "people"}
          onClick={() => toggle("people")} disabled={!live.self}>
          <i />{online || t(live.status)} {live.self && <span aria-hidden="true">⌄</span>}
        </button>
        {menu === "people" && live.self && (
          <div className="live-panel garden-people">
            {members.map(p => (
              <button type="button" key={p.id} disabled={p.id === live.self.id}
                onClick={() => { setMenu(""); select(p.id); }}>
                <WishAvatar avatar={p.avatar} />
                <span>{p.name}{p.id === live.self.id && " · " + t("You")}</span>
              </button>
            ))}
            {live.preview && <a href="/e/wedding-preview/guestbook/room" target="_blank" rel="noopener noreferrer">
              {t("Open a second guest")} ↗
            </a>}
          </div>
        )}
      </div>
      {live.self && (
        <div className="garden-social" onKeyDown={e => { if (e.key === "Escape") { setMenu(""); clear(); } }}>
          {recipient && menu !== "chat" && (
            <div className="live-panel garden-recipient">
              <button type="button" onClick={clear} aria-label={t("Clear recipient")}>×</button>
              <strong>{t("To {name}").replace("{name}", () => recipient.name)}</strong>
              {recipient.wish && <p dir="auto">{recipient.wish.message}</p>}
            </div>
          )}
          {menu === "chat" && (
            <div className="live-panel garden-phrases">
              {recipient && <strong>{t("To {name}").replace("{name}", () => recipient.name)}</strong>}
              {Object.entries(greetings).map(([key, text]) => (
                <button type="button" key={key} onClick={() => send(key)} disabled={cooldown}>{t(text)}</button>
              ))}
            </div>
          )}
          <div className="garden-emotes" role="group" aria-label={t("Reactions")}>
            {Object.entries(actions).map(([key, [icon, label]]) => (
              <button type="button" key={key} title={t(label)} aria-label={t(label)} disabled={cooldown}
                onClick={() => send(key)}><span aria-hidden="true">{icon}</span></button>
            ))}
            <button type="button" aria-label={t("Quick messages")} title={t("Quick messages")}
              aria-expanded={menu === "chat"} onClick={() => toggle("chat")}>💬</button>
          </div>
        </div>
      )}
    </>
  );
}
