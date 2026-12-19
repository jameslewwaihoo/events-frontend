import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { apiFetch } from "../api/client.js";
import guestbookComment from "./guestbookComment.js";
import { translate } from "./weddingLanguage.js";
import useWeddingLanguage from "./useWeddingLanguage.js";
import WeddingGuestbookHeader from "./WeddingGuestbookHeader.jsx";
import "./WeddingGuestbook.css";

const dateOptions = { dateStyle: "long", timeZone: "Asia/Singapore" };
const wishDates = {
  en: new Intl.DateTimeFormat("en-GB", dateOptions),
  zh: new Intl.DateTimeFormat("zh-CN", dateOptions),
};

export default function WeddingGuestbook({ slug }) {
  const [language, setLanguage] = useWeddingLanguage();
  const t = (key) => translate(language, key);
  const { state, search } = useLocation();
  const commentToken = guestbookComment(search);
  const endpoint = `/public/events/${encodeURIComponent(slug)}/guestbook`;
  const [book, setBook] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const title = book?.title ?? "James & Poh Yee";

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  useEffect(() => {
    document.title = `${translate(language, "Guestbook")} | ${title}`;
    return () => { document.title = "Wedding Invitation"; };
  }, [language, title]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function loadBook() {
      const messages = [];
      let before = null;
      let featured = null;
      let page;

      try {
        do {
          const query = new URLSearchParams();
          if (before !== null) query.set("before", before);
          else if (commentToken) query.set("comment", commentToken);
          const url = query.size ? `${endpoint}?${query}` : endpoint;
          const response = await apiFetch(url, { signal });
          if (response.status === 404) {
            if (!signal.aborted) setLoadError("This invitation could not be found.");
            return;
          }
          if (!response.ok) throw new Error();
          page = await response.json();
          if (before === null) featured = page.featured ?? null;
          messages.push(...page.messages);
          before = page.before;
        } while (before !== null);

        if (!signal.aborted) {
          setBook({
            title: page.title,
            avatarsEnabled: page.avatars_enabled,
            featuredId: featured?.id,
            messages: featured ? [featured, ...messages.filter((wish) => wish.id !== featured.id)] : messages,
          });
        }
      } catch {
        if (!signal.aborted) setLoadError("We couldn’t load the guestbook.");
      }
    }

    loadBook();
    return () => controller.abort();
  }, [endpoint, commentToken, attempt]);

  return (
    <div className="wedding-invitation guestbook-page">
      <WeddingGuestbookHeader slug={slug} language={language} setLanguage={setLanguage} />

      <main className="wedding-wrap guestbook-content" aria-labelledby="guestbook-title">
        <div className="guestbook-heading">
          <p>{title}</p>
          <h1 id="guestbook-title">{t("Wishes from our guests")}</h1>
          <div className="guestbook-heading__ornament" aria-hidden="true">♥</div>
          {book?.avatarsEnabled && <Link className="wedding-guestbook-link guestbook-room-link" state={state}
            to={`/e/${slug}/guestbook/room${commentToken ? `?comment=${encodeURIComponent(commentToken)}` : ""}`}>
            {t("Visit the avatar room")} <span aria-hidden="true">↗</span>
          </Link>}
        </div>

        {loadError && (
          <div className="guestbook-status">
            <p className="guestbook-error" role="alert">{t(loadError)}</p>
            <button className="btn primary" type="button"
              onClick={() => { setLoadError(""); setAttempt((current) => current + 1); }}>
              {t("Try again")}
            </button>
          </div>
        )}
        {!book && !loadError && <p className="guestbook-status" role="status">{t("Loading the guestbook…")}</p>}
        {book && book.messages.length === 0 && <p className="guestbook-status">{t("No wishes yet.")}</p>}
        {book && book.messages.length > 0 && (
          <ul className="guestbook-notes" role="list">
            {book.messages.map((wish) => (
              <li className="guestbook-note-slot" data-featured={wish.id === book.featuredId || undefined} key={wish.id}>
                <figure className="guestbook-note">
                  <span className="guestbook-note__quote" aria-hidden="true">“</span>
                  <blockquote dir="auto">{wish.message}</blockquote>
                  <figcaption>
                    <span dir="auto">{wish.name}</span>
                    <time dateTime={wish.created_at}>{wishDates[language].format(new Date(wish.created_at))}</time>
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
