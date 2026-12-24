/**
 * Industry guides for /industries. Every English string here is rendered through the
 * app's exact phrase lookup, so each one has Arabic in src/lib/i18n/ar-phrases-content.ts.
 * Structure and board ids must exist in STRUCTURES and BOARDS (see the content test).
 */

export interface IndustryPick {
  /** A structure id (STRUCTURES) or a board id (BOARDS). */
  id: string;
  use: string;
}

export interface IndustryRule {
  text: string;
  source: string;
}

export interface IndustryGuide {
  id: string;
  name: string;
  /** Page title. */
  title: string;
  summary: string;
  packs: string[];
  structures: IndustryPick[];
  measure: string[];
  boards: IndustryPick[];
  print: string[];
  rules: IndustryRule[];
}

/** Fixed words on the industry pages. */
export const INDUSTRY_UI = {
  kicker: "Industries",
  heading: "Packaging by industry",
  intro:
    "Eight short guides. Each one lists the packs a trade uses, the structures to start from, how to size them, which board to pick, print tips and the rules that apply in 2026–2027.",
  readGuide: "Read the guide",
  allIndustries: "All industries",
  packs: "What this industry packs and why",
  structures: "Structures to start from",
  measure: "Measure the product",
  boards: "Board choices",
  print: "Print and finish",
  rules: "Rules for 2026–2027",
  source: "Source",
  disclaimer: "A short summary, not legal advice. Check the named source before you print.",
  others: "Other industries",
  glossaryCta: "Look up a term in the glossary",
  generatorCta: "Open the generator",
  onThisPage: "On this page",
} as const;

const PPWR = "Regulation (EU) 2025/40 (PPWR)";
const PPWR_ART6 = "Regulation (EU) 2025/40 (PPWR), Art. 6";
const PPWR_ART10 = "Regulation (EU) 2025/40 (PPWR), Art. 10";
const PPWR_ART12 = "Regulation (EU) 2025/40 (PPWR), Art. 12";
const PPWR_ART24 = "Regulation (EU) 2025/40 (PPWR), Art. 24";
const GS1_LINEAR = "GS1 barcode size guidance (GS1 UK, GS1 Sweden)";
const GS1_2D = "GS1 Ambition 2027 and Sunrise 2027";
const UK_EPR = "GOV.UK packaging EPR fees 2026–2027 (25 Nov 2026)";
const FMD = "Delegated Regulation (EU) 2016/161 (FMD)";
const SFDA = "SFDA (Saudi Food and Drug Authority)";

const RULE_PPWR_APPLIES: IndustryRule = {
  text: "EU PPWR applies from 12 Aug 2026. Plan for recyclable board and keep the pack no bigger than it needs to be.",
  source: PPWR,
};
const RULE_EAN: IndustryRule = {
  text: "An EAN-13 barcode prints at 80–200% of its nominal size, with quiet zones of 11 modules on the left and 7 on the right, and never across a fold.",
  source: GS1_LINEAR,
};
const RULE_2D: IndustryRule = {
  text: "GS1 expects shop tills worldwide to read 2D codes by the end of 2027. Keep the linear barcode and add a 2D code within 50 mm of it.",
  source: GS1_2D,
};
const RULE_PFAS: IndustryRule = {
  text: "From 12 Aug 2026 the EU limits PFAS in food-contact packaging: 25 ppb for any single PFAS, 250 ppb for the sum and 50 ppm total fluorine.",
  source: PPWR,
};
const RULE_GRADE_C: IndustryRule = {
  text: "From 2030, packaging below recyclability grade C (70%) cannot be placed on the EU market.",
  source: PPWR_ART6,
};
const RULE_EMPTY_SPACE: IndustryRule = {
  text: "From 1 Jan 2030, e-commerce, grouped and transport packs in the EU may have at most 50% empty space. Filler counts as empty space.",
  source: PPWR_ART24,
};
const RULE_UK_EPR: IndustryRule = {
  text: "UK producers pay EPR fees on the weight of packaging. 2026–2027 is the first year the fee changes with the recyclability rating: green, amber or red.",
  source: UK_EPR,
};

