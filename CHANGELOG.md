# Changelog

All notable changes to CreaseOS are documented in this file.

## [Unreleased]

### Fixed

- Mockup tool: the ground shadow rendered solid black and tall packs were cut off at the top; the camera now frames the whole folded pack.
- Studio 3D: orbiting now turns around the folded pack instead of the flat blank's centre.
- Studio 3D: artwork is shown on the outside of the pack and reads the right way (it was inside and mirrored).
- Arabic structure pages no longer freeze a few seconds after opening (tab-title translation loop).
- Dieline generator: the page heading and link now follow the structure and board you pick.
- Phones: Dielines and Tools are reachable from the header, nothing is wider than the screen, and the Studio project name is no longer clipped.
- A real "Page not found" page with links back into the app.
- Studio: "Dieline PDF" is named after the project like the other outputs.

### Improved

- Arabic: sizes such as 90 × 60 × 150 mm read in written order; "crease" is تكسير (the print-shop term); every panel name, dimension label, validation message, handoff option and remaining label is translated; Arabic plurals for board counts.
- New Studio layers go on the front panel when nothing is selected, and new projects are named in the interface language.
- Catalog search finds structures by their Arabic names too.
- Upload fields use one labelled, translated file picker.
- View and section switches tell screen readers which one is on.

See [docs/AUDIT-2026-12-23.md](docs/AUDIT-2026-12-23.md) for the full audit.

## [1.0.0] — 2026-12-23

### Added

- Public source-available release of CreaseOS with a bilingual English/Arabic right-to-left web app.
- Parametric geometry engine with 100 packaging structures across 13 families and 30 board stocks.
- Nine browser tools: dieline generator, box size calculator, barcode generator, QR code generator with GS1 Digital Link, packaging cost calculator, packaging compliance and EPR check, packaging background maker, packaging mockup tool and dieline-to-3D checker.
- Artwork Studio with layers, print checks, 3D fold preview, revisions and approvals, production handoff report, proof pack ZIP, sheet layouts, SKU batches and local project storage.
- Interactive showcase with live embedded demo tabs, 3D folding hero, an eight-mission folding game and a four-level quiz.
- Full static export for GitHub Pages, documentation, guides and legal/community files.

### Known limits

- Prepress output is geometry and artwork guidance, not PDF/X, ICC conversion, trapping or ISO 19593-1 export.
- Cost and compliance figures are planning estimates, not official quotes or legal advice.
- Projects are stored in browser local storage; there is no account or cloud sync.
