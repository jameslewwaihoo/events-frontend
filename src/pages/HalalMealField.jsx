import { translate } from "./weddingLanguage.js";

export default function HalalMealField({ language, disabled, value, onChange }) {
  const t = (text) => translate(language, text);

  return (
    <label className="field">
      <span className="field__label">{t("Halal meal needed? (optional)")}</span>
      <select className="input" name="halal_meal" disabled={disabled} value={value} onChange={onChange}>
        <option value="">{t("Not specified")}</option>
        <option value="1">{t("Yes")}</option>
        <option value="0">{t("No")}</option>
      </select>
    </label>
  );
}
