import { describe, expect, it } from "vitest";
import { getBoard } from "../boards";
import { profileRadiusAt, sectionAt, sectionPoint, type ContainerSpec } from "../container";
import { STRUCTURES } from "../structures";
import { verifyDieline } from "../verify";
import type { Dieline, Panel, StructureDef, Vec2 } from "../types";
import { CONTAINER_PRESETS, CONTAINER_STRUCTURES } from "../styles/containers";
import { FOOD_STRUCTURES } from "../styles/food";
import { AR_PHRASES } from "../../i18n/ar";
import { containerBounds, placeLabelPoint, planContainer, triangulatePanel, type V3 } from "../../client/containerMesh";

const ALL = [...CONTAINER_STRUCTURES, ...FOOD_STRUCTURES.filter((s) => s.id === "paper-cup" || s.id === "cone-sleeve")];
const build = (s: StructureDef, L = s.dims.L.default, W = s.dims.W.default, H = s.dims.H.default): Dieline =>
  s.build({ L, W, H, board: getBoard(s.materials[0]) });
const sizes = (s: StructureDef): [number, number, number][] => {
  const { L, W, H } = s.dims;
  return [
    [L.min, W.min, H.min],
    [L.default, W.default, H.default],
    [L.max, W.max, H.max],
    [L.min, W.max, H.max],
    [L.max, W.min, H.min],
    ...(CONTAINER_PRESETS[s.id] ?? []).map((p) => [p.L, p.W, p.H] as [number, number, number]),
  ];
};
const spec = (d: Dieline): ContainerSpec => {
  expect(d.container, `${d.styleId} has a container`).toBeDefined();
  return d.container!;
};
const width = (p: Panel) => Math.max(...p.polygon.map((v) => v[0])) - Math.min(...p.polygon.map((v) => v[0]));
const area = (ring: Vec2[]) => Math.abs(ring.reduce((s, [x0, y0], i) => s + x0 * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y0, 0)) / 2;

/** Distance from a 3D point to the body surface at its own height. */
function offSurface(sp: ContainerSpec, [x, y, z]: V3): number {
  const sec = sectionAt(sp, z);
  const u = x - sp.at[0];
  const v = y - sp.at[1];
  if (!sec.poly && sec.beta >= Math.PI / 2 - 1e-9) return Math.abs(Math.hypot(u, v) - profileRadiusAt(sp, z));
  const at = (s: number) => {
    const p = sectionPoint(sec, s).p;
    return Math.hypot(p[0] - u, p[1] - v);
  };
  // coarse search, then refine around the nearest sample
  const n = 720;
  let k0 = 0;
  for (let k = 1; k < n; k++) if (at((sec.girth * k) / n) < at((sec.girth * k0) / n)) k0 = k;
  let [lo, hi] = [(sec.girth * (k0 - 1)) / n, (sec.girth * (k0 + 1)) / n];
  for (let i = 0; i < 60; i++) {
    const m1 = lo + (hi - lo) / 3;
    const m2 = hi - (hi - lo) / 3;
    if (at(m1) < at(m2)) hi = m2;
    else lo = m1;
  }
  return at((lo + hi) / 2);
}

