import { describe, expect, it } from "vitest";
import { getBoard } from "../../engine/boards";
import { STRUCTURES, getStructure } from "../../engine/structures";
import { newBarcodeLayer, newQrLayer, newTextLayer, runPrintChecks } from "../layers";
import {
  PDFX_TARGETS,
  PRESS_CONDITIONS,
  buildHandoffReport,
  defaultHandoff,
  handoffMissing,
  looksLikeGs1DigitalLink,
  sanitizeHandoff,
  type ProjectHandoff,
} from "../handoff";
import { buildHandoffPdf } from "../handoffPdf";
import { createProject, type StudioProject } from "../project";

const COMPLETE: ProjectHandoff = {
  productionRoute: "Sheetfed offset + matte lamination",
  pressCondition: "fogra39",
  outputIntent: "FOGRA39L coated, printer profile",
  pdfxTarget: "pdfx4",
  trappingOwner: "printer",
  whiteInk: "none",
  totalInkLimitPct: "300",
  notes: "Keep glue flap clear of varnish.",
};

function scenario(overrides: Partial<StudioProject> = {}) {
  const project = createProject({
    name: "Handoff box",
    customer: "Acme",
    sku: "SKU-42",
    quantity: 500,
    ...overrides,
  });
  const structure = getStructure(project.structureId) ?? STRUCTURES[0];
  const dieline = structure.build({
    L: project.dims.L,
    W: project.dims.W,
    H: project.dims.H,
    board: getBoard(project.boardId),
  });
  const checks = runPrintChecks(dieline, project.layers);
  return { project, dieline, checks };
}

describe("handoff model", () => {
  it("defaults to unassigned targets and sanitises untrusted input", () => {
    expect(defaultHandoff()).toEqual({
      productionRoute: "",
      pressCondition: "unspecified",
      outputIntent: "",
      pdfxTarget: "unspecified",
      trappingOwner: "unassigned",
      whiteInk: "unassigned",
      totalInkLimitPct: "",
      notes: "",
    });
    expect(sanitizeHandoff(undefined)).toEqual(defaultHandoff());
    expect(sanitizeHandoff("nope")).toEqual(defaultHandoff());
    expect(
      sanitizeHandoff({
        productionRoute: "  Offset + gloss  ",
        pressCondition: "fogra51",
        outputIntent: "  FOGRA51  ",
        pdfxTarget: "pdfx1a",
        trappingOwner: "prepress",
        whiteInk: "required",
        totalInkLimitPct: " 320 ",
        notes: "x".repeat(1200),
      }),
    ).toEqual({
      productionRoute: "Offset + gloss",
      pressCondition: "fogra51",
      outputIntent: "FOGRA51",
      pdfxTarget: "pdfx1a",
      trappingOwner: "prepress",
      whiteInk: "required",
      totalInkLimitPct: "320",
      notes: "x".repeat(1000),
    });
    expect(
      sanitizeHandoff({
        pressCondition: "not-a-condition",
        pdfxTarget: "not-a-target",
        trappingOwner: "nobody",
        whiteInk: "maybe",
      }),
    ).toEqual(defaultHandoff());
  });

  it("reports every missing field until the handoff is complete", () => {
    const missing = handoffMissing(defaultHandoff());
    expect(missing).toHaveLength(7);
    expect(missing).toContain("Production route");
    expect(missing).toContain("Reference print condition");
    expect(missing).toContain("Output intent / ICC profile");
    expect(missing).toContain("PDF/X target");
    expect(missing).toContain("Trapping / overprint owner");
    expect(missing).toContain("White ink requirement");
    expect(missing).toContain("Total ink limit");
    expect(handoffMissing(COMPLETE)).toEqual([]);
    expect(PRESS_CONDITIONS.map((o) => o.id)).toContain("fogra39");
    expect(PDFX_TARGETS.map((o) => o.id)).toContain("pdfx4");
  });

  it("recognises GS1 Digital Link paths", () => {
    expect(looksLikeGs1DigitalLink("https://id.gs1.org/01/04006381333931/21/SER123")).toBe(true);
    expect(looksLikeGs1DigitalLink("https://example.test/pack/01/04006381333931?17=270101")).toBe(true);
    expect(looksLikeGs1DigitalLink("https://example.test/product/123")).toBe(false);
  });
});

describe("handoff readiness", () => {
  it("asks for details on a clean project with default handoff", () => {
    const { project, dieline, checks } = scenario();
    const report = buildHandoffReport({ project, dieline, checks });
    expect(report.readiness).toBe("needs-details");
    expect(report.readinessTone).toBe("warning");
    expect(report.missing).toHaveLength(7);
    expect(report.summary.errors).toBe(0);
  });

  it("is ready for printer review when details are complete and no checks are open", () => {
    const { project, dieline, checks } = scenario({ handoff: COMPLETE });
    const report = buildHandoffReport({ project, dieline, checks });
    expect(report.readiness).toBe("printer-review");
    expect(report.readinessTone).toBe("success");
    expect(report.missing).toEqual([]);
    expect(report.summary.errors).toBe(0);
    expect(report.summary.warnings).toBe(0);
    expect(report.readinessLabel).toContain("prepress items remain");
  });

  it("stops at prepress review when warnings remain", () => {
    const { project, dieline, checks } = scenario({
      handoff: COMPLETE,
      layers: [newTextLayer({ text: "", name: "Empty caption", panelId: null })],
    });
    const report = buildHandoffReport({ project, dieline, checks });
    expect(report.summary.errors).toBe(0);
    expect(report.summary.warnings).toBeGreaterThan(0);
    expect(report.readiness).toBe("prepress-review");
    expect(report.readinessTone).toBe("info");
  });

  it("blocks when any print check is an error", () => {
    const { project, dieline, checks } = scenario({
      handoff: COMPLETE,
      layers: [newBarcodeLayer("ean13", "123", { name: "Bad EAN", panelId: null })],
    });
    const report = buildHandoffReport({ project, dieline, checks });
    expect(report.summary.errors).toBeGreaterThan(0);
    expect(report.readiness).toBe("blocked");
    expect(report.readinessTone).toBe("danger");
  });
});

