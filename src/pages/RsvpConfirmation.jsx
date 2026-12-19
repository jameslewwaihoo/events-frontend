import { Link } from "react-router-dom";
import { useEffect } from "react";
import { translate } from "./weddingLanguage.js";

export default function RsvpConfirmation({ reply, language, slug, invitationToken }) {
  useEffect(() => {
    try {
      if (reply.garden_pass) sessionStorage.setItem(`garden.${slug}.pass`, reply.garden_pass);
      else sessionStorage.removeItem(`garden.${slug}.pass`);
    } catch { /* The RSVP still works without browser storage. */ }
  }, [slug, reply.garden_pass]);
  const t = (text) => translate(language, text);
  const wishLink = reply.public_wish_token && (
    <div className="wedding-hero__actions">
      <Link className="wedding-guestbook-link" state={{ invitationToken }}
        to={`/e/${slug}/guestbook?comment=${encodeURIComponent(reply.public_wish_token)}`}>
        {t("Read your wish")}
      </Link>
      {reply.public_wish_avatar && (
        <Link className="wedding-guestbook-link" state={{ invitationToken }}
          to={`/e/${slug}/guestbook/room?comment=${encodeURIComponent(reply.public_wish_token)}`}>
          {t("See your avatar in the room")}
        </Link>
      )}
    </div>
  );

  if (reply.attendance_status !== "attending") {
    return <div className="alert success" role="status">
      <p>{t("Your regrets have been saved.")}</p>
      {wishLink}
    </div>;
  }

  const count = reply.confirmed_seats;
  const heading = language === "zh"
    ? `已确认 ${count} 位宾客出席。`
    : `RSVP saved for ${count} ${count === 1 ? "guest" : "guests"}.`;
  const meal = reply.halal_meal == null
    ? "No meal preference specified."
    : reply.halal_meal ? "Halal meal requested." : "No halal meal requested.";

  return (
    <div className="alert success" role="status">
      <p><strong>{heading}</strong></p>
      <p>{t(meal)}</p>
      {wishLink}
    </div>
  );
}
