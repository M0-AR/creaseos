# Packaging coverage plan (2026-12-24)

Goal: CreaseOS should cover the packaging structures used across every market, from milk cartons and perfume boxes to medicine cartons, food service, corrugated shipping and rigid gift boxes. Where something cannot be made from a flat die-cut blank, the app should say so honestly instead of faking it.

This plan is based on seven research passes (sources at the end). Each structure lists the code from the official catalogue where one exists:
- ECMA Code of Folding Carton Design Styles, revised edition 2009 (the latest confirmed edition)
- FEFCO Code, 12th edition 2022 (current)

## 1. What the app has today

100 structures in 13 groups: tuck-end cartons (6), sleeves (15), mailers (6), shipping (7), trays (16), display (6), food (10), bags (6), cards (10), rigid (5), carriers (4), merchandise (5), folders (4).

## Status (2026-12-24)

- Built: all of section 2, and 39 of the structures in section 3 (139 structures now). The list of new styles is in CHANGELOG.md.
- Also fixed while building: edges where two flaps touch without a crease are now knife cuts. Before, the outline merge erased them, so the FEFCO 0201 shipping box had no flap slots. A panel's `joins` can mark such an edge as a crease (gable-top gussets) or as one piece of board (pillow-box curve strips).
- Separate pieces can be turned in 3D (`b.root(id, { rotate })`), so partition strips stand up.
- Still open:
  - wine carton crash-lock hook details, the bliss box, the rigid magnet book box as one folded piece, CD digipak tray, and a sandwich wedge with a film window;
  - curved creases, which the engine approximates with short straight hinges;
  - glue areas and non-printing guide lines on wraps;
  - Studio checks for Braille, DataMatrix and EU PPWR empty space.
- Paper cup, cone sleeve and pillow box are shown flat in 3D, because the engine cannot bend board into a curve.

## 2. Engine features (built)

Every professional tool has these, and many structures need them:

| Feature | Needed by | Rule used |
|---|---|---|
| Cut-outs inside a panel (holes) | Windows, euro hang slots, thumb notches, dispenser openings, hand holes, vents | Window ≥ 15 mm from creases and cuts (Pack.ly); euro slot 32 × 10 mm with ≥ 12 mm board above it (supplier figure) |
| Perforation, tear line, partial cut, reverse crease | Tear-off shelf-ready fronts, dispensers, tamper-evident tabs, tear strips | Line names follow ISO 19593-1 processing steps: Cutting, Creasing, Perforating, PartialCutting, ReverseCreasing |
| Geometry checker for every structure | All | Every crease lies on an edge of both panels it joins; the blank builds at minimum, default and maximum sizes; the folded pack has the expected size |

## 3. Structures to add

### A. Folding cartons (ECMA group A, C, F)
- Crash-lock bottom with tuck top: ECMA A60.20.00.03, with glued 45° corner triangles. The existing "Auto-lock bottom carton" is a simplified four-flap base.
- Snap-lock 1-2-3 bottom with tuck top: ECMA A55.20.01.03.
- Hang-tab tuck carton with euro slot: ECMA A20.21 (tuck with extended back panel).
- Window carton: reverse tuck end with a window in the front panel.
- Playing-card tuck box with thumb notch.
- Hexagon and octagon tuck cartons (perfume, candles): ECMA group C.
- Triangular prism carton (chocolate bars): ECMA group D.
- Hinge-lid flip-top carton with inner frame (mints, cards).
- Pillow box: ECMA F70.01.00.00 (curve depth ≤ about 20% of the chord, so the crease stays within 45°).
- Wine carton (tall crash-lock carton with neck insert).
- Bottle insert / neck holder for perfume and wine (insert cuts ≥ 10 mm from creases).
- Tissue dispenser carton (perforated oval opening).
- Tear-off dispenser carton (tea, gloves).
- Blister card: ECMA F80.

### B. Food, food service and liquid
- Gable-top milk / juice carton (Pure-Pak / Tetra Rex style): 70 × 70 mm base for 1 L, 45° gusset creases, sealed fin. Code: ECMA A10.75 style.
- Fries scoop, Chinese take-out pail, popcorn box, sandwich wedge.
- Paper cup side wall and bottom disc; cone sleeve. Formulas: slant m = √(h² + (R−r)²), outer radius M = m·R/(R−r), sector angle = 360°·(R−r)/m.

