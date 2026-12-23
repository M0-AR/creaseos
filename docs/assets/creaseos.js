import { QUIZ_LEVELS } from "./quiz-data.js";
import { loadThree, createFoldScene } from "./fold3d.js";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const I18N = {
  en: {
    skip: "Skip to content",
    "nav.demo": "Live demo", "nav.features": "Features", "nav.game": "Game", "nav.quiz": "Quiz", "nav.pages": "All pages", "nav.licence": "Licence", "nav.open": "Open the app",
    "hero.eyebrow": "Local-first packaging studio",
    "hero.title": "From flat dieline to folded box, <em>in your browser</em>.",
    "hero.lead": "CreaseOS turns real packaging geometry into editable dielines, 3D fold previews, artwork layouts, prepress checks and a production handoff pack. No account, no upload — your files stay on your machine.",
    "hero.cta1": "Open the live app", "hero.cta2": "Try the live demo",
    "hero.p1": "100 real structures", "hero.p2": "9 tools, one engine", "hero.p3": "English + العربية", "hero.p4": "Works offline once loaded",
    "hero.badge": "Real engine geometry · drag to orbit", "hero.pause": "Pause motion", "hero.play": "Play motion",
    "hero.note": "Reverse tuck end · 90 × 60 × 150 mm · SBS 350 gsm",
    "abstract.eyebrow": "Abstract",
    "abstract.title": "Packaging decisions deserve real geometry, not clip art.",
    "abstract.body": "CreaseOS is a browser-based packaging workspace built around one parametric geometry engine. The same structure definitions drive the library, the generator, the 3D fold preview, the Studio, the cost calculator and the production handoff. Everything runs client-side: projects live in your browser storage and export as portable files.",
    "abstract.discTitle": "Honest scope",
    "abstract.discBody": "CreaseOS is a design and pre-production aid, not a substitute for your converter's structural engineering, dieline approval or legal review. Compliance and cost outputs are estimates; always confirm with your printer, testing lab and current regulations.",
    "demo.eyebrow": "Live demo", "demo.title": "Click a tab. The real app loads inside this page.",
    "demo.lead": "Each tab embeds the actual CreaseOS app page — no video, no mock. Demos load only when you launch them, and only the active tab stays loaded.",
    "demo.full": "Open full screen", "demo.launch": "Launch interactive demo", "demo.loading": "Loading the real app…",
    "demo.note": "Loads the real app in an iframe — nothing runs until you click.",
    "video.eyebrow": "Video", "video.title": "A real session, recorded from the app.",
    "video.lead": "Silent screen capture of the live app: browse the library, open a structure, generate a dieline and inspect it in 3D.",
    "video.gif": "GIF preview (800 px, 12 fps) — lightweight version for README and slow connections.",
    "how.eyebrow": "How it works", "how.title": "Four steps from idea to handoff.",
    "features.eyebrow": "Features", "features.title": "Everything the packaging workflow needs, in one place.",
    "features.lead": "Every feature below is live in the app. The full row-by-row inventory with code locations and click paths is in docs/FEATURES.md.",
    "stories.eyebrow": "User stories", "stories.title": "Built for the people who actually ship packaging.",
    "game.eyebrow": "3D game", "game.title": "Fold the mailer box, one rule at a time.",
    "game.lead": "Eight missions build a real mailer box from the engine's own fold data. Each mission adds one rule, your progress is saved locally, and the final table compares your answers with the engine's fold angles.",
    "game.hint": "Drag to orbit · keys 1–4 answer · U undoes", "game.undo": "Undo last fold", "game.reset": "Reset game",
    "game.mission": "Mission", "game.correct": "correct", "game.engine": "Engine foldDeg", "game.your": "Your answer", "game.match": "Match", "game.panel": "Panel",
    "game.tryAgain": "Try again", "game.continue": "Next mission", "game.finished": "All eight folds complete.",
    "quiz.eyebrow": "Quiz", "quiz.title": "Test your packaging knowledge.",
    "quiz.lead": "Four levels, eight questions each. Score 6 of 8 to unlock the next level. Explanations come from the project's own guides, options are shuffled, and missed questions return in a review deck.",
    "quiz.next": "Next question", "quiz.retry": "Retry level", "quiz.results": "See results", "quiz.locked": "Locked — score 6/8 in the previous level",
    "quiz.best": "Best", "quiz.notTaken": "Not taken yet", "quiz.review": "Review deck", "quiz.clearReview": "Clear review deck",
    "quiz.correct": "Correct.", "quiz.wrong": "Not quite.", "quiz.pass": "Level passed — next level unlocked.", "quiz.fail": "Score 6 of 8 to unlock the next level.",
    "quiz.source": "Source", "quiz.question": "Question", "quiz.score": "Score", "quiz.of": "of",
    "pages.eyebrow": "All pages", "pages.title": "Every screen in the app, one click away.",
    "pages.lead": "These are the live routes of the deployed app. Each opens in the same tab; use your browser back button to return.",
    "licence.eyebrow": "Business & licence", "licence.title": "Free for noncommercial work. Licensed for business.",
    "licence.lead": "The source, catalog and data are source-available under PolyForm Noncommercial 1.0.0. Companies and commercial projects need a commercial licence. This is not legal advice.",
    "faq.eyebrow": "FAQ", "faq.title": "Questions people ask before trying it.",
    "footer.tagline": "Packaging dielines, 3D folding and production handoff — local in your browser.",
    "footer.product": "Product", "footer.app": "Open the app", "footer.features": "Feature inventory", "footer.project": "Project", "footer.licence": "Licence", "footer.contact": "Contact / commercial",
    "footer.copy": "© 2026 CreaseOS. Code, catalog and data under PolyForm Noncommercial 1.0.0; docs under CC BY-NC-SA 4.0.",
    "footer.note": "Not affiliated with any packaging manufacturer. Estimates only — verify with your converter.",
    "meta.title": "CreaseOS — packaging dielines, 3D folding and production handoff in your browser",
    "meta.desc": "CreaseOS is a local-first packaging studio: 100 real dielines across 13 families, parametric generator, 3D folding, artwork Studio, barcodes, QR, cost, compliance and production handoff. Free for noncommercial use; commercial licence available.",
  },
  ar: {
    skip: "تخطَّ إلى المحتوى",
    "nav.demo": "العرض الحي", "nav.features": "المزايا", "nav.game": "اللعبة", "nav.quiz": "الاختبار", "nav.pages": "كل الصفحات", "nav.licence": "الترخيص", "nav.open": "افتح التطبيق",
    "hero.eyebrow": "استوديو تغليف محلي أولًا",
    "hero.title": "من قالب مسطح إلى علبة مطوية، <em>في متصفحك</em>.",
    "hero.lead": "يحوّل CreaseOS هندسة التغليف الحقيقية إلى قوالب قابلة للتحرير، ومعاينات طي ثلاثية الأبعاد، وتخطيطات تصميم، وفحوص ما قبل الطباعة، وحزمة تسليم إنتاج. بلا حساب وبلا رفع — ملفاتك تبقى على جهازك.",
    "hero.cta1": "افتح التطبيق الحي", "hero.cta2": "جرّب العرض الحي",
    "hero.p1": "100 هيكل حقيقي", "hero.p2": "9 أدوات بمحرّك واحد", "hero.p3": "الإنجليزية + العربية", "hero.p4": "يعمل دون اتصال بعد التحميل",
    "hero.badge": "هندسة المحرّك الحقيقية · اسحب للتدوير", "hero.pause": "إيقاف الحركة", "hero.play": "تشغيل الحركة",
    "hero.note": "طرف مطوي معكوس · 90 × 60 × 150 mm · SBS 350 gsm",
    "abstract.eyebrow": "ملخص",
    "abstract.title": "قرارات التغليف تستحق هندسة حقيقية لا صورًا جاهزة.",
    "abstract.body": "CreaseOS مساحة عمل تغليف في المتصفح مبنية حول محرّك هندسة بارامترية واحد. التعريفات نفسها للهياكل تقود المكتبة والمولّد ومعاينة الطي ثلاثية الأبعاد والاستوديو وحاسبة التكلفة وتسليم الإنتاج. كل شيء يعمل على جهاز العميل: المشاريع في تخزين متصفحك وتُصدَّر كملفات محمولة.",
    "abstract.discTitle": "نطاق صريح",
    "abstract.discBody": "CreaseOS أداة تصميم وتحضير إنتاج، وليست بديلًا عن الهندسة الإنشائية لدى المصنع أو اعتماد القالب أو المراجعة القانونية. مخرجات الامتثال والتكلفة تقديرية؛ تحقّق دائمًا مع المطبعة ومختبر الفحص واللوائح السارية.",
    "demo.eyebrow": "العرض الحي", "demo.title": "اضغط تبويبًا. التطبيق الحقيقي يُحمَّل داخل هذه الصفحة.",
    "demo.lead": "كل تبويب يضم صفحة CreaseOS الفعلية — لا فيديو ولا محاكاة. تُحمَّل العروض فقط عند تشغيلها، ويبقى التبويب النشط وحده محمّلًا.",
    "demo.full": "افتح بملء الشاشة", "demo.launch": "شغّل العرض التفاعلي", "demo.loading": "جارٍ تحميل التطبيق الحقيقي…",
    "demo.note": "يُحمَّل التطبيق الحقيقي في إطار iframe — لا شيء يعمل قبل الضغط.",
    "video.eyebrow": "الفيديو", "video.title": "جلسة حقيقية مسجّلة من التطبيق.",
    "video.lead": "تسجيل صامت للتطبيق الحي: تصفّح المكتبة، افتح هيكلًا، ولّد قالبًا وعاينه ثلاثي الأبعاد.",
    "video.gif": "معاينة GIF (800 px، 12 إطارًا/ث) — نسخة خفيفة لـ README والاتصالات البطيئة.",
    "how.eyebrow": "كيف يعمل", "how.title": "أربع خطوات من الفكرة إلى التسليم.",
    "features.eyebrow": "المزايا", "features.title": "كل ما يحتاجه سير عمل التغليف في مكان واحد.",
    "features.lead": "كل ميزة أدناه حية في التطبيق. الجرد الكامل صفًا بصفًا مع مواقع الكود ومسارات النقر في docs/FEATURES.md.",
    "stories.eyebrow": "قصص المستخدمين", "stories.title": "مبني لمن يشحن التغليف فعلًا.",
    "game.eyebrow": "لعبة ثلاثية الأبعاد", "game.title": "اطوِ علبة البريد، قاعدةً واحدة في كل مرة.",
    "game.lead": "ثماني مهمات تبني علبة بريد حقيقية من بيانات الطي الخاصة بالمحرّك. كل مهمة تضيف قاعدة واحدة، وتُحفظ تقدّمك محليًا، ويقارن الجدول النهائي إجاباتك بزوايا الطي في المحرّك.",
    "game.hint": "اسحب للتدوير · المفاتيح 1–4 للإجابة · U للتراجع", "game.undo": "تراجع عن آخر طيّة", "game.reset": "إعادة اللعبة",
    "game.mission": "المهمة", "game.correct": "صحيحة", "game.engine": "foldDeg في المحرّك", "game.your": "إجابتك", "game.match": "مطابقة", "game.panel": "الوجه",
    "game.tryAgain": "حاول مجددًا", "game.continue": "المهمة التالية", "game.finished": "اكتملت الطيّات الثماني.",
    "quiz.eyebrow": "الاختبار", "quiz.title": "اختبر معرفتك بالتغليف.",
    "quiz.lead": "أربعة مستويات، ثمانية أسئلة لكل منها. احصل على 6 من 8 لفتح المستوى التالي. الشروح من أدلة المشروع نفسها، والخيارات مخلوطة، والأسئلة الخاطئة تعود في مجموعة مراجعة.",
    "quiz.next": "السؤال التالي", "quiz.retry": "أعد المستوى", "quiz.results": "اعرض النتيجة", "quiz.locked": "مغلق — احصل على 6/8 في المستوى السابق",
    "quiz.best": "الأفضل", "quiz.notTaken": "لم يُجرَّب بعد", "quiz.review": "مجموعة المراجعة", "quiz.clearReview": "امسح مجموعة المراجعة",
    "quiz.correct": "صحيح.", "quiz.wrong": "ليس تمامًا.", "quiz.pass": "نجحت في المستوى — فُتح المستوى التالي.", "quiz.fail": "احصل على 6 من 8 لفتح المستوى التالي.",
    "quiz.source": "المصدر", "quiz.question": "سؤال", "quiz.score": "النتيجة", "quiz.of": "من",
    "pages.eyebrow": "كل الصفحات", "pages.title": "كل شاشة في التطبيق على بعد نقرة.",
    "pages.lead": "هذه مسارات التطبيق المنشور. كل رابط يفتح في التبويب نفسه؛ استخدم زر الرجوع في المتصفح للعودة.",
    "licence.eyebrow": "الأعمال والترخيص", "licence.title": "مجاني للعمل غير التجاري. مرخّص للأعمال.",
    "licence.lead": "الكود والكتالوج والبيانات متاحة المصدر بموجب PolyForm Noncommercial 1.0.0. الشركات والمشاريع التجارية تحتاج ترخيصًا تجاريًا. هذه ليست استشارة قانونية.",
    "faq.eyebrow": "الأسئلة الشائعة", "faq.title": "أسئلة يطرحها الناس قبل التجربة.",
    "footer.tagline": "قوالب تغليف وطي ثلاثي الأبعاد وتسليم إنتاج — محليًا في متصفحك.",
    "footer.product": "المنتج", "footer.app": "افتح التطبيق", "footer.features": "جرد المزايا", "footer.project": "المشروع", "footer.licence": "الترخيص", "footer.contact": "تواصل / تجاري",
    "footer.copy": "© 2026 CreaseOS. الكود والكتالوج والبيانات بموجب PolyForm Noncommercial 1.0.0؛ الوثائق بموجب CC BY-NC-SA 4.0.",
    "footer.note": "غير مرتبط بأي مصنّع تغليف. تقديرات فقط — تحقّق مع مصنعك.",
    "meta.title": "CreaseOS — قوالب تغليف وطي ثلاثي الأبعاد وتسليم إنتاج في متصفحك",
    "meta.desc": "CreaseOS استوديو تغليف محلي: 100 قالب حقيقي ضمن 13 عائلة، ومولّد بارامتري، وطي ثلاثي الأبعاد، واستوديو تصميم، وباركود ورموز QR وتكلفة وامتثال وتسليم إنتاج. مجاني للاستخدام غير التجاري؛ وترخيص تجاري متاح.",
  },
};

