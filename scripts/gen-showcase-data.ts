import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import {
  BOARDS,
  CATEGORY_LABELS,
  STRUCTURES,
  defaultDieline,
  getStructure,
  type CategoryId,
  type Dieline,
} from "../src/lib/engine";

const SITE = resolve(process.cwd(), "docs/assets");
mkdirSync(SITE, { recursive: true });

const round = (n: number) => Math.round(n * 1000) / 1000;

function compactDieline(id: string) {
  const structure = getStructure(id);
  if (!structure) throw new Error(`Missing structure ${id}`);
  const d: Dieline = defaultDieline(structure);
  return {
    id: d.styleId,
    name: d.styleName,
    code: d.code,
    category: d.category,
    dims: d.dims,
    board: { name: d.board.name, caliper: d.board.caliper, kind: d.board.kind },
    bbox: d.bbox,
    stats: {
      blankWidth: round(d.bbox.width),
      blankHeight: round(d.bbox.height),
      blankAreaMm2: round(d.stats.blankAreaMm2),
      boardAreaM2: round(d.stats.boardAreaM2),
      knifeMm: round(d.stats.knifeMm),
      creaseMm: round(d.stats.creaseMm),
    },
    panels: d.panels.map((p) => ({
      id: p.id,
      name: p.name,
      parent: p.parent,
      hinge: p.hinge,
      polygon: p.polygon.map(([x, y]) => [round(x), round(y)]),
      foldDeg: p.foldDeg,
      role: p.role,
    })),
    roots: d.roots,
    outline: d.outline.map((ring) => ring.map(([x, y]) => [round(x), round(y)])),
    creases: d.creases.map(([a, b]) => [[round(a[0]), round(a[1])], [round(b[0]), round(b[1])]]),
  };
}

const usedCategories = Array.from(new Set(STRUCTURES.map((s) => s.category)));
const categories = usedCategories.map((id) => ({
  id,
  label: CATEGORY_LABELS[id as CategoryId],
  count: STRUCTURES.filter((s) => s.category === id).length,
}));

const data = {
  product: "CreaseOS",
  generatedFrom: "packaging geometry engine",
  counts: {
    structures: STRUCTURES.length,
    families: usedCategories.length,
    boards: BOARDS.length,
    tools: 9,
    exportFormats: 3,
    totalCategories: Object.keys(CATEGORY_LABELS).length,
  },
  categories,
  structures: STRUCTURES.map((s) => ({
    id: s.id,
    name: s.name,
    code: s.code,
    category: s.category,
    blurb: s.blurb,
    defaults: { L: s.dims.L.default, W: s.dims.W.default, H: s.dims.H.default },
    ranges: {
      L: [s.dims.L.min, s.dims.L.max],
      W: [s.dims.W.min, s.dims.W.max],
      H: [s.dims.H.min, s.dims.H.max],
    },
    boards: s.materials,
  })),
  boards: BOARDS.map((b) => ({ id: b.id, name: b.name, kind: b.kind, caliper: b.caliper, note: b.note })),
  sampleDielines: [
    compactDieline("reverse-tuck-end"),
    compactDieline("mailer-box"),
    compactDieline("pizza-box"),
  ],
};

const target = resolve(SITE, "data.json");
writeFileSync(target, JSON.stringify(data, null, 2));
console.log(`Wrote ${target}: ${data.counts.structures} structures, ${data.counts.families} families, ${data.counts.boards} boards`);
