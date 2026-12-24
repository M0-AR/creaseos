import { describe, expect, it } from "vitest";
import { getBoard } from "../../engine/boards";
import { STRUCTURES } from "../../engine/structures";
import type { Dieline } from "../../engine/types";
import type { ProjectHandoff } from "../handoff";
import { escapeXml, jdfTicket, xjdfTicket, type JobTicketInput } from "../jobTicket";
import { createProject } from "../project";

// ---------------------------------------------------------------------------
// A small, strict XML parser (character by character, no DOMParser): enough to prove well-formedness for the
// tickets (prolog, comments, elements, attributes, text, the five predefined entities and numeric references).
// ---------------------------------------------------------------------------

interface XNode {
  name: string;
  attrs: Record<string, string>;
  children: XNode[];
  text: string;
}

const NAME_START = (c: string) => (c >= "A" && c <= "Z") || (c >= "a" && c <= "z") || c === "_" || c === ":";
const NAME_CHAR = (c: string) => NAME_START(c) || (c >= "0" && c <= "9") || c === "-" || c === ".";
const SPACE = (c: string) => c === " " || c === "\n" || c === "\r" || c === "\t";
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function parseXml(src: string): XNode {
  let i = 0;
  const fail = (msg: string): never => {
    throw new Error(`${msg} at ${i}: ${JSON.stringify(src.slice(i, i + 40))}`);
  };
  const skipSpace = () => {
    while (i < src.length && SPACE(src[i])) i++;
  };
  const startsWith = (s: string) => src.startsWith(s, i);
  const name = () => {
    if (!NAME_START(src[i] ?? "")) fail("name expected");
    const s = i;
    while (i < src.length && NAME_CHAR(src[i])) i++;
    return src.slice(s, i);
  };
  const decode = (raw: string, inAttr: boolean) => {
    let out = "";
    for (let k = 0; k < raw.length; k++) {
      const c = raw[k];
      if (c === "<") fail("raw < in text");
      if (inAttr && c === '"') fail("raw quote in attribute");
      if (c !== "&") {
        out += c;
        continue;
      }
      const end = raw.indexOf(";", k);
      if (end < 0) fail("unterminated entity");
      const ent = raw.slice(k + 1, end);
      if (ent.startsWith("#x")) out += String.fromCodePoint(parseInt(ent.slice(2), 16));
      else if (ent.startsWith("#")) out += String.fromCodePoint(parseInt(ent.slice(1), 10));
      else if (ent in ENTITIES) out += ENTITIES[ent];
      else fail(`unknown entity &${ent};`);
      k = end;
    }
    return out;
  };
  const misc = () => {
    for (;;) {
      skipSpace();
      if (startsWith("<!--")) {
        const end = src.indexOf("-->", i + 4);
        if (end < 0) fail("unterminated comment");
        if (src.slice(i + 4, end).includes("--")) fail("-- inside comment");
        i = end + 3;
      } else return;
    }
  };
  const element = (): XNode => {
    if (src[i] !== "<") fail("< expected");
    i++;
    const node: XNode = { name: name(), attrs: {}, children: [], text: "" };
    for (;;) {
      const hadSpace = SPACE(src[i] ?? "");
      skipSpace();
      if (startsWith("/>")) {
        i += 2;
        return node;
      }
      if (src[i] === ">") {
        i++;
        break;
      }
      if (!hadSpace) fail("space expected before attribute");
      const key = name();
      if (key in node.attrs) fail(`duplicate attribute ${key}`);
      skipSpace();
      if (src[i] !== "=") fail("= expected");
      i++;
      skipSpace();
      if (src[i] !== '"') fail("attribute must be double-quoted");
      const end = src.indexOf('"', i + 1);
      if (end < 0) fail("unterminated attribute");
      node.attrs[key] = decode(src.slice(i + 1, end), true);
      i = end + 1;
    }
    for (;;) {
      if (i >= src.length) fail(`unclosed <${node.name}>`);
      if (startsWith("</")) {
        i += 2;
        const close = name();
        if (close !== node.name) fail(`</${close}> closes <${node.name}>`);
        skipSpace();
        if (src[i] !== ">") fail("> expected");
        i++;
        return node;
      }
      if (startsWith("<!--")) {
        misc();
        continue;
      }
      if (src[i] === "<") {
        node.children.push(element());
        continue;
      }
      const next = src.indexOf("<", i);
      const end = next < 0 ? src.length : next;
      node.text += decode(src.slice(i, end), false);
      i = end;
    }
  };

  if (!startsWith('<?xml version="1.0" encoding="UTF-8"?>')) fail("XML declaration expected");
  i = src.indexOf("?>") + 2;
  misc();
  const root = element();
  misc();
  if (i !== src.length) fail("content after the root element");
  return root;
}

