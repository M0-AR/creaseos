/**
 * Packaging glossary for /glossary, sorted by English term. Every English string is
 * rendered through the app's exact phrase lookup, so each one has Arabic in
 * src/lib/i18n/ar-phrases-content.ts. Links are checked by the content test.
 */
import { INDUSTRIES } from "./industries";

export interface GlossaryTerm {
  /** Anchor on the glossary page. */
  id: string;
  term: string;
  definition: string;
  /** Structure ids (STRUCTURES). */
  structures?: string[];
  /** Other glossary term ids. */
  related?: string[];
  /** App pages, keys of GLOSSARY_PAGES or an industry guide path. */
  pages?: string[];
}

export const GLOSSARY_UI = {
  kicker: "Glossary",
  heading: "Packaging terms in plain words",
  intro:
    "Short definitions of the words printers, board makers and regulators use, with links to the structures and tools that use them.",
  letters: "Jump to a letter",
  structures: "Structures",
  related: "See also",
  pages: "Tools and guides",
  backToTop: "Back to top",
  industriesCta: "Packaging by industry",
} as const;

/** App pages a glossary term can point to. Labels already exist in the app's phrase files. */
export const GLOSSARY_PAGES: Record<string, string> = {
  "/dielines/": "Dieline library",
  "/tools/dieline-generator/": "Dieline generator",
  "/tools/box-size-calculator/": "Box size calculator",
  "/tools/packaging-cost-calculator/": "Packaging cost calculator",
  "/tools/barcode-generator/": "Barcode generator",
  "/tools/qr-code-generator/": "QR code generator",
  "/tools/packaging-compliance-check/": "Packaging compliance & EPR check",
  "/tools/dieline-to-3d/": "Dieline to 3D",
  "/studio/": "Studio",
};

/** Label for a page link: a fixed app page or an industry guide. */
export function glossaryPageLabel(href: string): string | undefined {
  if (GLOSSARY_PAGES[href]) return GLOSSARY_PAGES[href];
  const match = href.match(/^\/industries\/([^/]+)\/$/);
  return match ? INDUSTRIES.find((g) => g.id === match[1])?.name : undefined;
}

