// Arabic runtime dictionary, keyed by the exact English UI string.
// Technical acronyms, units and product names intentionally stay unchanged.
import phrases from "./ar-phrases";
import toolPhrases from "./ar-phrases-tools";
import learnPhrases from "./ar-phrases-learn";
import studioPhrases from "./ar-phrases-studio";
import dataPhrases from "./ar-phrases-data";
import geometryPhrases from "./ar-phrases-geometry";
import { AR_CARTONS } from "./ar-phrases-cartons";
import { AR_SHAPES } from "./ar-phrases-shapes";
import { AR_FOOD } from "./ar-phrases-food";
import { AR_CORRUGATED } from "./ar-phrases-corrugated";
import { AR_RIGID } from "./ar-phrases-rigid";
import { AR_CONTAINERS } from "./ar-phrases-containers";
import { AR_PRESETS } from "./ar-phrases-presets";
import { AR_BRANDS } from "./ar-phrases-brands";
import { AR_CONTENT } from "./ar-phrases-content";
import { AR_SCENES } from "./ar-phrases-scenes";
import { AR_SITE } from "./ar-phrases-site";
import { AR_MOCKUPS } from "./ar-phrases-mockups";
import { AR_FILTERS } from "./ar-phrases-filters";
import { AR_SIZING } from "./ar-phrases-sizing";
import { AR_PAGES } from "./ar-phrases-pages";
import { AR_PRODUCTION } from "./ar-phrases-production";

