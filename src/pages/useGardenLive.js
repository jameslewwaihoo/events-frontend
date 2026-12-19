import { useEffect, useRef, useState } from "react";

export function isLivePreview(slug) {
  return slug === "wedding-preview" && window.location.origin === "http://127.0.0.1:4178";
}

const empty = { self: null, others: [], reactions: {}, positions: {} };

export default function useGardenLive(slug, allowed) {
  const preview = isLivePreview(slug);
  const enabled = allowed && (preview || (slug === "james-and-poh-yee" && window.location.origin === "https://whywedo.life"));
  const [disabled, setDisabled] = useState(false);
  const [room, setRoom] = useState(empty);
  const [status, setStatus] = useState("Connecting…");
  const socket = useRef(null);
  const lastMove = useRef(0);
  const finalMove = useRef(null);
  const lastPosition = useRef(null);

  useEffect(() => {
    if (!enabled) return;
    let closed = false, retry, attempts = 0;
    const timers = new Map();

    function connect() {
      const ws = new WebSocket(preview ? "ws://127.0.0.1:4179/garden" : "wss://whywedo.life/garden");
      socket.current = ws;
      ws.onopen = () => {
        let pass;
        try { pass = sessionStorage.getItem(`garden.${slug}.pass`); } catch { /* Private browsing */ }
        ws.send(JSON.stringify({ type: "join", pass }));
      };
      ws.onmessage = ({ data }) => {
        if (closed) return;
        const msg = JSON.parse(data);
        switch (msg.type) {
          case "welcome":
            attempts = 0;
            lastPosition.current = msg.self;
            setRoom({ self: msg.self, others: msg.others, reactions: {}, positions: msg.positions ?? {} });
            break;
          case "arrive":
            setRoom(r => ({ ...r, others: [...r.others, msg.player] }));
            break;
          case "leave":
            setRoom(r => {
              const member = r.others.find(p => p.id === msg.id);
              const positions = member?.wish
                ? { ...r.positions, [member.wish.id]: { x: member.x, y: member.y } }
                : r.positions;
              return { ...r, positions, others: r.others.filter(p => p.id !== msg.id) };
            });
            break;
          case "move":
            setRoom(r => ({ ...r, others: r.others.map(p =>
              p.id === msg.id ? { ...p, x: msg.x, y: msg.y } : p) }));
            break;
          case "react":
            setRoom(r => ({ ...r, reactions: { ...r.reactions, [msg.id]: msg } }));
            clearTimeout(timers.get(msg.id));
            timers.set(msg.id, setTimeout(() => {
              timers.delete(msg.id);
              setRoom(r => {
                const reactions = { ...r.reactions };
                delete reactions[msg.id];
                return { ...r, reactions };
              });
            }, 3400));
            break;
        }
      };
      ws.onclose = ({ code }) => {
        if (closed) return;
        if (code === 4003) return setDisabled(true);
        setRoom(empty);
        setStatus("Reconnecting…");
        retry = setTimeout(connect, Math.min(15000, 1000 * 2 ** attempts++));
      };
    }
    connect();
    return () => {
      closed = true;
      clearTimeout(retry);
      clearTimeout(finalMove.current);
      timers.forEach(clearTimeout);
      socket.current.close();
    };
  }, [enabled, preview, slug]);

  function send(event) {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(event));
  }

  function report(point) {
    if (!room.self) return;
    lastPosition.current = point;
    clearTimeout(finalMove.current);
    function publish() {
      lastMove.current = performance.now();
      send({ type: "move", x: Math.round(point.x), y: Math.round(point.y) });
    }
    if (performance.now() - lastMove.current >= 100) publish();
    else if (!point.walking) finalMove.current = setTimeout(publish, 105);
  }

  return { ...room, enabled, preview, disabled, status, report, lastPosition,
    react: (action, to) => send({ type: "react", action, to }) };
}
