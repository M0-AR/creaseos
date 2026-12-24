# CreaseOS features — live map

Every row below is a user-facing capability in v1.0.0, where it lives in the code, and exactly how to reach it online. Base URLs:

- Showcase: <https://m0-ar.github.io/creaseos/preview.html>
- App: <https://m0-ar.github.io/creaseos/app/>

Status values: **Live** — usable in the browser on GitHub Pages. **Live (local)** — live, with data stored only in your browser. **Live (browser-dependent)** — live, subject to a normal browser capability.

## 1. Showcase and discovery

| # | Feature | Code location | Online click path | Status |
| --- | --- | --- | --- | --- |
| 1 | Bilingual landing showcase with 15 sections | `docs/preview.html`, `docs/assets/creaseos.js`, `docs/assets/creaseos.css` | Showcase home | Live |
| 2 | Live 3D folded-box hero with orbit, zoom, pause and reduced-motion support; static SVG fallback without WebGL | `docs/assets/fold3d.js`, `docs/assets/creaseos.js` | Showcase home → hero canvas; button **Pause motion** | Live |
| 3 | Real project numbers from generated data (156 structures, 14 families, 32 boards, 9 tools, 3 export formats, 14 categories) | `docs/assets/data.json`, `scripts/gen-showcase-data.ts` | Showcase home → numbers strip | Live |
| 4 | Live embedded demo tabs (library, generator, Studio, mockup tool, barcode generator) with ARIA tabs, keyboard arrows, lazy iframes and deep links | `docs/assets/creaseos.js` `renderDemoTabs`, `selectDemoTab`, `launchDemo` | Showcase → **Live demo** → choose tab → **Launch interactive demo** | Live |
| 5 | Real screen-recording video and GIF with poster | `docs/assets/demo.mp4`, `docs/assets/demo.gif`, `docs/assets/demo-poster.jpg` | Showcase → **Video** | Live |
| 6 | Folding game: 8 missions on the mailer-box dieline, retries, undo, reset, keyboard 1–4 / U, results table against engine angles, local progress | `docs/assets/creaseos.js` `initGame`, `answerGame`, `undoGame`; `docs/assets/fold3d.js` | Showcase → **Game** | Live (local) |
| 7 | Packaging quiz: 4 levels × 8 questions, shuffled options, explanations and sources, pass 6/8 to unlock next level, review deck, keyboard 1–4, local progress | `docs/assets/quiz-data.js`, `docs/assets/creaseos.js` `initQuiz` | Showcase → **Quiz** | Live (local) |
| 8 | English / Arabic toggle with RTL, URL parameter and remembered choice | `docs/assets/creaseos.js` `setLanguage`; app: `src/components/LanguageSwitcher.tsx`, `src/components/Localizer.tsx` | Showcase header **العربية / English**; app header language button | Live (local) |
| 9 | Page directory linking every app screen | `docs/assets/creaseos.js` `renderPages` | Showcase → **All pages** | Live |
| 10 | Social preview images, favicon, canonical, Open Graph, Twitter cards and JSON-LD | `docs/assets/og.jpg`, `docs/assets/social-preview.jpg`, `docs/assets/favicon.svg`, `docs/preview.html` | Share any showcase URL | Live |
| 11 | Showcase redirect at site root, preserving query and hash | `docs/index.html` | <https://m0-ar.github.io/creaseos/> | Live |

## 2. Structure catalog

| # | Feature | Code location | Online click path | Status |
| --- | --- | --- | --- | --- |
| 12 | Home page with search entry, featured structures, families and tools | `src/app/page.tsx` | App → **Home** | Live |
| 13 | 156 parametric structures across 14 families and 15 categories, with ECMA and FEFCO codes where the style has one | `src/lib/engine/structures.ts`, `src/lib/engine/families.ts`, `src/lib/engine/styles/` | App → **Dielines** | Live |
| 14 | Search, family/category filters and structure cards | `src/components/DielineLibrary.tsx`, `src/components/StructureCard.tsx` | App → **Dielines** → search or filter | Live |
| 15 | Structure detail page: flat blank, dimensions, stats, boards, flat/folded 3D | `src/app/dielines/[id]/page.tsx`, `src/components/FoldPreview.tsx` | App → **Dielines** → any card, e.g. `/dielines/reverse-tuck-end/` | Live |
| 16 | Interactive fold preview: click creases or play folding | `src/components/FoldPreview.tsx`, `src/lib/engine/fold.ts` | Any structure page → **3D fold** panel | Live |
| 17 | 32 board stocks with caliper, use and notes, including liquid packaging board and cupstock | `src/lib/engine/boards.ts` | Any structure page → board list; generator → **Board** | Live |
| 18 | One-click jump from a structure to the generator, calculator or Studio | `src/components/StructureCard.tsx`, `src/app/dielines/[id]/page.tsx` | Structure page → action buttons | Live |

