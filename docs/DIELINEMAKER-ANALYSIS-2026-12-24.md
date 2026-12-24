# DielineMaker product analysis and build plan (2026-12-24)

Source: a Playwright walk of the public pages of https://dielinemaker.com on 24 December 2026, the site's own `llms.txt`, and the earlier research in `COMPETITIVE-RESEARCH-2026.md` (features, prices and limits). The editor (`/create`) and 3D studio (`/studio`) need a Google sign-in, so their inside was judged from public pages and documentation only.

**Rule for building:** CreaseOS builds the same kind of product with its own code, artwork, brands, words and look. Nothing is copied from DielineMaker: not its code, product photos, sample brands, text or page design.

## 1. What the product is

A browser packaging studio with four connected parts, all built on one parametric engine:

1. **Dieline templates.** 1,058 parametric structures in 15 families. Each has several named size presets, which is how they count 7,315 "templates". 1,363 templates carry FEFCO or ECMA codes.
2. **Editor.** Artwork on every panel, text in 24 typefaces, photos, barcodes and QR codes, bleed and safe-zone checks, preflight.
3. **3D studio.** The folded pack in one of 133 lit scene presets, stills up to 8K, video with 6 motion presets, GLB and USDZ export, AR.
4. **Mockups.** The same 7,315 templates sold as "mockups", plus non-box products: pouches, cans, bottles, jars, tubes, cups, labels, T-shirts, tote bags, phones, badges, books.

Business model: free to design with Google sign-in. Free downloads are watermarked, with one every 8 hours. Dieline files need Pro. The pricing page showed Lite $7.99, Pro $14.99 per seat and Business $28 per seat on 24 December, while the home page carried a Black Friday banner and `llms.txt` still listed $9.99 / $19.99 / $39.99.

## 2. Why it looks so good: the product images

The site sells with **photo-real renders of its own templates, wearing artwork for invented brands**. Every image is made by its own engine, not a photo shoot.

- **Hero:** eight floating packs around the headline, each tagged like a spec label: "01 Reverse tuck end · ECMA A20.20.03.01", "06 Pizza box · FEFCO 0427". In the middle is a live 3D frame that unfolds and folds a pack. Under it are tabs (Dieline, Mockup, AR, Photo, Video) and a carousel ("Mailer box 1/8").
- **Category chips** with small product thumbnails (mailer boxes, stand-up pouches, bottle labels, shipping cartons, cans, pillow boxes, rigid gift boxes, paper cups).
- **Scene gallery:** the packs staged in styled scenes with props and natural light ("Linen editorial", "Botanical stone", "Midnight stone"), 133 presets in all.
- **Brand sets:** one invented brand across several packs (a burger chain with clamshell, fries scoop, cup and bag).
- **Detail pages:** every template has a preview render, a flat dieline, a spec table (inside, outside and blank size, board, area) and "60 ready-made options".
- Images are WebP, served in two sizes (720 px tall for the hero and 170 px for thumbnails), with a version stamp for cache-busting.

## 3. Page map

| Page | What it does |
| --- | --- |
| `/` | Hero with floating packs and live 3D frame; how it works in 4 steps; template families with counts; scene gallery; "built for production" feature grid; motion; comparison table; FAQ; final call to action; large footer |
| `/dielines` | Library: counts, "Choose what you're making" use-case groups (envelopes, cones, door hangers, cereal boxes…), search, family filters |
| `/dielines/<id>` | Preview render, size summary, flat dieline (watermarked), spec table, size presets, download buttons (locked), similar templates |
| `/mockups`, `/mockups/<id>` | Mockup library by product type; sample brands on each model; "use this mockup" |
| `/create`, `/studio` | Editor and 3D studio (sign-in) |
| `/tools/*` | 8 free tools: dieline generator, 3D mockup, barcode, QR, box size, dieline to 3D, background maker, cost calculator |
| `/custom-dielines` | Draw a structure, adapt a template, import a supplier file, or request a bespoke design |
| `/learn`, `/blog`, `/glossary`, `/standards`, `/industries`, `/seasonal`, `/videos`, `/showcase/*` | Content: wiki, guides, packaging by industry, glossary, standards, seasonal bundles, demo videos, example launches |
| `/best`, `/alternatives`, `/compare` | Comparison and "best tools" pages |
| `/pricing`, `/account`, `/about`, legal | Plans, account, company |
| `llms.txt`, `.md` versions of every page | Machine-readable copies for AI assistants and search |

