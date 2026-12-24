/**
 * Procedural artwork for the CreaseOS sample brands: repeating patterns, illustrations and logo marks.
 * Every generator is a pure function that returns an SVG string sized in millimetres and is deterministic
 * from its seed, so a dressed design is the same every time it is built.
 */
import { isLightColor, mixHex } from "../tools/layers";

/** Brand colours. `base` is the main pack colour, `ink` the text colour on it, `paper` a light neutral. */
export interface Palette {
  base: string;
  ink: string;
  paper: string;
  accent: string;
  accent2: string;
  accent3: string;
}

export type PatternId =
  | "stripes"
  | "checks"
  | "dots"
  | "waves"
  | "confetti"
  | "terrazzo"
  | "scallops"
  | "leaves"
  | "stars";

export type IllustrationId =
  | "sunburst"
  | "citrus"
  | "cup"
  | "mountains"
  | "flower"
  | "fruit"
  | "flame"
  | "blobs"
  | "droplet"
  | "wheat"
  | "paw"
  | "palm"
  | "pizza"
  | "burger"
  | "capsule"
  | "candle"
  | "sprig";

export const PATTERN_IDS: PatternId[] = [
  "stripes",
  "checks",
  "dots",
  "waves",
  "confetti",
  "terrazzo",
  "scallops",
  "leaves",
  "stars",
];

export const ILLUSTRATION_IDS: IllustrationId[] = [
  "sunburst",
  "citrus",
  "cup",
  "mountains",
  "flower",
  "fruit",
  "flame",
  "blobs",
  "droplet",
  "wheat",
  "paw",
  "palm",
  "pizza",
  "burger",
  "capsule",
  "candle",
  "sprig",
];

export type LogoShape = "roundel" | "hex" | "arch" | "diamond" | "shield" | "square";

