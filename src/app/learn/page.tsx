import type { Metadata } from "next";
import Link from "next/link";
import { SEASONAL_UI } from "@/lib/content/seasonal";
import { SHOWCASE_UI } from "@/lib/content/showcases";
import { STANDARDS_UI } from "@/lib/content/standards";

export const metadata: Metadata = {
  title: "Learn packaging dielines & prepress",
  description:
    "Practical guides for choosing a structure, sizing a box, reading a dieline, exporting files, scanning barcodes and QR codes, costing a run, checking PPWR and EPR compliance and preparing artwork in the Studio.",
};

interface GuideLink {
  href: string;
  label: string;
}

interface Guide {
  id: string;
  title: string;
  minutes: number;
  summary: string;
  steps: string[];
  tip: string;
  links: GuideLink[];
}

interface GuideSection {
  id: string;
  kicker: string;
  title: string;
  intro: string;
  guides: Guide[];
}

const SECTIONS: GuideSection[] = [
  {
    id: "basics",
    kicker: "Dieline basics",
    title: "Structures, dimensions and board",
    intro:
      "The three choices that decide the flat blank before any artwork exists: which style of box, how its size is quoted, and which board it is cut from.",
    guides: [
      {
        id: "choose-structure",
        title: "Choose the right structure",
        minutes: 3,
        summary:
          "A tuck-end carton, a mailer and a shipping box are built for different jobs. Start from how the pack is filled, closed and shipped, then pick the closest family.",
        steps: [
          "Decide how the box is assembled: glued at the factory, folded from one sheet, or delivered flat for the customer to fold.",
          "Open the library and filter by family — tuck cartons for retail, mailers for e-commerce, trays and food boxes for kiosks and bakery, bags and carriers for take-away.",
          "Open a card to check the flat blank shape, a 3D fold preview and the boards the structure supports.",
          "Load the structure into the generator with its default size, then adjust dimensions to your product.",
        ],
        tip: "If two structures both fit, compare their blank area in the box size calculator — the smaller blank usually costs less board per pack.",
        links: [
          { href: "/dielines", label: "Browse the library" },
          { href: "/tools/dieline-generator", label: "Open the generator" },
        ],
      },
      {
        id: "dimensions",
        title: "Inside, manufacturer's and outside dimensions",
        minutes: 4,
        summary:
          "Suppliers quote box sizes three ways. Typing the convention you have and reading the other two instantly avoids expensive rounding mistakes.",
        steps: [
          "Inside dimensions are the usable space: what the product must fit into.",
          "Manufacturer's dimensions (mfg) are the inside size plus one board caliper, measured to the middle of the board.",
          "Outside dimensions add the full board thickness on each side — the space the closed box takes on a pallet or shelf.",
          "In the generator choose the convention you know, type L × W × H, then switch the same three numbers between conventions or units (mm, cm, inch) without re-entering them.",
          "Confirm the product fits with any inserts, leaflets or void fill on top of the inside size.",
        ],
        tip: "Write the convention on your purchase order. A 60 mm inside box in E-flute is not the same as a 60 mm outside box.",
        links: [
          { href: "/tools/dieline-generator", label: "Try dimension conversion" },
          { href: "/tools/box-size-calculator", label: "Check a size" },
        ],
      },
      {
        id: "boards",
        title: "Boards, calipers and what they change",
        minutes: 4,
        summary:
          "The board is not just a colour. Its caliper shifts the dimension conventions, and its thickness decides how tightly a tuck or lid closes.",
        steps: [
          "Pick a board family: coated or uncoated cartonboard for retail, E-flute for mailers and small shippers, B/C-flute for heavier transit, double or triple wall for pallet loads.",
          "Watch the caliper value next to each board — it is the thickness in millimetres used by the geometry engine.",
          "Switch boards and compare the blank size in the readouts: thicker boards grow the blank and clearances at tuck flaps.",
          "Use the fold preview to sanity-check that the lid and dust flaps sit where you expect once assembled.",
        ],
        tip: "Each structure lists only the boards it is designed for; a very heavy board on a small tuck carton will crease poorly in real life.",
        links: [
          { href: "/tools/dieline-generator", label: "Compare board calipers" },
          { href: "/tools/packaging-cost-calculator", label: "Price different stocks" },
        ],
      },
      {
        id: "read-dieline",
        title: "How to read a dieline",
        minutes: 5,
        summary:
          "A dieline is a flattened net: cut lines separate the blank from the waste, crease lines mark folds. Reading them is the key to checking any supplier drawing.",
        steps: [
          "Cut lines are drawn red and solid — everything inside them becomes the finished box.",
          "Crease (fold) lines are blue and dashed — the board is scored there and folds inward.",
          "Glue flaps are the narrow strips beside a panel; their creases sit at the boundary with the panel they attach to.",
          "Look at the outlines and panel names: each closed polygon is a face, and the hinges between faces define the fold order.",
          "Check the blank's overall width and height against the sheet or board you plan to buy.",
        ],
        tip: "The flat blank is what the cutter sees. The folded 3D view is what the customer sees — always inspect both.",
        links: [
          { href: "/dielines", label: "Open a structure card" },
          { href: "/tools/dieline-to-3d", label: "Import and inspect a dieline" },
        ],
      },
    ],
  },
  {
    id: "files",
    kicker: "Files & production",
    title: "Exporting, importing and press sheets",
    intro:
      "Getting geometry out of the browser and into a cutter, a CAD tool or a print quote — and bringing supplier files back in.",
    guides: [
      {
        id: "export-formats",
        title: "Export formats: SVG, DXF and PDF",
        minutes: 3,
        summary:
          "The same geometry is offered in three formats, each aimed at a different next step in the workflow.",
        steps: [
          "Use SVG for vector editors (Illustrator, Inkscape, Affinity): it keeps cut and crease lines as separate stroke colours and stays editable.",
          "Use DXF for CAD and cutting tables: layers separate cuts from creases so a plotter can apply the right tool to each.",
          "Use PDF for quotes and true-scale printing: the page matches the blank size in millimetres.",
          "When printing a PDF dieline, keep scaling at 100% / actual size and verify a known dimension with a ruler.",
          "Every export uses millimetres as the base unit, so never let a tool silently convert the document.",
        ],
        tip: "Keep the dieline layer separate from artwork in your design file. The printer needs a clean geometry export and a separate artwork proof.",
        links: [{ href: "/tools/dieline-generator", label: "Export a dieline" }],
      },
      {
        id: "import-dieline",
        title: "Import a supplier dieline and fold it in 3D",
        minutes: 5,
        summary:
          "When a factory sends its own drawing, the dieline-to-3D checker reads it in the browser, lets you map layers and folds it so you can verify the net.",
        steps: [
          "Open Dieline to 3D and load a .dxf, .svg or .cf2 file, or paste the text of a small file directly.",
          "Set the drawing units if auto-detection is ambiguous — millimetres, centimetres or inches.",
          "Map each layer to a role: cut, crease, perforation, glue or ignore. Layer names from common CAD tools are pre-guessed for you.",
          "Read the stats and issues: blank size, panels, folds, closed rings and open chains reveal gaps or doubled lines before cutting.",
          "Open the folded view and scrub from flat to finished to confirm panels hinge the way the supplier intended.",
          "Export the cleaned result as SVG, DXF or PDF.",
        ],
        tip: "If the fold looks wrong, the layer roles are the first thing to check — a crease layer marked as cut never folds.",
        links: [{ href: "/tools/dieline-to-3d", label: "Open Dieline to 3D" }],
      },
      {
        id: "press-sheets",
        title: "Plan press sheets and board usage",
        minutes: 4,
        summary:
          "Knowing the blank size is half the answer; the other half is how many blanks fit on one stock sheet and how many sheets to buy.",
        steps: [
          "Start in the box size calculator with the same structure, board and dimensions as the dieline.",
          "Read the flat blank, board area per box, blanks per sheet and total sheets for your quantity.",
          "In the cost calculator pick a press sheet (SRA3, B3, B2, B1 or A1), or enter custom sheet dimensions.",
          "Adjust gripper, tail and side margins, gutter and common-line cuts, and let auto layout test rotated placement.",
          "Watch the sheet preview and cost-per-pack update as you change quantity, overs and rates.",
        ],
        tip: "A slightly different blank size can flip the layout from 6-up to 9-up. Check rotating the blank before negotiating the quote.",
        links: [
          { href: "/tools/box-size-calculator", label: "Size and blanks per sheet" },
          { href: "/tools/packaging-cost-calculator", label: "Cost a run" },
        ],
      },
    ],
  },
  {
    id: "tools",
    kicker: "Codes, costing, compliance & visuals",
    title: "Barcodes, QR codes, prices, compliance and product shots",
    intro:
      "Everything around the pack besides the artwork: scannable codes, a cost model, 2026–2027 compliance checks and clean presentation images.",
    guides: [
      {
        id: "barcodes",
        title: "Barcodes that scan first time",
        minutes: 5,
        summary:
          "Retail barcodes fail for three reasons: wrong symbology, wrong data length or too small a symbol. Check all three before sending artwork to print.",
        steps: [
          "Choose the symbology your channel requires: EAN-13 for most retail, UPC-A for North America, ITF-14 for cartons and cases, Code 128 or Code 39 for internal tracking.",
          "Enter the data — the tool computes or validates the check digit and flags invalid lengths.",
          "Set the X-dimension (narrow bar width), magnification and bar height, then check the quiet zones and any bearer bars for ITF-14.",
          "Pick bar and background colours with strong contrast; dark bars on a light background scan most reliably.",
          "Export SVG or true-scale PDF for print, or PNG at 300, 600 or 1200 dpi for raster workflows.",
        ],
        tip: "Do not scale a barcode non-proportionally to squeeze it onto a panel — regenerate it at the right X-dimension instead.",
        links: [{ href: "/tools/barcode-generator", label: "Open the barcode generator" }],
      },
      {
        id: "qr-codes",
        title: "QR codes: payloads, error correction and logos",
        minutes: 5,
        summary:
          "Denser QR codes are harder to scan. Picking the payload type and the right error correction first keeps the code reliable at the size you print.",
        steps: [
          "Choose the payload type — plain text or URL, Wi-Fi network, contact card, email, phone or GS1 Digital Link — and fill in the fields.",
          "For a GS1 Digital Link, enter the GTIN and any CPV, lot, serial or YYMMDD expiry. The builder pads the GTIN to 14 digits, checks the check digit, orders the path as /01/GTIN, /22/CPV, /10/lot, /21/serial and puts expiry in the query string as ?17=YYMMDD.",
          "Use the canonical https://id.gs1.org domain for a reference link, or enter your brand's resolver domain for production.",
          "Pick error correction: L, M, Q or H. Higher levels survive more damage but make the code denser for the same data.",
          "Set the module shapes, colours and quiet zone; keep strong contrast between modules and background.",
          "If you add a logo, use the highest error correction that keeps the code readable, and keep the logo below roughly a quarter of the code area.",
          "Check the minimum print size readout and place the code where it is flat and scannable. During the 2D transition, keep a linear barcode for checkout and place the 2D code within 50 mm of its centre.",
          "Export SVG or PDF for print at the physical width you need.",
        ],
        tip: "GS1 Ambition 2027 expects retail POS to read GTINs from 2D barcodes by the end of 2027. Test with two phones at the final printed size under shop lighting before approving the artwork.",
        links: [{ href: "/tools/qr-code-generator", label: "Open the QR generator" }],
      },
      {
        id: "costing",
        title: "Cost a packaging run",
        minutes: 5,
        summary:
          "Turn a structure and quantity into a clear cost per pack so you can compare suppliers, boards and order sizes on the same basis.",
        steps: [
          "Choose the structure and dimensions; the blank size and page area come straight from the engine.",
          "Pick the press sheet and adjust margins, gutter and common-line cutting to match the printer's imposition.",
          "Enter the quantity and allowance for overs or waste.",
          "Fill in rates for material, setup, print/plate, tooling and finishing; add each line as a named cost.",
          "Review the subtotal, cost per blank and per pack, then change one variable at a time to see the sensitivity.",
        ],
        tip: "Ask suppliers to quote using the same assumptions in the parts list — it makes differences in setup or tooling obvious.",
        links: [{ href: "/tools/packaging-cost-calculator", label: "Open the cost calculator" }],
      },
      {
        id: "compliance-epr",
        title: "Check PPWR empty space and UK EPR fees",
        minutes: 4,
        summary:
          "Two 2026–2027 checks every packaging team should run before locking a pack: the UK extended producer responsibility fee and the EU empty-space rules.",
        steps: [
          "Open the compliance tool and choose the main packaging material, then confirm the RAM rating: green, amber or red.",
          "Enter the packaging weight per pack in grams and the annual units placed on the UK market to see the 2026 to 2027 fee rate, reported tonnage, annual EPR fee and cost per pack.",
          "For the PPWR check, choose grouped, transport or e-commerce packaging to test the 50% empty-space limit, or sales packaging to see the minimise-only result.",
          "Enter outer length, width and height and the contained sales-packaging or product dimensions; filling materials count as empty space.",
          "Use the compliance timeline to plan for the 12 Feb 2028 sales minimisation duty, the 12 Aug 2028 harmonised label and the 1 Jan 2030 empty-space and recyclability grade dates.",
        ],
        tip: "The EPR estimate is the material fee only — registration fees and PRN/PERN costs are separate. Add a GS1 Digital Link QR when you are ready to connect the pack to digital product information.",
        links: [
          { href: "/tools/packaging-compliance-check", label: "Open the compliance tool" },
          { href: "/tools/qr-code-generator", label: "Build a GS1 Digital Link" },
        ],
      },
      {
        id: "backgrounds-mockups",
        title: "Product backgrounds and folded mockups",
        minutes: 4,
        summary:
          "Two quick ways to present a pack: drop a transparent product shot onto a clean backdrop, or fold a generated dieline in 3D and export a render.",
        steps: [
          "In the background maker, upload a transparent PNG or WebP (or use the built-in sample product).",
          "Pick a backdrop, canvas format, scale, position and shadow strength, then download the PNG.",
          "In the mockup tool, choose a structure and dimensions, pick a board colour or kraft/white material, and select a gradient or your own photo backdrop.",
          "Adjust exposure, shadow and the pose sliders, switch on the turntable to inspect every side, and download a 1200 px PNG.",
          "Use the same structure in the Studio when you want your real artwork on the 3D folded pack.",
        ],
        tip: "A backdrop with a little contrast against the pack edge makes white or kraft boxes read much better on screen.",
        links: [
          { href: "/tools/packaging-background-maker", label: "Open the background maker" },
          { href: "/tools/packaging-mockup-tool", label: "Open the mockup tool" },
        ],
      },
    ],
  },
  {
    id: "studio",
    kicker: "Studio & production",
    title: "Artwork, prepress checks, approvals and batches",
    intro:
      "The Studio is the local workspace: place artwork on panels, run prepress checks, preview it folded, collect revisions and approvals, and export the printer package.",
    guides: [
      {
        id: "artwork-layers",
        title: "Lay out artwork on the dieline",
        minutes: 6,
        summary:
          "Layers are positioned in millimetres on a target box — a single panel or the full flat blank — so the same layout survives dimension changes and exports.",
        steps: [
          "Set the structure, dimensions and board in the Studio panel; the 2D proof and 3D preview rebuild immediately.",
          "Add layers: image uploads for product shots and backgrounds, text for names and claims, colour blocks for bands, and barcode or QR layers generated from data.",
          "Anchor each layer to a panel (for example front or back) or leave it on the whole blank for a full-dieline pattern.",
          "For images choose Contain, Cover or Stretch, and choose how the artwork extends past the trim when it reaches a panel edge.",
          "Use opacity, visibility and reorder controls to keep the layer stack tidy; edit exact X, Y, width, height and rotation in the inspector.",
          "Switch to the 3D view and drag the fold slider to confirm nothing important disappears around a corner.",
        ],
        tip: "Anchor images and text to a panel rather than the whole blank. If the box size changes, the artwork moves with its face.",
        links: [{ href: "/studio", label: "Open the Studio" }],
      },
      {
        id: "preflight",
        title: "Prepress checks, proofs and printer files",
        minutes: 5,
        summary:
          "The Studio checks your layout continuously, records printer handoff targets and packages the dieline, proof and report into one ZIP.",
        steps: [
          "Watch the print checks list: it flags low-resolution images (with an effective dpi figure), text that may overflow its box, content inside the 3 mm safe margin, invalid barcodes, QR codes below their scan size and layers pointing at deleted panels.",
          "Click a finding to jump to the layer that caused it and fix the position, size or data.",
          "Fill in Production handoff in the Project tab: production route, reference print condition, output intent/ICC, PDF/X target, trapping owner, white-ink requirement and total-ink limit. These fields save with the project, revisions and share links.",
          "Review the proof PDF at 300 dpi and the artwork PNG render, then check the press-sheet layout preview for blanks per sheet.",
          "Open Outputs to check the handoff readiness badge and download handoff.txt or handoff.pdf. The report lists print checks, layers, codes and the prepress work Studio does not generate: PDF/X, ICC conversion, trapping/overprint, transparency flattening, font outlining, white-ink/spot separations and total-ink calculations.",
          "Export the dieline as SVG, DXF or PDF, and the proof pack ZIP containing the dieline, print artwork, proof, handoff.txt, sheet layout, project backup and a README.",
          "Send the printer the clean dieline file, print proof, handoff report and sheet plan together.",
        ],
        tip: "A green handoff badge means the report is ready for printer review, not that the file is press-ready. Clear errors and treat warnings as questions: a 220 dpi photo or a QR code at 16 mm may be fine on one pack and not another.",
        links: [{ href: "/studio", label: "Open Studio outputs" }],
      },
      {
        id: "revisions-teams",
        title: "Revisions, approvals, team and sharing",
        minutes: 4,
        summary:
          "Projects save automatically in the browser, with snapshots for milestone revisions, approval statuses and a share link that carries the project inside the URL.",
        steps: [
          "Rename the project and add customer, SKU, quantity and tags in the Project tab so the file is easy to find later.",
          "Save a named revision before a big change; restore or delete older snapshots when a direction changes.",
          "Record the finishes and production handoff targets (print process, lamination, foil, special finishes, press condition, output intent, PDF/X target, trapping owner) so prepress decisions live with the project and revisions.",
          "Maintain a small team list, set who is approving, and move the approval state from draft through review to approved or changes requested.",
          "Duplicate the project for a new size or variant, export a .creaseos.json backup, or copy a share link — opening the link restores the project in another browser.",
        ],
        tip: "Share links contain the artwork data in the URL. Use them for review copies, and export the project file for long-term backup.",
        links: [{ href: "/studio", label: "Open Studio projects" }],
      },
      {
        id: "sku-batches",
        title: "SKU batches and repeatable exports",
        minutes: 4,
        summary:
          "When a range shares one structure and artwork template but differs by size, generate every variant from a short CSV.",
        steps: [
          "Open the Outputs tab, paste or edit the batch CSV (drop the header into any spreadsheet first if you prefer).",
          "Provide columns for sku, quantity and dimensions; each row becomes its own project with the Studio's current layers and finishes copied over.",
          "Run the batch to receive a ZIP with one project folder per SKU and a summary report.",
          "Open the report to see which rows succeeded and which need attention, for example a size outside the structure's range.",
          "For a single pack, use the individual exports: dieline files, artwork PNG, proof PDF, sheet layout and GLB model.",
        ],
        tip: "Keep SKU codes short and free of spaces — they become folder and file names inside the ZIP.",
        links: [{ href: "/studio", label: "Open Studio outputs" }],
      },
    ],
  },
];