const kids = (n: XNode, name: string) => n.children.filter((c) => c.name === name);
const kid = (n: XNode, name: string) => {
  const found = kids(n, name)[0];
  if (!found) throw new Error(`<${n.name}> has no <${name}>`);
  return found;
};
function all(n: XNode, name: string, out: XNode[] = []): XNode[] {
  if (n.name === name) out.push(n);
  for (const c of n.children) all(c, name, out);
  return out;
}

// ---------------------------------------------------------------------------

const COMPLETE: ProjectHandoff = {
  productionRoute: "Sheetfed offset + die-cut + folder-gluer",
  pressCondition: "fogra51",
  outputIntent: "PSO Coated v3",
  pdfxTarget: "pdfx4",
  trappingOwner: "printer",
  whiteInk: "none",
  totalInkLimitPct: "320",
  notes: "Keep the glue flap free of varnish.",
};

function build(id: string, boardId?: string): Dieline {
  const s = STRUCTURES.find((x) => x.id === id)!;
  return s.build({ L: s.dims.L.default, W: s.dims.W.default, H: s.dims.H.default, board: getBoard(boardId ?? s.materials[0]) });
}

function input(overrides: Partial<JobTicketInput["project"]> = {}, id = "reverse-tuck-end", boardId?: string): JobTicketInput {
  const project = createProject({
    name: "Tea carton",
    customer: "Harbor Leaf",
    sku: "HL-TEA-01",
    quantity: 2500,
    handoff: COMPLETE,
    finishes: { process: "offset", laminate: "matte", foil: "none", special: "none", insidePrint: false, notes: "" },
    ...overrides,
  });
  return { project, dieline: build(id, boardId), dieFile: "dieline.cf2", generatedAt: "2026-12-24T10:00:00.000Z" };
}

const PT = 72 / 25.4;

