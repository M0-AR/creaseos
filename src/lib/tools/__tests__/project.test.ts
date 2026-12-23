import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getBoard } from "../../engine/boards";
import { STRUCTURES } from "../../engine/structures";
import { defaultHandoff } from "../handoff";
import { newBarcodeLayer, newQrLayer, newRectLayer, newTextLayer } from "../layers";
import {
  APPROVAL_STATUSES,
  PROJECT_SCHEMA,
  TEAM_KEY,
  approvalLabel,
  createProject,
  decodeShare,
  deleteProject,
  deleteRevision,
  duplicateProject,
  encodeShare,
  exportProject,
  getProject,
  importProject,
  listProjects,
  listTeam,
  renameProject,
  resetProjectStore,
  restoreRevision,
  sanitizeDims,
  sanitizeLayer,
  saveProject,
  saveTeam,
  setApproval,
  shareLink,
  snapshotRevision,
  type StudioProject,
} from "../project";

const T0 = new Date("2026-01-01T10:00:00.000Z");

function at(iso: string) {
  vi.setSystemTime(new Date(iso));
}

function sampleProject(overrides: Partial<StudioProject> = {}): StudioProject {
  return createProject({
    name: "Gift box",
    customer: "Acme",
    sku: "ACME-001",
    quantity: 500,
    layers: [
      newRectLayer({ panelId: null, fill: "#ff0000" }),
      newTextLayer({ text: "Acme" }),
      newBarcodeLayer("code128", "ACME-001"),
      newQrLayer("https://acme.test"),
    ],
    ...overrides,
  });
}

class MemoryStorage {
  private data = new Map<string, string>();
  get length() {
    return this.data.size;
  }
  clear() {
    this.data.clear();
  }
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  setItem(key: string, value: string) {
    this.data.set(key, String(value));
  }
}

