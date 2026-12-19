import WishAvatarEditor from "./WishAvatarEditor.jsx";
import { randomWishAvatar } from "./wishAvatarOptions.js";

export default function PublicWishField({ avatarsEnabled, t, disabled, value, onChange, avatar, onAvatarChange }) {
  return (
    <div className="public-wish">
      <label className="field">
        <span className="field__label">{t("Public wish (optional)")}</span>
        <textarea className="input textarea" name="public_wish" rows="2" maxLength="1000" disabled={disabled}
          value={value} onChange={(event) => {
            onChange(event);
            if (!event.target.value.trim()) onAvatarChange(null);
          }} />
        <small className="muted">
          {t("Your name and wish will appear in the public guestbook.")}
          <br />
          {t("We’ll treasure your wish as part of our wedding memories forever. 💕")}
        </small>
      </label>
      {avatarsEnabled && value.trim() && (
        <>
          <div className="wish-format" role="group" aria-label={t("How to post your wish")}>
            <button type="button" disabled={disabled} aria-pressed={!avatar} onClick={() => onAvatarChange(null)}>
              {t("Post as text")}
            </button>
            <button type="button" disabled={disabled} aria-pressed={Boolean(avatar)}
              onClick={() => { if (!avatar) onAvatarChange(randomWishAvatar()); }}>
              {t("Post with an avatar")}
            </button>
          </div>
          {avatar && <WishAvatarEditor avatar={avatar} t={t} disabled={disabled} onChange={onAvatarChange} />}
        </>
      )}
    </div>
  );
}
