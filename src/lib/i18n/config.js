export const THEME_STORAGE_KEY = "vaniga-theme";
export const LANGUAGE_STORAGE_KEY = "vaniga-language";
export const DEFAULT_LANGUAGE = "en";
export const DEFAULT_THEME = "light";

export const SUPPORTED_LANGUAGES = [
  { code: "en", name: "English", nativeName: "English", locale: "en-IN" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்", locale: "ta-IN" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी", locale: "hi-IN" },
  { code: "ml", name: "Malayalam", nativeName: "മലയാളം", locale: "ml-IN" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు", locale: "te-IN" },
  { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ", locale: "kn-IN" },
];

export const LANGUAGE_MAP = Object.fromEntries(
  SUPPORTED_LANGUAGES.map((l) => [l.code, l])
);

export function isSupportedLanguage(code) {
  return Boolean(code && LANGUAGE_MAP[code]);
}