const CONTENT = {
  numbers: [
    { key: "structures", label: { en: "real structures", ar: "هيكل حقيقي" } },
    { key: "families", label: { en: "structure families", ar: "عائلة هياكل" } },
    { key: "boards", label: { en: "board stocks", ar: "نوع كرتون" } },
    { key: "tools", label: { en: "browser tools", ar: "أداة في المتصفح" } },
    { key: "exportFormats", label: { en: "dieline export formats", ar: "صيغة تصدير للقالب" } },
    { key: "totalCategories", label: { en: "catalog categories", ar: "فئة في الكتالوج" } },
  ],
  steps: [
    { title: { en: "Pick a structure", ar: "اختر هيكلًا" }, body: { en: "Browse 100 real structures across 13 families, or start from a blank in the generator.", ar: "تصفّح 100 هيكل حقيقي ضمن 13 عائلة، أو ابدأ من فراغ في المولّد." } },
    { title: { en: "Set size and board", ar: "حدّد المقاس والكرتون" }, body: { en: "Enter inside, manufacturing or outside dimensions and choose a board stock; geometry updates live.", ar: "أدخل المقاسات الداخلية أو التصنيعية أو الخارجية واختر الكرتون؛ تتحدث الهندسة فورًا." } },
    { title: { en: "Design and fold", ar: "صمّم واطوِ" }, body: { en: "Add artwork layers in the Studio, run prepress checks and inspect the real fold in 3D.", ar: "أضف طبقات التصميم في الاستوديو، وشغّل فحوص ما قبل الطباعة، وعاين الطي الحقيقي ثلاثي الأبعاد." } },
    { title: { en: "Export and hand off", ar: "صدّر وسلّم" }, body: { en: "Export SVG, DXF or PDF, a proof pack ZIP and a handoff report your printer can review.", ar: "صدّر SVG أو DXF أو PDF، وحزمة بروفة ZIP، وتقرير تسليم يمكن لمطبعتك مراجعته." } },
  ],
  features: [
    { icon: "▦", title: { en: "Dieline library", ar: "مكتبة القوالب" }, body: { en: "100 structures with flat blanks, 3D fold previews, board lists and search by family.", ar: "100 هيكل بفرخ مسطح ومعاينة طي ثلاثية الأبعاد وقوائم كرتون وبحث حسب العائلة." }, href: "./app/dielines/", cta: { en: "Open library", ar: "افتح المكتبة" } },
    { icon: "✎", title: { en: "Parametric generator", ar: "المولّد البارامتري" }, body: { en: "Change dimensions, board, units and conventions; the blank is recomputed from geometry.", ar: "غيّر المقاسات والكرتون والوحدات والاصطلاحات؛ يُعاد حساب الفرخ من الهندسة." }, href: "./app/tools/dieline-generator/", cta: { en: "Open generator", ar: "افتح المولّد" } },
    { icon: "◈", title: { en: "3D fold preview", ar: "معاينة الطي ثلاثية الأبعاد" }, body: { en: "Fold the real panel tree, inspect walls, lids and dust flaps before committing.", ar: "اطوِ شجرة الأوجه الحقيقية وعاين الجدران والأغطية وألسنة الغبار قبل الالتزام." }, href: "./app/dielines/reverse-tuck-end/", cta: { en: "See an example", ar: "شاهد مثالًا" } },
    { icon: "◫", title: { en: "Artwork Studio", ar: "استوديو التصميم" }, body: { en: "Layers for images, text, colour blocks, barcodes and QR; print checks and revisions.", ar: "طبقات للصور والنصوص وكتل الألوان والباركود ورموز QR؛ فحوص طباعة ومراجعات." }, href: "./app/studio/", cta: { en: "Open Studio", ar: "افتح الاستوديو" } },
    { icon: "▥", title: { en: "Barcode generator", ar: "مولّد الباركود" }, body: { en: "EAN-13, UPC-A, ITF-14, Code 128, Code 39 and ITF with check digits and quiet zones.", ar: "EAN-13 وUPC-A وITF-14 وCode 128 وCode 39 وITF مع أرقام التحقق والمناطق الصامتة." }, href: "./app/tools/barcode-generator/", cta: { en: "Open barcode tool", ar: "افتح أداة الباركود" } },
    { icon: "▩", title: { en: "QR & GS1 Digital Link", ar: "QR وGS1 Digital Link" }, body: { en: "Text, URL, Wi-Fi, vCard, email, phone and GS1 Digital Link with error correction.", ar: "نص ورابط وWi-Fi وبطاقة جهة اتصال وبريد وهاتف وGS1 Digital Link مع تصحيح الأخطاء." }, href: "./app/tools/qr-code-generator/", cta: { en: "Open QR tool", ar: "افتح أداة QR" } },
    { icon: "∑", title: { en: "Cost calculator", ar: "حاسبة التكلفة" }, body: { en: "Sheet nesting, ups, blanks, press sheets, material and tooling costs.", ar: "تعشيش الورقة والعدد في الورقة والفرخ وورق الطباعة وتكاليف الخامة والقوالب." }, href: "./app/tools/packaging-cost-calculator/", cta: { en: "Open cost tool", ar: "افتح حاسبة التكلفة" } },
    { icon: "⚖", title: { en: "Compliance & EPR", ar: "الامتثال وEPR" }, body: { en: "UK EPR RAM estimate and PPWR void-space check with a timeline.", ar: "تقدير EPR البريطاني لتصنيف RAM وفحص فراغ PPWR مع جدول زمني." }, href: "./app/tools/packaging-compliance-check/", cta: { en: "Open compliance tool", ar: "افتح أداة الامتثال" } },
    { icon: "◐", title: { en: "Background & mockup", ar: "الخلفيات والماكيت" }, body: { en: "Product backgrounds and 3D mockup renders with real folded geometry.", ar: "خلفيات للمنتجات وماكيتات ثلاثية الأبعاد بهندسة مطوية حقيقية." }, href: "./app/tools/packaging-mockup-tool/", cta: { en: "Open mockup tool", ar: "افتح أداة الماكيت" } },
    { icon: "⇥", title: { en: "Dieline to 3D", ar: "من قالب القص إلى 3D" }, body: { en: "Import DXF, SVG or CF2 drawings, map layers and fold them in 3D.", ar: "استورد رسومات DXF أو SVG أو CF2، واربط الطبقات واطوِها ثلاثي الأبعاد." }, href: "./app/tools/dieline-to-3d/", cta: { en: "Open importer", ar: "افتح المستورد" } },
    { icon: "⇩", title: { en: "Proof pack & handoff", ar: "حزمة البروفة والتسليم" }, body: { en: "ZIP with dieline, artwork PNG, PDF proof, sheet layout and handoff report.", ar: "ملف ZIP فيه القالب وتصميم PNG وبروفة PDF وتخطيط الورقة وتقرير التسليم." }, href: "./app/studio/", cta: { en: "Open Studio", ar: "افتح الاستوديو" } },
    { icon: "⧉", title: { en: "SKU batches & bilingual UI", ar: "دفعات SKU وواجهة ثنائية اللغة" }, body: { en: "Generate variants from CSV, and switch the whole app between English and Arabic RTL.", ar: "ولّد نسخًا من CSV، وبدّل التطبيق كله بين الإنجليزية والعربية RTL." }, href: "./app/studio/", cta: { en: "Open Studio", ar: "افتح الاستوديو" } },
  ],
  stories: [
    { who: { en: "E-commerce brand owner", ar: "صاحب علامة تجارة إلكترونية" }, quote: { en: "“I needed a mailer box that actually fits my product. I typed the inside size, checked the 3D fold and sent the DXF to my converter the same afternoon.”", ar: "«كنت أحتاج علبة بريد تناسب منتجي فعلًا. أدخلت المقاس الداخلي، وعاينت الطي ثلاثي الأبعاد، وأرسلت DXF إلى المصنع في اليوم نفسه.»" }, body: { en: "Library → Mailer box → Generator → DXF export.", ar: "المكتبة ← علبة بريد ← المولّد ← تصدير DXF." } },
    { who: { en: "Packaging designer", ar: "مصممة تغليف" }, quote: { en: "“The Studio lets me place artwork on the flat blank, run print checks and hand the printer one ZIP with the proof, layout and report.”", ar: "«يتيح لي الاستوديو وضع التصميم على الفرخ المسطح، وتشغيل فحوص الطباعة، وتسليم المطبعة ملف ZIP واحدًا فيه البروفة والتخطيط والتقرير.»" }, body: { en: "Studio → Layers → Print checks → Proof pack.", ar: "الاستوديو ← الطبقات ← فحوص الطباعة ← حزمة البروفة." } },
    { who: { en: "Small bakery", ar: "مخبز صغير" }, quote: { en: "“I compared a cake box and a bakery box in 3D, checked the board and estimated the cost before ordering.”", ar: "«قارنت علبة الكعك وعلبة المخبز ثلاثي الأبعاد، وتحققت من الكرتون وقدّرت التكلفة قبل الطلب.»" }, body: { en: "Library → Food & bakery → Cost calculator.", ar: "المكتبة ← طعام ومخبوزات ← حاسبة التكلفة." } },
  ],
  demoTabs: [
    { id: "library", path: "/dielines/", poster: "./assets/posters/library.jpg", title: { en: "Dieline library", ar: "مكتبة القوالب" }, caption: { en: "Search and filter 100 real structures across 13 families.", ar: "ابحث وصفِّ 100 هيكل حقيقي ضمن 13 عائلة." } },
    { id: "generator", path: "/tools/dieline-generator/", poster: "./assets/posters/generator.jpg", title: { en: "Dieline generator", ar: "مولّد القوالب" }, caption: { en: "Change size, board and units; export SVG, DXF or PDF.", ar: "غيّر المقاس والكرتون والوحدات؛ صدّر SVG أو DXF أو PDF." } },
    { id: "studio", path: "/studio/", poster: "./assets/posters/studio.jpg", title: { en: "Artwork Studio", ar: "استوديو التصميم" }, caption: { en: "Layers, print checks, 3D fold, proof pack and handoff.", ar: "طبقات وفحوص طباعة وطي ثلاثي الأبعاد وحزمة بروفة وتسليم." } },
    { id: "mockup", path: "/tools/packaging-mockup-tool/", poster: "./assets/posters/mockup.jpg", title: { en: "3D mockup tool", ar: "أداة الماكيت ثلاثي الأبعاد" }, caption: { en: "Render the folded box in a real 3D scene and download PNG.", ar: "اعرض العلبة المطوية في مشهد ثلاثي الأبعاد ونزّل PNG." } },
    { id: "barcode", path: "/tools/barcode-generator/", poster: "./assets/posters/barcode.jpg", title: { en: "Barcode generator", ar: "مولّد الباركود" }, caption: { en: "Six symbologies with check digits, quiet zones and true-scale export.", ar: "ستة أنظمة ترميز بأرقام تحقق ومناطق صامتة وتصدير بالمقياس الحقيقي." } },
  ],
  pages: [
    { path: "/", title: { en: "Home", ar: "الرئيسية" } },
    { path: "/dielines/", title: { en: "Dieline library", ar: "مكتبة القوالب" } },
    { path: "/dielines/reverse-tuck-end/", title: { en: "Structure detail — Reverse tuck end", ar: "تفاصيل هيكل — طرف مطوي معكوس" } },
    { path: "/dielines/mailer-box/", title: { en: "Structure detail — Mailer box", ar: "تفاصيل هيكل — علبة بريد" } },
    { path: "/learn/", title: { en: "Learn guides", ar: "أدلة التعلّم" } },
    { path: "/studio/", title: { en: "Artwork Studio", ar: "استوديو التصميم" } },
    { path: "/tools/", title: { en: "All tools", ar: "كل الأدوات" } },
    { path: "/tools/dieline-generator/", title: { en: "Dieline generator", ar: "مولّد القوالب" } },
    { path: "/tools/box-size-calculator/", title: { en: "Box size calculator", ar: "حاسبة مقاس العلبة" } },
    { path: "/tools/dieline-to-3d/", title: { en: "Dieline to 3D", ar: "من قالب القص إلى 3D" } },
    { path: "/tools/barcode-generator/", title: { en: "Barcode generator", ar: "مولّد الباركود" } },
    { path: "/tools/qr-code-generator/", title: { en: "QR code generator", ar: "مولّد رمز QR" } },
    { path: "/tools/packaging-cost-calculator/", title: { en: "Packaging cost calculator", ar: "حاسبة تكلفة التغليف" } },
    { path: "/tools/packaging-compliance-check/", title: { en: "Packaging compliance check", ar: "فحص امتثال التغليف" } },
    { path: "/tools/packaging-background-maker/", title: { en: "Packaging background maker", ar: "صانع خلفيات التغليف" } },
    { path: "/tools/packaging-mockup-tool/", title: { en: "Packaging mockup tool", ar: "أداة ماكيت التغليف" } },
  ],
  licences: [
    { title: { en: "Noncommercial licence", ar: "الترخيص غير التجاري" }, body: { en: "PolyForm Noncommercial 1.0.0 covers the source, catalog and data for personal, research, educational and other noncommercial use.", ar: "يغطي PolyForm Noncommercial 1.0.0 الكود والكتالوج والبيانات للاستخدام الشخصي والبحثي والتعليمي وغير التجاري." }, points: [{ en: "Free to use, modify and share for noncommercial purposes", ar: "مجاني للاستخدام والتعديل والمشاركة لأغراض غير تجارية" }, { en: "Not an OSI open-source licence", ar: "ليس ترخيصًا مفتوح المصدر بمعيار OSI" }], href: "https://github.com/M0-AR/creaseos/blob/main/LICENSE", cta: { en: "Read LICENSE", ar: "اقرأ LICENSE" } },
    { title: { en: "Commercial licence", ar: "الترخيص التجاري" }, body: { en: "Companies and commercial projects need a paid commercial licence. Open a public commercial enquiry issue to start.", ar: "الشركات والمشاريع التجارية تحتاج ترخيصًا تجاريًا مدفوعًا. افتح طلبًا تجاريًا عامًا للبدء." }, points: [{ en: "Covers commercial use, internal business use and client work", ar: "يغطي الاستخدام التجاري والاستخدام الداخلي وأعمال العملاء" }, { en: "Terms and pricing agreed in writing", ar: "تُتفق الشروط والأسعار كتابةً" }], href: "https://github.com/M0-AR/creaseos/issues/new?template=commercial.yml", cta: { en: "Start a commercial enquiry", ar: "ابدأ طلبًا تجاريًا" } },
    { title: { en: "Docs, data & third-party", ar: "الوثائق والبيانات والأطراف الثالثة" }, body: { en: "Documentation is CC BY-NC-SA 4.0. Data sources, attributions and third-party notices are listed in the repository.", ar: "الوثائق بموجب CC BY-NC-SA 4.0. مصادر البيانات والإسنادات وإشعارات الأطراف الثالثة في المستودع." }, points: [{ en: "Three.js (MIT) powers the 3D views", ar: "Three.js (MIT) يشغّل العروض ثلاثية الأبعاد" }, { en: "See LICENSE-DATA.md and COMMERCIAL.md", ar: "راجع LICENSE-DATA.md وCOMMERCIAL.md" }], href: "https://github.com/M0-AR/creaseos/blob/main/LICENSE-DATA.md", cta: { en: "Read data licence", ar: "اقرأ ترخيص البيانات" } },
  ],
  faqs: [
    { q: { en: "Is CreaseOS really free?", ar: "هل CreaseOS مجاني فعلًا؟" }, a: { en: "Yes for noncommercial use under PolyForm Noncommercial 1.0.0. Commercial use requires a paid commercial licence.", ar: "نعم للاستخدام غير التجاري بموجب PolyForm Noncommercial 1.0.0. الاستخدام التجاري يتطلب ترخيصًا تجاريًا مدفوعًا." } },
    { q: { en: "Do my files leave my device?", ar: "هل تغادر ملفاتي جهازي؟" }, a: { en: "No. The app runs in your browser; projects are saved in local browser storage and exports are generated locally. There is no account and no upload.", ar: "لا. يعمل التطبيق في متصفحك، وتُحفظ المشاريع في التخزين المحلي للمتصفح، وتُولَّد الصادرات محليًا. لا حساب ولا رفع." } },
    { q: { en: "Can I use it for my company?", ar: "هل أستطيع استخدامه لشركتي؟" }, a: { en: "Only with a commercial licence. Open the commercial enquiry issue and we will agree terms in writing.", ar: "فقط بترخيص تجاري. افتح طلبًا تجاريًا وسنتفق على الشروط كتابةً." } },
    { q: { en: "Does it replace my converter or structural engineer?", ar: "هل يستبدل مصنعي أو مهندس الهياكل؟" }, a: { en: "No. CreaseOS is a design and pre-production aid. Your converter must approve the dieline and board before production.", ar: "لا. CreaseOS أداة تصميم وتحضير إنتاج. يجب أن يعتمد مصنعك القالب والكرتون قبل الإنتاج." } },
    { q: { en: "Which languages are supported?", ar: "ما اللغات المدعومة؟" }, a: { en: "English and Arabic, with full right-to-left layout. Use the language button in the header; the app remembers your choice.", ar: "الإنجليزية والعربية مع تخطيط كامل من اليمين إلى اليسار. استخدم زر اللغة في الأعلى؛ يتذكر التطبيق اختيارك." } },
    { q: { en: "Are compliance and cost numbers official?", ar: "هل أرقام الامتثال والتكلفة رسمية؟" }, a: { en: "No. They are estimates to help you plan. Confirm with current regulations, your compliance adviser and your converter.", ar: "لا. إنها تقديرات تساعدك على التخطيط. تحقّق مع اللوائح السارية ومستشار الامتثال ومصنعك." } },
  ],
  game: {
    panels: {
      "front wall": { en: "Front wall", ar: "الجدار الأمامي" },
      "back wall": { en: "Back wall", ar: "الجدار الخلفي" },
      "left wall": { en: "Left wall", ar: "الجدار الأيسر" },
      "right wall": { en: "Right wall", ar: "الجدار الأيمن" },
      lid: { en: "Lid", ar: "الغطاء" },
      "lid-tuck": { en: "Lid tuck", ar: "طرف الغطاء المطوي" },
      "lid-dust-left": { en: "Left dust flap", ar: "لسان الغبار الأيسر" },
      "lid-dust-right": { en: "Right dust flap", ar: "لسان الغبار الأيمن" },
    },
    missions: [
      { panel: "front wall", rule: { en: "Rule 1 — Walls fold up 90° toward the inside of the box.", ar: "القاعدة 1 — الجدران تُطوى للأعلى 90° نحو داخل العلبة." } },
      { panel: "back wall", rule: { en: "Rule 2 — Every wall uses the same 90° inward fold, even when attached to the base.", ar: "القاعدة 2 — كل جدار يستخدم الطيّة الداخلية 90° نفسها، حتى لو كان متصلًا بالقاعدة." } },
      { panel: "left wall", rule: { en: "Rule 3 — Side walls fold up 90° inward; their dust flaps stay flat for now.", ar: "القاعدة 3 — الجدران الجانبية تُطوى 90° للداخل؛ وتبقى ألسنة الغبار مسطحة الآن." } },
      { panel: "right wall", rule: { en: "Rule 4 — The last wall closes the ring: 90° inward.", ar: "القاعدة 4 — الجدار الأخير يغلق الحلقة: 90° للداخل." } },
      { panel: "lid", rule: { en: "Rule 5 — The lid hinges from the back wall and folds 90° inward over the opening.", ar: "القاعدة 5 — الغطاء يتصل بالجدار الخلفي ويُطوى 90° للداخل فوق الفتحة." } },
      { panel: "lid-tuck", rule: { en: "Rule 6 — The lid tuck folds 90° inward so it can slip inside the front wall.", ar: "القاعدة 6 — طرف الغطاء يُطوى 90° للداخل ليَنزلق داخل الجدار الأمامي." } },
      { panel: "lid-dust-left", rule: { en: "Rule 7 — Dust flaps fold 90° inward after the lid is in place.", ar: "القاعدة 7 — ألسنة الغبار تُطوى 90° للداخل بعد استقرار الغطاء." } },
      { panel: "lid-dust-right", rule: { en: "Rule 8 — The second dust flap mirrors the first: 90° inward.", ar: "القاعدة 8 — لسان الغبار الثاني يعكس الأول: 90° للداخل." } },
    ],
    options: [
      { id: "in90", short: { en: "90° inward", ar: "90° للداخل" }, label: { en: "Fold 90° inward, toward the box interior", ar: "اطوِ 90° للداخل نحو داخل العلبة" } },
      { id: "out90", short: { en: "90° outward", ar: "90° للخارج" }, label: { en: "Fold 90° outward, away from the box", ar: "اطوِ 90° للخارج بعيدًا عن العلبة" } },
      { id: "in180", short: { en: "180° inward", ar: "180° للداخل" }, label: { en: "Fold 180° back over the panel", ar: "اطوِ 180° للخلف فوق الوجه" } },
      { id: "flat", short: { en: "0° flat", ar: "0° مسطح" }, label: { en: "Leave it flat at 0°", ar: "اتركه مسطحًا عند 0°" } },
    ],
  },
};

