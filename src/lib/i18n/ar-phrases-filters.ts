/** Arabic for the filters work, keyed by the exact English string. */
export const AR_FILTERS: Record<string, string> = {
  // Facet names (src/components/DielineLibrary.tsx)
  Standard: "المعيار",
  Material: "الخامة",
  Features: "الميزات",
  Size: "المقاس",
  Industry: "القطاع",
  Sort: "الترتيب",
  "Any standard": "أي معيار",
  "Any material": "أي خامة",
  "Any size": "أي مقاس",
  "Any industry": "أي قطاع",
  "More filters": "مرشّحات أخرى",
  "Fewer filters": "مرشّحات أقل",
  // Standards (src/lib/engine/facets.ts); FEFCO and ECMA stay in Latin.
  "CreaseOS code": "رمز CreaseOS",
  // Materials
  "Folding carton": "كرتون قابل للطي",
  Corrugated: "كرتون مموّج",
  "Rigid board": "كرتون صلب",
  "Film or label": "غشاء أو ملصق",
  // Features ("Lid" and "Glue flap" are in ar-phrases-geometry.ts)
  "Lock bottom": "قاع بقفل",
  "Tuck flaps": "ألسنة إدخال",
  "Slots or slits": "فتحات أو شقوق",
  "Window or cut-out": "نافذة أو فتحة مقصوصة",
  "Perforation or tear line": "تخريم أو خط تمزيق",
  "Multi-piece": "متعدد القطع",
  // Size bands
  "Small (up to 100 mm)": "صغير (حتى 100 mm)",
  "Medium (100–300 mm)": "متوسط (100–300 mm)",
  "Large (over 300 mm)": "كبير (أكثر من 300 mm)",
  // Sort
  "Catalogue order": "ترتيب الكتالوج",
  "A–Z": "أبجديًا (A–Z)",
  "Smallest blank": "أصغر فرخ",
  "Largest blank": "أكبر فرخ",
};
