/**
 * "Choose what you're making": structures grouped by the product they are for, for the dieline library.
 * Ids must exist in STRUCTURES (tested). Container ids join the drinks and food groups once they exist.
 */
export interface UseCase {
  id: string;
  title: string;
  body: string;
  ids: string[];
}

export const USE_CASES: UseCase[] = [
  {
    id: "cosmetics",
    title: "Cosmetics and perfume",
    body: "Cartons for serums, creams, lipstick and perfume bottles, with inserts, windows and shaped bodies.",
    ids: ["reverse-tuck-end", "perfume-carton", "hexagon-carton", "octagon-carton", "window-carton", "pillow-box", "rigid-shoulder-box", "perfume-atomizer-label", "dropper-bottle-label", "squeeze-tube"],
  },
  {
    id: "medicine",
    title: "Medicine and health",
    body: "Pharmacy cartons with tamper evidence, room for Braille and a DataMatrix, and blister cards.",
    ids: ["tamper-evident-carton", "straight-tuck-end", "crash-lock-bottom", "snap-lock-bottom", "blister-card", "hang-tab-carton", "vial-label"],
  },
  {
    id: "food-to-go",
    title: "Food to go",
    body: "Pizza, burgers, fries, noodles, cakes and snacks, from the counter to the delivery bag.",
    ids: ["pizza-box", "burger-clamshell", "fries-scoop", "takeout-pail", "food-boat", "sandwich-wedge", "cake-box", "donut-box", "popcorn-box", "condiment-bottle-labels", "food-tin-label", "jar-labels"],
  },
  {
    id: "drinks",
    title: "Drinks",
    body: "Milk and juice cartons, can and bottle labels, jugs, bottle and cup carriers, paper cups and sleeves.",
    ids: ["gable-top-carton", "can-sleeve", "bottle-wrap-label", "handled-jug-label", "bottle-carrier", "cup-carrier", "paper-cup", "cup-sleeve"],
  },
  {
    id: "shipping",
    title: "Shipping and e-commerce",
    body: "Mailers, slotted cases, crash-lock shippers, wraps, partitions and edge protection.",
    ids: ["mailer-box", "shipping-box", "center-special-container", "fefco-0711", "ecommerce-mailer", "wrap-around-blank", "partition-set", "octabin"],
  },
  {
    id: "gifts",
    title: "Gifts and luxury",
    body: "Rigid set-up boxes, book boxes, drawers, lid-and-base sets and gift bags.",
    ids: ["rigid-setup-box", "magnetic-book-box", "drawer-box", "telescope-box", "matchbox-ribbon", "rigid-collar-box", "gift-bag"],
  },
  {
    id: "retail",
    title: "Retail display",
    body: "Counter and floor displays, shelf-ready trays and hanging packs for the shop floor.",
    ids: ["counter-display", "floor-display", "shelf-ready-tear-tray", "header-display", "shelf-tray", "hanging-box"],
  },
  {
    id: "print",
    title: "Cards, tags and print",
    body: "Greeting cards, swing tags, folders, envelopes and CD wallets.",
    ids: ["greeting-card", "swing-tag", "presentation-folder", "envelope", "cd-wallet", "postcard"],
  },
];
