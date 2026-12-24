/**
 * Invented CreaseOS sample brands. Names, words and artwork are original to CreaseOS; addresses and links use the
 * reserved `.example` domain and barcodes use the GS1 restricted-circulation prefix 20, so nothing points at a real
 * company or product.
 */
import type { CategoryId } from "../engine/types";
import { TEXT_FONTS } from "../tools/layers";
import type { IllustrationId, LogoSpec, Palette, PatternId } from "./motifs";

/** Main-face composition. */
export type BrandLayout = "poster" | "badge" | "split";

export interface Brand {
  id: string;
  name: string;
  tagline: string;
  /** Industry in plain words, shown in the Studio picker. */
  industry: string;
  /** Writing direction of name and tagline. */
  dir: "ltr" | "rtl";
  palette: Palette;
  /** A TEXT_FONTS id (system fonts only). */
  font: string;
  /** Font for small print. */
  bodyFont: string;
  nameWeight: number;
  nameUppercase: boolean;
  /** Letter spacing of the name, in em. */
  nameTracking: number;
  logo: LogoSpec;
  /** Patterns used on side and top faces, in order of preference. */
  patterns: PatternId[];
  /** Illustrations used on the main face, in order of preference. */
  illustrations: IllustrationId[];
  layout: BrandLayout;
  /** A short line over the name, e.g. "Est. 2026". */
  eyebrow: string;
  /** Product line shown in the band on the main face. */
  product: string;
  /** Net quantity printed on the main face. */
  net: string;
  /** Back-panel copy. */
  description: string;
  smallPrint: string;
  /** Link encoded in the QR code on the back (a reserved .example address). */
  url: string;
  /** Five digits used in the brand's restricted-circulation GTINs. */
  gtinBase: string;
  /** Structure categories the brand suits. */
  categories: CategoryId[];
  /** Structures the brand is the first choice for. */
  structures: string[];
}

const FONT = {
  inter: TEXT_FONTS[0].id,
  georgia: TEXT_FONTS[1].id,
  courier: TEXT_FONTS[2].id,
  impact: TEXT_FONTS[3].id,
  trebuchet: TEXT_FONTS[4].id,
};