beforeEach(() => {
  vi.stubGlobal("localStorage", new MemoryStorage());
  resetProjectStore();
  vi.useFakeTimers();
  vi.setSystemTime(T0);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("createProject", () => {
  it("fills defaults from the first structure and board", () => {
    const p = createProject();
    const first = STRUCTURES[0];
    expect(p.schema).toBe(PROJECT_SCHEMA);
    expect(p.version).toBe(1);
    expect(p.id).toMatch(/^prj-/);
    expect(p.name).toBe("Untitled project");
    expect(p.structureId).toBe(first.id);
    expect(p.dims).toEqual({ L: first.dims.L.default, W: first.dims.W.default, H: first.dims.H.default });
    expect(p.boardId).toBe(first.materials[0]);
    expect(p.layers).toEqual([]);
    expect(p.finishes).toEqual({
      process: "digital",
      laminate: "none",
      foil: "none",
      special: "none",
      insidePrint: false,
      notes: "",
    });
    expect(p.handoff).toEqual(defaultHandoff());
    expect(p.approval).toEqual({ status: "draft", by: "", note: "", at: null });
    expect(p.revisions).toEqual([]);
    expect(p.tags).toEqual([]);
    expect(p.thumbnail).toBeNull();
    expect(p.createdAt).toBe(T0.toISOString());
    expect(p.updatedAt).toBe(T0.toISOString());
  });

  it("accepts partial data and repairs invalid structures and dims", () => {
    const p = createProject({
      name: "  Mailer  ",
      structureId: "does-not-exist",
      dims: { L: -5, W: 200, H: Number.NaN },
      boardId: "nope",
    });
    const first = STRUCTURES[0];
    expect(p.name).toBe("Mailer");
    expect(p.structureId).toBe(first.id);
    expect(p.dims).toEqual({ L: 1, W: 200, H: first.dims.H.default });
    expect(p.boardId).toBe(getBoard("nope").id);
    expect(p.approval.status).toBe("draft");
  });

  it("generates unique ids", () => {
    const a = createProject();
    const b = createProject();
    expect(a.id).not.toBe(b.id);
  });
});

describe("project store", () => {
  it("saves, lists newest first, and stamps updatedAt", () => {
    const a = sampleProject({ name: "A" });
    at("2026-01-01T10:00:00.000Z");
    const savedA = saveProject(a);
    expect(savedA.updatedAt).toBe("2026-01-01T10:00:00.000Z");
    expect(getProject(savedA.id)?.name).toBe("A");

    at("2026-01-01T11:00:00.000Z");
    saveProject(sampleProject({ name: "B" }));
    expect(listProjects().map((p) => p.name)).toEqual(["B", "A"]);

    at("2026-01-01T12:00:00.000Z");
    const againA = saveProject({ ...savedA, name: "A2" });
    expect(againA.updatedAt).toBe("2026-01-01T12:00:00.000Z");
    expect(listProjects().map((p) => p.name)).toEqual(["A2", "B"]);
    expect(listProjects()).toHaveLength(2);
  });

  it("does not mutate the caller's object when saving", () => {
    const p = sampleProject();
    const saved = saveProject(p);
    saved.layers[0].x = 999;
    expect(getProject(p.id)?.layers[0].x).toBe(0);
  });

  it("deletes projects and reports misses", () => {
    const p = saveProject(sampleProject());
    expect(deleteProject("missing")).toBe(false);
    expect(deleteProject(p.id)).toBe(true);
    expect(getProject(p.id)).toBeNull();
    expect(listProjects()).toEqual([]);
  });

  it("resets everything through resetProjectStore", () => {
    saveProject(sampleProject());
    saveTeam([{ id: "t1", name: "Sam", role: "Design" }]);
    resetProjectStore();
    expect(listProjects()).toEqual([]);
    expect(listTeam().length).toBeGreaterThan(0);
  });

  it("recovers from corrupt storage", () => {
    localStorage.setItem("creaseos.projects.v1", "{not json");
    expect(listProjects()).toEqual([]);
    localStorage.setItem("creaseos.projects.v1", JSON.stringify({ nope: true }));
    expect(listProjects()).toEqual([]);
  });
});

describe("duplicate and rename", () => {
  it("duplicates a project with fresh identity and reset workflow fields", () => {
    const source = saveProject(
      setApproval(snapshotRevision(sampleProject({ name: "Tube" }), "v1", "first proof"), "approved", "Client", "ok"),
    );
    at("2026-01-02T09:00:00.000Z");
    const copy = duplicateProject(source.id);
    expect(copy).not.toBeNull();
    if (!copy) return;
    expect(copy.id).not.toBe(source.id);
    expect(copy.name).toBe("Tube copy");
    expect(copy.layers).toHaveLength(4);
    expect(copy.layers[0].id).toBe(source.layers[0].id);
    expect(copy.approval).toEqual({ status: "draft", by: "", note: "", at: null });
    expect(copy.revisions).toEqual([]);
    expect(copy.createdAt).toBe("2026-01-02T09:00:00.000Z");
    expect(copy.customer).toBe("Acme");
    expect(copy.sku).toBe("ACME-001");
    expect(copy.quantity).toBe(500);

    copy.layers[0].x = 42;
    expect(getProject(source.id)?.layers[0].x).toBe(0);
    expect(getProject(copy.id)?.layers[0].x).toBe(0);
    saveProject(copy);
    expect(getProject(copy.id)?.layers[0].x).toBe(42);
    expect(getProject(source.id)?.layers[0].x).toBe(0);
    expect(listProjects()).toHaveLength(2);

    const named = duplicateProject(source.id, "  Tube v2 ");
    expect(named?.name).toBe("Tube v2");
    expect(duplicateProject("missing")).toBeNull();
  });

  it("renames and ignores blank names", () => {
    const p = saveProject(sampleProject({ name: "Old" }));
    at("2026-01-03T08:00:00.000Z");
    const renamed = renameProject(p.id, "  New name  ");
    expect(renamed?.name).toBe("New name");
    expect(getProject(p.id)?.name).toBe("New name");
    const blank = renameProject(p.id, "   ");
    expect(blank?.name).toBe("New name");
    expect(renameProject("missing", "X")).toBeNull();
  });
});

describe("revisions and approval", () => {
  it("snapshots deep copies with generated labels", () => {
    const p = sampleProject({ handoff: { ...defaultHandoff(), productionRoute: "Offset", totalInkLimitPct: "300" } });
    const withRev = snapshotRevision(p, "", "");
    expect(withRev.revisions).toHaveLength(1);
    expect(withRev.revisions[0].label).toBe("Revision 1");
    expect(withRev.revisions[0].layers).toHaveLength(4);
    expect(withRev.revisions[0].layers[0]).not.toBe(p.layers[0]);
    expect(withRev.revisions[0].dims).toEqual(p.dims);
    expect(withRev.revisions[0].structureId).toBe(p.structureId);
    expect(withRev.revisions[0].boardId).toBe(p.boardId);
    expect(withRev.revisions[0].finishes).toEqual(p.finishes);
    expect(withRev.revisions[0].handoff).toEqual(p.handoff);
    expect(withRev.revisions[0].handoff).not.toBe(p.handoff);

    const later = { ...withRev, layers: withRev.revisions[0].layers.map((l) => ({ ...l, x: 30 })) };
    expect(withRev.revisions[0].layers[0].x).toBe(0);
    expect(later.layers[0].x).toBe(30);
    const second = snapshotRevision(withRev, "  Final art  ", "ready for plates");
    expect(second.revisions[1].label).toBe("Final art");
    expect(second.revisions[1].note).toBe("ready for plates");
  });

  it("restores layers, structure, board and finishes from a revision", () => {
    const base = sampleProject();
    const rev = snapshotRevision(base, "v1");
    const revId = rev.revisions[0].id;
    const edited: StudioProject = {
      ...rev,
      structureId: "mailer-box",
      boardId: "b-flute",
      dims: { L: 300, W: 200, H: 80 },
      layers: [newRectLayer({ fill: "#00ff00" })],
      finishes: { ...rev.finishes, process: "offset", notes: "changed" },
      handoff: { ...rev.handoff, productionRoute: "Digital", totalInkLimitPct: "240" },
    };
    const restored = restoreRevision(edited, revId);
    expect(restored).not.toBeNull();
    expect(restored?.layers).toHaveLength(4);
    expect(restored?.layers[0].id).toBe(base.layers[0].id);
    expect(restored?.structureId).toBe(base.structureId);
    expect(restored?.boardId).toBe(base.boardId);
    expect(restored?.dims).toEqual(base.dims);
    expect(restored?.finishes).toEqual(base.finishes);
    expect(restored?.handoff).toEqual(base.handoff);
    expect(restored?.revisions).toHaveLength(1);
    expect(restoreRevision(edited, "missing")).toBeNull();
  });

  it("deletes revisions and records approval stamps", () => {
    const rev = snapshotRevision(snapshotRevision(sampleProject(), "one"), "two");
    expect(rev.revisions).toHaveLength(2);
    const pruned = deleteRevision(rev, rev.revisions[0].id);
    expect(pruned.revisions.map((r) => r.label)).toEqual(["two"]);

    at("2026-01-05T15:30:00.000Z");
    const approved = setApproval(rev, "approved", "Client", "  Looks great  ");
    expect(approved.approval).toEqual({
      status: "approved",
      by: "Client",
      note: "Looks great",
      at: "2026-01-05T15:30:00.000Z",
    });
    expect(approvalLabel("approved")).toBe("Approved");
    expect(approvalLabel("changes-requested")).toBe("Changes requested");
    expect(approvalLabel("weird")).toBe("Draft");
    expect(APPROVAL_STATUSES.map((s) => s.id)).toEqual(["draft", "in-review", "approved", "changes-requested"]);
  });
});

describe("sanitising imported data", () => {
  it("repairs layer fields and rejects unknown kinds", () => {
    const rect = sanitizeLayer({ kind: "rect", w: -10, h: 20, opacity: 9, x: "bad", fill: 42 });
    expect(rect).not.toBeNull();
    if (!rect) return;
    expect(rect.kind).toBe("rect");
    expect(rect.w).toBe(0.5);
    expect(rect.h).toBe(20);
    expect(rect.opacity).toBe(1);
    expect(rect.x).toBe(0);
    expect(rect.id).toMatch(/^rect-/);
    if (rect.kind === "rect") expect(rect.fill).toBe("#4f46e5");

    expect(sanitizeLayer({ kind: "video" })).toBeNull();
    expect(sanitizeLayer(null)).toBeNull();
    expect(sanitizeLayer({ kind: "text", text: "Hi", uppercase: "yes", align: "justify", fontSize: 0 })).toMatchObject({
      text: "Hi",
      uppercase: false,
      align: "left",
      fontSize: 1,
      panelId: null,
    });

    const qr = sanitizeLayer({
      kind: "qr",
      text: "hello",
      ecc: "Z",
      style: { fg: 7, moduleShape: "hex", quietModules: 99, logoDataUrl: "javascript:alert(1)" },
    });
    expect(qr).not.toBeNull();
    if (qr?.kind === "qr") {
      expect(qr.ecc).toBe("M");
      expect(qr.style.fg).toBe("#111111");
      expect(qr.style.moduleShape).toBe("square");
      expect(qr.style.quietModules).toBe(16);
      expect(qr.style.logoDataUrl).toBeNull();
    }

    const barcode = sanitizeLayer({
      kind: "barcode",
      data: "123",
      options: { symbology: "evil", barHeight: Number.POSITIVE_INFINITY, moduleWidth: 99, showDigits: false },
    });
    expect(barcode).not.toBeNull();
    if (barcode?.kind === "barcode") {
      expect(barcode.options.symbology).toBe("code128");
      expect(barcode.data).toBe("123");
      expect(barcode.options.value).toBe("123");
      expect(barcode.options.moduleWidth).toBe(10);
      expect(barcode.options.barHeight).toBe(15);
      expect(barcode.options.showDigits).toBe(false);
    }
  });

  it("cleans dims, duplicates layer ids, and drops bad layers on import", () => {
    expect(sanitizeDims({ L: 50, W: 0, H: 1e9 })).toEqual({ L: 50, W: 1, H: 10000 });
    expect(sanitizeDims("nope")).toEqual({ L: 100, W: 80, H: 50 });

    const good = newRectLayer();
    const text = exportProject({
      ...sampleProject({ name: "Dup" }),
      layers: [good, { ...good, name: "copy" }, { kind: "video" } as never],
    });
    const res = importProject(text);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.project.layers).toHaveLength(2);
    expect(res.project.layers[0].id).not.toBe(res.project.layers[1].id);
  });
});

describe("export and import", () => {
  it("round-trips a project file", () => {
    const p = saveProject({ ...sampleProject({ name: "Round trip" }), tags: ["retail", "Retail", " q4 "] });
    expect(p.tags).toEqual(["retail", "q4"]);
    const text = exportProject(p);
    expect(JSON.parse(text).schema).toBe(PROJECT_SCHEMA);
    const res = importProject(text);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.project.id).toBe(p.id);
    expect(res.project.name).toBe("Round trip");
    expect(res.project.layers).toEqual(p.layers);
    expect(res.project.finishes).toEqual(p.finishes);
    expect(res.project.updatedAt).toBe(p.updatedAt);
  });

  it("imports a minimal hand-written file and repairs bad references", () => {
    const res = importProject(JSON.stringify({ name: "Minimal", structureId: "nope", boardId: "nope" }));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.project.name).toBe("Minimal");
    expect(res.project.structureId).toBe(STRUCTURES[0].id);
    expect(res.project.boardId).toBe(getBoard("nope").id);
    expect(res.project.layers).toEqual([]);
    expect(res.project.id).toMatch(/^prj-/);
    expect(res.project.version).toBe(1);
  });

  it("explains why a file cannot be imported", () => {
    expect(importProject("{oops")).toEqual({ ok: false, error: "That file is not valid JSON." });
    expect(importProject("[]")).toEqual({ ok: false, error: "That file does not contain a project." });
    expect(importProject(JSON.stringify({ schema: "other.app", name: "X" }))).toEqual({
      ok: false,
      error: "That JSON is not a CreaseOS project file.",
    });
    const newer = importProject(JSON.stringify({ schema: PROJECT_SCHEMA, version: 99, name: "X" }));
    expect(newer.ok).toBe(false);
    if (!newer.ok) expect(newer.error).toContain("newer version");
  });
});

