import { describe, expect, it } from "vitest";
import { getBoard } from "../boards";
import { CF2_LINE_TYPES, dielineToCf2 } from "../exports";
import { STRUCTURES } from "../structures";
import type { Dieline } from "../types";
import { importDieline, parseCf2 } from "../../tools/import";

const IDS = ["reverse-tuck-end", "shipping-box", "tamper-evident-carton", "gable-top-carton"];

function build(id: string): Dieline {
  const s = STRUCTURES.find((x) => x.id === id);
  if (!s) throw new Error(`missing structure ${id}`);
  return s.build({ L: s.dims.L.default, W: s.dims.W.default, H: s.dims.H.default, board: getBoard(s.materials[0]) });
}

/** Expected line counts per CF2 line type (zero-length segments are skipped by the exporter, so skip them here too). */
function expected(d: Dieline) {
  const nonZero = (a: number[], b: number[]) => Math.hypot(b[0] - a[0], b[1] - a[1]) >= 1e-6;
  let cut = 0;
  for (const ring of d.outline) for (let i = 0; i < ring.length; i++) if (nonZero(ring[i], ring[(i + 1) % ring.length])) cut++;
  cut += d.cuts.filter(([a, b]) => nonZero(a, b)).length;
  const crease = d.creases.filter(([a, b]) => nonZero(a, b)).length;
  const byKind = (k: string) =>
    d.marks.filter((m) => m.kind === k).reduce((n, m) => n + m.points.slice(1).filter((p, i) => nonZero(m.points[i], p)).length, 0);
  return {
    cut,
    crease,
    perforation: byKind("perforation"),
    zipper: byKind("tear"),
    score: byKind("partial-cut"),
    reverse: byKind("reverse-crease"),
  };
}

function records(text: string) {
  return text.split(/\r?\n/).filter((l) => l.length > 0);
}

/** Line records of the MAIN section (and of one SUB), split into fields. */
function section(text: string, header: RegExp) {
  const lines = records(text);
  const start = lines.findIndex((l) => header.test(l));
  if (start < 0) return [];
  const end = lines.indexOf("END", start);
  return lines.slice(start + 1, end).map((l) => l.split(","));
}

describe("dielineToCf2", () => {
  it.each(IDS)("%s is well formed CF2 (header, bounding box, records, footer)", (id) => {
    const d = build(id);
    const text = dielineToCf2(d);
    const lines = records(text);
    expect(lines.slice(0, 4)).toEqual(["$BOF", "V2", "ORDER", "END"]);
    expect(lines[4]).toMatch(/^MAIN,[A-Za-z0-9_]+$/);
    expect(lines[5]).toBe("UM");
    expect(lines[6]).toBe("LL,0,0");
    const ur = lines[7].split(",");
    expect(ur[0]).toBe("UR");
    expect(Number(ur[1])).toBeCloseTo(d.bbox.width, 3);
    expect(Number(ur[2])).toBeCloseTo(d.bbox.height, 3);
    expect(lines[8]).toBe("SCALE,1,1");
    expect(lines[lines.length - 1]).toBe("$EOF");
    expect(text.endsWith("\r\n")).toBe(true);

    // Every record is a known keyword; every L has 10 numeric fields inside the bounding box.
    const known = /^(\$BOF|\$EOF|V2|ORDER|END|UM|SCALE,1,1|LL,|UR,|MAIN,|SUB,|C,|L,)/;
    for (const l of lines) expect(l).toMatch(known);
    for (const l of lines.filter((x) => x.startsWith("L,"))) {
      const f = l.split(",");
      expect(f).toHaveLength(10);
      expect(f.slice(1).every((v) => Number.isFinite(Number(v)))).toBe(true);
      for (const [x, y] of [
        [Number(f[4]), Number(f[5])],
        [Number(f[6]), Number(f[7])],
      ]) {
        expect(x).toBeGreaterThanOrEqual(-1e-3);
        expect(y).toBeGreaterThanOrEqual(-1e-3);
        expect(x).toBeLessThanOrEqual(d.bbox.width + 1e-3);
        expect(y).toBeLessThanOrEqual(d.bbox.height + 1e-3);
      }
    }
  });

  it.each(IDS)("%s has one line per cut, crease and mark segment, by CF2 line type", (id) => {
    const d = build(id);
    const text = dielineToCf2(d);
    const main = section(text, /^MAIN,/).filter((f) => f[0] === "L");
    const count = (t: number) => main.filter((f) => Number(f[2]) === t).length;
    const want = expected(d);
    expect(count(CF2_LINE_TYPES.cut)).toBe(want.cut);
    expect(count(CF2_LINE_TYPES.crease)).toBe(want.crease);
    expect(count(CF2_LINE_TYPES.perforation)).toBe(want.perforation);
    expect(count(CF2_LINE_TYPES.zipper)).toBe(want.zipper);
    expect(count(CF2_LINE_TYPES.score)).toBe(want.score);
    expect(main.length).toBe(want.cut + want.crease + want.perforation + want.zipper + want.score);
    const rev = section(text, /^SUB,REVERSE_CREASE$/);
    expect(rev.length).toBe(want.reverse);
    expect(text.includes("C,REVERSE_CREASE,0,0,0,1,1")).toBe(want.reverse > 0);
    expect(want.cut).toBeGreaterThan(0);
    expect(want.crease).toBeGreaterThan(0);
  });

  it.each(IDS)("%s round-trips through the CF2 importer", (id) => {
    const d = build(id);
    const text = dielineToCf2(d);
    const raw = parseCf2(text);
    expect(raw.warnings).toEqual([]);
    const result = importDieline("x.cf2", text, { units: "auto" });
    expect(result.format).toBe("cf2");
    expect(result.scale).toBe(1);
    expect(result.issues.filter((i) => i.level === "error")).toEqual([]);
    const want = expected(d);
    // Creases, scores (partial cuts fold like creases) and reverse creases all come back as creases.
    expect(result.creases.length).toBe(want.crease + want.score + want.reverse);
    expect(result.foldSegments.filter((s) => s.role === "perf").length).toBe(want.perforation + want.zipper);
    expect(result.bbox.width).toBeCloseTo(d.bbox.width, 2);
    expect(result.bbox.height).toBeCloseTo(d.bbox.height, 2);
    expect(result.stats.knifeMm).toBeCloseTo(d.stats.knifeMm, 0);
    expect(result.outline.length).toBeGreaterThan(0);
  });

  it("writes valid counts for every catalogue structure", () => {
    const kinds = new Set<string>();
    for (const s of STRUCTURES) {
      const d = s.build({ L: s.dims.L.default, W: s.dims.W.default, H: s.dims.H.default, board: getBoard(s.materials[0]) });
      for (const m of d.marks) kinds.add(m.kind);
      const text = dielineToCf2(d);
      expect(text).not.toMatch(/NaN|Infinity/);
      expect(records(text)[4]).toMatch(/^MAIN,[A-Za-z0-9_]+$/);
      // Counts hold for the whole catalogue, not only the four named structures.
      const main = section(text, /^MAIN,/).filter((f) => f[0] === "L");
      const want = expected(d);
      expect(main.length + section(text, /^SUB,REVERSE_CREASE$/).length).toBe(
        want.cut + want.crease + want.perforation + want.zipper + want.score + want.reverse,
      );
    }
    // The catalogue uses every mark kind, so every CF2 line type above is exercised.
    expect([...kinds].sort()).toEqual(["partial-cut", "perforation", "reverse-crease", "tear"]);
  });
});
