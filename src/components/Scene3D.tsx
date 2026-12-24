"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { panelShape } from "@/lib/client/panelShape";
import {
  buildContainerObject,
  containerBounds,
  placeLabelPoint,
  planContainer,
  setContainerTexture,
  updateContainerObject,
} from "@/lib/client/containerMesh";
import { centroid, foldMatrices, foldedBounds, shadowOpacity, transformPoint } from "@/lib/engine/fold";
import type { Dieline, Panel } from "@/lib/engine/types";
import { backdropCss, paintBackdrop, CHECKER_CSS, type Background } from "@/lib/client/backdrops";
import { CAMERA_ANGLES, getScene, kelvinToHex, type SceneBackdrop, type ScenePreset, type SceneProp } from "@/lib/client/scenes";
import { REST_FRAME, cycleTime, getMotion, motionFrame, type MotionFrame, type MotionId } from "@/lib/client/motion";
import { VIDEO_SIZES, recordCanvas, type RecordingResult, type VideoFormat, type VideoSize } from "@/lib/client/recorder";
import type { ArtworkLayer } from "@/lib/tools/layers";
import { rasterizeSvg } from "@/lib/client/dom";
import { blankTint, buildPrintSvg } from "@/lib/client/printSvg";

export type SceneMaterial = "auto" | "kraft" | "white" | "lilac";

export interface Scene3DProps {
  dieline: Dieline;
  /**
   * A backdrop drawn behind the pack instead of the scene's own (a gradient or a photo), or the "none" backdrop for a
   * transparent view. Leave it out (or null) to use the scene's backdrop and floor.
   */
  background?: Background | null;
  backgroundImage?: HTMLImageElement | null;
  material: SceneMaterial;
  exposure: number;
  /** Ground shadow strength, 0–100 %. */
  shadow: number;
  rotationY: number;
  tiltX: number;
  zoom: number;
  /** Older spin control; prefer motion="turntable". */
  turntable?: boolean;
  /** Scene preset id (see src/lib/client/scenes.ts). */
  scene?: string;
  /** Motion preset id, or "none" for a still pack. */
  motion?: MotionId | "none";
  /** Play the motion (default true). */
  playing?: boolean;
  /** Artwork on the blank; when given the pack wears it, printed side out. */
  artwork?: ArtworkLayer[];
  /** Hide the backdrop, floor and props; keep the pack and its soft shadow. */
  transparent?: boolean;
  /** Turn the pack so this panel (its main printed face) looks towards the camera in a three-quarter view. */
  front?: string | null;
  /** How far the still pack is folded, 0 (flat sheet) to 1 (closed, the default). */
  restFold?: number;
  onOrbit?: (deltaAzimuth: number, deltaElevation: number) => void;
  onZoom?: (delta: number) => void;
  className?: string;
}

export interface CaptureOptions {
  /** Transparent background, keeping a soft contact shadow under the pack. */
  transparent?: boolean;
}