## 4. CreaseOS against DielineMaker

| Area | DielineMaker | CreaseOS today | Gap |
| --- | --- | --- | --- |
| Structures | 1,058 structures, 15 families | 139 structures, 13 families | Add size presets per structure; more structures; container and device families |
| Templates (size presets) | 7,315 | None (one default size each) | Add 3–8 named presets per structure |
| Product images | Photo-real renders with invented brands everywhere | Flat dieline cards and a plain 3D view | **Biggest visual gap**: render pipeline, original sample brands, hero and thumbnails |
| Non-box products | Pouches, cans, bottles, jars, tubes, cups, labels, apparel, devices | Box structures only | Procedural models (cans, bottles, jars, tubes, cups, pouches) with label wraps; apparel and devices would need 3D model files |
| Scenes | 133 presets with props and light | A few backgrounds in the mockup tool | Scene presets: backdrop, floor, light rig, props, camera |
| Motion and video | 6 presets, MP4/WebM | None | Turntable, fold-up, unbox, float, drop-and-settle; record with WebCodecs |
| 3D export | GLB, USDZ, AR | GLB | USDZ and AR later |
| Editor | Full | Full Studio (layers, text, images, barcode, QR, print checks, handoff report) | Comparable |
| Exports | PDF, AI handoff, SVG, DXF, CF2, press sheets, XJDF/JDF | PDF, SVG, DXF, PNG, GLB, proof pack; ISO 19593 layer names in SVG/DXF | CF2 export; spot-colour separations in PDF |
| Free tools | 8 | 9 (adds compliance check) | Even |
| Content | Wiki, guides, glossary, standards, industries, seasonal, videos, showcase | Learn hub | Industry guides, glossary, standards pages |
| Language | English | English and Arabic | CreaseOS ahead |
| Account | Google sign-in required | None; everything local | CreaseOS ahead, by design |
| Price | Paid downloads | Free | CreaseOS ahead |

## Status (2026-12-24, end of day)

All seven phases are built: product images for every structure with 13 invented brands (phase 1), the new home page (2), 639 size presets (3), nine label and container structures with 3D wraps (4), 24 scenes, 6 motions and video recording (5), richer structure pages and library groups (6), and industry guides, a glossary and `llms.txt` (7). CreaseOS now has 148 structures in 14 families. Still not built: apparel and device mockups, AR and USDZ, CF2 export.

## 5. Build plan, in order

Each phase ends with tests, a build and a walk in English and Arabic, like the structure work.

1. **Product image pipeline.** A local script that renders every structure folded, with original artwork, in a lit studio scene, as WebP in two sizes, using the existing three.js engine. A set of invented CreaseOS sample brands with original vector artwork. Then use the images on the home page, structure cards and detail pages.
2. **Home page hero.** Floating rendered packs with code tags around the headline. A live 3D frame with Dieline, Mockup, Photo and Video tabs and a carousel of packs.
3. **Size presets.** 3–8 named presets per structure ("Perfume 50 ml", "1 L milk", "A5 mailer"), with a preset picker on detail pages and in the generator.
4. **Containers.** Procedural cans, bottles, jars, tubes, cups and pouches, each with a label dieline that wraps in 3D.
5. **Scenes and motion.** 20–30 scene presets and 5 motion presets, with MP4/WebM recording on the device.
6. **Detail pages and library.** Spec table, size presets, "made for" use cases, similar structures; use-case groups on the library page.
7. **Content and machine-readable pages.** Industry guides, glossary, `llms.txt`.

Apparel, phones and AR need 3D model files or new tools. If wanted, they come later as a download list for you to fetch yourself.

## 6. Second walk (24 December, evening): what is still missing

