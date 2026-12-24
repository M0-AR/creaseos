/**
 * Writes docs/llms.txt, served at https://m0-ar.github.io/creaseos/llms.txt.
 * Counts, families, boards, tools and the structure list come from the code.
 * Run: npx jiti scripts/gen-llms.ts
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { BOARDS, CATEGORY_LABELS, STRUCTURES } from "../src/lib/engine/index";
import type { CategoryId } from "../src/lib/engine/index";
import { INDUSTRIES } from "../src/lib/content/industries";
import { GLOSSARY } from "../src/lib/content/glossary";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const APP = "https://m0-ar.github.io/creaseos/app/";
const page = (path: string) => `${APP}${path.replace(/^\//, "")}`;

/** Title and description from a tool page's static metadata. */
function readTools(): { slug: string; title: string; description: string }[] {
  const dir = join(ROOT, "src/app/tools");
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const source = readFileSync(join(dir, entry.name, "page.tsx"), "utf8");
      const title = source.match(/title:\s*"([^"]+)"/)?.[1] ?? entry.name;
      const description = source.match(/description:\s*"([^"]+)"/)?.[1] ?? "";
      return { slug: entry.name, title, description };
    })
    .sort((a, b) => a.title.localeCompare(b.title));
}

function build(): string {
  const tools = readTools();
  const families = [...new Set(STRUCTURES.map((s) => s.category))];
  const kinds = new Map<string, number>();
  for (const b of BOARDS) kinds.set(b.kind, (kinds.get(b.kind) ?? 0) + 1);
  const calipers = BOARDS.map((b) => b.caliper);
  const coded = STRUCTURES.filter((s) => /^(ECMA|FEFCO)\b/.test(s.code)).length;

  const lines: string[] = [];
  lines.push("# CreaseOS", "");
  lines.push(
    "> CreaseOS is a free packaging dieline tool that runs in the browser. It draws true-scale dielines from inside dimensions and board caliper, folds them in 3D, lays out artwork, checks it for print and exports SVG, DXF, PDF, PNG and GLB. No account; files stay on the device. English and Arabic.",
    "",
  );
  lines.push(`App: ${APP}`, "");

  lines.push("## Key facts", "");
  lines.push(`- Structures: ${STRUCTURES.length} across ${families.length} families (${coded} carry an ECMA or FEFCO code)`);
  lines.push(
    `- Boards: ${BOARDS.length} (${[...kinds].map(([kind, n]) => `${n} ${kind}`).join(", ")}), caliper ${Math.min(...calipers)}–${Math.max(...calipers)} mm`,
  );
  lines.push(`- Tools: ${tools.length} (${tools.map((t) => t.title).join(", ")})`);
  lines.push(`- Industry guides: ${INDUSTRIES.length}; glossary terms: ${GLOSSARY.length}`);
  lines.push("- Units: millimetres. Cut lines red and solid, crease lines blue and dashed.", "");

  lines.push("## Main pages", "");
  lines.push(`- [Dieline library](${page("dielines/")}): every structure with a flat blank, 3D fold and board list`);
  lines.push(`- [Studio](${page("studio/")}): artwork layers, print checks and a printer handoff pack`);
  lines.push(`- [Tools](${page("tools/")}): all free tools`);
  lines.push(`- [Learn](${page("learn/")}): short guides for dielines, artwork and print`);
  lines.push(`- [Packaging by industry](${page("industries/")}): what each trade packs, which structures and boards to use, and the rules for 2026–2027`);
  lines.push(`- [Glossary](${page("glossary/")}): packaging terms in plain words`, "");

  lines.push("## Tools", "");
  for (const t of tools) lines.push(`- [${t.title}](${page(`tools/${t.slug}/`)})${t.description ? `: ${t.description}` : ""}`);
  lines.push("");

  lines.push("## Industry guides", "");
  for (const g of INDUSTRIES) lines.push(`- [${g.name}](${page(`industries/${g.id}/`)}): ${g.summary}`);
  lines.push("");

  lines.push("## Boards", "");
  for (const b of BOARDS) lines.push(`- ${b.name} (${b.kind}, ${b.caliper} mm): ${b.note}`);
  lines.push("");

  lines.push("## Structures by family", "");
  for (const family of families) {
    const members = STRUCTURES.filter((s) => s.category === family);
    lines.push(`### ${CATEGORY_LABELS[family as CategoryId]} (${members.length})`, "");
    for (const s of members) lines.push(`- [${s.name}](${page(`dielines/${s.id}/`)}) — ${s.code}`);
    lines.push("");
  }
  return lines.join("\n");
}

const out = join(ROOT, "docs/llms.txt");
writeFileSync(out, build());
console.log(`Wrote ${out}`);