let lang = "en";
let data = null;
let heroScene = null;
let gameScene = null;
let heroPaused = false;
let heroVisible = true;
let gameVisible = false;
let quizVisible = false;
let activeDemoTab = "library";
let demoLaunched = new Set();

function t(key) {
  return I18N[lang][key] ?? I18N.en[key] ?? key;
}
function pick(obj) {
  return obj ? obj[lang] ?? obj.en : "";
}
function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function appUrl(path) {
  const base = new URL("./app/", location.href);
  return new URL(path.replace(/^\//, ""), base).href;
}
function appPathUrl(path) {
  return "./app" + path;
}
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function saveJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}

/* ---------- Static language application ---------- */
function applyStaticLanguage() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  document.title = t("meta.title");
  const desc = $('meta[name="description"]');
  if (desc) desc.setAttribute("content", t("meta.desc"));
  $$("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  $$("[data-i18n-html]").forEach((el) => {
    el.innerHTML = t(el.dataset.i18nHtml);
  });
  const langBtn = $("#langToggle");
  langBtn.textContent = lang === "ar" ? "English" : "العربية";
  langBtn.setAttribute("aria-label", lang === "ar" ? "Switch to English" : "التبديل إلى العربية");
  const pauseBtn = $("#heroPause");
  if (pauseBtn) pauseBtn.textContent = heroPaused ? t("hero.play") : t("hero.pause");
}