### C. Corrugated and transport (FEFCO)
- 0204 centre special slotted container.
- 0711 and 0713 crash-lock bottom boxes.
- 0406 wrap-around blank; 0409 five-panel wrap.
- 0930-series slotted partition sets (slot width = board thickness).
- 0900-series pads.
- Shelf-ready tray with tear-perforated front (FEFCO 08 series); tray and hood.
- Produce tray with corner posts and vent holes.
- Octabin (8-sided bulk bin).
- End caps for appliances and furniture.

### D. Rigid and retail
- Rigid lid-and-base as core pieces plus wrap paper (turn-in 15 mm default).
- Rigid book box with magnet pockets.
- Matchbox / drawer with ribbon slot (FEFCO 05 series).
- CD wallet / digipak.

## 4. Not made from a flat die-cut blank

The app lists these honestly and does not fake them:
- Molded pulp: egg boxes, fruit trays, phone inserts. They are formed in a mould.
- Aseptic bricks (Tetra Brik, Tetra Top). They are formed from a reel on the filling machine.
- Spiral and convolute paper tubes and composite cans. The app can give their label wrap and end discs only.
- Pressed or thermoformed trays, vacuum-formed PET inserts, EVA foam inserts.

## 5. Rules for later checks (Studio)

- **Medicine (EU Directive 2001/83/EC Art. 56a; ISO 17351):** product name in Braille on the outer pack. Dot height 0.20 mm; Marburg Medium spacing 2.5 mm within a cell, 6.0 mm between characters, 10.0 mm between lines. Keep the Braille clear of creases and glue flaps. Add a GS1 DataMatrix plus human-readable data, and a tamper feature on both ends (EU 2016/161).
- **Barcodes (GS1):** EAN-13 at 80–200% of nominal, quiet zones 11X left and 7X right, never over a fold.
- **EU PPWR (Regulation 2025/40):**
  - Applies from 12 Aug 2026.
  - Food-contact PFAS limits apply from the same date.
  - Empty space ≤ 50% for e-commerce, grouped and transport packs, and minimisation, both from 2030.
  - Harmonised sorting labels from 2028 at the earliest.
- **Gulf markets:** Saudi food labels must be in Arabic (SFDA).

## Sources

- ECMA 2009 catalogue: https://www.cagstans.ch/wp-content/uploads/2017/04/ECMA-Code-Katalog.pdf ; https://www.engview.com/en/ecma-codes-explained
- FEFCO 12th edition: https://www.fefco.org/node/541 ; Esko style catalog https://docs.esko.com/docs/en-us/artioscadenterprise/18/otherdocs/StyleCatalogReference.pdf
- Market sectors: https://www.tetrapak.com ; https://www.elopak.com/pure-pak-classic ; https://www.graphicpkg.com ; https://www.huhtamaki.com ; https://en.wikipedia.org/wiki/Shelf-ready_packaging ; https://en.wikipedia.org/wiki/Oyster_pail
- Construction:
  - https://www.pack.ly/en/blog/post/dieline-1-2-3-bottom-box-auto-bottom-box
  - https://www.pack.ly/en/blog/post/packaging-design-windowing-and-holders
  - https://patents.google.com/patent/US5975414 (gable top)
  - https://patents.google.com/patent/US2569335 (crash-lock)
  - https://arxiv.org/html/2410.17593v1 (curved creases)
  - https://raw.org/fab/templates/printable-cone-template-generator/
- Rigid and specialty: https://onocustomboxes.com/blog/rigid-box-dieline-dimensions-sizes/ ; https://boxdielines.com/dielines/hanging-tab-retail-box
- Line types: ISO 19593-1 https://www.iso.org/standard/65428.html
- Regulations:
  - https://environment.ec.europa.eu/news/new-eu-rules-packaging-enter-application-2026-08-11_en
  - https://www.iso.org/standard/59616.html
  - https://gs1uk.org/knowledge-hub/barcodes/how-big-should-a-point-of-sale-barcode-be
  - https://www.sfda.gov.sa/en/faq/it-allowed-write-food-product-label-english-only