export interface SceneRecordOptions {
  size?: VideoSize;
  format?: VideoFormat;
  /** Motion to record; defaults to the playing motion, or a turntable when none is chosen. */
  motion?: MotionId;
  durationSec?: number;
  fps?: number;
  baseName?: string;
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

export interface Scene3DHandle {
  capture: (size?: number, opts?: CaptureOptions) => string | null;
  record: (opts?: SceneRecordOptions) => Promise<RecordingResult>;
  /** Resolves once the current pack, scene and artwork have been drawn. */
  whenReady: (timeoutMs?: number) => Promise<void>;
}

const FOV = 30;
const D2R = Math.PI / 180;

type Mode = "scene" | "overlay" | "transparent";

function panelColor(dieline: Dieline, panel: Panel, mode: SceneMaterial): string {
  if (mode === "kraft") return "#c8a26e";
  if (mode === "white") return "#f4f0e8";
  if (mode === "lilac") return "#cdbcf5";
  if (dieline.board.kind === "corrugated") {
    return dieline.board.id.includes("kraft") ? "#c8a26e" : "#e9e2d2";
  }
  const tints: Partial<Record<Panel["role"], string>> = {
    bottom: "#ddd2fb",
    lid: "#e9e1ff",
    tuck: "#f4edff",
    glue: "#d9cdf8",
  };
  return tints[panel.role] ?? "#e6ddff";
}

/** Board colour behind the artwork. */
function printBoardColor(dieline: Dieline, mode: SceneMaterial): string {
  if (mode === "kraft") return "#c8a26e";
  if (mode === "white") return "#f6f3ec";
  if (mode === "lilac") return "#e3d9ff";
  return blankTint(dieline);
}

// ── Lid detection for the unbox motion ──────────────────────────────────────

interface LidInfo {
  roots: Set<string>;
  desc: Set<string>;
  dust: Set<string>;
  has: boolean;
}

/** Lids and top flaps: lid/top panels that sit at the top of the folded pack, their children, and top dust flaps. */
function findLid(d: Dieline): LidInfo {
  const mats = foldMatrices(d, 1);
  const b = foldedBounds(d, 1);
  const topZ = b.min[2] + (b.max[2] - b.min[2]) * 0.6;
  const zOf = (p: Panel) => {
    const m = mats.get(p.id);
    if (!m) return -Infinity;
    const [cx, cy] = centroid(p.polygon);
    return transformPoint(m, cx, cy, p.lift)[2];
  };
  const roots = new Set(d.panels.filter((p) => (p.role === "lid" || p.role === "top") && p.parent && zOf(p) > topZ).map((p) => p.id));
  const desc = new Set<string>();
  let grew = true;
  while (grew) {
    grew = false;
    for (const p of d.panels) {
      if (p.parent && (roots.has(p.parent) || desc.has(p.parent)) && !desc.has(p.id) && !roots.has(p.id)) {
        desc.add(p.id);
        grew = true;
      }
    }
  }
  const dust = new Set(d.panels.filter((p) => p.role === "dust" && !desc.has(p.id) && zOf(p) > topZ).map((p) => p.id));
  return { roots, desc, dust, has: roots.size > 0 };
}

function openLid(d: Dieline, lid: LidInfo, amount: number): Dieline {
  const a = Math.min(1, Math.max(0, amount / 0.7));
  const dustA = Math.min(1, Math.max(0, (amount - 0.4) / 0.6));
  return {
    ...d,
    panels: d.panels.map((p) => {
      if (lid.roots.has(p.id)) return { ...p, foldDeg: p.foldDeg * (1 - 1.2 * a) };
      if (lid.desc.has(p.id)) return { ...p, foldDeg: p.foldDeg * (1 - a) };
      if (lid.dust.has(p.id)) return { ...p, foldDeg: p.foldDeg * (1 - 0.92 * dustA) };
      return p;
    }),
  };
}

// ── Textures painted on a 2D canvas ─────────────────────────────────────────

function canvasTexture(canvas: HTMLCanvasElement, srgb = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function paintSceneBackdrop(b: SceneBackdrop, size = 1024): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  if (b.kind === "solid") {
    ctx.fillStyle = b.top;
    ctx.fillRect(0, 0, size, size);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, b.top);
    if (b.kind === "sweep") {
      g.addColorStop(0.38, b.top);
      g.addColorStop(0.78, b.bottom);
    }
    g.addColorStop(1, b.bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  if (b.glow) {
    const g = ctx.createRadialGradient(size * 0.5, size * 0.4, 0, size * 0.5, size * 0.4, size * 0.58);
    g.addColorStop(0, b.glow);
    g.addColorStop(1, `${b.glow}00`);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.globalAlpha = 1;
  }
  if (b.vignette) {
    const g = ctx.createRadialGradient(size * 0.5, size * 0.45, size * 0.3, size * 0.5, size * 0.45, size * 0.85);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, `rgba(0,0,0,${b.vignette})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  // A touch of grain keeps soft gradients from banding.
  const img = ctx.getImageData(0, 0, size, size);
  const px = img.data;
  for (let i = 0; i < px.length; i += 4) {
    const n = (Math.random() - 0.5) * 3;
    px[i] += n;
    px[i + 1] += n;
    px[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/** White in the middle fading to black at the rim; used as an alpha map so the floor melts into the backdrop. */
function radialFade(inner: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(128, 128, 128 * inner, 128, 128, 128);
  g.addColorStop(0, "#fff");
  g.addColorStop(0.55, "#777");
  g.addColorStop(1, "#000");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return c;
}

/** Alpha map of the contact shadow: a soft rounded rectangle filling the middle half of the canvas (white = dark). */
function contactShadowCanvas(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, 256, 256);
  ctx.filter = "blur(16px)";
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  const r = 18;
  ctx.beginPath();
  ctx.roundRect(66, 66, 124, 124, r);
  ctx.fill();
  ctx.filter = "blur(4px)";
  ctx.beginPath();
  ctx.roundRect(70, 70, 116, 116, r);
  ctx.fill();
  return c;
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const s = Math.max(w / iw, h / ih);
  const dw = iw * s;
  const dh = ih * s;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

// ── Reflective floor: a mirror that fades out away from the pack ────────────

const FADE_REFLECTOR_SHADER = {
  name: "FadeReflectorShader",
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    strength: { value: 0.3 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec2 vPlane;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vPlane = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float strength;
    varying vec4 vUv;
    varying vec2 vPlane;
    #include <logdepthbuf_pars_fragment>
    void main() {
      #include <logdepthbuf_fragment>
      vec4 base = texture2DProj(tDiffuse, vUv);
      float d = distance(vPlane, vec2(0.5)) * 2.0;
      float fade = 1.0 - smoothstep(0.1, 1.0, d);
      gl_FragColor = vec4(base.rgb * color, strength * fade * fade * base.a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

// ── Props ───────────────────────────────────────────────────────────────────

function leafGeometry(length: number): THREE.BufferGeometry {
  const halfW = length * 0.2;
  const g = new THREE.PlaneGeometry(2, 1, 10, 28);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / 2; // −0.5..0.5 → across
    const v = pos.getY(i) + 0.5; // 0..1 → along
    const width = halfW * Math.pow(Math.sin(Math.PI * Math.min(1, v * 1.05)), 0.85) * (1 - 0.25 * v);
    const x = u * 2 * width;
    const y = v * length;
    const z = length * 0.16 * v * v + (Math.abs(u) * 2) ** 2 * halfW * 0.35;
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

interface PropBuild {
  object: THREE.Object3D;
  stand: number;
  /** Footprint (world x and z size) and centre, for a contact shadow; null for none. */
  contact: { x: number; z: number; w: number; d: number; yaw: number } | null;
}

function buildProp(
  spec: SceneProp,
  u: number,
  foot: { w: number; d: number },
  baseAz: number,
): PropBuild {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.color),
    roughness: spec.roughness ?? 0.65,
    metalness: spec.metalness ?? 0,
    side: spec.kind === "leaf" ? THREE.DoubleSide : THREE.FrontSide,
  });
  const right = new THREE.Vector3(Math.cos(baseAz), 0, -Math.sin(baseAz));
  const back = new THREE.Vector3(-Math.sin(baseAz), 0, -Math.cos(baseAz));
  const at = spec.under ? new THREE.Vector3() : right.clone().multiplyScalar(spec.x * u).addScaledVector(back, spec.z * u);
  const holder = new THREE.Group();
  holder.position.copy(at);
  const yaw = spec.under ? 0 : baseAz + (spec.rotation ?? 0) * D2R;
  holder.rotation.y = yaw;
  const add = (geometry: THREE.BufferGeometry, y: number, offset?: THREE.Vector3) => {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(offset?.x ?? 0, y, offset?.z ?? 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    holder.add(mesh);
    return mesh;
  };
  const footMax = Math.max(foot.w, foot.d);
  const footHalfDiag = Math.hypot(foot.w, foot.d) / 2;
  let stand = 0;
  let contact: PropBuild["contact"] = null;

  switch (spec.kind) {
    case "pedestal": {
      const r = spec.under ? footHalfDiag * spec.size : spec.size * u;
      const h = (spec.height ?? 0.3) * u;
      add(new THREE.CylinderGeometry(r, r, h, 96), h / 2);
      if (spec.under) stand = h;
      contact = { x: at.x, z: at.z, w: r * 2.05, d: r * 2.05, yaw };
      break;
    }
    case "plinth": {
      const w = spec.under ? footMax * spec.size : spec.size * u;
      const h = (spec.height ?? 0.25) * u;
      add(new RoundedBoxGeometry(w, h, w, 4, Math.min(w, h) * 0.06), h / 2);
      if (spec.under) stand = h;
      contact = { x: at.x, z: at.z, w: w * 1.04, d: w * 1.04, yaw };
      break;
    }
    case "steps": {
      const base = spec.under ? footMax * spec.size : spec.size * u;
      const h = (spec.height ?? 0.4) * u;
      if (spec.under) {
        const lowW = base * 1.55;
        const lowD = base * 1.3;
        const off = new THREE.Vector3(base * 0.22, 0, -base * 0.12);
        add(new RoundedBoxGeometry(lowW, h * 0.45, lowD, 4, h * 0.03), (h * 0.45) / 2, off);
        add(new RoundedBoxGeometry(base, h * 0.55, base, 4, h * 0.03), h * 0.45 + (h * 0.55) / 2);
        stand = h;
        contact = { x: at.x + off.x, z: at.z + off.z, w: lowW * 1.04, d: lowD * 1.04, yaw };
      } else {
        for (let i = 0; i < 3; i++) {
          const bh = h * (i + 1) / 3;
          add(new RoundedBoxGeometry(base / 3, bh, base / 3, 3, base * 0.01), bh / 2, new THREE.Vector3((i - 1) * (base / 3), 0, 0));
        }
        contact = { x: at.x, z: at.z, w: base * 1.04, d: (base / 3) * 1.1, yaw };
      }
      break;
    }
    case "arch": {
      const w = spec.size * u;
      const h = (spec.height ?? 2) * u;
      const r = w / 2;
      const shape = new THREE.Shape();
      shape.moveTo(-r, 0);
      shape.lineTo(r, 0);
      shape.lineTo(r, h - r);
      shape.absarc(0, h - r, r, 0, Math.PI, false);
      shape.lineTo(-r, 0);
      const depth = 0.08 * u;
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.012 * u,
        bevelSize: 0.012 * u,
        bevelSegments: 3,
        curveSegments: 48,
      });
      geo.translate(0, 0, -depth / 2);
      add(geo, 0);
      break;
    }
    case "sphere": {
      const r = spec.size * u;
      add(new THREE.SphereGeometry(r, 64, 40), r);
      contact = { x: at.x, z: at.z, w: r * 1.5, d: r * 1.5, yaw };
      break;
    }
    case "pebble": {
      const r = spec.size * u;
      const mesh = add(new THREE.SphereGeometry(r, 40, 24), r * 0.5);
      mesh.scale.set(1, 0.55, 0.78);
      contact = { x: at.x, z: at.z, w: r * 1.9, d: r * 1.5, yaw };
      break;
    }
    case "leaf": {
      const length = spec.size * u;
      const mesh = add(leafGeometry(length), 0.004 * u);
      mesh.rotation.x = -Math.PI / 2 + (spec.tilt ?? 10) * D2R;
      mesh.castShadow = true;
      break;
    }
  }
  return { object: holder, stand, contact };
}

// ── The set: lights, backdrop, floor and props for one scene preset ─────────

interface SetObjects {
  preset: ScenePreset;
  group: THREE.Group;
  props: THREE.Group;
  stand: number;
  floor: THREE.Mesh;
  reflector: Reflector | null;
  backdrop: THREE.CanvasTexture;
  dispose: () => void;
}

/** The still pose, folded as far as asked. */
function restFrame(fold: number | undefined): MotionFrame {
  return fold === undefined ? REST_FRAME : { ...REST_FRAME, fold: Math.min(1, Math.max(0, fold)) };
}

/**
 * The three.js azimuth (radians, as the camera uses: atan2(x, z)) of the outward direction of a panel on the closed
 * pack, from the pack's centre. Folded panels are shown mirrored in engine y (engine y → three z); containers are not
 * (engine y → three −z).
 */
function frontAzimuth(d: Dieline, panelId: string | null): number | null {
  const panel = panelId ? d.panels.find((p) => p.id === panelId) : undefined;
  if (!panel) return null;
  const c = centroid(panel.polygon);
  if (d.container) {
    const plan = planContainer(d);
    if (!plan) return null;
    const b = containerBounds(d, 1);
    const pt = placeLabelPoint(plan, panel.id, c, 1);
    const dx = pt[0] - (b.min[0] + b.max[0]) / 2;
    const dy = pt[1] - (b.min[1] + b.max[1]) / 2;
    return Math.hypot(dx, dy) < 1e-6 ? null : Math.atan2(dx, -dy);
  }
  const m = foldMatrices(d, 1).get(panel.id);
  if (!m) return null;
  const b = foldedBounds(d, 1);
  const [x, y] = transformPoint(m, c[0], c[1], panel.lift);
  const dx = x - (b.min[0] + b.max[0]) / 2;
  const dy = y - (b.min[1] + b.max[1]) / 2;
  return Math.hypot(dx, dy) < 1e-6 ? null : Math.atan2(dx, dy);
}

interface Rig {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  dieline: Dieline;
  lid: LidInfo;
  packRoot: THREE.Group;
  pivot: THREE.Group;
  meshes: { panel: Panel; mesh: THREE.Mesh; material: THREE.MeshStandardMaterial }[];
  /** Cans, bottles, jars, tubes, cups and pouches: the body with its wrapped label (no folded panels). */
  container: THREE.Group | null;
  /** Pack unit: bounding radius of the closed pack. */
  u: number;
  /** Closed footprint in three.js x and z. */
  foot: { w: number; d: number };
  view: { w: number; d: number; h: number };
  set: SetObjects | null;
  shadowMat: THREE.ShadowMaterial;
  shadowPlane: THREE.Mesh;
  contactHolder: THREE.Group;
  contact: THREE.Mesh;
  contactMat: THREE.MeshBasicMaterial;
  contactTex: THREE.CanvasTexture;
  fadeTex: THREE.CanvasTexture;
  poseKey: string;
  frame: MotionFrame;
  motionId: string;
  motionClock: number;
  spin: number;
  /** Where the front panel faces on the closed pack (three.js azimuth, radians), or null. */
  frontAz: number | null;
  /** Pack turn that shows the front panel to the scene camera. */
  faceYaw: number;
  /**
   * Flat print (cards, tags, sachets) has no walls to fold its printed side outwards, so it lies print-side down;
   * it is turned over and lifted just clear of the contact shadow.
   */
  flat: boolean;
  flatLift: number;
  width: number;
  height: number;
  recording: boolean;
  rendered: boolean;
  applySet: (preset: ScenePreset) => void;
  applyPose: (frame: MotionFrame) => void;
  render: (opts?: { aspect?: number; mode?: Mode; background?: THREE.Texture | null }) => void;
}

function modeOf(p: Scene3DProps): Mode {
  if (p.transparent || p.background?.kind === "none") return "transparent";
  if (p.background) return "overlay";
  return "scene";
}

function disposeTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
    else mat?.dispose();
  });
}

const Scene3D = forwardRef<Scene3DHandle, Scene3DProps>(function Scene3D(props, ref) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<Rig | null>(null);
  const artworkPendingRef = useRef(0);
  const artworkSeqRef = useRef(0);
  const liveRef = useRef(props);
  liveRef.current = props;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      const msg = document.createElement("p");
      msg.className = "grid h-full w-full place-items-center p-6 text-center text-sm text-muted";
      msg.textContent = "The 3D mockup needs WebGL, which is unavailable in this browser.";
      container.replaceChildren(msg);
      return;
    }

    const { dieline, material } = liveRef.current;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.objectFit = "contain";
    renderer.domElement.style.touchAction = "none";
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = liveRef.current.exposure;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const envTex = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();
    scene.environment = envTex;

    // Closed pack size, in engine coordinates (z up).
    const bounds = (d: Dieline, t: number) => (dieline.container ? containerBounds(d, t) : foldedBounds(d, t));
    const closed = bounds(dieline, 1);
    const foot = { w: closed.max[0] - closed.min[0], d: closed.max[1] - closed.min[1] };
    const closedH = closed.max[2] - closed.min[2];
    const u = Math.max(20, Math.hypot(foot.w, foot.d, closedH) / 2);

    const camera = new THREE.PerspectiveCamera(FOV, 1, u * 0.05, u * 120);

    // Engine space is z-up; three.js is y-up. The artwork is drawn on the side of the blank seen in the 2D proof,
    // but the engine folds panels towards that side, so (as in the Studio preview) the pack is shown mirrored in
    // engine y: engine (x, y, z) → three (x, z, y). That puts the printed side outside, reading the right way.
    const inner = new THREE.Group();
    inner.rotation.x = -Math.PI / 2;
    inner.scale.y = -1;
    const pivot = new THREE.Group();
    pivot.add(inner);
    const packRoot = new THREE.Group();
    packRoot.add(pivot);
    scene.add(packRoot);

    const meshes: Rig["meshes"] = [];
    // Containers are not folded from the blank: the body is built and the label wraps round it. The wrap is built
    // printed side out already, so it sits in its own group without the mirror the folded panels need.
    let containerBody: THREE.Group | null = null;
    if (dieline.container) {
      containerBody = buildContainerObject(dieline, { t: 1, boardColor: printBoardColor(dieline, material) });
      containerBody.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      const upright = new THREE.Group();
      upright.rotation.x = -Math.PI / 2;
      upright.add(containerBody);
      pivot.add(upright);
    }
    for (const p of containerBody ? [] : dieline.panels) {
      const shape = panelShape(p);
      const geometry = new THREE.ShapeGeometry(shape);
      geometry.translate(0, 0, p.lift);
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(panelColor(dieline, p, material)),
        roughness: dieline.board.kind === "corrugated" ? 0.92 : 0.72,
        metalness: 0,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      inner.add(mesh);
      meshes.push({ panel: p, mesh, material: mat });
    }

    // Ground shadow (directional light) and the soft contact shadow right under the pack.
    const shadowMat = new THREE.ShadowMaterial({ opacity: 0.4, transparent: true, depthWrite: false });
    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(u * 16, u * 16), shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = u * 0.001;
    shadowPlane.receiveShadow = true;
    shadowPlane.renderOrder = 2;
    scene.add(shadowPlane);

    const contactTex = canvasTexture(contactShadowCanvas(), false);
    const fadeTex = canvasTexture(radialFade(0.18), false);
    const contactMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      alphaMap: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    });
    const contact = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), contactMat);
    contact.rotation.x = -Math.PI / 2;
    contact.renderOrder = 3;
    const contactHolder = new THREE.Group();
    contactHolder.add(contact);
    scene.add(contactHolder);

    const rig: Rig = {
      renderer,
      scene,
      camera,
      dieline,
      lid: findLid(dieline),
      packRoot,
      pivot,
      meshes,
      container: containerBody,
      u,
      foot,
      view: { w: foot.w, d: foot.d, h: closedH },
      set: null,
      shadowMat,
      shadowPlane,
      contactHolder,
      contact,
      contactMat,
      contactTex,
      fadeTex,
      poseKey: "",
      frame: REST_FRAME,
      motionId: "none",
      motionClock: 0,
      spin: 0,
      frontAz: frontAzimuth(dieline, liveRef.current.front ?? null),
      faceYaw: 0,
      flat: !dieline.container && closedH < 3,
      flatLift: closedH + 0.6,
      width: 1,
      height: 1,
      recording: false,
      rendered: false,

      applySet: (preset) => {
        rig.set?.dispose();
        const group = new THREE.Group();
        const baseAz = CAMERA_ANGLES[preset.camera].azimuth * D2R;
        const L = preset.lighting;

        // Props first: a pedestal, plinth or steps under the pack sets how high it stands.
        const propsGroup = new THREE.Group();
        let stand = 0;
        const contacts: NonNullable<PropBuild["contact"]>[] = [];
        for (const spec of preset.props) {
          const built = buildProp(spec, u, foot, baseAz);
          propsGroup.add(built.object);
          stand = Math.max(stand, built.stand);
          if (built.contact) contacts.push(built.contact);
        }
        for (const c of contacts) {
          const m = new THREE.Mesh(
            new THREE.PlaneGeometry(1, 1),
            new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: contactTex, transparent: true, depthWrite: false, opacity: preset.floor.contact * 0.8 }),
          );
          m.rotation.x = -Math.PI / 2;
          m.scale.set(c.w * 2, c.d * 2, 1);
          const h = new THREE.Group();
          h.position.set(c.x, u * 0.002, c.z);
          h.rotation.y = c.yaw;
          h.add(m);
          m.renderOrder = 3;
          propsGroup.add(h);
        }
        group.add(propsGroup);

        // Light rig, placed around the pack as seen from the scene's camera angle.
        const dir = (az: number, el: number) => {
          const a = baseAz + az * D2R;
          const e = el * D2R;
          return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
        };
        const targetY = stand + closedH * 0.4;
        const key = new THREE.DirectionalLight(new THREE.Color(kelvinToHex(L.key.kelvin)), L.key.intensity);
        key.position.copy(dir(L.key.azimuth, L.key.elevation).multiplyScalar(u * 7)).add(new THREE.Vector3(0, targetY, 0));
        key.target.position.set(0, targetY, 0);
        key.castShadow = true;
        key.shadow.mapSize.set(2048, 2048);
        const ext = u * 3.2;
        key.shadow.camera.left = -ext;
        key.shadow.camera.right = ext;
        key.shadow.camera.top = ext;
        key.shadow.camera.bottom = -ext;
        key.shadow.camera.near = u * 1;
        key.shadow.camera.far = u * 16;
        key.shadow.radius = L.key.softness;
        key.shadow.bias = -0.0005;
        key.shadow.normalBias = u * 0.006;
        group.add(key, key.target);
        const fill = new THREE.DirectionalLight(new THREE.Color(kelvinToHex(L.fill.kelvin)), L.fill.intensity);
        fill.position.copy(dir(L.fill.azimuth, L.fill.elevation).multiplyScalar(u * 7));
        group.add(fill);
        const rim = new THREE.DirectionalLight(new THREE.Color(kelvinToHex(L.rim.kelvin)), L.rim.intensity);
        rim.position.copy(dir(L.rim.azimuth, L.rim.elevation).multiplyScalar(u * 7));
        group.add(rim);
        group.add(new THREE.HemisphereLight(new THREE.Color(L.hemi.sky), new THREE.Color(L.hemi.ground), L.hemi.intensity));
        scene.environmentIntensity = L.environment;

        // Floor: the floor colour near the pack, fading into the backdrop.
        const R = u * 9;
        const floorMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(preset.floor.color),
          roughness: preset.floor.roughness,
          metalness: 0,
          alphaMap: fadeTex,
          transparent: true,
          depthWrite: false,
          opacity: preset.floor.opacity,
        });
        const floorMesh = new THREE.Mesh(new THREE.CircleGeometry(R, 96), floorMat);
        floorMesh.rotation.x = -Math.PI / 2;
        floorMesh.position.y = -u * 0.003;
        floorMesh.renderOrder = 0;
        group.add(floorMesh);

        let reflector: Reflector | null = null;
        if (preset.floor.reflect > 0) {
          reflector = new Reflector(new THREE.CircleGeometry(u * 4, 96), {
            clipBias: 0.003,
            textureWidth: 1024,
            textureHeight: 1024,
            color: 0xffffff,
            shader: FADE_REFLECTOR_SHADER,
          });
          const rmat = reflector.material as THREE.ShaderMaterial;
          rmat.transparent = true;
          rmat.depthWrite = false;
          rmat.uniforms.strength.value = preset.floor.reflect;
          // Reflect only the pack and props: the backdrop is drawn in screen space and would smear across the floor.
          const reflect = reflector.onBeforeRender;
          reflector.onBeforeRender = function (r, sc, cam, geo, mat, grp) {
            const bg = sc.background;
            sc.background = null;
            reflect.call(this, r, sc, cam, geo, mat, grp);
            sc.background = bg;
          };
          reflector.rotation.x = -Math.PI / 2;
          reflector.renderOrder = 1;
          group.add(reflector);
        }

        const backdrop = canvasTexture(paintSceneBackdrop(preset.backdrop));
        scene.add(group);

        // A three-quarter view of the front: it faces 30° to the left of the scene camera, so one side shows too.
        rig.faceYaw = rig.frontAz === null ? 0 : baseAz - 30 * D2R - rig.frontAz;
        rig.set = {
          preset,
          group,
          props: propsGroup,
          stand,
          floor: floorMesh,
          reflector,
          backdrop,
          dispose: () => {
            scene.remove(group);
            reflector?.dispose();
            disposeTree(group);
            backdrop.dispose();
          },
        };
        rig.poseKey = "";
        shadowPlane.position.y = u * 0.001;
      },

      applyPose: (f) => {
        const fold = Math.min(1, Math.max(0, f.fold));
        const lid = rig.lid.has ? Math.min(1, Math.max(0, f.lid)) : 0;
        const poseKey = `${fold.toFixed(4)}:${lid.toFixed(4)}`;
        if (poseKey !== rig.poseKey) {
          rig.poseKey = poseKey;
          const d = lid > 0 ? openLid(dieline, rig.lid, lid) : dieline;
          if (containerBody) updateContainerObject(containerBody, fold);
          const mats = containerBody ? new Map<string, number[]>() : foldMatrices(d, fold);
          for (const m of meshes) {
            const mm = mats.get(m.panel.id);
            if (!mm) continue;
            m.mesh.matrix.fromArray(mm);
            m.mesh.matrixWorldNeedsUpdate = true;
          }
          const b = lid > 0 ? bounds(d, fold) : null;
          const c = bounds(dieline, fold);
          // Centre the pack over its base; with the lid open keep the closed pack's centre so it does not slide.
          // Engine y maps to three z: mirrored (+y) for folded panels, unmirrored (−y) for a container.
          const zSign = containerBody ? 1 : -1;
          pivot.position.set(-(c.min[0] + c.max[0]) / 2, -(b ?? c).min[2], (zSign * (c.min[1] + c.max[1])) / 2);
          rig.view = { w: c.max[0] - c.min[0], d: c.max[1] - c.min[1], h: c.max[2] - c.min[2] };
        }
        const stand = rig.set?.stand ?? 0;
        const spin = rig.spin;
        packRoot.position.set(f.position[0] * u, stand + f.position[1] * u + (rig.flat ? rig.flatLift : 0), f.position[2] * u);
        packRoot.rotation.set(f.rotation[0] + (rig.flat ? Math.PI : 0), f.rotation[1] + spin + rig.faceYaw, f.rotation[2]);
        packRoot.scale.setScalar(f.scale);

        const lift = Math.max(0, f.position[1] * u);
        const spread = 1 + (lift / u) * 0.5;
        contactHolder.position.set(packRoot.position.x, stand + u * 0.004, packRoot.position.z);
        contactHolder.rotation.y = f.rotation[1] + spin;
        contact.scale.set(rig.view.w * 2 * f.scale * spread, rig.view.d * 2 * f.scale * spread, 1);
        rig.frame = f;
      },

      render: (opts = {}) => {
        const live = liveRef.current;
        const set = rig.set;
        const mode = opts.mode ?? modeOf(live);
        renderer.toneMappingExposure = live.exposure;

        scene.background = mode === "scene" ? (set?.backdrop ?? null) : (opts.background ?? null);
        if (set) {
          set.floor.visible = mode === "scene" && set.preset.floor.opacity > 0;
          if (set.reflector) set.reflector.visible = mode === "scene";
          set.props.visible = mode !== "transparent";
        }
        // Without props (transparent view) the pack stands on the floor, not on its hidden pedestal.
        const setStand = set?.stand ?? 0;
        const stand = mode === "transparent" ? 0 : setStand;
        const drop = setStand - stand;
        packRoot.position.y -= drop;
        contactHolder.position.y -= drop;
        const shadowK = Math.min(1.6, Math.max(0, live.shadow) / 60);
        shadowMat.opacity = shadowOpacity(live.shadow);
        shadowPlane.visible = shadowMat.opacity > 0.003;
        const lift = Math.max(0, rig.frame.position[1] * u);
        const contactBase = set?.preset.floor.contact ?? 0.5;
        contactMat.opacity = Math.min(1, contactBase * shadowK) * Math.max(0, 1 - lift / (u * 0.9));
        contactHolder.visible = contactMat.opacity > 0.003;

        // Camera: the user's view plus the motion's offset, framed on the pack as it is now.
        const f = rig.frame;
        const az = live.rotationY * D2R + f.camera.azimuth;
        const el = Math.min(1.45, Math.max(-0.1, live.tiltX * D2R + f.camera.elevation));
        const zoom = Math.min(3, Math.max(0.5, live.zoom)) * f.camera.zoom;
        const v = rig.view;
        const compRadius = Math.max(20, Math.hypot(v.w, v.d, v.h + stand * 0.6) / 2);
        const dist = ((compRadius / Math.sin((FOV * D2R) / 2)) * 1.7) / zoom;
        const ty = stand * 0.55 + v.h * 0.45;
        camera.position.set(Math.sin(az) * Math.cos(el) * dist, ty + Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
        camera.lookAt(0, ty, 0);
        const aspect = opts.aspect ?? rig.width / Math.max(1, rig.height);
        if (camera.aspect !== aspect) {
          camera.aspect = aspect;
          camera.updateProjectionMatrix();
        }
        renderer.render(scene, camera);
        packRoot.position.y += drop;
        contactHolder.position.y += drop;
        rig.rendered = true;
      },
    };
    rigRef.current = rig;
    rig.applySet(getScene(liveRef.current.scene));
    rig.applyPose(restFrame(liveRef.current.restFold));

    const resize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      rig.width = w;
      rig.height = h;
      if (!rig.recording) renderer.setSize(w, h, false);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);

    const dragging = { active: false, x: 0, y: 0, id: -1 };
    const onPointerDown = (e: PointerEvent) => {
      dragging.active = true;
      dragging.x = e.clientX;
      dragging.y = e.clientY;
      dragging.id = e.pointerId;
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging.active || e.pointerId !== dragging.id) return;
      const dx = e.clientX - dragging.x;
      const dy = e.clientY - dragging.y;
      dragging.x = e.clientX;
      dragging.y = e.clientY;
      liveRef.current.onOrbit?.(-dx * 0.4, dy * 0.3);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId !== dragging.id) return;
      dragging.active = false;
      dragging.id = -1;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        /* noop */
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      liveRef.current.onZoom?.(-e.deltaY * 0.0012);
    };
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("pointercancel", onPointerUp);
    renderer.domElement.addEventListener("wheel", onWheel, { passive: false });

    let raf = 0;
    let disposed = false;
    let last = performance.now();
    const tick = (now: number) => {
      if (disposed) return;
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (rig.recording) return;
      const live = liveRef.current;
      const motion = live.motion && live.motion !== "none" ? getMotion(live.motion) : null;
      if (motion) {
        if (rig.motionId !== motion.id) {
          rig.motionId = motion.id;
          rig.motionClock = 0;
        }
        if (live.playing !== false) rig.motionClock += dt;
        rig.applyPose(motionFrame(motion.id, cycleTime(motion, rig.motionClock), { hasLid: rig.lid.has }));
      } else {
        rig.motionId = "none";
        rig.motionClock = 0;
        rig.applyPose(restFrame(liveRef.current.restFold));
      }
      if (live.turntable) rig.spin += dt * 0.55;
      else rig.spin = 0;
      rig.render();
    };
    raf = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointercancel", onPointerUp);
      renderer.domElement.removeEventListener("wheel", onWheel);
      rigRef.current = null;
      rig.set?.dispose();
      disposeTree(scene);
      contactTex.dispose();
      fadeTex.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [props.dieline, props.material]);

  // The front panel can change without rebuilding the pack (artwork switched on or off).
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    rig.frontAz = frontAzimuth(rig.dieline, props.front ?? null);
    const baseAz = rig.set ? CAMERA_ANGLES[rig.set.preset.camera].azimuth * D2R : 0;
    rig.faceYaw = rig.frontAz === null ? 0 : baseAz - 30 * D2R - rig.frontAz;
  }, [props.front]);

  // Scene preset changes rebuild only the set, not the pack.
  useEffect(() => {
    const rig = rigRef.current;
    const preset = getScene(props.scene);
    if (rig && rig.set?.preset.id !== preset.id) rig.applySet(preset);
  }, [props.scene]);

  // Artwork: print the dressed blank to a texture laid over the panels (as in the Studio preview).
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    const { dieline, material, artwork } = props;
    const restore = () => {
      if (rig.container) setContainerTexture(rig.container, null);
      for (const m of rig.meshes) {
        if (m.material.map) {
          m.material.map = null;
          m.material.color.set(panelColor(dieline, m.panel, material));
          m.material.needsUpdate = true;
        }
      }
    };
    if (!artwork || artwork.length === 0) {
      artworkPendingRef.current = 0;
      restore();
      return;
    }
    const token = ++artworkSeqRef.current;
    artworkPendingRef.current = token;
    let cancelled = false;
    let applied: THREE.Texture | null = null;
    const timer = window.setTimeout(async () => {
      try {
        const boardColor = printBoardColor(dieline, material);
        const built = buildPrintSvg({ dieline, layers: artwork, showDieline: false, background: boardColor, marginMm: 0 });
        const { bbox } = dieline;
        const scale = Math.min(2600 / Math.max(bbox.width, bbox.height), 12);
        const pxW = Math.max(32, Math.round(bbox.width * scale));
        const pxH = Math.max(32, Math.round(bbox.height * scale));
        const dataUrl = await rasterizeSvg(built.svg, pxW, pxH);
        if (cancelled || rigRef.current !== rig) return;
        const tex = await new THREE.TextureLoader().loadAsync(dataUrl);
        if (cancelled || rigRef.current !== rig) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.repeat.set(1 / bbox.width, 1 / bbox.height);
        tex.offset.set(-bbox.minX / bbox.width, -bbox.minY / bbox.height);
        tex.anisotropy = Math.min(8, rig.renderer.capabilities.getMaxAnisotropy());
        tex.needsUpdate = true;
        applied = tex;
        if (rig.container) setContainerTexture(rig.container, tex);
        for (const m of rig.meshes) {
          m.material.map = tex;
          m.material.color.set(0xffffff);
          m.material.needsUpdate = true;
        }
      } catch {
        /* keep the plain board tint if the artwork texture cannot be built */
      } finally {
        if (artworkPendingRef.current === token) artworkPendingRef.current = 0;
      }
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (applied) {
        if (rigRef.current === rig) restore();
        applied.dispose();
      }
    };
  }, [props.dieline, props.material, props.artwork]); // eslint-disable-line react-hooks/exhaustive-deps

  useImperativeHandle(ref, () => ({
    capture: (size = 1200, opts: CaptureOptions = {}) => {
      const rig = rigRef.current;
      if (!rig) return null;
      const { renderer, camera } = rig;
      const live = liveRef.current;
      const mode: Mode = opts.transparent ? "transparent" : modeOf(live);
      const prevRatio = renderer.getPixelRatio();
      const prevSize = renderer.getSize(new THREE.Vector2());
      const prevAspect = camera.aspect;

      renderer.setPixelRatio(1);
      renderer.setSize(size, size, false);
      rig.render({ aspect: 1, mode });

      const out = document.createElement("canvas");
      out.width = size;
      out.height = size;
      const ctx = out.getContext("2d");
      if (!ctx) return null;
      if (mode === "overlay" && live.background) {
        if (live.background.kind === "image") {
          if (live.backgroundImage) drawCover(ctx, live.backgroundImage, size, size);
        } else {
          paintBackdrop(ctx, size, size, live.background);
        }
      }
      ctx.drawImage(renderer.domElement, 0, 0, size, size);

      renderer.setPixelRatio(prevRatio);
      renderer.setSize(prevSize.x, prevSize.y, false);
      camera.aspect = prevAspect;
      camera.updateProjectionMatrix();
      rig.render();
      return out.toDataURL("image/png");
    },

    record: async (opts: SceneRecordOptions = {}) => {
      const rig = rigRef.current;
      if (!rig) throw new Error("The 3D view is still loading.");
      if (rig.recording) throw new Error("A recording is already running.");
      const live = liveRef.current;
      const motionId: MotionId = opts.motion ?? (live.motion && live.motion !== "none" ? live.motion : "turntable");
      const preset = getMotion(motionId)!;
      const size = opts.size ?? "1080p";
      const { width, height } = VIDEO_SIZES[size];
      const { renderer } = rig;

      // Video has no transparency: a photo or gradient backdrop is painted into the frame, and a transparent view
      // records on the scene's own backdrop.
      const liveMode = modeOf(live);
      let bgTex: THREE.Texture | null = null;
      if (liveMode === "overlay" && live.background) {
        const c = document.createElement("canvas");
        c.width = width;
        c.height = height;
        const ctx = c.getContext("2d")!;
        if (live.background.kind === "image") {
          if (live.backgroundImage) drawCover(ctx, live.backgroundImage, width, height);
        } else {
          paintBackdrop(ctx, width, height, live.background);
        }
        bgTex = canvasTexture(c);
      }
      const mode: Mode = liveMode === "overlay" ? "overlay" : "scene";

      rig.recording = true;
      const prevRatio = renderer.getPixelRatio();
      const prevSize = renderer.getSize(new THREE.Vector2());
      renderer.setPixelRatio(1);
      renderer.setSize(width, height, false);
      try {
        return await recordCanvas({
          canvas: renderer.domElement,
          durationSec: opts.durationSec ?? preset.duration,
          fps: opts.fps ?? 30,
          loop: preset.loop,
          size,
          format: opts.format,
          baseName: `${opts.baseName ?? "mockup"}-${motionId}`,
          onProgress: opts.onProgress,
          signal: opts.signal,
          renderFrame: (t) => {
            rig.applyPose(motionFrame(motionId, t, { hasLid: rig.lid.has }));
            rig.render({ aspect: width / height, mode, background: bgTex });
          },
        });
      } finally {
        renderer.setPixelRatio(prevRatio);
        renderer.setSize(prevSize.x, prevSize.y, false);
        bgTex?.dispose();
        rig.motionClock = 0;
        rig.recording = false;
      }
    },

    whenReady: async (timeoutMs = 15000) => {
      const start = performance.now();
      for (;;) {
        const rig = rigRef.current;
        if (
          rig &&
          rig.rendered &&
          rig.dieline === liveRef.current.dieline &&
          rig.set?.preset.id === getScene(liveRef.current.scene).id &&
          artworkPendingRef.current === 0
        ) {
          // One more frame so the latest pose and texture are on screen.
          await new Promise((r) => setTimeout(r, 50));
          return;
        }
        if (performance.now() - start > timeoutMs) throw new Error("The 3D view did not get ready in time.");
        await new Promise((r) => setTimeout(r, 30));
      }
    },
  }));

  const mode = modeOf(props);
  const preset = getScene(props.scene);
  const style: React.CSSProperties =
    mode === "transparent"
      ? {
          backgroundImage: CHECKER_CSS,
          backgroundSize: "18px 18px",
          backgroundPosition: "0 0,0 9px,9px -9px,-9px 0px",
        }
      : mode === "overlay" && props.background
        ? { background: backdropCss(props.background) }
        : { background: `linear-gradient(180deg, ${preset.backdrop.top}, ${preset.backdrop.bottom})` };

  return (
    <div
      ref={containerRef}
      className={`touch-none select-none ${props.className ?? ""}`}
      style={style}
      aria-label="3D packaging mockup preview"
      role="img"
    />
  );
});

export default Scene3D;
