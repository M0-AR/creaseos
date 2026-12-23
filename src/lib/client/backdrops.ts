export interface Backdrop {
  id: string;
  label: string;
  kind: "linear" | "radial" | "none";
  from: string;
  mid?: string;
  to: string;
  angle?: number;
}

export interface PhotoBackdrop {
  id: string;
  label: string;
  kind: "image";
  url: string;
}

export type Background = Backdrop | PhotoBackdrop;

export const BACKDROPS: Backdrop[] = [
  { id: "lilac", label: "Lilac studio", kind: "radial", from: "#ffffff", mid: "#f3efff", to: "#d9c9ff" },
  { id: "sand", label: "Soft sand", kind: "linear", from: "#fffaf2", mid: "#f8ead5", to: "#ecd3b3", angle: 140 },
  { id: "mint", label: "Mint air", kind: "linear", from: "#f4fffb", mid: "#dcf5ec", to: "#b9e4d4", angle: 160 },
  { id: "peach", label: "Peach glow", kind: "radial", from: "#fff8f1", mid: "#ffe3ce", to: "#f9bd96" },
  { id: "dusk", label: "Violet dusk", kind: "linear", from: "#3b2f7a", mid: "#6d28d9", to: "#c4b5fd", angle: 155 },
  { id: "slate", label: "Cool slate", kind: "linear", from: "#f8fafc", mid: "#e2e8f0", to: "#b9c5d6", angle: 170 },
  { id: "none", label: "Transparent", kind: "none", from: "", to: "" },
];

export function paintBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, b: Backdrop) {
  ctx.clearRect(0, 0, w, h);
  if (b.kind === "none") return;
  if (b.kind === "radial") {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.22, Math.min(w, h) * 0.05, w * 0.5, h * 0.42, Math.max(w, h) * 0.82);
    g.addColorStop(0, b.from);
    if (b.mid) g.addColorStop(0.48, b.mid);
    g.addColorStop(1, b.to);
    ctx.fillStyle = g;
  } else {
    const a = ((b.angle ?? 160) * Math.PI) / 180;
    const cx = w / 2;
    const cy = h / 2;
    const r = Math.hypot(w, h) / 2;
    const g = ctx.createLinearGradient(cx - Math.cos(a) * r, cy - Math.sin(a) * r, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    g.addColorStop(0, b.from);
    if (b.mid) g.addColorStop(0.5, b.mid);
    g.addColorStop(1, b.to);
    ctx.fillStyle = g;
  }
  ctx.fillRect(0, 0, w, h);
}

export function backdropCss(bg: Background): string {
  if (bg.kind === "image") return `center / cover no-repeat url("${bg.url}")`;
  if (bg.kind === "none") return "transparent";
  if (bg.kind === "radial") {
    const stops = [bg.from, ...(bg.mid ? [`${bg.mid} 48%`] : []), bg.to].join(", ");
    return `radial-gradient(120% 120% at 50% 20%, ${stops})`;
  }
  const stops = [bg.from, ...(bg.mid ? [`${bg.mid} 50%`] : []), bg.to].join(", ");
  return `linear-gradient(${(bg.angle ?? 160) + 90}deg, ${stops})`;
}

export const CHECKER_CSS =
  "linear-gradient(45deg,#f0edf8 25%,transparent 25%),linear-gradient(-45deg,#f0edf8 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#f0edf8 75%),linear-gradient(-45deg,transparent 75%,#f0edf8 75%)";