const uiPhrases: Record<string, string> = {
  "View all": "عرض الكل",
  "packaging structures across": "هيكل تغليف ضمن",
  "families. Search or filter by family, open any card for the flat blank, a 3D fold preview and the board list — or jump straight into the generator with your own size.": "عائلة. ابحث أو صفِّ حسب العائلة، وافتح أي بطاقة للفرخ المسطح ومعاينة الطي ثلاثية الأبعاد وقائمة الكرتون — أو انتقل مباشرة إلى المولّد بمقاساتك.",
  "Every structure lives in": "يعيش كل هيكل في",
  "as one small builder function: compose rectangles for the panels, declare hinges and fold angles, and the engine handles the outline union, folding matrices and exports.": "كدالة بناء صغيرة: ركّب مستطيلات الأوجه، وحدّد المفصلات وزوايا الطي، ويتولى المحرّك دمج الحدود ومصفوفات الطي والتصدير.",
  "Design artwork on the flat dieline, fold it in 3D, run prepress checks and export everything your printer needs — all saved in this browser.": "صمّم على القالب المسطح، واطوه ثلاثي الأبعاد، وشغّل فحوص ما قبل الطباعة، وصدّر كل ما يحتاجه المطبعة — ويُحفظ كل شيء في هذا المتصفح.",
  "Open generator": "افتح المولّد",
  "Specification": "المواصفات",
  "Board:": "الكرتون:",
  "millimetres": "مليمترات",
  "centimetres": "سنتيمترات",
  "inches": "بوصات",
  "No artwork yet": "لا يوجد تصميم بعد",
  "No artwork yet. Add text, a colour block, an image, a barcode or a QR code.": "لا يوجد تصميم بعد. أضف نصًا أو كتلة لون أو صورة أو باركود أو رمز QR.",
  "Retail worldwide": "تجزئة عالمية",
  "Retail US & Canada": "تجزئة الولايات المتحدة وكندا",
  "Shipping cases": "صناديق الشحن",
  "SKUs and logistics": "أكواد SKU والخدمات اللوجستية",
  "Industrial labels": "ملصقات صناعية",
  "Warehouse cartons": "كراتين المستودعات",
  "Lilac studio": "استوديو بنفسجي",
  "Soft sand": "رمل ناعم",
  "Mint air": "هواء النعناع",
  "Peach glow": "وهج الخوخ",
  "Violet dusk": "غسق بنفسجي",
  "Cool slate": "أردوازي بارد",
  "cut": "قص",
  "crease": "تكسير",
  "Cut": "قص",
  "Crease": "تكسير",
  "perforation": "تخريم",
  "glue": "لصق",
  "ignore": "تجاهل",
  "Perforation": "تخريم",
  "Glue": "لصق",
  "Ignore": "تجاهل",
  "Click a panel to highlight it. Click a crease to fold it.": "اضغط وجهًا لإبرازه. اضغط خط تكسير لطيه.",
  "Auto": "تلقائي",
  "Length (mm)": "الطول (mm)",
  "Width (mm)": "العرض (mm)",
  "Height (mm)": "الارتفاع (mm)",
  "Outer packaging dimensions": "مقاسات التغليف الخارجي",
  "Contained sales-packaging dimensions": "مقاسات تغليف البيع بداخله",
  "Product / contents dimensions": "مقاسات المنتج / المحتويات",
  "Grouped, transport or e-commerce packaging (50% limit)": "تغليف مجمّع أو نقل أو تجارة إلكترونية (حد 50%)",
  "Sales packaging (minimise, no maximum threshold)": "تغليف البيع (التقليل بلا حد أقصى)",
  "paper and board packaging, including cartons and corrugated cases": "تغليف الورق والكرتون، بما في ذلك العلب والصناديق المضلعة",
  "Waiting for prices": "بانتظار الأسعار",
  "sheets": "أوراق",
  "up": "في الورقة",
  "Standard (": "قياسي (",
  "Layer": "الطبقة",
  "parsed as": "صُنّفت كـ",
  "Flat blank": "الفرخ المسطح",
  "Folded 3D": "مطوي ثلاثي الأبعاد",
  "Every crease segment is matched to the panels it joins.": "كل قطعة تكسير مطابقة للأوجه التي تصل بينها.",
  "Click the dieline to fold it in 3D.": "اضغط على القالب لطيه ثلاثي الأبعاد.",
  "Predictable artwork layers, print checks and a handoff pack.": "طبقات تصميم متوقعة وفحوص طباعة وحزمة تسليم.",
  "Add an image, text, colour block, barcode or QR layer to see print checks.": "أضف صورة أو نصًا أو كتلة لون أو باركود أو رمز QR لرؤية فحوص الطباعة.",
  "Transparent": "شفاف",
  "estimate": "تقدير",
  "setup per layout": "ضبط لكل تخطيط",
  "press cost per sheet": "تكلفة الطباعة لكل ورقة",
  "tooling cost per metre": "تكلفة الأدوات لكل متر",
  "structure": "هيكل",
  "Not specified - printer to confirm": "غير محدد - تؤكده المطبعة",
  "FOGRA39 (coated offset)": "FOGRA39 (أوفست مطلي)",
  "FOGRA51 (premium coated)": "FOGRA51 (مطلي فاخر)",
  "Other / printer-specific condition": "أخرى / شرط خاص بالمطبعة",
  "None required": "غير مطلوب",
  "Unassigned": "غير معيّن",
  "Printer / prepress": "المطبعة / ما قبل الطباعة",
  "Internal prepress": "ما قبل الطباعة الداخلي",
  "None / not required": "لا يوجد / غير مطلوب",
  "Required - printer to specify": "مطلوب - تحدده المطبعة",
  "None": "لا شيء",
  "Artwork v2": "التصميم v2",
  "Printable ASCII. Digits are packed two per symbol.": "محارف ASCII القابلة للطباعة. تُضغط الأرقام رقمين في كل رمز.",
  "A–Z, 0–9, space and - . $ / + %. Extended mode accepts full ASCII.": "A–Z و0–9 والمسافة و- . $ / + %. يقبل الوضع الموسّع ASCII الكامل.",
  "An even number of digits.": "عدد زوجي من الأرقام.",
  ". Every row is built with the current structure and board; valid rows produce their own SVG and DXF inside a ZIP.":
    ". يُبنى كل صف بالهيكل والكرتون الحاليين، وتُنتج الصفوف الصالحة ملفات SVG وDXF خاصة بها داخل ZIP.",
  "White ink requirement": "متطلب الحبر الأبيض",
  "Blocked - fix print errors": "متوقف - أصلح أخطاء الطباعة",
  "Needs handoff details": "يحتاج تفاصيل التسليم",
  "Barcode will be rescaled": "سيُعاد تحجيم الباركود",
  "Hide layer": "إخفاء الطبقة",
  "Show layer": "إظهار الطبقة",
  "No file chosen": "لم يُختر ملف",
  "Choose file": "اختر ملفًا",
  "Logo image": "صورة الشعار",
  "Backdrop photo": "صورة الخلفية",
  "Product cut-out image": "صورة المنتج المفرّغة",
  "Add an image layer": "أضف طبقة صورة",
  "Page not found": "الصفحة غير موجودة",
  "Error 404": "خطأ 404",
  "This page does not exist. The link may be old or mistyped. Pick a place to continue:":
    "هذه الصفحة غير موجودة. ربما الرابط قديم أو فيه خطأ. اختر وجهة للمتابعة:",
  "This CreaseOS page does not exist. Go back to the home page, the dieline library, the tools or the Studio.":
    "صفحة CreaseOS هذه غير موجودة. عد إلى الصفحة الرئيسية أو مكتبة قوالب القص أو الأدوات أو الاستوديو.",
  "Home": "الرئيسية",
  "Pages": "الصفحات",
  "Main": "التنقل الرئيسي",
  "the front panel": "الوجه الأمامي",
  "Total ink limit": "حد الحبر الكلي",
  "on the whole blank": "على الفرخ كاملًا",
  "Kraft 350 gsm": "كرافت 350 gsm",
  "Kraft 450 gsm": "كرافت 450 gsm",
};
export const AR_PHRASES: Record<string, string> = { ...phrases, ...toolPhrases, ...learnPhrases, ...studioPhrases, ...dataPhrases, ...geometryPhrases, ...AR_CARTONS, ...AR_SHAPES, ...AR_FOOD, ...AR_CORRUGATED, ...AR_RIGID, ...AR_CONTAINERS, ...AR_PRESETS, ...AR_BRANDS, ...AR_CONTENT, ...AR_SCENES, ...AR_SITE, ...AR_MOCKUPS, ...AR_FILTERS, ...AR_SIZING, ...AR_PAGES, ...AR_PRODUCTION, ...uiPhrases };
type Replacement = string | ((...groups: string[]) => string);

