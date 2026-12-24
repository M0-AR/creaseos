import type { Vec2 } from "./types";

export type ContainerMaterial = "aluminium" | "glass" | "plastic" | "paper" | "foil";

/**
 * How one label piece goes onto the body in 3D. Blank coordinates are mm, as in the panels; body heights are mm
 * above the floor. Every mode keeps the printed side (the side seen in the 2D proof) on the outside.
 * - band: wraps around the body. Blank x − frontX is the arc length from the front centre (scaled to the body's
 *   girth at each height, as a shrink sleeve does), blank y − baseY + z0 is the height.
 *   Rolling starts at arc length `rollFrom` (default 0, the front). `fins` are seal strips beside the band that stand
 *   out from the body (pouch side seals, the back fin of a flow wrap): `edgeX` is the blank x of the edge they grow
 *   from, `at` the arc length on the body where they stand.
 * - cone: a flat sector (cup wall, crescent neck label) rolled onto a cone. The sector's apex is `apex`, its
 *   middle points along `midDeg`; the cone has half-angle `halfAngleDeg`, its apex at height `zApex` on the axis,
 *   and opens upwards (a cup) or narrows upwards (a bottle shoulder).
 * - disc: a flat piece laid on the body (a lid label, a cup bottom), its centre `center` placed at height z.
 * - floor: the bottom gusset of a pouch, pressed into the oval base.
 */
export type LabelWrap =
  | {
      mode: "band";
      panels: string[];
      frontX: number;
      baseY: number;
      z0: number;
      girth: number;
      rollFrom?: number;
      fins?: { panel: string; edgeX: number; at: number }[];
    }
  | { mode: "cone"; panels: string[]; apex: Vec2; midDeg: number; zApex: number; halfAngleDeg: number; opensUp: boolean }
  | { mode: "disc"; panels: string[]; center: Vec2; z: number }
  | { mode: "floor"; panels: string[]; center: Vec2; half: Vec2; z: number };

/** A cap, lid, capsule or topping: a round solid on the body's axis. */
export interface ContainerClosure {
  radius: number;
  bottom: number;
  top: number;
  material: ContainerMaterial;
  tint: string;
  shape?: "cylinder" | "dome";
}

/**
 * Faceted bodies (square and hexagonal jars, flat perfume bottles, jugs, oval squeeze bottles): the section is a
 * polygon of `sides` flat faces joined by round corners, one face looking at the front (−y). Face k looks along
 * θ = −90° + k·360°/sides and stands A·√(cos²θ + aspect²·sin²θ) from the axis (A = half the width across the left and
 * right faces; `aspect` = depth / width, default 1). Corners are `corner` × the nearest face distance in radius
 * (1 = fully round: a circle, or a stadium when aspect < 1). `round` blends the section into a circle along the
 * height, as [blend 0–1, height] pairs (a square shoulder turning into a round neck); 0 below the first pair.
 */
export interface Facets {
  sides: number;
  aspect?: number;
  corner: number;
  round?: Vec2[];
}

/** A grip on the outside of the body (a jug handle): a tube along `path`, points [x, y, z] from the body's axis. */
export interface ContainerHandle {
  path: [number, number, number][];
  radius: number;
  material: ContainerMaterial;
  tint: string;
}

/**
 * A container a label or wrap goes on. It is not folded from the blank: the 3D views build its body from
 * `profile` and wrap the label panels around it (see src/lib/client/containerMesh.ts).
 */
export interface ContainerSpec {
  kind: "can" | "bottle" | "jar" | "tube" | "cup" | "cone" | "pouch";
  /**
   * Body outline, bottom to top, as [radius mm, height mm] points with heights that never go down. For tubes and
   * pouches the radius is the girth radius (girth / 2π): the section keeps that girth and is squeezed to `depth`.
   */
  profile: Vec2[];
  /** Squeezed bodies (tubes, pouches, pillow packs): half the front-to-back depth along the height, as [half depth, height]. */
  depth?: Vec2[];
  /** Flat-faced bodies; the profile radius is then the girth radius (girth / 2π), as for squeezed bodies. */
  facets?: Facets;
  /** The main label band on the body, as heights in mm from the bottom. */
  label: { bottom: number; top: number };
  /** What the body outside the label is made of, and its colour. */
  material: ContainerMaterial;
  tint: string;
  /** See-through bodies: what is inside (drink, jam, wax), inset from the outer wall, up to height `top`. */
  contents?: { inset: number; top: number; tint: string };
  closure?: ContainerClosure;
  /** More round parts on the axis: a collar under a cap, a crimp seal, a dropper bulb, a pipette inside the glass. */
  fittings?: ContainerClosure[];
  handle?: ContainerHandle;
  /** Where the body stands in blank coordinates (its axis) while the label is flat; the labels wrap onto it there. */
  at: Vec2;
  /** One entry per label piece; every panel of the blank is in exactly one (a fin counts as in its band). */
  wraps: LabelWrap[];
}

