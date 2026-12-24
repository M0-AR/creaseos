/**
 * Scene presets for the 3D mockup: backdrop, floor, light rig, camera angle and simple props built from primitives.
 * Pure data and helpers (no three.js), so the presets can be checked in tests. Scene3D turns them into a lit set.
 *
 * Units: prop sizes and positions are in "pack units", where 1 is the bounding radius of the closed pack. Positions
 * are seen from the scene's own camera angle: x to the right, z away from the camera. Light directions are degrees
 * around the pack from the camera (positive = to the camera's right) and above the floor.
 */

export type SceneGroupId = "studio" | "ecommerce" | "lifestyle" | "social" | "technical" | "dark";

export const SCENE_GROUPS: { id: SceneGroupId; label: string }[] = [
  { id: "studio", label: "Studio" },
  { id: "ecommerce", label: "E-commerce white" },
  { id: "lifestyle", label: "Lifestyle" },
  { id: "social", label: "Social and colour" },
  { id: "technical", label: "Technical" },
  { id: "dark", label: "Dark" },
];

export type CameraAngle = "three-quarter" | "front" | "top-down" | "low-hero" | "close-up";

/** Camera angle presets, in the same terms as the mockup's Rotate / Tilt / Zoom controls. */
export const CAMERA_ANGLES: Record<CameraAngle, { label: string; azimuth: number; elevation: number; zoom: number }> = {
  "three-quarter": { label: "Three-quarter", azimuth: -32, elevation: 20, zoom: 1 },
  front: { label: "Front", azimuth: -6, elevation: 9, zoom: 1.05 },
  "top-down": { label: "Top-down", azimuth: -20, elevation: 72, zoom: 1 },
  "low-hero": { label: "Low hero", azimuth: -26, elevation: 6, zoom: 1.12 },
  "close-up": { label: "Close-up", azimuth: -38, elevation: 16, zoom: 1.25 },
};

export interface SceneBackdrop {
  /** solid = one colour; gradient = top to bottom; sweep = a seamless paper sweep that bends into the floor. */
  kind: "solid" | "gradient" | "sweep";
  top: string;
  bottom: string;
  /** Soft light patch behind the pack. */
  glow?: string;
  /** Darkening at the frame edges, 0–1. */
  vignette?: number;
}

export interface SceneFloor {
  color: string;
  /** 0 = mirror-smooth, 1 = chalky. */
  roughness: number;
  /** Reflection strength, 0 (matte) to 1. */
  reflect: number;
  /** Default ground shadow, 0–100 % (the mockup's Ground shadow slider). */
  shadow: number;
  /** Strength of the soft contact shadow right under the pack, 0–1. */
  contact: number;
  /** How much of the floor colour shows near the pack, 0–1 (0 = only shadows on the backdrop). */
  opacity: number;
}

export interface SceneLight {
  intensity: number;
  /** Colour temperature in kelvin (warm 2700 … daylight 5600 … cool 7500). */
  kelvin: number;
  azimuth: number;
  elevation: number;
}

export interface SceneLighting {
  key: SceneLight & { softness: number };
  fill: SceneLight;
  rim: SceneLight;
  hemi: { intensity: number; sky: string; ground: string };
  /** Intensity of the soft room reflections (image-based light). */
  environment: number;
  /** Default exposure for the scene (the mockup's Exposure slider). */
  exposure: number;
}

export type PropKind = "pedestal" | "plinth" | "arch" | "sphere" | "steps" | "leaf" | "pebble";

export interface SceneProp {
  kind: PropKind;
  color: string;
  /** Right of the pack, in pack units. Ignored for props under the pack. */
  x: number;
  /** Away from the camera, in pack units. Ignored for props under the pack. */
  z: number;
  /** Main size: radius (sphere, pebble), width (arch, plinth, steps), length (leaf). Under the pack: × its footprint. */
  size: number;
  /** Height in pack units (pedestal, plinth, arch, steps). */
  height?: number;
  /** Turn about the vertical axis, degrees. */
  rotation?: number;
  /** Leaf: angle above the floor, degrees. */
  tilt?: number;
  roughness?: number;
  metalness?: number;
  /** The pack stands on this prop (pedestal, plinth or steps). */
  under?: boolean;
}