const QUICK_REFERENCE: { term: string; value: string }[] = [
  { term: "Cut line", value: "Red, solid — the knife cuts here" },
  { term: "Crease line", value: "Blue, dashed — the board folds here" },
  { term: "Base unit", value: "Millimetres across engine, tools and exports" },
  { term: "Dimension conventions", value: "Inside · manufacturer's (+1 caliper) · outside (+2 calipers)" },
  { term: "Safe margin", value: "Keep live text and codes at least 3 mm inside the trim" },
  { term: "Print resolution", value: "300 dpi recommended, 150 dpi flagged as an error in checks" },
];

export default function LearnPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Learn</p>
      <h1 className="mt-2 max-w-3xl text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
        Practical guides for dielines, artwork and print
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
        Short, hands-on guides for every part of the toolkit — from picking a structure and typing
        dimensions the right way to prepress checks, press sheets and SKU batches. No account needed;
        every link opens a local tool.
      </p>

      <nav
        aria-label="Guide sections"
        className="mt-8 flex flex-wrap gap-2 rounded-2xl border border-line bg-white p-3"
      >
        {SECTIONS.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            className="rounded-full border border-line bg-paper px-3.5 py-1.5 text-xs font-medium text-ink transition hover:border-brand hover:text-brand-dark"
          >
            {section.kicker}
          </a>
        ))}
        <a
          href="#quick-reference"
          className="rounded-full border border-line bg-paper px-3.5 py-1.5 text-xs font-medium text-ink transition hover:border-brand hover:text-brand-dark"
        >
          Quick reference
        </a>
        <Link
          href="/industries"
          className="rounded-full border border-line bg-paper px-3.5 py-1.5 text-xs font-medium text-ink transition hover:border-brand hover:text-brand-dark"
        >
          Packaging by industry
        </Link>
        <Link
          href="/glossary"
          className="rounded-full border border-line bg-paper px-3.5 py-1.5 text-xs font-medium text-ink transition hover:border-brand hover:text-brand-dark"
        >
          Glossary
        </Link>
        <Link href="/standards" className="rounded-full border border-line bg-paper px-3.5 py-1.5 text-xs font-medium text-ink transition hover:border-brand hover:text-brand-dark">
          {STANDARDS_UI.navLabel}
        </Link>
        <Link href="/seasonal" className="rounded-full border border-line bg-paper px-3.5 py-1.5 text-xs font-medium text-ink transition hover:border-brand hover:text-brand-dark">
          {SEASONAL_UI.navLabel}
        </Link>
        <Link href="/showcase" className="rounded-full border border-line bg-paper px-3.5 py-1.5 text-xs font-medium text-ink transition hover:border-brand hover:text-brand-dark">
          {SHOWCASE_UI.navLabel}
        </Link>
      </nav>

      <div className="mt-12 space-y-16">
        {SECTIONS.map((section) => (
          <section key={section.id} id={section.id} className="scroll-mt-24">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">
              {section.kicker}
            </p>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              {section.title}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{section.intro}</p>

            <div className="mt-6 grid gap-5 lg:grid-cols-2">
              {section.guides.map((guide) => (
                <article
                  key={guide.id}
                  id={guide.id}
                  className="flex scroll-mt-24 flex-col rounded-2xl border border-line bg-white p-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-lg font-semibold tracking-tight text-ink">{guide.title}</h3>
                    <span className="shrink-0 rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-medium text-brand-dark">
                      {guide.minutes} min read
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{guide.summary}</p>

                  <ol className="mt-4 space-y-2.5">
                    {guide.steps.map((step, i) => (
                      <li key={i} className="flex gap-3 text-sm leading-relaxed text-ink">
                        <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-paper text-[11px] font-semibold text-brand-dark">
                          {i + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>

                  <p className="mt-4 rounded-xl border border-brand/15 bg-brand-soft/50 px-3.5 py-2.5 text-xs leading-relaxed text-ink">
                    <span className="font-semibold text-brand-dark">Tip: </span>
                    {guide.tip}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2 pt-1">
                    {guide.links.map((link) => (
                      <Link
                        key={link.href + link.label}
                        href={link.href}
                        className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-brand hover:text-brand-dark"
                      >
                        {link.label}
                        <span aria-hidden="true">→</span>
                      </Link>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}

        <section id="quick-reference" className="scroll-mt-24">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Cheat sheet</p>
          <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Quick reference
          </h2>
          <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {QUICK_REFERENCE.map((row) => (
              <div key={row.term} className="rounded-2xl border border-line bg-white p-4">
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                  {row.term}
                </dt>
                <dd className="mt-1.5 text-sm leading-relaxed text-ink">{row.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <div className="mt-14 flex flex-col items-start justify-between gap-4 rounded-3xl bg-ink px-6 py-8 text-white sm:flex-row sm:items-center sm:px-10">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Ready to put it into practice?</h2>
          <p className="mt-1 text-sm text-white/70">
            Start from a structure and take it through the Studio to a printer-ready pack.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/studio"
            className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-brand-soft"
          >
            Open the Studio
          </Link>
          <Link
            href="/tools"
            className="rounded-full border border-white/25 px-5 py-2.5 text-sm font-semibold text-white transition hover:border-white/60"
          >
            All tools
          </Link>
        </div>
      </div>
    </main>
  );
}
