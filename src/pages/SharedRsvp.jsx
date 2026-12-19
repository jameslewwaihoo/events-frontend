import { useId, useState } from "react";
import { apiFetch } from "../api/client.js";
import HalalMealField from "./HalalMealField.jsx";
import PublicWishField from "./PublicWishField.jsx";
import RsvpConfirmation from "./RsvpConfirmation.jsx";
import { translate } from "./weddingLanguage.js";

const mobileFormats = {
  "60": {
    example: "12-345 6789",
    pattern: /^(?:0|(?:00)?60)?1(?:[0234678][0-9]{7}|9[0-9]{7,8}|1[0-9]{8}|5(?:31[0-9]{6}|9[0-9]{7}))$/,
    error: "Enter a valid Malaysian mobile number, for example 123456789.",
  },
  "65": {
    example: "9123 4567",
    pattern: /^(?:(?:00)?65)?[89][0-9]{7}$/,
    error: "Enter a valid Singapore mobile number, for example 91234567.",
  },
};

export default function SharedRsvp({ avatarsEnabled, slug, language, closed, seatLimit, showRemarks, showPublicWish, offersWhatsappReceipt }) {
  const t = (text) => translate(language, text);
  const [attendance, setAttendance] = useState("");
  const [contactMethod, setContactMethod] = useState("phone");
  const [phoneCountry, setPhoneCountry] = useState("60");
  const [whatsappReceipt, setWhatsappReceipt] = useState(false);
  const [publicWish, setPublicWish] = useState("");
  const [wishAvatar, setWishAvatar] = useState(null);
  const [saving, setSaving] = useState(false);
  const [reply, setReply] = useState(null);
  const [error, setError] = useState(null);
  const phoneErrorId = useId();
  const mobileFormat = mobileFormats[phoneCountry];
  const invalidMobile = error?.code === "invalid_mobile";
  const contactRequired = attendance !== "declined";
  const phoneRequired = contactRequired || whatsappReceipt;

  function updateMobileNumber(event) {
    const input = event.currentTarget;
    const digits = input.value.replace(/[^0-9]/g, "");
    if (input.value !== digits) {
      const caret = input.value.slice(0, input.selectionStart).replace(/[^0-9]/g, "").length;
      input.value = digits;
      input.setSelectionRange(caret, caret);
    }
    setError(null);
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const guestCountInput = form.elements.namedItem("confirmed_seats");
    if (guestCountInput) {
      const count = Number(guestCountInput.value);
      const hasSeatLimit = Number.isInteger(seatLimit);
      if (!Number.isSafeInteger(count) || count < 1 || (hasSeatLimit && count > seatLimit)) {
        const message = hasSeatLimit
          ? t("Enter a guest count from 1 to {limit}.").replace("{limit}", seatLimit)
          : t("Enter a valid number of guests.");
        guestCountInput.setCustomValidity(message);
        guestCountInput.reportValidity();
        return;
      }
      fields.set("confirmed_seats", String(count));
    }
    fields.delete("contact_method");
    const contact = fields.get("contact").trim();
    if (contactMethod === "phone" && (phoneRequired || contact) && !mobileFormat.pattern.test(contact)) {
      setError({ code: "invalid_mobile" });
      event.currentTarget.elements.namedItem("contact").focus();
      return;
    }
    if (!contact) fields.delete("phone_country");

    setSaving(true);
    setError(null);
    try {
      const response = await apiFetch(`/public/events/${encodeURIComponent(slug)}/household-rsvp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...Object.fromEntries(fields),
          ...(avatarsEnabled && showPublicWish && publicWish.trim() && wishAvatar ? { avatar: wishAvatar } : {}),
          receipt_language: language ?? "en",
          whatsapp_receipt: Boolean(offersWhatsappReceipt && contactMethod === "phone" && whatsappReceipt),
        }),
      });
      if (response.status === 429) {
        setError({ code: "rate_limit" });
        return;
      }
      const data = await response.json();
      if (response.ok) setReply(data);
      else setError(data);
    } catch {
      setError({});
    } finally {
      setSaving(false);
    }
  }

  if (closed || error?.code === "closed") return <p className="alert warning">{t("The RSVP deadline has passed.")}</p>;

  if (reply) return <RsvpConfirmation reply={reply} language={language} slug={slug} />;

  const messages = {
    duplicate_contact: "An RSVP has already been submitted with this phone number or email. Reply to the person who sent this invitation to request a change.",
    invalid_contact: "Enter a valid phone number or email address.",
    rate_limit: "Too many attempts. Please wait a minute and try again.",
  };
  const errorMessage = t(messages[error?.code] ?? "We couldn’t save your RSVP. Please try again.");

  return (
    <form className="rsvp-form" onSubmit={submit}>
      <label className="field">
        <span className="field__label">{t("Guest name")}</span>
        <input className="input" name="name" autoComplete="name" maxLength="255" required disabled={saving} />
      </label>
      <fieldset className="household-attendance" disabled={saving}>
        <legend className="field__label">{t("Will you be attending?")}</legend>
        <div className="household-attendance__choices">
          {[["attending", "Joyfully accepts"], ["declined", "Regretfully declines"]].map(([value, label]) => (
            <label key={value}>
              <input type="radio" name="attendance_status" value={value} checked={attendance === value}
                onChange={() => { setAttendance(value); setError(null); }} required />
              <span>{t(label)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="household-attendance" disabled={saving}>
        <legend className="field__label">{t(contactRequired ? "Contact method" : "Contact method (optional)")}</legend>
        <div className="household-attendance__choices">
          {[["phone", "Phone number"], ["email", "Email"]].map(([value, label]) => (
            <label key={value}>
              <input type="radio" name="contact_method" value={value} checked={contactMethod === value}
                onChange={() => { setContactMethod(value); setWhatsappReceipt(false); setError(null); }} />
              <span>{t(label)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {contactMethod === "phone" ? (
        <div className="shared-rsvp__phone-fields">
          <label className="field">
            <span className="field__label">{t("Country code")}</span>
            <select className="input" name="phone_country" autoComplete="tel-country-code" value={phoneCountry}
              onChange={(event) => { setPhoneCountry(event.target.value); setError(null); }} disabled={saving}>
              <option value="60">{t("Malaysia (+60)")}</option>
              <option value="65">{t("Singapore (+65)")}</option>
            </select>
          </label>
          <label className="field">
            <span className="field__label">{t("Mobile number")}</span>
            <input className="input" name="contact" type="tel" autoComplete="tel-national" inputMode="numeric"
              placeholder={mobileFormat.example} maxLength="32" required={phoneRequired} disabled={saving}
              aria-invalid={invalidMobile || undefined} aria-describedby={invalidMobile ? phoneErrorId : undefined}
              onChange={updateMobileNumber} />
          </label>
          {invalidMobile && <p id={phoneErrorId} className="alert danger shared-rsvp__phone-error" role="alert">
            {t(mobileFormat.error)}
          </p>}
        </div>
      ) : (
        <label className="field">
          <span className="field__label">{t("Email address")}</span>
          <input className="input" name="contact" type="email" autoComplete="email" autoCapitalize="off" spellCheck={false}
            placeholder="name@example.com" maxLength="255" required={contactRequired} disabled={saving} onChange={() => setError(null)} />
        </label>
      )}
      {offersWhatsappReceipt && contactMethod === "phone" && (
        <label className="rsvp-receipt-choice">
          <input type="checkbox" checked={whatsappReceipt} disabled={saving}
            onChange={(event) => { setWhatsappReceipt(event.target.checked); setError(null); }} />
          <span>{t("Send me an RSVP confirmation on WhatsApp")}</span>
        </label>
      )}
      {attendance === "attending" && (
        <label className="field">
          <span className="field__label">{t("How many guests are attending?")}</span>
          <input className="input" type="text" inputMode="numeric" pattern="[0-9]+" name="confirmed_seats"
            defaultValue="1" required disabled={saving} onInput={(event) => event.currentTarget.setCustomValidity("")} />
        </label>
      )}
      {attendance === "attending" && <HalalMealField language={language} disabled={saving} />}
      {showPublicWish && <PublicWishField avatarsEnabled={avatarsEnabled} t={t} disabled={saving} value={publicWish} avatar={wishAvatar}
        onChange={(event) => setPublicWish(event.target.value)} onAvatarChange={setWishAvatar} />}
      {showRemarks && <label className="field">
        <span className="field__label">{t("Message for the couple (optional)")}</span>
        <textarea className="input textarea" name="remarks" rows="2" maxLength="1000" disabled={saving} />
      </label>}
      {error && !invalidMobile && <p className="alert danger" role="alert">{errorMessage}</p>}
      <div className="household-action">
        <button className="btn primary" type="submit" disabled={saving || !attendance}>{t(saving ? "Saving…" : "Send RSVP")}</button>
      </div>
    </form>
  );
}
