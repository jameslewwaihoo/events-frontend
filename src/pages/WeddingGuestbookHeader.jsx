import { Link, useLocation } from "react-router-dom";
import { translate } from "./weddingLanguage.js";

export default function WeddingGuestbookHeader({ slug, language, setLanguage, inRoom = false }) {
  const { state, search } = useLocation();
  const token = state?.invitationToken;
  const invitationUrl = `/e/${slug}${typeof token === "string" && /^[a-f0-9]{64}$/.test(token) ? `#invite=${token}` : ""}`;
  const t = (key) => translate(language, key);

  return (
    <header className="wedding-header">
      <div className="wedding-wrap wedding-header__inner">
        <a className="wedding-wordmark guestbook-wordmark" href={invitationUrl}
          aria-label={t("Back to the invitation")}>J<span>&</span>P</a>
        {inRoom && <h1 id="garden-title">{t("The Wish Garden")}</h1>}
        <nav className="wedding-nav" aria-label={t("Guestbook")}>
          {inRoom ? (
            <Link className="wedding-guestbook-link" state={state} to={`/e/${slug}/guestbook${search}`}>
              <span className="garden-link-long">{t("Back to the guestbook")}</span>
              <span className="garden-link-short">{t("Guestbook")}</span>
            </Link>
          ) : <a className="wedding-guestbook-link" href={invitationUrl}>{t("Back to the invitation")}</a>}
          <button type="button" className="wedding-language" lang={language === "zh" ? "en" : "zh-Hans"}
            onClick={() => setLanguage(language === "zh" ? "en" : "zh")}>
            {language === "zh" ? "English" : "简体中文"}
          </button>
        </nav>
      </div>
    </header>
  );
}
