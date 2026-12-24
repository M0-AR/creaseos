import { analyzeFaces } from "@/lib/art";
import type { Dieline } from "@/lib/engine/types";

const polyArea = (poly: [number, number][]) => {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % poly.length];
    a += x0 * y1 - x1 * y0;
  }
  return Math.abs(a / 2);
};

/**
 * The panel to show the camera: the main printed face when it stands upright. When it lies flat (a mailer or pizza
 * lid), the wall its artwork is read from: the front wall, else the largest upright wall, as the dressing does.
 */
export function frontPanelOf(d: Dieline): string | null {
  const faces = analyzeFaces(d);
  const main = faces.find((f) => f.role === "main");
  if (!main) return null;
  if (main.orient === "vertical" || d.container) return main.panelId;
  const upright = faces
    .filter((f) => f.orient === "vertical")
    .map((f) => d.panels.find((p) => p.id === f.panelId))
    .filter((p): p is NonNullable<typeof p> => !!p && (p.role === "wall" || /front/i.test(p.name)));
  const largest = (list: typeof upright) => [...list].sort((a, b) => polyArea(b.polygon) - polyArea(a.polygon))[0];
  return (largest(upright.filter((p) => /\bfront\b/i.test(p.name))) ?? largest(upright))?.id ?? main.panelId;
}
