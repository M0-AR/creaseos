// Arabic UI dictionary, keyed by the trimmed English text node.
// Arabic product phrasing keeps codes, units and formats in Latin characters.

const phrases: Record<string, string> = {
  // Global shell and navigation
  "CreaseOS — packaging dielines on your machine": "CreaseOS — قوالب تغليف على جهازك",
  "Generate true-scale packaging dielines, lay out artwork, check it for print, preview the fold in 3D and export SVG, DXF, PDF and proof packs. Runs fully on your machine.":
    "ولّد قوالب تغليف بمقياسها الحقيقي، ورتّب التصاميم، وافحصها للطباعة، وعاين الطي ثلاثي الأبعاد، ثم صدّر SVG وDXF وPDF وحزم البروفات. يعمل بالكامل على جهازك.",
  Dielines: "قوالب القص",
  Tools: "الأدوات",
  Studio: "الاستوديو",
  Learn: "تعلّم",
  Generator: "المولّد",
  "CreaseOS — your machine, your files, no account.":
    "CreaseOS — جهازك، ملفاتك، بلا حساب.",
  "Cut lines are red & solid. Crease lines are blue & dashed. Units: mm.":
    "خطوط القص حمراء متصلة. خطوط التكسير زرقاء متقطعة. الوحدات: mm.",

  // Home
  "Local packaging toolkit": "مجموعة أدوات التغليف المحلية",
  "Packaging dielines,": "قوالب تغليف،",
  "ready for the cutter.": "جاهزة لماكينة القص.",
  "Pick a structure, type your box size, preview the fold in 3D, lay out artwork in the Studio and export production-ready SVG, DXF or PDF. Everything runs on your machine — no account, no uploads.":
    "اختر هيكلًا، وأدخل مقاس العلبة، وعاين الطي ثلاثي الأبعاد، ورتّب التصميم في الاستوديو، ثم صدّر SVG أو DXF أو PDF جاهزًا للإنتاج. كل شيء يعمل على جهازك — بلا حساب وبلا رفع ملفات.",
  "Open the generator": "افتح المولّد",
  "Browse dielines": "تصفّح قوالب القص",
  structures: "هيكلًا",
  boards: "لوح كرتون",
  "export formats": "صيغ تصدير",
  "Everything you need to go from size to blank":
    "كل ما تحتاجه للانتقال من المقاس إلى الفرخ المسطح",
  "The geometry engine, the Studio, the prepress checks and nine focused tools — all sharing one board-aware engine and running entirely in your browser.":
    "محرّك الهندسة، والاستوديو، وفحوص ما قبل الطباعة، وتسع أدوات متخصصة — تشترك كلها في محرّك واحد يراعي نوع الكرتون، وتعمل بالكامل داخل متصفحك.",
  "Parametric structures": "هياكل بارامترية",
  "Board caliper aware": "يراعي سماكة الكرتون",
  "Inside / mfg / outside": "داخلي / تصنيعي / خارجي",
  "3D fold preview": "معاينة الطي ثلاثي الأبعاد",
  "Studio & prepress": "الاستوديو وما قبل الطباعة",
  "Nine tools, one engine": "تسع أدوات، محرّك واحد",
  "Carton board, E-flute, B/C-flute, double and triple wall. Caliper drives dimension conventions, glue flaps and lid clearance.":
    "كرتون مطوي، وE-flute، وB/C-flute، وجدار مزدوج وثلاثي. تحدد السماكة اصطلاحات المقاسات وألسنة اللصق وخلوص الغطاء.",
  "Type dimensions the way your supplier quotes them and watch the other two conventions update instantly.":
    "أدخل المقاسات بالطريقة التي يسعّر بها مورّدك، وشاهد الاصطلاحين الآخرين يُحدّثان فورًا.",
  "Scrub from flat blank to finished box in WebGL to check walls, lids, tucks and dust flaps before you commit.":
    "حرّك المؤشّر من الفرخ المسطح إلى العلبة المكتملة في WebGL لفحص الجدران والأغطية والألسنة وأغطية الغبار قبل الالتزام.",
  "Place images, text, blocks, barcodes and QR codes on panels, run print checks, fold your real artwork in 3D and export a full proof pack.":
    "ضع الصور والنصوص والكتل والباركود ورموز QR على الأوجه، وشغّل فحوص الطباعة، واطوِ تصميمك الحقيقي ثلاثي الأبعاد، ثم صدّر حزمة بروفة كاملة.",
  "Barcode, QR and GS1 Digital Link generators, cost calculator, PPWR and EPR checks, background maker, mockup renderer and a dieline-to-3D importer — plus SVG, DXF and PDF export. All local.":
    "مولّدات الباركود ورموز QR وGS1 Digital Link، وحاسبة التكلفة، وفحوص PPWR وEPR، وصانع الخلفيات، ومولّد الماكيت، ومستورد قالب القص إلى 3D — إضافة إلى التصدير بصيغ SVG وDXF وPDF. كل ذلك محليًا.",
  "Pick a structure": "اختر هيكلًا",
  "Every structure can be opened in the generator with your own dimensions.":
    "يمكن فتح كل هيكل في المولّد بمقاساتك الخاصة.",
  "Got a size in mind?": "لديك مقاس في ذهنك؟",
  "Type it in, download a dieline in under a minute, then take it into the Studio.":
    "أدخله، ونزّل قالب القص في أقل من دقيقة، ثم انقله إلى الاستوديو.",
  "Start generating": "ابدأ التوليد",
  "Open the Studio": "افتح الاستوديو",
  "All tools": "كل الأدوات",

  // Library and structure pages
  "Dieline library": "مكتبة قوالب القص",
  "Browse every packaging structure in the local library: tuck-end cartons, mailers, shippers, trays and food boxes. Search by name and filter by family.":
    "تصفّح كل هياكل التغليف في المكتبة المحلية: علب الطرف المطوي، وعلب البريد، وعلب الشحن، والصواني، وعلب الطعام. ابحث بالاسم ورتّب حسب العائلة.",
  Library: "المكتبة",
  "Missing a structure?": "هل ينقصك هيكل؟",
  "as one small builder function: compose rectangles for the panels, declare hinges and fold angles, and the engine handles the outline union, folding matrices and exports.":
    "كدالة بناء صغيرة: ركّب مستطيلات الأوجه، وعرّف المفصلات وزوايا الطي، ويتولّى المحرّك دمج الحدود ومصفوفات الطي والتصدير.",
  "Try the generator": "جرّب المولّد",
  "Import your own dieline": "استورد قالب القص الخاص بك",
  "Search dielines by name, code or description":
    "ابحث في قوالب القص بالاسم أو الرمز أو الوصف",
  "Search structures — try “tuck”, “tray”, “FEFCO” or “gable”":
    "ابحث في الهياكل — جرّب «طرف مطوي» أو «صينية» أو «FEFCO» أو «جملون»",
  Clear: "مسح",
  "Filter by family": "تصفية حسب العائلة",
  All: "الكل",
  "Showing": "عرض",
  "of": "من",
  "matching": "مطابقة لـ",
  "Reset filters": "إعادة ضبط المرشّحات",
  "No structures match those filters.": "لا توجد هياكل تطابق هذه المرشّحات.",
  "Try a shorter search term or browse every family.":
    "جرّب كلمة بحث أقصر أو تصفّح كل العائلات.",
  "Clear filters": "مسح المرشّحات",
  "Structure not found": "الهيكل غير موجود",
  "Customize in generator": "خصّص في المولّد",
  "Board calculator": "حاسبة الكرتون",
  "Design in Studio": "صمّم في الاستوديو",
  "Flat blank": "الفرخ المسطح",
  "Cut lines red · solid. Crease lines blue · dashed. Default size on":
    "خطوط القص حمراء · متصلة. خطوط التكسير زرقاء · متقطعة. المقاس الافتراضي على",
  Dimensions: "المقاسات",
  "Inside dimensions in mm. The generator accepts inside, manufacturer's or outside.":
    "المقاسات الداخلية بوحدة mm. يقبل المولّد الداخلي أو التصنيعي أو الخارجي.",
  Length: "الطول",
  Width: "العرض",
  Height: "الارتفاع",
  "Default blank stats": "إحصاءات الفرخ الافتراضي",
  "Blank size": "مقاس الفرخ",
  "Board area": "مساحة الكرتون",
  "Knife length": "طول القص",
  "Crease length": "طول التكسير",
  Panels: "الأوجه",
  Creases: "خطوط التكسير",
  "Recommended boards": "الكرتون الموصى به",
  "← All structures": "→ كل الهياكل",
  "Generate with custom size →": "ولّد بمقاس مخصص ←",

  // Tool pages
  "Nine packaging tools sharing one geometry engine: dieline generator, box size calculator, barcode and QR generators, cost calculator, compliance and EPR check, background maker, mockup tool and dieline-to-3D.":
    "تسع أدوات تغليف تتشارك محرّك هندسة واحدًا: مولّد قالب القص، وحاسبة مقاس العلبة، ومولّدا الباركود ورمز QR، وحاسبة التكلفة، وفحص الامتثال وEPR، وصانع الخلفيات، وأداة الماكيت، ومحوّل قالب القص إلى 3D.",
  "Dieline generator": "مولّد قالب القص",
  "Choose a structure, enter inside, manufacturer's or outside dimensions, pick a board and export SVG, DXF or PDF. Includes a 3D fold preview.":
    "اختر هيكلًا، وأدخل المقاسات الداخلية أو التصنيعية أو الخارجية، واختر الكرتون، ثم صدّر SVG أو DXF أو PDF. يتضمن معاينة طي ثلاثية الأبعاد.",
  "Box size calculator": "حاسبة مقاس العلبة",
  "Check the flat blank size, board area per box, blanks per stock sheet and total board needed for a production quantity.":
    "احسب مقاس الفرخ المسطح، ومساحة الكرتون لكل علبة، وعدد الفرخات في الورقة، وإجمالي الكرتون اللازم لكمية الإنتاج.",
  "Open calculator": "افتح الحاسبة",
  "Packaging cost calculator": "حاسبة تكلفة التغليف",
  "Build a parts list for a run: structure and blank, press sheet and layout, quantity with overs, material and setup rates, then cost per pack.":
    "أنشئ قائمة أجزاء للدفعة: الهيكل والفرخ، وورقة الطباعة وتخطيطها، والكمية مع الفاقد، وأسعار الخامات والتجهيز، ثم تكلفة العلبة.",
  "Estimate a run": "قدّر دفعة",
  "Barcode generator": "مولّد الباركود",
  "EAN-13, UPC-A, ITF-14, Code 128, Code 39 and ITF with check digits, X-dimension, quiet zones and bearer bars. Export SVG, PDF or PNG.":
    "EAN-13 وUPC-A وITF-14 وCode 128 وCode 39 وITF مع أرقام التحقق وأبعاد X والمناطق الصامتة وأشرطة الحماية. صدّر SVG أو PDF أو PNG.",
  "Make a barcode": "أنشئ باركود",
  "QR code generator": "مولّد رمز QR",
  "Text, link, Wi-Fi, contact, email or phone payloads with error correction, module styles, colours, frames and logo support.":
    "محتوى نصي أو رابط أو Wi-Fi أو جهة اتصال أو بريد أو هاتف مع تصحيح الأخطاء وأنماط الوحدات والألوان والإطارات ودعم الشعارات.",
  "Make a QR code": "أنشئ رمز QR",
  "Packaging compliance & EPR check": "فحص امتثال التغليف وEPR",
  "Estimate UK packaging EPR fees by material weight and RAM rating, check the PPWR empty-space ratio and review the EU compliance timeline.":
    "قدّر رسوم EPR البريطانية لتغليف حسب وزن المادة وتصنيف RAM، وافحص نسبة الفراغ في PPWR، وراجع الجدول الزمني للامتثال الأوروبي.",
  "Run the checks": "شغّل الفحوص",
  "Packaging background maker": "صانع خلفيات التغليف",
  "Drop in a transparent product image, choose a backdrop and canvas format, then frame the product with a soft shadow and download a PNG.":
    "أضف صورة منتج شفافة، واختر خلفية ومقاس لوحة، ثم أبرز المنتج بظل ناعم ونزّل PNG.",
  "Open background maker": "افتح صانع الخلفيات",
  "Packaging mockup tool": "أداة ماكيت التغليف",
  "Fold any structure in 3D, switch board materials and backdrops, tune lighting and pose, spin the turntable and capture a 1200 px PNG.":
    "اطوِ أي هيكل ثلاثي الأبعاد، وبدّل خامات الكرتون والخلفيات، واضبط الإضاءة والوضعية، وأدر الطاولة الدوّارة والتقط PNG بدقة 1200 px.",
  "Open mockup tool": "افتح أداة الماكيت",
  "Dieline to 3D": "من قالب القص إلى 3D",
  "Import a DXF, SVG or CF2 drawing, map layers to cut and crease lines, review geometry checks and fold the blank in 3D.":
    "استورد رسمًا بصيغة DXF أو SVG أو CF2، واربط الطبقات بخطوط القص والتكسير، وراجع فحوص الهندسة، واطوِ الفرخ ثلاثي الأبعاد.",
  "Import a dieline": "استورد قالب قص",
  "Every tool shares the same parametric geometry engine and": "تتشارك كل الأدوات محرّك الهندسة البارامترية نفسه و",
  "structures, so a dieline from the generator always matches the calculator, the cost sheet and the Studio. No account needed — files stay on your machine.":
    "هيكلًا، لذا يطابق قالب القص من المولّد دائمًا الحاسبة وورقة التكلفة والاستوديو. بلا حساب — الملفات تبقى على جهازك.",
  Workspace: "مساحة العمل",
  "Put your artwork on the dieline": "ضع تصميمك على قالب القص",
  "The Studio wraps the engine in a full design workspace: artwork layers, print checks, a folded 3D preview, revisions, approvals, proofs and SKU batches.":
    "يغلّف الاستوديو المحرّك بمساحة تصميم كاملة: طبقات التصميم، وفحوص الطباعة، ومعاينة ثلاثية الأبعاد مطوية، والمراجعات، والموافقات، والبروفات، ودفعات SKU.",
  "Read the guides": "اقرأ الأدلة",

  "Create retail and logistics barcodes (EAN-13, UPC-A, ITF-14, Code 128, Code 39, ITF) and export true-scale SVG, PDF or PNG.":
    "أنشئ باركود التجزئة والخدمات اللوجستية (EAN-13 وUPC-A وITF-14 وCode 128 وCode 39 وITF) وصدّره بمقياسه الحقيقي بصيغة SVG أو PDF أو PNG.",
  "Six symbologies with real check-digit handling, quiet zones, bearer bars and bar-width reduction. Barcodes are generated in your browser at true millimetre scale.":
    "ستة أنظمة ترميز مع معالجة فعلية لرقم التحقق والمناطق الصامتة وأشرطة الحماية وتقليل عرض الأشرطة. تُنشأ الباركودات في متصفحك بمقياس millimetre الحقيقي.",
  "Import a DXF, SVG or CF2 dieline, map layers to cut and crease lines, and fold it into an interactive 3D preview in the browser.":
    "استورد قالب قص بصيغة DXF أو SVG أو CF2، واربط الطبقات بخطوط القص والتكسير، واطوِه إلى معاينة ثلاثية الأبعاد تفاعلية في المتصفح.",
  "Bring a die-cut file from any CAD tool. CreaseOS reads the layers, turns them into panels and folds, and lets you inspect the flat blank and fold it up in 3D — nothing leaves your browser.":
    "أحضر ملف قص من أي أداة CAD. يقرأ Foldline الطبقات ويحوّلها إلى أوجه وطيات، ويتيح فحص الفرخ المسطح وطيه ثلاثي الأبعاد — دون مغادرة متصفحك.",
  "Compose transparent product cut-outs on gradient backdrops at social and studio formats and download PNG.":
    "ركّب صور منتجات شفافة على خلفيات متدرجة بمقاسات التواصل والاستوديو ونزّل PNG.",
  "Drop in a transparent product cut-out, pick a gradient backdrop and a canvas format, then place the pack with a soft ground shadow. Everything renders in your browser and exports as PNG.":
    "أضف صورة منتج شفافة، واختر خلفية متدرجة ومقاس لوحة، ثم ضع العلبة بظل أرضي ناعم. كل شيء يُرسم في متصفحك ويُصدَّر بصيغة PNG.",
  "Estimate UK packaging EPR fees for 2026 to 2027, check PPWR empty-space limits and review the EU packaging compliance timeline.":
    "قدّر رسوم EPR البريطانية لتغليف من 2026 إلى 2027، وافحص حدود الفراغ في PPWR، وراجع الجدول الزمني لامتثال التغليف الأوروبي.",
  "Two calculations every packaging team needs for 2026–2027: UK EPR fees by material and RAM rating, and the PPWR empty-space ratio for sales, grouped, transport and e-commerce packaging. Everything runs locally in your browser.":
    "حسابان تحتاجهما كل فرق التغليف في 2026–2027: رسوم EPR البريطانية حسب المادة وتصنيف RAM، ونسبة الفراغ في PPWR لتغليف البيع والتجميع والنقل والتجارة الإلكترونية. كل شيء يعمل محليًا في متصفحك.",
  "Estimates only. Check the current PackUK and GOV.UK guidance for your organisation's registration, reporting and payment obligations, and the adopted EU implementing and delegated acts for final PPWR methods and thresholds.":
    "تقديرات فقط. راجع إرشادات PackUK وGOV.UK الحالية بشأن التسجيل والإبلاغ والدفع لمؤسستك، والأفعال التنفيذية والمفوضة الأوروبية المعتمدة للطرق والحدود النهائية لـ PPWR.",
  "Estimate stock, setup, press and tooling costs per packaging run with press sheet nesting and blanks-per-sheet analysis.":
    "قدّر تكاليف الخامات والتجهيز والطباعة والأدوات لكل دفعة تغليف مع تحليل تعشيق أوراق الطباعة وعدد الفرخات في الورقة.",
  "Lay blanks out on a press sheet, count the sheets for a run with spoilage, and roll up stock, setup, press and tooling into a cost per pack.":
    "وزّع الفرخات على ورقة الطباعة، واحسب الأوراق اللازمة للدفعة مع الفاقد، واجمع الخامات والتجهيز والطباعة والأدوات في تكلفة لكل علبة.",
  "Turn any structure into a lit 3D packaging mockup with studio backdrops, shadows, turntable and 1200 px PNG capture.":
    "حوّل أي هيكل إلى ماكيت تغليف ثلاثي الأبعاد مضاء بخلفيات استوديو وظلال وطاولة دوّارة والتقاط PNG بدقة 1200 px.",
  "Pick a structure and dimensions, then pose the folded pack in a real 3D scene. Choose a studio backdrop or your own photo, tune the light and ground shadow, drag to orbit and capture a square PNG.":
    "اختر هيكلًا ومقاسات، ثم ضع العلبة المطوية في مشهد ثلاثي الأبعاد حقيقي. اختر خلفية استوديو أو صورتك، واضبط الإضاءة والظل الأرضي، واسحب للدوران والتقط PNG مربعًا.",
  "Generate QR codes for links, text, Wi-Fi, contacts, email, phone numbers and GS1 Digital Links with logos, frames and vector exports.":
    "أنشئ رموز QR للروابط والنصوص وWi-Fi وجهات الاتصال والبريد وأرقام الهاتف وروابط GS1 Digital Link مع الشعارات والإطارات والتصدير المتجهي.",
  "Payload builders for links, text, Wi-Fi, vCards, email, phone numbers and validated GS1 Digital Link URIs with style controls, optional logo support and true-scale SVG, PDF and PNG exports.":
    "بنّاؤو محتوى للروابط والنصوص وWi-Fi وبطاقات vCard والبريد وأرقام الهاتف وروابط GS1 Digital Link المتحققة، مع تحكم بالأنماط ودعم اختياري للشعار وتصدير SVG وPDF وPNG بالمقياس الحقيقي.",

  // Generator / calculator clients and tools
  "Tool · Dieline generator": "أداة · مولّد قالب القص",
  "Cut = red solid · Crease = blue dashed · 1 unit = 1 mm":
    "القص = أحمر متصل · التكسير = أزرق متقطع · وحدة واحدة = 1 mm",
  "Loading generator…": "جارٍ تحميل المولّد…",
  "Tool · Box size calculator": "أداة · حاسبة مقاس العلبة",
  "How much board does this box need?": "كم كرتونًا تحتاج هذه العلبة؟",
  "Enter the box size and a stock sheet: get the flat blank size, board area per box, blanks per sheet and the board needed for your run. Starting point:":
    "أدخل مقاس العلبة وورقة الكرتون: احصل على مقاس الفرخ المسطح ومساحة الكرتون لكل علبة وعدد الفرخات في الورقة والكرتون اللازم لدفعتك. نقطة البداية:",
  "Loading calculator…": "جارٍ تحميل الحاسبة…",
  "SBS 300 gsm": "SBS 300 gsm",
  "SBS 350 gsm": "SBS 350 gsm",
  "FBB 400 gsm": "FBB 400 gsm",
  "Kraft 350 gsm": "Kraft 350 gsm",
  "SBS 250 gsm": "SBS 250 gsm",
  "SBS 400 gsm": "SBS 400 gsm",
  "FBB 350 gsm": "FBB 350 gsm",
  "FBB 450 gsm": "FBB 450 gsm",
  "CUB 400 gsm": "CUB 400 gsm",
  "CKB 350 gsm": "CKB 350 gsm",
  "Liquid board 315 gsm": "كرتون سوائل 315 غ/م²",
  "Cupstock 280 gsm": "كرتون أكواب 280 غ/م²",
  "Kraft 450 gsm": "Kraft 450 gsm",
  "Recycled 400 gsm": "كرتون معاد تدويره 400 gsm",
  "Metallized 350 gsm": "كرتون معدني 350 gsm",
  "C1S 350 gsm": "C1S 350 gsm",
  "C2S 300 gsm": "C2S 300 gsm",
  "F-flute (micro)": "F-flute (دقيق)",
  "F-flute kraft": "F-flute كرافت",
  "E-flute white": "E-flute أبيض",
  "E-flute kraft": "E-flute كرافت",
  "D-flute": "D-flute",
  "B-flute": "B-flute",
  "C-flute": "C-flute",
  "EB-flute": "EB-flute",
  "A-flute": "A-flute",
  "AB-flute": "AB-flute",
  "BC double wall": "BC جدار مزدوج",
  "Triple wall": "جدار ثلاثي",
  "Rigid board 1200 micron": "كرتون صلب 1200 ميكرون",
  "Rigid board 1500 micron": "كرتون صلب 1500 ميكرون",
  "Rigid board 2000 micron": "كرتون صلب 2000 ميكرون",
};

export default phrases;