A second Playwright walk covered their free generator (interactively), the 7 other free tools, the mockup families, standards, glossary, seasonal bundles, a launch showcase, comparisons, the learn wiki and the blog. CreaseOS was tested end to end the same day (section 7).

| # | Gap | What DielineMaker does | Plan for CreaseOS |
| --- | --- | --- | --- |
| A | Mockups library | `/mockups` with 16 families (boxes, mailers, bags, bottles and jars 604, cans, tubes, cups, food, labels, gift, print, displays, protection, carriers, apparel 1,276, devices 90), each opening in the editor | A `/mockups` page built from the 148 product photos, by family, opening the mockup tool or Studio |
| B | Library filters | Industry, sort (popular, A–Z, smallest blank), standard (FEFCO, ECMA, own code), material (carton, corrugated, rigid, film), features (lid, lock, tuck, glue, slot), size bands | Filters derived from the structures themselves: code prefix, board kind, panel roles, blank size |
| C | Generator layout and helpers | Flat blank and a 3D preview with sample artwork side by side; "size from a card deck" (poker, bridge, tarot, mini; sleeved; card count) | Show both views together with a sample brand; a card-deck size helper in the generator and box size calculator |
| D | Structure-specific allowances | Manufacturer's and outside sizes use each structure's allowances (e.g. a corrugated mailer "+16 / +1.6 / +1.6 mm vs inside") | Research per-style allowances (FEFCO practice) before changing `convertDims` |
| E | Content pages | `/standards` (FEFCO, ECMA, North American styles, rigid, POP displays, DIN, ISO, pallets, pharma Braille and child resistance, ISTA), `/seasonal` (Christmas, New Year, Halloween, Valentine's, Easter, Diwali, Eid and Ramadan, Mother's Day), launch showcases of one brand across several packs | Standards page from the research notes; seasonal bundles of structures and presets; one or two showcases using the sample brands |
| F | More container shapes | Perfume atomizer, dropper bottle, square and hex jars, food tin, vial, condiment bottle, jugs | New container profiles, presets, brands and photos |
| G | Production files | CF2 export, JDF 1.8 / XJDF 2.2 job tickets, Illustrator handoff, press sheets | CF2 export first (plain text), then job tickets |
| H | Look | Dark mode; AR view | Dark mode; AR needs a 3D viewer library, so it is a download for you to approve |

Not planned: their AI "describe your package" assistant (CreaseOS stays without AI services), Google sign-in and paid plans (CreaseOS is free and local), and apparel mockups, which need cloth 3D models.

Where CreaseOS is ahead: no sign-in for any tool (their barcode, QR, dieline-to-3D and mockup tools ask for a Google sign-in), free dieline downloads, Arabic, the compliance and EPR tool, and the GS1 Digital Link builder.

**Status (25 December):** A, B, C, E, F and G are built. D is built as sizes measured from each structure's real geometry; the FEFCO 0427 mailer is drawn single-walled, so it shows one board per wall, not a roll-end mailer's double walls (follow-up). H (dark mode, AR) is not built.

## 7. CreaseOS end-to-end test (24 December, evening)

Tested with the Playwright MCP (generator, Studio, mockup tool) and a Playwright script (all other tools), on the built site:

- Generator: size preset, SVG, DXF and PDF exports named with the size. Studio: sample brand on all panels, undo. Mockup tool: link parameters, transparent PNG, a 2 s MP4 (H.264, 1280 × 720). Library search and family filter, preset links, barcode (EAN-13 check digit added), QR, box size, cost, compliance, background maker, Arabic switch, guide links, glossary anchors: all pass, no page errors.
- Bugs found and fixed:
  - The importer read the "Creasing" layer of CreaseOS's own SVG export as cuts and rejected the flap slots; it now knows the ISO 19593-1 layer names and treats cuts inside the outline as slits. A round-trip test covers SVG and DXF.
  - Studio print checks: vector logos were checked as low-resolution rasters; 299.6 dpi showed as "300 dpi … 300 dpi recommended"; rotated text was measured unrotated; and none of the check text had Arabic. All fixed, with tests.
  - The generator's size preset menu now keeps showing the chosen preset.