/* ---------- Numbers, steps, features, stories, pages, licences, FAQ ---------- */
function renderNumbers() {
  const root = $("#numbers");
  if (!data) return;
  root.innerHTML = CONTENT.numbers
    .map((item) => `<div class="number"><strong>${esc(data.counts[item.key] ?? "—")}</strong><span>${esc(pick(item.label))}</span></div>`)
    .join("");
}
function renderSteps() {
  $("#steps").innerHTML = CONTENT.steps
    .map((s) => `<article class="card step"><h3>${esc(pick(s.title))}</h3><p>${esc(pick(s.body))}</p></article>`)
    .join("");
}
function renderFeatures() {
  $("#featuresGrid").innerHTML = CONTENT.features
    .map((f) => `<article class="card feature"><span class="ico" aria-hidden="true">${f.icon}</span><h3>${esc(pick(f.title))}</h3><p>${esc(pick(f.body))}</p><a href="${f.href}">${esc(pick(f.cta))} →</a></article>`)
    .join("");
}
function renderStories() {
  $("#stories").innerHTML = CONTENT.stories
    .map((s) => `<article class="card story"><span class="who">${esc(pick(s.who))}</span><blockquote>${esc(pick(s.quote))}</blockquote><p>${esc(pick(s.body))}</p></article>`)
    .join("");
}
function renderPages() {
  $("#pagesGrid").innerHTML = CONTENT.pages
    .map((p) => `<a class="page-link" href="${appPathUrl(p.path)}"><strong>${esc(pick(p.title))}</strong><span>${esc(p.path)}</span></a>`)
    .join("");
}
function renderLicences() {
  $("#licenceGrid").innerHTML = CONTENT.licences
    .map((l) => `<article class="card licence"><h3>${esc(pick(l.title))}</h3><p>${esc(pick(l.body))}</p><ul>${l.points.map((p) => `<li>${esc(pick(p))}</li>`).join("")}</ul><a href="${l.href}" rel="noopener">${esc(pick(l.cta))} →</a></article>`)
    .join("");
}
function renderFaq() {
  $("#faqList").innerHTML = CONTENT.faqs
    .map((f) => `<details><summary>${esc(pick(f.q))}</summary><p>${esc(pick(f.a))}</p></details>`)
    .join("");
}