describe("container structures", () => {
  it("adds seventeen container structures to the catalog with unique ids and codes", () => {
    expect(CONTAINER_STRUCTURES).toHaveLength(17);
    for (const s of CONTAINER_STRUCTURES) {
      expect(STRUCTURES).toContain(s);
      expect(s.category).toBe("container");
      expect(s.code).toMatch(/^DM-CON-\d\d$/);
      expect(s.blurb.length).toBeGreaterThan(20);
      expect(s.materials.length).toBeGreaterThanOrEqual(3);
      expect(STRUCTURES.filter((x) => x.id === s.id || x.code === s.code)).toHaveLength(1);
    }
  });

  it.each(ALL.map((s) => [s.id, s] as const))("%s is valid at min, default, max, odd sizes and every preset", (_id, s) => {
    for (const [L, W, H] of sizes(s)) {
      const d = build(s, L, W, H);
      expect(verifyDieline(d), `${s.id} ${L}×${W}×${H}`).toEqual([]);
      const sp = spec(d);
      // every panel is placed by exactly one wrap (fins count with their band)
      const covered = sp.wraps.flatMap((w) => [...w.panels, ...(w.mode === "band" ? (w.fins ?? []).map((f) => f.panel) : [])]);
      expect([...covered].sort()).toEqual(d.panels.map((p) => p.id).sort());
      // heights in the outline never go down; the label band sits on the body
      for (let i = 1; i < sp.profile.length; i++) expect(sp.profile[i][1]).toBeGreaterThanOrEqual(sp.profile[i - 1][1]);
      const zMax = Math.max(...sp.profile.map((p) => p[1]));
      expect(sp.label.bottom).toBeGreaterThanOrEqual(0);
      expect(sp.label.top).toBeGreaterThan(sp.label.bottom);
      expect(sp.label.top).toBeLessThanOrEqual(zMax + 1e-6);
      // the body stands behind the flat blank, clear of it
      const rMax = Math.max(...sp.profile.map((p) => p[0]));
      expect(sp.at[1] - rMax).toBeGreaterThanOrEqual(d.bbox.maxY - 1e-6);
    }
  });

  it("has 3–6 named presets for every structure", () => {
    for (const s of CONTAINER_STRUCTURES) {
      const presets = CONTAINER_PRESETS[s.id];
      expect(presets.length, s.id).toBeGreaterThanOrEqual(3);
      expect(presets.length, s.id).toBeLessThanOrEqual(6);
      expect(new Set(presets.map((p) => p.id)).size).toBe(presets.length);
      for (const p of presets) {
        for (const k of ["L", "W", "H"] as const) {
          expect(p[k]).toBeGreaterThanOrEqual(s.dims[k].min);
          expect(p[k]).toBeLessThanOrEqual(s.dims[k].max);
        }
      }
    }
  });

  it.each(["can-sleeve", "bottle-wrap-label", "jar-labels", "lip-balm-label", "candle-jar-wrap", "squeeze-tube"])(
    "%s: the wrap is the girth plus the overlap, within 1 mm",
    (id) => {
      const s = CONTAINER_STRUCTURES.find((x) => x.id === id)!;
      for (const [L, W, H] of sizes(s)) {
        const d = build(s, L, W, H);
        const sp = spec(d);
        const wall = d.panels.find((p) => p.role === "wall")!;
        const glue = d.panels.find((p) => p.role === "glue" && p.parent === wall.id && Math.abs(p.hinge![0][0] - p.hinge![1][0]) < 1e-9)!;
        const r = profileRadiusAt(sp, sp.label.bottom + 0.5);
        expect(Math.abs(width(wall) - 2 * Math.PI * r)).toBeLessThan(1);
        expect(Math.abs(width(wall) + width(glue) - (Math.PI * L + width(glue)))).toBeLessThan(1);
        expect(width(glue)).toBeGreaterThanOrEqual(2);
        expect(width(glue)).toBeLessThanOrEqual(10);
      }
    },
  );

  it("can sleeve: a 330 ml can (66 × 115 mm) takes a 213 mm wide sleeve with its 6 mm seam", () => {
    const d = build(CONTAINER_STRUCTURES[0], 66, 104, 115);
    expect(d.bbox.width).toBeCloseTo(Math.PI * 66 + 6, 6);
    expect(d.bbox.height).toBeCloseTo(104, 6);
    expect(spec(d).label.top).toBeLessThanOrEqual(115);
  });

  it("wine neck label is the cone development of the shoulder: it wraps 70 % of the way round", () => {
    const d = build(CONTAINER_STRUCTURES.find((x) => x.id === "wine-labels")!);
    const sp = spec(d);
    const plan = planContainer(d)!;
    const neck = d.panels.find((p) => p.id === "neck")!;
    const angles = neck.polygon.map((v) => {
      const [x, y] = placeLabelPoint(plan, "neck", v, 1);
      return Math.atan2(x - sp.at[0], -(y - sp.at[1]));
    });
    expect(Math.max(...angles) - Math.min(...angles)).toBeCloseTo(0.7 * 2 * Math.PI, 1);
    // and its front label sits on the straight body
    expect(profileRadiusAt(sp, sp.label.bottom)).toBeCloseTo(76 / 2, 6);
    expect(profileRadiusAt(sp, sp.label.top)).toBeCloseTo(76 / 2, 6);
  });

  it("paper cup wall rolls once round plus its seam", () => {
    const d = build(FOOD_STRUCTURES.find((x) => x.id === "paper-cup")!, 80, 56, 93);
    const sp = spec(d);
    const plan = planContainer(d)!;
    const wall = d.panels.find((p) => p.id === "wall")!;
    // unwrap the angle along the outer (rim) arc, which runs in order along the polygon's first half
    const rim = wall.polygon.slice(0, wall.polygon.length / 2).map((v) => placeLabelPoint(plan, "wall", v, 1));
    let turn = 0;
    for (let i = 1; i < rim.length; i++) {
      const a0 = Math.atan2(rim[i - 1][1] - sp.at[1], rim[i - 1][0] - sp.at[0]);
      const a1 = Math.atan2(rim[i][1] - sp.at[1], rim[i][0] - sp.at[0]);
      turn += Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0));
    }
    expect(Math.abs(turn)).toBeCloseTo(2 * Math.PI + 6 / 40, 2);
    expect(Math.max(...rim.map((p) => p[2]))).toBeCloseTo(93, 0);
  });
});

