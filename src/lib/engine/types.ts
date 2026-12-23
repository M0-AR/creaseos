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

export interface Panel {
  id: string;
  name: string;
  parent: string | null;
  hinge: [Vec2, Vec2] | null;
  polygon: Vec2[];
  foldDeg: number;
  role: PanelRole;
  lift: number;
}

export interface FoldRoot {
  panelId: string;
  target: [number, number, number] | null;
  flip: boolean;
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
  creases: [Vec2, Vec2][];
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
