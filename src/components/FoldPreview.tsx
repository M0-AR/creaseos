"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { foldMatrices } from "@/lib/engine/fold";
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
    const cx = (bbox.minX + bbox.maxX) / 2;
    const cy = (bbox.minY + bbox.maxY) / 2;
    const size = Math.max(bbox.width, bbox.height, dims.H * 1.5, 60);

    const target = new THREE.Vector3(cx, dims.H * 0.25, -cy);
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

    const grid = new THREE.GridHelper(size * 3.2, 24, 0xcfc6ee, 0xe9e4f8);
    grid.position.set(cx, -0.6, -cy);
    scene.add(grid);

    // Engine space is z-up; three.js is y-up. Rotate the whole blank group so
    // engine (x, y, z) maps to three (x, z, -y).
    const group = new THREE.Group();
    group.rotation.x = -Math.PI / 2;

    const meshes: { id: string; mesh: THREE.Mesh }[] = [];
    for (const p of dieline.panels) {
      const shape = new THREE.Shape(p.polygon.map(([x, y]) => new THREE.Vector2(x, y)));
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

    const apply = (value: number) => {
      const clamped = Math.min(1, Math.max(0, value));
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
