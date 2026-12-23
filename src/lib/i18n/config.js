export const THEME_STORAGE_KEY = "vaniga-theme";
export const LANGUAGE_STORAGE_KEY = "vaniga-language";
export const DEFAULT_LANGUAGE = "en";
export const DEFAULT_THEME = "light";

export const SUPPORTED_LANGUAGES = [
  { code: "en", name: "English", nativeName: "English", locale: "en-IN", dir: "ltr" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்", locale: "ta-IN", dir: "ltr" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी", locale: "hi-IN", dir: "ltr" },
  { code: "ml", name: "Malayalam", nativeName: "മലയാളം", locale: "ml-IN", dir: "ltr" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు", locale: "te-IN", dir: "ltr" },
  { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ", locale: "kn-IN", dir: "ltr" },
  { code: "mr", name: "Marathi", nativeName: "मराठी", locale: "mr-IN", dir: "ltr" },
  { code: "bn", name: "Bengali", nativeName: "বাংলা", locale: "bn-IN", dir: "ltr" },
  { code: "gu", name: "Gujarati", nativeName: "ગુજરાતી", locale: "gu-IN", dir: "ltr" },
  { code: "ar", name: "Arabic", nativeName: "العربية", locale: "ar-AE", dir: "rtl" },
];

export const LANGUAGE_MAP = Object.fromEntries(
  SUPPORTED_LANGUAGES.map((l) => [l.code, l])
);

export function isSupportedLanguage(code) {
  return Boolean(code && LANGUAGE_MAP[code]);
}

export function getLanguageDirection(code) {
  return LANGUAGE_MAP[code]?.dir === "rtl" ? "rtl" : "ltr";
}
