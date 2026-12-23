"use client";

import { useLanguage } from "@/components/Localizer";

export default function LanguageSwitcher() {
  const [lang, change] = useLanguage();
  const next = lang === "en" ? "ar" : "en";
  return (
    <button
      type="button"
      onClick={() => change(next)}
      data-no-i18n="true"
      className="rounded-full border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand-dark"
      aria-label={lang === "en" ? "Switch to Arabic" : "التبديل إلى الإنجليزية"}
      title={lang === "en" ? "العربية" : "English"}
    >
      {lang === "en" ? "العربية" : "English"}
    </button>
  );
}
