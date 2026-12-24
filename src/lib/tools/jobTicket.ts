/**
 * Job tickets for a converting job (print, die-cut, fold-glue), written as CIP4 XJDF 2.2 and JDF 1.8.
 *
 * Sources (element and attribute names, units and value lists were checked against these):
 * - XJDF 2.x schema, CIP4: https://github.com/cip4/XJDF-Schema (xjdf.xsd; namespace http://www.CIP4.org/JDFSchema_2_0,
 *   Version enumeration 2.0 / 2.1 / 2.2). XJDF root needs JobID and Types; ProductList > Product > Intent;
 *   ResourceSet > Resource > specific resource. LayoutIntent@FinishedDimensions is a "shape" (width height depth) in
 *   points; MediaIntent@Thickness is in microns and @Weight in g/m2; FileSpec@URL SHALL NOT be combined with
 *   FileFormat; ProductType values include FoldingCarton and CorrugatedBox; PrintProcess values include
 *   OffsetLithography, Flexography and ScreenPrinting.
 * - XJDF 2.2 specification and errata: https://cip4.org/print-automation/jdf ,
 *   https://cip4.atlassian.net/wiki/spaces/PUB/pages/2876080129 (XJDF 2.2 errata).
 * - JDF 1.x schema and samples, CIP4: https://github.com/cip4/JDF-Schema (JDFCore.xsd, JDFProcess.xsd,
 *   JDFResource.xsd; samples/processes/dieLytProd*.jdf). Namespace http://www.CIP4.org/JDFSchema_1_1, Version 1.8.
 *   ShapeCutting needs a ShapeCuttingParams input that may refer to a DieLayout (DieLayoutRef); DieLayout holds the
 *   die file as FileSpec@URL; Component@Dimensions is in points. Type="ProcessGroup" with Types is a gray box: the
 *   printer's MIS or prepress fills in the process details that a design tool cannot know.
 *
 * The die file itself is the CF2 written by dielineToCf2 (engine/exports.ts). Facts that have no standard attribute
 * (production route, PDF/X target, trapping owner and the other Studio handoff fields) go in GeneralID elements with
 * an IDUsage prefixed "CreaseOS.", which both formats allow on the root and on products.
 */
import type { Dieline } from "../engine/types";
import { PDFX_TARGETS, PRESS_CONDITIONS, TRAPPING_OWNERS, WHITE_INK_MODES, sanitizeHandoff, type PressConditionId } from "./handoff";
import { FOIL_COLOURS, LAMINATES, PRINT_PROCESSES, SPECIAL_FINISHES } from "./layers";
import type { StudioProject } from "./project";

export interface JobTicketInput {
  project: Pick<StudioProject, "id" | "name" | "customer" | "sku" | "quantity" | "finishes" | "handoff">;
  dieline: Dieline;
  /** Relative URL of the die file that travels with the ticket. */
  dieFile?: string;
  generatedAt?: string;
}

const MM_TO_PT = 72 / 25.4;

/** Escape text for XML attributes and content; drop characters XML 1.0 does not allow. */
export function escapeXml(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    // Keep line breaks exact (attribute values would otherwise be normalised to spaces) and the output one-per-line.
    .replace(/\r/g, "&#13;")
    .replace(/\n/g, "&#10;")
    .replace(/\t/g, "&#9;");
}

