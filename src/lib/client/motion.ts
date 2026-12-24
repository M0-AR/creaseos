/**
 * Motion presets for the 3D mockup, as pure functions of normalised time t (0..1). Each frame gives the pack's
 * transform (position in pack units, rotation in radians, scale), the fold amount, how far the lid is open and a
 * camera offset added to the user's view. Looping presets give the same frame at t = 0 and t = 1.
 */

export type MotionId = "turntable" | "fold-reveal" | "float" | "drop-settle" | "pedestal-orbit" | "unbox";

export interface MotionPreset {
  id: MotionId;
  name: string;
  note: string;
  /** Length of one cycle in seconds (also the default video length). */
  duration: number;
  /** True when the end joins the start seamlessly. */
  loop: boolean;
}

export const MOTIONS: MotionPreset[] = [
  { id: "turntable", name: "Turntable", note: "One full turn", duration: 6, loop: true },
  { id: "fold-reveal", name: "Fold-up reveal", note: "Folds from the flat blank while turning", duration: 6, loop: false },
  { id: "float", name: "Float", note: "Gentle bob and sway", duration: 5, loop: true },
  { id: "drop-settle", name: "Drop and settle", note: "Falls, bounces and comes to rest", duration: 4, loop: false },
  { id: "pedestal-orbit", name: "Orbit", note: "The camera circles the pack", duration: 8, loop: true },
  { id: "unbox", name: "Unbox", note: "The lid and top flaps open", duration: 5, loop: false },
];

export interface MotionFrame {
  /** Offset of the pack's base, in pack units (x right, y up, z towards the default camera side). */
  position: [number, number, number];
  /** Euler angles in radians (x, y, z); y turns the pack. */
  rotation: [number, number, number];
  scale: number;
  /** Fold amount for every panel, 0 = flat blank, 1 = folded. */
  fold: number;
  /** How far the lid and top flaps are open, 0 = closed, 1 = open. */
  lid: number;
  /** Added to the view: azimuth and elevation in radians, zoom as a multiplier. */
  camera: { azimuth: number; elevation: number; zoom: number };
}

export interface MotionOptions {
  /** The pack has a lid or top flaps that can open (unbox); otherwise unbox shows a spin-in reveal. */
  hasLid?: boolean;
}

export const REST_FRAME: MotionFrame = {
  position: [0, 0, 0],
  rotation: [0, 0, 0],
  scale: 1,
  fold: 1,
  lid: 0,
  camera: { azimuth: 0, elevation: 0, zoom: 1 },
};

const TAU = Math.PI * 2;

export function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

/** Smooth start and end. */
export function easeInOut(v: number): number {
  const x = clamp01(v);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOut(v: number): number {
  const x = clamp01(v);
  return 1 - Math.pow(1 - x, 3);
}

/** 0..1 progress of t through the window [a, b]. */
function span(t: number, a: number, b: number): number {
  return clamp01((t - a) / (b - a));
}

function frame(over: Partial<MotionFrame>): MotionFrame {
  return {
    ...REST_FRAME,
    ...over,
    camera: { ...REST_FRAME.camera, ...over.camera },
  };
}

/** Height of a pack dropped from `h0`, with two shrinking bounces; reaches rest at t = 0.72 and stays there. */
function dropHeight(t: number, h0: number): number {
  const fall = 0.34;
  if (t < fall) {
    const x = t / fall;
    return h0 * (1 - x * x);
  }
  const bounces: [number, number, number][] = [
    [fall, 0.56, 0.12 * h0],
    [0.56, 0.68, 0.035 * h0],
    [0.68, 0.72, 0.008 * h0],
  ];
  for (const [a, b, peak] of bounces) {
    if (t < b) {
      const x = (t - a) / (b - a);
      return 4 * peak * x * (1 - x);
    }
  }
  return 0;
}

export function getMotion(id: string | null | undefined): MotionPreset | null {
  return MOTIONS.find((m) => m.id === id) ?? null;
}

export function isMotionId(id: string | null | undefined): id is MotionId {
  return MOTIONS.some((m) => m.id === id);
}

/** The pose of the pack and camera at normalised time t for a motion preset. */
export function motionFrame(id: MotionId, tIn: number, opts: MotionOptions = {}): MotionFrame {
  const t = clamp01(Number.isFinite(tIn) ? tIn : 0);
  switch (id) {
    case "turntable":
      return frame({ rotation: [0, TAU * t, 0] });

    case "fold-reveal": {
      const f = easeInOut(span(t, 0.08, 0.72));
      const turn = easeInOut(span(t, 0, 0.9));
      return frame({
        fold: f,
        rotation: [0, -0.9 + 0.9 * turn, 0],
        // Look down on the flat blank first, then settle to the normal view as it stands up.
        camera: { azimuth: 0, elevation: 0.55 * (1 - f), zoom: 1 - 0.18 * (1 - f) },
      });
    }

    case "float": {
      const s = Math.sin(TAU * t);
      const c = Math.cos(TAU * t);
      return frame({
        position: [0, 0.09 + 0.05 * s, 0],
        rotation: [0.03 * c, 0.16 * s, 0.035 * Math.sin(TAU * t + 0.8)],
      });
    }

    case "drop-settle": {
      const h = dropHeight(t, 1.15);
      const wobble = Math.max(0, 1 - t / 0.72);
      return frame({
        position: [0, h, 0],
        rotation: [0.12 * wobble * wobble * Math.cos(t * 22), -0.5 * wobble * wobble, 0.1 * wobble * wobble * Math.sin(t * 17)],
      });
    }

    case "pedestal-orbit":
      return frame({
        camera: { azimuth: TAU * t, elevation: 0.07 * Math.sin(TAU * t), zoom: 1 },
      });

    case "unbox": {
      if (opts.hasLid) {
        const open = easeInOut(span(t, 0.12, 0.78));
        return frame({
          lid: open,
          rotation: [0, 0.35 * easeInOut(span(t, 0, 1)), 0],
          camera: { azimuth: 0, elevation: 0.32 * open, zoom: 1 + 0.08 * open },
        });
      }
      // No lid to open: the pack spins in, rises and grows into place.
      const r = easeOut(span(t, 0, 0.75));
      return frame({
        position: [0, 0.35 * (1 - r), 0],
        rotation: [0, -Math.PI * (1 - r), 0],
        scale: 0.55 + 0.45 * r,
      });
    }
  }
}

/** Time in seconds within a playing cycle → normalised t. Non-looping presets hold their last frame for `hold` s. */
export function cycleTime(preset: MotionPreset, seconds: number, hold = 1.2): number {
  const period = preset.duration + (preset.loop ? 0 : hold);
  const local = ((seconds % period) + period) % period;
  return clamp01(local / preset.duration);
}
