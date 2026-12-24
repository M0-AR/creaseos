<div align="center">

# CreaseOS

**Packaging design in your browser: 156 structures, 9 tools, a full artwork studio, real 3D folding — in English and Arabic.**

[![Live app](https://img.shields.io/badge/live-app-6d3bf5)](https://m0-ar.github.io/creaseos/app/)
[![Showcase](https://img.shields.io/badge/live-showcase-0f9d8a)](https://m0-ar.github.io/creaseos/preview.html)
[![Version](https://img.shields.io/badge/version-1.0.0-1f2937)](CHANGELOG.md)
[![Tests](https://img.shields.io/badge/tests-825%20passing-2e7d32)](#run-it-locally)
[![Licence](https://img.shields.io/badge/licence-PolyForm%20Noncommercial%201.0.0-f59e0b)](LICENSE)
[![Arabic](https://img.shields.io/badge/language-English%20%2B%20%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9-0f766e)](README.ar.md)

[Live app](https://m0-ar.github.io/creaseos/app/) · [Showcase](https://m0-ar.github.io/creaseos/preview.html) · [Features map](docs/FEATURES.md) · [اقرأ بالعربية](README.ar.md)

</div>

---

## In one minute

CreaseOS is a complete packaging workstation that runs entirely in the browser. A brand manager, designer, printer or student can pick one of **156 parametric structures across 14 families** (or one of 673 named product sizes), size it on one of **32 real boards**, generate a millimetre-accurate **dieline in SVG, DXF or PDF**, place artwork on it in the **Artwork Studio**, check it, fold it in **3D**, estimate its **cost**, check **UK EPR / PPWR** readiness, make a **mockup**, and hand a **proof pack** to the printer.

It is built for the whole workflow — not a toy calculator:

- **23 screens** plus a 404 page, including a bilingual showcase, the catalog, a mockups library, nine tools, Studio, Learn, industry guides, standards, seasonal bundles, launch showcases and a glossary.
- **100% static.** No account, no server, no database. It loads from GitHub Pages and works offline after the first visit.
- **English and Arabic** with true right-to-left layout, not a partial translation.
- **Real output.** Files are generated from the same geometry engine the 3D preview uses, so the flat blank and the folded box always agree.
- **Honest boundaries.** It is not a PDF/X prepress suite. It prepares the structure, the artwork placement and the handoff; the printer's prepress department still makes the printing plates.

**Who pays for it:** packaging teams, converters, brand owners, agencies and educators who need a fast first version of a pack without installing CAD software — under a paid commercial licence for business use.

Want the tour first? Open the **[showcase](https://m0-ar.github.io/creaseos/preview.html)** — it has a live 3D folding hero, a clickable demo, a folding game and a quiz.

![CreaseOS showcase home](docs/assets/og.jpg)

---

## Try it live

| I want to… | Go to | Time |
| --- | --- | --- |
| Use the full app | [Live app](https://m0-ar.github.io/creaseos/app/) | 0 min |
| See the tour | [Showcase](https://m0-ar.github.io/creaseos/preview.html) | 2 min |
| Generate a dieline | [Dieline generator](https://m0-ar.github.io/creaseos/app/tools/dieline-generator/) | 1 min |
| Open the Artwork Studio | [Studio](https://m0-ar.github.io/creaseos/app/studio/) | 2 min |
| Check a structure in 3D | [Dielines](https://m0-ar.github.io/creaseos/app/dielines/) | 1 min |
| Play the folding game | [Showcase → Game](https://m0-ar.github.io/creaseos/preview.html#game) | 3 min |
| Test your packaging knowledge | [Showcase → Quiz](https://m0-ar.github.io/creaseos/preview.html#quiz) | 5 min |
| Browse every feature and its URL | [docs/FEATURES.md](docs/FEATURES.md) | 5 min |
| Switch to Arabic | [اقرأ بالعربية](README.ar.md) or press **العربية** inside the app | 5 sec |

**Three-step quick start:**

1. Open the [live app](https://m0-ar.github.io/creaseos/app/).
2. Pick **Dielines → Reverse Tuck End → Customize in generator** (the generator opens with that structure selected). Set dimensions and board, then download SVG, DXF or PDF — or choose **Design in Studio** on any structure page.
3. Open **Studio** and use the new project it creates for you: add layers with **+ Image / + Text**, run **Print checks**, open the 3D view, then download the proof pack from **Outputs**.

Play the demo film: [Showcase → Video](https://m0-ar.github.io/creaseos/preview.html#video) or download [demo.mp4](docs/assets/demo.mp4).

![Folding game](docs/assets/demo.gif)

---

## Screenshots

All screenshots are real captures of the static build, in both languages. More in [`docs/assets/screenshots`](docs/assets/screenshots).

| Catalog — English | Artwork Studio — English |
| --- | --- |
| ![Dieline library](docs/assets/screenshots/dielines-en.png) | ![Artwork Studio](docs/assets/screenshots/studio-en.png) |
| **Dieline generator — Arabic** | **Mockup tool — Arabic** |
| ![Dieline generator Arabic](docs/assets/screenshots/dieline-generator-ar.png) | ![Mockup tool Arabic](docs/assets/screenshots/packaging-mockup-tool-ar.png) |
| **Cost calculator — English** | **Dieline-to-3D — English** |
| ![Cost calculator](docs/assets/screenshots/packaging-cost-calculator-en.png) | ![Dieline to 3D](docs/assets/screenshots/dieline-to-3d-en.png) |
| **Home — mobile (English)** | **Catalog — mobile (Arabic)** |
| ![Mobile home](docs/assets/screenshots/home-mobile-en.png) | ![Mobile catalog Arabic](docs/assets/screenshots/dielines-mobile-ar.png) |

---

## Features

The complete, verifiable list — every feature with its code location, exact online path and status — is **[docs/FEATURES.md](docs/FEATURES.md)**. Summary:

| Area | What you get |
| --- | --- |
| **Catalog** | 156 structures (ECMA and FEFCO styles, from milk cartons and perfume boxes to crash-lock shippers, rigid set-up boxes and can, bottle, jar, tube and pouch labels), 673 size presets, 14 families, 15 categories, 32 boards, product photos of every structure with invented sample brands, search and filters, structure pages with flat blank, dimensions and folded 3D |
| **Dieline generator** | Inside / manufacturing / outside sizing, mm / cm / inch, structural options, flat + 3D preview, SVG / DXF / PDF |
| **Box size calculator** | Convert between inside, manufacturing and outside sizes, blanks per sheet and shipped size |
| **Barcode generator** | EAN-13, UPC-A, ITF-14, Code 128, Code 39, ITF; check digits, magnification, quiet zones, bearer bars, SVG / PDF / PNG |
| **QR code generator** | Text, URL, Wi-Fi, vCard, email, phone and GS1 Digital Link; style, frames, logo option; SVG / PDF / PNG |
| **Cost calculator** | Multi-part nesting, press sheet, spoilage, stock / setup / press / tooling, run estimate and cost per pack |
| **Compliance check** | UK packaging EPR fee estimator, PPWR empty-space ratio and timeline, GS1 Digital Link handoff |
| **Background maker** | Transparent product cutout on gradient backdrops, product scale and position, PNG export |
| **Packaging mockup tool** | Lit 3D folded pack, studio or custom backdrop, board, pose, turntable, 1200 px PNG |
| **Dieline-to-3D** | Import DXF / SVG / CF2, map layers to cut / crease / perforation / glue, run geometry checks and fold |
| **Artwork Studio** | Local projects, five layer types, panel placement, print checks, 3D scene, renders, GLB, sheet layout, SKU batch, revisions, approvals, team, share links, handoff TXT/PDF, proof pack ZIP, `.creaseos.json` import/export |
| **Learn** | Practical guides on structures, boards, exports, prepress checks, nesting, SKU batches and compliance |
| **Showcase** | 15 sections, live embedded demos, 3D hero, 8-mission folding game, 4-level quiz, video, screenshots, pages index |
| **Languages** | Complete English + Arabic with RTL and remembered choice |

---

## Real user stories

**1. A brand owner needs a first sample fast.**
Nadia has a new skincare carton. She opens **Dielines**, filters to *Tuck boxes*, picks **Reverse Tuck End**, opens it in **Dieline generator** at 60 × 40 × 140 mm on 350 gsm SBS, and emails the SVG and PDF to her printer the same afternoon. *Result: a dimensionally consistent blank without a CAD licence.*

**2. A designer needs to see artwork on the box before a meeting.**
Omar opens **Studio**, adds his image to the new project, places it per panel, works through **Print checks**, records a revision, spins the 3D fold, and downloads a **proof pack ZIP** with the print SVG, proof PDF and handoff report. *Result: one folder the printer can act on.*

**3. A production planner needs a quick cost sanity check.**
A 2,500-piece run on a B2 sheet with 3-up nesting and tooling: **Cost calculator** shows sheets needed, per-sheet cost with spoilage, run estimate and cost per pack. He changes the board once and sees the effect immediately. *Result: a defensible planning range before quotes arrive.*

**4. A compliance lead needs a first view of EPR and PPWR exposure.**
She enters material, weight and RAM classification in **Compliance check** and sees the estimated UK fee, the empty-space ratio flag and what the PPWR timeline calls for. *Result: the right questions for the compliance adviser.*

**5. A converter receives a customer DXF.**
An existing dieline arrives as DXF. **Dieline-to-3D** imports it, the team maps layers to cut and crease, sees geometry problems and watches the blank fold. *Result: a quick sanity check before touching the artwork.*

**6. A student wants to actually understand packaging.**
The **[Beginner guide](#-beginner-guide--read-this-and-you-are-a-professional)** below, the **Learn** hub, the folding game and the quiz take a newcomer from "what is a bleeder?" to talking shop with a printer. *Result: practical vocabulary in one sitting.*

**7. An Arabic-speaking team needs the same tool.**
Every screen, tool, structure and guide works in Arabic with right-to-left layout, and the choice persists between visits. *Result: one product for the whole team.*

**8. A team wants a quick review without installing anything.**
A **share link** copies the whole project state into the URL; opening it restores the project into the browser for review. *Result: a fast, no-login handoff for internal feedback.*

---

## 🌱 Beginner guide — read this and you are a professional

New to packaging? Read this short section once. You will know more than most interview candidates.

### A box has three sizes, not one

- **Inside size** is the space the product actually gets. This is what the brief usually means.
- **Manufacturing size** is the flat blank's size before folding and glue. Creases do not take up zero space, and board has thickness.
- **Outside size** is the finished pack measured from outside, including the board caliper. This is what shelf and shipper planning care about.

In **Box size calculator** and **Dieline generator**, pick the convention your number represents. Getting this wrong by one board caliper is the most common first mistake.

### Board has caliper, weight and grain

- **Caliper** is thickness in mm or microns. **Grammage / gsm** is weight per square metre. A heavier board is usually thicker, but caliper is what changes the geometry.
- **Grain** is the direction the fibres run. On carton board, creases should generally run with the grain so the fold does not crack the coating. Note the grain direction on your press sheet layout.
- **SBS** is smooth, bright and good for print. **FBB** is stiffer and widely used for cartons. **Kraft** is strong and natural-looking. **Corrugated** has a fluted middle for cushioning, not for fine creases. **Rigid board** goes on greyboard wrapped with printed paper.
- Converters quote **sheets per tonne** or per 1,000 sheets; your cost sanity check should use the sheet size and quantity.

### The five words on every dieline

- **Cut line** — where the knife cuts the outside shape and slots.
- **Crease / score line** — where the board is pressed to fold cleanly.
- **Perforation** — a tear line: small cuts with bridges so it stays together until pulled.
- **Glue flap** — the tab that bonds the box closed, usually with hot-melt glue on a folder-gluer.
- **Bleed** — artwork that extends past the cut line (often 3 mm) so small registration shifts do not show white edges. **Safe area** is the zone inside the cut where text and key elements should stay.

### Flat blank, dieline, layout, proof

- The **dieline** is the technical file: cut, crease and sometimes perforation lines, at real size in millimetres.
- The **flat blank** is the box laid out flat, which is what the dieline describes.
- **Imposition / nesting** is fitting as many blanks as possible on a press sheet. Blanks per sheet decides your sheet count and cost.
- A **proof** is a preview or check copy. A **proof pack** here is the ZIP bundle you send the printer: dieline, print files, proof PDF, handoff notes and sheet layout.

### Formats you will hear about

- **SVG** is vector and easy to open, scale and edit. Good for dielines and flat artwork.
- **DXF** is the CAD exchange format. Many structure departments ask for it.
- **PDF** is the universal proof and print handoff format.
- **PDF/X** is the strict print standard for final print files. It needs colour management, font handling and output intent. CreaseOS does **not** produce PDF/X; it tells the printer's prepress team what is still needed.

### The prepress checks that catch most problems

1. **Fonts** are embedded or outlined in the final print file.
2. **Images** have enough resolution (typically 300 ppi at final size for print).
3. **Bleed** is present on every printed edge, usually 3 mm.
4. **Safe area** keeps text away from cuts and creases.
5. **Colour** uses the right profile, ink limits and spot colours; **total ink** is controlled.
6. **Barcodes and QR codes** have enough contrast, quiet zone and size, and are placed on a flat panel, not across a crease.
7. **White ink / varnish / foil** layers are marked as their own production steps in a prepress workflow.

### Cost in one paragraph

Print price is mostly **stock + press time + setup + finishing/tooling**, divided by the number of good packs. Nesting more blanks per sheet lowers sheet count and press time. Spoilage adds the sheets you lose to setup and waste. Setup and tooling are fixed costs, so they hurt short runs more than long ones. That is why cost per pack falls as quantity rises.

### Compliance in one paragraph

Extended producer responsibility (EPR) makes the seller responsible for the packaging they put on the market. In the UK, fees depend on material and weight with a household / non-household ("RAM") classification. The EU Packaging and Packaging Waste Regulation (PPWR) adds design rules, including limits on empty space in e-commerce packaging. CreaseOS gives a structured planning estimate; always confirm current rules and rates with your compliance adviser.

### How to talk to a printer

Say: "Attached is the dieline in SVG and DXF, inside size is 60 × 40 × 140 mm on 350 gsm SBS, 3 mm bleed, artwork is 300 ppi, the barcode is on the base panel, please confirm PDF/X conversion and total ink." That sentence covers structure, stock, artwork and prepress. You will know more than most interview candidates.

---

## How it works

```
Structure definition
  → parametric geometry engine (panel graph, creases, glue flaps, bbox)
  → dieline (cut / crease / perforation as polygons)
      → SVG / DXF / PDF exports
      → flat preview + 3D fold preview (fold angles derived from the same geometry)
      → Studio: artwork layers mapped into panels, print checks, renders and proof pack
      → Dieline-to-3D: imported outlines mapped to roles and folded the same way
```

- **One geometry engine** drives the on-screen blank, the downloads and the 3D fold, so they cannot disagree.
- **Everything runs client-side.** PDFs are assembled in the browser with `pdf-lib`; ZIPs are built in the browser; 3D uses local Three.js; Studio projects live in `localStorage`; the showcase reads a generated `data.json` snapshot of the real catalog.
- **Static export.** Next.js writes plain HTML/CSS/JS with `basePath=/creaseos/app`; GitHub Pages serves `docs/` from `main`.
- **Arabic.** A DOM-level localizer and typed phrase maps translate the interface, catalog and guides while preserving layout direction, numbers, units and filenames.

More background: [Competitive research](docs/COMPETITIVE-RESEARCH-2026.md) and [feature inventory and gaps](docs/FEATURE-GAP-ANALYSIS.md).

---

## Run it locally

Requires **Node.js 22+** (tested on Node 24) and npm.

```bash
npm ci
npm run dev          # http://localhost:3000
npm run typecheck    # TypeScript, no emit
npm test             # 13 files, 825 tests
NEXT_PUBLIC_BASE_PATH=/creaseos/app npm run build
```

The static export lands in `out/`. To refresh the committed GitHub Pages copy and showcase data:

```bash
rm -rf docs/app && cp -r out docs/app && touch docs/.nojekyll
npx jiti scripts/gen-showcase-data.ts
python3 -m http.server 4173 --directory docs   # preview the production files
```

Then open `http://localhost:4173/preview.html` and `http://localhost:4173/app/`.

---

## Controls

- **Mouse / touch:** drag to orbit 3D previews; scroll or pinch to zoom.
- **Game and quiz:** click or tap, or press **1–4** to answer, **U** to undo a fold in the game, and arrow keys to move between showcase demo tabs.
- **Keyboard:** every button, select, tab and dialog is a native control; focus is visible.
- **Language:** header toggle in the app and showcase; shows Arabic with `dir="rtl"`. Choice is remembered; append `?lang=ar` to force Arabic.
- **Deep links:** `preview.html?tab=studio&lang=ar` opens the Studio demo in Arabic. Studio share links carry project state in the URL.

---

## Folder layout

```
src/app/               routes (home, dielines, learn, studio, tools/*)
src/components/        app UI, tools and Studio
src/components/studio/ Studio workspace, layer inspector, 3D preview
src/lib/engine/        structures, families, boards, dieline geometry, fold, SVG/DXF/PDF
src/lib/tools/         barcode, QR/GS1, cost, nesting, compliance, import, layers, handoff, zip, project
src/lib/i18n/          language plumbing and Arabic phrase maps
docs/                  GitHub Pages site
  preview.html         bilingual showcase
  app/                 generated static export of the app
  assets/              showcase runtime, 3D, media, screenshots, posters, vendor Three.js
  FEATURES.md          feature → code → live URL map
scripts/               data snapshot generator
.github/               CI, issue templates, PR template
```

---

## Honest limits

- CreaseOS is **not a prepress suite**. It does not produce PDF/X, ICC conversions, trapping or overprint, transparency flattening, font outlining, spot/white-ink separations, total-ink checks or ISO 19593-1 processing-step layers. The handoff report records these targets as the printer's responsibility.
- **Estimates are planning aids.** Cost, EPR fee, PPWR empty-space checks and barcode/QR guidance must be confirmed with your converter and compliance adviser. Nothing here is legal advice.
- **Local-first.** Projects, team profiles, language, game and quiz progress are stored in the browser. Clearing site data removes them. Share links expose encoded project state to anyone with the link.
- **Dieline-to-3D** imports DXF, SVG and CF2 outlines; it is not a PDF/AI artwork importer. Studio reads raster images, not layered design files.
- **No cloud features.** No accounts, sync, SSO, comments or server storage.
- **Media.** The demo video is a silent screen recording of the static app. The game and quiz are educational, not certifications.
- **Browsers.** Modern desktop and mobile browsers are supported; 3D previews need WebGL and fall back to static views without it.

---

## Roadmap

- More structures in display, food-service, rigid-box and e-commerce families.
- PDF artwork placement and layer import for Studio.
- Optional prepress export helpers (overprint marks, spot separations, output-intent handoff).
- More board libraries and regional compliance profiles.
- Team feedback improvements for shared projects.

Ideas and votes: [open an issue](https://github.com/M0-AR/creaseos/issues/new/choose).

---

## Licence and commercial use

- **Code, catalog geometry and data, and the showcase:** [PolyForm Noncommercial 1.0.0](LICENSE). Free for noncommercial use; **business, client and production use requires a paid commercial licence**.
- **Documentation and written guides:** [CC BY-NC-SA 4.0](LICENSE-DATA.md).
- **Commercial licensing:** read [COMMERCIAL.md](COMMERCIAL.md) and open the [commercial enquiry form](https://github.com/M0-AR/creaseos/issues/new?template=commercial.yml).
- **Third-party parts** (Three.js, fonts, tools) keep their own licences; see [LICENSE-DATA.md](LICENSE-DATA.md) and `docs/assets/vendor/`.

This is source-available software, not an OSI-approved open-source licence. No commercial licence is granted until written terms are agreed.

---

## Contributing

Bug reports, documentation fixes, translations and focused pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Security issues go through [SECURITY.md](SECURITY.md) privately.

```bash
git clone https://github.com/M0-AR/creaseos.git
cd creaseos
npm ci && npm run typecheck && npm test
```

---

## Citing

If you reference CreaseOS in a paper, course or report, use the metadata in [CITATION.cff](CITATION.cff).

---

## Credits and data sources

- **Three.js** (MIT) for 3D previews, vendored locally in `docs/assets/vendor/`.
- **pdf-lib** (MIT) for browser-side PDF generation; **polygon-clipping** (MIT) for geometry; Next.js, React and Tailwind for the interface.
- **DejaVu Sans** for generated preview images.
- Structure chart definitions, board stock tables and guide content were written and validated for this project and are original to CreaseOS except where a public standard is referenced. Standards such as FEFCO style codes, GS1 barcode and Digital Link specifications, UK EPR and EU PPWR are owned by their respective bodies; this project is not affiliated with or endorsed by them.
- Barcode and GS1 Digital Link logic follows the public GS1 General Specifications; EPR and PPWR tools are estimates based on published rules and are not official calculators.
- Icons/favicon and all product screenshots are original to CreaseOS.

See [LICENSE-DATA.md](LICENSE-DATA.md) for the full data and third-party licence table.