/** An xs:NMTOKEN (letters, digits, . _ - :). */
function nmtoken(value: string, fallback: string): string {
  const t = value.trim().replace(/[^A-Za-z0-9._:-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 64);
  return t || fallback;
}

const pt = (mm: number) => String(Math.round(mm * MM_TO_PT * 100) / 100);

function label(options: { id: string; label: string }[], id: string): string {
  return options.find((o) => o.id === id)?.label ?? id;
}

/** XJDF/JDF PrintStandard token for the Studio's reference print condition. */
const PRINT_STANDARD: Partial<Record<PressConditionId, string>> = {
  fogra39: "FOGRA39",
  fogra51: "FOGRA51",
  gracol2013: "GRACoL2013",
  swop: "SWOP",
};

/** XJDF "Printing Technologies" value for the Studio print process (digital is left open: inkjet or toner). */
const PRINT_TECH: Record<string, string> = {
  offset: "OffsetLithography",
  flexo: "Flexography",
  screen: "ScreenPrinting",
};

interface TicketFacts {
  jobId: string;
  name: string;
  quantity: number;
  types: string[];
  productType: string;
  productTypeDetails: string | null;
  structure: string;
  finished: string;
  cutBox: string;
  mediaType: "Paper" | "CorrugatedBoard";
  board: string;
  thicknessMicrons: number;
  weight: number | null;
  flute: string | null;
  printStandard: string | null;
  printTech: string | null;
  insidePrint: boolean;
  sides: "Unprinted" | "OneSided" | "TwoSidedHeadToHead";
  dieFile: string;
  customer: string;
  sku: string;
  generatedAt: string;
  generalIds: [string, string][];
  notes: string;
}

function facts(input: JobTicketInput): TicketFacts {
  const { project, dieline: d } = input;
  const handoff = sanitizeHandoff(project.handoff);
  const f = project.finishes;
  const printed = f.process !== "none";
  const folds = d.creases.length > 0 && d.board.kind !== "rigid";
  const types = [
    ...(printed ? [f.process === "digital" ? "DigitalPrinting" : "ConventionalPrinting"] : []),
    "ShapeCutting",
    ...(folds ? ["BoxFolding"] : []),
  ];
  const weight = /(\d+)\s*gsm/i.exec(d.board.name);
  const flute = d.board.kind === "corrugated" ? /^([A-F]{1,2})[- ]/i.exec(d.board.name) : null;
  const ids: [string, string][] = [
    ["CreaseOS.StructureCode", d.code],
    ["CreaseOS.Structure", d.styleName],
    ["CreaseOS.InsideDimensionsMm", `${round(d.dims.L)} x ${round(d.dims.W)} x ${round(d.dims.H)}`],
    ["CreaseOS.FlatBlankMm", `${round(d.bbox.width)} x ${round(d.bbox.height)}`],
    ["CreaseOS.Board", `${d.board.name} (${d.board.kind}, ${round(d.board.caliper)} mm)`],
    ["CreaseOS.DieFile", input.dieFile ?? "dieline.cf2"],
    ["CreaseOS.PrintProcess", label(PRINT_PROCESSES, f.process)],
    ["CreaseOS.Laminate", label(LAMINATES, f.laminate)],
    ["CreaseOS.Foil", label(FOIL_COLOURS, f.foil)],
    ["CreaseOS.SpecialFinish", label(SPECIAL_FINISHES, f.special)],
    ["CreaseOS.InsidePrint", f.insidePrint ? "Yes" : "No"],
    ["CreaseOS.ProductionRoute", handoff.productionRoute],
    ["CreaseOS.PrintCondition", label(PRESS_CONDITIONS, handoff.pressCondition)],
    ["CreaseOS.OutputIntent", handoff.outputIntent],
    ["CreaseOS.PDFXTarget", label(PDFX_TARGETS, handoff.pdfxTarget)],
    ["CreaseOS.TrappingOwner", label(TRAPPING_OWNERS, handoff.trappingOwner)],
    ["CreaseOS.WhiteInk", label(WHITE_INK_MODES, handoff.whiteInk)],
    ["CreaseOS.TotalInkLimitPct", handoff.totalInkLimitPct],
  ];
  return {
    jobId: nmtoken(project.id, "creaseos-job"),
    name: project.name.trim() || "CreaseOS job",
    quantity: Math.max(1, Math.round(Number.isFinite(project.quantity) ? project.quantity : 1)),
    types,
    productType: d.board.kind === "corrugated" ? "CorrugatedBox" : d.board.kind === "rigid" ? "Box" : "FoldingCarton",
    productTypeDetails: d.board.kind === "rigid" ? "RigidBox" : null,
    structure: `${d.styleName} (${d.code})`,
    finished: `${pt(d.dims.L)} ${pt(d.dims.W)} ${pt(d.dims.H)}`,
    cutBox: `0 0 ${pt(d.bbox.width)} ${pt(d.bbox.height)}`,
    mediaType: d.board.kind === "corrugated" ? "CorrugatedBoard" : "Paper",
    board: d.board.name,
    thicknessMicrons: Math.round(d.board.caliper * 1000),
    weight: weight ? Number(weight[1]) : null,
    flute: flute ? flute[1].toUpperCase() : null,
    printStandard: printed ? PRINT_STANDARD[handoff.pressCondition] ?? null : null,
    printTech: PRINT_TECH[f.process] ?? null,
    insidePrint: printed && f.insidePrint,
    sides: !printed ? "Unprinted" : f.insidePrint ? "TwoSidedHeadToHead" : "OneSided",
    dieFile: input.dieFile ?? "dieline.cf2",
    customer: project.customer.trim(),
    sku: project.sku.trim(),
    generatedAt: input.generatedAt ?? new Date().toISOString(),
    generalIds: ids.filter(([, v]) => v.trim() !== ""),
    notes: [handoff.notes.trim(), f.notes.trim()].filter(Boolean).join("\n"),
  };
}

function round(v: number): string {
  return String(Math.round(v * 100) / 100);
}

/**
 * Tiny XML writer: el("A", { x: "1" }, [children]) -> <A x="1">...</A>, children indented one per line; undefined,
 * null and empty attributes are left out. Text content is escaped onto a single line, so indenting never changes it.
 */
type Attrs = Record<string, string | number | boolean | null | undefined>;
function el(name: string, attrs: Attrs = {}, children: string[] | string = []): string {
  const a = Object.entries(attrs)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => ` ${k}="${escapeXml(String(v))}"`)
    .join("");
  if (typeof children === "string") return children ? `<${name}${a}>${escapeXml(children)}</${name}>` : `<${name}${a}/>`;
  if (children.length === 0) return `<${name}${a}/>`;
  const inner = children.join("\n").replace(/^/gm, "  ");
  return `<${name}${a}>\n${inner}\n</${name}>`;
}

