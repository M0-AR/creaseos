import type { ContainerSpec } from "./container";

export type Vec2 = [number, number];

export type CategoryId =
  | "tuck"
  | "sleeve"
  | "mailer"
  | "shipping"
  | "tray"
  | "display"
  | "food"
  | "bag"
  | "card"
  | "rigid"
  | "carrier"
  | "merchandise"
  | "folder"
  | "container"
  | "custom";

export type Unit = "mm" | "cm" | "in";

export type Convention = "inside" | "mfg" | "outside";

export interface Dims {
  L: number;
  W: number;
  H: number;
}

export interface Board {
  id: string;
  name: string;
  kind: "carton" | "corrugated" | "rigid";
  caliper: number;
  note: string;
}

export interface DimSpec {
  label: string;
  min: number;
  max: number;
  default: number;
}

export interface BuildInput {
  L: number;
  W: number;
  H: number;
  board: Board;
}

export type PanelRole =
  | "wall"
  | "lid"
  | "bottom"
  | "top"
  | "dust"
  | "tuck"
  | "glue"
  | "flap";

/**
 * Line types besides the outer cut and the plain crease. Names follow the ISO 19593-1 processing steps
 * (Perforating, PartialCutting, ReverseCreasing); "tear" is a tear perforation (FEFCO symbol TP).
 */
export type MarkKind = "perforation" | "tear" | "partial-cut" | "reverse-crease";

export const MARK_KINDS: MarkKind[] = ["perforation", "tear", "partial-cut", "reverse-crease"];

export interface Mark {
  kind: MarkKind;
  /** An open polyline in blank coordinates (mm). */
  points: Vec2[];
}

export interface Panel {
  id: string;
  name: string;
  parent: string | null;
  hinge: [Vec2, Vec2] | null;
  polygon: Vec2[];
  foldDeg: number;
  role: PanelRole;
  lift: number;
  /** Cut-outs inside the panel (windows, hang slots, thumb notches, hand holes, vents). Knife lines. */
  holes?: Vec2[][];
  /** How the hinge is made. Default "crease"; "perforation" is a perf-crease that also tears off. */
  hingeKind?: "crease" | MarkKind;
  /** Extra lines inside the panel, such as a tear strip or a perforated dispenser opening. */
  marks?: Mark[];
  /**
   * How edges this panel shares with panels other than its parent are made. By default such an edge is a knife cut
   * (the slots between case flaps). "crease" = a fold that closes a loop (gable-top gussets); "none" = one continuous
   * piece of board split only to approximate a curve (pillow-box end flaps).
   */
  joins?: Record<string, "crease" | "none">;
}

export interface FoldRoot {
  panelId: string;
  target: [number, number, number] | null;
  flip: boolean;
  /** Optional turn of a separate piece, in degrees about the x, y and z axes, e.g. [90, 0, 0] stands a strip upright. */
  rotate?: [number, number, number];
}

export interface DielineStats {
  blankAreaMm2: number;
  boardAreaM2: number;
  knifeMm: number;
  creaseMm: number;
}

export interface Dieline {
  styleId: string;
  styleName: string;
  code: string;
  category: CategoryId;
  dims: Dims;
  board: Board;
  panels: Panel[];
  roots: FoldRoot[];
  outline: Vec2[][];
  /** Knife lines inside the outline: slits where two panels touch without a crease. */
  cuts: [Vec2, Vec2][];
  creases: [Vec2, Vec2][];
  /** Perforations, tear lines, partial cuts and reverse creases (hinges of those kinds included). */
  marks: Mark[];
  /** For labels and wraps: the round or squeezed container they go on (cans, bottles, jars, tubes, cups, pouches). */
  container?: ContainerSpec;
  bbox: { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number };
  stats: DielineStats;
}

export interface StructureMeta {
  id: string;
  name: string;
  code: string;
  category: CategoryId;
  blurb: string;
  dims: { L: DimSpec; W: DimSpec; H: DimSpec };
  materials: string[];
}

export interface StructureDef extends StructureMeta {
  build: (input: BuildInput) => Dieline;
}
