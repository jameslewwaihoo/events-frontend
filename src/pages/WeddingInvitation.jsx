import { translate } from "./weddingLanguage.js";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link, useLocation } from "react-router-dom";
import { apiFetch } from "../api/client.js";
import HouseholdRsvp from "./HouseholdRsvp.jsx";
import WeddingStarReveal from "./WeddingStarReveal.jsx";
import WeddingPhotos from "./WeddingPhotos.jsx";
import { weddingCalendar } from "./weddingCalendar.js";
import { remainingWeddingSeconds, secondsPerDay } from "./weddingCountdown.js";
import useWeddingLanguage from "./useWeddingLanguage.js";
import "./WeddingInvitation.css";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });
const timeFormat = new Intl.DateTimeFormat("en-MY", {
  hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kuala_Lumpur",
});

const chineseDate = new Intl.DateTimeFormat("zh-CN", { dateStyle: "long", timeZone: "UTC" });
const canonMelodyStart = 12;

function formatDate(date, language) {
  return (language === "zh" ? chineseDate : dateFormat).format(new Date(date));
}

function formatTime(session, language) {
  const formatter = language === "zh" ? new Intl.DateTimeFormat("zh-CN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kuala_Lumpur" }) : timeFormat;
  const start = formatter.format(new Date(session.start_at));
  return session.end_at ? `${start} – ${formatter.format(new Date(session.end_at))}` : start;
}

function goTo(section) {
  const target = document.getElementById(section);
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: "start", behavior: "instant" });
}

const countdownUnits = [
  ["Days", secondsPerDay],
  ["Hours", 3600, 24],
  ["Minutes", 60, 60],
  ["Seconds", 1, 60],
];

function formatRemaining(seconds, unit, cycle) {
  const total = Math.floor(seconds / unit);
  return String(cycle ? total % cycle : total).padStart(2, "0");
}

function CountdownValue({ value, previous }) {
  const previousDigits = previous.padStart(value.length, "0").slice(-value.length);
  return (
    <dd>
      <span className="wedding-countdown__sr">{value}</span>
      <span className="wedding-countdown__value" aria-hidden="true">
        {Array.from(value, (digit, index) => {
          const earlier = previousDigits[index];
          const changed = earlier !== digit;
          return (
            <span className="wedding-countdown__digit" key={`${value.length - index}:${digit}`}>
              {changed && <span className="wedding-countdown__outgoing">{earlier}</span>}
              <span className={changed ? "wedding-countdown__incoming" : undefined}>{digit}</span>
            </span>
          );
        })}
      </span>
    </dd>
  );
}

