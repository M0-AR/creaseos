import { CATEGORY_LABELS, type StructureDef } from "../engine";
import { translateToArabic } from "./ar";

/** Lower-case and fold Arabic spelling variants so a typed query matches catalog text with or without vowel marks. */
export function normalizeSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي");
}

/** Everything a structure can be found by, in English and Arabic. */
export function structureSearchText(s: StructureDef): string {
  const english = [s.name, s.code, s.blurb, CATEGORY_LABELS[s.category], s.id];
  const arabic = [s.name, s.blurb, CATEGORY_LABELS[s.category]].map((t) => translateToArabic(t) ?? "");
  return normalizeSearch([...english, ...arabic].join(" "));
}