export const INDUSTRIES: IndustryGuide[] = [
  {
    id: "cosmetics-skincare",
    name: "Cosmetics & skincare",
    title: "Cosmetics & skincare packaging",
    summary: "Cartons for bottles, jars and tubes that sell on a shelf and often travel in a parcel.",
    packs: [
      "Most creams, serums and lipsticks sit in a folding carton around a glass or plastic container. The carton carries the brand, the ingredient list and the barcode.",
      "Perfume uses a stiff carton or a rigid box with an insert that holds the bottle by the neck, so the glass does not move.",
      "Sets and gift editions use rigid boxes, pillow boxes and sleeves. Samples use small tuck cartons and hang-tab cartons.",
    ],
    structures: [
      { id: "reverse-tuck-end", use: "The default carton for a single bottle, jar or tube." },
      { id: "crash-lock-bottom", use: "Heavy glass jars: the glued bottom opens in one move and carries the weight." },
      { id: "perfume-carton", use: "Holds a perfume bottle by the neck with a built-in insert." },
      { id: "window-carton", use: "Shows the product colour through a film window." },
      { id: "hang-tab-carton", use: "Small items such as lip balm sold on a peg." },
      { id: "pillow-box", use: "Samples, minis and small gift sets." },
      { id: "rigid-setup-box", use: "Premium sets and launch boxes." },
      { id: "hexagon-carton", use: "A different shelf shape for a hero product." },
    ],
    measure: [
      "Measure the container at its widest point, including the cap and any pump. Write down width, depth and height.",
      "Add a small clearance on each side, then fold a plain sample to check the fit.",
      "If a leaflet folds around the bottle, add its thickness to the depth.",
      "For a neck insert, measure the neck diameter and the height from the base to the shoulder.",
      "Type the result as inside dimensions in the generator.",
    ],
    boards: [
      { id: "sbs-350", use: "White through and smooth; takes fine print and foil. The usual choice." },
      { id: "fbb-400", use: "Stiffer for its weight; good for larger cartons." },
      { id: "metallized-350", use: "A foil look without a separate foil step." },
      { id: "rigid-2000", use: "Greyboard core for rigid sets." },
    ],
    print: [
      "Keep small text, such as the ingredient list, at least 3 mm inside the trim and away from creases.",
      "Foil, embossing and spot varnish need their own layers in the file. Ask the printer which layer names they expect.",
      "Keep a window at least 15 mm from folds and cuts, and keep text 3 mm away from the window edge.",
    ],
    rules: [
      RULE_PPWR_APPLIES,
      RULE_EAN,
      RULE_2D,
      {
        text: "Packs sold in France carry the Triman logo and Info-tri sorting text.",
        source: "Citeo (France)",
      },
    ],
  },
  {
    id: "food-bakery",
    name: "Food & bakery",
    title: "Food & bakery packaging",
    summary: "Boxes and trays for cakes, pastries, take-away meals and snacks, where the board touches food.",
    packs: [
      "Bakeries use hinged-lid boxes and cake boxes that are stored flat and folded in seconds behind the counter. A window lets the customer see the cake.",
      "Take-away uses clamshells, scoops, pails and wedge packs that hold heat and grease for a short time.",
      "Packed biscuits and snacks sit in tuck cartons, and the outer case often opens into a shelf-ready tray.",
    ],
    structures: [
      { id: "cake-box", use: "Cakes and tarts; the lid sits high enough for decoration." },
      { id: "bakery-box", use: "Pastries and small cakes, folded by hand at the counter." },
      { id: "donut-box", use: "A low hinged box for donuts and buns." },
      { id: "burger-clamshell", use: "Burgers and hot sandwiches." },
      { id: "fries-scoop", use: "Fries and other dry hot snacks." },
      { id: "takeout-pail", use: "Noodles, rice and wet meals." },
      { id: "sandwich-wedge", use: "Cut sandwiches with a display face." },
      { id: "shelf-ready-tear-tray", use: "An outer case that tears open into a shelf tray." },
    ],
    measure: [
      "Measure the largest item you will pack, plus any paper cup, liner or base board under it.",
      "For cakes, measure the height to the top of the decoration, not the sponge.",
      "Leave room for fingers to lift the product out. A box that is too tight damages icing.",
      "For take-away, size the pack to one portion. Extra space lets food cool and slide.",
    ],
    boards: [
      { id: "kraft-350", use: "Natural brown look; strong and hides marks." },
      { id: "sbs-350", use: "Clean white for printed bakery brands." },
      { id: "e-flute-kraft", use: "Large cakes and stacked boxes that need more strength." },
      { id: "cupstock-280", use: "PE-coated board for wet and greasy food." },
    ],
    print: [
      "Use inks and coatings made for food packaging. Ask the printer for low-migration inks.",
      "Keep print off the inside surface that touches food unless the printer confirms it is safe for food contact.",
      "Recycled board can carry mineral oil, and some countries, such as France, set limits. Use fresh fibre or a barrier for direct contact.",
    ],
    rules: [
      RULE_PFAS,
      {
        text: "Food-contact materials must not pass harmful amounts of substances to food, and must be made under good manufacturing practice.",
        source: "Regulations (EC) 1935/2004 and 2023/2006",
      },
      { text: "Food sold in Saudi Arabia must have its label in Arabic.", source: SFDA },
      {
        text: "Harmonised EU sorting labels are expected from 12 Aug 2028 at the earliest. Leave a free area on a panel for them.",
        source: PPWR_ART12,
      },
    ],
  },
  {
    id: "coffee-tea",
    name: "Coffee & tea",
    title: "Coffee & tea packaging",
    summary: "Cartons, dispensers and cup accessories for beans, capsules, tea bags and drinks to go.",
    packs: [
      "Tea bags and capsules come in tuck cartons, often with a tear-off panel that turns the carton into a dispenser.",
      "Ground coffee and beans are sealed in a bag. A carton or band around it gives the shelf face.",
      "Cafés need cup sleeves, cup carriers and small gift boxes for beans and tea sets.",
    ],
    structures: [
      { id: "dispenser-carton", use: "Tea bags and capsules; the perforated panel opens a dispenser." },
      { id: "tea-sachet", use: "An envelope for a single tea bag." },
      { id: "straight-tuck-end", use: "Capsule and pod cartons." },
      { id: "cup-sleeve", use: "A heat sleeve for hot drinks." },
      { id: "paper-cup", use: "Branded paper cups." },
      { id: "cup-carrier", use: "Carries two or four cups." },
      { id: "matchbox-ribbon", use: "Tea gift sets in a drawer." },
      { id: "jar-sleeve", use: "A printed band around a coffee jar or tin." },
    ],
    measure: [
      "For dispensers, stack the tea bags or capsules the way they will sit and measure the stack.",
      "Measure a filled bag of coffee, not an empty one. Beans settle, so allow a little extra height.",
      "For cup sleeves, measure the top and bottom diameter of the cup and the height of the grip area.",
    ],
    boards: [
      { id: "fbb-350", use: "Light and stiff; good for dispenser cartons." },
      { id: "kraft-350", use: "A natural look for speciality coffee." },
      { id: "cupstock-280", use: "PE-coated board for cups." },
      { id: "recycled-400", use: "Low-cost outer cartons that do not touch the product." },
    ],
    print: [
      "Keep text and barcodes away from the perforated tear-off panel.",
      "Kraft board darkens colours. Print a white base under bright colours or choose a white board.",
      "Aroma passes through board. Seal the coffee in its own bag; the carton is the outer pack.",
    ],
    rules: [
      {
        text: "In the UK, paper and card packaging pays EPR fees per tonne. For 2026–2027 the large producer rate is £199 green, £215 amber and £258 red.",
        source: UK_EPR,
      },
      RULE_PFAS,
      {
        text: "Packs sold in Italy show a material code, such as PAP 20, PAP 21 or PAP 22.",
        source: "Italian Legislative Decree 116/2020",
      },
    ],
  },
  {
    id: "beverages",
    name: "Beverages",
    title: "Beverage packaging",
    summary: "Carriers, gable-top cartons and bottle boxes for milk, juice, water, wine and soft drinks.",
    packs: [
      "Milk and juice fill gable-top cartons made from liquid packaging board coated with plastic on both sides.",
      "Cans and bottles are grouped in carriers with handles, or in wrap-around cases, so a shopper can carry several.",
      "Wine and spirits use tall cartons with a neck insert, and bottle bags for gifts.",
      "Aseptic bricks are formed from a reel on the filling machine, not from a die-cut blank, so they are not in the library.",
    ],
    structures: [
      { id: "gable-top-carton", use: "Milk, juice and liquid food." },
      { id: "bottle-carrier", use: "Four or six bottles with a handle." },
      { id: "basket-carrier", use: "Bottles kept apart in cells, with a centre handle." },
      { id: "wrap-around-blank", use: "Shipping cases for cans and bottles." },
      { id: "partition-set", use: "Divides a case into cells so glass does not touch." },
      { id: "wine-carton", use: "A single wine bottle with a neck insert." },
      { id: "wine-bag", use: "A gift bag for one bottle." },
      { id: "shelf-ready-tear-tray", use: "Retail cases that open into a shelf tray." },
    ],
    measure: [
      "Measure the bottle diameter at its widest point and the full height with the cap.",
      "For carriers, measure the group: bottles side by side, plus wall and divider thickness.",
      "For gable-tops, the filling machine sets the cross-section. A common one is 70 × 70 mm; the height follows the volume plus headspace.",
      "A 750 ml wine bottle fits a carton of about 82 × 82 × 333 mm inside.",
    ],
    boards: [
      { id: "lpb-315", use: "Liquid packaging board for gable-tops." },
      { id: "kraft-450", use: "Strong carriers that take the weight of glass." },
      { id: "e-flute-kraft", use: "Wine cartons and gift packs." },
      { id: "b-flute", use: "Shipping cases." },
    ],
    print: [
      "Carriers get wet in fridges. Ask for a wet-strength or coated board.",
      "Keep the barcode on a flat side panel, not across the handle or a fold.",
      "Gable-top roofs and fins fold and seal. Keep important artwork below the top crease.",
    ],
    rules: [
      RULE_PPWR_APPLIES,
      RULE_EMPTY_SPACE,
      RULE_GRADE_C,
      RULE_2D,
    ],
  },
  {
    id: "ecommerce-shipping",
    name: "E-commerce & shipping",
    title: "E-commerce & shipping packaging",
    summary: "Mailers and corrugated cases that survive a parcel network and open well at the door.",
    packs: [
      "Online brands use the mailer box: one piece of corrugated board, no tape needed, printed inside and out.",
      "Warehouses ship in slotted cases and crash-lock cases that are quick to set up at a packing bench.",
      "Pads, partitions and end caps hold the product, so the case can stay close to the product size.",
    ],
    structures: [
      { id: "mailer-box", use: "The standard printed mailer." },
      { id: "ecommerce-mailer", use: "A lighter mailer for small products." },
      { id: "shipping-box", use: "The regular slotted case for general shipping." },
      { id: "fefco-0711", use: "Crash-lock bottom with flap top; fast to set up at a bench." },
      { id: "fefco-0409", use: "Wraps flat items such as books and frames." },
      { id: "wrap-around-blank", use: "Cases packed by machine." },
      { id: "partition-set", use: "Cells for bottles and jars." },
      { id: "end-cap", use: "Protects the ends of long products." },
    ],
    measure: [
      "Measure the product, then add the inner pack or protection you will use.",
      "Choose the smallest case that fits. Less empty space means less filler, lower postage and fewer damages.",
      "Thick board takes up space. CreaseOS works in inside dimensions, so the product fits whichever board you pick.",
      "Check the case against the carrier's size limits and leave room for the shipping label.",
    ],
    boards: [
      { id: "e-flute-kraft", use: "Mailers up to a few kilograms." },
      { id: "e-flute-white", use: "Mailers with a bright printed outside." },
      { id: "b-flute", use: "General shipping cases." },
      { id: "bc-flute", use: "Heavy or fragile goods." },
    ],
    print: [
      "Printing inside the mailer is a low-cost way to make opening feel special.",
      "Leave a clear flat area for the shipping label, away from flaps and tape.",
      "Flute lines can show through solid colour on corrugated board. Prefer line art and open designs, or use a coated white liner.",
    ],
    rules: [
      RULE_EMPTY_SPACE,
      {
        text: "Amazon uses ISTA 6-Amazon testing; its over-boxing checks apply from 1 Aug 2026.",
        source: "Amazon packaging guidance (secondary source)",
      },
      RULE_UK_EPR,
      {
        text: "Boxes for dangerous goods (UN 4G) are certified designs. Changing the dieline can mean new tests.",
        source: "49 CFR 178.516",
      },
    ],
  },
  {
    id: "gift-luxury",
    name: "Gift & luxury",
    title: "Gift & luxury packaging",
    summary: "Rigid boxes, drawers, sleeves and bags for gifts, jewellery, watches and premium launches.",
    packs: [
      "Rigid boxes are made from thick greyboard wrapped in printed paper. They do not fold flat, so they feel solid and people keep them.",
      "The main rigid styles are lid-and-base boxes, magnetic book boxes and drawer boxes.",
      "Folding options, such as pillow boxes, sleeves and boutique bags, give a similar look at lower cost and ship flat.",
    ],
    structures: [
      { id: "rigid-setup-box", use: "Lid and base, with separate core and wrap files." },
      { id: "rigid-book-wrap", use: "A book-style box with a magnetic flap." },
      { id: "rigid-shoulder-box", use: "A neck shows between the lid and the base." },
      { id: "matchbox-ribbon", use: "A drawer with a ribbon pull." },
      { id: "slipcase", use: "An open-ended sleeve for books and sets." },
      { id: "pillow-box", use: "Small gifts and favours." },
      { id: "boutique-bag", use: "A carry bag for the shop." },
      { id: "drawer-box", use: "A folding drawer that ships flat." },
    ],
    measure: [
      "Measure the product or its tray, then add clearance: about 2–3 mm for jewellery, 3–6 mm for gifts and 5–8 mm for electronics.",
      "For a lid that slides over the base, make the lid inside about 1.5 mm larger than the base outside.",
      "Cut inserts about 0.5 mm smaller than the box inside so they drop in.",
      "Rigid wraps turn in over the top edge by about 15 mm and need 3 mm bleed.",
    ],
    boards: [
      { id: "rigid-2000", use: "2 mm greyboard, the usual rigid core." },
      { id: "rigid-1500", use: "Smaller rigid boxes." },
      { id: "fbb-450", use: "Stiff folding board for premium cartons." },
      { id: "metallized-350", use: "A metallic look for folding gift boxes." },
    ],
    print: [
      "Wrap paper of 120–150 gsm folds cleanly around greyboard corners.",
      "Foil, embossing and soft-touch lamination are common. Keep foil away from the turn-in folds, where it can crack.",
      "Magnets sit in pockets in the core. Mark their position so the wrap artwork lines up.",
    ],
    rules: [
      {
        text: "PPWR asks for packaging to be kept to the minimum weight and volume needed. Plan rigid boxes so they are not much bigger than the product.",
        source: PPWR_ART10,
      },
      RULE_GRADE_C,
      {
        text: "FSC or PEFC logos must show the licence code of the certified supplier.",
        source: "FSC and PEFC labelling rules",
      },
    ],
  },
  {
    id: "pharmacy-health",
    name: "Pharmacy & health",
    title: "Pharmacy & health packaging",
    summary: "Medicine cartons with Braille, a 2D code and tamper evidence, plus packs for supplements and health products.",
    packs: [
      "Medicines ship in small tuck or crash-lock cartons that hold a blister strip or a bottle and a folded leaflet.",
      "In the EU, the carton carries Braille, a unique code and a seal that shows if it was opened.",
      "Supplements and health products use the same cartons, and blister cards for retail pegs.",
    ],
    structures: [
      { id: "tamper-evident-carton", use: "Tear-open ends show if the pack was opened." },
      { id: "reverse-tuck-end", use: "The standard medicine carton." },
      { id: "crash-lock-bottom", use: "Bottles and heavier packs; fast on a packing line." },
      { id: "straight-tuck-end", use: "Cartons filled from one side." },
      { id: "snap-lock-bottom", use: "Hand-filled packs without a glued bottom." },
      { id: "blister-card", use: "Items sealed under a clear blister." },
      { id: "seal-end", use: "Glued ends for machine filling." },
    ],
    measure: [
      "Measure the blister strip or bottle together with the folded leaflet.",
      "Leave room for the leaflet to slide in without being crushed.",
      "Check that the Braille panel is long enough: each character needs about 6 mm.",
      "Keep the Braille, the DataMatrix and its readable text clear of creases and glue flaps.",
    ],
    boards: [
      { id: "sbs-300", use: "Small medicine cartons." },
      { id: "sbs-350", use: "Larger cartons and bottles." },
      { id: "fbb-350", use: "Light, stiff board for fast packing lines." },
      { id: "sbs-250", use: "Very small cartons." },
    ],
    print: [
      "Braille is embossed during die-cutting. Do not put dense solids or varnish under it.",
      "Keep the DataMatrix on a flat panel with a clear quiet zone, next to its human-readable data.",
      "Close both ends with a glued flap or a tear strip that breaks on opening.",
    ],
    rules: [
      {
        text: "EU medicine cartons show the product name in Braille. ISO 17351 sets the dot height at 0.20 mm.",
        source: "Directive 2001/83/EC, Art. 56a; ISO 17351",
      },
      {
        text: "EU prescription medicines carry a GS1 DataMatrix with human-readable data, and an anti-tamper device.",
        source: FMD,
      },
      { text: "Italy moves to the EU unique identifier on 9 Feb 2027.", source: FMD },
      {
        text: "The new EU pharmaceutical law (Regulation 2026/2648 and Directive 2026/2649) entered into force on 23 Dec 2026. Most of it applies about two years later.",
        source: "European Medicines Agency",
      },
      {
        text: "In the US, DSCSA requires a 2D DataMatrix. The small dispenser exemption runs to 27 Nov 2027.",
        source: "US FDA (DSCSA)",
      },
      {
        text: "In Saudi Arabia, the medicine leaflet is in English and Arabic.",
        source: "SFDA (secondary source)",
      },
    ],
  },
  {
    id: "candles-home",
    name: "Candles & home",
    title: "Candles & home packaging",
    summary: "Boxes for candles, diffusers, tissues and household goods, often in glass and often shipped.",
    packs: [
      "Candles in glass jars need a box that stops the jar from moving and protects the lid.",
      "Diffusers and room sprays use tall cartons with an insert, like perfume.",
      "Household goods use dispenser cartons, tissue boxes and shelf-ready trays.",
    ],
    structures: [
      { id: "two-piece-mailer", use: "A candle gift box with a lid and a base." },
      { id: "rigid-lid", use: "A premium candle box." },
      { id: "jar-sleeve", use: "A printed band around the jar." },
      { id: "hexagon-carton", use: "A shaped carton for pillar candles." },
      { id: "crash-lock-bottom", use: "Heavy jars." },
      { id: "perfume-carton", use: "Reed diffuser bottles with a neck insert." },
      { id: "tissue-box", use: "Tissues with a dispenser opening." },
      { id: "partition-set", use: "Ships several jars without contact." },
    ],
    measure: [
      "Measure the jar with its lid on. Jars vary, so measure several and use the largest.",
      "For shipping, add an insert or partition and size the outer case around it.",
      "For pillar candles, measure the diameter and height. A hexagon or octagon carton fits a round shape with less empty space.",
    ],
    boards: [
      { id: "kraft-450", use: "A natural look and the strength for jars." },
      { id: "fbb-400", use: "Printed retail candle boxes." },
      { id: "recycled-400", use: "Household cartons." },
      { id: "rigid-1500", use: "Premium candle boxes." },
    ],
    print: [
      "Wax and fragrance oil can stain board. Use a coated board or a varnish on the inside.",
      "Keep warning text and the barcode on a flat panel.",
      "Matt kraft with one spot colour suits many home brands and keeps print cost low.",
    ],
    rules: [
      RULE_PPWR_APPLIES,
      {
        text: "If you ship to customers, the shipping box falls under the EU 50% empty-space limit from 1 Jan 2030.",
        source: PPWR_ART24,
      },
      RULE_UK_EPR,
      RULE_EAN,
    ],
  },
];

export function getIndustry(id: string): IndustryGuide | undefined {
  return INDUSTRIES.find((guide) => guide.id === id);
}

/** Every English string on the industry pages, for the translation test. */
export function industryStrings(): string[] {
  const out: string[] = [...Object.values(INDUSTRY_UI)];
  for (const g of INDUSTRIES) {
    out.push(g.name, g.title, g.summary, ...g.packs, ...g.measure, ...g.print);
    for (const p of [...g.structures, ...g.boards]) out.push(p.use);
    for (const r of g.rules) out.push(r.text, r.source);
  }
  return out;
}