/** Translate a captured English fragment when the dictionary knows it, else keep it. */
const tr = (text: string): string => translateToArabic(text) ?? text;
/** Where a print check applies: panel "<name>", the whole blank or the blank. */
const where = (w: string): string => {
  const m = w.match(/^panel "(.+)"$/);
  if (m) return `الوجه «${tr(m[1])}»`;
  return w === "the whole blank" ? "الفرخ كاملًا" : w === "the blank" ? "الفرخ" : tr(w);
};

function boardsCount(n: string): string {
  const v = Number(n);
  if (v === 1) return "نوع كرتون واحد";
  if (v === 2) return "نوعان من الكرتون";
  if (v >= 3 && v <= 10) return `${n} أنواع كرتون`;
  return `${n} نوعًا من الكرتون`;
}

function structuresCount(n: string): string {
  const v = Number(n);
  if (v === 1) return "هيكل واحد";
  if (v === 2) return "هيكلان";
  if (v >= 3 && v <= 10) return `${n} هياكل`;
  return `${n} هيكلًا`;
}

export const AR_PATTERNS: [RegExp, Replacement][] = [
  [
    /^Showing (\d+) structures?(?: in (.+?))?(?: matching “(.+)”)?$/,
    (n, category, query) =>
      `عرض ${structuresCount(n)}${category ? ` ضمن ${tr(category)}` : ""}${query ? ` تطابق «${query}»` : ""}`,
  ],
  [/^(\d+) structures across (\d+) families\./i, "$1 هيكلًا ضمن $2 عائلة."],
  [/^Showing (\d+) of (\d+) structures$/i, "عرض $1 من $2 هيكلًا"],
  [/^View all (\d+) →$/i, "عرض الكل ($1) ←"],
  [/^Every tool shares the same parametric geometry engine and (\d+) structures/i, "تتشارك كل الأدوات محرّك الهندسة البارامترية نفسه و$1 هيكلًا"],
  [/^(\d+) real packaging structures across (\d+) families — from tuck-end cartons and gable boxes to mailers, trays and floor displays — computed from live geometry rather than fixed templates\.$/i, "$1 هيكل تغليف حقيقي ضمن $2 عائلة — من علب الطرف المطوي والعلب ذات الجملون إلى علب البريد والصواني وعروض الأرضيات — محسوبة من هندسة حية لا من قوالب ثابتة."],
  [/^Every tool shares the same parametric geometry engine and (\d+) structures, so a dieline from the generator always matches the calculator, the cost sheet and the Studio\. No account needed — files stay on your machine\.$/i, "تتشارك كل الأدوات محرّك الهندسة البارامترية نفسه و$1 هيكلًا، لذا يطابق القالب الناتج من المولّد دائمًا الحاسبة وورقة التكلفة والاستوديو. بلا حاجة إلى حساب — الملفات تبقى على جهازك."],
  [/^Board: ([^·—]+)\.$/i, "الكرتون: $1."],
  [/^Version (\d+) · (\d+) × \2 modules · mask (\d+)$/i, "الإصدار $1 · $2 × $2 وحدة · قناع $3"],
  [/^(\d+) folds detected$/i, "تم اكتشاف $1 طيّة"],
  [/^Texture budget: ([^·—]+) raw$/i, "ميزانية الخامة: $1 خام"],
  [/^Known subtotal ([^·—]+)$/i, "المجموع الفرعي المعروف $1"],
  [/^(\d+) digits \(check digit added\) or (\d+) digits \(verified\)\.$/i, "$1 رقمًا (يُضاف رقم التحقق) أو $2 رقمًا (مُتحقَّق منه)."],
  [/^(\d+) crease segments could not be matched to panels\.$/i, "تعذّر مطابقة $1 قطعة تكسير مع الأوجه."],
  [/^(\d+) closed · (\d+) open chains$/i, "$1 حلقة مغلقة · $2 سلسلة مفتوحة"],
  [/^Surface ([^·—]+)$/i, "المساحة $1"],
  [/^(\d+) layers?$/i, "$1 طبقة"],
  [/^(\d+) errors?$/i, "$1 أخطاء"],
  [/^(\d+) warnings?$/i, "$1 تحذيرات"],
  [/^(\d+) passed$/i, "$1 ناجحة"],
  [/^(\d+) passed checks?$/i, "$1 فحص ناجح"],
  [/^([^·—]+) mm blank$/i, "فرخ $1 mm"],
  [/^(.+) mm · gripper (.+) mm \(top\)$/i, "$1 mm · القابض $2 mm (أعلى)"],
  [/^Scan area: (\d+) bytes of (\d+) max \((.+) at (.+)\)\.$/i, "مساحة المسح: $1 بايت من $2 كحد أقصى ($3 عند $4)."],
  [/^(\d+) bytes$/i, "$1 بايت"],
  [/^(\d+) × (\d+) px$/i, "$1 × $2 بكسل"],
  [/^PDF \((.+) mm\)$/i, "PDF ($1 mm)"],
  [/^([^·—]+) estimate$/i, "$1 تقدير"],
  [/^([^·—]+) stock per sheet$/i, (name) => `سعر الكرتون لكل ورقة (${tr(name)})`],
  [/^([\d,.]+) blanks?\.$/i, "$1 فرخ مسطح."],
  [/^Inside (.+) mm on (.+) \((.+) mm\)\.$/i, "المقاس الداخلي $1 mm على $2 ($3 mm)."],
  [/^uses (.+) of (.+) · ([\d,.]+) sheets for ([\d,.]+) blanks?\.$/i, "يستخدم $1 من $2 · $3 ورقة لـ $4 فرخ مسطح."],
  [/^(.+) must be between ([\d.]+) and ([\d.]+) mm$/, (label, min, max) => `يجب أن يكون ${tr(label)} بين ${min} و${max} mm`],
  [/^(.+) flat dieline blank$/, (name) => `الفرخ المسطح: ${tr(name)}`],
  [/^(Length|Width|Height) in mm$/, (label) => `${tr(label)} بالمليمتر`],
  [/^Role for layer (.+)$/, "دور الطبقة $1"],
  [/^Press sheet layout: (\d+) blanks? per sheet$/, "تخطيط ورقة الطباعة: $1 فرخ في الورقة"],
  [/^(EAN-13|UPC-A|ITF-14|Code 128|Code 39|Interleaved 2 of 5) barcode for (.+)$/, "باركود $1 للقيمة $2"],
  [/^([$€£][\d,.]+) per pack$/, "$1 لكل علبة"],
  [/^Hide (.+)$/, (name) => `إخفاء ${tr(name)}`],
  [/^(.+) with sample artwork$/, (name) => `${tr(name)} بتصميم تجريبي`],
  [
    /^Pick one of (\d+) packaging structures, size it to the millimetre, dress every panel and watch it fold in 3D\. Export die-ready SVG, DXF and PDF\. No account, nothing uploaded\.$/,
    "اختر واحدًا من $1 هيكل تغليف، وحدّد مقاسه بالمليمتر، وصمّم كل وجه وشاهده يُطوى ثلاثي الأبعاد. صدّر ملفات SVG وDXF وPDF جاهزة للقص. بلا حساب، ولا يُرفع أي شيء.",
  ],
  [/^(.+) scene preview$/, (name) => `معاينة مشهد ${tr(name)}`],
  [/^Show (.+)$/, (name) => `إظهار ${tr(name)}`],
  [/^Artwork proof for (.+)$/, "بروفة التصميم: $1"],
  [/^Delete saved project (.+)$/, "احذف المشروع المحفوظ $1"],
  [/^Delete revision (.+)$/, "احذف المراجعة $1"],
  [/^Remove (.+)$/, (name) => `أزل ${tr(name)}`],
  // Studio print checks: Layer "<name>" … on panel "<panel>" / the whole blank.
  [/^Layer "(.+)" points at a panel that no longer exists; it will print on the whole blank instead\.$/, (n) => `الطبقة «${tr(n)}» تشير إلى وجه لم يعد موجودًا، فستُطبع على الفرخ كاملًا بدلًا منه.`],
  [/^Layer "(.+)" has no image loaded\.$/, (n) => `لم تُحمَّل صورة في الطبقة «${tr(n)}».`],
  [/^Layer "(.+)" is vector artwork and prints sharp at any size on (.+)\.$/, (n, w) => `الطبقة «${tr(n)}» رسم متجهي وتُطبع بحدة بأي مقاس على ${where(w)}.`],
  [
    /^Layer "(.+)" prints at (\d+) dpi on (.+) \(below (\d+) dpi\)\. Use a larger image or a smaller box\.$/,
    (n, d, w, m) => `تُطبع الطبقة «${tr(n)}» بدقة ${d} dpi على ${where(w)} (أقل من ${m} dpi). استخدم صورة أكبر أو مربعًا أصغر.`,
  ],
  [/^Layer "(.+)" prints at (\d+) dpi on (.+); (\d+) dpi is recommended\.$/, (n, d, w, r) => `تُطبع الطبقة «${tr(n)}» بدقة ${d} dpi على ${where(w)}؛ يُنصح بدقة ${r} dpi.`],
  [/^Layer "(.+)" prints at (\d+) dpi on (.+)\.$/, (n, d, w) => `تُطبع الطبقة «${tr(n)}» بدقة ${d} dpi على ${where(w)}.`],
  [
    /^Layer "(.+)" touches the edge of (.+); bleed uses "(.+?)"(?: \((.+)\))?\.$/,
    (n, w, mode, solid) => `الطبقة «${tr(n)}» تلامس حافة ${where(w)}؛ هامش النزف يستخدم «${tr(mode)}»${solid ? ` (${solid})` : ""}.`,
  ],
  [/^Layer "(.+)" has no text\.$/, (n) => `الطبقة «${tr(n)}» بلا نص.`],
  [
    /^Layer "(.+)" needs about (\d+) x (\d+) mm on (.+) but its box is (\d+) x (\d+) mm\.$/,
    (n, a, b, w, c, e) => `تحتاج الطبقة «${tr(n)}» إلى نحو ${a} × ${b} mm على ${where(w)} لكن مربعها ${c} × ${e} mm.`,
  ],
  [/^Layer "(.+)" sits inside the ([\d.]+) mm safe margin of (.+)\.$/, (n, m, w) => `الطبقة «${tr(n)}» داخل هامش الأمان ${m} mm في ${where(w)}.`],
  [/^Layer "(.+)" has no content to encode\.$/, (n) => `لا محتوى للترميز في الطبقة «${tr(n)}».`],
  [
    /^Layer "(.+)" is (\d+) bytes, which does not fit at ECC (\S+)\. Shorten it or lower the error correction\.$/,
    (n, b, e) => `الطبقة «${tr(n)}» حجمها ${b} بايت ولا تتسع عند تصحيح الأخطاء ${e}. اختصرها أو اخفض تصحيح الأخطاء.`,
  ],
  [/^Layer "(.+)" is (\d+) mm wide; version (\d+) needs at least ([\d.]+) mm\.$/, (n, w, v, m) => `عرض الطبقة «${tr(n)}» ${w} mm، والإصدار ${v} يحتاج ${m} mm على الأقل.`],
  [/^Layer "(.+)": (.+)$/, (n, e) => `الطبقة «${tr(n)}»: ${tr(e)}`],
  [/^(\d+) cut lines? inside the blank \(slits between flaps\)\.$/, "$1 خط قص داخل الفرخ (شقوق بين الألسنة)."],
  [
    /^Layer (.+) is (\d+) mm wide but its (\S+) symbol is ([\d.]+) mm at the chosen X-dimension; it will be scaled to fit\.$/,
    "عرض الطبقة $1 هو $2 mm لكن رمز $3 فيها $4 mm عند بُعد X المختار، لذا سيُحجَّم ليناسبها.",
  ],
  [/^Batch ZIP built with (\d+) SKUs?\.$/, "بُني ملف ZIP للدفعة بعدد $1 SKU."],
  [/^on panel “(.+)”$/, (name) => `على الوجه «${tr(name)}»`],
  [
    /^Positioned inside the (panel|whole blank) box \((.+)\)\.$/,
    (kind, size) => `موضعه داخل حدود ${kind === "panel" ? "الوجه" : "الفرخ كاملًا"} (${size}).`,
  ],
  [/^(\d+) × (\d+) = (\d+) up$/, "$1 × $2 = $3 في الورقة"],
  [/^(\d+) up( \(rotated\))?$/, (n, rotated) => `${n} في الورقة${rotated ? " (مدوّرة)" : ""}`],
  [/^in (.+)$/, (category) => `ضمن ${tr(category)}`],
  [/^matching “(.+)”$/, "تطابق «$1»"],
  [/^(\d+) boards?$/, (n) => boardsCount(n)],
  [/^Wall (\d+)$/, "الجدار $1"],
  [/^Sleeve panel (\d+)$/, "وجه الغلاف $1"],
  [/^Pyramid face (\d+)$/, "وجه الهرم $1"],
  [/^Panel (\d+)$/, "الوجه $1"],
  // A structure page title: "Reverse tuck end (ECMA A20.20.03.01)". The code stays as written.
  [
    /^([A-Za-z][^()·—]*) \(([A-Z][\w .\-/]*\d[\w .\-/]*)\)$/,
    (name, code) => (AR_PHRASES[name] ? `${AR_PHRASES[name]} (${code})` : `${name} (${code})`),
  ],
];

