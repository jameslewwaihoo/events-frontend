import { translate } from "./weddingLanguage.js";

export default function RsvpConfirmation({ reply, language }) {
  const t = (text) => translate(language, text);

  if (reply.attendance_status !== "attending") {
    return <p className="alert success" role="status">{t("Your regrets have been saved.")}</p>;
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
    </div>
  );
}