export interface ScenePreset {
  id: string;
  name: string;
  group: SceneGroupId;
  backdrop: SceneBackdrop;
  floor: SceneFloor;
  lighting: SceneLighting;
  camera: CameraAngle;
  props: SceneProp[];
}

type LightingInput = Partial<Omit<SceneLighting, "key" | "fill" | "rim" | "hemi">> & {
  key?: Partial<SceneLighting["key"]>;
  fill?: Partial<SceneLight>;
  rim?: Partial<SceneLight>;
  hemi?: Partial<SceneLighting["hemi"]>;
};

/** A clean daylight studio rig; scenes change only what they need. */
function rig(over: LightingInput = {}): SceneLighting {
  return {
    key: { intensity: 3.0, kelvin: 5600, azimuth: 42, elevation: 50, softness: 7, ...over.key },
    fill: { intensity: 0.45, kelvin: 6200, azimuth: -68, elevation: 24, ...over.fill },
    rim: { intensity: 1.0, kelvin: 6000, azimuth: 160, elevation: 38, ...over.rim },
    hemi: { intensity: 0.4, sky: "#ffffff", ground: "#d8d2c8", ...over.hemi },
    environment: over.environment ?? 0.4,
    exposure: over.exposure ?? 1.0,
  };
}

function floor(color: string, over: Partial<SceneFloor> = {}): SceneFloor {
  return { color, roughness: 0.85, reflect: 0, shadow: 55, contact: 0.55, opacity: 1, ...over };
}

