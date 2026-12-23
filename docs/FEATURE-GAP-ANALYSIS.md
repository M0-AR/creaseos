# CreaseOS feature inventory and known gaps

This page records what v1.0.0 ships, how each part can be checked live, and what is deliberately out of scope. It replaces the earlier working gap list and is kept in sync with `docs/FEATURES.md`.

## 1. What ships in v1.0.0

| Area | Included |
| --- | --- |
| Catalog | 100 parametric packaging structures across 13 families, 14 catalog categories, 30 board stocks, search and family filters, structure pages with flat blank, 3D fold preview, dimensions, boards and exports |
| Dieline generator | Structure, inside/manufacturing/outside conventions, mm/cm/inch units, board stock, structural options, flat and folded 3D preview, SVG/DXF/PDF export |
| Box size calculator | Conversions between inside, manufacturing and outside dimensions, flat blank preview, board selection, blanks per sheet and shipped size |
| Barcode generator | EAN-13, UPC-A, ITF-14, Code 128, Code 39 and Interleaved 2 of 5; check digits, X-dimension, magnification, bar height, quiet zones, bearer bars, colours, SVG/PDF/PNG export |
| QR code generator | Text/URL, Wi-Fi, vCard, email, phone and GS1 Digital Link payloads with GTIN check digit, CPV/lot/serial/expiry, module shapes, colours, frames, logo support and SVG/PDF/PNG export |
| Cost calculator | Structure and options, press sheet and margins, quantity and overs, nesting per sheet for multiple parts, stock/setup/press/tooling rates, run estimate and cost per pack |
| Compliance check | UK packaging EPR fee estimate by material and RAM classification, PPWR empty-space ratio check and PPWR compliance timeline |
| Background maker | Transparent PNG/WebP product image, gradient backgrounds, canvas formats, product scale and position, PNG export |
| Mockup tool | Folded 3D package in studio/custom backgrounds, lighting, shadows, rotation, square PNG render at 1200 px |
| Dieline-to-3D | DXF/SVG/CF2 import in the browser, unit override, layer-to-role mapping (cut, crease, perforation, glue, ignore), geometry checks and fold playback |
| Artwork Studio | Local projects, artwork layers (image, text, colour block, barcode, QR), per-panel or whole-blank placement, fit modes, transformations, bleed fill, layer visibility/lock/order, brand colours, print checks, 3D scene, PNG/JPEG renders, GLB export, a turntable toggle, sheet layout, SKU batches, revisions, approvals, team profiles, handoff report (TXT/PDF), proof pack ZIP, `.creaseos.json` import/export and share links |
| Learn hub | Practical guides for structures, dimensions, boards, export formats, prepress checks, nesting, SKU batches and compliance |
| Languages | English and Arabic with full right-to-left layout, remembered language choice and translated catalog, tools, Studio and guides |
| Distribution | Static export under `/creaseos/app/`, bilingual showcase page, documentation, CI workflow and GitHub Pages hosting |

## 2. Known gaps and honest limits

- **Not a CAD or prepress replacement.** Studio does not generate PDF/X, ICC colour conversions, trapping or overprint, transparency flattening, font outlining, white-ink/spot separations, total-ink calculations or ISO 19593-1 processing-step layers. The handoff report states these boundaries for the printer.
- **Estimates, not official results.** EPR fees, PPWR empty-space checks, cost estimates and barcode/QR guidance are planning aids. Confirm with current regulations, your compliance adviser and your converter before production.
- **Local-first storage.** Projects, game progress and quiz progress live in browser storage. Clearing site data removes them. Share links encode project state in the URL and should be treated as public links.
- **Browser support.** Modern desktop and mobile browsers are supported. WebGL 3D features fall back to static previews when WebGL is unavailable.
- **Catalog breadth.** 100 structures and 30 boards cover common cartons, mailers, trays, sleeves, displays, bags, rigid boxes and carriers. Specialised polygon, container, device, food-service and rigid-box variants can be added over time.
- **Import scope.** Dieline-to-3D accepts DXF, SVG and CF2 outlines for layer mapping and folding; it is not a full PDF artwork importer. Studio reads raster images, not layered PDF/AI files.
- **Cloud features.** There are no accounts, cloud sync, SSO, billing, team workspaces, comments or cloud storage.
- **Generated media.** The showcase demo video is a real silent screen recording made from the static app. The game and quiz are educational demonstrations, not certifications.
- **Licence.** CreaseOS is source-available under PolyForm Noncommercial 1.0.0, not an OSI open-source licence. Commercial use requires a paid licence.

## 3. How to verify a claim

Every row in [FEATURES.md](FEATURES.md) lists the live path and the code location. Open the live showcase at <https://m0-ar.github.io/creaseos/preview.html> or the app at <https://m0-ar.github.io/creaseos/app/> and follow the path. If a claim is not listed there, treat it as not part of the release.