/* ---------- Hero 3D ---------- */
function renderHeroFallback(sample) {
  const pad = 14;
  const b = sample.bbox;
  const rings = sample.outline
    .map((ring) => `<polygon points="${ring.map((p) => `${p[0]},${p[1]}`).join(" ")}" fill="#efe8ff" stroke="#b91c1c" stroke-width="2" />`)
    .join("");
  const creases = sample.creases
    .map((c) => `<line x1="${c[0][0]}" y1="${c[0][1]}" x2="${c[1][0]}" y2="${c[1][1]}" stroke="#2563eb" stroke-width="1.6" stroke-dasharray="6 5" />`)
    .join("");
  $("#heroFallback").innerHTML = `<svg viewBox="${b.minX - pad} ${b.minY - pad} ${b.width + pad * 2} ${b.height + pad * 2}" role="img" aria-label="Flat dieline of a reverse tuck end carton">${rings}${creases}</svg>`;
}

async function initHero() {
  if (!data) return;
  const sample = data.sampleDielines.find((s) => s.id === "reverse-tuck-end") || data.sampleDielines[0];
  renderHeroFallback(sample);
  const canvas = $("#heroCanvas");
  try {
    await loadThree();
    heroScene = createFoldScene(canvas, sample, { interactive: true, autoRotate: !reducedMotion, reducedMotion, zoom: 1.08 });
    if (reducedMotion) {
      heroScene.setFoldFactor(1);
      heroScene.setAutoRotate(false);
    } else {
      let t = 1;
      let dir = -1;
      const tick = () => {
        requestAnimationFrame(tick);
        if (!heroScene || heroPaused || !heroVisible || document.hidden) return;
        t += 0.0035 * dir;
        if (t <= 0.22) {
          t = 0.22;
          dir = 1;
        }
        if (t >= 1) {
          t = 1;
          dir = -1;
        }
        heroScene.setFoldFactor(t);
      };
      requestAnimationFrame(tick);
    }
    const io = new IntersectionObserver((entries) => {
      heroVisible = entries.some((e) => e.isIntersecting);
    }, { threshold: 0.05 });
    io.observe(canvas);
  } catch {
    $("#heroVisual").classList.add("no-webgl");
    $("#heroPause").hidden = true;
  }
  $("#heroPause").addEventListener("click", () => {
    heroPaused = !heroPaused;
    const btn = $("#heroPause");
    btn.setAttribute("aria-pressed", String(heroPaused));
    btn.textContent = heroPaused ? t("hero.play") : t("hero.pause");
    if (heroScene) heroScene.setAutoRotate(!heroPaused && !reducedMotion);
  });
}