describe("XJDF 2.2 ticket", () => {
  it("is well-formed and carries the required XJDF structure", () => {
    const inp = input();
    const root = parseXml(xjdfTicket(inp));
    expect(root.name).toBe("XJDF");
    expect(root.attrs.xmlns).toBe("http://www.CIP4.org/JDFSchema_2_0");
    expect(root.attrs.Version).toBe("2.2");
    expect(root.attrs.JobID).toMatch(/^[A-Za-z0-9._:-]+$/);
    expect(root.attrs.Types.split(" ")).toEqual(["ConventionalPrinting", "ShapeCutting", "BoxFolding"]);
    // Schema order: AuditPool, Comment, GeneralID, ProductList, ResourceSet.
    const order = root.children.map((c) => c.name).filter((n, k, a) => a.indexOf(n) === k);
    expect(order).toEqual(["AuditPool", "Comment", "GeneralID", "ProductList", "ResourceSet"]);
    expect(kid(kid(kid(root, "AuditPool"), "AuditCreated"), "Header").attrs).toMatchObject({
      AgentName: "CreaseOS",
      DeviceID: "CreaseOS",
      Time: "2026-12-24T10:00:00.000Z",
    });
  });

  it("describes the product: name, quantity, finished size, structure code, board, print condition", () => {
    const inp = input();
    const d = inp.dieline;
    const root = parseXml(xjdfTicket(inp));
    const product = kid(kid(root, "ProductList"), "Product");
    expect(product.attrs).toMatchObject({ Amount: "2500", DescriptiveName: "Tea carton", IsRoot: "true", ProductType: "FoldingCarton", ExternalID: "HL-TEA-01" });
    const code = kids(product, "GeneralID").find((g) => g.attrs.IDUsage === "CreaseOS.StructureCode");
    expect(code?.attrs.IDValue).toBe(d.code);

    const intents = Object.fromEntries(kids(product, "Intent").map((n) => [n.attrs.Name, n.children[0]]));
    const [w, h, depth] = intents.LayoutIntent.attrs.FinishedDimensions.split(" ").map(Number);
    expect(w).toBeCloseTo(d.dims.L * PT, 1);
    expect(h).toBeCloseTo(d.dims.W * PT, 1);
    expect(depth).toBeCloseTo(d.dims.H * PT, 1);
    expect(intents.LayoutIntent.attrs.Sides).toBe("OneSided");
    expect(intents.MediaIntent.attrs).toMatchObject({ MediaType: "Paper", MediaQuality: d.board.name, Thickness: String(Math.round(d.board.caliper * 1000)) });
    expect(intents.ColorIntent.children[0].attrs).toMatchObject({ Surface: "Front", PrintStandard: "FOGRA51" });
    expect(intents.ProductionIntent.attrs.PrintProcess).toBe("OffsetLithography");
  });

  it("references the CF2 die file and records the handoff fields", () => {
    const root = parseXml(xjdfTicket(input()));
    const sets = Object.fromEntries(kids(root, "ResourceSet").map((s) => [s.attrs.Name, s]));
    expect(Object.keys(sets).sort()).toEqual(["Contact", "CustomerInfo", "DieLayout", "Media"]);
    const die = kid(kid(sets.DieLayout, "Resource"), "DieLayout");
    expect(kid(die, "FileSpec").attrs).toEqual({ URL: "dieline.cf2" });
    expect(die.attrs.CutBox.split(" ")).toHaveLength(4);
    expect(kid(kid(kid(sets.Contact, "Resource"), "Contact"), "Company").attrs.OrganizationName).toBe("Harbor Leaf");
    expect(kid(kid(sets.Contact, "Resource"), "Part").attrs.ContactType).toBe("Customer");
    const ids = Object.fromEntries(kids(root, "GeneralID").map((g) => [g.attrs.IDUsage, g.attrs.IDValue]));
    expect(ids["CreaseOS.ProductionRoute"]).toBe(COMPLETE.productionRoute);
    expect(ids["CreaseOS.OutputIntent"]).toBe("PSO Coated v3");
    expect(ids["CreaseOS.PDFXTarget"]).toBe("PDF/X-4");
    expect(ids["CreaseOS.TotalInkLimitPct"]).toBe("320");
    expect(ids["CreaseOS.DieFile"]).toBe("dieline.cf2");
    expect(kid(root, "Comment").text).toBe(COMPLETE.notes);
    for (const g of all(root, "GeneralID")) expect(g.attrs.IDUsage).toMatch(/^[A-Za-z0-9._:-]+$/);
  });

  it("follows the board and process: corrugated, unprinted, digital", () => {
    const corr = parseXml(xjdfTicket(input({ finishes: { process: "flexo", laminate: "none", foil: "none", special: "none", insidePrint: true, notes: "" } }, "shipping-box", "e-flute-kraft")));
    const product = kid(kid(corr, "ProductList"), "Product");
    expect(product.attrs.ProductType).toBe("CorrugatedBox");
    const media = all(corr, "MediaIntent")[0];
    expect(media.attrs).toMatchObject({ MediaType: "CorrugatedBoard", Flute: "E" });
    expect(all(corr, "SurfaceColor").map((s) => s.attrs.Surface)).toEqual(["Front", "Back"]);
    expect(all(corr, "LayoutIntent")[0].attrs.Sides).toBe("TwoSidedHeadToHead");

    const plain = parseXml(xjdfTicket(input({ finishes: { process: "none", laminate: "none", foil: "none", special: "none", insidePrint: false, notes: "" } })));
    expect(plain.attrs.Types).toBe("ShapeCutting BoxFolding");
    expect(all(plain, "ColorIntent")).toHaveLength(0);
    expect(all(plain, "LayoutIntent")[0].attrs.Sides).toBe("Unprinted");

    const digital = parseXml(xjdfTicket(input({ finishes: { process: "digital", laminate: "none", foil: "none", special: "none", insidePrint: false, notes: "" } })));
    expect(digital.attrs.Types.split(" ")[0]).toBe("DigitalPrinting");
    expect(all(digital, "ProductionIntent")).toHaveLength(0);
  });
});