export const SCENES: ScenePreset[] = [
  // ── Studio ──────────────────────────────────────────────────────────────
  {
    id: "porcelain-sweep",
    name: "Porcelain sweep",
    group: "studio",
    backdrop: { kind: "sweep", top: "#fdfcfa", bottom: "#ebe7e1", glow: "#ffffff", vignette: 0.08 },
    floor: floor("#efebe5", { shadow: 50, contact: 0.5 }),
    lighting: rig({ hemi: { ground: "#e4ddd2" }, exposure: 1.02 }),
    camera: "three-quarter",
    props: [],
  },
  {
    id: "oat-pedestal",
    name: "Oat pedestal",
    group: "studio",
    backdrop: { kind: "sweep", top: "#f8f1e6", bottom: "#e8d9c3", glow: "#fffaf1", vignette: 0.1 },
    floor: floor("#e6d5bd", { shadow: 55 }),
    lighting: rig({ key: { kelvin: 5000, azimuth: 48 }, hemi: { ground: "#e2d1b6" } }),
    camera: "three-quarter",
    props: [
      { kind: "pedestal", color: "#f2e8da", x: 0, z: 0, size: 1.35, height: 0.32, roughness: 0.7, under: true },
      { kind: "pebble", color: "#cdb89a", x: 1.55, z: -0.35, size: 0.2, rotation: 25 },
      { kind: "pebble", color: "#e9dfd0", x: 1.25, z: -0.75, size: 0.13, rotation: -40 },
    ],
  },
  {
    id: "lavender-haze",
    name: "Lavender haze",
    group: "studio",
    backdrop: { kind: "gradient", top: "#f7f3ff", bottom: "#d8cbfa", glow: "#ffffff", vignette: 0.12 },
    floor: floor("#ddd1fb", { shadow: 50, roughness: 0.7 }),
    lighting: rig({ key: { kelvin: 6000 }, fill: { kelvin: 7000, intensity: 0.65 }, hemi: { ground: "#cfc2f2" } }),
    camera: "three-quarter",
    props: [
      { kind: "sphere", color: "#c4b0fa", x: -1.55, z: 0.9, size: 0.42, roughness: 0.45 },
      { kind: "sphere", color: "#efe9ff", x: 1.35, z: -0.55, size: 0.18, roughness: 0.4 },
    ],
  },
  {
    id: "terracotta-arch",
    name: "Terracotta arch",
    group: "studio",
    backdrop: { kind: "sweep", top: "#f4e1d2", bottom: "#e3c0a5", vignette: 0.12 },
    floor: floor("#dfb99b", { shadow: 60 }),
    lighting: rig({ key: { kelvin: 4600, azimuth: 36, elevation: 48 }, hemi: { ground: "#d9ae8d" } }),
    camera: "front",
    props: [
      { kind: "arch", color: "#c98a63", x: 0.35, z: 1.6, size: 1.7, height: 2.3, roughness: 0.9 },
      { kind: "plinth", color: "#ecd3be", x: 0, z: 0, size: 1.5, height: 0.22, roughness: 0.85, under: true },
    ],
  },

  // ── E-commerce white ────────────────────────────────────────────────────
  {
    id: "pure-white",
    name: "Pure white",
    group: "ecommerce",
    backdrop: { kind: "solid", top: "#ffffff", bottom: "#ffffff" },
    floor: floor("#ffffff", { shadow: 38, contact: 0.5, roughness: 0.9 }),
    lighting: rig({ key: { intensity: 2.1, softness: 9 }, hemi: { intensity: 0.8, ground: "#f2f2f2" }, environment: 0.8, exposure: 1.08 }),
    camera: "three-quarter",
    props: [],
  },
  {
    id: "marketplace-front",
    name: "Marketplace front",
    group: "ecommerce",
    backdrop: { kind: "solid", top: "#ffffff", bottom: "#ffffff" },
    floor: floor("#ffffff", { shadow: 30, contact: 0.65, roughness: 0.9 }),
    lighting: rig({ key: { intensity: 2.0, azimuth: 28, elevation: 58, softness: 10 }, hemi: { intensity: 0.85, ground: "#f4f4f4" }, environment: 0.85, exposure: 1.08 }),
    camera: "front",
    props: [],
  },
  {
    id: "gloss-white",
    name: "Gloss white",
    group: "ecommerce",
    backdrop: { kind: "gradient", top: "#ffffff", bottom: "#f1f2f4" },
    floor: floor("#f6f7f9", { shadow: 30, contact: 0.45, roughness: 0.25, reflect: 0.32 }),
    lighting: rig({ hemi: { intensity: 0.75, ground: "#eceef1" }, environment: 0.75, exposure: 1.05 }),
    camera: "low-hero",
    props: [],
  },
  {
    id: "shelf-plinth",
    name: "Shelf plinth",
    group: "ecommerce",
    backdrop: { kind: "gradient", top: "#fafafb", bottom: "#e7e8eb", vignette: 0.05 },
    floor: floor("#eceef1", { shadow: 45 }),
    lighting: rig({ key: { kelvin: 6000 }, hemi: { intensity: 0.7, ground: "#e3e5e9" }, environment: 0.7, exposure: 1.04 }),
    camera: "close-up",
    props: [{ kind: "plinth", color: "#ffffff", x: 0, z: 0, size: 1.6, height: 0.26, roughness: 0.6, under: true }],
  },

  // ── Lifestyle ───────────────────────────────────────────────────────────
  {
    id: "morning-terrazzo",
    name: "Morning terrazzo",
    group: "lifestyle",
    backdrop: { kind: "sweep", top: "#fbf3e6", bottom: "#ecdcc4", glow: "#fff7e8", vignette: 0.14 },
    floor: floor("#dcc8a9", { shadow: 65, roughness: 0.75 }),
    lighting: rig({ key: { kelvin: 4600, intensity: 2.7, azimuth: 55, elevation: 38, softness: 5 }, fill: { kelvin: 6500 }, hemi: { ground: "#d9c39f" } }),
    camera: "three-quarter",
    props: [
      { kind: "leaf", color: "#6d8f57", x: 1.45, z: 0.2, size: 1.25, rotation: -35, tilt: 18 },
      { kind: "leaf", color: "#86a86d", x: 1.15, z: -0.55, size: 0.9, rotation: 20, tilt: 8 },
      { kind: "pebble", color: "#c2b29c", x: -1.3, z: -0.6, size: 0.22, rotation: 15 },
      { kind: "pebble", color: "#8f8576", x: -1.55, z: -0.2, size: 0.15, rotation: 70 },
    ],
  },
  {
    id: "sage-garden",
    name: "Sage garden",
    group: "lifestyle",
    backdrop: { kind: "sweep", top: "#eef3ea", bottom: "#cbd9c2", glow: "#f8fbf4", vignette: 0.14 },
    floor: floor("#bccbb1", { shadow: 60 }),
    lighting: rig({ key: { kelvin: 5200, azimuth: 50 }, hemi: { ground: "#b7c8a9" } }),
    camera: "low-hero",
    props: [
      { kind: "pedestal", color: "#dcd7ce", x: 0, z: 0, size: 1.3, height: 0.24, roughness: 0.95, under: true },
      { kind: "leaf", color: "#4f7444", x: -1.35, z: 0.5, size: 1.5, rotation: 40, tilt: 55 },
      { kind: "leaf", color: "#6a9160", x: 1.5, z: 0.65, size: 1.2, rotation: -50, tilt: 45 },
      { kind: "pebble", color: "#ece7dd", x: 1.3, z: -0.5, size: 0.16, rotation: 10 },
    ],
  },
  {
    id: "sandstone-steps",
    name: "Sandstone steps",
    group: "lifestyle",
    backdrop: { kind: "sweep", top: "#f6e7d4", bottom: "#e2c5a4", vignette: 0.16 },
    floor: floor("#dcbf9d", { shadow: 70 }),
    lighting: rig({ key: { kelvin: 4300, intensity: 2.8, azimuth: 58, elevation: 34, softness: 4 }, hemi: { ground: "#d6b48d" } }),
    camera: "three-quarter",
    props: [
      { kind: "steps", color: "#ead4b8", x: 0, z: 0, size: 1.35, height: 0.42, roughness: 0.92, under: true },
      { kind: "sphere", color: "#c99f74", x: -1.7, z: 0.3, size: 0.3, roughness: 0.8 },
    ],
  },
  {
    id: "cafe-table",
    name: "Café table",
    group: "lifestyle",
    backdrop: { kind: "gradient", top: "#f2e9df", bottom: "#ddd0c1", glow: "#fbf5ee", vignette: 0.18 },
    floor: floor("#a97f5a", { shadow: 70, roughness: 0.55, reflect: 0.12 }),
    lighting: rig({ key: { kelvin: 4200, intensity: 2.6, azimuth: 62, elevation: 36, softness: 5 }, fill: { kelvin: 5600, intensity: 0.5 }, hemi: { ground: "#9a7553" } }),
    camera: "close-up",
    props: [
      { kind: "sphere", color: "#f3efe8", x: 1.45, z: 0.6, size: 0.3, roughness: 0.35 },
      { kind: "leaf", color: "#5f7f4b", x: -1.35, z: -0.45, size: 0.95, rotation: 60, tilt: 6 },
    ],
  },

  // ── Social and colour ───────────────────────────────────────────────────
  {
    id: "tangerine-pop",
    name: "Tangerine pop",
    group: "social",
    backdrop: { kind: "gradient", top: "#ffbd7d", bottom: "#ff8a3d", glow: "#ffd8ad" },
    floor: floor("#ff9a50", { shadow: 60, roughness: 0.75 }),
    lighting: rig({ key: { kelvin: 5200, intensity: 2.5 }, hemi: { sky: "#fff4e8", ground: "#ff9550" } }),
    camera: "three-quarter",
    props: [
      { kind: "pedestal", color: "#fff1e1", x: 0, z: 0, size: 1.3, height: 0.3, roughness: 0.6, under: true },
      { kind: "sphere", color: "#ffd25e", x: 1.5, z: 0.5, size: 0.36, roughness: 0.4 },
      { kind: "sphere", color: "#ff6a2b", x: -1.45, z: -0.2, size: 0.2, roughness: 0.4 },
    ],
  },
  {
    id: "bubblegum-stage",
    name: "Bubblegum stage",
    group: "social",
    backdrop: { kind: "gradient", top: "#ffd9ea", bottom: "#ff9fc8", glow: "#fff0f7" },
    floor: floor("#ffb2d2", { shadow: 55, roughness: 0.7 }),
    lighting: rig({ key: { kelvin: 6000 }, hemi: { sky: "#fff5fa", ground: "#ff9cc6" } }),
    camera: "front",
    props: [
      { kind: "arch", color: "#ff7db4", x: 0, z: 1.5, size: 1.9, height: 2.1, roughness: 0.8 },
      { kind: "sphere", color: "#ffffff", x: -1.4, z: 0.2, size: 0.26, roughness: 0.3 },
      { kind: "sphere", color: "#ffe066", x: 1.35, z: -0.3, size: 0.17, roughness: 0.4 },
    ],
  },
  {
    id: "lagoon-splash",
    name: "Lagoon splash",
    group: "social",
    backdrop: { kind: "gradient", top: "#b4f4ea", bottom: "#3fc9c0", glow: "#e2fffb" },
    floor: floor("#5fd4ca", { shadow: 55, roughness: 0.5, reflect: 0.18 }),
    lighting: rig({ key: { kelvin: 6200 }, fill: { kelvin: 7500 }, hemi: { sky: "#f0fffd", ground: "#47c7bd" } }),
    camera: "low-hero",
    props: [
      { kind: "pebble", color: "#ffffff", x: 1.35, z: -0.4, size: 0.2, rotation: 30 },
      { kind: "pebble", color: "#e9fbf8", x: 1.6, z: 0.15, size: 0.14, rotation: -20 },
      { kind: "sphere", color: "#ffe27a", x: -1.5, z: 0.6, size: 0.34, roughness: 0.35 },
    ],
  },
  {
    id: "lemon-sorbet",
    name: "Lemon sorbet",
    group: "social",
    backdrop: { kind: "gradient", top: "#fff9c7", bottom: "#ffe45e", glow: "#fffdf0" },
    floor: floor("#ffe877", { shadow: 55, roughness: 0.75 }),
    lighting: rig({ key: { kelvin: 5600 }, hemi: { sky: "#fffef4", ground: "#ffdf55" }, exposure: 0.98 }),
    camera: "close-up",
    props: [
      { kind: "plinth", color: "#ffffff", x: 0, z: 0, size: 1.45, height: 0.24, roughness: 0.6, under: true },
      { kind: "sphere", color: "#8fcbff", x: -1.45, z: 0.5, size: 0.3, roughness: 0.35 },
    ],
  },

  // ── Technical ───────────────────────────────────────────────────────────
  {
    id: "spec-grey",
    name: "Spec grey",
    group: "technical",
    backdrop: { kind: "solid", top: "#eef0f3", bottom: "#eef0f3" },
    floor: floor("#eef0f3", { shadow: 28, contact: 0.5 }),
    lighting: rig({ key: { kelvin: 6500, intensity: 2.0, azimuth: 30, elevation: 60, softness: 10 }, fill: { kelvin: 6500, intensity: 0.7 }, rim: { intensity: 0.6 }, hemi: { intensity: 0.85, ground: "#e1e4e9" }, environment: 0.7 }),
    camera: "front",
    props: [],
  },
  {
    id: "overhead-flat",
    name: "Overhead flat",
    group: "technical",
    backdrop: { kind: "solid", top: "#f7f7f5", bottom: "#f7f7f5" },
    floor: floor("#f7f7f5", { shadow: 35, contact: 0.4 }),
    lighting: rig({ key: { intensity: 2.0, azimuth: 20, elevation: 68, softness: 10 }, hemi: { intensity: 0.85, ground: "#ecebe7" }, environment: 0.75, exposure: 1.04 }),
    camera: "top-down",
    props: [],
  },
  {
    id: "blueprint-desk",
    name: "Blueprint desk",
    group: "technical",
    backdrop: { kind: "gradient", top: "#2c5288", bottom: "#173563", glow: "#3d68a6", vignette: 0.18 },
    floor: floor("#1f4277", { shadow: 55, roughness: 0.9 }),
    lighting: rig({ key: { kelvin: 6800, intensity: 2.6 }, fill: { kelvin: 8000, intensity: 0.6 }, rim: { kelvin: 9000, intensity: 1.3 }, hemi: { sky: "#e6efff", ground: "#21477e", intensity: 0.5 }, environment: 0.45 }),
    camera: "three-quarter",
    props: [],
  },
  {
    id: "engineering-grey",
    name: "Engineering grey",
    group: "technical",
    backdrop: { kind: "sweep", top: "#d4d7dc", bottom: "#b2b7be", vignette: 0.12 },
    floor: floor("#bcc1c8", { shadow: 55 }),
    lighting: rig({ key: { kelvin: 6200, intensity: 2.5 }, rim: { intensity: 1.4 }, hemi: { ground: "#aab0b8" } }),
    camera: "three-quarter",
    props: [{ kind: "plinth", color: "#9ea4ad", x: 0, z: 0, size: 1.4, height: 0.16, roughness: 0.6, metalness: 0.15, under: true }],
  },

  // ── Dark ────────────────────────────────────────────────────────────────
  {
    id: "obsidian-spotlight",
    name: "Obsidian spotlight",
    group: "dark",
    backdrop: { kind: "gradient", top: "#1d1d23", bottom: "#060608", glow: "#3b3b48", vignette: 0.35 },
    floor: floor("#121216", { shadow: 70, roughness: 0.3, reflect: 0.38, opacity: 1 }),
    lighting: rig({ key: { intensity: 3.2, azimuth: 30, elevation: 62, softness: 4 }, fill: { intensity: 0.25 }, rim: { intensity: 2.2, kelvin: 6500 }, hemi: { intensity: 0.25, sky: "#d9d9e6", ground: "#0c0c10" }, environment: 0.35, exposure: 1.05 }),
    camera: "low-hero",
    props: [],
  },
  {
    id: "graphite-mirror",
    name: "Graphite mirror",
    group: "dark",
    backdrop: { kind: "gradient", top: "#2e3037", bottom: "#141519", glow: "#454852", vignette: 0.3 },
    floor: floor("#1a1b20", { shadow: 65, roughness: 0.2, reflect: 0.3 }),
    lighting: rig({ key: { intensity: 2.9 }, rim: { intensity: 1.8 }, hemi: { intensity: 0.3, sky: "#e8eaf2", ground: "#16171b" }, environment: 0.45 }),
    camera: "three-quarter",
    props: [{ kind: "sphere", color: "#3a3c44", x: -1.5, z: 0.7, size: 0.3, roughness: 0.25, metalness: 0.4 }],
  },
  {
    id: "velvet-night",
    name: "Velvet night",
    group: "dark",
    backdrop: { kind: "gradient", top: "#2c1748", bottom: "#100820", glow: "#5a2e92", vignette: 0.3 },
    floor: floor("#1c0f2f", { shadow: 65, roughness: 0.5, reflect: 0.2 }),
    lighting: rig({ key: { intensity: 2.8, kelvin: 6200 }, fill: { kelvin: 8500, intensity: 0.45 }, rim: { intensity: 2.0, kelvin: 9000 }, hemi: { intensity: 0.3, sky: "#e2d4ff", ground: "#150a26" }, environment: 0.4 }),
    camera: "front",
    props: [
      { kind: "arch", color: "#3c2266", x: 0, z: 1.55, size: 1.9, height: 2.2, roughness: 0.85 },
      { kind: "sphere", color: "#c9a8ff", x: 1.45, z: 0.1, size: 0.22, roughness: 0.25, metalness: 0.2 },
    ],
  },
  {
    id: "ember-glow",
    name: "Ember glow",
    group: "dark",
    backdrop: { kind: "gradient", top: "#2b1610", bottom: "#0d0605", glow: "#7d3113", vignette: 0.35 },
    floor: floor("#190c09", { shadow: 70, roughness: 0.35, reflect: 0.28 }),
    lighting: rig({ key: { intensity: 3.0, kelvin: 3200, azimuth: 55, elevation: 40, softness: 4 }, fill: { intensity: 0.3, kelvin: 4000 }, rim: { intensity: 2.2, kelvin: 2700 }, hemi: { intensity: 0.25, sky: "#ffd9c2", ground: "#140806" }, environment: 0.35 }),
    camera: "close-up",
    props: [
      { kind: "pebble", color: "#2b211d", x: 1.3, z: -0.3, size: 0.22, rotation: 20, roughness: 0.6 },
      { kind: "pebble", color: "#4a3a32", x: -1.4, z: 0.2, size: 0.17, rotation: -30, roughness: 0.6 },
    ],
  },
];