/** The parts of a spec that give the body its shape. */
export type BodyShape = Pick<ContainerSpec, "profile" | "depth" | "facets">;

/** Radius of the body at height z (girth radius for squeezed bodies). Flat steps (a bottom, a lid) are skipped. */
export function profileRadiusAt(spec: BodyShape, z: number): number {
  const p = spec.profile;
  const rising: number[] = [];
  for (let i = 0; i + 1 < p.length; i++) if (p[i + 1][1] > p[i][1]) rising.push(i);
  if (rising.length === 0) return p[0]?.[0] ?? 0;
  const first = rising[0];
  const last = rising[rising.length - 1];
  if (z <= p[first][1]) return p[first][0];
  if (z >= p[last + 1][1]) return p[last + 1][0];
  for (const i of rising) {
    const [r0, z0] = p[i];
    const [r1, z1] = p[i + 1];
    if (z >= z0 && z <= z1) return r0 + ((r1 - r0) * (z - z0)) / (z1 - z0);
  }
  return p[last + 1][0];
}

/** Half depth of a squeezed body at height z, never more than the girth radius r (round). */
export function depthAt(spec: BodyShape, z: number, r: number): number {
  const d = spec.depth;
  if (!d || d.length === 0 || z < d[0][1]) return r;
  if (z >= d[d.length - 1][1]) return Math.min(r, d[d.length - 1][0]);
  for (let i = 0; i + 1 < d.length; i++) {
    const [a0, z0] = d[i];
    const [a1, z1] = d[i + 1];
    if (z >= z0 && z <= z1) return Math.min(r, z1 > z0 ? a0 + ((a1 - a0) * (z - z0)) / (z1 - z0) : a1);
  }
  return r;
}

/**
 * A body section: a lens of two circular arcs of radius rho, each spanning 2·beta, with girth 2π·r. beta = π/2 is a
 * circle of radius r; a small beta is nearly flat (half width girth / 4), as a tube is at its crimp.
 */
export interface Section {
  girth: number;
  beta: number;
  rho: number;
  /** Faceted sections: the inner polygon (start vertex of each face), face directions, face lengths, corner radius. */
  poly?: { verts: Vec2[]; theta: number[]; edges: number[]; c: number };
}

const MIN_BETA = 0.004;

export function section(r: number, halfDepth: number): Section {
  const girth = 2 * Math.PI * r;
  if (r <= 0) return { girth: 0, beta: Math.PI / 2, rho: 0 };
  if (halfDepth >= r - 1e-6) return { girth, beta: Math.PI / 2, rho: r };
  // half depth of the lens = rho·(1 − cos β) = (girth / 4)·(1 − cos β) / β, which rises with β: solve by bisection
  const target = Math.max(0, halfDepth);
  let lo = MIN_BETA;
  let hi = Math.PI / 2;
  for (let i = 0; i < 48; i++) {
    const mid = (lo + hi) / 2;
    if ((girth / 4) * ((1 - Math.cos(mid)) / mid) < target) lo = mid;
    else hi = mid;
  }
  const beta = (lo + hi) / 2;
  return { girth, beta, rho: girth / (4 * beta) };
}

/**
 * Point and outward normal on a section at arc length s from the front centre, going right (+x) seen from the
 * front, in section coordinates: u along engine x, v along engine y (the front faces −y). `off` pushes the point
 * out along the normal (label thickness).
 */
export function sectionPoint(sec: Section, s: number, off = 0): { p: Vec2; n: Vec2; t: Vec2 } {
  const { girth, beta, rho } = sec;
  if (girth <= 0) return { p: [0, 0], n: [0, -1], t: [1, 0] };
  if (sec.poly) return facetPoint(sec, s, off);
  // wrap s into [−girth/4, 3·girth/4): the front arc, then the back arc
  const w = ((((s + girth / 4) % girth) + girth) % girth) - girth / 4;
  if (w <= girth / 4) {
    const psi = w / rho;
    // centre of the front arc is (0, rho·cos β); written with sines so it stays exact when β is tiny
    const v = -2 * rho * Math.sin((beta + psi) / 2) * Math.sin((beta - psi) / 2);
    const n: Vec2 = [Math.sin(psi), -Math.cos(psi)];
    return { p: [rho * Math.sin(psi) + off * n[0], v + off * n[1]], n, t: [Math.cos(psi), Math.sin(psi)] };
  }
  const psi = (w - girth / 2) / rho;
  const v = 2 * rho * Math.sin((beta + psi) / 2) * Math.sin((beta - psi) / 2);
  const n: Vec2 = [-Math.sin(psi), Math.cos(psi)];
  return { p: [-rho * Math.sin(psi) + off * n[0], v + off * n[1]], n, t: [-Math.cos(psi), -Math.sin(psi)] };
}

