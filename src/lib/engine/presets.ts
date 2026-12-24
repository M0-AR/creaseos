import { CONTAINER_PRESETS } from "./styles/containers";

/** A named size for a structure, e.g. "Perfume 50 ml". */
export interface SizePreset {
  id: string;
  name: string;
  L: number;
  W: number;
  H: number;
  note?: string;
}

/**
 * Named sizes for real products, keyed by structure id. L, W and H follow each structure's own dimension labels
 * (diameter, across flats, curve depth, gusset, thickness and so on) and are inside sizes with a little clearance.
 *
 * Reference sizes used below (documented standards; everything else is a typical retail size, rounded):
 * - Paper: ISO 216 A-series (A4 210 × 297, A5 148 × 210, A6 105 × 148 mm); ISO 269 envelopes (DL 110 × 220,
 *   C6 114 × 162, C5 162 × 229, C4 229 × 324 mm); US Letter 8.5 × 11 in, Legal 8.5 × 14 in, #10 envelope 4.125 × 9.5 in.
 * - Cards: poker size 2.5 × 3.5 in (63.5 × 88.9 mm), bridge 2.25 × 3.5 in (57 × 89 mm); ISO/IEC 7810 ID-1 cards
 *   85.6 × 54 mm; business cards 85 × 55 mm (EU) / 89 × 51 mm (US).
 * - Drinks: 330 ml can 66 mm across × 115 mm tall; 750 ml wine bottle about 76 mm × 300 mm; Pure-Pak gable-top
 *   1 L on a 70 × 70 mm base, 2 L (US half gallon) on 95 × 95 mm.
 * - Pizza boxes are named by pizza diameter in inches (10, 12, 14, 16, 18 in); cake boards likewise (6, 8, 10 in).
 * - Paper cups by fill size (4, 8, 12, 16, 20 oz) with the common 62 / 80 / 90 mm rims.
 * - Logistics: ISO 6780 / EN 13698-1 Euro pallet 1200 × 800 mm, ISO 1200 × 1000 mm pallet, ISO 3394 modules
 *   600 × 400 and 400 × 300 mm; IEC 60908 CD 120 mm; 7 in vinyl single sleeve 7.25 in (184 mm), 12 in LP sleeve 12.4 in.
 * - Books: B-format paperback 129 × 198 mm, Demy 138 × 216 mm, Royal 156 × 234 mm, US trade 6 × 9 in.
 */
type Row = [name: string, L: number, W: number, H: number, note?: string];

