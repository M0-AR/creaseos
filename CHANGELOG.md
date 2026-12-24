# Changelog

All notable changes to CreaseOS are documented in this file.

## [Unreleased]

### Added

- Product photos of every structure, rendered by the engine with 13 invented sample brands, on the home page, cards and structure pages.
- Home page: a live 3D frame (flat, fold, photo, spin), a shelf of packs, every family with a picture, and a scene gallery.
- Labels and containers family: can sleeve, bottle and wine labels, jar labels, squeeze tube, stand-up pouch, pillow pack, lip balm and candle-jar labels. The label wraps round a 3D can, bottle, jar, tube or pouch; paper cups and cones now show as real cups.
- 673 named size presets for real products, on structure pages and in the generator.
- Mockups library page; library filters by standard, material, features, size and industry, with sorting.
- Sizes measured from each structure's real geometry (inside, manufacturer's, outside), and a card-deck size helper.
- Generator shows the flat blank and a branded 3D preview side by side.
- Eight more containers: perfume atomizer, dropper bottle, square and hex jars, food tin, vial, condiment bottle and gallon jug (156 structures in all).
- CF2 die file export and XJDF 2.2 / JDF 1.8 job tickets (validated against the CIP4 schemas); both are in the Studio proof pack.
- Packaging standards, seasonal bundles (Ramadan and Eid first) and three launch showcases.
- Mockup tool: 24 scene presets, 6 motion presets, MP4/WebM video recording, transparent PNG, sample artwork, and links that open a given structure, scene and size.
- Studio: sample brands that dress every panel in one step, with undo.
- Industry guides (8), a glossary (92 terms), "Choose what you're making" groups in the library, and `llms.txt`.
- Structure pages: product photo, outside size, size presets, line-type legend, the guides that use the structure, and similar structures.
- 48 new structures (148 in all), researched against the ECMA and FEFCO catalogues: crash-lock (ECMA A60) and snap-lock 1-2-3 (ECMA A55) cartons, hang-tab carton with euro slot, window carton, playing-card box, flip-top with collar, tamper-evident pharma carton, hexagon, octagon and triangle cartons, pillow box (ECMA F70), perfume and wine cartons with neck inserts, tissue and tear-off dispenser cartons, gable-top milk carton, fries scoop, take-out pail, popcorn box, sandwich wedge, paper cup and cone sleeve, FEFCO 0204, 0711, 0713, 0406, 0409 and 0900, partition set, scored pad, shelf-ready tear-off tray, produce tray, octabin, end caps, rigid set-up box and book-box production files, matchbox drawer with ribbon, CD wallet and blister card (ECMA F80).
- Liquid packaging board 315 gsm and cupstock 280 gsm.
- Cut-outs inside panels (windows, hang slots, thumb notches, hand holes, vents) in the 2D view, 3D view and every export.
- Perforation, tear, partial-cut and reverse-crease lines, exported as their own SVG and DXF layers named after ISO 19593-1 processing steps; imported perforation layers are now drawn too.
- Separate pieces can be turned in 3D, so partition strips and the flip-top carton stand upright.
- A geometry checker runs on every structure at minimum, default, maximum and random sizes: creases lie on both panels' edges, panels do not overlap on the sheet and cut-outs stay inside their panel.

### Fixed

- Edges where two flaps touch without a crease are now cut. The outline merge had erased them, so the FEFCO 0201 shipping box had no flap slots, and the auto-lock bottom carton and rigid tray had joined flaps.
- Open cut lines in imported files are now drawn (they were counted in the knife length but not shown).
- Importing CreaseOS's own SVG read creases as cuts and rejected flap slots; the importer now knows ISO 19593-1 layer names and treats cuts inside the outline as slits.
- Studio print checks: vector logos are no longer checked as rasters, dpi is no longer rounded up, rotated text is measured by its turned footprint, and every check now has Arabic.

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