describe("share links", () => {
  it("encodes and decodes a URL-safe snapshot of the design", () => {
    const p = sampleProject({
      name: "Boîte cadeau 🎁 – édition limitée",
      tags: ["gift", "premium"],
      finishes: { process: "offset", laminate: "matte", foil: "gold", special: "spot-uv", insidePrint: true, notes: "2 hits" },
      handoff: { ...defaultHandoff(), productionRoute: "Offset", pressCondition: "fogra39", totalInkLimitPct: "300" },
    });
    p.approval = { status: "approved", by: "Client", note: "ok", at: T0.toISOString() };
    const code = encodeShare(p);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    const decoded = decodeShare(code);
    expect(decoded).not.toBeNull();
    if (!decoded) return;
    expect(decoded.id).not.toBe(p.id);
    expect(decoded.id).toMatch(/^prj-/);
    expect(decoded.name).toBe(p.name);
    expect(decoded.customer).toBe("Acme");
    expect(decoded.sku).toBe("ACME-001");
    expect(decoded.quantity).toBe(500);
    expect(decoded.structureId).toBe(p.structureId);
    expect(decoded.dims).toEqual(p.dims);
    expect(decoded.boardId).toBe(p.boardId);
    expect(decoded.layers).toEqual(p.layers);
    expect(decoded.finishes).toEqual(p.finishes);
    expect(decoded.handoff).toEqual(p.handoff);
    expect(decoded.tags).toEqual(["gift", "premium"]);
    expect(decoded.approval).toEqual({ status: "draft", by: "", note: "", at: null });
    expect(decoded.revisions).toEqual([]);
  });

  it("accepts hash and prefix wrappers and rejects junk", () => {
    const p = sampleProject();
    const code = encodeShare(p);
    expect(decodeShare(`#p=${code}`)?.name).toBe("Gift box");
    expect(decodeShare(`#${code}`)?.name).toBe("Gift box");
    expect(decodeShare(`  ${code}  `)?.name).toBe("Gift box");
    expect(decodeShare("")).toBeNull();
    expect(decodeShare("not-base64!!")).toBeNull();
    expect(decodeShare(btoa(JSON.stringify({ schema: "other", name: "x" })))).toBeNull();
    expect(decodeShare(btoa(JSON.stringify([1, 2, 3])))).toBeNull();
  });

  it("builds a share link under /studio", () => {
    const p = sampleProject();
    const link = shareLink(p, "https://example.test/");
    expect(link.startsWith("https://example.test/studio?project=")).toBe(true);
    const code = link.split("project=")[1];
    expect(decodeShare(code)?.name).toBe("Gift box");
    expect(decodeShare(encodeShare(p))?.layers.map((l) => l.kind)).toEqual(["rect", "text", "barcode", "qr"]);
  });
});

describe("team profiles", () => {
  it("ships defaults and persists cleaned entries", () => {
    const defaults = listTeam();
    expect(defaults.length).toBe(3);
    expect(defaults.map((t) => t.id)).toEqual(["team-designer", "team-prepress", "team-client"]);

    const saved = saveTeam([
      { id: "", name: "  Sam  ", role: " Prepress " },
      { id: "team-x", name: "", role: "Nobody" },
      { id: "team-y", name: "Maya", role: "" },
    ]);
    expect(saved).toEqual([
      { id: saved[0].id, name: "Sam", role: "Prepress" },
      { id: "team-y", name: "Maya", role: "Team" },
    ]);
    expect(saved[0].id).toMatch(/^team-/);
    expect(listTeam()).toEqual(saved);
    expect(JSON.parse(localStorage.getItem(TEAM_KEY) ?? "[]")).toEqual(saved);

    saveTeam([]);
    expect(listTeam().length).toBe(3);
  });
});
