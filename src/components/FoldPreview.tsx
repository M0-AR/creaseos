"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { panelShape } from "@/lib/client/panelShape";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildContainerObject, containerBounds, updateContainerObject } from "@/lib/client/containerMesh";
import { foldMatrices, foldedBounds, type Bounds3 } from "@/lib/engine/fold";
import type { Dieline, Panel } from "@/lib/engine/types";

interface PreviewState {
  apply: (t: number) => void;
  dispose: () => void;
}

function panelColor(dieline: Dieline, panel: Panel): string {
  if (dieline.board.kind === "corrugated") {
    return dieline.board.id.includes("kraft") ? "#d9ba8c" : "#ece4d2";
  }
  const tints: Partial<Record<Panel["role"], string>> = {
    bottom: "#ddd2fb",
    lid: "#e9e1ff",
    tuck: "#f4edff",
    glue: "#d9cdf8",
  };
  return tints[panel.role] ?? "#e6ddff";
}

interface FoldPreviewProps {
  dieline: Dieline;
  t: number;
  className?: string;
}

export default function FoldPreview({ dieline, t, className }: FoldPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<PreviewState | null>(null);
  const tRef = useRef(t);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      const msg = document.createElement("p");
      msg.className =
        "grid h-full w-full place-items-center p-6 text-center text-sm text-muted";
      msg.textContent =
        "The 3D preview needs WebGL, which is unavailable in this browser. The 2D dieline and exports still work.";
      container.replaceChildren(msg);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 1, 20000);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;

    const { bbox, dims } = dieline;
    // Labels and wraps: the container body stands behind the flat label, so frame both (flat) or the body (wrapped).
    const wrap = dieline.container ? { flat: containerBounds(dieline, 0), done: containerBounds(dieline, 1) } : null;
    const centre = (b: Bounds3) => new THREE.Vector3((b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2, -(b.min[1] + b.max[1]) / 2);
    const cx = (bbox.minX + bbox.maxX) / 2;
    const cy = (bbox.minY + bbox.maxY) / 2;
    const size = wrap
      ? Math.max(wrap.flat.max[0] - wrap.flat.min[0], wrap.flat.max[1] - wrap.flat.min[1], (wrap.done.max[2] - wrap.done.min[2]) * 1.3, 60)
      : Math.max(bbox.width, bbox.height, dims.H * 1.5, 60);

    const target = wrap ? centre(wrap.flat) : new THREE.Vector3(cx, dims.H * 0.25, -cy);
    controls.target.copy(target);
    const dist = size * 1.9;
    camera.near = size / 100;
    camera.far = size * 40;
    camera.position.set(cx + dist * 0.46, target.y + dist * 0.58, -cy + dist * 0.62);
    camera.updateProjectionMatrix();
    controls.minDistance = size * 0.25;
    controls.maxDistance = size * 6;

    scene.add(new THREE.HemisphereLight(0xffffff, 0xb9b1dc, 1.6));
    const key = new THREE.DirectionalLight(0xffffff, 2.1);
    key.position.set(size * 0.8, size * 1.6, size * 1.1);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 0.7);
    fill.position.set(-size, size * 0.6, -size);
    scene.add(fill);

    let envMap: THREE.Texture | null = null;
    if (wrap) {
      // metal and glass need something to reflect
      const pmrem = new THREE.PMREMGenerator(renderer);
      envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
      scene.environment = envMap;
      scene.environmentIntensity = 0.55;
    }

    const grid = new THREE.GridHelper(size * 3.2, 24, 0xcfc6ee, 0xe9e4f8);
    grid.position.set(wrap ? target.x : cx, -0.6, wrap ? target.z : -cy);
    scene.add(grid);

    // Engine space is z-up; three.js is y-up. Rotate the whole blank group so
    // engine (x, y, z) maps to three (x, z, -y).
    const group = new THREE.Group();
    group.rotation.x = -Math.PI / 2;

    const meshes: { id: string; mesh: THREE.Mesh }[] = [];
    const containerObj = wrap
      ? buildContainerObject(dieline, { t: tRef.current, panelColor: (p) => panelColor(dieline, p), outline: true })
      : null;
    if (containerObj) group.add(containerObj);
    for (const p of containerObj ? [] : dieline.panels) {
      const shape = panelShape(p);
      const geometry = new THREE.ShapeGeometry(shape);
      geometry.translate(0, 0, p.lift);

      const material = new THREE.MeshStandardMaterial({
        color: panelColor(dieline, p),
        roughness: 0.86,
        metalness: 0,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.matrixAutoUpdate = false;

      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(geometry, 20),
        new THREE.LineBasicMaterial({
          color: 0x4c1d95,
          transparent: true,
          opacity: 0.42,
        }),
      );
      mesh.add(edges);
      group.add(mesh);
      meshes.push({ id: p.id, mesh });
    }
    scene.add(group);

    // Aim at the flat blank when flat and at the folded pack when folded: a pack that folds up around a panel near
    // the blank's edge (crash-lock and gable cartons) would otherwise end up at the edge of the frame. The camera
    // moves by the same offset, so an orbit the user chose is kept.
    const fb = wrap ? wrap.done : foldedBounds(dieline, 1);
    const foldedTarget = new THREE.Vector3(
      (fb.min[0] + fb.max[0]) / 2,
      (fb.min[2] + fb.max[2]) / 2,
      -(fb.min[1] + fb.max[1]) / 2,
    );
    const flatTarget = target.clone();
    const aim = (k: number) => {
      const next = flatTarget.clone().lerp(foldedTarget, k);
      const delta = next.sub(controls.target);
      controls.target.add(delta);
      camera.position.add(delta);
    };

    const apply = (value: number) => {
      const clamped = Math.min(1, Math.max(0, value));
      aim(clamped);
      if (containerObj) {
        updateContainerObject(containerObj, clamped);
        return;
      }
      const matrices = foldMatrices(dieline, clamped);
      for (const { id, mesh } of meshes) {
        const m = matrices.get(id);
        if (!m) continue;
        mesh.matrix.fromArray(m);
        mesh.matrixWorldNeedsUpdate = true;
      }
    };
    apply(tRef.current);

    const resize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);

    let raf = 0;
    let disposed = false;
    const tick = () => {
      if (disposed) return;
      raf = requestAnimationFrame(tick);
      controls.update();
      renderer.render(scene, camera);
    };
    tick();

    const state: PreviewState = {
      apply,
      dispose: () => {
        disposed = true;
        cancelAnimationFrame(raf);
        observer.disconnect();
        controls.dispose();
        envMap?.dispose();
        scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
          if (Array.isArray(material)) material.forEach((m) => m.dispose());
          else material?.dispose();
        });
        renderer.dispose();
      },
    };
    stateRef.current = state;

    return () => {
      state.dispose();
      if (stateRef.current === state) stateRef.current = null;
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [dieline]);

  useEffect(() => {
    tRef.current = t;
    stateRef.current?.apply(t);
  }, [t, dieline]);

  return <div ref={containerRef} className={className} aria-label="3D fold preview" />;
}

