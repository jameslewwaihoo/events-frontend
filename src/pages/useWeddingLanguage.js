import { useEffect, useState } from "react";

export default function useWeddingLanguage() {
  const [language, setLanguage] = useState(() => {
    try { return localStorage.getItem("wedding-language") === "zh" ? "zh" : "en"; }
    catch { return "en"; }
  });

  useEffect(() => {
    const previous = document.documentElement.lang;
    document.documentElement.lang = language === "zh" ? "zh-Hans" : "en";
    try { localStorage.setItem("wedding-language", language); } catch { /* Storage is optional. */ }
    return () => { document.documentElement.lang = previous; };
  }, [language]);

  return [language, setLanguage];
}