export function translateToArabic(source: string): string | null {
  const lead = source.match(/^\s*/)?.[0] ?? "";
  const trail = source.match(/\s*$/)?.[0] ?? "";
  const core = source.trim().replace(/\s+/g, " ");
  if (!core) return null;
  const exact = AR_PHRASES[core];
  if (exact !== undefined) return `${lead}${exact}${trail}`;
  // A fragment that continues a sentence, such as "· 315 × 312 mm blank · SBS 350 gsm".
  if (core.startsWith("· ")) {
    const rest = translateToArabic(core.slice(2));
    return rest === null ? null : `${lead}· ${rest.trim()}${trail}`;
  }
  for (const [re, replacement] of AR_PATTERNS) {
    const match = core.match(re);
    if (!match) continue;
    const out = typeof replacement === "string" ? core.replace(re, replacement) : replacement(...match.slice(1));
    return `${lead}${out}${trail}`;
  }
  // Lists joined with a separator: translate the parts that are known.
  for (const sep of [" · ", " — "]) {
    if (!core.includes(sep)) continue;
    const parts = core.split(sep);
    const translated = parts.map((part) => translateToArabic(part) ?? part);
    if (translated.some((part, i) => part !== parts[i])) {
      return `${lead}${translated.join(sep)}${trail}`;
    }
  }
  // Comma lists (for example missing handoff fields) only when every item is known.
  if (core.includes(", ")) {
    const parts = core.split(", ");
    const translated = parts.map((part) => translateToArabic(part));
    if (translated.every((part): part is string => part !== null)) {
      return `${lead}${translated.join("، ")}${trail}`;
    }
  }
  return null;
}

