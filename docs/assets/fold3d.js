// Real 3D folding of engine-generated dielines using Three.js (MIT).
// Geometry comes from docs/assets/data.json sampleDielines produced by the app's engine.

let THREE = null;

export async function loadThree() {
  if (!THREE) THREE = await import("./vendor/three.module.js");
  return THREE;
}

function centroid(poly) {
  let x = 0;
  let y = 0;
  for (const p of poly) {
    x += p[0];
    y += p[1];
  }
  return [x / poly.length, y / poly.length];
}

function flatPoint(p) {
  return new THREE.Vector3(p[0], 0, p[1]);
}

export function createFoldScene(canvas, sample, options = {}) {
  const reducedMotion = options.reducedMotion === true;
  const interactive = options.interactive !== false;
  const autoRotate = options.autoRotate !== false && !reducedMotion;
  const palette = options.palette || {
    bottom: 0xe9e2ff,
    wall: 0xc7b6ff,
    lid: 0xa78bfa,
    tuck: 0x7c3aed,
    dust: 0xddd3ff,
    glue: 0xf1ecff,
  };

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 1, 20000);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8b7bb8, 1.15));
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(1.2, 2.2, 1.4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xc4b5fd, 0.7);
  rim.position.set(-1.5, 1.2, -1.2);
  scene.add(rim);

  const group = new THREE.Group();
  scene.add(group);

  const panels = sample.panels;
  const byId = new Map(panels.map((p) => [p.id, p]));
  const centroids = new Map(panels.map((p) => [p.id, centroid(p.polygon)]));
  const order = [];
  const visit = (p) => {
    order.push(p);
    for (const c of panels) if (c.parent === p.id) visit(c);
  };
  for (const r of sample.roots || []) {
    const p = byId.get(r.panelId);
    if (p) visit(p);
  }
  for (const p of panels) if (!order.includes(p)) order.push(p);

  const initialPanelFactor = options.initialPanelFactor ?? 1;
  const targets = new Map(panels.map((p) => [p.id, initialPanelFactor]));
  const current = new Map(panels.map((p) => [p.id, initialPanelFactor]));
  let targetFactor = 1;
  let currentFactor = 1;
  let paused = false;
  let visible = true;
  let disposed = false;
  let raf = 0;
  let theta = options.theta ?? 0.72;
  let phi = options.phi ?? 1.02;
  let distance = 0;
  let center = new THREE.Vector3();
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let lastInteraction = 0;
  let needsRender = true;

  function computeTransforms(factor, panelFactors) {
    const transforms = new Map();
    const rootMatrix = new THREE.Matrix4();
    for (const p of order) {
      if (!p.parent || !transforms.has(p.parent)) {
        transforms.set(p.id, rootMatrix.clone());
        continue;
      }
      const parent = transforms.get(p.parent);
      const hinge = p.hinge;
      if (!hinge) {
        transforms.set(p.id, parent.clone());
        continue;
      }
      const A = flatPoint(hinge[0]).applyMatrix4(parent);
      const B = flatPoint(hinge[1]).applyMatrix4(parent);
      const c = centroids.get(p.id);
      const C = flatPoint(c).applyMatrix4(parent);
      const axis = B.clone().sub(A);
      if (axis.lengthSq() < 1e-9) {
        transforms.set(p.id, parent.clone());
        continue;
      }
      axis.normalize();
      const v = C.clone().sub(A);
      const upAxis = new THREE.Vector3().setFromMatrixColumn(parent, 1);
      const side = new THREE.Vector3().crossVectors(axis, v).dot(upAxis);
      const sign = side >= 0 ? 1 : -1;
      const f = panelFactors.get(p.id) ?? 1;
      const angle = sign * THREE.MathUtils.degToRad(p.foldDeg || 0) * f * factor;
      const rot = new THREE.Matrix4().makeRotationAxis(axis, angle);
      const tA = new THREE.Matrix4().makeTranslation(A.x, A.y, A.z);
      const tB = new THREE.Matrix4().makeTranslation(-A.x, -A.y, -A.z);
      const m = new THREE.Matrix4().multiplyMatrices(tA, rot).multiply(tB).multiply(parent);
      transforms.set(p.id, m);
    }
    return transforms;
  }

  function buildMesh() {
    while (group.children.length) {
      const child = group.children.pop();
      child.geometry?.dispose();
      child.material?.dispose();
    }
    const transforms = computeTransforms(currentFactor, current);
    const box = new THREE.Box3();
    for (const p of panels) {
      const m = transforms.get(p.id);
      const pts = p.polygon.map((pt) => flatPoint(pt).applyMatrix4(m));
      for (const pt of pts) box.expandByPoint(pt);
      const contour = p.polygon.map((pt) => new THREE.Vector2(pt[0], pt[1]));
      let faces = [];
      try {
        faces = THREE.ShapeUtils.triangulateShape(contour, []);
      } catch {
        faces = [];
      }
      if (!faces.length) {
        for (let i = 1; i < pts.length - 1; i++) faces.push([0, i, i + 1]);
      }
      const positions = new Float32Array(faces.length * 9);
      let k = 0;
      for (const f of faces) {
        for (const idx of f) {
          const pt = pts[idx];
          positions[k++] = pt.x;
          positions[k++] = pt.y;
          positions[k++] = pt.z;
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      geo.computeVertexNormals();
      const color = palette[p.role] ?? palette.wall;
      const mat = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.62,
        metalness: 0.04,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.97,
      });
      const mesh = new THREE.Mesh(geo, mat);
      group.add(mesh);

      const edgePositions = new Float32Array(pts.length * 6);
      let e = 0;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        edgePositions[e++] = a.x;
        edgePositions[e++] = a.y;
        edgePositions[e++] = a.z;
        edgePositions[e++] = b.x;
        edgePositions[e++] = b.y;
        edgePositions[e++] = b.z;
      }
      const edgeGeo = new THREE.BufferGeometry();
      edgeGeo.setAttribute("position", new THREE.BufferAttribute(edgePositions, 3));
      const edgeMat = new THREE.LineBasicMaterial({ color: 0x3b1d7a, transparent: true, opacity: 0.55 });
      group.add(new THREE.LineSegments(edgeGeo, edgeMat));
    }
    if (!box.isEmpty()) {
      box.getCenter(center);
      const size = box.getSize(new THREE.Vector3());
      const radius = Math.max(size.length() * 0.5, 1);
      const fov = THREE.MathUtils.degToRad(camera.fov);
      distance = (radius / Math.sin(fov / 2)) * (options.zoom ?? 1.12);
    }
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, options.maxDpr ?? 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    needsRender = true;
  }

  function placeCamera() {
    const sinPhi = Math.sin(phi);
    camera.position.set(
      center.x + distance * sinPhi * Math.sin(theta),
      center.y + distance * Math.cos(phi),
      center.z + distance * sinPhi * Math.cos(theta),
    );
    camera.lookAt(center);
  }

  function renderFrame() {
    if (disposed) return;
    let changed = needsRender;
    needsRender = false;
    const ease = reducedMotion ? 1 : 0.14;
    if (Math.abs(currentFactor - targetFactor) > 0.0005) {
      currentFactor += (targetFactor - currentFactor) * ease;
      changed = true;
    } else if (currentFactor !== targetFactor) {
      currentFactor = targetFactor;
      changed = true;
    }
    for (const p of panels) {
      const t = targets.get(p.id) ?? 0;
      const c = current.get(p.id) ?? 0;
      if (Math.abs(c - t) > 0.0005) {
        current.set(p.id, c + (t - c) * ease);
        changed = true;
      } else if (c !== t) {
        current.set(p.id, t);
        changed = true;
      }
    }
    if (autoRotate && !dragging && performance.now() - lastInteraction > 1800) {
      theta += 0.0035;
      changed = true;
    }
    if (changed) {
      buildMesh();
      placeCamera();
      renderer.render(scene, camera);
    }
  }

  function loop() {
    if (disposed) return;
    raf = requestAnimationFrame(loop);
    if (paused || !visible || document.hidden) return;
    renderFrame();
  }

  function onPointerDown(e) {
    if (!interactive) return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    lastInteraction = performance.now();
    canvas.setPointerCapture?.(e.pointerId);
  }
  function onPointerMove(e) {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    theta -= dx * 0.008;
    phi = Math.min(Math.PI - 0.25, Math.max(0.25, phi - dy * 0.006));
    lastInteraction = performance.now();
    needsRender = true;
  }
  function onPointerUp(e) {
    dragging = false;
    canvas.releasePointerCapture?.(e.pointerId);
  }
  function onWheel(e) {
    if (!interactive) return;
    e.preventDefault();
    distance = Math.max(distance * 0.55, distance * (1 + Math.sign(e.deltaY) * 0.08));
    needsRender = true;
  }

  if (interactive) {
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });
  }

  const ro = new ResizeObserver(() => {
    resize();
    renderFrame();
  });
  ro.observe(canvas);
  const io = new IntersectionObserver(
    (entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      if (visible) needsRender = true;
    },
    { threshold: 0.05 },
  );
  io.observe(canvas);
  const onVisibility = () => {
    if (!document.hidden) needsRender = true;
  };
  document.addEventListener("visibilitychange", onVisibility);

  resize();
  buildMesh();
  placeCamera();
  renderer.render(scene, camera);
  loop();

  return {
    setFoldFactor(value) {
      targetFactor = value;
      if (reducedMotion) currentFactor = value;
      needsRender = true;
    },
    setPanelFactor(id, value) {
      targets.set(id, value);
      if (reducedMotion) current.set(id, value);
      needsRender = true;
    },
    resetPanels() {
      for (const p of panels) {
        targets.set(p.id, initialPanelFactor);
        if (reducedMotion) current.set(p.id, initialPanelFactor);
      }
      needsRender = true;
    },
    setPaused(value) {
      paused = value;
      if (!paused) needsRender = true;
    },
    setAutoRotate(value) {
      if (value) lastInteraction = 0;
      else lastInteraction = performance.now() + 1e12;
    },
    renderNow() {
      needsRender = true;
      renderFrame();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      if (interactive) {
        canvas.removeEventListener("pointerdown", onPointerDown);
        canvas.removeEventListener("pointermove", onPointerMove);
        canvas.removeEventListener("pointerup", onPointerUp);
        canvas.removeEventListener("pointercancel", onPointerUp);
        canvas.removeEventListener("wheel", onWheel);
      }
      while (group.children.length) {
        const child = group.children.pop();
        child.geometry?.dispose();
        child.material?.dispose();
      }
      renderer.dispose();
    },
  };
}
