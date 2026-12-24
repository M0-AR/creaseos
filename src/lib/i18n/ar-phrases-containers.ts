// Arabic for the containers work (src/lib/engine/styles/containers.ts): structure names, blurbs, panel names,
// dimension labels and size presets. Units (ml, g, L, oz, mm) and codes stay in Latin, as in the other preset files.
// seal = لحام, label = ملصق, sleeve = غلاف, jar = برطمان, gusset = دخلة (as in ar-phrases-food).
/** Arabic for the containers work, keyed by the exact English string. */
export const AR_CONTAINERS: Record<string, string> = {
  // Structure names
  "Drink can sleeve": "غلاف علبة مشروبات",
  "Bottle wrap-around label": "ملصق ملتف للزجاجة",
  "Wine bottle labels": "ملصقات زجاجة النبيذ",
  "Jar label and lid label": "ملصق البرطمان وملصق الغطاء",
  "Squeeze tube": "أنبوب قابل للضغط",
  "Stand-up pouch": "كيس قائم",
  "Pillow pack flow wrap": "تغليف انسيابي على شكل وسادة",
  "Lip balm label": "ملصق مرطب الشفاه",
  "Candle jar wrap": "ملصق ملتف لبرطمان الشمعة",

  // Blurbs
  "Full-height shrink sleeve for an aluminium drink can, printed flat at the can's girth plus a solvent seam.":
    "غلاف حراري منكمش بكامل ارتفاع علبة المشروبات المعدنية، يُطبع مسطحًا بطول محيط العلبة مع درز لحام بالمذيب.",
  "Wrap-around label for glass beer and soda bottles, one girth long plus a glued overlap, on the straight body.":
    "ملصق ملتف لزجاجات البيرة والمشروبات الغازية، طوله محيط الزجاجة مع تراكب ملصوق، على الجزء المستقيم من جسمها.",
  "Front label and crescent neck label for a 750 ml wine bottle; the neck label is cut to fit the sloping shoulder.":
    "ملصق أمامي وملصق عنق هلالي لزجاجة نبيذ 750 ml؛ يُقص ملصق العنق ليطابق الكتف المائل.",
  "Wrap-around label for a glass food jar with a round label for the twist-off lid, for jams, honey and sauces.":
    "ملصق ملتف لبرطمان طعام زجاجي مع ملصق دائري لغطاء اللف، للمربى والعسل والصلصات.",
  "Print area of a laminate squeeze tube for creams and gels, with the side seam and the crimp seal at the end.":
    "مساحة الطباعة لأنبوب صفائحي قابل للضغط للكريمات والجل، مع الدرز الجانبي واللحام المضغوط في طرفه.",
  "Flexible stand-up pouch laid out flat: front and back webs with side and top seals, tear notches and a bottom gusset.":
    "كيس قائم مرن مفرود مسطحًا: وجهان أمامي وخلفي بلحامات جانبية وعلوية، وشقوق للفتح، ودخلة سفلية.",
  "Flow-wrap film for snack bars, biscuits and sachets: one sheet with a back fin seal and crimped end seals.":
    "غشاء تغليف انسيابي لألواح الوجبات الخفيفة والبسكويت والأكياس الصغيرة: ورقة واحدة بلحام زعنفي خلفي ولحامين مضغوطين عند الطرفين.",
  "Wrap-around label for lip balm tubes and other small cylinders such as glue sticks and roll-ons.":
    "ملصق ملتف لأنابيب مرطب الشفاه وغيرها من الأسطوانات الصغيرة مثل أصابع الغراء وعبوات الكرة الدوارة.",
  "Wrap-around label for a glass candle tumbler, sized from the jar's diameter with a glued overlap.":
    "ملصق ملتف لبرطمان شمعة زجاجي، يُحسب من قطر البرطمان مع تراكب ملصوق.",

  // Panel names
  "Wrap label": "ملصق ملتف",
  "Shrink sleeve": "غلاف حراري منكمش",
  "Glue overlap": "تراكب اللصق",
  "Front label": "الملصق الأمامي",
  "Neck label": "ملصق العنق",
  "Lid label": "ملصق الغطاء",
  "Tube body": "جسم الأنبوب",
  "Side seam": "الدرز الجانبي",
  "Crimp seal": "اللحام المضغوط",
  "Side seal": "لحام جانبي",
  "Top seal": "لحام علوي",
  "Bottom gusset front half": "النصف الأمامي للدخلة السفلية",
  "Bottom gusset back half": "النصف الخلفي للدخلة السفلية",
  "Front face": "الوجه الأمامي",
  "Back half": "النصف الخلفي",
  "Fin seal": "لحام زعنفي",
  "End seal": "لحام طرفي",

  // Dimension labels
  "Can diameter": "قطر العلبة المعدنية",
  "Can height": "ارتفاع العلبة المعدنية",
  "Label height": "ارتفاع الملصق",
  "Bottle height": "ارتفاع الزجاجة",
  "Front label height": "ارتفاع الملصق الأمامي",
  "Jar height": "ارتفاع البرطمان",
  "Tube diameter": "قطر الأنبوب",
  "Tube length": "طول الأنبوب",
  "Tube height": "ارتفاع الأنبوب",
  "Pouch width": "عرض الكيس",
  "Pouch height": "ارتفاع الكيس",
  "Pack width": "عرض العبوة",
  "Pack thickness": "سماكة العبوة",

  // Size presets and their notes
  "Can 330 ml": "علبة 330 ml",
  "Can 355 ml (12 oz)": "علبة 355 ml (12 oz)",
  "Can 500 ml": "علبة 500 ml",
  "Can 330 ml sleek": "علبة 330 ml رشيقة",
  "Can 250 ml slim": "علبة 250 ml نحيفة",
  "Standard can 66 × 115 mm": "علبة قياسية 66 × 115 mm",
  "US can 66 × 122 mm": "علبة أمريكية 66 × 122 mm",
  "Tall can 66 × 168 mm": "علبة طويلة 66 × 168 mm",
  "Sleek can 58 × 146 mm": "علبة رشيقة 58 × 146 mm",
  "Slim can 53 × 134 mm": "علبة نحيفة 53 × 134 mm",
  "Beer 330 ml long neck": "بيرة 330 ml بعنق طويل",
  "Beer 355 ml long neck": "بيرة 355 ml بعنق طويل",
  "Beer 500 ml": "بيرة 500 ml",
  "Soda 250 ml glass": "مشروب غازي 250 ml زجاج",
  "Wine 750 ml Bordeaux": "نبيذ 750 ml بوردو",
  "Wine 750 ml Burgundy": "نبيذ 750 ml برغندي",
  "Wine 375 ml half bottle": "نبيذ 375 ml نصف زجاجة",
  "Wine 1.5 L magnum": "نبيذ 1.5 L ماغنوم",
  "Jam jar 370 ml": "برطمان مربى 370 ml",
  "63 mm twist-off lid": "غطاء لف 63 mm",
  "Honey jar 250 g": "برطمان عسل 250 g",
  "Baby food 200 ml": "طعام أطفال 200 ml",
  "Pickle jar 720 ml": "برطمان مخلل 720 ml",
  "Sample tube 15 ml": "أنبوب عينة 15 ml",
  "Cream tube 50 ml": "أنبوب كريم 50 ml",
  "Cream tube 100 ml": "أنبوب كريم 100 ml",
  "Toothpaste 75 ml": "معجون أسنان 75 ml",
  "Gel tube 200 ml": "أنبوب جل 200 ml",
  "Pouch 100 g": "كيس 100 g",
  "Pouch 250 g": "كيس 250 g",
  "Pouch 500 g": "كيس 500 g",
  "Pouch 1 kg": "كيس 1 kg",
  "Coffee or snacks": "قهوة أو وجبات خفيفة",
  "Snack bar": "لوح وجبة خفيفة",
  "Candy bar": "لوح حلوى",
  "Biscuit pack": "عبوة بسكويت",
  "Chips bag 40 g": "كيس رقائق 40 g",
  "Lip balm 4.25 g": "مرطب شفاه 4.25 g",
  "Label 54 × 47.6 mm": "ملصق 54 × 47.6 mm",
  "Glue stick 8 g": "إصبع غراء 8 g",
  "Roll-on 10 ml": "عبوة كرة دوارة 10 ml",
  "Votive candle 80 g": "شمعة نذرية 80 g",
  "Candle 300 g": "شمعة 300 g",
  "Three-wick candle 500 g": "شمعة بثلاثة فتائل 500 g",

  // DM-CON-10 onwards: structure names
  "Perfume atomizer label": "ملصق زجاجة العطر البخاخة",
  "Dropper bottle label": "ملصق زجاجة القطارة",
  "Square jar label": "ملصق البرطمان المربع",
  "Hexagonal jar label": "ملصق البرطمان السداسي",
  "Food tin label": "ملصق علبة الطعام المعدنية",
  "Vial label": "ملصق القارورة",
  "Condiment bottle labels": "ملصقات عبوة الصلصة",
  "Handled jug label": "ملصق الجالون ذي المقبض",

  // DM-CON-10 onwards: blurbs
  "Front label for a heavy glass perfume spray bottle with flat faces, a gold collar and an overcap.":
    "ملصق أمامي لزجاجة عطر بخاخة من الزجاج الثقيل بوجوه مسطحة، مع طوق ذهبي وغطاء علوي.",
  "Wrap-around label for an amber glass dropper bottle for serums and oils, below the pipette cap.":
    "ملصق ملتف لزجاجة قطارة من الزجاج الكهرماني للأمصال والزيوت، أسفل غطاء الماصة.",
  "Wrap-around label for a square glass jar: it runs flat across the four faces and round the corners.":
    "ملصق ملتف لبرطمان زجاجي مربع: يمتد مسطحًا على الوجوه الأربعة ويلتف حول الزوايا.",
  "Wrap-around label for a six-sided glass jar for honey and preserves, one perimeter long plus an overlap.":
    "ملصق ملتف لبرطمان زجاجي سداسي الأوجه للعسل والمربيات، طوله محيط البرطمان مع تراكب.",
  "Full-height paper label for a steel food can, wrapped between the rolled seams at the top and bottom.":
    "ملصق ورقي بكامل ارتفاع علبة الطعام الفولاذية، يلتف بين الحافتين الملفوفتين في الأعلى والأسفل.",
  "Small wrap-around label for a crimp-sealed glass vial for injections and samples, in ISO 8362 sizes.":
    "ملصق ملتف صغير لقارورة زجاجية بختم معدني مكبوس للحقن والعينات، بمقاسات ISO 8362.",
  "Front and back labels for an oval plastic squeeze bottle with a flip cap, for ketchup, sauces and dressings.":
    "ملصقان أمامي وخلفي لعبوة بلاستيكية بيضاوية قابلة للضغط بغطاء قلاب، للكاتشب والصلصات والتتبيلات.",
  "Front label for a plastic jug with a carry handle, for milk, juice and water from 2 to 5 litres.":
    "ملصق أمامي لجالون بلاستيكي بمقبض حمل، للحليب والعصير والماء من 2 إلى 5 لترات.",

  // DM-CON-10 onwards: panel names and dimension labels ("Across flats" is in ar-phrases-shapes)
  "Back label": "الملصق الخلفي",
  "Bottle width": "عرض الزجاجة",
  "Jar width": "عرض البرطمان",
  "Vial diameter": "قطر القارورة",
  "Vial height": "ارتفاع القارورة",
  "Jug width": "عرض الجالون",
  "Jug height": "ارتفاع الجالون",

  // DM-CON-10 onwards: size presets and their notes
  "Travel spray 10 ml": "بخاخ سفر 10 ml",
  "Perfume 30 ml": "عطر 30 ml",
  "Perfume 50 ml": "عطر 50 ml",
  "Perfume 100 ml": "عطر 100 ml",
  "Dropper 10 ml": "قطارة 10 ml",
  "Dropper 30 ml": "قطارة 30 ml",
  "Dropper 50 ml": "قطارة 50 ml",
  "Dropper 100 ml": "قطارة 100 ml",
  "Square jar 212 ml": "برطمان مربع 212 ml",
  "Square jar 314 ml": "برطمان مربع 314 ml",
  "Square jar 500 ml": "برطمان مربع 500 ml",
  "Square jar 750 ml": "برطمان مربع 750 ml",
  "Hex jar 45 ml": "برطمان سداسي 45 ml",
  "Hex jar 190 ml": "برطمان سداسي 190 ml",
  "Hex jar 280 ml": "برطمان سداسي 280 ml",
  "Hex jar 380 ml": "برطمان سداسي 380 ml",
  "Food can 400 g": "علبة طعام 400 g",
  "US can 211 × 400": "علبة أمريكية 211 × 400",
  "US can 300 × 407": "علبة أمريكية 300 × 407",
  "US can 401 × 411": "علبة أمريكية 401 × 411",
  "US can 603 × 700": "علبة أمريكية 603 × 700",
  "No. 1 picnic, 68 × 102 mm": "رقم 1 (نزهة)، 68 × 102 mm",
  "76 × 113 mm": "76 × 113 mm",
  "No. 2½, 103 × 119 mm": "رقم 2½، 103 × 119 mm",
  "No. 10, 157 × 178 mm": "رقم 10، 157 × 178 mm",
  "Vial 2R": "قارورة 2R",
  "Vial 6R": "قارورة 6R",
  "Vial 10R": "قارورة 10R",
  "Vial 20R": "قارورة 20R",
  "Vial 50R": "قارورة 50R",
  "13 mm crimp seal": "ختم مكبوس 13 mm",
  "20 mm crimp seal": "ختم مكبوس 20 mm",
  "Squeeze bottle 250 ml": "عبوة ضغط 250 ml",
  "Squeeze bottle 500 ml": "عبوة ضغط 500 ml",
  "Squeeze bottle 750 ml": "عبوة ضغط 750 ml",
  "Squeeze bottle 1 L": "عبوة ضغط 1 L",
  "Half gallon 1.89 L": "نصف جالون 1.89 L",
  "Gallon 3.78 L": "جالون 3.78 L",
  "Jug 4 L": "جالون 4 L",
  "Jug 5 L": "جالون 5 L",
};