const LRI = "\u2066";
const PDI = "\u2069";
// A number, optionally joined to more numbers by ×, x, –, - or /, optionally followed by a Latin unit.
const MEASURE_RUN =
  /(?<![A-Za-z\d.,])\d[\d.,]*(?:\s?[×x–\-/]\s?\d[\d.,]*)*(?:\s?(?:mm|cm|m²|µm|px|gsm|in|MB|MP|kg|dpi|ppi)(?![A-Za-z]))?/g;

/**
 * In right-to-left text, wrap sizes such as "90 × 60 × 150 mm", "0.42 mm" or "20–400 mm" in
 * Unicode left-to-right isolates so they read in their written order instead of "mm 150 × 60 × 90".
 * Plain numbers are left alone.
 */
export function isolateLtrRuns(text: string): string {
  return text.replace(/[\u2066\u2069]/g, "").replace(MEASURE_RUN, (run: string, offset: number, whole: string) => {
    // After a Latin word ("SBS 350 gsm", "E-flute 1.6 mm") the run already reads left to right.
    const before = whole.slice(0, offset).match(/[A-Za-z\u0600-\u06FF](?=[^A-Za-z\u0600-\u06FF]*$)/);
    if (before && /[A-Za-z]/.test(before[0])) return run;
    const hasJoin = /\d\s?[×x–\-/]\s?\d/.test(run);
    const hasUnit = /[A-Za-zµ²]$/.test(run);
    return hasJoin || hasUnit ? `${LRI}${run}${PDI}` : run;
  });
}

/** Name for a new Studio project in the interface language. User-typed names are never translated. */
export function defaultProjectName(lang: "en" | "ar", structureName?: string): string {
  if (lang === "ar") {
    if (!structureName) return "مشروع تغليف جديد";
    return `مشروع ${translateToArabic(structureName) ?? structureName}`;
  }
  return structureName ? `${structureName} project` : "New packaging project";
}