## 3. Tools

| # | Feature | Code location | Online click path | Status |
| --- | --- | --- | --- | --- |
| 19 | All-tools index with nine tools | `src/app/tools/page.tsx` | App → **Tools** | Live |
| 20 | Dieline generator: structure, inside/mfg/outside size conventions, units, board, structural options | `src/components/DielineGenerator.tsx`, `src/components/DielineGeneratorClient.tsx`, `src/lib/engine/dieline.ts` | App → **Tools** → `/tools/dieline-generator/` | Live |
| 21 | Dieline generator exports: SVG, DXF and PDF in real millimetres | `src/lib/engine/exports.ts`, `src/lib/engine/svg.ts` | `/tools/dieline-generator/` → **SVG / DXF / PDF** buttons | Live |
| 22 | Dieline generator flat and folded 3D preview | `src/components/FoldPreview.tsx` | `/tools/dieline-generator/` → preview panels | Live |
| 23 | Box size calculator: convert inside, manufacturing and outside dimensions and units | `src/components/BoxSizeCalculator.tsx`, `src/components/BoxSizeCalculatorClient.tsx` | App → **Tools** → `/tools/box-size-calculator/` | Live |
| 24 | Box size calculator: flat blank, part area, blanks per press sheet, shipped size | `src/components/BoxSizeCalculator.tsx`, `src/lib/tools/nesting.ts` | `/tools/box-size-calculator/` results | Live |
| 25 | Barcode generator: EAN-13, UPC-A, ITF-14, Code 128, Code 39, Interleaved 2 of 5 | `src/components/BarcodeGenerator.tsx`, `src/lib/tools/barcode.ts` | App → **Tools** → `/tools/barcode-generator/` | Live |
| 26 | Barcode checks: check digits, X dimension, magnification, height, quiet zones, bearer bars and colours | `src/lib/tools/barcode.ts`, `src/components/BarcodeGenerator.tsx` | `/tools/barcode-generator/` → inputs and preview | Live |
| 27 | Barcode exports: SVG, PDF and PNG | `src/components/BarcodeGenerator.tsx`, `src/lib/client/printOutputs.ts` | `/tools/barcode-generator/` → download buttons | Live |
| 28 | QR generator: text/URL, Wi-Fi, vCard, email, phone and GS1 Digital Link payloads | `src/components/QrGenerator.tsx`, `src/lib/tools/qr.ts`, `src/lib/tools/gs1.ts` | App → **Tools** → `/tools/qr-code-generator/` | Live |
| 29 | GS1 Digital Link builder: GTIN check digit, CPV/lot/serial/expiry qualifiers | `src/lib/tools/gs1.ts`, `src/components/QrGenerator.tsx` | `/tools/qr-code-generator/` → **GS1 Digital Link** | Live |
| 30 | QR styling: ECC, module shapes, colours, frames, caption and optional logo | `src/components/QrGenerator.tsx`, `src/lib/tools/qr.ts` | `/tools/qr-code-generator/` → styling controls | Live |
| 31 | QR exports: SVG, PDF and PNG with minimum reliable size readout | `src/components/QrGenerator.tsx` | `/tools/qr-code-generator/` → download buttons | Live |
| 32 | Cost calculator: press sheet, margins, quantity, spoilage and multiple parts | `src/components/CostCalculator.tsx`, `src/lib/tools/cost.ts`, `src/lib/tools/nesting.ts` | App → **Tools** → `/tools/packaging-cost-calculator/` | Live |
| 33 | Cost calculator: nesting layouts (auto/straight/reversed), blanks per sheet, sheets per run | `src/lib/tools/nesting.ts`, `src/components/CostCalculator.tsx` | `/tools/packaging-cost-calculator/` → **Sheet layout** | Live |
| 34 | Cost calculator: stock, setup, press, tooling, subtotal, run estimate and cost per pack | `src/lib/tools/cost.ts`, `src/components/CostCalculator.tsx` | `/tools/packaging-cost-calculator/` → results | Live |
| 35 | Compliance check: UK packaging EPR fee estimator by material and RAM classification | `src/components/ComplianceTool.tsx`, `src/lib/tools/compliance.ts` | App → **Tools** → `/tools/packaging-compliance-check/` | Live |
| 36 | Compliance check: PPWR empty-space ratio and compliance timeline | `src/lib/tools/compliance.ts`, `src/components/ComplianceTool.tsx` | `/tools/packaging-compliance-check/` → PPWR sections | Live |
| 37 | GS1 Digital Link handoff link from the compliance tool | `src/components/ComplianceTool.tsx` | `/tools/packaging-compliance-check/` → **Create GS1 Digital Link** | Live |
| 38 | Packaging background maker: transparent PNG/WebP upload, built-in sample, gradient backdrops | `src/components/BackgroundMaker.tsx`, `src/lib/client/backdrops.ts` | App → **Tools** → `/tools/packaging-background-maker/` | Live |
| 39 | Background maker: canvas format, product scale/position, shadow and PNG export | `src/components/BackgroundMaker.tsx` | `/tools/packaging-background-maker/` → controls and **Download PNG** | Live |
| 40 | Packaging mockup tool: real folded 3D structure on studio or custom background | `src/components/MockupTool.tsx`, `src/components/Scene3D.tsx` | App → **Tools** → `/tools/packaging-mockup-tool/` | Live |
| 41 | Mockup tool: board material, lighting, shadow, pose, turntable and 1200 px PNG capture | `src/components/MockupTool.tsx`, `src/components/Scene3D.tsx` | `/tools/packaging-mockup-tool/` → controls and **Download PNG** | Live |
| 42 | Dieline-to-3D: import DXF, SVG or CF2 in the browser, or paste file text | `src/components/DielineTo3D.tsx`, `src/lib/tools/import.ts` | App → **Tools** → `/tools/dieline-to-3d/` | Live |
| 43 | Dieline-to-3D: layer-to-role mapping (cut, crease, perforation, glue, ignore), unit override, geometry checks and fold preview | `src/components/DielineTo3D.tsx`, `src/lib/tools/import.ts` | `/tools/dieline-to-3d/` → load sample file or your own | Live |
| 44 | Dieline-to-3D: re-export corrected result as SVG, DXF or PDF | `src/components/DielineTo3D.tsx`, `src/lib/engine/exports.ts` | `/tools/dieline-to-3d/` → export buttons | Live |

