import { translate } from "./weddingLanguage.js";
import { useEffect, useId, useState } from "react";
import { useLocation } from "react-router-dom";
import { apiFetch } from "../api/client.js";
import SharedRsvp from "./SharedRsvp.jsx";
import RsvpConfirmation from "./RsvpConfirmation.jsx";
import HalalMealField from "./HalalMealField.jsx";
import PublicWishField from "./PublicWishField.jsx";

export default function HouseholdRsvp({ avatarsEnabled, slug, language, closed, sharedSeatLimit, offersWhatsappReceipt, showRemarks = true, showPublicWish = false }) {
  const { hash } = useLocation();
  const token = new URLSearchParams(hash.slice(1)).get("invite");

  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    return <SharedRsvp key={slug} slug={slug} language={language} closed={closed} seatLimit={sharedSeatLimit}
      avatarsEnabled={avatarsEnabled} showRemarks={showRemarks} showPublicWish={showPublicWish} offersWhatsappReceipt={offersWhatsappReceipt} />;
  }

  return <HouseholdForm key={slug + ":" + token} slug={slug} token={token} language={language}
    avatarsEnabled={avatarsEnabled} showRemarks={showRemarks} showPublicWish={showPublicWish} />;
}

function HouseholdForm({ avatarsEnabled, slug, token, language, showRemarks, showPublicWish }) {
  const t = (text) => translate(language, text);
  const seatsId = useId();
  const [invitation, setInvitation] = useState(null);
  const [attendance, setAttendance] = useState("");
  const [seats, setSeats] = useState("1");
  const [halalMeal, setHalalMeal] = useState("");
  const [remarks, setRemarks] = useState("");
  const [publicWish, setPublicWish] = useState("");
  const [wishAvatar, setWishAvatar] = useState(null);
  const [editing, setEditing] = useState(false);
  const [loadingError, setLoadingError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const endpoint = `/public/events/${encodeURIComponent(slug)}/household-rsvp`;

  useEffect(() => {
    const controller = new AbortController();
    const headers = { Authorization: `Bearer ${token}` };

    async function load() {
      try {
        const response = await apiFetch(endpoint, { headers, signal: controller.signal, cache: "no-store" });
        if (!response.ok) {
          setLoadingError(response.status === 404
            ? "This invitation link could not be found. Please check the link we sent you."
            : "We couldn’t load your invitation. Refresh to try again.");
          return;
        }
        const data = await response.json();
        if (controller.signal.aborted) return;
        setInvitation(data);
        setAttendance(data.reply?.attendance_status ?? "");
        setSeats(String(data.reply?.confirmed_seats || 1));
        setHalalMeal(data.reply?.halal_meal == null ? "" : String(Number(data.reply.halal_meal)));
        setRemarks(data.reply?.remarks ?? "");
        setPublicWish(data.reply?.public_wish ?? "");
        setWishAvatar(data.reply?.public_wish_avatar ?? null);
      } catch (error) {
        if (error.name !== "AbortError") setLoadingError("We couldn’t load your invitation. Refresh to try again.");
      }
    }

    load();
    return () => controller.abort();
  }, [endpoint, token]);

  async function save(event) {
    event.preventDefault();
    if (saving || !attendance || invitation.closed) return;
    const whatsappReceipt = !invitation.reply && new FormData(event.currentTarget).has("whatsapp_receipt");

    setSaving(true);
    setSaveError("");
    try {
      const response = await apiFetch(endpoint, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          attendance_status: attendance,
          confirmed_seats: attendance === "attending" ? Number(seats) : 0,
          halal_meal: halalMeal || null,
          receipt_language: language ?? "en",
          whatsapp_receipt: whatsappReceipt,
          ...(showRemarks ? { remarks: remarks.trim() || null } : {}),
          ...(showPublicWish ? { public_wish: publicWish.trim() || null, ...(avatarsEnabled ? { avatar: wishAvatar } : {}) } : {}),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Please try again.");
      setInvitation(data);
      setHalalMeal(data.reply?.halal_meal == null ? "" : String(Number(data.reply.halal_meal)));
      setPublicWish(data.reply?.public_wish ?? "");
      setWishAvatar(data.reply?.public_wish_avatar ?? null);
      setEditing(false);
    } catch (error) {
      setSaveError(error.message || "We couldn’t save your RSVP. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (loadingError) return <p className="alert danger" role="alert">{t(loadingError)}</p>;
  if (!invitation) return <p className="muted" role="status">{t("Loading your invitation…")}</p>;

  const { reply } = invitation;
  const attending = attendance === "attending";
  const showForm = !invitation.closed && (!reply || editing);
  const translatedError = t(saveError === "An RSVP has already been submitted with this phone number or email."
    ? "An RSVP has already been submitted with this phone number or email. Reply to the person who sent this invitation to request a change."
    : saveError);

  function cancelEdit() {
    setAttendance(reply.attendance_status);
    setSeats(String(reply.confirmed_seats || 1));
    setHalalMeal(reply.halal_meal == null ? "" : String(Number(reply.halal_meal)));
    setRemarks(reply.remarks ?? "");
    setPublicWish(reply.public_wish ?? "");
    setWishAvatar(reply.public_wish_avatar ?? null);
    setSaveError("");
    setEditing(false);
  }

  return (
    <div className="rsvp-form">
      <div className="household-summary">
        <p className="muted">{language === "zh" ? "受邀宾客：" : "Invitation for "}<strong>{invitation.name}</strong></p>
        {showForm && <p className="muted">{language === "zh" ? `为您预留最多 ${invitation.seat_limit} 个座位` : invitation.seat_limit === 1 ? "1 seat reserved" : `Up to ${invitation.seat_limit} seats reserved`}</p>}
      </div>
      {reply && !editing && <div className="household-saved">
        <RsvpConfirmation reply={reply} language={language} slug={slug} invitationToken={token} />
        {reply.remarks && <p className="muted household-message">{reply.remarks}</p>}
        {!invitation.closed && <button type="button" className="household-edit" onClick={() => setEditing(true)}>{t("Edit response")} <span aria-hidden="true">↗</span></button>}
      </div>}
      {invitation.closed && <p className="alert warning">{t("The RSVP deadline has passed.")}</p>}
      {showForm && (
        <form className="rsvp-form" onSubmit={save}>
          <fieldset className="household-attendance" disabled={saving}>
            <legend className="field__label">{t("Will you be attending?")}</legend>
            <div className="household-attendance__choices">
              {[["attending", "Joyfully accepts"], ["declined", "Regretfully declines"]].map(([value, label]) => (
                <label key={value}>
                  <input type="radio" name="attendance" value={value} checked={attendance === value}
                    onChange={() => setAttendance(value)} required />
                  <span>{t(label)}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {attending && invitation.seat_limit > 1 && (
            <div className="field">
              <label className="field__label" htmlFor={seatsId}>{t("How many guests are attending?")}</label>
              <div className="household-seats">
                <button type="button" aria-label={t("Remove one guest")} disabled={saving || Number(seats) <= 1}
                  onClick={() => setSeats(String(Math.max(1, Number(seats) - 1)))}>−</button>
                <input className="input" id={seatsId} type="number" inputMode="numeric" min="1" max={invitation.seat_limit} value={seats}
                  onChange={(event) => setSeats(event.target.value)} disabled={saving} required />
                <button type="button" aria-label={t("Add one guest")} disabled={saving || Number(seats) >= invitation.seat_limit}
                  onClick={() => setSeats(String(Math.min(invitation.seat_limit, Math.max(1, Number(seats) + 1))))}>+</button>
              </div>
            </div>
          )}
          {attending && <HalalMealField language={language} disabled={saving} value={halalMeal}
            onChange={(event) => setHalalMeal(event.target.value)} />}
          {showPublicWish && <PublicWishField avatarsEnabled={avatarsEnabled} t={t} value={publicWish} avatar={wishAvatar} disabled={saving}
            onChange={(event) => setPublicWish(event.target.value)} onAvatarChange={setWishAvatar} />}
          {attendance && showRemarks && (
            <label className="field">
              <span className="field__label">{t("Message for the couple (optional)")}</span>
              <textarea className="input textarea" rows="2" maxLength="1000" value={remarks}
                onChange={(event) => setRemarks(event.target.value)} disabled={saving} />
            </label>
          )}
          {!reply && invitation.offers_whatsapp_receipt && (
            <label className="rsvp-receipt-choice">
              <input type="checkbox" name="whatsapp_receipt" disabled={saving} />
              <span>{t("Send me an RSVP confirmation on WhatsApp")}</span>
            </label>
          )}
          {saveError && <p className="alert danger" role="alert">{language === "zh" && translatedError === saveError
            ? t("We couldn’t save your RSVP. Please try again.") : translatedError}</p>}
          <div className="household-action">
            <button className="btn primary" type="submit" disabled={!attendance || saving}>
              {t(saving ? "Saving…" : reply ? "Update RSVP" : "Send RSVP")}
            </button>
            {reply && <button type="button" className="household-edit" onClick={cancelEdit} disabled={saving}>{t("Cancel")}</button>}
          </div>
        </form>
      )}
    </div>
  );
}
