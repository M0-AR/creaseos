"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import * as THREE from "three";
import { foldMatrices, transformPoint } from "@/lib/engine/fold";
import type { Dieline, Panel } from "@/lib/engine/types";
import { backdropCss, paintBackdrop, type Background } from "@/lib/client/backdrops";

export type SceneMaterial = "auto" | "kraft" | "white" | "lilac";

export interface Scene3DProps {
  dieline: Dieline;
  background: Background;
  backgroundImage?: HTMLImageElement | null;
  material: SceneMaterial;
  exposure: number;
  shadow: number;
  rotationY: number;
  tiltX: number;
  zoom: number;
  turntable: boolean;
  onOrbit?: (deltaAzimuth: number, deltaElevation: number) => void;
  onZoom?: (delta: number) => void;
  className?: string;
}

export interface Scene3DHandle {
  capture: (size?: number) => string | null;
}

const FOV = 30;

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

interface Rig {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  floor: THREE.Mesh;
  floorMat: THREE.ShadowMaterial;
  radius: number;
  target: THREE.Vector3;
  spin: number;
  spinLast: number;
  width: number;
  height: number;
  render: (aspectOverride?: number) => void;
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

const Scene3D = forwardRef<Scene3DHandle, Scene3DProps>(function Scene3D(props, ref) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<Rig | null>(null);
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
    renderer.domElement.style.touchAction = "none";
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = liveRef.current.exposure;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();

    // Folded bounds in engine coordinates (z-up) at t = 1.
    const matrices = foldMatrices(dieline, 1);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of dieline.panels) {
      const m = matrices.get(p.id);
      if (!m) continue;
      for (const [x, y] of p.polygon) {
        const [tx, ty, tz] = transformPoint(m, x, y, p.lift);
        minX = Math.min(minX, tx);
        maxX = Math.max(maxX, tx);
        minY = Math.min(minY, ty);
        maxY = Math.max(maxY, ty);
        minZ = Math.min(minZ, tz);
        maxZ = Math.max(maxZ, tz);
      }
    }
    if (!Number.isFinite(minX)) {
      minX = minY = minZ = 0;
      maxX = maxY = maxZ = dieline.dims.H || 50;
    }
    const dx = maxX - minX;
    const dy = maxY - minY;
    const dz = maxZ - minZ;
    const radius = Math.max(20, Math.hypot(dx, dy, dz) / 2);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;

    const camera = new THREE.PerspectiveCamera(FOV, 1, radius * 0.05, radius * 80);
    const target = new THREE.Vector3(0, Math.max(dy * 0.42, radius * 0.14), 0);