export const DEFAULT_SCENE_ID = "porcelain-sweep";

export function getScene(id: string | null | undefined): ScenePreset {
  return SCENES.find((s) => s.id === id) ?? SCENES.find((s) => s.id === DEFAULT_SCENE_ID)!;
}

export function isSceneId(id: string | null | undefined): boolean {
  return SCENES.some((s) => s.id === id);
}

export function scenesInGroup(group: SceneGroupId): ScenePreset[] {
  return SCENES.filter((s) => s.group === group);
}

export function isHexColor(value: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(value);
}

/** Every colour a preset uses, for checks. */
export function sceneColors(scene: ScenePreset): string[] {
  const b = scene.backdrop;
  return [
    b.top,
    b.bottom,
    ...(b.glow ? [b.glow] : []),
    scene.floor.color,
    scene.lighting.hemi.sky,
    scene.lighting.hemi.ground,
    ...scene.props.map((p) => p.color),
  ];
}

/** Light colour for a colour temperature (Tanner Helland's fit, good from 1000 K to 40000 K), as #rrggbb. */
export function kelvinToHex(kelvin: number): string {
  const t = Math.min(40000, Math.max(1000, kelvin)) / 100;
  let r: number;
  let g: number;
  let b: number;
  if (t <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(t) - 161.1195681661;
    b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(t - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(t - 60, -0.0755148492);
    b = 255;
  }
  const hex = (v: number) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0");
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

/** Small preview for a scene card: backdrop gradient, floor band and an accent colour from the first prop. */
export function sceneSwatch(scene: ScenePreset): { backdrop: string; floor: string; accent: string | null } {
  const b = scene.backdrop;
  const backdrop =
    b.kind === "solid"
      ? b.top
      : b.glow
        ? `radial-gradient(70% 60% at 50% 40%, ${b.glow}, transparent 70%), linear-gradient(180deg, ${b.top}, ${b.bottom})`
        : `linear-gradient(180deg, ${b.top}, ${b.bottom})`;
  const prop = scene.props.find((p) => !p.under) ?? scene.props[0];
  return { backdrop, floor: scene.floor.color, accent: prop ? prop.color : null };
}