describe("JDF 1.8 ticket", () => {
  it("is a well-formed ProcessGroup with linked resources", () => {
    const inp = input();
    const root = parseXml(jdfTicket(inp));
    expect(root.name).toBe("JDF");
    expect(root.attrs).toMatchObject({
      xmlns: "http://www.CIP4.org/JDFSchema_1_1",
      Type: "ProcessGroup",
      Types: "ConventionalPrinting ShapeCutting BoxFolding",
      Version: "1.8",
      Status: "Waiting",
      DescriptiveName: "Tea carton",
    });
    const order = root.children.map((c) => c.name).filter((n, k, a) => a.indexOf(n) === k);
    expect(order).toEqual(["Comment", "GeneralID", "AuditPool", "ResourcePool", "ResourceLinkPool"]);

    const pool = kid(root, "ResourcePool");
    const ids = new Set(pool.children.map((r) => r.attrs.ID));
    for (const r of pool.children) {
      expect(r.attrs.Class).toMatch(/^(Parameter|Consumable|Quantity)$/);
      expect(r.attrs.Status).toBeTruthy();
    }
    // Every link and ref points at a resource in the pool.
    for (const link of kid(root, "ResourceLinkPool").children) {
      expect(link.name.endsWith("Link")).toBe(true);
      expect(ids.has(link.attrs.rRef)).toBe(true);
      expect(pool.children.find((r) => r.attrs.ID === link.attrs.rRef)?.name).toBe(link.name.slice(0, -4));
    }
    expect(ids.has(all(root, "DieLayoutRef")[0].attrs.rRef)).toBe(true);
    expect(kid(kid(pool, "DieLayout"), "FileSpec").attrs.URL).toBe("dieline.cf2");

    const out = kids(kid(root, "ResourceLinkPool"), "ComponentLink")[0];
    expect(out.attrs).toMatchObject({ Usage: "Output", Amount: "2500" });
    const component = kid(pool, "Component");
    expect(component.attrs.ComponentType).toBe("FinalProduct");
    expect(component.attrs.Dimensions.split(" ").map(Number)[0]).toBeCloseTo(inp.dieline.dims.L * PT, 1);
    const general = Object.fromEntries(kids(root, "GeneralID").map((g) => [g.attrs.IDUsage, g.attrs.IDValue]));
    expect(general["CreaseOS.StructureCode"]).toBe(inp.dieline.code);
    expect(general["CreaseOS.PrintStandard"]).toBe("FOGRA51");
    expect(general["CreaseOS.SKU"]).toBe("HL-TEA-01");
    expect(kid(kid(kid(pool, "CustomerInfo"), "Contact"), "Company").attrs.OrganizationName).toBe("Harbor Leaf");
  });
});

describe("escaping", () => {
  it("escapes markup and drops illegal characters in every value", () => {
    expect(escapeXml(`a&b<c>"d"'e'\u0001f`)).toBe("a&amp;b&lt;c&gt;&quot;d&quot;&apos;e&apos;f");
    expect(escapeXml("a\nb\tc")).toBe("a&#10;b&#9;c");
    const nasty = `Box "A" & <B> 'C' ]]> --`;
    const inp = input({
      name: nasty,
      customer: `R&D <Ltd>`,
      sku: `SKU 1/2 "x"`,
      handoff: { ...COMPLETE, notes: "Line 1 -- </JDF> & more\nLine 2", productionRoute: `<script>&` },
      id: "id with spaces & <tags>",
    });
    for (const text of [xjdfTicket(inp), jdfTicket(inp)]) {
      const root = parseXml(text); // throws if anything leaked unescaped
      expect(root.attrs.DescriptiveName).toBe(nasty);
      expect(root.attrs.JobID).toMatch(/^[A-Za-z0-9._:-]+$/);
      expect(all(root, "Company")[0].attrs.OrganizationName).toBe("R&D <Ltd>");
      expect(kid(root, "Comment").text).toBe("Line 1 -- </JDF> & more\nLine 2");
      const route = all(root, "GeneralID").find((g) => g.attrs.IDUsage === "CreaseOS.ProductionRoute");
      expect(route?.attrs.IDValue).toBe("<script>&");
    }
    const product = kid(kid(parseXml(xjdfTicket(inp)), "ProductList"), "Product");
    expect(product.attrs.ExternalID).toMatch(/^[A-Za-z0-9._:-]+$/);
  });

  it("the test parser rejects broken XML", () => {
    expect(() => parseXml('<?xml version="1.0" encoding="UTF-8"?>\n<A><B></A>')).toThrow();
    expect(() => parseXml('<?xml version="1.0" encoding="UTF-8"?>\n<A x="1 & 2"/>')).toThrow();
    expect(() => parseXml('<?xml version="1.0" encoding="UTF-8"?>\n<A>a < b</A>')).toThrow();
    expect(() => parseXml('<?xml version="1.0" encoding="UTF-8"?>\n<A x="1" x="2"/>')).toThrow();
    expect(parseXml('<?xml version="1.0" encoding="UTF-8"?>\n<!-- c -->\n<A x="&amp;"><B/>t</A>\n').attrs.x).toBe("&");
  });
});