    scene.add(new THREE.HemisphereLight(0xffffff, 0xb8b0d6, 1.25));
    const key = new THREE.DirectionalLight(0xffffff, 2.7);
    key.position.set(radius * 1.6, radius * 3.4, radius * 2.0);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -radius * 1.9;
    key.shadow.camera.right = radius * 1.9;
    key.shadow.camera.top = radius * 1.9;
    key.shadow.camera.bottom = -radius * 1.9;
    key.shadow.camera.near = radius * 0.1;
    key.shadow.camera.far = radius * 9;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = radius * 0.008;
    key.target.position.set(0, radius * 0.3, 0);
    scene.add(key, key.target);
    const fill = new THREE.DirectionalLight(0xdcd4ff, 0.75);
    fill.position.set(-radius * 2.2, radius * 1.2, radius * 1.4);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffffff, 0.8);
    rim.position.set(-radius * 0.6, radius * 1.8, -radius * 2.2);
    scene.add(rim);

    const floorMat = new THREE.ShadowMaterial({ opacity: 0.4 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(radius * 20, radius * 20), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    scene.add(floor);

    // Engine space is z-up; three.js is y-up. Local (x, y, z) → world (x, z, -y).
    const inner = new THREE.Group();
    inner.rotation.x = -Math.PI / 2;
    const pivot = new THREE.Group();
    pivot.position.set(-cx, -minZ, cy);
    pivot.add(inner);
    scene.add(pivot);

    for (const p of dieline.panels) {
      const shape = new THREE.Shape(p.polygon.map(([x, y]) => new THREE.Vector2(x, y)));
      const geometry = new THREE.ShapeGeometry(shape);
      geometry.translate(0, 0, p.lift);
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(panelColor(dieline, p, material)),
        roughness: dieline.board.kind === "corrugated" ? 0.94 : 0.78,
        metalness: 0,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      const m = matrices.get(p.id);
      if (m) mesh.matrix.fromArray(m);
      mesh.matrixWorldNeedsUpdate = true;
      inner.add(mesh);
    }

    const rig: Rig = {
      renderer,
      scene,
      camera,
      floor,
      floorMat,
      radius,
      target,
      spin: 0,
      spinLast: 0,
      width: 1,
      height: 1,
      render: (aspectOverride?: number) => {
        const live = liveRef.current;
        renderer.toneMappingExposure = live.exposure;
        floor.visible = live.shadow > 0.005;
        floorMat.opacity = live.shadow * 0.55;

        const az = (live.rotationY * Math.PI) / 180 + rig.spin;
        const el = (Math.min(80, Math.max(-10, live.tiltX)) * Math.PI) / 180;
        const zoom = Math.min(3, Math.max(0.5, live.zoom));
        const base = (radius / Math.sin((FOV * Math.PI) / 360)) * 1.06;
        const dist = base / zoom;
        camera.position.set(
          Math.sin(az) * Math.cos(el) * dist,
          target.y + Math.sin(el) * dist,
          Math.cos(az) * Math.cos(el) * dist,
        );
        camera.lookAt(target);
        const aspect = aspectOverride ?? rig.width / Math.max(1, rig.height);
        if (camera.aspect !== aspect) {
          camera.aspect = aspect;
          camera.updateProjectionMatrix();
        }
        renderer.render(scene, camera);
      },
    };
    rigRef.current = rig;

    const resize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      rig.width = w;
      rig.height = h;
      renderer.setSize(w, h, false);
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
      if (liveRef.current.turntable) {
        rig.spin += dt * 0.55;
      } else if (rig.spin !== 0) {
        rig.spin = 0;
      }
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
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = (mesh as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat?.dispose();
      });
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [props.dieline, props.material]);

  useImperativeHandle(ref, () => ({
    capture: (size = 1200) => {
      const rig = rigRef.current;
      if (!rig) return null;
      const { renderer, camera } = rig;
      const prevRatio = renderer.getPixelRatio();
      const prevSize = renderer.getSize(new THREE.Vector2());
      const prevAspect = camera.aspect;

      renderer.setPixelRatio(1);
      renderer.setSize(size, size, false);
      camera.aspect = 1;
      camera.updateProjectionMatrix();
      rig.render(1);

      const out = document.createElement("canvas");
      out.width = size;
      out.height = size;
      const ctx = out.getContext("2d");
      if (!ctx) return null;
      const live = liveRef.current;
      if (live.background.kind === "image") {
        if (live.backgroundImage) drawCover(ctx, live.backgroundImage, size, size);
      } else {
        paintBackdrop(ctx, size, size, live.background);
      }
      ctx.drawImage(renderer.domElement, 0, 0, size, size);

      renderer.setPixelRatio(prevRatio);
      renderer.setSize(prevSize.x, prevSize.y, false);
      camera.aspect = prevAspect;
      camera.updateProjectionMatrix();
      rig.render();
      return out.toDataURL("image/png");
    },
  }));

  const bg = props.background;
  const style: React.CSSProperties =
    bg.kind === "none"
      ? {
          backgroundImage:
            "linear-gradient(45deg,#f0edf8 25%,transparent 25%),linear-gradient(-45deg,#f0edf8 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#f0edf8 75%),linear-gradient(-45deg,transparent 75%,#f0edf8 75%)",
          backgroundSize: "18px 18px",
          backgroundPosition: "0 0,0 9px,9px -9px,-9px 0px",
        }
      : { background: backdropCss(bg) };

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