/* ---------- Live demo tabs ---------- */
function renderDemoTabs() {
  const tabs = $("#demoTabs");
  const stage = $("#demoStage");
  tabs.innerHTML = CONTENT.demoTabs
    .map((tab) => `<button type="button" class="demo-tab" role="tab" id="tab-${tab.id}" aria-controls="panel-${tab.id}" aria-selected="${tab.id === activeDemoTab}" tabindex="${tab.id === activeDemoTab ? 0 : -1}">${esc(pick(tab.title))}</button>`)
    .join("");
  stage.innerHTML = CONTENT.demoTabs
    .map((tab) => `<div class="demo-panel${tab.id === activeDemoTab ? " active" : ""}" role="tabpanel" id="panel-${tab.id}" aria-labelledby="tab-${tab.id}" tabindex="0" ${tab.id === activeDemoTab ? "" : "hidden"}>
      <div class="demo-poster" data-poster="${tab.id}">
        <img src="${tab.poster}" alt="${esc(pick(tab.title))} screenshot" loading="lazy" decoding="async" />
        <div class="demo-launch">
          <button type="button" class="btn btn-primary" data-launch="${tab.id}">${esc(t("demo.launch"))}</button>
          <p>${esc(t("demo.note"))}</p>
        </div>
      </div>
    </div>`)
    .join("");
  bindDemoEvents();
  updateDemoCaption();
  if (demoLaunched.has(activeDemoTab)) launchDemo(activeDemoTab);
}
function updateDemoCaption() {
  const tab = CONTENT.demoTabs.find((x) => x.id === activeDemoTab) || CONTENT.demoTabs[0];
  $("#demoCaption").textContent = pick(tab.caption);
  $("#demoUrl").textContent = appUrl(tab.path) + (lang === "ar" ? "?lang=ar" : "");
  $("#demoFull").href = appPathUrl(tab.path) + (lang === "ar" ? "?lang=ar" : "");
}
function launchDemo(id) {
  const tab = CONTENT.demoTabs.find((x) => x.id === id);
  const panel = $(`#panel-${id}`);
  if (!tab || !panel) return;
  demoLaunched.add(id);
  const poster = $(".demo-poster", panel);
  if (poster) poster.remove();
  let iframe = $("iframe", panel);
  if (!iframe) {
    iframe = document.createElement("iframe");
    iframe.title = `${pick(tab.title)} — live CreaseOS app`;
    iframe.loading = "lazy";
    iframe.src = appPathUrl(tab.path) + (lang === "ar" ? "?lang=ar" : "");
    panel.appendChild(iframe);
  }
}
function selectDemoTab(id, focus = false) {
  if (!CONTENT.demoTabs.some((x) => x.id === id)) return;
  const prev = activeDemoTab;
  activeDemoTab = id;
  $$(".demo-tab").forEach((btn) => {
    const on = btn.id === `tab-${id}`;
    btn.setAttribute("aria-selected", String(on));
    btn.tabIndex = on ? 0 : -1;
    if (on && focus) btn.focus();
  });
  $$(".demo-panel").forEach((panel) => {
    const on = panel.id === `panel-${id}`;
    panel.classList.toggle("active", on);
    panel.hidden = !on;
    if (!on) {
      const iframe = $("iframe", panel);
      if (iframe) iframe.remove();
      if (demoLaunched.has(panel.id.replace("panel-", ""))) {
        const tab = CONTENT.demoTabs.find((x) => x.id === panel.id.replace("panel-", ""));
        if (!$(".demo-poster", panel)) {
          const poster = document.createElement("div");
          poster.className = "demo-poster";
          poster.dataset.poster = tab.id;
          poster.innerHTML = `<img src="${tab.poster}" alt="${esc(pick(tab.title))} screenshot" loading="lazy" decoding="async" /><div class="demo-launch"><button type="button" class="btn btn-primary" data-launch="${tab.id}">${esc(t("demo.launch"))}</button><p>${esc(t("demo.note"))}</p></div>`;
          panel.appendChild(poster);
        }
      }
    }
  });
  updateDemoCaption();
  const url = new URL(location.href);
  url.searchParams.set("tab", id);
  history.replaceState(null, "", url);
  if (prev !== id && demoLaunched.has(id)) launchDemo(id);
}
function bindDemoEvents() {
  const tabs = $$(".demo-tab");
  tabs.forEach((btn) => {
    btn.addEventListener("click", () => selectDemoTab(btn.id.replace("tab-", "")));
    btn.addEventListener("keydown", (e) => {
      const ids = CONTENT.demoTabs.map((x) => x.id);
      const idx = ids.indexOf(btn.id.replace("tab-", ""));
      const rtl = lang === "ar";
      let next = null;
      if (e.key === "ArrowRight") next = ids[(idx + (rtl ? -1 : 1) + ids.length) % ids.length];
      else if (e.key === "ArrowLeft") next = ids[(idx + (rtl ? 1 : -1) + ids.length) % ids.length];
      else if (e.key === "Home") next = ids[0];
      else if (e.key === "End") next = ids[ids.length - 1];
      if (next) {
        e.preventDefault();
        selectDemoTab(next, true);
      }
    });
  });
  $$("[data-launch]").forEach((btn) => btn.addEventListener("click", () => launchDemo(btn.dataset.launch)));
}

/* ---------- Game ---------- */
const GAME_KEY = "creaseos.game.v1";
let gameState = { index: 0, answers: [], firstTry: 0, done: false };
let gameOrders = [];
let gameSample = null;

