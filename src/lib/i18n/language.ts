export type Language = "en" | "ar";

export const LANGUAGE_KEY = "creaseos.lang";

export function isLanguage(value: unknown): value is Language {
  return value === "en" || value === "ar";
}

export function readStoredLanguage(): Language {
  if (typeof window === "undefined") return "en";
  try {
    const query = new URLSearchParams(window.location.search).get("lang");
    if (isLanguage(query)) return query;
    const stored = window.localStorage.getItem(LANGUAGE_KEY);
    if (isLanguage(stored)) return stored;
  } catch {
    // Storage can be blocked.
  }
  return "en";
}

export function applyDocumentLanguage(lang: Language): void {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  document.documentElement.dataset.lang = lang;
}

export function persistLanguage(lang: Language): void {
  try {
    window.localStorage.setItem(LANGUAGE_KEY, lang);
  } catch {
    // Storage can be blocked.
  }
}
