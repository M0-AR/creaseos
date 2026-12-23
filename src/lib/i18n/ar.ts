// Arabic runtime dictionary, keyed by the exact English UI string.
// Technical acronyms, units and product names intentionally stay unchanged.
import phrases from "./ar-phrases";
import toolPhrases from "./ar-phrases-tools";
import learnPhrases from "./ar-phrases-learn";
import studioPhrases from "./ar-phrases-studio";
import dataPhrases from "./ar-phrases-data";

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
  "crease": "تجعيد",
  "Cut": "قص",
  "Crease": "تجعيد",
  "perforation": "تخريم",
  "glue": "لصق",
  "ignore": "تجاهل",
  "Perforation": "تخريم",
  "Glue": "لصق",
  "Ignore": "تجاهل",
  "Click a panel to highlight it. Click a crease to fold it.": "اضغط وجهًا لإبرازه. اضغط خط تجعيد لطيه.",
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
  "Every crease segment is matched to the panels it joins.": "كل قطعة تجعيد مطابقة للأوجه التي تصل بينها.",
  "Click the dieline to fold it in 3D.": "اضغط على القالب لطيه ثلاثي الأبعاد.",
  "Predictable artwork layers, print checks and a handoff pack.": "طبقات تصميم متوقعة وفحوص طباعة وحزمة تسليم.",
  "Add an image, text, colour block, barcode or QR layer to see print checks.": "أضف صورة أو نصًا أو كتلة لون أو باركود أو رمز QR لرؤية فحوص الطباعة.",
  "Transparent": "شفاف",
  "estimate": "تقدير",
  "setup per layout": "ضبط لكل تخطيط",
  "press cost per sheet": "تكلفة الطباعة لكل ورقة",
  "tooling cost per metre": "تكلفة الأدوات لكل متر",
};
export const AR_PHRASES: Record<string, string> = { ...phrases, ...toolPhrases, ...learnPhrases, ...studioPhrases, ...dataPhrases, ...uiPhrases };
export const AR_PATTERNS: [RegExp, string][] = [
  [/^(\d+) structures across (\d+) families\./i, "$1 هيكلًا ضمن $2 عائلة."],
  [/^Showing (\d+) of (\d+) structures$/i, "عرض $1 من $2 هيكلًا"],
  [/^View all (\d+) →$/i, "عرض الكل ($1) ←"],
  [/^Every tool shares the same parametric geometry engine and (\d+) structures/i, "تتشارك كل الأدوات محرّك الهندسة البارامترية نفسه و$1 هيكلًا"],
  [/^(\d+) real packaging structures across (\d+) families — from tuck-end cartons and gable boxes to mailers, trays and floor displays — computed from live geometry rather than fixed templates\.$/i, "$1 هيكل تغليف حقيقي ضمن $2 عائلة — من علب الطرف المطوي والعلب ذات الجملون إلى علب البريد والصواني وعروض الأرضيات — محسوبة من هندسة حية لا من قوالب ثابتة."],
  [/^Every tool shares the same parametric geometry engine and (\d+) structures, so a dieline from the generator always matches the calculator, the cost sheet and the Studio\. No account needed — files stay on your machine\.$/i, "تتشارك كل الأدوات محرّك الهندسة البارامترية نفسه و$1 هيكلًا، لذا يطابق القالب الناتج من المولّد دائمًا الحاسبة وورقة التكلفة والاستوديو. بلا حاجة إلى حساب — الملفات تبقى على جهازك."],
  [/^Board: (.+)\.$/i, "الكرتون: $1."],
  [/^Version (\d+) · (\d+) × \2 modules · mask (\d+)$/i, "الإصدار $1 · $2 × $2 وحدة · قناع $3"],
  [/^(\d+) folds detected$/i, "تم اكتشاف $1 طيّة"],
  [/^Texture budget: (.+) raw$/i, "ميزانية الخامة: $1 خام"],
  [/^Known subtotal (.+)$/i, "المجموع الفرعي المعروف $1"],
  [/^(\d+) digits \(check digit added\) or (\d+) digits \(verified\)\.$/i, "$1 رقمًا (يُضاف رقم التحقق) أو $2 رقمًا (مُتحقَّق منه)."],
  [/^(\d+) crease segments could not be matched to panels\.$/i, "تعذّر مطابقة $1 قطعة تجعيد مع الأوجه."],
  [/^(\d+) closed · (\d+) open chains$/i, "$1 حلقة مغلقة · $2 سلسلة مفتوحة"],
  [/^Surface (.+)$/i, "المساحة $1"],
  [/^(\d+) layers?$/i, "$1 طبقة"],
  [/^(\d+) errors?$/i, "$1 أخطاء"],
  [/^(\d+) warnings?$/i, "$1 تحذيرات"],
  [/^(\d+) passed$/i, "$1 ناجحة"],
  [/^(\d+) passed checks?$/i, "$1 فحص ناجح"],
  [/^(.+) mm blank$/i, "فرخ $1 mm"],
  [/^(.+) mm · gripper (.+) mm \(top\)$/i, "$1 mm · القابض $2 mm (أعلى)"],
  [/^Scan area: (\d+) bytes of (\d+) max \((.+) at (.+)\)\.$/i, "مساحة المسح: $1 بايت من $2 كحد أقصى ($3 عند $4)."],
  [/^(\d+) bytes$/i, "$1 بايت"],
  [/^(\d+) × (\d+) px$/i, "$1 × $2 بكسل"],
  [/^PDF \((.+) mm\)$/i, "PDF ($1 mm)"],
  [/^(.+) estimate$/i, "$1 تقدير"],
  [/^(.+) stock per sheet$/i, "سعر الكرتون لكل ورقة ($1)"],
  [/^([\d,.]+) blanks?\.$/i, "$1 فرخ مسطح."],
  [/^Inside (.+) mm on (.+) \((.+) mm\)\.$/i, "المقاس الداخلي $1 mm على $2 ($3 mm)."],
  [/^uses (.+) of (.+) · ([\d,.]+) sheets for ([\d,.]+) blanks?\.$/i, "يستخدم $1 من $2 · $3 ورقة لـ $4 فرخ مسطح."],
];

export function translateToArabic(source: string): string | null {
  const lead = source.match(/^\s*/)?.[0] ?? "";
  const trail = source.match(/\s*$/)?.[0] ?? "";
  const core = source.trim().replace(/\s+/g, " ");
  if (!core) return null;
  const exact = AR_PHRASES[core];
  if (exact !== undefined) return `${lead}${exact}${trail}`;
  for (const [re, replacement] of AR_PATTERNS) {
    if (re.test(core)) {
      re.lastIndex = 0;
      return `${lead}${core.replace(re, replacement)}${trail}`;
    }
  }
  for (const sep of [" · ", " — "]) {
    if (!core.includes(sep)) continue;
    const parts = core.split(sep);
    const translated = parts.map((part) => translateToArabic(part) ?? part);
    if (translated.some((part, i) => part !== parts[i])) {
      return `${lead}${translated.join(sep)}${trail}`;
    }
  }
  return null;
}