function gameMissions() {
  return CONTENT.game.missions;
}
function gameOption(id) {
  return CONTENT.game.options.find((o) => o.id === id);
}
function initGameOrders() {
  gameOrders = gameMissions().map(() => shuffle(CONTENT.game.options.map((o) => o.id)));
}
function loadGame() {
  const saved = loadJson(GAME_KEY, null);
  if (saved && typeof saved.index === "number" && Array.isArray(saved.answers) && saved.answers.length <= gameMissions().length) {
    gameState = { index: saved.index, answers: saved.answers, firstTry: saved.firstTry || 0, done: !!saved.done };
  }
}
function saveGame() {
  saveJson(GAME_KEY, gameState);
}
function renderGame() {
  if (!gameSample) return;
  const missions = gameMissions();
  const total = missions.length;
  const idx = Math.min(gameState.index, total);
  $("#gameMissionChip").textContent = `${t("game.mission")} ${Math.min(idx + 1, total)} / ${total}`;
  $("#gameScoreChip").textContent = `${gameState.firstTry} ${t("game.correct")}`;
  $("#gameProgress").style.width = `${(idx / total) * 100}%`;
  const result = $("#gameResult");
  const optionsEl = $("#gameOptions");
  const feedback = $("#gameFeedback");
  const undoBtn = $("#gameUndo");
  undoBtn.disabled = gameState.answers.length === 0;
  if (idx >= total) {
    $("#gamePanelTitle").textContent = t("game.finished");
    $("#gameRule").textContent = "";
    $("#gameQuestion").textContent = "";
    optionsEl.innerHTML = "";
    feedback.className = "game-feedback";
    feedback.textContent = "";
    result.classList.add("show");
    const rows = missions
      .map((m, i) => {
        const ans = gameState.answers[i];
        const panel = gameSample.panels.find((p) => p.id === m.panel);
        const engineDeg = panel ? panel.foldDeg : 90;
        const opt = ans ? gameOption(ans.optionId) : null;
        const match = ans && ans.optionId === "in90";
        return `<tr><td>${esc(pick(CONTENT.game.panels[m.panel]))}</td><td>${esc(opt ? pick(opt.short) : "—")}</td><td>${engineDeg}° ${esc(lang === "ar" ? "للداخل" : "inward")}</td><td>${match ? "✓" : "✗"}</td></tr>`;
      })
      .join("");
    const pct = Math.round((gameState.firstTry / total) * 100);
    result.innerHTML = `<p class="small"><strong>${esc(lang === "ar" ? `طابقتَ المحرّك في ${gameState.answers.filter((a) => a.optionId === "in90").length} من ${total} طيّة. الدقة من المحاولة الأولى: ${gameState.firstTry}/${total} (${pct}%).` : `You matched the engine on ${gameState.answers.filter((a) => a.optionId === "in90").length} of ${total} folds. First-try accuracy: ${gameState.firstTry}/${total} (${pct}%).`)}</strong></p><table><thead><tr><th>${esc(t("game.panel"))}</th><th>${esc(t("game.your"))}</th><th>${esc(t("game.engine"))}</th><th>${esc(t("game.match"))}</th></tr></thead><tbody>${rows}</tbody></table>`;
    return;
  }
  result.classList.remove("show");
  const mission = missions[idx];
  const panelName = pick(CONTENT.game.panels[mission.panel]);
  $("#gamePanelTitle").textContent = panelName;
  $("#gameRule").textContent = pick(mission.rule);
  $("#gameQuestion").textContent = lang === "ar" ? `كيف يجب أن يُطوى ${panelName}؟` : `How should the ${panelName} fold?`;
  const order = gameOrders[idx] || CONTENT.game.options.map((o) => o.id);
  optionsEl.innerHTML = order
    .map((id, i) => {
      const opt = gameOption(id);
      return `<button type="button" class="game-option" data-opt="${id}"><span class="key">${i + 1}</span><span>${esc(pick(opt.label))}</span></button>`;
    })
    .join("");
  $$(".game-option", optionsEl).forEach((btn) => btn.addEventListener("click", () => answerGame(btn.dataset.opt)));
  feedback.className = "game-feedback";
  feedback.textContent = "";
}
function answerGame(optionId) {
  const missions = gameMissions();
  if (gameState.index >= missions.length) return;
  const mission = missions[gameState.index];
  const panel = gameSample.panels.find((p) => p.id === mission.panel);
  const engineDeg = panel ? panel.foldDeg : 90;
  const correct = optionId === "in90";
  const feedback = $("#gameFeedback");
  if (!correct) {
    const opt = gameOption(optionId);
    feedback.className = "game-feedback bad show";
    feedback.textContent = lang === "ar"
      ? `ليس تمامًا — ${pick(opt.short)} لا يطابق foldDeg=${engineDeg}° للداخل. ${pick(mission.rule)}`
      : `Not quite — ${pick(opt.short)} does not match the engine's foldDeg=${engineDeg}° inward. ${pick(mission.rule)}`;
    const btn = $(`.game-option[data-opt="${optionId}"]`);
    if (btn) btn.classList.add("wrong");
    return;
  }
  const firstTry = !$(".game-option.wrong");
  if (firstTry) gameState.firstTry += 1;
  gameState.answers.push({ panelId: mission.panel, optionId, deg: engineDeg, firstTry });
  gameState.index += 1;
  if (gameState.index >= missions.length) gameState.done = true;
  saveGame();
  if (gameScene) gameScene.setPanelFactor(mission.panel, 1);
  feedback.className = "game-feedback ok show";
  feedback.textContent = lang === "ar" ? `صحيح — foldDeg=${engineDeg}° للداخل.` : `Correct — foldDeg=${engineDeg}° inward.`;
  renderGame();
}
function undoGame() {
  if (!gameState.answers.length) return;
  const last = gameState.answers.pop();
  gameState.index = Math.max(0, gameState.index - 1);
  gameState.done = false;
  if (last.firstTry) gameState.firstTry = Math.max(0, gameState.firstTry - 1);
  saveGame();
  if (gameScene) gameScene.setPanelFactor(last.panelId, 0);
  renderGame();
}
function resetGame() {
  gameState = { index: 0, answers: [], firstTry: 0, done: false };
  saveGame();
  initGameOrders();
  if (gameScene) gameScene.resetPanels();
  renderGame();
}
async function initGame() {
  if (!data) return;
  gameSample = data.sampleDielines.find((s) => s.id === "mailer-box") || data.sampleDielines[0];
  loadGame();
  initGameOrders();
  const canvas = $("#gameCanvas");
  try {
    await loadThree();
    gameScene = createFoldScene(canvas, gameSample, { interactive: true, autoRotate: false, reducedMotion, theta: 0.78, phi: 1.0, zoom: 1.12, initialPanelFactor: 0 });
    for (const ans of gameState.answers) gameScene.setPanelFactor(ans.panelId, 1);
  } catch {
    $("#gameStage").classList.add("no-webgl");
  }
  renderGame();
  $("#gameUndo").addEventListener("click", undoGame);
  $("#gameReset").addEventListener("click", resetGame);
  const io = new IntersectionObserver((entries) => {
    gameVisible = entries.some((e) => e.isIntersecting);
  }, { threshold: 0.15 });
  io.observe($("#game"));
}

/* ---------- Quiz ---------- */
const QUIZ_KEY = "creaseos.quiz.v1";
let quizSave = { levels: {}, review: [] };
let quiz = { levelIndex: 0, qIndex: 0, score: 0, answered: false, selectedOrig: null, order: [], finished: false };