/** How far a faceted body has blended into a circle at height z (0 faceted, 1 round). */
export function roundAt(f: Facets, z: number): number {
  const d = f.round;
  if (!d || d.length === 0 || z < d[0][1]) return d?.[0]?.[0] ?? 0;
  if (z >= d[d.length - 1][1]) return d[d.length - 1][0];
  for (let i = 0; i + 1 < d.length; i++) {
    const [a0, z0] = d[i];
    const [a1, z1] = d[i + 1];
    if (z >= z0 && z <= z1) return z1 > z0 ? a0 + ((a1 - a0) * (z - z0)) / (z1 - z0) : a1;
  }
  return 0;
}

/** Faceted section shape for A = 1 at blend b: inner polygon, face directions and lengths, corner radius, girth. */
function facetUnit(f: Facets, b: number) {
  const n = Math.max(3, Math.round(f.sides));
  const q = (f.aspect ?? 1) + (1 - (f.aspect ?? 1)) * b;
  const k = Math.min(1, Math.max(0.02, f.corner + (1 - f.corner) * b));
  const theta = Array.from({ length: n }, (_, i) => -Math.PI / 2 + (i * 2 * Math.PI) / n);
  const dist = theta.map((t) => Math.hypot(Math.cos(t), q * Math.sin(t)));
  const c = k * Math.min(...dist);
  // face i's line: p · N_i = dist_i − c; vertex i = where face i − 1 meets face i (the start of face i)
  const verts = theta.map((t1, i) => {
    const j = (i + n - 1) % n;
    const t0 = theta[j];
    const [h0, h1] = [dist[j] - c, dist[i] - c];
    const det = Math.sin(t1 - t0);
    return [(h0 * Math.sin(t1) - h1 * Math.sin(t0)) / det, (h1 * Math.cos(t0) - h0 * Math.cos(t1)) / det] as Vec2;
  });
  const edges = verts.map((v, i) => Math.hypot(verts[(i + 1) % n][0] - v[0], verts[(i + 1) % n][1] - v[1]));
  const girth = edges.reduce((a, e) => a + e, 0) + 2 * Math.PI * c;
  return { verts, theta, edges, c, girth };
}

/** Girth of a faceted body whose left and right faces are `halfWidth` from the axis (at blend b). */
export function facetGirth(f: Facets, halfWidth: number, b = 0): number {
  return facetUnit(f, b).girth * halfWidth;
}

/** The faceted section with girth radius r (girth 2π·r) at blend b. */
export function facetSection(r: number, f: Facets, b: number): Section {
  const u = facetUnit(f, b);
  const A = r > 0 ? (2 * Math.PI * r) / u.girth : 0;
  return {
    girth: 2 * Math.PI * Math.max(0, r),
    beta: Math.PI / 2,
    rho: Math.max(0, r),
    poly: { verts: u.verts.map(([x, y]) => [x * A, y * A]), theta: u.theta, edges: u.edges.map((e) => e * A), c: u.c * A },
  };
}

function facetPoint(sec: Section, s: number, off: number): { p: Vec2; n: Vec2; t: Vec2 } {
  const { verts, theta, edges, c } = sec.poly!;
  const n = verts.length;
  const G = sec.girth;
  let u = (((s + edges[0] / 2) % G) + G) % G;
  const at = (v: Vec2, a: number, along: number, out: number) => {
    const N: Vec2 = [Math.cos(a), Math.sin(a)];
    const T: Vec2 = [-N[1], N[0]];
    return { p: [v[0] + T[0] * along + N[0] * (out + off), v[1] + T[1] * along + N[1] * (out + off)] as Vec2, n: N, t: T };
  };
  for (let k = 0; k < n; k++) {
    if (u <= edges[k]) return at(verts[k], theta[k], u, c);
    u -= edges[k];
    const turn = (2 * Math.PI) / n;
    if (c > 0 && u <= c * turn) return at(verts[(k + 1) % n], theta[k] + u / c, 0, c);
    u -= c * turn;
  }
  return at(verts[0], theta[0], 0, c);
}

/**
 * Arc lengths (from the front centre, once round) where a body ring has its vertices: the same count for every
 * section of one body, with the corners of faceted sections finely divided and their faces flat.
 */
export function ringArcs(sec: Section, around = 96): number[] {
  if (!sec.poly) return Array.from({ length: around + 1 }, (_, k) => -sec.girth / 2 + (sec.girth * k) / around);
  const { edges, c } = sec.poly;
  const n = edges.length;
  const m = Math.ceil(around / n);
  const out = [0];
  let s = edges[0] / 2;
  for (let k = 0; k < n; k++) {
    out.push(s);
    for (let j = 1; j <= m; j++) out.push(s + (c * (2 * Math.PI) * j) / (n * m));
    s += c * ((2 * Math.PI) / n) + edges[(k + 1) % n];
  }
  out.push(sec.girth);
  return out;
}

/** The section of a container at height z. */
export function sectionAt(spec: BodyShape, z: number): Section {
  const r = profileRadiusAt(spec, z);
  if (spec.facets) return facetSection(r, spec.facets, roundAt(spec.facets, z));
  return section(r, depthAt(spec, z, r));
}