const RAW: Record<string, Row[]> = {
  // ---------------------------------------------------------------- tuck-end folding cartons (L front, W depth, H height)
  "reverse-tuck-end": [
    ["Perfume 50 ml", 60, 40, 125, "Bottle about 55 × 35 × 120 mm"],
    ["Lipstick", 24, 24, 82, "Tube about 21 mm across, 78 mm tall"],
    ["Toothpaste 100 ml", 45, 38, 195, "Tube folded to about 42 × 35 × 190 mm"],
    ["Medicine 20 tablets", 50, 16, 96, "Two 10-tablet blister strips, 92 × 47 mm"],
    ["Tea 20 bags", 125, 65, 72, "Twenty tea bags in two rows"],
    ["Serum 30 ml", 38, 38, 110, "Dropper bottle 35 mm across, 105 mm tall"],
    ["Cereal 375 g", 190, 65, 280],
    ["Soap bar 100 g", 95, 60, 35, "Bar about 90 × 55 × 30 mm"],
  ],
  "straight-tuck-end": [
    ["Soap bar 100 g", 95, 60, 35, "Bar about 90 × 55 × 30 mm"],
    ["Hand cream 75 ml", 40, 30, 150, "Tube about 38 × 28 × 145 mm"],
    ["Candle 200 g", 85, 85, 95, "Glass about 80 mm across, 90 mm tall"],
    ["Tea 20 bags", 125, 65, 72, "Twenty tea bags in two rows"],
    ["Light bulb A60", 64, 64, 112, "A60 bulb, 60 mm across, 108 mm tall"],
    ["Phone accessory", 80, 25, 160],
  ],
  "full-tuck-end": [
    ["Face cream 50 ml", 65, 65, 50, "Jar about 60 mm across, 45 mm tall"],
    ["Vitamins 60 capsules", 58, 58, 105, "Bottle about 55 mm across, 100 mm tall"],
    ["Perfume 100 ml", 70, 45, 140, "Bottle about 65 × 40 × 135 mm"],
    ["Hand cream 75 ml", 40, 30, 150, "Tube about 38 × 28 × 145 mm"],
    ["Phone 6.1 in", 80, 25, 160, "Phone about 147 × 72 × 8 mm with accessories"],
  ],
  "seal-end": [
    ["Cereal 500 g", 200, 70, 300],
    ["Spaghetti 500 g", 75, 30, 275, "Pasta 260 mm long"],
    ["Crackers 200 g", 160, 55, 190],
    ["Rice 1 kg", 140, 70, 230],
    ["Washing powder 1 kg", 190, 85, 240],
  ],
  "tuck-top-carton": [
    ["Biscuits 300 g", 200, 60, 140],
    ["Tea 40 bags", 150, 75, 110, "Forty tea bags in two rows"],
    ["Pet treats 200 g", 130, 50, 170],
    ["Spare part", 100, 60, 80],
  ],
  "auto-lock-bottom": [
    ["Coffee 250 g", 85, 55, 170, "Valve bag about 80 × 50 × 165 mm"],
    ["Olive oil 500 ml", 64, 64, 295, "Square bottle 60 × 60 × 290 mm"],
    ["Jam jar 370 g", 75, 75, 110, "Jar about 72 mm across, 105 mm tall"],
    ["Shampoo 250 ml", 70, 45, 190, "Bottle about 65 × 40 × 185 mm"],
    ["Spirits 700 ml", 90, 90, 300, "Bottle about 85 mm across, 295 mm tall"],
    ["Candle jar 300 g", 95, 95, 110, "Glass about 90 mm across, 105 mm tall"],
  ],
  "crash-lock-bottom": [
    ["Perfume 100 ml", 70, 45, 140, "Bottle about 65 × 40 × 135 mm"],
    ["Vitamins 90 tablets", 68, 68, 125, "Bottle about 65 mm across, 120 mm tall"],
    ["Mascara", 30, 24, 150, "Tube about 20 mm across, 140 mm tall"],
    ["Shampoo 250 ml", 70, 45, 190, "Bottle about 65 × 40 × 185 mm"],
    ["Toy figure", 120, 60, 160],
  ],
  "snap-lock-bottom": [
    ["Jam jar 370 g", 75, 75, 110, "Jar about 72 mm across, 105 mm tall"],
    ["Candle 300 g", 90, 90, 100, "Glass about 85 mm across, 95 mm tall"],
    ["Olive oil 500 ml", 64, 64, 295, "Square bottle 60 × 60 × 290 mm"],
    ["Spice jars 4", 105, 105, 110, "Four 50 mm jars, two by two"],
    ["Kitchen tool", 100, 50, 250],
  ],
  "hang-tab-carton": [
    ["Toy figure", 120, 50, 180],
    ["Earbuds", 80, 35, 120],
    ["Mascara", 45, 20, 150, "Tube about 20 mm across, 140 mm tall"],
    ["Phone charger", 75, 40, 130],
    ["Batteries 4 AA", 62, 17, 60, "Four AA cells, 14.5 × 50.5 mm each"],
  ],
  "window-carton": [
    ["Spaghetti 500 g", 75, 30, 275, "Pasta 260 mm long"],
    ["Toy car 1:64", 85, 40, 60, "Die-cast car about 75 mm long"],
    ["Cookies 200 g", 150, 50, 200],
    ["Doll 30 cm", 120, 60, 320],
    ["Lip gloss", 30, 30, 100, "Tube about 25 mm across, 95 mm tall"],
  ],
  // Card sizes without clearance: the builder adds it.
  "playing-card-box": [
    ["Poker deck", 63.5, 18, 88.9, "54 cards of 2.5 × 3.5 in"],
    ["Bridge deck", 57, 18, 89, "54 cards of 2.25 × 3.5 in"],
    ["Tarot deck", 70, 26, 120, "78 cards of 70 × 120 mm"],
    ["Mini deck", 44, 14, 63, "54 cards of 44 × 63 mm"],
    ["Game cards 2 decks", 63.5, 36, 88.9, "108 poker-size cards"],
  ],
  "flip-top-carton": [
    ["Business cards", 58, 20, 92, "About 50 cards of 85 × 55 mm"],
    ["Breath mints", 60, 20, 45],
    ["Chewing gum 10", 75, 22, 60],
    ["Playing cards", 66, 20, 92, "Poker deck 63.5 × 88.9 mm"],
    ["Earplugs", 55, 25, 70],
  ],
  "tamper-evident-carton": [
    ["Tablets 20", 50, 16, 97, "Two 10-tablet blister strips, 92 × 47 mm"],
    ["Tablets 30", 50, 22, 97, "Three 10-tablet blister strips, 92 × 47 mm"],
    ["Eye drops 10 ml", 33, 33, 90, "Bottle about 30 mm across, 85 mm tall"],
    ["Cream tube 30 g", 30, 25, 130, "Tube about 28 mm across, 125 mm long"],
    ["Syrup 100 ml", 48, 48, 120, "Bottle about 45 mm across, 115 mm tall"],
  ],
  // L is across flats; W is the tuck depth.
  "hexagon-carton": [
    ["Perfume 50 ml", 65, 16, 125, "Bottle about 55 mm across, 120 mm tall"],
    ["Candle 200 g", 90, 20, 100, "Glass about 80 mm across, 90 mm tall"],
    ["Honey jar 340 g", 80, 18, 110, "Jar about 72 mm across, 105 mm tall"],
    ["Whisky 700 ml", 100, 25, 300, "Bottle about 90 mm across, 295 mm tall"],
  ],
  "octagon-carton": [
    ["Perfume 50 ml", 62, 16, 125, "Bottle about 55 mm across, 120 mm tall"],
    ["Candle 200 g", 88, 20, 100, "Glass about 80 mm across, 90 mm tall"],
    ["Tea tin 100 g", 80, 18, 130, "Tin about 75 mm across, 125 mm tall"],
    ["Whisky 700 ml", 96, 25, 300, "Bottle about 90 mm across, 295 mm tall"],
  ],
  "triangle-carton": [
    ["Chocolate bar 100 g", 210, 37, 32, "Prism bar about 205 mm long, 36 mm base"],
    ["Snack bar 50 g", 150, 30, 26],
    ["Large chocolate bar 360 g", 340, 62, 54],
    ["Pen", 160, 25, 22],
  ],
  // H is the curve depth of the end flaps.
  "pillow-box": [
    ["Jewellery", 100, 70, 20],
    ["Gift card", 100, 65, 15, "ID-1 card 85.6 × 54 mm"],
    ["Soap bar 100 g", 110, 75, 30, "Bar about 90 × 55 × 30 mm"],
    ["Wedding favour", 80, 60, 20],
    ["Scarf", 220, 150, 40],
  ],
  "perfume-carton": [
    ["Perfume 30 ml", 45, 45, 105, "Bottle about 40 mm across, 100 mm tall"],
    ["Perfume 50 ml", 55, 55, 125, "Bottle about 50 mm across, 120 mm tall"],
    ["Perfume 100 ml", 65, 65, 150, "Bottle about 60 mm across, 145 mm tall"],
    ["Essential oil 10 ml", 40, 40, 100, "Roller bottle about 20 mm across, 90 mm tall"],
  ],
  "wine-carton": [
    ["Wine 750 ml", 82, 82, 325, "Bottle about 76 mm across, 300–320 mm tall"],
    ["Champagne 750 ml", 92, 92, 310, "Bottle about 88 mm across, 300 mm tall"],
    ["Spirits 700 ml", 95, 95, 300, "Bottle about 85 mm across, 295 mm tall"],
    ["Magnum 1.5 L", 110, 110, 360, "Bottle about 105 mm across, 350 mm tall"],
    ["Olive oil 750 ml", 75, 75, 300, "Bottle about 70 mm across, 295 mm tall"],
  ],
  "tissue-box": [
    ["Flat box 100 tissues", 240, 115, 60],
    ["Cube box 70 tissues", 120, 120, 130],
    ["Facial 200 tissues", 230, 120, 90],
  ],
  "dispenser-carton": [
    ["Tea 20 bags", 125, 65, 72, "Twenty tea bags in two rows"],
    ["Gloves 100", 240, 125, 65, "Box of 100 disposable gloves"],
    ["Sachets 25", 130, 70, 80],
    ["Plasters 40", 100, 60, 80],
  ],

  // ---------------------------------------------------------------- sleeves and bands
  // Paper sleeve: L along the open axis, W the top face, H the side.
  "paper-sleeve": [
    ["Chocolate bar 100 g", 160, 80, 12, "Bar about 155 × 76 × 10 mm"],
    ["Soap bar 100 g", 95, 60, 32, "Bar about 90 × 55 × 30 mm"],
    ["Macaron tray 6", 140, 50, 50],
    ["Business cards 100", 92, 58, 40, "Cards 85 × 55 mm"],
    ["Candle box", 110, 90, 90],
  ],
  // Belly band: L the box face, W the box depth, H the band height.
  "belly-band": [
    ["Chocolate box 200 g", 200, 140, 40],
    ["Gift box", 250, 180, 50],
    ["Book wrap", 160, 30, 60, "Royal hardback 156 × 234 mm"],
    ["Candle box", 90, 90, 35],
    ["Shirt box", 380, 60, 70],
  ],
  // Ring sleeves: L and W are the corner-to-corner diameter; a round product fits when L ≥ its diameter ÷ cos(180°/n).
  "tri-sleeve": [
    ["Prism chocolate bar 100 g", 45, 45, 200],
    ["Cake slice", 120, 120, 60],
    ["Gift sleeve", 100, 100, 80],
  ],
  "square-sleeve": [
    ["Chocolate box 100 mm", 142, 142, 45, "Square box 100 × 100 mm"],
    ["Candle jar 70 mm", 102, 102, 90, "Jar about 70 mm across"],
    ["Mug", 120, 120, 100, "Mug about 82 mm across"],
  ],
  "pent-sleeve": [
    ["Honey jar 340 g", 89, 89, 60, "Jar about 70 mm across"],
    ["Candle 200 g", 101, 101, 60, "Glass about 80 mm across"],
    ["Biscuit tin 100 mm", 126, 126, 60, "Tin about 100 mm across"],
  ],
  "hex-sleeve": [
    ["Honey jar 340 g", 83, 83, 60, "Jar about 70 mm across"],
    ["Candle 200 g", 95, 95, 60, "Glass about 80 mm across"],
    ["Biscuit tin 100 mm", 118, 118, 60, "Tin about 100 mm across"],
  ],
  "hept-sleeve": [
    ["Honey jar 340 g", 80, 80, 60, "Jar about 70 mm across"],
    ["Candle 200 g", 91, 91, 60, "Glass about 80 mm across"],
    ["Biscuit tin 100 mm", 113, 113, 60, "Tin about 100 mm across"],
  ],
  "oct-sleeve": [
    ["Honey jar 340 g", 78, 78, 60, "Jar about 70 mm across"],
    ["Candle 200 g", 89, 89, 60, "Glass about 80 mm across"],
    ["Biscuit tin 100 mm", 110, 110, 60, "Tin about 100 mm across"],
  ],
  "nonagon-sleeve": [
    ["Honey jar 340 g", 77, 77, 60, "Jar about 70 mm across"],
    ["Candle 200 g", 87, 87, 60, "Glass about 80 mm across"],
    ["Biscuit tin 100 mm", 109, 109, 60, "Tin about 100 mm across"],
  ],
  "dec-sleeve": [
    ["Honey jar 340 g", 76, 76, 60, "Jar about 70 mm across"],
    ["Candle 200 g", 86, 86, 60, "Glass about 80 mm across"],
    ["Biscuit tin 100 mm", 107, 107, 60, "Tin about 100 mm across"],
  ],
  "cup-sleeve": [
    ["Espresso cup 4 oz", 64, 64, 35, "62 mm rim"],
    ["Coffee cup 8 oz", 80, 80, 45, "80 mm rim"],
    ["Coffee cup 12 oz", 88, 88, 60, "90 mm rim"],
    ["Coffee cup 16 oz", 90, 90, 65, "90 mm rim, taller cup"],
  ],
  "jar-sleeve": [
    ["Jam jar 370 g", 75, 75, 50, "Jar about 72 mm across"],
    ["Candle 200 g", 82, 82, 50, "Glass about 80 mm across"],
    ["Baby food 120 g", 55, 55, 40, "Jar about 52 mm across"],
    ["Cosmetic jar 50 ml", 62, 62, 35, "Jar about 60 mm across"],
  ],
  "bottle-band": [
    ["Wine bottle 750 ml", 78, 78, 40, "Bottle about 76 mm across"],
    ["Beer 330 ml", 62, 62, 35, "Bottle about 60 mm across"],
    ["Water 500 ml", 66, 66, 35, "Bottle about 65 mm across"],
    ["Spirits 700 ml", 86, 86, 45, "Bottle about 85 mm across"],
  ],
  "drum-band": [
    ["Paint tin 1 L", 112, 112, 50, "Tin about 110 mm across"],
    ["Paint tin 2.5 L", 182, 182, 60, "Tin about 180 mm across"],
    ["Ice cream tub 1 L", 128, 128, 50, "Tub about 125 mm across"],
    ["Biscuit tin 200 mm", 205, 205, 60, "Tin about 200 mm across"],
  ],
  // Slipcase: L cover width, W case height, H spine.
  slipcase: [
    ["Paperback B-format", 132, 202, 25, "Book 129 × 198 mm"],
    ["Hardback Royal", 160, 240, 30, "Book 156 × 234 mm"],
    ["A4 portfolio", 215, 302, 30, "A4 sheets 210 × 297 mm"],
    ["Box set 3 novels", 135, 205, 75],
    ["Vinyl 2 LP", 320, 320, 15, "12 in LP sleeves 315 mm square"],
  ],

  // ---------------------------------------------------------------- mailers
  "mailer-box": [
    ["T-shirt", 260, 210, 50, "One folded T-shirt"],
    ["Cosmetics kit", 200, 150, 60],
    ["Subscription box", 300, 220, 100],
    ["Book", 240, 170, 45, "Royal hardback 156 × 234 mm"],
    ["Candle set", 220, 150, 100],
    ["Jewellery", 120, 100, 40],
    ["Sneakers", 340, 220, 125, "Shoebox about 330 × 190 × 115 mm"],
  ],
  "straight-tuck-mailer": [
    ["Book", 240, 165, 40, "Royal hardback 156 × 234 mm"],
    ["A4 documents", 305, 220, 30, "A4 210 × 297 mm"],
    ["Clothing", 300, 220, 60],
    ["Cosmetics set", 200, 150, 60],
  ],
  "ecommerce-mailer": [
    ["T-shirt", 260, 210, 50, "One folded T-shirt"],
    ["Shoes", 330, 200, 120, "Shoebox about 330 × 190 × 115 mm"],
    ["Hoodie", 300, 250, 80],
    ["Skincare set", 200, 150, 70],
    ["Books 2", 240, 170, 70, "Two Royal hardbacks 156 × 234 mm"],
    ["Small electronics", 180, 130, 60],
  ],
  "document-mailer": [
    ["A4 documents", 305, 220, 30, "A4 210 × 297 mm"],
    ["A5 brochures", 215, 155, 30, "A5 148 × 210 mm"],
    ["US Letter documents", 285, 222, 30, "Letter 8.5 × 11 in"],
    ["Photo prints 8 × 10 in", 260, 210, 30],
    ["DL leaflets", 215, 105, 40, "DL 99 × 210 mm"],
  ],
  "wing-mailer": [
    ["Book", 240, 170, 45, "Royal hardback 156 × 234 mm"],
    ["Vinyl LP", 320, 320, 40, "12 in LP sleeve 315 mm square"],
    ["Jigsaw puzzle 1000", 380, 270, 60],
    ["Board game", 300, 300, 75],
    ["Laptop 13 in", 330, 240, 50, "Laptop about 305 × 215 × 16 mm"],
  ],
  "two-piece-mailer": [
    ["Shoes", 330, 200, 120, "Shoebox about 330 × 190 × 115 mm"],
    ["Gift set", 250, 180, 80],
    ["Hoodie", 300, 250, 90],
    ["Subscription box", 300, 220, 100],
    ["Perfume gift", 160, 120, 70],
  ],

  // ---------------------------------------------------------------- shipping (corrugated)
  "shipping-box": [
    ["Small parcel", 300, 200, 150],
    ["Medium parcel", 400, 300, 250],
    ["Moving box", 457, 457, 406, "18 × 18 × 16 in removal box"],
    ["Wine 6 bottles", 250, 170, 335, "Six 76 mm bottles, 3 × 2"],
    ["Wine 12 bottles", 330, 250, 335, "Twelve 76 mm bottles, 4 × 3"],
    ["Euro module 600 × 400", 590, 390, 300, "ISO 3394 module, four per Euro pallet layer"],
  ],
  "one-piece-shipper": [
    ["Shoes", 330, 200, 120, "Shoebox about 330 × 190 × 115 mm"],
    ["Books 5", 250, 180, 160],
    ["Coffee machine", 350, 250, 350],
    ["Small appliance", 300, 220, 250],
    ["Clothing", 350, 250, 100],
  ],
  "hinged-lid-shipper": [
    ["Archive files", 381, 305, 254, "15 × 12 × 10 in file box"],
    ["Meal kit", 400, 300, 250],
    ["Laptop 15 in", 400, 300, 100],
    ["Wine 3 bottles", 340, 245, 85, "Three 76 mm bottles lying flat"],
    ["Tool kit", 450, 300, 150],
  ],
  "two-piece-shipper": [
    ["Wine 6 bottles", 250, 170, 335, "Six 76 mm bottles, 3 × 2"],
    ["Glassware", 300, 300, 250],
    ["Small appliance", 350, 250, 300],
    ["Table lamp", 300, 300, 450],
    ["Meal kit", 400, 300, 250],
  ],
  "half-slotted-container": [
    ["Storage box", 400, 300, 250],
    ["Produce crate", 500, 300, 200],
    ["Archive files", 381, 305, 254, "15 × 12 × 10 in file box"],
    ["Euro module 600 × 400", 590, 390, 300, "ISO 3394 module"],
  ],
  "full-overlap-container": [
    ["Heavy books", 350, 250, 250],
    ["Hardware", 450, 300, 250],
    ["Long items", 800, 200, 150],
    ["Euro module 600 × 400", 590, 390, 300, "ISO 3394 module"],
  ],
  // L is the protector length, W the panel width, H the flange depth.
  "edge-protector": [
    ["Euro pallet short edge", 800, 150, 60, "Euro pallet 1200 × 800 mm"],
    ["Furniture panel", 500, 200, 60],
    ["TV 55 in edge", 710, 150, 100, "55 in TV about 1230 × 710 mm"],
    ["Picture frame", 300, 100, 40],
  ],
  "center-special-container": [
    ["Heavy parts", 400, 300, 250],
    ["Cans 24 × 400 g", 445, 297, 115, "Twenty-four 73 × 110 mm cans, 6 × 4"],
    ["Euro module 600 × 400", 590, 390, 300, "ISO 3394 module"],
    ["Paint tins 4 × 2.5 L", 370, 370, 195, "Four 180 mm tins, 2 × 2"],
  ],
  "fefco-0711": [
    ["Wine 6 bottles", 250, 170, 335, "Six 76 mm bottles, 3 × 2"],
    ["Cans 24 × 330 ml", 400, 270, 120, "Twenty-four 66 × 115 mm cans, 6 × 4"],
    ["Retail shipper", 300, 200, 200],
    ["Small appliance", 350, 250, 300],
  ],
  "fefco-0713": [
    ["Shoes", 330, 200, 120, "Shoebox about 330 × 190 × 115 mm"],
    ["T-shirt", 260, 210, 60, "One folded T-shirt"],
    ["Books 3", 240, 170, 100],
    ["Cosmetics order", 220, 160, 100],
    ["Small electronics", 200, 150, 80],
  ],
  "wrap-around-blank": [
    ["Cans 24 × 330 ml", 398, 265, 116, "Twenty-four 66 × 115 mm cans, 6 × 4"],
    ["Cans 12 × 330 ml", 265, 199, 116, "Twelve 66 × 115 mm cans, 4 × 3"],
    ["Wine 6 bottles", 234, 156, 305, "Six 76 mm bottles, 3 × 2"],
    ["Water 12 × 500 ml", 265, 199, 207, "Twelve 65 × 205 mm bottles, 4 × 3"],
  ],
  "fefco-0409": [
    ["Book", 240, 170, 40, "Royal hardback 156 × 234 mm"],
    ["Vinyl LP", 320, 320, 25, "12 in LP sleeve 315 mm square"],
    ["A4 documents", 305, 220, 30, "A4 210 × 297 mm"],
    ["Photo frame", 260, 210, 40],
  ],
  // Twelve cells, 4 × 3.
  "partition-set": [
    ["Wine 12 bottles", 330, 250, 220, "76 mm bottles"],
    ["Beer 12 × 330 ml", 260, 195, 150, "60 mm bottles"],
    ["Jars 12 × 370 g", 315, 235, 100, "72 mm jars"],
    ["Glasses 12", 355, 265, 150, "85 mm glasses"],
  ],
  // H is the corner cut.
  "corrugated-pad": [
    ["Euro pallet 1200 × 800", 1200, 800, 10, "EN 13698-1 Euro pallet"],
    ["ISO pallet 1200 × 1000", 1200, 1000, 10, "ISO 6780 pallet"],
    ["Half pallet 800 × 600", 800, 600, 10],
    ["Quarter pallet 600 × 400", 600, 400, 5, "ISO 3394 module"],
    ["Layer pad 400 × 300", 400, 300, 5, "ISO 3394 module"],
  ],
  "scored-pad": [
    ["Small case liner", 300, 200, 100],
    ["Euro module liner", 590, 390, 250, "Lines a 600 × 400 mm case"],
    ["Shelf liner", 800, 300, 30],
  ],
  octabin: [
    ["Euro pallet bin", 1180, 780, 1000, "On a 1200 × 800 mm Euro pallet"],
    ["ISO pallet bin", 1180, 980, 1000, "On a 1200 × 1000 mm pallet"],
    ["Low bin", 1100, 1100, 700],
  ],
  // L product width, W product depth, H cap depth.
  "end-cap": [
    ["TV 55 in", 720, 90, 100, "55 in TV about 1230 × 710 mm"],
    ["Door panel", 820, 45, 80, "Door 2040 × 820 × 40 mm"],
    ["Flat-pack shelf", 400, 50, 80],
    ["Monitor 27 in", 380, 60, 80],
    ["Radiator 600", 600, 100, 100, "600 mm tall panel radiator"],
  ],

  // ---------------------------------------------------------------- trays and lid-and-base sets
  "telescope-box": [
    ["Shoe box", 330, 190, 115, "Adult shoes"],
    ["Shirt", 380, 280, 60, "One folded shirt"],
    ["Board game", 300, 300, 75],
    ["Jigsaw puzzle 1000", 370, 270, 60],
    ["Photo prints 6 × 4 in", 160, 110, 50, "Prints 152 × 102 mm"],
  ],
  "drawer-box": [
    ["Jewellery", 90, 90, 35],
    ["Chocolates 12", 130, 100, 30, "Twelve 30 mm chocolates, 4 × 3"],
    ["Watch", 110, 90, 75],
    ["Business cards 100", 92, 58, 40, "Cards 85 × 55 mm"],
    ["Macarons 6", 135, 48, 45, "Six 40 mm macarons on edge"],
  ],
  "rigid-tray": [
    ["Watch", 110, 90, 40],
    ["Jewellery set", 160, 120, 35],
    ["Chocolates 16", 135, 135, 30, "Sixteen 30 mm chocolates, 4 × 4"],
    ["Stationery set", 240, 170, 40],
    ["Shirt", 380, 280, 50, "One folded shirt"],
  ],
  "open-tray": [
    ["Cupcakes 4", 160, 160, 80, "Four 70 mm cupcakes, 2 × 2"],
    ["Fruit punnet", 185, 135, 65],
    ["Office supplies", 300, 220, 80],
    ["Sweets assortment", 200, 140, 30],
  ],
  "lipped-tray": [
    ["Bakery tray", 300, 200, 50],
    ["Chocolates 9", 100, 100, 25, "Nine 30 mm chocolates, 3 × 3"],
    ["Soap set 3", 190, 100, 40, "Three 100 g bars"],
    ["Snack box", 240, 160, 60],
  ],
  "nesting-tray": [
    ["Produce tray", 300, 200, 60],
    ["Muffins 6", 220, 150, 70, "Six 70 mm muffins, 3 × 2"],
    ["Plant pots 6", 280, 190, 90, "Six 9 cm pots, 3 × 2"],
    ["Small parts", 200, 140, 40],
  ],
  "two-piece-tray": [
    ["Shirt", 380, 280, 60, "One folded shirt"],
    ["Chocolates 24", 190, 130, 50, "Twenty-four 30 mm chocolates, 6 × 4"],
    ["Stationery set", 240, 170, 50],
    ["Tea gift set", 250, 180, 80],
  ],
  // Polygon trays: L and W are the corner-to-corner diameter.
  "triangle-tray": [
    ["Pizza slice", 200, 200, 40, "One slice of a 14 in pizza"],
    ["Cheese wedge", 120, 120, 45],
    ["Truffles 6", 140, 140, 35],
    ["Gift sampler", 200, 200, 60],
  ],
  "pentagon-tray": [
    ["Chocolates 5", 140, 140, 35],
    ["Candle", 110, 110, 80],
    ["Gift sampler", 200, 200, 60],
  ],
  "hexagon-tray": [
    ["Macarons 7", 160, 160, 30, "Seven 45 mm macarons"],
    ["Cookies 7", 260, 260, 30, "Seven 75 mm cookies"],
    ["Gift set", 220, 220, 70],
  ],
  "heptagon-tray": [
    ["Chocolates 7", 160, 160, 30],
    ["Candle", 120, 120, 90],
    ["Gift set", 220, 220, 60],
  ],
  "octagon-tray": [
    ["Mooncake", 120, 120, 50, "One 100 mm mooncake"],
    ["Mooncakes 4", 260, 260, 50, "Four 100 mm mooncakes, 2 × 2"],
    ["Chocolates 16", 180, 180, 30],
    ["Gift set", 250, 250, 80],
  ],
  "nonagon-tray": [
    ["Truffles 9", 170, 170, 30],
    ["Candle", 120, 120, 90],
    ["Gift set", 230, 230, 60],
  ],
  "decagon-tray": [
    ["Chocolates 10", 180, 180, 30],
    ["Cake 6 in", 175, 175, 100, "152 mm cake"],
    ["Gift set", 250, 250, 70],
  ],
  "dodecagon-tray": [
    ["Cake 8 in", 225, 225, 100, "203 mm cake"],
    ["Cookies", 200, 200, 40],
    ["Camembert 250 g", 120, 120, 40, "Cheese about 110 mm across"],
  ],
  "round-tray": [
    ["Cake 6 in", 160, 160, 100, "152 mm cake"],
    ["Cake 8 in", 210, 210, 100, "203 mm cake"],
    ["Cake 10 in", 260, 260, 110, "254 mm cake"],
    ["Camembert 250 g", 115, 115, 40, "Cheese about 110 mm across"],
    ["Tart 9 in", 235, 235, 40, "229 mm tart"],
    ["Pizza 12 in", 310, 310, 40, "305 mm pizza"],
  ],
  "pyramid-box": [
    ["Party favour", 70, 70, 80],
    ["Chocolate gift", 100, 100, 90],
    ["Gift", 160, 160, 120],
  ],
  "matchbox-ribbon": [
    ["Ring", 60, 60, 35],
    ["Earrings", 80, 60, 25],
    ["Necklace", 110, 80, 25],
    ["Safety matches", 55, 36, 16, "Matchbox about 53 × 36 × 16 mm"],
    ["Business cards 50", 92, 58, 25, "Cards 85 × 55 mm"],
  ],
  "produce-tray": [
    ["Euro tray 600 × 400", 580, 380, 170, "ISO 3394 module"],
    ["Euro tray 400 × 300", 380, 280, 120, "ISO 3394 module"],
    ["Strawberries 8 punnets", 380, 280, 80, "Eight 187 × 137 mm punnets"],
    ["Bananas 18 kg", 500, 400, 250],
  ],

  // ---------------------------------------------------------------- displays
  "counter-display": [
    ["Lip balm 24", 110, 80, 120, "Twenty-four 16 mm sticks"],
    ["Candy bars 24", 180, 150, 180],
    ["Gift cards", 120, 100, 200, "ID-1 cards 85.6 × 54 mm"],
    ["Phone accessories", 240, 180, 300],
  ],
  "shelf-tray": [
    ["Snack bars 12", 200, 130, 90],
    ["Cans 12 × 400 g", 300, 225, 120, "Twelve 73 mm cans, 4 × 3"],
    ["Yogurt 8", 260, 130, 80],
    ["Spice jars 12", 210, 160, 100, "Twelve 50 mm jars, 4 × 3"],
  ],
  "shelf-ready-tray": [
    ["Candy bars 24", 300, 180, 120],
    ["Cans 12 × 400 g", 300, 225, 120, "Twelve 73 mm cans, 4 × 3"],
    ["Tea boxes 6", 400, 130, 80, "Six 20-bag tea cartons"],
    ["Juice cartons 12 × 1 L", 285, 215, 160, "Twelve 70 × 70 mm cartons, 4 × 3"],
  ],
  "header-display": [
    ["Lip balm 24", 120, 90, 160, "Twenty-four 16 mm sticks"],
    ["Gift cards 50", 150, 100, 200, "ID-1 cards 85.6 × 54 mm"],
    ["Batteries", 200, 150, 250],
    ["Candy 30", 240, 160, 180],
  ],
  "floor-display": [
    ["Quarter pallet 600 × 400", 590, 390, 600, "ISO 3394 footprint"],
    ["Books", 400, 300, 500],
    ["Drinks 24 bottles", 400, 270, 400],
    ["Seasonal gifts", 500, 350, 550],
  ],
  // L card width, W base depth, H card height.
  "tent-card": [
    ["Table number", 100, 50, 100],
    ["A6 menu", 148, 60, 105, "A6 landscape 148 × 105 mm"],
    ["A5 menu", 210, 80, 148, "A5 landscape 210 × 148 mm"],
    ["Place card", 90, 40, 55],
    ["A4 promo", 297, 100, 210, "A4 landscape 297 × 210 mm"],
  ],
  "shelf-ready-tear-tray": [
    ["Cans 12 × 400 g", 300, 225, 120, "Twelve 73 mm cans, 4 × 3"],
    ["Juice cartons 12 × 1 L", 285, 215, 215, "Twelve 70 × 70 mm cartons, 4 × 3"],
    ["Jars 12 × 370 g", 305, 230, 120, "Twelve 72 mm jars, 4 × 3"],
    ["Snacks 24 bags", 400, 300, 250],
  ],

  // ---------------------------------------------------------------- food service
  "cake-box": [
    ["Cake 6 in", 180, 180, 120, "152 mm cake on a board"],
    ["Cake 8 in", 230, 230, 130, "203 mm cake on a board"],
    ["Cake 10 in", 280, 280, 130, "254 mm cake on a board"],
    ["Cupcakes 6", 230, 155, 100, "Six 70 mm cupcakes, 3 × 2"],
    ["Cupcakes 12", 305, 230, 100, "Twelve 70 mm cupcakes, 4 × 3"],
    ["Loaf cake", 250, 110, 90],
  ],
  "pizza-box": [
    ["Pizza 8 in", 210, 210, 40, "203 mm pizza"],
    ["Pizza 10 in", 260, 260, 40, "254 mm pizza"],
    ["Pizza 12 in", 310, 310, 40, "305 mm pizza"],
    ["Pizza 14 in", 360, 360, 45, "356 mm pizza"],
    ["Pizza 16 in", 410, 410, 45, "406 mm pizza"],
    ["Pizza 18 in", 460, 460, 50, "457 mm pizza"],
  ],
  "donut-box": [
    ["Donut 1", 120, 120, 45, "One 95 mm donut"],
    ["Donuts 2", 200, 120, 50, "Two 95 mm donuts"],
    ["Donuts 4", 200, 200, 50, "Four 95 mm donuts, 2 × 2"],
    ["Donuts 6", 300, 200, 55, "Six 95 mm donuts, 3 × 2"],
    ["Donuts 12", 380, 280, 60, "Twelve donuts, staggered"],
  ],
  "takeaway-box": [
    ["Sushi 8 pieces", 200, 100, 45],
    ["Lunch meal", 200, 150, 70],
    ["Salad", 170, 130, 80],
    ["Fried chicken 3 pieces", 200, 150, 90],
    ["Family meal", 300, 220, 110],
  ],
  "burger-clamshell": [
    ["Burger", 120, 120, 80],
    ["Double burger", 140, 140, 100],
    ["Wrap", 220, 90, 60],
    ["Hot dog", 200, 80, 60],
    ["Sandwich", 160, 140, 70],
  ],
  "bakery-box": [
    ["Croissants 4", 260, 180, 90],
    ["Pie 9 in", 245, 245, 70, "229 mm pie"],
    ["Cupcakes 4", 160, 160, 100, "Four 70 mm cupcakes, 2 × 2"],
    ["Eclairs 6", 210, 140, 50, "Six 130 mm eclairs side by side"],
  ],
  "cookie-box": [
    ["Cookies 6", 240, 160, 30, "Six 75 mm cookies, 3 × 2"],
    ["Cookies 12", 240, 160, 45, "Twelve 75 mm cookies in two layers"],
    ["Shortbread 250 g", 200, 140, 60],
    ["Macarons 12", 190, 145, 30, "Twelve 45 mm macarons, 4 × 3"],
    ["Biscotti", 220, 100, 60],
  ],
  "pastry-box": [
    ["Pastries 2", 180, 110, 70],
    ["Pastries 4", 220, 180, 70],
    ["Pastries 6", 300, 200, 75],
    ["Tart 8 in", 220, 220, 60, "203 mm tart"],
  ],
  "food-boat": [
    ["Fries", 120, 80, 50],
    ["Hot dog", 180, 70, 50],
    ["Nachos", 200, 150, 60],
    ["Mini donuts", 140, 100, 50],
  ],
  // L side panel, W sachet height, H centre panel.
  "tea-sachet": [
    ["Single tea bag", 50, 75, 55],
    ["Pyramid tea bag", 60, 80, 60],
    ["Spice sachet", 45, 60, 45],
  ],
  // Pure-Pak style: volume is about L × W × wall height.
  "gable-top-carton": [
    ["Milk 1 L", 70, 70, 210, "70 × 70 mm base"],
    ["Juice 500 ml", 70, 70, 110, "70 × 70 mm base"],
    ["Cream 250 ml", 57, 57, 80, "57 × 57 mm base"],
    ["Milk 2 L", 95, 95, 225, "US half gallon, 95 × 95 mm base"],
    ["School milk 200 ml", 57, 57, 65, "57 × 57 mm base"],
  ],
  "fries-scoop": [
    ["Fries small", 80, 30, 100],
    ["Fries medium", 95, 35, 120],
    ["Fries large", 110, 40, 140],
  ],
  // Chinese take-out pails by fill size.
  "takeout-pail": [
    ["Pail 8 oz", 62, 50, 70],
    ["Pail 16 oz", 75, 60, 90],
    ["Pail 26 oz", 85, 68, 100],
    ["Pail 32 oz", 95, 75, 110],
  ],
  "popcorn-box": [
    ["Popcorn small", 70, 45, 150],
    ["Popcorn medium", 75, 50, 180],
    ["Popcorn large", 90, 60, 220],
    ["Popcorn XL", 110, 75, 260],
  ],
  // L pack length (sandwich thickness), W base depth, H back height.
  "sandwich-wedge": [
    ["Standard sandwich", 70, 125, 125, "Two halves of 120 mm bread"],
    ["Deep-fill sandwich", 90, 130, 130],
    ["Half sandwich", 45, 125, 125],
    ["Large sandwich", 80, 145, 145, "Bloomer bread 140 mm"],
  ],
  // Cup sizes themselves: top diameter, bottom diameter, height.
  "paper-cup": [
    ["Espresso 4 oz", 62, 45, 60],
    ["Cup 6 oz", 72, 52, 80],
    ["Cup 8 oz", 80, 56, 93],
    ["Cup 12 oz", 90, 60, 110],
    ["Cup 16 oz", 90, 60, 135],
    ["Cup 20 oz", 90, 62, 155],
  ],
  "cone-sleeve": [
    ["Kids cone", 48, 10, 90],
    ["Sugar cone", 60, 12, 130],
    ["Waffle cone", 72, 14, 160],
    ["Snack cone", 90, 15, 180],
  ],

  // ---------------------------------------------------------------- bags (L width, W gusset, H height)
  "paper-bag": [
    ["Lunch bag", 152, 89, 279, "#6 sack, 6 × 3.5 × 11 in"],
    ["Grocery bag", 305, 178, 432, "1/6 barrel, 12 × 7 × 17 in"],
    ["Takeaway meal", 260, 170, 270],
    ["Retail medium", 320, 120, 410],
    ["Gift small", 180, 80, 220],
  ],
  "fold-top-bag": [
    ["Croissants", 180, 90, 240],
    ["Bread loaf", 130, 90, 330],
    ["Coffee 250 g", 90, 60, 220],
    ["Cookies", 140, 70, 200],
  ],
  "boutique-bag": [
    ["Jewellery bag", 120, 60, 150],
    ["Cosmetics bag", 200, 90, 250],
    ["Clothing bag", 320, 120, 410],
    ["Shoe bag", 350, 200, 280],
  ],
  "gift-bag": [
    ["Jewellery gift", 110, 60, 140],
    ["Candle gift", 160, 100, 210],
    ["Book gift", 230, 90, 300],
    ["Toy gift", 260, 120, 330],
  ],
  // L width, W height, H thickness.
  "flat-bag": [
    ["Sweets bag", 130, 180, 0.4],
    ["Pharmacy bag", 160, 250, 0.4],
    ["Pastry bag", 180, 320, 0.4],
    ["Greeting card bag", 165, 240, 0.4, "Fits a 5 × 7 in card"],
  ],
  "wine-bag": [
    ["Wine 750 ml", 100, 90, 350, "Bottle about 76 mm across, 300–320 mm tall"],
    ["Champagne 750 ml", 105, 95, 360, "Bottle about 88 mm across, 300 mm tall"],
    ["Spirits 700 ml", 110, 100, 320, "Bottle about 85 mm across, 295 mm tall"],
    ["Wine 2 bottles", 180, 90, 350],
    ["Magnum 1.5 L", 120, 110, 410, "Bottle about 105 mm across, 350 mm tall"],
  ],

  // ---------------------------------------------------------------- cards and printed pieces
  // Greeting card: inside width, card height, cover width (flat finished sizes).
  "greeting-card": [
    ["A6 card", 105, 148, 105, "Folded A6, 105 × 148 mm"],
    ["A6 landscape card", 148, 105, 148, "Folded A6, 148 × 105 mm"],
    ["A5 card", 148, 210, 148, "Folded A5, 148 × 210 mm"],
    ["5 × 7 in card", 127, 178, 127],
    ["Square card 150", 150, 150, 150],
    ["DL card", 99, 210, 99, "Folded DL, 99 × 210 mm"],
  ],
  postcard: [
    ["A6 postcard", 148, 105, 0.4, "ISO 216 A6"],
    ["US postcard 6 × 4 in", 152, 102, 0.4],
    ["5 × 7 in card", 178, 127, 0.4],
    ["DL flyer", 210, 99, 0.4, "DL 99 × 210 mm"],
    ["A5 flyer", 210, 148, 0.4, "ISO 216 A5"],
    ["Square card 150", 150, 150, 0.4],
  ],
  "tri-fold-card": [
    ["A4 tri-fold", 100, 210, 97, "A4 folded to DL"],
    ["US Letter tri-fold", 93, 216, 91, "Letter 11 × 8.5 in in three panels"],
    ["A5 tri-fold", 70, 148, 68, "A5 landscape in three panels"],
  ],
  "gate-fold-card": [
    ["A4 gate-fold", 148, 210, 74, "A4 landscape sheet"],
    ["A3 gate-fold", 210, 297, 105, "A3 landscape sheet"],
    ["Invitation 5 × 7 in", 127, 178, 63],
  ],
  "concertina-card": [
    ["A4 concertina", 74, 210, 0.4, "A4 landscape in four panels"],
    ["DL concertina", 99, 210, 0.4, "Four DL panels"],
    ["Pocket concertina", 54, 86, 0.4, "Credit-card size panels"],
  ],
  // L cover width, W spine, H cover height.
  "book-jacket": [
    ["Demy hardback", 141, 25, 222, "Book 138 × 216 mm"],
    ["Royal hardback", 159, 28, 240, "Book 156 × 234 mm"],
    ["US trade 6 × 9 in", 155, 25, 235, "Book 152 × 229 mm"],
    ["Crown quarto", 192, 25, 252, "Book 189 × 246 mm"],
    ["Coffee-table book", 253, 30, 306, "Book 250 × 300 mm"],
  ],
  "swing-tag": [
    ["Apparel tag", 51, 89, 0.4, "2 × 3.5 in"],
    ["Mini gift tag", 38, 64, 0.4, "1.5 × 2.5 in"],
    ["Denim tag", 64, 102, 0.4, "2.5 × 4 in"],
    ["Bag tag", 70, 130, 0.4],
  ],
  bookmark: [
    ["Standard bookmark", 51, 152, 0.4, "2 × 6 in"],
    ["Slim bookmark", 38, 152, 0.4, "1.5 × 6 in"],
    ["Long bookmark", 51, 178, 0.4, "2 × 7 in"],
  ],
  coaster: [
    ["Beer mat 107 mm", 107, 107, 0.4],
    ["Coaster 4 in", 102, 102, 0.4],
    ["Coaster 90 mm", 90, 90, 0.4],
  ],
  // L width, W height, H flap depth.
  envelope: [
    ["DL envelope", 220, 110, 40, "ISO 269 DL"],
    ["C6 envelope", 162, 114, 35, "ISO 269 C6, holds A6"],
    ["C5 envelope", 229, 162, 50, "ISO 269 C5, holds A5"],
    ["C4 envelope", 324, 229, 60, "ISO 269 C4, holds A4"],
    ["US #10 envelope", 241, 105, 40, "4.125 × 9.5 in"],
  ],
  "blister-card": [
    ["Batteries 4 AA", 100, 160, 70],
    ["USB stick", 70, 110, 50],
    ["Screwdriver set", 120, 220, 120],
    ["Earphones", 100, 180, 90],
  ],
  "cd-wallet": [
    ["CD", 125, 125, 3, "IEC 60908 disc, 120 mm"],
    ["CD 2 discs", 125, 125, 8],
    ["DVD", 135, 190, 7],
    ["Vinyl 7 in", 185, 185, 5, "7 in single sleeve 184 mm"],
  ],

  // ---------------------------------------------------------------- folders
  // Document folder: width, height, gusset.
  "document-folder": [
    ["A4 documents", 220, 310, 12, "A4 210 × 297 mm"],
    ["A5 documents", 155, 215, 10, "A5 148 × 210 mm"],
    ["US Letter documents", 222, 285, 12, "Letter 8.5 × 11 in"],
    ["US Legal documents", 222, 362, 12, "Legal 8.5 × 14 in"],
    ["A4 catalogue", 220, 310, 30, "A4 with a 25 mm stack"],
  ],
  "document-wallet": [
    ["A4 documents", 220, 310, 25, "A4 210 × 297 mm"],
    ["A5 documents", 160, 220, 20, "A5 148 × 210 mm"],
    ["US Letter documents", 222, 285, 25, "Letter 8.5 × 11 in"],
    ["Foolscap files", 215, 345, 30, "Foolscap 203 × 330 mm"],
  ],
  "presentation-folder": [
    ["A4 proposal", 220, 310, 15, "A4 210 × 297 mm"],
    ["US 9 × 12 in folder", 229, 305, 15, "Holds Letter sheets"],
    ["A5 folder", 155, 215, 15, "A5 148 × 210 mm"],
    ["A4 thick proposal", 220, 310, 25, "A4 with a 20 mm stack"],
  ],
  // L cover width, W binder height, H spine.
  "ring-binder": [
    ["A4 25 mm rings", 265, 315, 40],
    ["A4 40 mm rings", 270, 315, 55],
    ["A5 25 mm rings", 190, 225, 40],
    ["US Letter 1 in rings", 267, 292, 38, "10.5 × 11.5 in binder"],
    ["Lever arch A4", 285, 320, 80],
  ],

  // ---------------------------------------------------------------- carriers
  "bottle-carrier": [
    ["Beer 6 × 330 ml", 185, 125, 250, "Six 60 mm bottles, 3 × 2"],
    ["Cans 4 × 330 ml", 136, 136, 160, "Four 66 mm cans, 2 × 2"],
    ["Cans 6 × 330 ml", 200, 135, 160, "Six 66 mm cans, 3 × 2"],
    ["Wine 2 bottles", 160, 82, 340, "Two 76 mm bottles"],
  ],
  "gable-box": [
    ["Cupcake", 90, 90, 100],
    ["Party favours", 100, 60, 80],
    ["Gift small", 140, 100, 110],
    ["Toy", 160, 100, 140],
    ["Kids meal", 200, 120, 110],
  ],
  "cup-carrier": [
    ["Cups 2", 190, 100, 110, "Two 90 mm cups"],
    ["Cups 4", 200, 200, 110, "Four 90 mm cups, 2 × 2"],
    ["Cups 6", 300, 200, 110, "Six 90 mm cups, 3 × 2"],
  ],
  "basket-carrier": [
    ["Beer 6 × 330 ml", 190, 130, 230, "Six 60 mm bottles, 3 × 2"],
    ["Wine 4 bottles", 165, 165, 320, "Four 76 mm bottles, 2 × 2"],
    ["Wine 6 bottles", 245, 165, 320, "Six 76 mm bottles, 3 × 2"],
    ["Picnic", 300, 220, 180],
  ],

  // ---------------------------------------------------------------- merchandise
  "hanging-box": [
    ["Phone cable", 90, 30, 150],
    ["Earbuds", 70, 40, 100],
    ["Small toy", 120, 50, 180],
    ["Batteries 4 AA", 62, 20, 55, "Four AA cells, 14.5 × 50.5 mm each"],
    ["Phone case", 90, 25, 170, "Phone about 160 × 75 mm"],
  ],
  // L front panel width, W card height, H rear panel width.
  "sock-hanger": [
    ["Ankle socks", 70, 150, 65],
    ["Crew socks", 80, 190, 75],
    ["Knee socks 3 pairs", 100, 230, 95],
    ["Baby socks", 50, 100, 45],
  ],
  "earring-card": [
    ["Stud earrings", 51, 51, 0.4, "2 × 2 in"],
    ["Drop earrings", 51, 76, 0.4, "2 × 3 in"],
    ["Necklace", 89, 51, 0.4, "3.5 × 2 in"],
  ],
  "neck-tag": [
    ["Wine bottle tag", 50, 100, 0.4],
    ["Gift tag", 40, 70, 0.4],
    ["Olive oil tag", 45, 90, 0.4],
  ],
  "round-tag": [
    ["Jar lid tag 2 in", 51, 51, 0.4],
    ["Bottle tag 2.5 in", 64, 64, 0.4],
    ["Gift tag 3 in", 76, 76, 0.4],
  ],

  // ---------------------------------------------------------------- rigid boxes
  "magnetic-book-box": [
    ["Perfume gift set", 200, 150, 70],
    ["Watch", 140, 120, 80],
    ["Phone", 170, 95, 40, "Phone about 160 × 75 × 8 mm"],
    ["Jewellery set", 180, 140, 45],
    ["Wine 750 ml", 340, 100, 100, "Bottle lying, 76 mm × 320 mm"],
    ["Skincare set", 230, 170, 60],
  ],
  "rigid-lid": [
    ["Shoe box", 330, 200, 120, "Adult shoes"],
    ["Perfume gift set", 200, 150, 80],
    ["Watch", 120, 100, 80],
    ["Candle gift", 200, 110, 100],
    ["Shirt", 380, 280, 80, "One folded shirt"],
  ],
  "rigid-shoulder-box": [
    ["Perfume 100 ml", 100, 80, 150, "Bottle about 65 × 40 × 135 mm"],
    ["Whisky 700 ml", 110, 100, 320, "Bottle about 90 mm across, 295 mm tall"],
    ["Tea tin", 100, 100, 140],
    ["Candle 300 g", 110, 110, 120],
    ["Jewellery", 120, 100, 60],
  ],
  "rigid-collar-box": [
    ["Chocolates 16", 150, 150, 50, "Sixteen 30 mm chocolates, 4 × 4"],
    ["Watch", 120, 100, 80],
    ["Cosmetics set", 220, 160, 70],
    ["Tea gift set", 250, 180, 90],
  ],
  "rigid-setup-box": [
    ["Watch", 100, 90, 80],
    ["Perfume 50 ml", 70, 50, 130, "Bottle about 55 × 35 × 120 mm"],
    ["Jewellery", 90, 90, 40],
    ["Phone", 165, 85, 40, "Phone about 160 × 75 × 8 mm"],
    ["Candle gift", 110, 110, 110],
    ["Shoes", 330, 200, 120, "Adult shoes"],
  ],
  "rigid-book-wrap": [
    ["Perfume set", 200, 150, 60],
    ["Skincare set", 230, 170, 60],
    ["Phone", 170, 90, 40, "Phone about 160 × 75 × 8 mm"],
    ["Wine 750 ml", 340, 100, 100, "Bottle lying, 76 mm × 320 mm"],
    ["A5 notebook", 155, 220, 30, "A5 148 × 210 mm"],
  ],
};

function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/\./g, "-")
    .replace(/^-+|-+$/g, "");
}

export const SIZE_PRESETS: Record<string, SizePreset[]> = Object.fromEntries(
  Object.entries(RAW).map(([structureId, rows]) => [
    structureId,
    rows.map(([name, L, W, H, note]) => ({ id: slug(name), name, L, W, H, ...(note ? { note } : {}) })),
  ]),
);

/** Named sizes for a structure: the general presets plus any container presets (labels and wraps). */
export function getPresets(structureId: string): SizePreset[] {
  return [...(SIZE_PRESETS[structureId] ?? []), ...(CONTAINER_PRESETS[structureId] ?? [])];
}

/** Every named size across all structures, the "templates" count shown in the UI. */
export function presetTemplateCount(): number {
  const ids = new Set([...Object.keys(SIZE_PRESETS), ...Object.keys(CONTAINER_PRESETS)]);
  let n = 0;
  for (const id of ids) n += getPresets(id).length;
  return n;
}