function loadQuiz() {
  const saved = loadJson(QUIZ_KEY, null);
  if (saved && typeof saved === "object") {
    quizSave = { levels: saved.levels || {}, review: Array.isArray(saved.review) ? saved.review : [] };
  }
}
function saveQuiz() {
  saveJson(QUIZ_KEY, quizSave);
}
function levelUnlocked(i) {
  if (i === 0) return true;
  const prev = QUIZ_LEVELS[i - 1];
  return !!(quizSave.levels[prev.id] && quizSave.levels[prev.id].passed);
}
function startQuizLevel(i) {
  if (!levelUnlocked(i)) return;
  quiz = { levelIndex: i, qIndex: 0, score: 0, answered: false, selectedOrig: null, order: shuffle(QUIZ_LEVELS[i].questions[0].options.en.map((_, k) => k)), finished: false };
  renderQuiz();
}
function addReview(levelId, qIndex) {
  if (!quizSave.review.some((r) => r.levelId === levelId && r.qIndex === qIndex)) {
    quizSave.review.push({ levelId, qIndex });
    saveQuiz();
  }
}
function renderQuizLevels() {
  const root = $("#quizLevels");
  root.innerHTML = QUIZ_LEVELS.map((level, i) => {
    const saved = quizSave.levels[level.id];
    const unlocked = levelUnlocked(i);
    const sub = !unlocked ? t("quiz.locked") : saved ? `${t("quiz.best")}: ${saved.best}/8${saved.passed ? " ✓" : ""}` : t("quiz.notTaken");
    return `<button type="button" class="quiz-level" role="listitem" data-level="${i}" aria-current="${i === quiz.levelIndex}" ${unlocked ? "" : "disabled"}><span>${esc(pick(level.title))}</span><small>${esc(sub)}</small></button>`;
  }).join("");
  $$(".quiz-level", root).forEach((btn) => btn.addEventListener("click", () => startQuizLevel(Number(btn.dataset.level))));
}
function renderReviewDeck() {
  const deck = $("#reviewDeck");
  if (!quizSave.review.length) {
    deck.classList.remove("show");
    deck.innerHTML = "";
    return;
  }
  deck.classList.add("show");
  const items = quizSave.review
    .map((r) => {
      const level = QUIZ_LEVELS.find((l) => l.id === r.levelId);
      const q = level?.questions[r.qIndex];
      if (!q) return "";
      return `<div class="review-item"><p><strong>${esc(pick(q.q))}</strong></p><p class="ans">✓ ${esc(pick(q.options)[q.answer])}</p><p>${esc(pick(q.explain))}</p><p class="tiny muted">${esc(t("quiz.source"))}: ${esc(q.source)}</p></div>`;
    })
    .join("");
  deck.innerHTML = `<div class="quiz-top"><h3>${esc(t("quiz.review"))} (${quizSave.review.length})</h3><button type="button" class="btn btn-ghost btn-sm" id="quizClearReview">${esc(t("quiz.clearReview"))}</button></div>${items}`;
  $("#quizClearReview").addEventListener("click", () => {
    quizSave.review = [];
    saveQuiz();
    renderReviewDeck();
  });
}
function renderQuiz() {
  renderQuizLevels();
  renderReviewDeck();
  const level = QUIZ_LEVELS[quiz.levelIndex];
  const total = level.questions.length;
  const q = level.questions[quiz.qIndex];
  const chip = $("#quizProgressChip");
  const scoreChip = $("#quizScoreChip");
  const qEl = $("#quizQuestion");
  const optsEl = $("#quizOptions");
  const explain = $("#quizExplain");
  const nextBtn = $("#quizNext");
  const summary = $("#quizSummary");
  chip.textContent = `${pick(level.title)} · ${t("quiz.question")} ${quiz.qIndex + 1} / ${total}`;
  scoreChip.textContent = `${t("quiz.score")} ${quiz.score} / ${total}`;
  if (quiz.finished) {
    qEl.textContent = "";
    optsEl.innerHTML = "";
    explain.className = "quiz-explain";
    explain.textContent = "";
    nextBtn.disabled = true;
    nextBtn.textContent = t("quiz.next");
    const passed = quiz.score >= 6;
    summary.classList.add("show");
    summary.innerHTML = `<strong>${esc(lang === "ar" ? `نتيجتك: ${quiz.score} من ${total}.` : `Your score: ${quiz.score} of ${total}.`)}</strong> ${esc(passed ? t("quiz.pass") : t("quiz.fail"))}`;
    return;
  }
  summary.classList.remove("show");
  summary.innerHTML = "";
  qEl.textContent = pick(q.q);
  const order = quiz.order.length ? quiz.order : q.options.en.map((_, k) => k);
  optsEl.innerHTML = order
    .map((orig, i) => `<button type="button" class="quiz-option" data-orig="${orig}"><span class="key">${i + 1}</span><span>${esc(pick(q.options)[orig])}</span></button>`)
    .join("");
  $$(".quiz-option", optsEl).forEach((btn) => btn.addEventListener("click", () => answerQuiz(Number(btn.dataset.orig))));
  explain.className = "quiz-explain";
  explain.innerHTML = "";
  nextBtn.disabled = !quiz.answered;
  nextBtn.textContent = quiz.qIndex === total - 1 ? t("quiz.results") : t("quiz.next");
  if (quiz.answered) {
    const correct = quiz.selectedOrig === q.answer;
    $$(".quiz-option", optsEl).forEach((btn) => {
      const orig = Number(btn.dataset.orig);
      btn.disabled = true;
      if (orig === q.answer) btn.classList.add("correct");
      else if (orig === quiz.selectedOrig) btn.classList.add("wrong");
    });
    explain.className = `quiz-explain show ${correct ? "ok" : "bad"}`;
    explain.innerHTML = `<strong>${esc(correct ? t("quiz.correct") : t("quiz.wrong"))}</strong> ${esc(pick(q.explain))}<span class="src">${esc(t("quiz.source"))}: ${esc(q.source)}</span>`;
  }
}
function answerQuiz(orig) {
  const level = QUIZ_LEVELS[quiz.levelIndex];
  const q = level.questions[quiz.qIndex];
  if (quiz.answered || quiz.finished) return;
  quiz.answered = true;
  quiz.selectedOrig = orig;
  if (orig === q.answer) quiz.score += 1;
  else addReview(level.id, quiz.qIndex);
  renderQuiz();
}
function nextQuiz() {
  const level = QUIZ_LEVELS[quiz.levelIndex];
  if (!quiz.answered) return;
  if (quiz.qIndex < level.questions.length - 1) {
    quiz.qIndex += 1;
    quiz.answered = false;
    quiz.selectedOrig = null;
    quiz.order = shuffle(level.questions[quiz.qIndex].options.en.map((_, k) => k));
    renderQuiz();
    return;
  }
  quiz.finished = true;
  const passed = quiz.score >= 6;
  const prev = quizSave.levels[level.id] || { best: 0, passed: false };
  quizSave.levels[level.id] = { best: Math.max(prev.best, quiz.score), passed: prev.passed || passed };
  saveQuiz();
  renderQuiz();
}
function initQuiz() {
  loadQuiz();
  startQuizLevel(0);
  $("#quizNext").addEventListener("click", nextQuiz);
  $("#quizRetry").addEventListener("click", () => startQuizLevel(quiz.levelIndex));
  const io = new IntersectionObserver((entries) => {
    quizVisible = entries.some((e) => e.isIntersecting);
  }, { threshold: 0.15 });
  io.observe($("#quiz"));
}

/* ---------- Keyboard shortcuts ---------- */
document.addEventListener("keydown", (e) => {
  const tag = (e.target && e.target.tagName) || "";
  if (["INPUT", "TEXTAREA", "SELECT"].includes(tag) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (gameVisible && /^[1-4]$/.test(e.key)) {
    const btn = $$(".game-option")[Number(e.key) - 1];
    if (btn) {
      e.preventDefault();
      btn.click();
    }
  } else if (gameVisible && (e.key === "u" || e.key === "U")) {
    e.preventDefault();
    undoGame();
  } else if (quizVisible && /^[1-4]$/.test(e.key)) {
    const btn = $$(".quiz-option")[Number(e.key) - 1];
    if (btn && !btn.disabled) {
      e.preventDefault();
      btn.click();
    }
  }
});

/* ---------- Language switching ---------- */
function setLanguage(next) {
  lang = next === "ar" ? "ar" : "en";
  try {
    localStorage.setItem("creaseos.lang", lang);
  } catch {
    /* ignore */
  }
  applyStaticLanguage();
  renderNumbers();
  renderSteps();
  renderFeatures();
  renderStories();
  renderPages();
  renderLicences();
  renderFaq();
  renderDemoTabs();
  renderGame();
  renderQuiz();
  const url = new URL(location.href);
  if (lang === "ar") url.searchParams.set("lang", "ar");
  else url.searchParams.delete("lang");
  history.replaceState(null, "", url);
}

/* ---------- Boot ---------- */
async function boot() {
  const params = new URLSearchParams(location.search);
  const stored = (() => {
    try {
      return localStorage.getItem("creaseos.lang");
    } catch {
      return null;
    }
  })();
  lang = params.get("lang") === "ar" || (!params.get("lang") && stored === "ar") ? "ar" : "en";
  const tabParam = params.get("tab");
  if (tabParam && CONTENT.demoTabs.some((x) => x.id === tabParam)) {
    activeDemoTab = tabParam;
    demoLaunched.add(tabParam);
  }
  try {
    const res = await fetch("./assets/data.json");
    data = await res.json();
  } catch {
    data = null;
  }
  applyStaticLanguage();
  renderNumbers();
  renderSteps();
  renderFeatures();
  renderStories();
  renderPages();
  renderLicences();
  renderFaq();
  renderDemoTabs();
  initQuiz();
  await initHero();
  await initGame();
  $("#langToggle").addEventListener("click", () => setLanguage(lang === "ar" ? "en" : "ar"));
  if (lang === "ar") {
    const url = new URL(location.href);
    url.searchParams.set("lang", "ar");
    history.replaceState(null, "", url);
  }
}

boot();