const byId = (id: string) => CONTAINER_STRUCTURES.find((x) => x.id === id)!;
const sec0 = (d: Dieline) => sectionAt(spec(d), spec(d).label.bottom + 0.5);

describe("more container shapes (DM-CON-10 onwards)", () => {
  it.each(["dropper-bottle-label", "vial-label", "food-tin-label", "square-jar-label", "hex-jar-label"])(
    "%s: the wrap is the body's girth at the label plus the overlap, within 1 mm",
    (id) => {
      const s = byId(id);
      for (const [L, W, H] of sizes(s)) {
        const d = build(s, L, W, H);
        const wall = d.panels.find((p) => p.id === "label")!;
        const glue = d.panels.find((p) => p.id === "overlap")!;
        expect(Math.abs(width(wall) - sec0(d).girth)).toBeLessThan(1);
        expect(width(glue)).toBeGreaterThanOrEqual(2);
        expect(width(glue)).toBeLessThanOrEqual(10);
      }
    },
  );

  it("round bottles and vials wrap at π × diameter; the food tin at π × (diameter − 2 × seam)", () => {
    for (const [id, inset] of [["dropper-bottle-label", 0], ["vial-label", 0], ["food-tin-label", 2.2]] as const) {
      for (const [L, W, H] of sizes(byId(id))) {
        const d = build(byId(id), L, W, H);
        expect(width(d.panels.find((p) => p.id === "label")!)).toBeCloseTo(Math.PI * (L - inset), 6);
      }
    }
    // a 400 g can (73 × 110 mm): label between the 3.2 mm seams
    const tin = build(byId("food-tin-label"), 73, 200, 110);
    expect(tin.bbox.height).toBeLessThanOrEqual(110 - 2 * 3.2);
    expect(spec(tin).label.bottom).toBeGreaterThanOrEqual(3.2 + 1);
  });

  it("square and hex jar labels are the rounded polygon's perimeter: n·2(a − c)·tan(π/n) + 2πc", () => {
    for (const [id, n, k] of [["square-jar-label", 4, 0.16], ["hex-jar-label", 6, 0.1]] as const) {
      for (const [L, W, H] of sizes(byId(id))) {
        const d = build(byId(id), L, W, H);
        const a = L / 2;
        const c = k * a;
        const perimeter = n * 2 * (a - c) * Math.tan(Math.PI / n) + 2 * Math.PI * c;
        expect(width(d.panels.find((p) => p.id === "label")!)).toBeCloseTo(perimeter, 6);
        // and the round neck takes a twist-off lid at least 7 mm narrower than the flats
        expect(2 * spec(d).closure!.radius - 1.2).toBeLessThanOrEqual(L - 7 + 1e-9);
      }
    }
  });

  it("faceted labels lie flat on the faces: the square jar's front and right faces, the perfume front face", () => {
    const d = build(byId("square-jar-label"), 66, 55, 105);
    const sp = spec(d);
    const plan = planContainer(d)!;
    const wall = d.panels.find((p) => p.id === "label")!;
    const G = width(wall);
    const z = 20;
    // a strip across the whole front face (flat part 2·(33 − 5.28) mm wide) sits on the plane y = −33
    for (let x = G / 2 - 25; x <= G / 2 + 25; x += 5) {
      const q = placeLabelPoint(plan, "label", [x, z], 1);
      expect(Math.abs(q[1] - (sp.at[1] - 33))).toBeLessThan(0.5);
    }
    const right = placeLabelPoint(plan, "label", [G / 2 + G / 4, z], 1);
    expect(right[0] - sp.at[0]).toBeCloseTo(33, 0);
    expect(right[1] - sp.at[1]).toBeCloseTo(0, 6);
    const back = placeLabelPoint(plan, "label", [G, z], 1);
    expect(back[1] - sp.at[1]).toBeCloseTo(33, 0);

    const p = build(byId("perfume-atomizer-label"), 56, 34, 95);
    const pp = planContainer(p)!;
    const ps = spec(p);
    const front = p.panels.find((x) => x.id === "front")!;
    for (const v of front.polygon) {
      const q = placeLabelPoint(pp, "front", v, 1);
      expect(Math.abs(q[1] - (ps.at[1] - 0.62 * 28))).toBeLessThan(0.5);
    }
    // the label fits the flat face with room to spare at each corner
    expect(width(front)).toBeLessThanOrEqual(2 * 28 * (1 - 0.22 * 0.62) - 8 + 1e-9);
  });

  it("condiment bottle: the front label faces the front and the back label the back, each 38 % of the girth", () => {
    const d = build(byId("condiment-bottle-labels"));
    const sp = spec(d);
    const plan = planContainer(d)!;
    const G = sec0(d).girth;
    for (const [id, sign] of [["front", -1], ["back", 1]] as const) {
      const panel = d.panels.find((p) => p.id === id)!;
      expect(width(panel)).toBeCloseTo(0.38 * G, -1);
      const xs = panel.polygon.map((v) => v[0]);
      const mid: Vec2 = [(Math.min(...xs) + Math.max(...xs)) / 2, 30];
      const q = placeLabelPoint(plan, id, mid, 1);
      expect(Math.abs(q[0] - sp.at[0])).toBeLessThan(0.5);
      expect(Math.sign(q[1] - sp.at[1])).toBe(sign);
    }
  });

  it("vials take a 13 mm crimp seal up to 20 mm across and a 20 mm seal from 22 mm (ISO 8362-1)", () => {
    const flange = (L: number, H: number) => Math.max(...spec(build(byId("vial-label"), L, 20, H)).profile.filter((p) => p[1] > H - 1).map((p) => p[0]));
    expect(2 * flange(16, 35)).toBeCloseTo(13, 6);
    expect(2 * flange(24, 45)).toBeCloseTo(20, 6);
    const sp = spec(build(byId("vial-label"), 24, 25, 45));
    expect(sp.fittings?.[0].material).toBe("aluminium");
    expect(sp.closure!.bottom).toBeGreaterThanOrEqual(45);
  });

  it("jug handle stands clear of the body between its two ends, which sink into it, and the bounds include it", () => {
    for (const [L, W, H] of sizes(byId("handled-jug-label"))) {
      const d = build(byId("handled-jug-label"), L, W, H);
      const sp = spec(d);
      const h = sp.handle!;
      const halfX = (z: number) => {
        const sec = sectionAt(sp, z);
        return sectionPoint(sec, sec.girth / 4).p[0];
      };
      expect(h.path[0][0]).toBeLessThan(halfX(h.path[0][2]));
      expect(h.path[h.path.length - 1][0]).toBeLessThan(halfX(h.path[h.path.length - 1][2]));
      const mid = h.path[2];
      expect(mid[0] - h.radius - halfX(mid[2])).toBeGreaterThanOrEqual(14); // room for the fingers
      expect(containerBounds(d, 1).max[0]).toBeGreaterThan(sp.at[0] + mid[0]);
    }
  });
});