## 4. Artwork Studio

Open the Studio at <https://m0-ar.github.io/creaseos/app/studio/>. The **Design**, **Project, revisions & team** and **Outputs** tabs hold the features below.

| # | Feature | Code location | Online click path | Status |
| --- | --- | --- | --- | --- |
| 45 | Project workspace: new, duplicate, rename, delete, list, autosave, import/export `.creaseos.json` | `src/components/studio/StudioApp.tsx`, `src/lib/tools/project.ts` | App → **Studio** → project toolbar | Live (local) |
| 46 | Structure, dimension and board controls for the project | `src/components/studio/StudioApp.tsx` | Studio → **Design** → **Structure** card | Live (local) |
| 47 | Artwork layers: text, colour block, image upload, barcode and QR | `src/components/studio/StudioApp.tsx`, `src/lib/tools/layers.ts` | Studio → **Design** → **Layers** → **+ Text / + Block / + Image / + Barcode / + QR** | Live (local) |
| 48 | Per-panel or whole-blank placement, fit modes, position, size, rotation, opacity, bleed fill | `src/components/studio/LayerInspector.tsx`, `src/lib/tools/layers.ts` | Studio → select a layer → **Inspector** | Live (local) |
| 49 | Layer visibility, lock, reorder, duplicate and delete | `src/components/studio/StudioApp.tsx`, `src/components/studio/LayerInspector.tsx` | Studio → **Layers** list and **Inspector** | Live (local) |
| 50 | Brand colours and print palette | `src/components/studio/StudioApp.tsx`, `src/lib/tools/layers.ts` | Studio → **Design** → brand colour swatches | Live (local) |
| 51 | 2D proof with dieline overlay and 3D fold preview of the current project | `src/components/studio/StudioApp.tsx`, `src/components/studio/StudioPreview3D.tsx` | Studio → **Design** → **2D proof / 3D fold** | Live (local) |
| 52 | Print checks: fonts, image resolution, bleed, safe area, contrast, barcodes/QR, geometry | `src/lib/tools/layers.ts`, `src/components/studio/StudioApp.tsx` | Studio → **Design** → **Print checks** | Live (local) |
| 53 | 3D scene controls: background, lighting, shadow, exposure, rotation, aspect, transparent toggle | `src/components/studio/StudioPreview3D.tsx`, `src/components/studio/StudioApp.tsx` | Studio → **Design** → 3D scene controls | Live (local) |
| 54 | Project materials and finishes targets, and production handoff fields (route, print condition, ICC target, PDF/X target, trapping owner, white ink, total ink, notes) | `src/components/studio/StudioApp.tsx`, `src/lib/tools/handoff.ts` | Studio → **Project, revisions & team** | Live (local) |
| 55 | Revisions: create, restore, duplicate and delete | `src/lib/tools/project.ts`, `src/components/studio/StudioApp.tsx` | Studio → **Project, revisions & team** → **Revisions** | Live (local) |
| 56 | Approvals with status, approver and note | `src/lib/tools/project.ts`, `src/components/studio/StudioApp.tsx` | Studio → **Project, revisions & team** → **Approval** | Live (local) |
| 57 | Local team profiles stored in the browser | `src/lib/tools/project.ts`, `src/components/studio/StudioApp.tsx` | Studio → **Project, revisions & team** → **Team** | Live (local) |
| 58 | Share link encoding project state in the URL, with copy feedback | `src/lib/tools/project.ts` `shareLink`, `src/components/studio/StudioApp.tsx` | Studio → **Outputs** → **Share link** | Live |
| 59 | Production handoff report with readiness, exported as TXT and PDF | `src/lib/tools/handoff.ts`, `src/lib/tools/handoffPdf.ts`, `src/components/studio/StudioApp.tsx` | Studio → **Outputs** → handoff report buttons | Live |
| 60 | Dieline and print exports: dieline SVG/DXF/PDF, print SVG/PDF, artwork PNG | `src/lib/engine/exports.ts`, `src/lib/client/printSvg.ts`, `src/lib/client/printOutputs.ts` | Studio → **Outputs** → export buttons | Live |
| 61 | Proof pack ZIP bundling dieline, print files, artwork PNG, proof PDF, handoff, sheet layout and project backup | `src/lib/tools/zip.ts`, `src/components/studio/StudioApp.tsx` | Studio → **Outputs** → **Full proof pack (.zip)** | Live |
| 62 | Press sheet layout: sheet presets, margins, nesting, sheet SVG and PDF | `src/lib/tools/nesting.ts`, `src/components/studio/StudioApp.tsx` | Studio → **Outputs** → **Press sheet** | Live |
| 63 | GLB export of the folded 3D model | `src/lib/client/glb.ts`, `src/components/studio/StudioApp.tsx` | Studio → **Outputs** → **GLB** | Live |
| 64 | SKU batch: CSV/TSV rows generate per-SKU dieline SVG/DXF files and a report ZIP | `src/components/studio/StudioApp.tsx`, `src/lib/tools/zip.ts` | Studio → **Outputs** → **SKU batch** | Live (local) |