const generalIds = (f: TicketFacts) => f.generalIds.map(([k, v]) => el("GeneralID", { IDUsage: k, IDValue: v }));

const HEADER_COMMENT = (format: string) =>
  `<!-- ${format} job ticket written by CreaseOS. Lengths in points (1/72 in), board thickness in microns. ` +
  `The die file named in DieLayout/FileSpec is CF2 (CFF2). Review with your printer before production. -->`;

/** XJDF 2.2 ticket: one product with layout, media, colour and production intents plus the input resources. */
export function xjdfTicket(input: JobTicketInput): string {
  const f = facts(input);
  const surfaces = f.printStandard
    ? [el("SurfaceColor", { Surface: "Front", PrintStandard: f.printStandard })].concat(
        f.insidePrint ? [el("SurfaceColor", { Surface: "Back", PrintStandard: f.printStandard })] : [],
      )
    : [];
  const product = el(
    "Product",
    {
      Amount: f.quantity,
      DescriptiveName: f.name,
      ExternalID: f.sku ? nmtoken(f.sku, "") : undefined,
      ID: "P_1",
      IsRoot: "true",
      ProductType: f.productType,
      ProductTypeDetails: f.productTypeDetails,
    },
    [
      el("GeneralID", { IDUsage: "CreaseOS.StructureCode", IDValue: input.dieline.code }),
      ...(f.sku ? [el("GeneralID", { IDUsage: "CreaseOS.SKU", IDValue: f.sku })] : []),
      el("Intent", { Name: "LayoutIntent", DescriptiveName: `Inside size of ${f.structure}` }, [
        el("LayoutIntent", { FinishedDimensions: f.finished, Sides: f.sides }),
      ]),
      el("Intent", { Name: "MediaIntent", DescriptiveName: f.board }, [
        el("MediaIntent", {
          MediaType: f.mediaType,
          MediaQuality: f.board,
          Thickness: f.thicknessMicrons,
          Weight: f.weight,
          Flute: f.flute,
        }),
      ]),
      ...(surfaces.length > 0 ? [el("Intent", { Name: "ColorIntent" }, [el("ColorIntent", {}, surfaces)])] : []),
      ...(f.printTech ? [el("Intent", { Name: "ProductionIntent" }, [el("ProductionIntent", { PrintProcess: f.printTech })])] : []),
    ],
  );

  const resourceSets = [
    el("ResourceSet", { Name: "CustomerInfo", Usage: "Input" }, [
      el("Resource", {}, [
        el("CustomerInfo", { CustomerJobName: f.name, CustomerOrderID: f.sku || undefined }),
      ]),
    ]),
    ...(f.customer
      ? [
          el("ResourceSet", { Name: "Contact", Usage: "Input" }, [
            // XJDF names the contact role with the Part@ContactType partition key (JDF 1.x used Contact@ContactTypes).
            el("Resource", {}, [
              el("Part", { ContactType: "Customer" }),
              el("Contact", {}, [el("Company", { OrganizationName: f.customer })]),
            ]),
          ]),
        ]
      : []),
    el("ResourceSet", { Name: "Media", Usage: "Input" }, [
      el("Resource", { DescriptiveName: f.board }, [
        el("Media", { MediaType: f.mediaType, MediaQuality: f.board, Thickness: f.thicknessMicrons, Weight: f.weight, Flute: f.flute }),
      ]),
    ]),
    el("ResourceSet", { Name: "DieLayout", Usage: "Input", DescriptiveName: `Die for ${f.structure}` }, [
      el("Resource", {}, [el("DieLayout", { CutBox: f.cutBox }, [el("FileSpec", { URL: f.dieFile })])]),
    ]),
  ];

  const xml = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    HEADER_COMMENT("XJDF 2.2"),
    el(
      "XJDF",
      {
        xmlns: "http://www.CIP4.org/JDFSchema_2_0",
        JobID: f.jobId,
        Types: f.types.join(" "),
        Version: "2.2",
        DescriptiveName: f.name,
      },
      [
        el("AuditPool", {}, [
          el("AuditCreated", {}, [el("Header", { AgentName: "CreaseOS", DeviceID: "CreaseOS", Time: f.generatedAt })]),
        ]),
        ...(f.notes ? [el("Comment", {}, f.notes)] : []),
        ...generalIds(f),
        el("ProductList", {}, [product]),
        ...resourceSets,
      ],
    ),
  ];
  return xml.join("\n") + "\n";
}