export const GLOSSARY: GlossaryTerm[] = [
  {
    id: "anti-tamper-device",
    term: "Anti-tamper device",
    definition:
      "A feature that shows whether a pack has been opened, such as a glued flap or a tear strip. EU prescription medicine packs must have one.",
    structures: ["tamper-evident-carton"],
    related: ["datamatrix"],
  },
  {
    id: "aqueous-coating",
    term: "Aqueous coating",
    definition: "A clear water-based coat put on during printing. It protects the print from scuffs and dries fast.",
    related: ["varnish"],
  },
  {
    id: "banderole",
    term: "Banderole",
    definition: "A paper band wrapped around a pack or product. It carries branding or holds parts together.",
    structures: ["belly-band", "paper-sleeve"],
    related: ["sleeve"],
  },
  {
    id: "blank",
    term: "Blank",
    definition: "The flat piece of board after die-cutting, before it is folded and glued.",
    related: ["dieline", "die-cutting"],
    pages: ["/tools/box-size-calculator/"],
  },
  {
    id: "bleed",
    term: "Bleed",
    definition:
      "Artwork that runs past the cut line, usually by 3 mm. If the cut moves a little, no white edge shows.",
    related: ["safe-zone", "dieline"],
    pages: ["/studio/"],
  },
  {
    id: "blister-card",
    term: "Blister card",
    definition: "A printed card with a clear plastic bubble sealed to its face. ECMA lists it in group F.",
    structures: ["blister-card"],
  },
  {
    id: "board-grain",
    term: "Board grain",
    definition:
      "The direction the fibres lie in the board. Board is stiffer along the grain, and creases across the grain fold more cleanly.",
    related: ["crease", "caliper"],
  },
  {
    id: "bct",
    term: "Box compression test (BCT)",
    definition:
      "The load a box can carry before it collapses. The McKee formula estimates it from the edge crush value, the board caliper and the box perimeter.",
    related: ["ect", "corrugated-board"],
  },
  {
    id: "braille",
    term: "Braille",
    definition:
      "Raised dots read by touch. EU medicine cartons show the product name in Braille; ISO 17351 sets the dot height at 0.20 mm.",
    structures: ["tamper-evident-carton"],
    pages: ["/industries/pharmacy-health/"],
  },
  {
    id: "caliper",
    term: "Caliper",
    definition:
      "The thickness of a board, in millimetres or microns. CreaseOS uses it to grow the panels so the folded box keeps its inside size.",
    related: ["inside-dimensions", "manufacturers-dimensions"],
    pages: ["/tools/dieline-generator/"],
  },
  {
    id: "cf2",
    term: "CF2",
    definition:
      "A plain-text file format for die makers and packaging CAD. It stores cut, crease and perforation lines with a code for each line type.",
    related: ["dxf"],
    pages: ["/tools/dieline-to-3d/"],
  },
  {
    id: "ckb",
    term: "CKB",
    definition: "Coated kraft back board: a white coated top for print and a brown kraft back.",
    related: ["kraft", "sbs"],
  },
  {
    id: "closure",
    term: "Closure",
    definition: "The way an end of a box closes: a tuck, a glued seal, a lock or a lid.",
    related: ["tuck-flap", "crash-lock-bottom", "seal-end"],
  },
  {
    id: "cmyk",
    term: "CMYK",
    definition: "Cyan, magenta, yellow and black: the four process inks most packs are printed with.",
    related: ["spot-colour", "icc-profile"],
  },
  {
    id: "corrugated-board",
    term: "Corrugated board",
    definition: "Board made of a wavy paper layer glued between flat paper liners. It is light and strong for shipping.",
    structures: ["shipping-box"],
    related: ["flute", "liner", "double-wall"],
  },
  {
    id: "crash-lock-bottom",
    term: "Crash-lock bottom",
    definition:
      "A bottom glued at two points in the factory that locks itself when the carton is opened. ECMA A60 and FEFCO 0711–0713 use it.",
    structures: ["crash-lock-bottom", "fefco-0711", "fefco-0713"],
  },
  {
    id: "crease",
    term: "Crease",
    definition:
      "A pressed line that lets board fold cleanly without cracking. CreaseOS draws creases as blue dashed lines.",
    related: ["crease-rule", "reverse-crease", "board-grain"],
  },
  {
    id: "crease-rule",
    term: "Crease rule",
    definition: "The blunt steel rule in a cutting die that presses a crease into the board.",
    related: ["cutting-die", "crease"],
  },
  {
    id: "cut-line",
    term: "Cut line",
    definition: "Where the knife cuts through the board. CreaseOS draws cut lines red and solid.",
    related: ["crease", "dieline"],
  },
  {
    id: "cutting-die",
    term: "Cutting die",
    definition: "A wooden board with steel rules set in it. On the press it cuts and creases many blanks at once.",
    related: ["die-cutting", "nick"],
  },
  {
    id: "datamatrix",
    term: "DataMatrix",
    definition:
      "A square 2D code. EU prescription medicines carry a GS1 DataMatrix with the product code, batch, expiry date and serial number.",
    related: ["gs1-digital-link", "gtin"],
    pages: ["/tools/barcode-generator/"],
  },
  {
    id: "debossing",
    term: "Debossing",
    definition: "Pressing a shape into the board so it sits below the surface.",
    related: ["embossing"],
  },
  {
    id: "die-cutting",
    term: "Die-cutting",
    definition: "Cutting and creasing blanks out of printed sheets with a cutting die.",
    related: ["cutting-die", "blank"],
  },
  {
    id: "dieline",
    term: "Dieline",
    definition:
      "The flat drawing of a pack at true size: cut lines, crease lines and other marks. Artwork is laid out on top of it.",
    related: ["cut-line", "crease", "bleed"],
    pages: ["/dielines/", "/tools/dieline-generator/"],
  },
  {
    id: "double-wall",
    term: "Double wall",
    definition: "Corrugated board with two flute layers and three liners, such as BC-flute. Used for heavy loads.",
    related: ["corrugated-board", "flute"],
  },
  {
    id: "dust-flap",
    term: "Dust flap",
    definition: "A small side flap at the end of a carton. It folds in under the tuck to close gaps and keep dust out.",
    structures: ["reverse-tuck-end"],
    related: ["tuck-flap"],
  },
  {
    id: "dxf",
    term: "DXF",
    definition: "A drawing exchange format read by most CAD tools and cutting tables. CreaseOS puts cuts and creases on separate layers.",
    related: ["cf2"],
    pages: ["/tools/dieline-generator/"],
  },
  {
    id: "e-flute",
    term: "E-flute",
    definition: "A thin corrugated flute, about 1.6 mm. It prints well and is the usual board for mailer boxes.",
    structures: ["mailer-box"],
    related: ["flute"],
  },
  {
    id: "ean-13",
    term: "EAN-13",
    definition:
      "The 13-digit retail barcode. At 100% size its narrowest bar is 0.330 mm wide, and it may print from 80% to 200%.",
    related: ["quiet-zone", "x-dimension", "gtin"],
    pages: ["/tools/barcode-generator/"],
  },
  {
    id: "ecma-code",
    term: "ECMA code",
    definition:
      "A code from the European Carton Makers Association catalogue that names a folding carton style, such as A20.20.03.01 for a reverse tuck end.",
    structures: ["reverse-tuck-end"],
    related: ["fefco-code"],
    pages: ["/dielines/"],
  },
  {
    id: "ect",
    term: "Edge crush test (ECT)",
    definition: "How much load a strip of corrugated board carries on its edge. It is used to estimate box strength.",
    related: ["bct"],
  },
  {
    id: "embossing",
    term: "Embossing",
    definition: "Raising a shape above the board surface with a pair of matched dies.",
    related: ["debossing", "foil-blocking"],
  },
  {
    id: "empty-space-ratio",
    term: "Empty space ratio",
    definition:
      "The share of a pack that holds no product. Under PPWR it must be 50% or less for e-commerce, grouped and transport packs from 1 Jan 2030.",
    related: ["ppwr"],
    pages: ["/tools/packaging-compliance-check/"],
  },
  {
    id: "epr",
    term: "EPR",
    definition:
      "Extended producer responsibility: brands pay a fee for the packaging they put on the market. In the UK the 2026–2027 fees depend on material and recyclability.",
    related: ["ppwr", "recyclability-grade"],
    pages: ["/tools/packaging-compliance-check/"],
  },
  {
    id: "euro-slot",
    term: "Euro slot",
    definition: "A hang hole shaped like a hat, about 32 × 10 mm, for retail pegs. Keep at least 12 mm of board above it.",
    structures: ["hang-tab-carton"],
  },
  {
    id: "fbb",
    term: "FBB",
    definition:
      "Folding boxboard: a middle layer of mechanical pulp between layers of chemical pulp. Light and stiff for its weight.",
    related: ["sbs"],
  },
  {
    id: "fefco-code",
    term: "FEFCO code",
    definition:
      "A four-digit code from the European corrugated industry catalogue, such as 0201 for a regular slotted case. The current edition is the 12th, from 2022.",
    structures: ["shipping-box"],
    related: ["ecma-code", "rsc"],
    pages: ["/dielines/"],
  },
  {
    id: "flute",
    term: "Flute",
    definition: "The wavy paper layer inside corrugated board. The flute size, such as F, E, B or C, sets thickness and strength.",
    related: ["corrugated-board", "e-flute"],
  },
  {
    id: "foil-blocking",
    term: "Foil blocking",
    definition: "Pressing metallic foil onto the board with a heated die. Also called hot foil stamping.",
    related: ["embossing", "spot-colour"],
  },
  {
    id: "food-contact-material",
    term: "Food-contact material",
    definition:
      "Any material meant to touch food. In the EU it must follow Regulation 1935/2004 and be made under good manufacturing practice.",
    related: ["pfas"],
    pages: ["/industries/food-bakery/"],
  },
  {
    id: "gable-top",
    term: "Gable top",
    definition: "A carton with a sloping roof and a sealed fin on top, used for milk and juice.",
    structures: ["gable-top-carton"],
    related: ["liquid-packaging-board"],
  },
  {
    id: "glue-flap",
    term: "Glue flap",
    definition: "The narrow strip glued to the last panel to close the carton body into a tube.",
    related: ["manufacturers-joint"],
  },
  {
    id: "greyboard",
    term: "Greyboard",
    definition: "Dense recycled board, 1.2–3 mm thick, used as the core of rigid boxes.",
    structures: ["rigid-setup-box"],
    related: ["rigid-box", "turn-in"],
  },
  {
    id: "gs1-digital-link",
    term: "GS1 Digital Link",
    definition:
      "A web address that carries GS1 keys such as the GTIN. One QR code can then be read at the till and by a phone.",
    related: ["gtin", "datamatrix"],
    pages: ["/tools/qr-code-generator/"],
  },
  {
    id: "gtin",
    term: "GTIN",
    definition: "Global Trade Item Number: the product number inside a retail barcode.",
    related: ["ean-13", "gs1-digital-link"],
    pages: ["/tools/barcode-generator/"],
  },
  {
    id: "icc-profile",
    term: "ICC profile",
    definition: "Data that describes how a printing condition reproduces colour, such as FOGRA39 for coated offset.",
    related: ["cmyk", "pdf-x-4"],
  },
  {
    id: "insert",
    term: "Insert",
    definition: "A separate piece that holds the product in place inside a pack. Make it about 0.5 mm smaller than the box inside.",
    structures: ["perfume-carton", "wine-carton"],
  },
  {
    id: "inside-dimensions",
    term: "Inside dimensions",
    definition: "The usable space inside a box: length, width and height. FEFCO and CreaseOS quote sizes this way.",
    related: ["manufacturers-dimensions", "outside-dimensions"],
    pages: ["/tools/dieline-generator/"],
  },
  {
    id: "iso-19593-1",
    term: "ISO 19593-1",
    definition:
      "The ISO standard that names processing steps in PDF files, such as Cutting, Creasing and Perforating, so machines can read the dieline layers.",
    related: ["dieline", "pdf-x-4"],
  },
  {
    id: "ista-6-amazon",
    term: "ISTA 6-Amazon",
    definition: "The test Amazon uses for parcels. Its over-boxing checks apply from 1 Aug 2026.",
    pages: ["/industries/ecommerce-shipping/"],
  },
  {
    id: "kiss-cut",
    term: "Kiss cut",
    definition: "A cut through the top layer only, so a label peels off its backing.",
    related: ["partial-cut"],
  },
  {
    id: "kraft",
    term: "Kraft",
    definition: "Strong brown paper or board made from unbleached pulp.",
    related: ["ckb"],
  },
  {
    id: "liner",
    term: "Liner",
    definition: "A flat paper face of corrugated board. White liners print brighter than kraft liners.",
    related: ["corrugated-board"],
  },
  {
    id: "liquid-packaging-board",
    term: "Liquid packaging board",
    definition: "Board coated with plastic on both sides so it can hold milk and juice.",
    structures: ["gable-top-carton"],
  },
  {
    id: "mailer-box",
    term: "Mailer box",
    definition: "A one-piece folding box with a tuck-in lid, made for postal shipping. FEFCO 0427.",
    structures: ["mailer-box", "ecommerce-mailer"],
  },
  {
    id: "manufacturers-dimensions",
    term: "Manufacturer's dimensions",
    definition: "The inside size plus one board caliper, measured to the middle of the board.",
    related: ["inside-dimensions", "outside-dimensions", "caliper"],
  },
  {
    id: "manufacturers-joint",
    term: "Manufacturer's joint",
    definition: "The glued seam where the glue flap meets the last panel of a carton or case.",
    related: ["glue-flap"],
  },
  {
    id: "mono-material",
    term: "Mono-material",
    definition: "A pack made from one material family, such as paper only. It is easier to recycle than mixed materials.",
    related: ["recyclability-grade"],
  },
  {
    id: "nesting",
    term: "Nesting",
    definition: "Placing many blanks on one press sheet so as little board as possible is wasted.",
    related: ["press-sheet"],
    pages: ["/tools/packaging-cost-calculator/"],
  },
  {
    id: "nick",
    term: "Nick",
    definition: "A tiny gap in a cut line that keeps the blank attached to the sheet until it is stripped out.",
    related: ["cutting-die"],
  },
  {
    id: "outside-dimensions",
    term: "Outside dimensions",
    definition: "The space the closed box takes on a shelf or pallet: the inside size plus the full board thickness on each side.",
    related: ["inside-dimensions", "manufacturers-dimensions"],
  },
  {
    id: "overprint",
    term: "Overprint",
    definition: "Printing one ink on top of another instead of leaving a gap in the colour below. Small black text usually overprints.",
    related: ["trapping"],
  },
  {
    id: "partial-cut",
    term: "Partial cut",
    definition: "A cut that goes only part of the way through the board. ISO 19593-1 calls it PartialCutting.",
    related: ["kiss-cut", "iso-19593-1"],
  },
  {
    id: "partition",
    term: "Partition",
    definition: "Slotted strips of board that slide together and divide a case into cells.",
    structures: ["partition-set"],
  },
  {
    id: "pdf-x-4",
    term: "PDF/X-4",
    definition: "A PDF standard for print files. It keeps transparency and the colour profile, and embeds all fonts.",
    related: ["icc-profile", "iso-19593-1"],
  },
  {
    id: "perforation",
    term: "Perforation",
    definition: "A line of short cuts with small gaps between them, so the board tears along the line.",
    structures: ["dispenser-carton", "shelf-ready-tear-tray"],
  },
  {
    id: "pfas",
    term: "PFAS",
    definition:
      "Per- and polyfluoroalkyl substances. From 12 Aug 2026 the EU limits them in food-contact packaging, for example 25 ppb for any single PFAS.",
    related: ["food-contact-material", "ppwr"],
  },
  {
    id: "pillow-box",
    term: "Pillow box",
    definition: "A small box closed by curved creases that bend the ends in. ECMA F70.",
    structures: ["pillow-box"],
  },
  {
    id: "ppwr",
    term: "PPWR",
    definition: "The EU Packaging and Packaging Waste Regulation, 2025/40. It applies from 12 Aug 2026, with more rules following up to 2030.",
    related: ["empty-space-ratio", "recyclability-grade", "pfas"],
    pages: ["/tools/packaging-compliance-check/"],
  },
  {
    id: "press-sheet",
    term: "Press sheet",
    definition: "The sheet of board a printer prints and cuts many blanks from.",
    related: ["nesting"],
    pages: ["/tools/packaging-cost-calculator/"],
  },
  {
    id: "quiet-zone",
    term: "Quiet zone",
    definition: "The clear space on each side of a barcode. An EAN-13 needs 11 modules on the left and 7 on the right.",
    related: ["ean-13"],
    pages: ["/tools/barcode-generator/"],
  },
  {
    id: "recyclability-grade",
    term: "Recyclability grade",
    definition: "The PPWR scale for how recyclable a pack is: A, B or C at 95%, 80% and 70%. Below C is banned in the EU from 2030.",
    related: ["ppwr", "mono-material"],
  },
  {
    id: "rsc",
    term: "Regular slotted container (RSC)",
    definition: "FEFCO 0201: a case whose flaps are all the same length; the outer flaps meet in the middle.",
    structures: ["shipping-box"],
  },
  {
    id: "reverse-crease",
    term: "Reverse crease",
    definition: "A crease pressed from the other side, so the board folds the opposite way.",
    related: ["crease"],
  },
  {
    id: "rte",
    term: "Reverse tuck end (RTE)",
    definition: "A carton whose top and bottom tucks close from opposite sides. ECMA A20.20.03.01.",
    structures: ["reverse-tuck-end"],
  },
  {
    id: "rigid-box",
    term: "Rigid box",
    definition: "A box made of greyboard pieces wrapped in printed paper. It does not fold flat. Also called a set-up box.",
    structures: ["rigid-setup-box", "rigid-book-wrap"],
  },
  {
    id: "safe-zone",
    term: "Safe zone",
    definition: "The area at least 3 mm inside the trim, where text and codes stay so the cut cannot touch them.",
    related: ["bleed"],
  },
  {
    id: "sbs",
    term: "SBS",
    definition: "Solid bleached sulphate: board made fully from bleached chemical pulp. White all the way through and smooth for fine print.",
    related: ["fbb"],
  },
  {
    id: "seal-end",
    term: "Seal end",
    definition: "A carton end closed with glue instead of tucks. Common on packing lines.",
    structures: ["seal-end"],
  },
  {
    id: "srp",
    term: "Shelf-ready packaging (SRP)",
    definition: "A case that opens into a display tray, often by tearing off a perforated front.",
    structures: ["shelf-ready-tear-tray"],
  },
  {
    id: "sleeve",
    term: "Sleeve",
    definition: "A tube of board that slides over a tray or a product.",
    structures: ["paper-sleeve", "slipcase"],
  },
  {
    id: "slit-lock",
    term: "Slit lock",
    definition: "Two short curved cuts on a tuck crease that catch the tuck and hold it closed.",
    related: ["tuck-flap"],
  },
  {
    id: "snap-lock-bottom",
    term: "Snap-lock bottom",
    definition: "A bottom closed by folding four flaps in order, without glue. Also called a 1-2-3 bottom. ECMA A55.",
    structures: ["snap-lock-bottom"],
  },
  {
    id: "spot-colour",
    term: "Spot colour",
    definition:
      "An ink mixed to one exact colour instead of built from CMYK. Spot colour names such as Cut and Crease also mark dieline layers.",
    related: ["cmyk"],
  },
  {
    id: "ste",
    term: "Straight tuck end (STE)",
    definition: "A carton whose top and bottom tucks both close from the same side. ECMA A20.20.03.03.",
    structures: ["straight-tuck-end"],
  },
  {
    id: "trapping",
    term: "Trapping",
    definition: "A slight overlap where two colours meet, so a small shift on press does not leave a white gap.",
    related: ["overprint"],
  },
  {
    id: "tuck-flap",
    term: "Tuck flap",
    definition: "The flap that slides inside the box to close an end.",
    related: ["dust-flap", "slit-lock"],
  },
  {
    id: "turn-in",
    term: "Turn-in",
    definition: "The edge of the wrap paper folded over the top of a rigid box wall, about 15 mm.",
    structures: ["rigid-setup-box"],
    related: ["greyboard"],
  },
  {
    id: "un-4g",
    term: "UN 4G",
    definition: "The UN code for fibreboard boxes for dangerous goods. The design is certified, so changing it can mean new tests.",
    structures: ["shipping-box"],
  },
  {
    id: "varnish",
    term: "Varnish",
    definition: "A clear coat for protection or effect. A spot varnish covers only chosen areas.",
    related: ["aqueous-coating"],
  },
  {
    id: "window-patch",
    term: "Window patch",
    definition: "A clear film glued behind a cut-out window. Keep the window at least 15 mm from folds and cuts.",
    structures: ["window-carton"],
  },
  {
    id: "x-dimension",
    term: "X-dimension",
    definition: "The width of the narrowest bar or module in a barcode. Every other size in the code is a multiple of it.",
    related: ["ean-13"],
    pages: ["/tools/barcode-generator/"],
  },
];

/** Compare glossary terms the way the page sorts them. */
export function compareTerms(a: string, b: string): number {
  return a.localeCompare(b, "en", { sensitivity: "base" });
}

/** First letter used for the letter index. */
export function termLetter(term: string): string {
  return term.charAt(0).toUpperCase();
}

/** Every English string on the glossary page, for the translation test. */
export function glossaryStrings(): string[] {
  const out: string[] = [...Object.values(GLOSSARY_UI), ...Object.values(GLOSSARY_PAGES)];
  for (const t of GLOSSARY) out.push(t.term, t.definition);
  return out;
}
