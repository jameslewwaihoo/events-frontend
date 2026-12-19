import WishAvatar from "./WishAvatar.jsx";
import { avatarOptions, avatarStyle, randomWishAvatar } from "./wishAvatarOptions.js";
import "./WishAvatar.css";

const labels = { skin: "Skin tone", hair: "Hairstyle", hair_color: "Hair color", outfit: "Outfit" };

export default function WishAvatarEditor({ avatar, onChange, disabled, t }) {
  const style = avatarStyle(avatar);
  const options = avatarOptions[style];

  function selectStyle(nextStyle) {
    const index = options.hair.findIndex(([value]) => value === avatar.hair);
    const [hair] = avatarOptions[nextStyle].hair[Math.max(index, 0)];
    onChange({ ...avatar, hair });
  }

  return (
    <div className="wish-avatar-editor">
      <div className="wish-avatar-editor__preview">
        <div className="wish-avatar-editor__portrait" role="img" aria-label={t("Avatar preview")}>
          <WishAvatar avatar={avatar} />
        </div>
        <div className="wish-format wish-avatar-editor__shuffle">
          {["female", "male"].map(value => (
            <button key={value} type="button" disabled={disabled} onClick={() => onChange(randomWishAvatar(value, avatar))}>
              <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 6h2c6 0 8 12 14 12h2m-3-3 3 3-3 3M3 18h2c2 0 3.5-1.3 5-3.3M14 9.3C15.5 7.3 17 6 19 6h2m-3-3 3 3-3 3" />
              </svg>
              {t(value === "female" ? "Random female" : "Random male")}
            </button>
          ))}
        </div>
      </div>
      <div className="wish-avatar-editor__options">
        <div className="wish-format wish-avatar-editor__styles" role="group" aria-label={t("Avatar style")}>
          {["female", "male"].map((value) => (
            <button key={value} type="button" disabled={disabled} aria-pressed={style === value}
              onClick={() => selectStyle(value)}>
              {t(value === "male" ? "Male" : "Female")}
            </button>
          ))}
        </div>
        <div className="wish-hair" role="group" aria-label={t(labels.hair)}>
          <span className="field__label">{t(labels.hair)} · {t(options.hair.find(([id]) => id === avatar.hair)?.[1] ?? "Short")}</span>
          <div className="wish-hair__choices">
            {options.hair.map(([hair, label]) => (
              <button key={hair} type="button" disabled={disabled} aria-pressed={hair === avatar.hair}
                title={t(label)} aria-label={t(label)} onClick={() => onChange({ ...avatar, hair })}>
                <WishAvatar avatar={{ ...avatar, hair }} />
              </button>
            ))}
          </div>
        </div>
        {Object.entries(options).filter(([part]) => part !== "hair").map(([part, choices]) => (
          <label className="field" key={part}>
            <span className="field__label">{t(labels[part])}</span>
            <select className="input" value={avatar[part]} disabled={disabled}
              onChange={(event) => onChange({ ...avatar, [part]: event.target.value })}>
              {choices.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
            </select>
          </label>
        ))}
      </div>
    </div>
  );
}
