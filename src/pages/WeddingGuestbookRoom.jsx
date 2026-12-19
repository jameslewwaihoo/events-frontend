import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { apiFetch } from "../api/client.js";
import guestbookComment from "./guestbookComment.js";
import { translate } from "./weddingLanguage.js";
import useWeddingLanguage from "./useWeddingLanguage.js";
import WeddingGuestbookHeader from "./WeddingGuestbookHeader.jsx";
import WishGarden from "./WishGarden.jsx";
import useGardenLive, { isLivePreview } from "./useGardenLive.js";
import { randomWishAvatar } from "./wishAvatarOptions.js";
import "./WeddingGuestbookRoom.css";

export default function WeddingGuestbookRoom({ slug }) {
  const [denied, setDenied] = useState(false);
  const [language, setLanguage] = useWeddingLanguage();
  const { search } = useLocation();
  const comment = guestbookComment(search);
  const demo = isLivePreview(slug) && new URLSearchParams(search).get("demo") === "100";
  const t = (key) => translate(language, key);
  const [page, setPage] = useState(null);
  const live = useGardenLive(slug, Boolean(page));
  const [cursors, setCursors] = useState([null]);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const cursor = cursors.at(-1);
  const title = page?.title ?? "James & Poh Yee";

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  useEffect(() => {
    document.title = `${translate(language, "The Wish Garden")} | ${title}`;
    return () => { document.title = "Wedding Invitation"; };
  }, [language, title]);

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ view: "avatars" });
    if (cursor !== null) query.set("before", cursor);
    else if (comment) query.set("comment", comment);

    async function loadRoom() {
      try {
        const response = await apiFetch(`/public/events/${encodeURIComponent(slug)}/guestbook?${query}`, { signal: controller.signal });
        if (response.status === 403) return setDenied(true);
        if (!response.ok) throw new Error(response.status === 404 ? "This invitation could not be found." : "");
        const result = await response.json();
        if (demo) {
          // Browser-only crowd preview. No demo guest is submitted or saved.
          while (result.messages.length < 100) {
            const number = result.messages.length + 1;
            result.messages.push({ id: -number, name: "Demo guest " + number,
              message: "Wishing you both a lifetime of happiness!", avatar: randomWishAvatar() });
          }
        }
        if (!controller.signal.aborted) setPage(result);
      } catch (error) {
        if (!controller.signal.aborted) setLoadError(error.message === "This invitation could not be found."
          ? error.message : "We couldn’t load the avatar room.");
      }
    }

    loadRoom();
    return () => controller.abort();
  }, [slug, cursor, comment, attempt, demo]);

  if (denied || live.disabled) return <Navigate replace to={`/e/${slug}/guestbook${search}`} />;
  if (!page && !loadError) return <p role="status">{t("Loading the avatar room…")}</p>;

  function changePage(nextCursors) {
    setPage(null);
    setLoadError("");
    setCursors(nextCursors);
  }

  const wishes = page?.featured
    ? [page.featured, ...page.messages.filter((wish) => wish.id !== page.featured.id)]
    : page?.messages ?? [];

  return (
    <div className="wedding-invitation guestbook-page guestbook-garden">
      <WeddingGuestbookHeader slug={slug} language={language} setLanguage={setLanguage} inRoom />
      <main className="wedding-wrap garden-content" aria-labelledby="garden-title">
        {loadError ? (
          <div className="guestbook-status">
            <p className="guestbook-error" role="alert">{t(loadError)}</p>
            <button className="btn primary" type="button"
              onClick={() => { setLoadError(""); setAttempt((current) => current + 1); }}>{t("Try again")}</button>
          </div>
        ) : (
          <div className="garden-card">
            <WishGarden key={page ? cursor ?? "first" : "loading"} live={live} wishes={wishes} overview={demo}
              featuredId={page?.featured?.id} t={t} />
            <div className="garden-card__footer">
              {page && wishes.length > 0 && (
                <p className="garden-count">{t(demo ? "{count} avatars · Demo" : "{count} avatars").replace("{count}", wishes.length)}</p>
              )}
              <p id="garden-controls" className="garden-controls">
                {t("Tap to walk or use the arrow keys. Drag to explore. Tap a guest to read their wish.")}
              </p>
              {!page && <p role="status">{t("Loading the avatar room…")}</p>}
              {page && wishes.length === 0 && <p>{t("No guests have posted with an avatar yet.")}</p>}
              {(cursors.length > 1 || page?.before != null) && (
                <div className="garden-card__pages" role="group" aria-label={t("More guests")}>
                  <button type="button" disabled={!page || cursors.length === 1}
                    onClick={() => changePage(cursors.slice(0, -1))}>{t("Previous guests")}</button>
                  <button type="button" disabled={page?.before == null}
                    onClick={() => changePage([...cursors, page.before])}>{t("More guests")}</button>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
