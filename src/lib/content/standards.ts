/**
 * The /standards page: FEFCO, ECMA, North American names, rigid boxes, displays, sizes and pallets, transit tests,
 * pharma and line types. Facts come from the CreaseOS research notes of 24 December 2026; each names its source.
 * Every English string has Arabic in src/lib/i18n/ar-phrases-pages.ts (see the pages test).
 */
import { STRUCTURES } from "../engine";
import type { StructureDef } from "../engine";

/** How firm a fact is, from the research notes: an official text, a secondary source, or not yet checked. */
export type SourceKind = "official" | "secondary" | "unverified";

export interface StandardFact {
  text: string;
  source: string;
  kind?: SourceKind;
}

export interface StandardRow {
  /** A code or short name, shown as written (Latin) unless `word` is set. */
  code: string;
  /** The code is a plain word that gets translated. */
  word?: boolean;
  text: string;
  /** A related code, shown as written. */
  ref?: string;
  /** Link every structure whose code starts with this (e.g. "FEFCO 02", "ECMA A"). */
  match?: string;
  /** Link these structures. */
  ids?: string[];
}

export interface StandardTable {
  title: string;
  rows: StandardRow[];
}

export interface StandardSection {
  id: string;
  title: string;
  summary: string;
  tables: StandardTable[];
  facts: StandardFact[];
  /** CreaseOS structures to start from. */
  ids: string[];
}

export const STANDARDS_UI = {
  navLabel: "Packaging standards",
  kicker: "Standards",
  heading: "Packaging standards",
  intro:
    "The codes and rules behind a dieline: FEFCO and ECMA styles, the US names, rigid boxes, displays, pallets, transit tests, pharma packs and line types. Short notes with the source named.",
  checked: "Checked 24 December 2026",
  onThisPage: "On this page",
  source: "Source",
  startFrom: "Structures to start from",
  noneYet: "Not in CreaseOS yet",
  official: "Official source",
  secondary: "Secondary source",
  unverified: "Not yet verified",
  disclaimer: "A short summary, not legal advice. Check the named source before you print.",
  generatorCta: "Open the generator",
  glossaryCta: "Look up a term in the glossary",
} as const;

const FEFCO = "FEFCO Code, 12th edition (2022)";
const FEFCO_TEXT = "FEFCO/ESBO code text";
const ECMA = "ECMA code catalogue (2009)";
const NOTES_CORRUGATED = "CreaseOS research notes: industrial corrugated (24 Dec 2026)";
const NOTES_TOOLS = "CreaseOS research notes: tools and line types (24 Dec 2026)";
const RIGID_SRC = "Rigid box supplier guides (onocustomboxes.com, 2025–2026)";
const FMD = "Delegated Regulation (EU) 2016/161 (FMD)";

