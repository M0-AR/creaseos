import type { Board } from "./types";

export const BOARDS: Board[] = [
  { id: "sbs-300", name: "SBS 300 gsm", kind: "carton", caliper: 0.36, note: "White solid bleached sulphate carton" },
  { id: "sbs-350", name: "SBS 350 gsm", kind: "carton", caliper: 0.42, note: "Retail folding carton board" },
  { id: "fbb-400", name: "FBB 400 gsm", kind: "carton", caliper: 0.48, note: "Folding boxboard, GC1" },
  { id: "kraft-350", name: "Kraft 350 gsm", kind: "carton", caliper: 0.44, note: "Natural brown kraft carton" },
  { id: "sbs-250", name: "SBS 250 gsm", kind: "carton", caliper: 0.3, note: "Lightweight bleached carton for small boxes" },
  { id: "sbs-400", name: "SBS 400 gsm", kind: "carton", caliper: 0.48, note: "Heavy bleached carton for premium folding boxes" },
  { id: "fbb-350", name: "FBB 350 gsm", kind: "carton", caliper: 0.42, note: "Folding boxboard, GC2" },
  { id: "fbb-450", name: "FBB 450 gsm", kind: "carton", caliper: 0.54, note: "Stiff folding boxboard for luxury cartons" },
  { id: "cub-400", name: "CUB 400 gsm", kind: "carton", caliper: 0.46, note: "Coated unbleached board" },
  { id: "ckb-350", name: "CKB 350 gsm", kind: "carton", caliper: 0.44, note: "Coated kraft back board" },
  { id: "kraft-450", name: "Kraft 450 gsm", kind: "carton", caliper: 0.56, note: "Heavy natural kraft carton" },
  { id: "recycled-400", name: "Recycled 400 gsm", kind: "carton", caliper: 0.5, note: "Post-consumer recycled carton board" },
  { id: "metallized-350", name: "Metallized 350 gsm", kind: "carton", caliper: 0.38, note: "Metallized carton for foil-look packaging" },
  // Liquid packaging board: Smurfit Westrock LiquiTech 315 gsm is 410 µm. Cupstock: Metsä Board FSB Cup 1PE 280 gsm is 369 µm.
  { id: "lpb-315", name: "Liquid board 315 gsm", kind: "carton", caliper: 0.41, note: "PE-coated liquid packaging board for milk and juice cartons" },
  { id: "cupstock-280", name: "Cupstock 280 gsm", kind: "carton", caliper: 0.37, note: "PE-coated cup board for paper cups and food service" },
  { id: "c1s-350", name: "C1S 350 gsm", kind: "carton", caliper: 0.46, note: "Coated one side SBS" },
  { id: "c2s-300", name: "C2S 300 gsm", kind: "carton", caliper: 0.38, note: "Coated two side SBS" },
  { id: "f-flute", name: "F-flute (micro)", kind: "corrugated", caliper: 0.8, note: "Micro-flute, small retail boxes" },
  { id: "f-flute-kraft", name: "F-flute kraft", kind: "corrugated", caliper: 0.8, note: "0.8 mm micro-flute, kraft liner" },
  { id: "e-flute-white", name: "E-flute white", kind: "corrugated", caliper: 1.6, note: "1.6 mm E-flute, white liner" },
  { id: "e-flute-kraft", name: "E-flute kraft", kind: "corrugated", caliper: 1.6, note: "1.6 mm E-flute, kraft liner" },
  { id: "d-flute", name: "D-flute", kind: "corrugated", caliper: 2.4, note: "2.4 mm D-flute, double-face" },
  { id: "b-flute", name: "B-flute", kind: "corrugated", caliper: 3.0, note: "3 mm single wall, shipper boxes" },
  { id: "c-flute", name: "C-flute", kind: "corrugated", caliper: 4.0, note: "4 mm single wall, shipping cartons" },
  { id: "eb-flute", name: "EB-flute", kind: "corrugated", caliper: 4.6, note: "4.6 mm E/B double wall" },
  { id: "a-flute", name: "A-flute", kind: "corrugated", caliper: 4.8, note: "4.8 mm A-flute, cushioned shipping" },
  { id: "ab-flute", name: "AB-flute", kind: "corrugated", caliper: 6.6, note: "6.6 mm A/B double wall" },
  { id: "bc-flute", name: "BC double wall", kind: "corrugated", caliper: 7.0, note: "7 mm double wall" },
  { id: "triple-wall", name: "Triple wall", kind: "corrugated", caliper: 15.0, note: "15 mm heavy-duty export board" },
  { id: "rigid-1200", name: "Rigid board 1200 micron", kind: "rigid", caliper: 1.2, note: "1.2 mm rigid greyboard for luxury boxes" },
  { id: "rigid-1500", name: "Rigid board 1500 micron", kind: "rigid", caliper: 1.5, note: "1.5 mm rigid greyboard" },
  { id: "rigid-2000", name: "Rigid board 2000 micron", kind: "rigid", caliper: 2.0, note: "2.0 mm rigid greyboard for premium sets" },
];

export const DEFAULT_BOARD_ID = "e-flute-white";

export function getBoard(id: string): Board {
  return BOARDS.find((b) => b.id === id) ?? BOARDS.find((b) => b.id === DEFAULT_BOARD_ID)!;
}

export function boardsFor(ids: string[]): Board[] {
  return ids.map(getBoard);
}