export const BRANDS: Brand[] = [
  {
    id: "kettlebird",
    name: "Kettlebird",
    tagline: "Small-batch coffee, roasted slow",
    industry: "Specialty coffee",
    dir: "ltr",
    palette: { base: "#1f3a34", ink: "#f4ead8", paper: "#f4ead8", accent: "#e07a3f", accent2: "#f2b84b", accent3: "#8fb9a8" },
    font: FONT.georgia,
    bodyFont: FONT.inter,
    nameWeight: 700,
    nameUppercase: false,
    nameTracking: 0.01,
    logo: { shape: "roundel", monogram: "K", glyph: "cup", ring: "KETTLEBIRD ROASTERS" },
    patterns: ["waves", "scallops", "dots"],
    illustrations: ["cup", "mountains", "sunburst"],
    layout: "poster",
    eyebrow: "Roasters · Est. 2026",
    product: "Guji highlands · medium roast",
    net: "250 g",
    description:
      "Washed beans from smallholder farms, roasted in small batches every Tuesday. Notes of apricot, black tea and brown sugar.",
    smallPrint: "Store cool and dry. Best within 8 weeks of roasting. Kettlebird Roasters, 4 Harbour Row, Example Bay.",
    url: "https://kettlebird.example/guji",
    gtinBase: "41107",
    categories: ["tuck", "mailer", "bag", "sleeve", "food", "carrier", "merchandise"],
    structures: ["paper-cup", "cup-sleeve", "cup-carrier", "fold-top-bag", "takeout-pail", "reverse-tuck-end", "stand-up-pouch", "bottle-wrap-label"],
  },
  {
    id: "dewlit",
    name: "Dewlit",
    tagline: "Daily serum for calm, bright skin",
    industry: "Skincare",
    dir: "ltr",
    palette: { base: "#f3e3dc", ink: "#3b2a35", paper: "#fff8f3", accent: "#c98f9e", accent2: "#d9a86c", accent3: "#8fb0c9" },
    font: FONT.inter,
    bodyFont: FONT.inter,
    nameWeight: 300,
    nameUppercase: true,
    nameTracking: 0.32,
    logo: { shape: "arch", monogram: "D", glyph: "droplet" },
    patterns: ["terrazzo", "dots", "waves"],
    illustrations: ["droplet", "blobs", "flower"],
    layout: "split",
    eyebrow: "Skin lab",
    product: "Niacinamide 5% · hyaluronic serum",
    net: "30 ml",
    description:
      "A light water serum with niacinamide and two weights of hyaluronic acid. Smooth two drops over clean skin, morning and night.",
    smallPrint: "For external use. Patch test before first use. Dewlit Skin Lab, 18 Linden Yard, Example City.",
    url: "https://dewlit.example/serum",
    gtinBase: "41213",
    categories: ["tuck", "rigid", "sleeve", "merchandise", "card"],
    structures: ["hexagon-carton", "octagon-carton", "tamper-evident-carton", "hang-tab-carton", "earring-card", "squeeze-tube", "lip-balm-label", "dropper-bottle-label"],
  },
  {
    id: "hearthwell",
    name: "Hearthwell",
    tagline: "Bread and pastry, baked before sunrise",
    industry: "Bakery",
    dir: "ltr",
    palette: { base: "#f6efe3", ink: "#5a2e1a", paper: "#fffaf2", accent: "#c4622d", accent2: "#e9b44c", accent3: "#7a8b4f" },
    font: FONT.georgia,
    bodyFont: FONT.georgia,
    nameWeight: 700,
    nameUppercase: false,
    nameTracking: 0,
    logo: { shape: "roundel", monogram: "H", glyph: "wheat", ring: "HEARTHWELL BAKEHOUSE" },
    patterns: ["checks", "leaves", "dots"],
    illustrations: ["wheat", "sunburst", "fruit"],
    layout: "badge",
    eyebrow: "Bakehouse",
    product: "Butter croissants · six pieces",
    net: "6 pcs",
    description:
      "Laminated by hand with cultured butter and rested for two days. Warm for four minutes in a hot oven for the best crumb.",
    smallPrint: "Contains wheat, milk and egg. Hearthwell Bakehouse, 7 Mill Lane, Example Town.",
    url: "https://hearthwell.example",
    gtinBase: "41334",
    categories: ["food", "bag", "tray", "display", "carrier"],
    structures: ["cake-box", "bakery-box", "pastry-box", "cookie-box", "donut-box", "paper-bag", "gable-box", "jar-labels", "square-jar-label"],
  },
  {
    id: "crust-comet",
    name: "Crust Comet",
    tagline: "Wood-fired pizza, out of this world",
    industry: "Pizza",
    dir: "ltr",
    palette: { base: "#d62828", ink: "#fff6e5", paper: "#fff6e5", accent: "#f77f00", accent2: "#fcbf49", accent3: "#2a9d8f" },
    font: FONT.impact,
    bodyFont: FONT.inter,
    nameWeight: 700,
    nameUppercase: true,
    nameTracking: 0.04,
    logo: { shape: "roundel", monogram: "CC", glyph: "flame", ring: "CRUST COMET PIZZA" },
    patterns: ["checks", "stars", "dots"],
    illustrations: ["pizza", "flame", "sunburst"],
    layout: "badge",
    eyebrow: "Wood-fired",
    product: "Hot from the oven · eat in 10 minutes",
    net: "33 cm",
    description:
      "Dough rested for 48 hours, San Marzano tomatoes and fior di latte, fired at 450 °C. Best eaten straight from the box.",
    smallPrint: "Recycle the box if it is clean. Crust Comet, 21 Orbit Street, Example City.",
    url: "https://crustcomet.example/menu",
    gtinBase: "41452",
    categories: ["food", "shipping", "bag"],
    structures: ["pizza-box", "sandwich-wedge", "food-boat", "food-tin-label"],
  },
  {
    id: "pulp-parade",
    name: "Pulp Parade",
    tagline: "Cold-pressed juice, nothing added",
    industry: "Cold-pressed juice",
    dir: "ltr",
    palette: { base: "#ffd23f", ink: "#1b4332", paper: "#fffbea", accent: "#ff6b35", accent2: "#ee4266", accent3: "#2fae7f" },
    font: FONT.trebuchet,
    bodyFont: FONT.trebuchet,
    nameWeight: 700,
    nameUppercase: false,
    nameTracking: -0.01,
    logo: { shape: "square", monogram: "PP", glyph: "citrus" },
    patterns: ["confetti", "dots", "waves"],
    illustrations: ["citrus", "fruit", "sunburst"],
    layout: "split",
    eyebrow: "Cold-pressed",
    product: "Orange · carrot · ginger",
    net: "1 L",
    description:
      "Pressed the slow way from whole fruit, then chilled straight away. No added sugar, water or preservatives. Shake well.",
    smallPrint: "Keep refrigerated. Drink within 3 days of opening. Pulp Parade, 2 Orchard Way, Example Vale.",
    url: "https://pulpparade.example",
    gtinBase: "41579",
    categories: ["food", "carrier", "bag", "tray", "display"],
    structures: ["gable-top-carton", "bottle-carrier", "basket-carrier", "produce-tray", "bottle-band", "can-sleeve", "handled-jug-label"],
  },
  {
    id: "leafloom",
    name: "Leafloom",
    tagline: "Whole-leaf tea from high gardens",
    industry: "Tea",
    dir: "ltr",
    palette: { base: "#e9f1e4", ink: "#1d3b2f", paper: "#fbfdf8", accent: "#4f772d", accent2: "#c9a227", accent3: "#e76f51" },
    font: FONT.georgia,
    bodyFont: FONT.inter,
    nameWeight: 400,
    nameUppercase: false,
    nameTracking: 0.02,
    logo: { shape: "hex", monogram: "L", glyph: "sprig" },
    patterns: ["leaves", "scallops", "stripes"],
    illustrations: ["sprig", "mountains", "cup"],
    layout: "poster",
    eyebrow: "Tea garden",
    product: "First-flush green · 20 sachets",
    net: "40 g",
    description:
      "Hand-picked first-flush leaves, steamed and rolled the day they are picked. Steep at 80 °C for two minutes.",
    smallPrint: "Store away from light and strong smells. Leafloom Tea, 9 Terrace Road, Example Hills.",
    url: "https://leafloom.example/green",
    gtinBase: "41681",
    categories: ["tuck", "food", "sleeve", "tray", "card"],
    structures: ["tea-sachet", "dispenser-carton", "tissue-box", "tri-sleeve", "square-sleeve"],
  },
  {
    id: "lanternmoth",
    name: "Lanternmoth",
    tagline: "Hand-poured candles for long evenings",
    industry: "Candles",
    dir: "ltr",
    palette: { base: "#1c1b2e", ink: "#f1e3c8", paper: "#f1e3c8", accent: "#6c5b7b", accent2: "#e8a33d", accent3: "#b5654a" },
    font: FONT.georgia,
    bodyFont: FONT.georgia,
    nameWeight: 400,
    nameUppercase: true,
    nameTracking: 0.18,
    logo: { shape: "arch", monogram: "LM", glyph: "flame" },
    patterns: ["stars", "scallops", "stripes"],
    illustrations: ["candle", "flame", "mountains"],
    layout: "poster",
    eyebrow: "Candle works",
    product: "Cedar, amber and smoke",
    net: "220 g",
    description:
      "Soy and coconut wax poured by hand into recycled glass, with a cotton wick. About 45 hours of slow, even burn.",
    smallPrint: "Never leave a burning candle. Trim the wick to 5 mm. Lanternmoth, 3 Wick Street, Example Town.",
    url: "https://lanternmoth.example",
    gtinBase: "41736",
    categories: ["rigid", "tuck", "tray", "sleeve", "merchandise"],
    structures: ["pillow-box", "rigid-lid", "rigid-collar-box", "drawer-box", "matchbox-ribbon", "round-tray", "candle-jar-wrap"],
  },
  {
    id: "mendlo",
    name: "Mendlo",
    tagline: "Everyday care, clearly explained",
    industry: "Pharmacy",
    dir: "ltr",
    palette: { base: "#ffffff", ink: "#0b3954", paper: "#ffffff", accent: "#1b9aaa", accent2: "#d8eef0", accent3: "#e63946" },
    font: FONT.inter,
    bodyFont: FONT.inter,
    nameWeight: 800,
    nameUppercase: false,
    nameTracking: -0.01,
    logo: { shape: "square", monogram: "M+" },
    patterns: ["stripes", "dots", "waves"],
    illustrations: ["capsule", "droplet", "sprig"],
    layout: "split",
    eyebrow: "Pharmacy",
    product: "Vitamin D3 · 1000 IU · 60 tablets",
    net: "60 tablets",
    description:
      "One tablet a day with food, or as advised by your pharmacist. Supports normal bones, teeth and immune function.",
    smallPrint: "Food supplement. Do not exceed the stated dose. Keep out of reach of children. Mendlo Pharmacy, Example City.",
    url: "https://mendlo.example/d3",
    gtinBase: "41848",
    categories: ["tuck", "card", "folder", "display"],
    structures: ["crash-lock-bottom", "snap-lock-bottom", "auto-lock-bottom", "blister-card", "seal-end", "vial-label"],
  },
  {
    id: "sunnyhop",
    name: "Sunnyhop",
    tagline: "Crunchy oat clusters with real fruit",
    industry: "Cereal & snacks",
    dir: "ltr",
    palette: { base: "#ff8c42", ink: "#3d1e6d", paper: "#fff4e0", accent: "#ef476f", accent2: "#ffd166", accent3: "#06a77d" },
    font: FONT.impact,
    bodyFont: FONT.trebuchet,
    nameWeight: 700,
    nameUppercase: true,
    nameTracking: 0.02,
    logo: { shape: "roundel", monogram: "S", glyph: "sunburst" },
    patterns: ["confetti", "dots", "stripes"],
    illustrations: ["sunburst", "fruit", "wheat"],
    layout: "poster",
    eyebrow: "Morning crunch",
    product: "Strawberry & oat clusters",
    net: "375 g",
    description:
      "Whole oats baked into crunchy clusters with freeze-dried strawberries and a little honey. Great with cold milk or yoghurt.",
    smallPrint: "Contains oats (gluten). Made in a factory that handles nuts. Sunnyhop Foods, Example Fields.",
    url: "https://sunnyhop.example",
    gtinBase: "41965",
    categories: ["tuck", "food", "display", "bag"],
    structures: ["straight-tuck-end", "popcorn-box", "full-tuck-end", "counter-display", "header-display", "shelf-ready-tray", "pillow-pack"],
  },
  {
    id: "selvane",
    name: "Selvane",
    tagline: "Eau de parfum, woods and night jasmine",
    industry: "Perfume",
    dir: "ltr",
    palette: { base: "#0e0e10", ink: "#e8d5b5", paper: "#f4ecdf", accent: "#b08d57", accent2: "#5c3d58", accent3: "#c9b7a3" },
    font: FONT.georgia,
    bodyFont: FONT.georgia,
    nameWeight: 400,
    nameUppercase: true,
    nameTracking: 0.4,
    logo: { shape: "diamond", monogram: "S" },
    patterns: ["waves", "stars", "scallops"],
    illustrations: ["flower", "sunburst", "blobs"],
    layout: "badge",
    eyebrow: "Parfums",
    product: "Nuit de jasmin · eau de parfum",
    net: "50 ml",
    description:
      "A warm floral built around night-blooming jasmine, cedar and a trace of smoked vanilla. Spray on pulse points.",
    smallPrint: "Flammable. Keep away from heat and flame. Selvane Parfums, 1 Atelier Court, Example City.",
    url: "https://selvane.example",
    gtinBase: "42017",
    categories: ["rigid", "tuck", "sleeve", "bag"],
    structures: ["perfume-carton", "rigid-shoulder-box", "rigid-setup-box", "boutique-bag", "magnetic-book-box", "perfume-atomizer-label"],
  },
  {
    id: "bunderbolt",
    name: "Bunderbolt",
    tagline: "Flame-grilled burgers, fast as lightning",
    industry: "Burgers & fast food",
    dir: "ltr",
    palette: { base: "#ffb703", ink: "#2b1a12", paper: "#fff8e1", accent: "#e85d04", accent2: "#d00000", accent3: "#6a994e" },
    font: FONT.impact,
    bodyFont: FONT.inter,
    nameWeight: 700,
    nameUppercase: true,
    nameTracking: 0.03,
    logo: { shape: "shield", monogram: "B", glyph: "burger" },
    patterns: ["stripes", "checks", "confetti"],
    illustrations: ["burger", "flame", "sunburst"],
    layout: "badge",
    eyebrow: "Flame-grilled",
    product: "Double patty · cheese · pickles",
    net: "1 burger",
    description:
      "Two flame-grilled beef patties, aged cheddar, house pickles and our secret sauce on a toasted potato bun.",
    smallPrint: "Contains wheat, milk, egg and mustard. Bunderbolt Burgers, 12 Volt Lane, Example City.",
    url: "https://bunderbolt.example",
    gtinBase: "42133",
    categories: ["food", "bag", "carrier", "merchandise"],
    structures: ["burger-clamshell", "fries-scoop", "takeaway-box", "wing-mailer", "flat-bag", "condiment-bottle-labels"],
  },
  {
    id: "wagglewood",
    name: "Wagglewood",
    tagline: "Honest food for happy dogs",
    industry: "Pet food",
    dir: "ltr",
    palette: { base: "#2f6fdf", ink: "#ffffff", paper: "#fff9ec", accent: "#ffbe0b", accent2: "#fb5607", accent3: "#8ac926" },
    font: FONT.trebuchet,
    bodyFont: FONT.trebuchet,
    nameWeight: 700,
    nameUppercase: false,
    nameTracking: 0,
    logo: { shape: "roundel", monogram: "W", glyph: "paw", ring: "WAGGLEWOOD" },
    patterns: ["dots", "confetti", "stripes"],
    illustrations: ["paw", "mountains", "sunburst"],
    layout: "poster",
    eyebrow: "Dog kitchen",
    product: "Chicken & sweet potato · grain free",
    net: "2 kg",
    description:
      "Complete dry food made with fresh chicken, sweet potato and peas. Small, crunchy pieces sized for every jaw.",
    smallPrint: "Feeding guide inside. Store in a cool dry place. Wagglewood Pet Co., 5 Kennel Road, Example Park.",
    url: "https://wagglewood.example",
    gtinBase: "42258",
    categories: ["shipping", "bag", "mailer", "carrier"],
    structures: ["shipping-box", "half-slotted-container", "one-piece-shipper", "wrap-around-blank", "mailer-box"],
  },
  {
    id: "dalla-nakhla",
    name: "دلّة ونخلة",
    tagline: "تمر فاخر وقهوة عربية بالهيل",
    industry: "Dates & Arabic coffee",
    dir: "rtl",
    palette: { base: "#4a2c2a", ink: "#f3e1c0", paper: "#f7ead2", accent: "#8a3b2a", accent2: "#c8963e", accent3: "#7a8f3a" },
    font: FONT.georgia,
    bodyFont: FONT.inter,
    nameWeight: 700,
    nameUppercase: false,
    nameTracking: 0,
    logo: { shape: "arch", monogram: "د", glyph: "palm" },
    patterns: ["stars", "scallops", "leaves"],
    illustrations: ["palm", "sunburst", "cup"],
    layout: "badge",
    eyebrow: "Dalla & Nakhla",
    product: "Khalas dates · cardamom qahwa",
    net: "500 g",
    description:
      "Soft Khalas dates from family farms, packed with a light-roast Arabic coffee blend spiced with green cardamom.",
    smallPrint: "Store in a cool, dry place. Dalla & Nakhla, Example Souq.",
    url: "https://dallanakhla.example",
    gtinBase: "42371",
    categories: ["rigid", "tray", "tuck", "sleeve", "folder"],
    structures: ["rigid-tray", "telescope-box", "two-piece-tray", "rigid-book-wrap", "slipcase", "octagon-tray", "hexagon-tray", "wine-labels", "hex-jar-label"],
  },
];

const BY_ID = new Map(BRANDS.map((b) => [b.id, b]));

export function getBrand(id: string): Brand | undefined {
  return BY_ID.get(id);
}