export const STANDARDS: StandardSection[] = [
  {
    id: "fefco",
    title: "FEFCO codes for corrugated boxes",
    summary:
      "The European code list for corrugated and solid board boxes. A four-digit code names a style; the size is yours.",
    tables: [
      {
        title: "The nine series",
        rows: [
          { code: "01", text: "Rolls and sheets", match: "FEFCO 01" },
          { code: "02", text: "Slotted boxes, one piece with flaps top and bottom (about 37 styles)", match: "FEFCO 02" },
          { code: "03", text: "Telescope boxes: a lid over a base (about 25 styles)", match: "FEFCO 03" },
          { code: "04", text: "Folders and trays, including the 0427 mailer (about 86 styles)", match: "FEFCO 04" },
          { code: "05", text: "Slide boxes: a tray in a sleeve (0501–0503)", match: "FEFCO 05" },
          { code: "06", text: "Rigid boxes made of separate pieces, such as the bliss box", match: "FEFCO 06" },
          { code: "07", text: "Ready-glued boxes, such as crash-lock bottoms (about 42 styles)", match: "FEFCO 07" },
          { code: "08", text: "Retail and e-commerce: displays and shelf-ready trays (new in 2022, about 50 styles)", match: "FEFCO 08" },
          { code: "09", text: "Inside parts: pads, liners, partitions and fitments", match: "FEFCO 09" },
        ],
      },
    ],
    facts: [
      { text: "The 12th edition (2022) is current. In 2025 ISO was asked to adopt it.", source: FEFCO },
      { text: "A variant adds a suffix, such as 0201.2. -G marks a glued joint and -S a stitched one.", source: FEFCO },
      {
        text: "Sizes are inside length × width × height, measured from crease centre to crease centre with the board thickness in mind.",
        source: "TIS (tis-gdv.de)",
      },
      {
        text: "The code book draws styles but gives them no names. Names such as RSC come from CAD software and trade use.",
        source: FEFCO,
      },
      {
        text: "Drawings mark lines with short codes, for example PL for perforation, TP for tear perforation and FD for flute direction.",
        source: FEFCO_TEXT,
      },
    ],
    ids: [],
  },
  {
    id: "ecma",
    title: "ECMA codes for folding cartons",
    summary:
      "The European code list for cartonboard folding cartons. A group A code reads: A, bottom closure, top closure, then the panels that carry the bottom and top flaps.",
    tables: [
      {
        title: "Groups",
        rows: [
          { code: "A", text: "Rectangular cartons with a long glued seam", match: "ECMA A" },
          { code: "B", text: "Trays without a long seam: B10–B32 folded or self-erecting, B40–B49 glued at the corners", match: "ECMA B" },
          { code: "C", text: "Non-rectangular cartons with a long seam, such as hexagons and pyramids", match: "ECMA C" },
          { code: "D", text: "Non-rectangular cartons without a long seam, such as triangles", match: "ECMA D" },
          { code: "E", text: "Made for one product: wrap-around bottle carriers (E22.22), sleeves and bands (E30, E31)", match: "ECMA E" },
          { code: "F", text: "Specials: pillow packs (F70.01.00.00), blister cards (F80), crash-lock at both ends (F10.42)", match: "ECMA F" },
          { code: "X", text: "Add-ons", match: "ECMA X" },
        ],
      },
      {
        title: "Closure numbers",
        rows: [
          { code: "01", text: "Open, no closure" },
          { code: "10", text: "Full overlap" },
          { code: "11", text: "Reduced flaps plus one full flap" },
          { code: "12", text: "Four reduced flaps" },
          { code: "15", text: "Full overlap with an extended back" },
          { code: "20", text: "Tuck" },
          { code: "21", text: "Tuck with an extended back for hanging" },
          { code: "30", text: "Tuck with inner locking tabs" },
          { code: "40 / 41", text: "Wing flaps, without or with dust flaps" },
          { code: "45", text: "Sieve-proof" },
          { code: "50", text: "Gripper lock" },
          { code: "55", text: "Snap lock (1-2-3)" },
          { code: "60", text: "Auto bottom glued at two points (crash-lock)" },
          { code: "61", text: "Auto bottom with a cover flap" },
          { code: "70", text: "Sealed" },
          { code: "75", text: "Gable with tuck" },
          { code: "80 / 81", text: "Hollow wall" },
          { code: "82", text: "Rosette" },
          { code: "83", text: "Fold closure" },
        ],
      },
    ],
    facts: [
      { text: "The latest confirmed edition is from September 2009, issued on CD in 2010.", source: ECMA },
      { text: "Panels are counted 1 to 4 from the glue seam.", source: ECMA },
      {
        text: "Sources differ on the crash-lock carton: A60.20.00.03 or A60.20.01.03.",
        source: ECMA,
        kind: "unverified",
      },
    ],
    ids: [],
  },
  {
    id: "north-america",
    title: "North American box names",
    summary: "In the US and Canada, shipping boxes go by short names. Each one matches a FEFCO code.",
    tables: [
      {
        title: "Names and FEFCO codes",
        rows: [
          { code: "RSC", text: "Regular slotted container", ref: "FEFCO 0201", ids: ["shipping-box"] },
          { code: "HSC", text: "Half slotted container", ref: "FEFCO 0200", ids: ["half-slotted-container"] },
          { code: "FOL", text: "Full overlap container", ref: "FEFCO 0203", ids: ["full-overlap-container"] },
          { code: "CSSC", text: "Centre special slotted container", ref: "FEFCO 0204", ids: ["center-special-container"] },
        ],
      },
    ],
    facts: [
      { text: "0202 is the overlap slotted container; 0203 is the full-overlap one.", source: FEFCO },
      { text: "A full telescope box (0320) is two half slotted boxes, one over the other.", source: FEFCO_TEXT },
    ],
    ids: [],
  },
  {
    id: "rigid",
    title: "Rigid set-up boxes",
    summary:
      "A rigid box is greyboard pieces covered with a printed wrap. There is no single folding blank, so a job needs two files: the board cores and the wraps.",
    tables: [],
    facts: [
      { text: "Turn-in: 15 mm on each side is common. Treat it as a setting.", source: RIGID_SRC },
      {
        text: "Wrap width = outside length + 2 × outside depth + 2 × turn-in. Wrap height uses the outside width the same way. Add 3 mm bleed.",
        source: RIGID_SRC,
      },
      { text: "Core outside length and width = inside + 2 × board. Outside depth = inside + board.", source: RIGID_SRC },
      { text: "Lid inside = base outside + about 1.5 mm. A telescope lid is 60–100% of the base depth.", source: RIGID_SRC },
      { text: "Greyboard is 1.2–3 mm thick (2 mm is a common default). Wrap paper is 120–150 gsm.", source: RIGID_SRC },
      { text: "Magnets are 10–15 mm wide and 1–2 mm thick, set in pockets in the core.", source: RIGID_SRC },
      { text: "Inside clearance: jewellery 2–3 mm, gifts 3–6 mm, electronics 5–8 mm.", source: "xwprint rigid box guide" },
      {
        text: "FEFCO series 06 is different: corrugated boxes built from separate pieces, not greyboard set-up boxes.",
        source: FEFCO,
      },
    ],
    ids: ["rigid-setup-box", "rigid-book-wrap", "magnetic-book-box", "rigid-lid", "rigid-shoulder-box", "rigid-collar-box", "matchbox-ribbon"],
  },
  {
    id: "displays",
    title: "Point-of-sale displays",
    summary: "Displays hold and sell product in the store. FEFCO series 08, new in 2022, has codes for them.",
    tables: [
      {
        title: "Display types",
        rows: [
          { code: "FSDU", text: "Floor-standing display unit", ref: "FEFCO 0830–0852", ids: ["floor-display"] },
          { code: "CDU", text: "Counter display unit, often with a header card", ref: "FEFCO 0815–0817", ids: ["counter-display", "header-display"] },
          { code: "Sidekick", word: true, text: "A narrow display hung on the side of a shelf end, also called a power wing", ids: [] },
          { code: "Dump bin", word: true, text: "An open bin for loose items", ids: [] },
          { code: "SRP", text: "Shelf-ready tray that goes straight onto the shelf", ref: "FEFCO 0801–0804", ids: ["shelf-ready-tear-tray", "shelf-ready-tray", "shelf-tray"] },
        ],
      },
    ],
    facts: [
      {
        text: "A shelf-ready pack often has a perforated tear-off front on a 0201 box or a wrap-around case. Another form is a tray with a hood.",
        source: NOTES_CORRUGATED,
      },
      { text: "Retail shelf-ready packs use a perforated tear-off front (ECR).", source: "Wikipedia: Shelf-ready packaging" },
    ],
    ids: [],
  },
  {
    id: "dimensions",
    title: "Dimensions, pallets and modules",
    summary: "One box can be quoted three ways, and it has to fit the pallet it ships on.",
    tables: [
      {
        title: "Three ways to quote a size",
        rows: [
          { code: "Inside", word: true, text: "The space the product fits into. FEFCO and CreaseOS start from it." },
          { code: "Manufacturer's", word: true, text: "Inside plus one board thickness, measured to the middle of the board." },
          { code: "Outside", word: true, text: "Inside plus the full board on each side: the space the box takes on a pallet." },
        ],
      },
      {
        title: "Pallets and modules",
        rows: [
          { code: "1200 × 800 mm", text: "Euro pallet", ids: ["corrugated-pad", "octabin"] },
          { code: "1200 × 1000 mm", text: "ISO pallet", ids: ["corrugated-pad", "octabin"] },
          { code: "600 × 400 mm", text: "Base module: four fill one Euro pallet layer", ids: ["shipping-box", "half-slotted-container", "produce-tray"] },
        ],
      },
    ],
    facts: [
      { text: "Octabins and bulk bins sit on 1200 × 1000 or 1200 × 800 mm footprints.", source: NOTES_CORRUGATED },
      { text: "ISO 3394 sets 600 × 400 mm as the base module for transport packs.", source: "ISO 3394", kind: "unverified" },
      {
        text: "From 1 January 2030, grouped, transport and e-commerce packs may hold at most 50% empty space.",
        source: "Regulation (EU) 2025/40 (PPWR), Art. 24",
        kind: "secondary",
      },
    ],
    ids: [],
  },
  {
    id: "testing",
    title: "Transit testing",
    summary: "A transit test shows a pack survives shipping. Retailers and carriers say which test they want.",
    tables: [],
    facts: [
      {
        text: "Amazon links its ship-in-own-container programme (SIPP) to ISTA 6-Amazon tests. Its over-boxing rule starts on 1 August 2026.",
        source: "Amazon packaging guidance (SIPP, ISTA 6-Amazon)",
        kind: "secondary",
      },
      {
        text: "Box strength can be estimated with the McKee formula: BCT ≈ 5.87 × ECT × √(caliper × perimeter).",
        source: "McKee formula",
        kind: "unverified",
      },
      {
        text: "UN 4G boxes for dangerous goods: creases must not cut through the board, the fit must be snug, the glue water-resistant, Cobb ≤ 155 g/m², up to 400 kg.",
        source: "49 CFR 178.516",
      },
      { text: "Change a tested or certified dieline and the pack may need testing again.", source: "49 CFR 178.516" },
    ],
    ids: ["shipping-box", "fefco-0711", "fefco-0713", "mailer-box"],
  },
  {
    id: "pharma",
    title: "Pharma packs",
    summary: "Medicine cartons carry Braille, a unique code and a tamper seal.",
    tables: [],
    facts: [
      { text: "The medicine name goes on the outer pack in Braille.", source: "Directive 2001/83/EC, Art. 56a", kind: "unverified" },
      { text: "ISO 17351 sets the Braille dot height at 0.20 mm.", source: "ISO 17351 (iso.org)", kind: "official" },
      {
        text: "Marburg Medium spacing: 2.5 mm between dots, 6.0 mm per character, 10.0 mm per line (±0.1 mm).",
        source: "Marburg Medium Braille spacing",
        kind: "secondary",
      },
      {
        text: "EU FMD: a GS1 DataMatrix with human-readable text, plus an anti-tamper device (EN ISO 21976).",
        source: FMD,
        kind: "unverified",
      },
      { text: "Italy moves to the EU unique identifier on 9 February 2027.", source: FMD, kind: "secondary" },
      {
        text: "The new EU pharma package (Regulation 2026/2648, Directive 2026/2649) entered into force on 23 December 2026 and applies about 24 months later.",
        source: "EMA (ema.europa.eu)",
        kind: "secondary",
      },
      {
        text: "The US DSCSA also uses a DataMatrix. Small dispensers are exempt until 27 November 2027.",
        source: "FDA (fda.gov)",
        kind: "official",
      },
      { text: "US child-resistant packs are tested under 16 CFR 1700.20.", source: "16 CFR 1700.20", kind: "unverified" },
    ],
    ids: ["tamper-evident-carton", "crash-lock-bottom", "reverse-tuck-end"],
  },
  {
    id: "line-types",
    title: "Line types (ISO 19593-1)",
    summary: "No one rule says how a dieline draws its lines. ISO 19593-1 gives the names a file should use for each step.",
    tables: [
      {
        title: "Structural steps",
        rows: [
          { code: "Cutting", text: "Cut through" },
          { code: "PartialCutting", text: "Cut part way through" },
          { code: "ReversePartialCutting", text: "Cut part way, from the back" },
          { code: "Creasing", text: "Crease" },
          { code: "ReverseCreasing", text: "Crease from the back" },
          { code: "CuttingCreasing", text: "Cut and crease in one line" },
          { code: "Perforating", text: "Perforation" },
          { code: "Bleed", text: "Bleed area" },
        ],
      },
    ],
    facts: [
      { text: "A common habit: cut lines solid, creases dashed, perforations dotted.", source: NOTES_TOOLS },
      { text: "CFF2 files number line types: 1 cut, 2 crease, 3 perforation.", source: "Kodak workflow help (CFF2, DDES2)" },
      { text: "CreaseOS names the layers of its SVG and DXF exports after ISO 19593-1.", source: "CreaseOS" },
    ],
    ids: [],
  },
];

/** Structures a table row links to: by code prefix or by id. */
export function rowStructures(row: StandardRow): StructureDef[] {
  if (row.match) return STRUCTURES.filter((s) => s.code.startsWith(row.match!));
  return (row.ids ?? []).flatMap((id) => STRUCTURES.filter((s) => s.id === id));
}

/** Label for a fact's source kind. */
export function sourceKindLabel(kind: SourceKind): string {
  return STANDARDS_UI[kind];
}

/** Every English string the standards page shows (codes and refs stay in Latin and are left out). */
export function standardsStrings(): string[] {
  const out: string[] = [...Object.values(STANDARDS_UI)];
  for (const s of STANDARDS) {
    out.push(s.title, s.summary);
    for (const t of s.tables) {
      out.push(t.title);
      for (const r of t.rows) {
        out.push(r.text);
        if (r.word) out.push(r.code);
      }
    }
    for (const f of s.facts) out.push(f.text, f.source);
  }
  return out;
}