## 5. Learning, languages and platform

| # | Feature | Code location | Online click path | Status |
| --- | --- | --- | --- | --- |
| 65 | Learn hub with practical packaging, prepress, tool and compliance guides | `src/app/learn/page.tsx` | App → **Learn** | Live |
| 66 | Complete Arabic interface with RTL layout, sizes kept in written order, and translated catalog, panel names, tools and Studio | `src/lib/i18n/*`, `src/components/Localizer.tsx`, `src/app/globals.css` | App header → **العربية**; or append `?lang=ar` | Live (local) |
| 67 | Static export with trailing slashes, `/creaseos/app` base path and offline reuse after load | `next.config.ts`, `docs/app/` | Open any app page; reload works from static files | Live |
| 68 | Unit test suite (35 files, 2,034 tests) | `src/lib/**/__tests__` | Run `npm test` | Live |
| 69 | Showcase game and quiz progress plus app language/projects in local storage | `docs/assets/creaseos.js`, `src/lib/i18n/language.ts`, `src/lib/tools/project.ts` | Use the features, then reload the page | Live (local) |

## 6. Product images, presets, scenes and content

| # | Feature | Code location | Online click path | Status |
| --- | --- | --- | --- | --- |
| 70 | 673 named size presets for real products (e.g. "Perfume 50 ml", "Pizza 12 in", "Milk 1 L") | `src/lib/engine/presets.ts` | Structure page → **Size presets**; generator → **Size preset** | Live |
| 71 | Labels and containers: can sleeve, bottle and wine labels, jar labels, squeeze tube, stand-up pouch, pillow pack, lip balm and candle labels, wrapping round a 3D body | `src/lib/engine/styles/containers.ts`, `src/lib/client/containerMesh.ts` | App → **Dielines** → Labels & containers | Live |
| 72 | 13 invented sample brands that dress any structure with original artwork (Studio layers) | `src/lib/art/` | Studio → **Sample brands**; mockup tool → **Sample artwork** | Live |
| 73 | Product photo of every structure, rendered from the engine | `scripts/render-packs.mjs`, `public/packs/` | Dielines cards, structure pages, home page | Live |
| 74 | 24 lit scene presets and 6 motion presets with MP4/WebM recording on the device | `src/lib/client/scenes.ts`, `motion.ts`, `recorder.ts` | `/tools/packaging-mockup-tool/` | Live |
| 75 | Home page with a live 3D frame (flat, fold, photo, spin), a shelf of packs and a scene gallery | `src/components/home/HomeHero.tsx`, `src/app/page.tsx` | App → **Home** | Live |
| 76 | "Choose what you're making" use-case groups in the library | `src/lib/content/usecases.ts` | App → **Dielines** | Live |
| 77 | 8 industry guides and a 92-term glossary | `src/lib/content/`, `src/app/industries`, `src/app/glossary` | App → **Industries**, **Glossary** | Live |
| 78 | `llms.txt` site summary for AI assistants | `scripts/gen-llms.ts`, `docs/llms.txt` | <https://m0-ar.github.io/creaseos/llms.txt> | Live |
| 79 | Mockups library: every product photo in 14 families, with search and links to the mockup tool and Studio | `src/app/mockups`, `src/components/MockupLibrary.tsx`, `src/lib/content/mockupFamilies.ts` | App → **Mockups** | Live |
| 80 | Library filters: standard, material, features, size, industry and sort, with live counts | `src/lib/engine/facets.ts`, `src/components/DielineLibrary.tsx` | App → **Dielines** | Live |
| 81 | Inside, manufacturer's and outside sizes measured from each structure's real geometry | `src/lib/engine/sizes.ts` | Generator, box size calculator, structure pages | Live |
| 82 | Generator with the flat blank and a branded 3D preview side by side; card-deck size helper | `src/components/DielineGenerator.tsx`, `src/lib/tools/cardDeck.ts` | `/tools/dieline-generator/` | Live |
| 83 | 8 more containers: perfume atomizer, dropper bottle, square and hex jars, food tin, vial, condiment bottle, gallon jug | `src/lib/engine/styles/containers.ts`, `src/lib/client/containerMesh.ts` | App → **Dielines** → Labels & containers | Live |
| 84 | CF2 die-maker export; XJDF 2.2 and JDF 1.8 job tickets (in the proof pack) | `src/lib/engine/exports.ts`, `src/lib/tools/jobTicket.ts` | Generator → **CF2**; Studio → **Outputs** | Live |
| 85 | Packaging standards, seasonal bundles and launch showcases | `src/app/standards`, `src/app/seasonal`, `src/app/showcase`, `src/lib/content/` | Footer and Learn | Live |

## Not available online (and why)

| Item | Reason |
| --- | --- |
| Paid commercial checkout | No payment processor is connected by design; commercial terms are agreed in writing via a GitHub issue. |
| User accounts, cloud sync, SSO or server-side storage | CreaseOS is a static client-side app with no backend; projects stay in browser storage. |
| PDF/X, ICC conversion, trapping/overprint, ISO 19593-1 processing-step layers | Out of scope for v1.0.0; the handoff report records these as printer/prepress responsibilities. |
| Turntable video recording | The Studio and mockup tool animate a turntable for inspection, but v1.0.0 does not encode video files. |
| Automatic translation of user-entered project names and notes | User content is kept exactly as typed. |

## Verification snapshot

- Typecheck: `npm run typecheck` — passed.
- Tests: `npm test` — 13 files, 825 tests passed.
- Build: `NEXT_PUBLIC_BASE_PATH=/creaseos/app npm run build` — 117 static HTML pages exported.
- Browser checks: every route opens in English and Arabic at 1920 × 1080 and 390 × 844 with no console errors and nothing wider than the screen; every export downloads a valid file in both languages; showcase tabs, game, quiz and language switching verified. Full results: [AUDIT-2026-12-23.md](AUDIT-2026-12-23.md).