function Countdown({ startsAt, t }) {
  const [clock, setClock] = useState(() => {
    const now = Date.now();
    return { now, previous: now };
  });
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setClock((last) => ({ now, previous: last.now }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const start = Date.parse(startsAt);
  const seconds = remainingWeddingSeconds(start, clock.now);
  const previousSeconds = remainingWeddingSeconds(start, clock.previous);
  if (seconds === null) return null;

  return (
    <dl className="wedding-countdown" aria-label={t("Countdown to the wedding")}>
      {countdownUnits.map(([label, unit, cycle]) => (
        <div key={label}>
          <dt>{t(label)}</dt>
          <CountdownValue value={formatRemaining(seconds, unit, cycle)}
            previous={formatRemaining(previousSeconds, unit, cycle)} />
        </div>
      ))}
    </dl>
  );
}

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

function subscribeToMotionPreference(notify) {
  const preference = window.matchMedia(reducedMotionQuery);
  preference.addEventListener("change", notify);
  return () => preference.removeEventListener("change", notify);
}

function getMotionPreference() {
  return window.matchMedia(reducedMotionQuery).matches;
}

export default function WeddingInvitation({ slug }) {
  const reducedMotion = useSyncExternalStore(subscribeToMotionPreference, getMotionPreference);
  const [language, setLanguage] = useWeddingLanguage();
  const { hash } = useLocation();
  const invitationToken = new URLSearchParams(hash.slice(1)).get("invite");
  const guestbookLocation = { invitationToken };
  const guestbookPath = `/e/${slug}/guestbook`;
  const t = (text) => translate(language, text);

  const [event, setEvent] = useState(null);
  const [error, setError] = useState("");
  const musicPlayer = useRef(null);
  const rsvpCard = useRef(null);
  const musicAutoplayAttempted = useRef(false);
  const musicGesturePending = useRef(true);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [musicError, setMusicError] = useState(false);
  const track = event?.music?.[language];
  const musicCredit = event?.music_credits?.[language];
  const musicAction = t(musicPlaying ? "Pause music" : "Play music");
  const loading = !event && !error;
  const showWishes = event?.show_wishes_in_navigation === true;
  const cover = event?.photos?.cover;
  const romPhotos = event?.photos?.rom;

  const playMusic = useCallback((src, autoplay = false) => {
    const audio = musicPlayer.current;
    if (audio.getAttribute("src") !== src || audio.error) {
      audio.src = src;
      if (src.endsWith("/music/library-31")) audio.currentTime = canonMelodyStart;
    }

    audio.play().catch((reason) => {
      if (reason.name === "AbortError" || (autoplay && reason.name === "NotAllowedError")) return;
      if (audio.getAttribute("src") === src) setMusicError(true);
    });
  }, []);

  useEffect(() => {
    const audio = musicPlayer.current;
    return () => audio.pause();
  }, []);

  useEffect(() => {
    if (!track || !musicGesturePending.current) return;

    function startMusicOnClick(event) {
      if (!event.isTrusted || !musicGesturePending.current) return;
      // The music and language buttons handle playback themselves.
      if (event.target.closest(".wedding-music, .wedding-language")) return;

      musicGesturePending.current = false;
      if (musicPlayer.current.paused) playMusic(track, true);
    }

    document.addEventListener("click", startMusicOnClick, true);
    if (!musicAutoplayAttempted.current) {
      musicAutoplayAttempted.current = true;
      playMusic(track, true);
    }
    return () => document.removeEventListener("click", startMusicOnClick, true);
  }, [track, playMusic]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const retryDelays = [250, 750];
    const loadError = "We couldn’t load the invitation. Please refresh to try again.";
    let retryTimer;

    async function load(attempt = 0) {
      try {
        const response = await apiFetch(`/public/events/${encodeURIComponent(slug)}`, { signal });
        if (signal.aborted) return;
        if (response.ok) {
          const data = await response.json();
          if (!signal.aborted) setEvent(data);
          return;
        }
        if (response.status < 500 && response.status !== 408) {
          setError(response.status === 404 ? "This invitation could not be found." : loadError);
          return;
        }
      } catch {
        // A temporary connection failure can recover on the next attempt.
      }
      if (signal.aborted) return;
      if (attempt < retryDelays.length) {
        retryTimer = setTimeout(() => load(attempt + 1), retryDelays[attempt]);
      } else {
        setError(loadError);
      }
    }

    load();
    return () => {
      controller.abort();
      clearTimeout(retryTimer);
    };
  }, [slug]);

  useEffect(() => {
    const card = rsvpCard.current;
    const viewport = window.visualViewport;
    if (!card || !viewport || !window.matchMedia("(any-pointer: coarse)").matches) return;

    const header = card.closest(".wedding-invitation").querySelector(".wedding-header");
    let restingHeight = viewport.height;
    let timer;

    function focusedField() {
      const field = document.activeElement;
      return card.contains(field) && field.matches('input:not([type="radio"]), textarea') ? field : null;
    }

    function keepFieldVisible() {
      const field = focusedField();
      if (!field || Math.abs(viewport.scale - 1) > .01) return;
      const uncoveredHeight = Math.max(restingHeight, window.innerHeight);
      if (uncoveredHeight - viewport.height < 100) return;

      const top = Math.max(viewport.offsetTop, header.getBoundingClientRect().bottom) + 12;
      const bottom = viewport.offsetTop + viewport.height - 12;
      if (bottom <= top) return;

      const bounds = field.getBoundingClientRect();
      const scroll = bounds.top < top || bounds.height > bottom - top
        ? bounds.top - top
        : Math.max(0, bounds.bottom - bottom);
      if (Math.abs(scroll) > 1) window.scrollBy({ top: scroll, behavior: "instant" });
    }

    function checkAfterKeyboardMoves() {
      clearTimeout(timer);
      if (focusedField()) {
        // Let the browser finish its own keyboard resize and focus scroll first.
        timer = setTimeout(keepFieldVisible, 150);
      } else if (Math.abs(viewport.scale - 1) <= .01) {
        restingHeight = viewport.height;
      }
    }

    card.addEventListener("focusin", checkAfterKeyboardMoves);
    viewport.addEventListener("resize", checkAfterKeyboardMoves);
    return () => {
      clearTimeout(timer);
      card.removeEventListener("focusin", checkAfterKeyboardMoves);
      viewport.removeEventListener("resize", checkAfterKeyboardMoves);
    };
  }, [event]);

  const eventTitle = event?.title ?? "James & Poh Yee";
  useEffect(() => {
    document.title = `${eventTitle} | ${translate(language, "Wedding Invitation")}`;
    return () => { document.title = "Wedding Invitation"; };
  }, [eventTitle, language]);

  const [firstName, ...otherNames] = eventTitle.split(" & ");
  const weddingDate = event?.event_date ? formatDate(event.event_date, language) : null;
  const deadline = event?.rsvp_deadline ? formatDate(event.rsvp_deadline, language) : null;
  const sessions = event?.sessions?.filter((session) => session.start_at) ?? [];
  const venue = event?.venue_name || event?.venue_address;
  const venueAddress = event?.venue_address === venue ? null : event?.venue_address;

  function toggleMusic() {
    musicGesturePending.current = false;
    setMusicError(false);
    if (musicPlayer.current.paused) playMusic(track);
    else musicPlayer.current.pause();
  }

  function switchLanguage() {
    const next = language === "zh" ? "en" : "zh";
    const nextTrack = event?.music?.[next];
    const audio = musicPlayer.current;

    setLanguage(next);
    setMusicError(false);
    if (nextTrack && musicGesturePending.current && audio.paused) {
      musicGesturePending.current = false;
      playMusic(nextTrack, true);
      return;
    }
    if (track === nextTrack || !audio.hasAttribute("src")) return;

    if (nextTrack && !audio.paused) {
      playMusic(nextTrack);
    } else {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
  }

  function downloadCalendar() {
    const file = new Blob([weddingCalendar({ ...event, welcome_message: t(event.welcome_message) }, sessions, slug, undefined, language)], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = "james-and-poh-yee-wedding.ics";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="wedding-invitation wedding-invitation--main">
      <header className="wedding-header">
        <div className="wedding-wrap wedding-header__inner">
          <button type="button" className="wedding-wordmark" onClick={() => goTo("invite-home")} aria-label={t("James and Poh Yee, back to top")}>J<span>&</span>P</button>
          <nav className="wedding-nav" aria-label={t("Wedding invitation")}>
            <button type="button" disabled={!event} onClick={() => goTo("invite-details")}>{t("Details")}</button>
            {Boolean(romPhotos?.length) && <button type="button" onClick={() => goTo("invite-photos")}>{t("Photos")}</button>}
            <button type="button" className="wedding-nav__reply" disabled={!event} onClick={() => goTo("invite-rsvp")}>{t("RSVP")} <span className="wedding-arrow wedding-arrow--external" aria-hidden="true" /></button>
            {showWishes && <Link className="wedding-nav__wishes" to={guestbookPath} state={guestbookLocation}>{t("Wishes")}</Link>}
            {track && <button type="button" className="wedding-music" aria-label={musicAction} title={musicAction} onClick={toggleMusic}>
              <span aria-hidden="true">{musicPlaying ? "Ⅱ" : "♪"}</span>
            </button>}
            <button type="button" className="wedding-language" lang={language === "zh" ? "en" : "zh-Hans"}
              onClick={switchLanguage}>
              {language === "zh" ? "English" : "简体中文"}
            </button>
          </nav>
        </div>
        <audio hidden ref={musicPlayer} loop preload="none"
          onPlay={(event) => {
            const playing = !event.currentTarget.paused;
            if (playing) musicGesturePending.current = false;
            setMusicPlaying(playing);
          }}
          onPause={(event) => setMusicPlaying(!event.currentTarget.paused)}
          onError={(event) => {
            setMusicPlaying(false);
            if (event.currentTarget.hasAttribute("src")) setMusicError(true);
          }} />
        {track && musicError && <p className="wedding-music-error" role="status">{t("Music couldn’t play. Try again.")}</p>}
      </header>

      <main aria-busy={loading}>
        <section id="invite-home" className="wedding-wrap wedding-hero" tabIndex="-1" aria-labelledby="invite-title">
          <div className="wedding-hero__copy">
            <h1 id="invite-title">{firstName}{otherNames.length > 0 && <span><i>&</i> {otherNames.join(" & ")}</span>}</h1>
            {weddingDate && <p className="wedding-hero__date"><time dateTime={event.event_date}>{weddingDate}</time></p>}
            {event?.welcome_message && <p className="wedding-hero__message">{t(event.welcome_message)}</p>}
            {loading && <p className="wedding-hero__message">{t("Loading your invitation…")}</p>}
            {error && <p className="alert danger" role="alert">{t(error)}</p>}
            {event && (
              <div className="wedding-hero__actions">
                <button type="button" className="btn primary wedding-hero__reply" onClick={() => goTo("invite-rsvp")}>
                  {t("RSVP")} <span className="wedding-arrow wedding-arrow--down" aria-hidden="true" />
                </button>
                <Link className="wedding-guestbook-link" to={guestbookPath} state={guestbookLocation}>{t("Guestbook")}</Link>
              </div>
            )}
          </div>
          {(loading || cover) && (
            <figure className="wedding-hero__portrait" aria-hidden={loading || undefined}>
              {cover ? (
                <img className="wedding-hero__photo" src={cover.src} alt={(language === "zh" && cover.altZh) || cover.alt || ""}
                  width={cover.width} height={cover.height} fetchPriority="high" />
              ) : <div className="wedding-hero__photo" />}
            </figure>
          )}
        </section>

        {event && (
          <>
            <WeddingStarReveal key={language} language={language} reducedMotion={reducedMotion} weddingDate={weddingDate} startsAt={sessions[0]?.start_at}
              photos={event?.photos?.story} portrait={event?.photos?.portrait} />

            <section id="invite-details" className="wedding-details" tabIndex="-1" aria-labelledby="invite-details-title">
              <div className="wedding-wrap wedding-details__inner">
                <div>
                  <h2 id="invite-details-title">{t("Wedding details")}</h2>
                  {sessions[0]?.start_at && <Countdown t={t} startsAt={sessions[0].start_at} />}
                </div>
                <dl className="wedding-facts">
                  <div>
                    <dt>{t("When")}</dt>
                    <dd>
                      {weddingDate && <strong>{weddingDate}</strong>}
                      {sessions.map((session) => <span key={session.id}>{sessions.length > 1 ? `${session.name} · ` : ""}{formatTime(session, language)}</span>)}
                      {sessions.length > 0 && <button type="button" className="wedding-calendar-download" onClick={downloadCalendar}>{t("Add to calendar")} <span className="wedding-arrow wedding-arrow--down" aria-hidden="true" /></button>}
                    </dd>
                  </div>
                  <div>
                    <dt>{t("Where")}</dt>
                    <dd>
                      {venue ? <strong>{venue}</strong> : <span>{t("Venue details to follow")}</span>}
                      {venueAddress && <span>{venueAddress}</span>}
                      {event?.venue_map_url && <a href={event.venue_map_url} target="_blank" rel="noreferrer">{t("Open in Google Maps")} <span className="wedding-arrow wedding-arrow--external" aria-hidden="true" /></a>}
                    </dd>
                  </div>
                </dl>
              </div>
            </section>

            <section id="invite-rsvp" className="wedding-reply" tabIndex="-1" aria-labelledby="invite-rsvp-title">
              <div className="wedding-wrap wedding-reply__inner">
                <div className="wedding-reply__copy">
                  <h2 id="invite-rsvp-title">{t("RSVP")}</h2>
                  {deadline && <p>{language === "zh" ? <>请于 <strong>{deadline}</strong> 前回覆。</> : <>Please reply by <strong>{deadline}</strong>.</>}</p>}
                </div>
                <div ref={rsvpCard} className="wedding-reply__card">
                  {event.private_rsvp ? <HouseholdRsvp language={language} slug={slug} closed={event.rsvp_closed}
                    sharedSeatLimit={event.shared_rsvp_seat_limit} offersWhatsappReceipt={event.offers_whatsapp_receipt}
                    showRemarks={false} avatarsEnabled={event.avatars_enabled} showPublicWish /> : <p>{t("RSVP is currently unavailable.")}</p>}
                </div>
              </div>
            </section>

            <section className="wedding-wrap wedding-guestbook-callout" aria-labelledby="invite-guestbook-title">
              <div>
                <h2 id="invite-guestbook-title">{t("A message for the couple")}</h2>
                <p>{t("Read the wishes our guests shared with their RSVPs.")}</p>
              </div>
              <Link className="btn primary" to={guestbookPath} state={guestbookLocation}>{t("Read the wishes")}</Link>
            </section>

            {Boolean(romPhotos?.length) && (
              <section id="invite-photos" className="wedding-wrap wedding-gallery" tabIndex="-1" aria-labelledby="invite-photos-title">
                <WeddingPhotos language={language} reducedMotion={reducedMotion} photos={romPhotos} />
              </section>
            )}
          </>
        )}
      </main>

      <footer className="wedding-wrap wedding-footer">
        <span>{eventTitle}</span>
        <button type="button" onClick={() => goTo("invite-home")}>{t("Back to top")} <span className="wedding-arrow wedding-arrow--up" aria-hidden="true" /></button>
        {musicCredit && <small className="wedding-footer__music">
          <a href={musicCredit.source}>{musicCredit.title} · {musicCredit.artist}</a>
          {" · "}<a href={musicCredit.license_url}>{musicCredit.license}</a>
        </small>}
      </footer>
    </div>
  );
}