export function FoldViewer({
  dieline,
  className,
}: {
  dieline: Dieline;
  className?: string;
}) {
  const [t, setT] = useState(1);
  return (
    <div className={className}>
      <div className="relative h-[360px] overflow-hidden rounded-xl border border-line bg-[radial-gradient(120%_120%_at_50%_0%,#ffffff_0%,#f3efff_70%,#ebe4ff_100%)] sm:h-[440px]">
        <FoldPreview dieline={dieline} t={t} className="h-full w-full" />
        <div className="absolute right-3 top-3 flex gap-0.5 rounded-full border border-line bg-white/90 p-0.5 text-xs shadow-sm">
          <button
            type="button"
            onClick={() => setT(0)}
            aria-pressed={t === 0}
            className={`rounded-full px-2.5 py-1 transition ${
              t === 0 ? "bg-brand text-white" : "text-muted hover:text-ink"
            }`}
          >
            Flat
          </button>
          <button
            type="button"
            onClick={() => setT(1)}
            aria-pressed={t === 1}
            className={`rounded-full px-2.5 py-1 transition ${
              t === 1 ? "bg-brand text-white" : "text-muted hover:text-ink"
            }`}
          >
            Folded
          </button>
        </div>
        <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-white/80 px-2.5 py-1 text-[11px] text-muted backdrop-blur">
          Drag to orbit · scroll to zoom
        </span>
      </div>
      <label className="mt-3 flex items-center gap-3 text-xs font-medium text-muted">
        Fold
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={t}
          onChange={(e) => setT(Number(e.target.value))}
          className="flex-1 accent-brand"
          aria-label="Fold progress"
        />
        <span className="w-9 text-right tabular-nums">{Math.round(t * 100)}%</span>
      </label>
    </div>
  );
}