describe("container meshes", () => {
  it.each(ALL.map((s) => [s.id, s] as const))("%s: label meshes cover each panel, lie flat at t = 0 and on the body at t = 1", (_id, s) => {
    for (const [L, W, H] of [sizes(s)[0], sizes(s)[1], sizes(s)[2]]) {
      const d = build(s, L, W, H);
      const sp = spec(d);
      const plan = planContainer(d)!;
      const onBody = new Set(sp.wraps.flatMap((w) => (w.mode === "band" || w.mode === "cone" ? w.panels : [])));
      for (const p of d.panels) {
        const { points, indices } = triangulatePanel(p, 4);
        let a = 0;
        for (let i = 0; i < indices.length; i += 3) {
          const [u, v, w] = [points[indices[i]], points[indices[i + 1]], points[indices[i + 2]]];
          const signed = (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]);
          expect(signed).toBeGreaterThan(0); // print side up
          a += signed / 2;
        }
        expect(a).toBeCloseTo(area(p.polygon), 0);
        for (const v of p.polygon) {
          const q = placeLabelPoint(plan, p.id, v, 0);
          expect(q[0]).toBeCloseTo(v[0], 9);
          expect(q[1]).toBeCloseTo(v[1], 9);
          expect(q[2]).toBeCloseTo(0, 9);
        }
        if (!onBody.has(p.id)) continue;
        for (const v of points) {
          const q = placeLabelPoint(plan, p.id, v, 1);
          expect(offSurface(sp, q), `${s.id} ${p.id} at ${v}`).toBeLessThan(0.5);
        }
      }
      const b = containerBounds(d, 1);
      expect(b.max[2]).toBeGreaterThanOrEqual(Math.max(...sp.profile.map((p) => p[1])) - 1e-6);
    }
  });

  it("pouch side seals stand out sideways as one fin, front and back together", () => {
    const d = build(CONTAINER_STRUCTURES.find((x) => x.id === "stand-up-pouch")!);
    const sp = spec(d);
    const plan = planContainer(d)!;
    const outer = (id: string) => {
      const p = d.panels.find((x) => x.id === id)!;
      const x = id.endsWith("left") ? Math.min(...p.polygon.map((v) => v[0])) : Math.max(...p.polygon.map((v) => v[0]));
      return placeLabelPoint(plan, id, [x, 50], 1);
    };
    const fr = outer("front-right");
    const bl = d.panels.find((x) => x.id === "back-left")!;
    const blq = placeLabelPoint(plan, "back-left", [Math.min(...bl.polygon.map((v) => v[0])), 50], 1);
    expect(fr[0] - sp.at[0]).toBeGreaterThan(0);
    expect(Math.hypot(fr[0] - blq[0], fr[1] - blq[1])).toBeLessThan(0.5);
    expect(Math.abs(fr[1] - sp.at[1])).toBeLessThan(0.5);
    const fl = outer("front-left");
    expect(fl[0] - sp.at[0]).toBeLessThan(-(160 - 16) / 2);
  });
});

describe("container Arabic", () => {
  it("translates every name, blurb, panel name, dimension label and preset", () => {
    const missing: string[] = [];
    const need = (s: string) => {
      if (!AR_PHRASES[s]) missing.push(s);
    };
    for (const s of CONTAINER_STRUCTURES) {
      need(s.name);
      need(s.blurb);
      for (const k of ["L", "W", "H"] as const) need(s.dims[k].label);
      for (const p of build(s).panels) need(p.name);
      for (const p of CONTAINER_PRESETS[s.id]) {
        need(p.name);
        if (p.note) need(p.note);
      }
    }
    need("Labels & containers");
    expect(missing).toEqual([]);
  });
});