/** JDF 1.8 ticket: a ProcessGroup (gray box) for print, die-cut and fold-glue with its known resources. */
export function jdfTicket(input: JobTicketInput): string {
  const f = facts(input);
  const resources = [
    el("CustomerInfo", { Class: "Parameter", ID: "R_Customer", Status: "Available", CustomerJobName: f.name, CustomerOrderID: f.sku || undefined },
      f.customer ? [el("Contact", { ContactTypes: "Customer" }, [el("Company", { OrganizationName: f.customer })])] : [],
    ),
    el("Media", {
      Class: "Consumable",
      ID: "R_Media",
      Status: "Available",
      DescriptiveName: f.board,
      MediaType: f.mediaType,
      Thickness: f.thicknessMicrons,
      Weight: f.weight,
      Flute: f.flute,
    }),
    el("DieLayout", { Class: "Parameter", ID: "R_DieLayout", Status: "Available", CutBox: f.cutBox, DescriptiveName: `Die for ${f.structure}` }, [
      el("FileSpec", { URL: f.dieFile }),
    ]),
    el("ShapeCuttingParams", { Class: "Parameter", ID: "R_ShapeCuttingParams", Status: "Available" }, [
      el("DieLayoutRef", { rRef: "R_DieLayout" }),
    ]),
    el("Component", {
      Class: "Quantity",
      ID: "R_Product",
      Status: "Unavailable",
      ComponentType: "FinalProduct",
      ProductType: f.productType,
      ProductTypeDetails: f.productTypeDetails,
      Dimensions: f.finished,
      DescriptiveName: f.name,
    }),
  ];
  const links = [
    el("CustomerInfoLink", { rRef: "R_Customer", Usage: "Input" }),
    el("MediaLink", { rRef: "R_Media", Usage: "Input" }),
    el("ShapeCuttingParamsLink", { rRef: "R_ShapeCuttingParams", Usage: "Input" }),
    el("ComponentLink", { rRef: "R_Product", Usage: "Output", Amount: f.quantity }),
  ];
  const ids = [
    ...generalIds(f),
    ...(f.printStandard ? [el("GeneralID", { IDUsage: "CreaseOS.PrintStandard", IDValue: f.printStandard })] : []),
    ...(f.sku ? [el("GeneralID", { IDUsage: "CreaseOS.SKU", IDValue: f.sku })] : []),
  ];
  const xml = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    HEADER_COMMENT("JDF 1.8"),
    el(
      "JDF",
      {
        xmlns: "http://www.CIP4.org/JDFSchema_1_1",
        ID: "N_Job",
        JobID: f.jobId,
        JobPartID: "P_1",
        Type: "ProcessGroup",
        Types: f.types.join(" "),
        Status: "Waiting",
        Version: "1.8",
        MaxVersion: "1.8",
        DescriptiveName: f.name,
      },
      [
        // JDFChildElements_ order: Comment and GeneralID first, then AuditPool, ResourcePool, ResourceLinkPool.
        ...(f.notes ? [el("Comment", { Name: "Description" }, f.notes)] : []),
        ...ids,
        el("AuditPool", {}, [el("Created", { AgentName: "CreaseOS", ID: "A_Created", TimeStamp: f.generatedAt })]),
        el("ResourcePool", {}, resources),
        el("ResourceLinkPool", {}, links),
      ],
    ),
  ];
  return xml.join("\n") + "\n";
}
