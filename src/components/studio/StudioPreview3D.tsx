"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { panelShape } from "@/lib/client/panelShape";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildContainerObject, containerBounds, containerLabelMaterials, updateContainerObject } from "@/lib/client/containerMesh";
import { foldMatrices, foldedBounds } from "@/lib/engine/fold";
import type { Dieline } from "@/lib/engine/types";
import type { ArtworkLayer } from "@/lib/tools/layers";
import { rasterizeSvg } from "@/lib/client/dom";
import { buildPrintSvg } from "@/lib/client/printSvg";

interface SceneState {
  apply: (t: number) => void;
  materials: THREE.MeshStandardMaterial[];
  maxAnisotropy: number;
  texture: THREE.Texture | null;
  dispose: () => void;
}

interface StudioPreview3DProps {
  dieline: Dieline;
  layers: ArtworkLayer[];
  boardColor: string;
  fold: number;
  spin: boolean;
  className?: string;
}

export default function StudioPreview3D({ dieline, layers, boardColor, fold, spin, className }: StudioPreview3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<SceneState | null>(null);
  const foldRef = useRef(fold);
  const spinRef = useRef(spin);
  useEffect(() => {
    foldRef.current = fold;
    spinRef.current = spin;
  }, [fold, spin]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      const msg = document.createElement("p");
      msg.className = "grid h-full w-full place-items-center p-6 text-center text-sm text-muted";
      msg.textContent =
        "The 3D preview needs WebGL, which is unavailable in this browser. The 2D proof and exports still work.";
      container.replaceChildren(msg);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 1, 20000);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.autoRotateSpeed = 1.6;

    const { bbox, dims } = dieline;
    // Labels and wraps (dieline.container) are not folded: the label wraps round a container body, built unmirrored
    // because the label's printed side already ends up outside.
    const isContainer = !!dieline.container;
    const wrapped = isContainer ? containerBounds(dieline, 1) : null;
    const size = wrapped
      ? Math.max(bbox.width * 0.6, bbox.height * 0.8, (wrapped.max[2] - wrapped.min[2]) * 1.25, 60)
      : Math.max(bbox.width, bbox.height, dims.H * 1.5, 60);
    // Orbit around the centre of the geometry as it is now (flat blank or folded pack).
    // The model is shown mirrored in engine y (see the group below), so engine (x, y, z) maps to three (x, z, y);
    // a container is not mirrored, so there engine y maps to three −z.
    const centreAt = (t: number) => {
      const b = isContainer ? containerBounds(dieline, t) : foldedBounds(dieline, t);
      return new THREE.Vector3(
        (b.min[0] + b.max[0]) / 2,
        (b.min[2] + b.max[2]) / 2,
        ((isContainer ? -1 : 1) * (b.min[1] + b.max[1])) / 2,
      );
    };
    const target = centreAt(foldRef.current);
    controls.target.copy(target);
    const dist = size * 1.7;
    camera.near = size / 100;
    camera.far = size * 40;
    camera.position.set(target.x + dist * 0.42, target.y + dist * 0.55, target.z + dist * 0.66);
    camera.updateProjectionMatrix();
    controls.minDistance = size * 0.25;
    controls.maxDistance = size * 6;

    scene.add(new THREE.HemisphereLight(0xffffff, 0xbdb6d8, 1.25));
    const key = new THREE.DirectionalLight(0xffffff, 1.55);
    key.position.set(size * 0.8, size * 1.6, size * 1.1);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 0.45);
    fill.position.set(-size, size * 0.6, -size);
    scene.add(fill);
    let envMap: THREE.Texture | null = null;
    if (isContainer) {
      // metal and glass need something to reflect
      const pmrem = new THREE.PMREMGenerator(renderer);
      envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
      scene.environment = envMap;
      scene.environmentIntensity = 0.5;
    }

    // Engine space is z-up; three.js is y-up. Map engine (x, y, z) → three (x, z, -y).
    // The artwork is drawn on the side of the blank seen in the 2D proof, but the engine folds panels towards
    // that side, which would put the print inside the pack and show it mirrored from outside. Showing the
    // mirror image of the folded pack (engine y → -y) puts the printed side outside, reading the right way.
    const group = new THREE.Group();
    group.rotation.x = -Math.PI / 2;
    group.scale.y = -1;

    const materials: THREE.MeshStandardMaterial[] = [];
    const meshes: { id: string; mesh: THREE.Mesh }[] = [];
    let containerObj: THREE.Group | null = null;
    if (isContainer) {
      const upright = new THREE.Group();
      upright.rotation.x = -Math.PI / 2;
      containerObj = buildContainerObject(dieline, { t: foldRef.current, boardColor });
      upright.add(containerObj);
      scene.add(upright);
      materials.push(...containerLabelMaterials(containerObj));
    }
    for (const p of isContainer ? [] : dieline.panels) {
      const shape = panelShape(p);
      const geometry = new THREE.ShapeGeometry(shape);
      geometry.translate(0, 0, p.lift);
      const material = new THREE.MeshStandardMaterial({
        color: new THREE.Color(boardColor),
        roughness: 0.9,
        metalness: 0,
        side: THREE.DoubleSide,
      });
      materials.push(material);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
      meshes.push({ id: p.id, mesh });
    }
    scene.add(group);

    const apply = (value: number) => {
      const clamped = Math.min(1, Math.max(0, value));
      if (containerObj) updateContainerObject(containerObj, clamped);
      const matrices = foldMatrices(dieline, clamped);
      for (const { id, mesh } of meshes) {
        const m = matrices.get(id);
        if (!m) continue;
        mesh.matrix.fromArray(m);
        mesh.matrixWorldNeedsUpdate = true;
      }
      // Keep the pack centred while it folds: move the orbit target and camera together.
      const shift = centreAt(clamped).sub(controls.target);
      controls.target.add(shift);
      camera.position.add(shift);
    };
    apply(foldRef.current);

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
    let last = performance.now();
    const tick = (now: number) => {
      if (disposed) return;
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      controls.autoRotate = spinRef.current;
      controls.update(dt);
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    const state: SceneState = {
      apply,
      materials,
      maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
      texture: null,
      dispose: () => {
        disposed = true;
        cancelAnimationFrame(raf);
        observer.disconnect();
        controls.dispose();
        state.texture?.dispose();
        envMap?.dispose();
        scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat?.dispose();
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
  }, [dieline, boardColor]);

  useEffect(() => {
    stateRef.current?.apply(fold);
  }, [fold, dieline]);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const state = stateRef.current;
      if (!state || cancelled) return;
      try {
        const built = buildPrintSvg({
          dieline,
          layers,
          showDieline: false,
          background: boardColor,
          marginMm: 0,
        });
        const { bbox } = dieline;
        const scale = Math.min(2600 / Math.max(bbox.width, bbox.height), 12);
        const pxW = Math.max(32, Math.round(bbox.width * scale));
        const pxH = Math.max(32, Math.round(bbox.height * scale));
        const dataUrl = await rasterizeSvg(built.svg, pxW, pxH);
        if (cancelled || stateRef.current !== state) return;
        const tex = await new THREE.TextureLoader().loadAsync(dataUrl);
        if (cancelled || stateRef.current !== state) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.repeat.set(1 / bbox.width, 1 / bbox.height);
        tex.offset.set(-bbox.minX / bbox.width, -bbox.minY / bbox.height);
        tex.anisotropy = Math.min(8, state.maxAnisotropy);
        tex.needsUpdate = true;
        const previous = state.texture;
        state.texture = tex;
        for (const mat of state.materials) {
          mat.map = tex;
          mat.color.set(0xffffff);
          mat.needsUpdate = true;
        }
        previous?.dispose();
      } catch {
        /* keep the plain board tint if the artwork texture cannot be built */
      }
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [dieline, layers, boardColor]);

  return <div ref={containerRef} className={className} aria-label="3D artwork preview" />;
}