export interface LogoSpec {
  shape: LogoShape;
  /** One to three letters drawn in the middle when there is no glyph. */
  monogram: string;
  /** A small illustration drawn in the middle instead of the monogram. */
  glyph?: IllustrationId;
  /** Words set around the ring of a roundel. */
  ring?: string;
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

/** Rounds to 0.01 for compact SVG numbers. */
export function f(v: number): string {
  const r = Math.round(v * 100) / 100;
  return Object.is(r, -0) ? "0" : String(r);
}

export function escXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** FNV-1a hash of a string, as an unsigned 32-bit number. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export type Rng = () => number;

/** Seeded random numbers in [0, 1) (mulberry32). */
export function makeRng(seed: string): Rng {
  let a = hashString(seed) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const between = (r: Rng, lo: number, hi: number) => lo + (hi - lo) * r();

type Pt = [number, number];

/** A smooth closed path through the points (Catmull-Rom as cubic Béziers). */
function smoothClosed(pts: Pt[]): string {
  const n = pts.length;
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return `${d}Z`;
}

function polar(cx: number, cy: number, r: number, deg: number): Pt {
  const a = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

function poly(pts: Pt[]): string {
  return pts.map((p) => `${f(p[0])},${f(p[1])}`).join(" ");
}

/** Darker or lighter shade of a colour. t > 0 mixes towards black, t < 0 towards white. */
export function shade(hex: string, t: number): string {
  return t >= 0 ? mixHex(hex, "#000000", t) : mixHex(hex, "#ffffff", -t);
}

/** Dots per inch the image layers are described at, so print checks see them as print-ready. */
export const ART_DPI = 300;

export interface MotifImage {
  src: string;
  naturalW: number;
  naturalH: number;
}

export function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Wraps inner SVG in a document of w x h millimetres (viewBox in mm, pixel size at ART_DPI). */
export function svgDoc(inner: string, w: number, h: number, viewBox?: string, xlink = false): string {
  const px = (mm: number) => Math.max(1, Math.ceil((mm / 25.4) * ART_DPI));
  const ns = xlink ? ' xmlns:xlink="http://www.w3.org/1999/xlink"' : "";
  return `<svg xmlns="http://www.w3.org/2000/svg"${ns} width="${px(w)}" height="${px(h)}" viewBox="${viewBox ?? `0 0 ${f(w)} ${f(h)}`}">${inner}</svg>`;
}

/** An SVG document as an image-layer source with natural size at ART_DPI. */
export function motifImage(svg: string, wMm: number, hMm: number): MotifImage {
  return {
    src: svgToDataUrl(svg),
    naturalW: Math.max(1, Math.ceil((wMm / 25.4) * ART_DPI)),
    naturalH: Math.max(1, Math.ceil((hMm / 25.4) * ART_DPI)),
  };
}

// ---------------------------------------------------------------------------
// Repeating patterns
// ---------------------------------------------------------------------------

export interface PatternColors {
  bg: string;
  fg: string[];
}

export interface PatternOptions {
  seed: string;
  /** Repeat size in mm. */
  tile: number;
  /** Where the image sits on the blank (page mm), so tiles line up across neighbouring panels. */
  offsetX?: number;
  offsetY?: number;
  /** Optional clip outline in image mm (a non-rectangular panel). The fill is also stroked to cover the cut. */
  outline?: Pt[][];
}

/** Repeats seeded shapes on a square tile, copying the ones that cross an edge so the tile is seamless. */
function wrapped(T: number, items: { x: number; y: number; r: number; svg: (x: number, y: number) => string }[]): string {
  const out: string[] = [];
  for (const it of items) {
    for (const dx of [-T, 0, T]) {
      for (const dy of [-T, 0, T]) {
        const x = it.x + dx;
        const y = it.y + dy;
        if (x + it.r < 0 || x - it.r > T || y + it.r < 0 || y - it.r > T) continue;
        out.push(it.svg(x, y));
      }
    }
  }
  return out.join("");
}

function patternTile(id: PatternId, T: number, c: PatternColors, r: Rng): { w: number; h: number; body: string; rotate?: number } {
  const fg = (i: number) => c.fg[i % Math.max(1, c.fg.length)] ?? "#000000";
  switch (id) {
    case "stripes": {
      const w = T * 0.62;
      return {
        w: T,
        h: T,
        rotate: -35,
        body:
          `<rect x="0" y="0" width="${f(w * 0.5)}" height="${f(T)}" fill="${fg(0)}"/>` +
          `<rect x="${f(w * 0.5 + T * 0.09)}" y="0" width="${f(T * 0.05)}" height="${f(T)}" fill="${fg(1)}"/>` +
          `<rect x="${f(w * 0.5 + T * 0.2)}" y="0" width="${f(T * 0.05)}" height="${f(T)}" fill="${fg(1)}"/>`,
      };
    }
    case "checks": {
      const h = T / 2;
      return {
        w: T,
        h: T,
        body:
          `<rect x="0" y="0" width="${f(T)}" height="${f(h)}" fill="${fg(0)}" fill-opacity="0.5"/>` +
          `<rect x="0" y="0" width="${f(h)}" height="${f(T)}" fill="${fg(0)}" fill-opacity="0.5"/>` +
          `<rect x="${f(h * 0.45)}" y="0" width="${f(T * 0.025)}" height="${f(T)}" fill="${fg(1)}" fill-opacity="0.35"/>` +
          `<rect x="0" y="${f(h * 0.45)}" width="${f(T)}" height="${f(T * 0.025)}" fill="${fg(1)}" fill-opacity="0.35"/>`,
      };
    }
    case "dots": {
      const big = T * 0.13;
      const small = T * 0.05;
      return {
        w: T,
        h: T,
        body:
          `<circle cx="${f(T / 4)}" cy="${f(T / 4)}" r="${f(big)}" fill="${fg(0)}"/>` +
          `<circle cx="${f((3 * T) / 4)}" cy="${f((3 * T) / 4)}" r="${f(big)}" fill="${fg(1)}"/>` +
          `<circle cx="${f((3 * T) / 4)}" cy="${f(T / 4)}" r="${f(small)}" fill="${fg(2)}"/>` +
          `<circle cx="${f(T / 4)}" cy="${f((3 * T) / 4)}" r="${f(small)}" fill="${fg(2)}"/>`,
      };
    }
    case "waves": {
      const h = T * 0.5;
      const sw = T * 0.07;
      const wave = (y: number, amp: number) =>
        `M${f(-T * 0.0)} ${f(y)} C${f(T * 0.25)} ${f(y - amp)} ${f(T * 0.25)} ${f(y - amp)} ${f(T * 0.5)} ${f(y)} S${f(T * 0.75)} ${f(y + amp)} ${f(T)} ${f(y)}`;
      return {
        w: T,
        h,
        body:
          `<path d="${wave(h * 0.3, h * 0.28)}" fill="none" stroke="${fg(0)}" stroke-width="${f(sw)}" stroke-linecap="butt"/>` +
          `<path d="${wave(h * 0.78, h * 0.28)}" fill="none" stroke="${fg(1)}" stroke-width="${f(sw * 0.45)}" stroke-linecap="butt"/>`,
      };
    }
    case "confetti": {
      const S = T * 1.6;
      const items = Array.from({ length: 16 }, (_, i) => {
        const kind = Math.floor(r() * 4);
        const size = between(r, 0.04, 0.085) * S;
        const rot = between(r, 0, 360);
        const col = fg(i);
        return {
          x: r() * S,
          y: r() * S,
          r: size * 2.2,
          svg: (x: number, y: number) => {
            const tr = `transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})"`;
            if (kind === 0) return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(size * 0.6)}" fill="${col}"/>`;
            if (kind === 1)
              return `<rect ${tr} x="${f(-size)}" y="${f(-size * 0.32)}" width="${f(size * 2)}" height="${f(size * 0.64)}" rx="${f(size * 0.3)}" fill="${col}"/>`;
            if (kind === 2)
              return `<polygon ${tr} points="${poly([
                [0, -size * 0.8],
                [size * 0.75, size * 0.55],
                [-size * 0.75, size * 0.55],
              ])}" fill="${col}"/>`;
            return `<path ${tr} d="M${f(-size * 1.1)} 0 q${f(size * 0.37)} ${f(-size * 0.7)} ${f(size * 0.73)} 0 t${f(size * 0.73)} 0 t${f(size * 0.73)} 0" fill="none" stroke="${col}" stroke-width="${f(size * 0.28)}" stroke-linecap="round"/>`;
          },
        };
      });
      return { w: S, h: S, body: wrapped(S, items) };
    }
    case "terrazzo": {
      const S = T * 1.6;
      const items = Array.from({ length: 22 }, (_, i) => {
        const size = (i < 8 ? between(r, 0.07, 0.12) : between(r, 0.02, 0.05)) * S;
        const n = 5 + Math.floor(r() * 3);
        const base = between(r, 0, 360);
        const pts: Pt[] = Array.from({ length: n }, (_, k) =>
          polar(0, 0, size * between(r, 0.55, 1), base + (k * 360) / n + between(r, -18, 18)),
        );
        const col = fg(i);
        return {
          x: r() * S,
          y: r() * S,
          r: size,
          svg: (x: number, y: number) =>
            `<polygon points="${poly(pts.map(([px, py]) => [px + x, py + y] as Pt))}" fill="${col}"/>`,
        };
      });
      return { w: S, h: S, body: wrapped(S, items) };
    }
    case "scallops": {
      const R = T / 2;
      return {
        w: T,
        h: R,
        body:
          `<path d="M0 0 A${f(R)} ${f(R)} 0 0 0 ${f(T)} 0 Z" fill="${fg(0)}"/>` +
          `<path d="M${f(T * 0.16)} 0 A${f(R * 0.68)} ${f(R * 0.68)} 0 0 0 ${f(T * 0.84)} 0" fill="none" stroke="${fg(1)}" stroke-width="${f(T * 0.03)}"/>` +
          `<circle cx="${f(T / 2)}" cy="${f(R * 0.25)}" r="${f(T * 0.045)}" fill="${fg(1)}"/>`,
      };
    }
    case "leaves": {
      const S = T * 1.8;
      const items = Array.from({ length: 9 }, (_, i) => {
        const L = between(r, 0.09, 0.14) * S;
        const wd = L * between(r, 0.38, 0.5);
        const rot = between(r, 0, 360);
        const col = fg(i % 2);
        const vein = c.bg;
        const berry = i % 3 === 0;
        return {
          x: r() * S,
          y: r() * S,
          r: L * 1.3,
          svg: (x: number, y: number) =>
            `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})">` +
            `<path d="M0 ${f(-L)} C${f(wd)} ${f(-L * 0.45)} ${f(wd)} ${f(L * 0.45)} 0 ${f(L)} C${f(-wd)} ${f(L * 0.45)} ${f(-wd)} ${f(-L * 0.45)} 0 ${f(-L)} Z" fill="${col}"/>` +
            `<path d="M0 ${f(-L * 0.8)} L0 ${f(L * 1.25)}" stroke="${vein}" stroke-width="${f(L * 0.06)}" stroke-linecap="round" stroke-opacity="0.7"/>` +
            (berry ? `<circle cx="${f(L * 0.55)}" cy="${f(L * 0.95)}" r="${f(L * 0.16)}" fill="${fg(2)}"/>` : "") +
            `</g>`,
        };
      });
      return { w: S, h: S, body: wrapped(S, items) };
    }
    case "stars": {
      const star = (cx: number, cy: number, s: number, fill: string) => {
        const sq = (rot: number) =>
          poly([0, 1, 2, 3].map((k) => polar(cx, cy, s, rot + k * 90)));
        return `<polygon points="${sq(0)}" fill="${fill}"/><polygon points="${sq(45)}" fill="${fill}"/>`;
      };
      const lw = T * 0.025;
      return {
        w: T,
        h: T,
        body:
          `<path d="M0 ${f(T / 2)} L${f(T)} ${f(T / 2)} M${f(T / 2)} 0 L${f(T / 2)} ${f(T)}" stroke="${fg(1)}" stroke-width="${f(lw)}" stroke-opacity="0.6"/>` +
          star(T / 2, T / 2, T * 0.3, fg(0)) +
          `<circle cx="${f(T / 2)}" cy="${f(T / 2)}" r="${f(T * 0.11)}" fill="${c.bg}"/>` +
          `<circle cx="${f(T / 2)}" cy="${f(T / 2)}" r="${f(T * 0.05)}" fill="${fg(1)}"/>` +
          [0, T].flatMap((x) => [0, T].map((y) => star(x, y, T * 0.15, fg(1)))).join(""),
      };
    }
  }
}

/** A pattern filling w x h mm. Colours: `bg` underneath, `fg` for the shapes. */
export function patternSvg(id: PatternId, w: number, h: number, colors: PatternColors, opts: PatternOptions): string {
  const T = Math.max(2, opts.tile);
  const r = makeRng(`${opts.seed}:${id}`);
  const tile = patternTile(id, T, colors, r);
  const ox = opts.offsetX ?? 0;
  const oy = opts.offsetY ?? 0;
  // Tiles are laid out with <use> rather than an SVG <pattern>: Chrome's GPU canvas loses pattern fills when the
  // Studio rasterises the whole blank for the 3D view.
  const rot = tile.rotate ?? 0;
  const rad = (-rot * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of [
    [0, 0],
    [w, 0],
    [0, h],
    [w, h],
  ]) {
    const gx = x + ox;
    const gy = y + oy;
    const px = gx * cos - gy * sin;
    const py = gx * sin + gy * cos;
    minX = Math.min(minX, px);
    maxX = Math.max(maxX, px);
    minY = Math.min(minY, py);
    maxY = Math.max(maxY, py);
  }
  const uses: string[] = [];
  for (let i = Math.floor(minX / tile.w) - 1; i <= Math.ceil(maxX / tile.w); i++) {
    for (let j = Math.floor(minY / tile.h) - 1; j <= Math.ceil(maxY / tile.h); j++) {
      uses.push(`<use xlink:href="#t" href="#t" x="${f(i * tile.w)}" y="${f(j * tile.h)}"/>`);
    }
  }
  const defs = `<g id="t">${tile.body}</g>`;
  const tiles = `<g transform="translate(${f(-ox)} ${f(-oy)})${rot ? ` rotate(${f(rot)})` : ""}">${uses.join("")}</g>`;
  let body: string;
  if (opts.outline && opts.outline.length) {
    const d = opts.outline
      .map((ring) => ring.map(([x, y], i) => `${i === 0 ? "M" : "L"}${f(x)} ${f(y)}`).join(" ") + "Z")
      .join(" ");
    body =
      `<clipPath id="o"><path d="${d}"/></clipPath>` +
      `<path d="${d}" fill="${colors.bg}" stroke="${colors.bg}" stroke-width="1.2" stroke-linejoin="round"/>` +
      `<g clip-path="url(#o)">${tiles}</g>`;
  } else {
    body = `<rect x="0" y="0" width="${f(w)}" height="${f(h)}" fill="${colors.bg}"/>${tiles}`;
  }
  return svgDoc(`<defs>${defs}</defs>${body}`, w, h, undefined, true);
}

/** A plain fill of a non-rectangular outline (image mm), slightly stroked to cover the cut edge. */
export function shapeFillSvg(outline: Pt[][], w: number, h: number, fill: string): string {
  const d = outline
    .map((ring) => ring.map(([x, y], i) => `${i === 0 ? "M" : "L"}${f(x)} ${f(y)}`).join(" ") + "Z")
    .join(" ");
  return svgDoc(`<path d="${d}" fill="${fill}" stroke="${fill}" stroke-width="1.2" stroke-linejoin="round"/>`, w, h);
}

// ---------------------------------------------------------------------------
// Illustrations (drawn on a 100 x 100 canvas)
// ---------------------------------------------------------------------------

type Draw = (p: Palette, r: Rng, id: string, bd: boolean) => string;

const ILLUSTRATIONS: Record<IllustrationId, Draw> = {
  sunburst: (p, _r, id, bd) => {
    const rays: string[] = [];
    for (let i = 0; i < 28; i += 2) {
      const a0 = (i * 360) / 28;
      const a1 = ((i + 1) * 360) / 28;
      rays.push(`<polygon points="${poly([[50, 50], polar(50, 50, 80, a0), polar(50, 50, 80, a1)])}" fill="${p.accent}" fill-opacity="0.55"/>`);
    }
    return (
      `<defs><clipPath id="${id}c"><circle cx="50" cy="50" r="48"/></clipPath></defs>` +
      (bd ? `<circle cx="50" cy="50" r="48" fill="${p.accent2}"/>` : "") +
      `<g clip-path="url(#${id}c)">${rays.join("")}</g>` +
      `<circle cx="50" cy="50" r="27" fill="${p.paper}" fill-opacity="0.3"/>` +
      `<circle cx="50" cy="50" r="20" fill="${p.accent3}"/>` +
      `<circle cx="50" cy="50" r="15.5" fill="none" stroke="${p.paper}" stroke-width="1.4" stroke-dasharray="2.2 2.6"/>` +
      (bd ? `<circle cx="50" cy="50" r="48" fill="none" stroke="${shade(p.accent2, 0.25)}" stroke-width="1.5"/>` : "")
    );
  },
  citrus: (p) => {
    const segs: string[] = [];
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a0 = (i * 360) / n + 3;
      const a1 = ((i + 1) * 360) / n - 3;
      const mid = (a0 + a1) / 2;
      const tip = polar(52, 54, 5, mid);
      const o0 = polar(52, 54, 33, a0);
      const o1 = polar(52, 54, 33, a1);
      segs.push(
        `<path d="M${f(tip[0])} ${f(tip[1])} L${f(o0[0])} ${f(o0[1])} A33 33 0 0 1 ${f(o1[0])} ${f(o1[1])} Z" fill="${shade(p.accent, -0.15)}" stroke="${shade(p.accent, -0.15)}" stroke-width="1.6" stroke-linejoin="round"/>`,
      );
      const s = polar(52, 54, 16, mid);
      if (i % 3 === 0) segs.push(`<ellipse cx="${f(s[0])}" cy="${f(s[1])}" rx="1.3" ry="2.4" transform="rotate(${f(mid + 90)} ${f(s[0])} ${f(s[1])})" fill="${p.paper}"/>`);
    }
    return (
      `<path d="M58 14 C72 2 88 6 92 12 C80 22 66 22 58 14 Z" fill="${p.accent3}"/>` +
      `<path d="M60 14 C70 10 80 10 90 12" stroke="${shade(p.accent3, 0.3)}" stroke-width="1" fill="none"/>` +
      `<circle cx="52" cy="54" r="42" fill="${shade(p.accent, 0.08)}"/>` +
      `<circle cx="52" cy="54" r="38" fill="${p.paper}"/>` +
      `<circle cx="52" cy="54" r="35" fill="${shade(p.accent, -0.45)}"/>` +
      segs.join("") +
      `<circle cx="52" cy="54" r="4" fill="${p.paper}"/>` +
      `<path d="M24 34 A34 34 0 0 1 40 22" stroke="${p.paper}" stroke-width="3" stroke-linecap="round" fill="none" stroke-opacity="0.7"/>`
    );
  },
  cup: (p) => {
    const steam = [32, 50, 68]
      .map(
        (x, i) =>
          `<path d="M${x} ${i === 1 ? 34 : 38} c-6 -6 6 -10 0 -16 s6 -10 0 -16" fill="none" stroke="${p.accent2}" stroke-width="3.2" stroke-linecap="round" stroke-opacity="${i === 1 ? 1 : 0.7}"/>`,
      )
      .join("");
    return (
      steam +
      `<ellipse cx="50" cy="88" rx="42" ry="7" fill="${shade(p.accent3, 0.15)}"/>` +
      `<ellipse cx="50" cy="86" rx="42" ry="7" fill="${p.accent3}"/>` +
      `<ellipse cx="50" cy="86" rx="24" ry="3.6" fill="${shade(p.accent3, 0.2)}"/>` +
      `<path d="M76 54 c14 -2 16 18 0 20" fill="none" stroke="${p.accent}" stroke-width="5" stroke-linecap="round"/>` +
      `<path d="M20 46 L80 46 L76 72 C74 82 66 86 50 86 C34 86 26 82 24 72 Z" fill="${p.accent}"/>` +
      `<path d="M22 58 L78 58 L77 64 L23 64 Z" fill="${p.accent2}"/>` +
      `<ellipse cx="50" cy="46" rx="30" ry="5.5" fill="${shade(p.accent, 0.35)}"/>` +
      `<ellipse cx="50" cy="46.5" rx="26" ry="4" fill="${shade(p.accent, 0.62)}"/>` +
      `<path d="M30 52 L32 74" stroke="${p.paper}" stroke-width="2.4" stroke-linecap="round" stroke-opacity="0.45"/>`
    );
  },
  mountains: (p, _r, id, bd) =>
    `<defs><clipPath id="${id}m"><circle cx="50" cy="50" r="48"/></clipPath></defs>` +
    `<g clip-path="url(#${id}m)">` +
    (bd ? `<rect x="0" y="0" width="100" height="100" fill="${shade(p.accent3, -0.55)}"/>` : "") +
    `<circle cx="64" cy="40" r="15" fill="${p.accent2}"/>` +
    `<path d="M14 28 l4 3 l4 -3 M24 20 l3 2 l3 -2" fill="none" stroke="${shade(p.accent, 0.3)}" stroke-width="1.3" stroke-linecap="round"/>` +
    `<polygon points="-5,82 28,36 50,66 66,48 105,84 105,105 -5,105" fill="${shade(p.accent, -0.25)}"/>` +
    `<polygon points="28,36 21,46 26,44 30,48 34,42" fill="${p.paper}"/>` +
    `<polygon points="66,48 60,55 64,54 68,57 71,53" fill="${p.paper}"/>` +
    `<polygon points="-5,92 20,66 42,84 62,62 105,92 105,105 -5,105" fill="${p.accent}"/>` +
    `<path d="M-5 98 C20 86 40 94 55 88 S90 84 105 90 L105 105 L-5 105 Z" fill="${shade(p.accent, 0.3)}"/>` +
    `</g>` +
    `<circle cx="50" cy="50" r="48" fill="none" stroke="${p.accent}" stroke-width="2"/>`,
  flower: (p) => {
    const petals: string[] = [];
    for (let i = 0; i < 8; i++) {
      petals.push(`<ellipse cx="50" cy="27" rx="10" ry="20" fill="${p.accent}" transform="rotate(${i * 45} 50 50)"/>`);
    }
    for (let i = 0; i < 8; i++) {
      petals.push(`<ellipse cx="50" cy="34" rx="6.5" ry="13" fill="${p.accent2}" transform="rotate(${i * 45 + 22.5} 50 50)"/>`);
    }
    const dots = Array.from({ length: 8 }, (_, i) => {
      const [x, y] = polar(50, 50, 6.5, i * 45);
      return `<circle cx="${f(x)}" cy="${f(y)}" r="1.2" fill="${p.paper}"/>`;
    }).join("");
    return (
      `<path d="M50 50 C30 70 16 74 6 70 C16 60 30 56 50 50 Z" fill="${p.accent3}"/>` +
      `<path d="M50 50 C70 72 84 78 94 74 C86 62 70 56 50 50 Z" fill="${shade(p.accent3, 0.2)}"/>` +
      petals.join("") +
      `<circle cx="50" cy="50" r="10" fill="${p.accent3}"/>` +
      dots
    );
  },
  fruit: (p, _r, _id, bd) =>
    (bd ? `<ellipse cx="50" cy="90" rx="28" ry="4" fill="${shade(p.accent, 0.5)}" fill-opacity="0.25"/>` : "") +
    `<path d="M50 30 C36 18 12 24 12 50 C12 74 32 92 50 86 C68 92 88 74 88 50 C88 24 64 18 50 30 Z" fill="${p.accent}"/>` +
    `<path d="M50 32 C46 50 48 70 50 86" fill="none" stroke="${shade(p.accent, 0.18)}" stroke-width="2"/>` +
    `<path d="M22 46 C22 36 30 30 38 31" fill="none" stroke="${p.paper}" stroke-width="5" stroke-linecap="round" stroke-opacity="0.5"/>` +
    `<path d="M50 32 C50 22 52 14 56 8" fill="none" stroke="#5b3a29" stroke-width="3.2" stroke-linecap="round"/>` +
    `<path d="M54 18 C62 6 78 6 84 12 C76 24 62 26 54 18 Z" fill="${p.accent3}"/>` +
    `<path d="M56 18 C64 14 72 12 82 12" fill="none" stroke="${shade(p.accent3, 0.3)}" stroke-width="1"/>`,
  flame: (p) =>
    `<path d="M50 4 C58 20 78 30 80 56 C82 78 68 94 50 94 C32 94 18 80 20 60 C22 44 32 40 34 26 C40 34 42 40 42 46 C48 34 52 20 50 4 Z" fill="${p.accent}"/>` +
    `<path d="M52 30 C58 44 70 52 70 66 C70 80 62 88 50 88 C38 88 30 80 31 68 C32 58 40 54 42 46 C46 52 47 56 46 60 C52 52 54 42 52 30 Z" fill="${p.accent2}"/>` +
    `<path d="M50 56 C55 64 60 68 60 76 C60 83 56 87 50 87 C44 87 40 83 40 77 C40 70 46 66 50 56 Z" fill="${p.paper}" fill-opacity="0.9"/>`,
  blobs: (p, r) => {
    const blob = (cx: number, cy: number, rad: number, fill: string, op: number) => {
      const n = 7;
      const start = between(r, 0, 360);
      const pts: Pt[] = Array.from({ length: n }, (_, k) => polar(cx, cy, rad * between(r, 0.72, 1.12), start + (k * 360) / n));
      return `<path d="${smoothClosed(pts)}" fill="${fill}" fill-opacity="${op}"/>`;
    };
    return (
      blob(44, 46, 36, p.accent, 1) +
      blob(62, 60, 26, p.accent2, 0.92) +
      blob(36, 66, 16, p.accent3, 0.95) +
      `<circle cx="70" cy="28" r="6" fill="${p.accent3}"/>` +
      `<circle cx="22" cy="24" r="2.6" fill="${p.accent2}"/>` +
      `<path d="M14 84 C28 74 44 92 60 82 S84 80 90 72" fill="none" stroke="${p.ink}" stroke-width="1.4" stroke-linecap="round" stroke-opacity="0.7"/>`
    );
  },
  droplet: (p) =>
    `<circle cx="50" cy="56" r="40" fill="none" stroke="${p.accent2}" stroke-width="1.2"/>` +
    `<circle cx="50" cy="56" r="33" fill="none" stroke="${p.accent2}" stroke-width="0.8" stroke-dasharray="1.5 2.5"/>` +
    `<path d="M50 8 C62 30 74 44 74 62 C74 78 63 88 50 88 C37 88 26 78 26 62 C26 44 38 30 50 8 Z" fill="${p.accent}"/>` +
    `<path d="M50 22 C58 38 66 48 66 62 C66 74 58 82 50 82 C42 82 34 74 34 62 C34 48 42 38 50 22 Z" fill="${shade(p.accent, -0.25)}"/>` +
    `<path d="M38 60 C38 52 42 46 46 42" fill="none" stroke="${p.paper}" stroke-width="3.4" stroke-linecap="round"/>` +
    `<path d="M80 20 C83 26 86 29 86 33 C86 36.5 83.5 39 80 39 C76.5 39 74 36.5 74 33 C74 29 77 26 80 20 Z" fill="${p.accent3}"/>` +
    `<circle cx="20" cy="30" r="3.2" fill="${p.accent3}"/>`,
  wheat: (p) => {
    const stalk = (rot: number, col: string) => {
      const grains: string[] = [];
      for (let i = 0; i < 6; i++) {
        const y = 18 + i * 8;
        grains.push(`<ellipse cx="44" cy="${y}" rx="4" ry="7.5" transform="rotate(-28 44 ${y})" fill="${col}"/>`);
        grains.push(`<ellipse cx="56" cy="${y}" rx="4" ry="7.5" transform="rotate(28 56 ${y})" fill="${col}"/>`);
      }
      return (
        `<g transform="rotate(${rot} 50 92)">` +
        `<path d="M50 10 L50 94" stroke="${shade(col, 0.2)}" stroke-width="2.4" stroke-linecap="round"/>` +
        `<ellipse cx="50" cy="10" rx="3.6" ry="7" fill="${col}"/>` +
        grains.join("") +
        `<path d="M50 6 L50 -6 M44 12 L38 0 M56 12 L62 0" stroke="${shade(col, 0.2)}" stroke-width="1" stroke-linecap="round"/>` +
        `</g>`
      );
    };
    return stalk(-18, p.accent2) + stalk(18, p.accent2) + stalk(0, p.accent) +
      `<path d="M38 74 C46 80 54 80 62 74 L60 82 C54 86 46 86 40 82 Z" fill="${p.accent3}"/>`;
  },
  paw: (p, _r, _id, bd) =>
    (bd ? `<circle cx="50" cy="52" r="46" fill="${p.accent2}"/>` : "") +
    `<path d="M50 50 C64 50 76 62 76 74 C76 84 66 86 58 82 C54 80 46 80 42 82 C34 86 24 84 24 74 C24 62 36 50 50 50 Z" fill="${p.accent}"/>` +
    `<ellipse cx="26" cy="44" rx="8" ry="10.5" transform="rotate(-24 26 44)" fill="${p.accent}"/>` +
    `<ellipse cx="40" cy="28" rx="8.5" ry="11.5" transform="rotate(-8 40 28)" fill="${p.accent}"/>` +
    `<ellipse cx="60" cy="28" rx="8.5" ry="11.5" transform="rotate(8 60 28)" fill="${p.accent}"/>` +
    `<ellipse cx="74" cy="44" rx="8" ry="10.5" transform="rotate(24 74 44)" fill="${p.accent}"/>` +
    `<circle cx="50" cy="52" r="46" fill="none" stroke="${p.accent3}" stroke-width="2.5" stroke-dasharray="5 4"/>`,
  palm: (p, _r, _id, bd) => {
    const leaf = (rot: number, len: number, col: string) =>
      `<g transform="rotate(${rot} 52 36)"><path d="M52 36 C${52 + len * 0.3} ${36 - len * 0.35} ${52 + len * 0.75} ${36 - len * 0.3} ${52 + len} ${36 + len * 0.12} C${52 + len * 0.7} ${36 - len * 0.08} ${52 + len * 0.35} ${36 - len * 0.04} 52 36 Z" fill="${col}"/></g>`;
    const green = p.accent3;
    const trunk = shade(p.accent2, 0.45);
    const dates = [
      [46, 44],
      [50, 47],
      [54, 44],
      [48, 51],
      [53, 51],
      [57, 48],
      [44, 49],
    ]
      .map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.6" ry="3.6" fill="${p.accent}"/>`)
      .join("");
    return (
      (bd ? `<circle cx="50" cy="50" r="46" fill="${shade(p.accent2, -0.35)}"/>` : "") +
      `<path d="M8 80 C30 72 70 72 92 80 L92 84 C70 78 30 78 8 84 Z" fill="${p.accent2}"/>` +
      `<path d="M52 38 C50 52 48 66 50 82 L56 82 C54 66 55 52 56 38 Z" fill="${trunk}"/>` +
      [44, 50, 56, 62, 68, 74].map((y) => `<path d="M${y < 60 ? 51 : 50} ${y} l5.5 -1.2" stroke="${shade(trunk, 0.3)}" stroke-width="1"/>`).join("") +
      leaf(0, 40, green) +
      leaf(180, 40, shade(green, 0.1)) +
      leaf(-35, 38, shade(green, -0.15)) +
      leaf(215, 38, shade(green, -0.1)) +
      leaf(-75, 30, green) +
      leaf(255, 30, shade(green, 0.15)) +
      dates
    );
  },
  pizza: (p, r) => {
    const pep = Array.from({ length: 9 }, (_, i) => {
      const a = (i * 360) / 9 + between(r, -12, 12);
      const d = i % 3 === 0 ? 12 : 27;
      const [x, y] = polar(50, 50, d, a);
      return `<circle cx="${f(x)}" cy="${f(y)}" r="6" fill="#a4282b"/><circle cx="${f(x - 1.6)}" cy="${f(y - 1.4)}" r="1.1" fill="#d65a50"/>`;
    }).join("");
    const basil = [30, 150, 260]
      .map((a) => {
        const [x, y] = polar(50, 50, 20, a);
        return `<path d="M${f(x - 5)} ${f(y)} C${f(x - 2)} ${f(y - 5)} ${f(x + 3)} ${f(y - 5)} ${f(x + 5)} ${f(y)} C${f(x + 2)} ${f(y + 4)} ${f(x - 3)} ${f(y + 4)} ${f(x - 5)} ${f(y)} Z" fill="#3c7d3e"/>`;
      })
      .join("");
    const cuts = [0, 60, 120]
      .map((a) => {
        const [x0, y0] = polar(50, 50, 44, a);
        const [x1, y1] = polar(50, 50, 44, a + 180);
        return `<path d="M${f(x0)} ${f(y0)} L${f(x1)} ${f(y1)}" stroke="#c98a3d" stroke-width="0.9" stroke-opacity="0.8"/>`;
      })
      .join("");
    return (
      `<circle cx="50" cy="50" r="48" fill="#d9963f"/>` +
      `<circle cx="50" cy="50" r="44" fill="#e9b25c"/>` +
      `<circle cx="50" cy="50" r="40" fill="#c8372d"/>` +
      `<path d="${smoothClosed(Array.from({ length: 14 }, (_, k) => polar(50, 50, between(r, 30, 38), (k * 360) / 14)))}" fill="#ffd56a"/>` +
      pep +
      basil +
      cuts +
      `<circle cx="50" cy="50" r="48" fill="none" stroke="${p.ink}" stroke-opacity="0.15" stroke-width="1"/>`
    );
  },
  burger: (p, _r, _id, bd) => {
    const seeds = [
      [36, 22],
      [48, 17],
      [60, 21],
      [42, 30],
      [55, 29],
      [68, 28],
      [30, 31],
    ]
      .map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="1.4" ry="2.4" transform="rotate(${i * 25 - 60} ${x} ${y})" fill="#fff3d6"/>`)
      .join("");
    return (
      (bd ? `<ellipse cx="50" cy="92" rx="38" ry="4" fill="${p.ink}" fill-opacity="0.12"/>` : "") +
      `<path d="M14 40 C14 18 30 10 50 10 C70 10 86 18 86 40 Z" fill="#e39a3b"/>` +
      `<path d="M22 32 C24 20 34 14 46 13" fill="none" stroke="#f6c37a" stroke-width="3" stroke-linecap="round"/>` +
      seeds +
      `<path d="M10 44 C16 38 22 48 28 42 C34 36 40 48 46 42 C52 36 58 48 64 42 C70 36 76 48 82 42 C86 38 90 42 90 46 L10 48 Z" fill="#6aa84f"/>` +
      `<rect x="13" y="45" width="74" height="7" rx="2" fill="#d64933"/>` +
      `<path d="M12 52 L88 52 L80 60 L72 54 L62 63 L54 54 L44 61 L36 54 L26 62 L18 54 Z" fill="#ffc83d"/>` +
      `<rect x="12" y="55" width="76" height="14" rx="7" fill="#5a2e1c"/>` +
      `<path d="M18 60 L82 60" stroke="#7b4128" stroke-width="1.4" stroke-dasharray="4 3"/>` +
      `<path d="M14 72 L86 72 C86 82 78 88 66 88 L34 88 C22 88 14 82 14 72 Z" fill="#e39a3b"/>` +
      `<path d="M14 72 L86 72" stroke="#c97f28" stroke-width="1.4"/>`
    );
  },
  capsule: (p, _r, _id, bd) =>
    (bd ? `<circle cx="50" cy="50" r="46" fill="${p.accent2}"/>` : "") +
    `<g transform="rotate(-38 50 50)">` +
    `<path d="M22 50 L22 50 C22 41 28 36 36 36 L50 36 L50 64 L36 64 C28 64 22 59 22 50 Z" fill="${p.accent}"/>` +
    `<path d="M50 36 L64 36 C72 36 78 41 78 50 C78 59 72 64 64 64 L50 64 Z" fill="${p.paper}"/>` +
    `<path d="M22 50 C22 41 28 36 36 36 L64 36 C72 36 78 41 78 50 C78 59 72 64 64 64 L36 64 C28 64 22 59 22 50 Z" fill="none" stroke="${p.ink}" stroke-width="1.6"/>` +
    `<path d="M30 44 L44 44" stroke="${p.paper}" stroke-width="2.4" stroke-linecap="round" stroke-opacity="0.7"/>` +
    `</g>` +
    `<circle cx="76" cy="76" r="10" fill="${p.paper}" stroke="${p.ink}" stroke-width="1.4"/>` +
    `<path d="M70 76 L82 76" stroke="${p.ink}" stroke-width="1.4"/>` +
    `<rect x="17" y="14" width="16" height="16" rx="3" fill="${p.accent3}"/>` +
    `<path d="M25 17 L25 27 M20 22 L30 22" stroke="${p.paper}" stroke-width="3" stroke-linecap="round"/>`,
  candle: (p, _r, _id, bd) =>
    (bd ? `<circle cx="50" cy="30" r="22" fill="${p.accent2}" fill-opacity="0.22"/>` : "") +
    (bd ? `<circle cx="50" cy="30" r="13" fill="${p.accent2}" fill-opacity="0.3"/>` : "") +
    `<path d="M50 12 C55 20 58 24 58 29 C58 34 54.5 37 50 37 C45.5 37 42 34 42 29 C42 24 46 20 50 12 Z" fill="${p.accent2}"/>` +
    `<path d="M50 22 C52.5 26 54 28 54 31 C54 33.5 52 35 50 35 C48 35 46 33.5 46 31 C46 28 48 26 50 22 Z" fill="${p.paper}"/>` +
    `<path d="M50 36 L50 44" stroke="${p.ink}" stroke-width="1.4"/>` +
    `<path d="M24 46 L76 46 L74 88 C74 92 70 94 66 94 L34 94 C30 94 26 92 26 88 Z" fill="${p.accent}"/>` +
    `<ellipse cx="50" cy="46" rx="26" ry="4.5" fill="${shade(p.accent, -0.3)}"/>` +
    `<ellipse cx="50" cy="46" rx="21" ry="3" fill="${p.paper}" fill-opacity="0.85"/>` +
    `<rect x="26" y="60" width="48" height="20" fill="${p.paper}"/>` +
    `<rect x="29" y="63" width="42" height="14" fill="none" stroke="${p.accent3}" stroke-width="0.8"/>` +
    `<circle cx="50" cy="70" r="3.2" fill="${p.accent3}"/>` +
    `<path d="M30 50 L31 86" stroke="${p.paper}" stroke-width="2.4" stroke-linecap="round" stroke-opacity="0.4"/>`,
  sprig: (p, _r, _id, bd) => {
    const leaf = (x: number, y: number, rot: number, col: string, s = 1) =>
      `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M0 0 C6 -8 18 -10 26 -6 C20 2 8 6 0 0 Z" fill="${col}"/><path d="M1 -0.5 C9 -4 17 -6 24 -6" fill="none" stroke="${p.paper}" stroke-width="0.8" stroke-opacity="0.7"/></g>`;
    return (
      (bd ? `<circle cx="50" cy="50" r="46" fill="${shade(p.accent2, -0.6)}"/>` : "") +
      `<path d="M30 88 C40 66 46 44 62 14" fill="none" stroke="${shade(p.accent, 0.25)}" stroke-width="2.4" stroke-linecap="round"/>` +
      leaf(36, 74, -20, p.accent) +
      leaf(40, 66, 200, shade(p.accent, 0.12)) +
      leaf(45, 54, -40, p.accent) +
      leaf(48, 46, 175, shade(p.accent, 0.12), 0.9) +
      leaf(54, 34, -55, p.accent, 0.85) +
      leaf(56, 28, 165, shade(p.accent, 0.12), 0.75) +
      `<ellipse cx="62.5" cy="13.5" rx="3" ry="5" transform="rotate(30 62.5 13.5)" fill="${p.accent3}"/>`
    );
  },
};

/** Inner SVG content of an illustration on a 100 x 100 canvas. `id` keeps clip ids unique when nested. */
export function illustrationContent(id: IllustrationId, pal: Palette, seed: string, uid = "i", backdrop = true): string {
  return ILLUSTRATIONS[id](pal, makeRng(`${seed}:${id}`), uid, backdrop);
}

/** A square illustration of size x size mm. */
export function illustrationSvg(id: IllustrationId, pal: Palette, seed: string, size = 100): string {
  return svgDoc(illustrationContent(id, pal, seed), size, size, "0 0 100 100");
}

// ---------------------------------------------------------------------------
// Logo marks
// ---------------------------------------------------------------------------

function logoShapePath(shape: LogoShape): string {
  switch (shape) {
    case "roundel":
      return `<circle cx="50" cy="50" r="48"/>`;
    case "hex":
      return `<polygon points="${poly([0, 1, 2, 3, 4, 5].map((k) => polar(50, 50, 48, k * 60 - 90)))}"/>`;
    case "arch":
      return `<path d="M8 96 L8 44 A42 42 0 0 1 92 44 L92 96 Z"/>`;
    case "diamond":
      return `<polygon points="50,2 98,50 50,98 2,50"/>`;
    case "shield":
      return `<path d="M10 6 L90 6 L90 46 C90 72 72 88 50 96 C28 88 10 72 10 46 Z"/>`;
    case "square":
      return `<rect x="4" y="4" width="92" height="92" rx="14"/>`;
  }
}

/**
 * A logo mark on a 100 x 100 canvas: a filled shape, an inner keyline, and a glyph or monogram, with optional
 * ring lettering on roundels. `fill` is the shape colour, `ink` the colour drawn on it.
 */
export function logoSvg(spec: LogoSpec, pal: Palette, font: string, fill: string, ink: string, seed = "logo"): string {
  const shapeAttrs = (attrs: string) => logoShapePath(spec.shape).replace(/\/>$/, ` ${attrs}/>`);
  const inner = `<g transform="translate(50 50) scale(0.86) translate(-50 -50)">${shapeAttrs(`fill="none" stroke="${ink}" stroke-width="1.6"`)}</g>`;
  const hasRing = spec.shape === "roundel" && !!spec.ring;
  const glyphScale = hasRing ? 0.42 : spec.shape === "arch" ? 0.58 : 0.56;
  let center: string;
  if (spec.glyph) {
    const glyphPal: Palette = { base: fill, paper: fill, accent: ink, accent2: ink, accent3: ink, ink };
    const dy = spec.shape === "arch" ? 6 : spec.shape === "shield" ? -2 : 0;
    center =
      `<g transform="translate(50 ${50 + dy}) scale(${glyphScale}) translate(-50 -50)">` +
      illustrationContent(spec.glyph, glyphPal, seed, "g", false) +
      `</g>`;
  } else {
    const letters = spec.monogram.slice(0, 3);
    const size = letters.length === 1 ? 46 : letters.length === 2 ? 36 : 26;
    const y = spec.shape === "arch" ? 66 : spec.shape === "shield" ? 60 : 50 + size * 0.35;
    center = `<text x="50" y="${f(hasRing ? 50 + size * 0.28 : y)}" font-family="${escXml(font)}" font-size="${f(hasRing ? size * 0.8 : size)}" font-weight="700" fill="${ink}" text-anchor="middle">${escXml(letters)}</text>`;
  }
  let ring = "";
  if (hasRing && spec.ring) {
    const text = spec.ring;
    const size = Math.max(5, Math.min(9, 150 / Math.max(6, text.length * 0.78)));
    ring =
      `<defs><path id="ring" d="M15 50 A35 35 0 0 1 85 50"/><path id="ring2" d="M17 54 A33 33 0 0 0 83 54"/></defs>` +
      `<text font-family="${escXml(font)}" font-size="${f(size)}" font-weight="700" fill="${ink}" letter-spacing="${f(size * 0.12)}"><textPath xlink:href="#ring" href="#ring" startOffset="50%" text-anchor="middle">${escXml(text)}</textPath></text>` +
      `<circle cx="22" cy="60" r="1.8" fill="${ink}"/><circle cx="78" cy="60" r="1.8" fill="${ink}"/>`;
  }
  return svgDoc(shapeAttrs(`fill="${fill}"`) + inner + ring + center, 100, 100, "0 0 100 100", hasRing);
}

/** A readable ink for text on the given colour, preferring the brand's own colours. */
export function inkOn(bg: string, pal: Palette): string {
  const light = isLightColor(bg);
  const candidates = [pal.ink, pal.paper, pal.base, "#111827", "#ffffff"];
  return candidates.find((c) => isLightColor(c) !== light) ?? (light ? "#111827" : "#ffffff");
}