describe("handoff report text", () => {
  it("covers project, production targets, checks, layers, codes and honest limitations", () => {
    const layers = [
      newTextLayer({ text: "Acme", name: "Brand name", panelId: null, x: 10, y: 10 }),
      newBarcodeLayer("ean13", "4006381333931", { name: "Retail barcode", panelId: null, x: 10, y: 40, w: 50, h: 25 }),
      newQrLayer("https://id.gs1.org/01/04006381333931/21/SER123", {
        name: "GS1 QR",
        panelId: null,
        x: 70,
        y: 40,
        w: 30,
        h: 30,
      }),
    ];
    const { project, dieline, checks } = scenario({
      handoff: COMPLETE,
      finishes: { process: "offset", laminate: "matte", foil: "gold", special: "spot-uv", insidePrint: true, notes: "2 hits" },
      layers,
    });
    const report = buildHandoffReport({ project, dieline, checks, generatedAt: "2026-03-04T05:06:07.000Z" });
    expect(report.text).toContain("PRODUCTION HANDOFF REPORT - NOT A PDF/X OR PRESS-READY FILE");
    expect(report.text).toContain("Project: Handoff box");
    expect(report.text).toContain("Customer: Acme");
    expect(report.text).toContain("SKU / code: SKU-42");
    expect(report.text).toContain("Generated: 2026-03-04 05:06:07 UTC");
    expect(report.text).toContain("- Structure: ");
    expect(report.text).toContain(`- Board / substrate: ${dieline.board.name}`);
    expect(report.text).toContain("- Print process: Offset litho");
    expect(report.text).toContain("- Laminate: Matte lamination");
    expect(report.text).toContain("- Foil: Gold foil");
    expect(report.text).toContain("- Special finish: Spot UV varnish");
    expect(report.text).toContain("- Inside print: Yes");
    expect(report.text).toContain("- Production route: Sheetfed offset + matte lamination");
    expect(report.text).toContain("- Reference print condition: FOGRA39 (coated offset)");
    expect(report.text).toContain("- Output intent / ICC profile: FOGRA39L coated, printer profile");
    expect(report.text).toContain("- PDF/X target: PDF/X-4");
    expect(report.text).toContain("- Trapping / overprint owner: Printer / prepress");
    expect(report.text).toContain("- White ink: None / not required");
    expect(report.text).toContain("- Total ink limit: 300%");
    expect(report.text).toContain("- Handoff notes: Keep glue flap clear of varnish.");
    expect(report.text).toContain("[3] PRINT CHECKS SUMMARY");
    expect(report.text).toContain("[4] LAYER INVENTORY");
    expect(report.text).toContain("[TXT] Brand name");
    expect(report.text).toContain("[BAR] Retail barcode - EAN13");
    expect(report.text).toContain("[5] CODES & LABELS");
    expect(report.text).toContain("GS1 Digital Link QR: https://id.gs1.org/01/04006381333931/21/SER123");
    expect(report.text).toContain("[6] PREPRESS HANDOFF CHECKLIST");
    expect(report.text).toContain("[NOT GENERATED] PDF/X output");
    expect(report.text).toContain("[NOT GENERATED] ICC / colour conversion");
    expect(report.text).toContain("[NOT GENERATED] Trapping / overprint");
    expect(report.text).toContain("[NOT GENERATED] Transparency flattening");
    expect(report.text).toContain("[NOT GENERATED] Font outlining");
    expect(report.text).toContain("[NOT GENERATED] White ink / spot separations");
    expect(report.text).toContain("[NOT CALCULATED] Total ink coverage");
    expect(report.text).toContain("ISO 19593-1");
    expect(report.text).toContain("[7] APPROVAL & REVISIONS");
    expect(report.text).toContain("END OF HANDOFF REPORT");
  });

  it("lists open findings and missing details in plain language", () => {
    const { project, dieline, checks } = scenario({
      layers: [newBarcodeLayer("ean13", "123", { name: "Bad EAN", panelId: null })],
    });
    const report = buildHandoffReport({ project, dieline, checks });
    expect(report.text).toContain("Missing handoff details: Production route");
    expect(report.text).toContain("[ERROR] ");
    expect(report.text).toContain("Bad EAN");
    expect(report.text).toContain("Target: Not specified - printer to confirm.");
    expect(report.text).toContain("Owner: Unassigned.");
  });

  it("builds a readable PDF with safe encoding for non-ASCII report text", async () => {
    const { project, dieline, checks } = scenario({ handoff: COMPLETE });
    const report = buildHandoffReport({
      project: { ...project, name: "Boîte cadeau – “limited” 😀" },
      dieline,
      checks,
    });
    const bytes = await buildHandoffPdf(report.text, "Handoff – test");
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
    expect(bytes.length).toBeGreaterThan(1500);
  });
});
