// Renders a product image of every structure wearing a sample brand, from the built site's mockup tool.
//
//   1. build the site (NEXT_PUBLIC_BASE_PATH=/creaseos/app npm run build) and serve out/ so that
//      http://127.0.0.1:4174/creaseos/app/ is the app (see BASE below),
//   2. node scripts/render-packs.mjs [ids…]
//
// Writes public/packs/<id>.webp (large, transparent), public/packs/<id>-sm.webp (card size),
// public/packs/scenes/<name>.webp (scene shots for the home page) and src/lib/packs-manifest.json.
// Needs Playwright (PLAYWRIGHT env var points at its package) and ImageMagick for WebP.
//
// How the committed images were made:
//   SCENE=pure-white SCENE_SHOTS='[...]'  node scripts/render-packs.mjs            (every structure + 8 scene shots)
//   SCENE=overhead-flat  node scripts/render-packs.mjs <flat ids>                  (packs under 3 mm tall when folded)
//   SCENE=overhead-flat FOLD0="<ids>" node scripts/render-packs.mjs <ids>          (folded cards shown as open spreads:
//     greeting-card tri-fold-card gate-fold-card concertina-card tea-sachet flat-bag sock-hanger)
// Serve the build with a plain static server (not `next dev`: its hot reload interrupts the page loads).
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const BASE = process.env.BASE || "http://127.0.0.1:4174/creaseos/app";
const ROOT = new URL("..", import.meta.url).pathname;
const OUT = join(ROOT, "public/packs");
const LG = 720; // large image height in px
const SM = 240; // card image height in px
// Scene shots go to public/packs/scenes, or another folder under public/packs (SHOT_DIR=showcase).
const SHOT_DIR = process.env.SHOT_DIR || "scenes";
mkdirSync(join(OUT, SHOT_DIR), { recursive: true });

const manifestPath = join(ROOT, "src/lib/packs-manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const data = JSON.parse(readFileSync(join(ROOT, "docs/assets/data.json"), "utf8"));
const only = process.argv.slice(2);
// ONLY_SHOTS=1 renders just the scene shots, no product photos.
const ids = process.env.ONLY_SHOTS ? [] : only.length ? only : data.structures.map((s) => s.id);

/** Scene shots for the home page gallery: [file name, structure, scene, brand or "auto"]. */
const SCENE_SHOTS = JSON.parse(process.env.SCENE_SHOTS || "[]");

function toWebp(png, file, height) {
  // trim the transparent margin, scale to the target height, keep alpha
  execFileSync("convert", [png, "-trim", "+repage", "-resize", `x${height}`, "-quality", "88", "-define", "webp:alpha-quality=95", file]);
  return execFileSync("identify", ["-format", "%w %h", file]).toString().trim().split(" ").map(Number);
}

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 1 });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

async function shot(params, size, transparent) {
  const q = new URLSearchParams({ automation: "1", clean: "1", ...params });
  await page.goto(`${BASE}/tools/packaging-mockup-tool/?${q}`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__creaseosMockup, null, { timeout: 30000 });
  await page.evaluate(() => window.__creaseosMockup.ready);
  const url = await page.evaluate(([s, t]) => window.__creaseosMockup.capture(s, { transparent: t }), [size, transparent]);
  if (!url || !url.startsWith("data:image/png")) throw new Error("no capture");
  const tmp = join(OUT, ".tmp.png");
  writeFileSync(tmp, Buffer.from(url.split(",")[1], "base64"));
  return tmp;
}

let done = 0;
for (const id of ids) {
  try {
    const brand = "auto";
    // FOLD0 lists structures shown as their open spread (folded cards whose closed layers would overlap).
    const fold0 = (process.env.FOLD0 || "").split(/[ ,]+/).includes(id);
    const tmp = await shot({ structure: id, scene: process.env.SCENE || "studio-white", brand, ...(fold0 ? { fold: "0" } : {}) }, 1400, true);
    const [w, h] = toWebp(tmp, join(OUT, `${id}.webp`), LG);
    toWebp(tmp, join(OUT, `${id}-sm.webp`), SM);
    const used = await page.evaluate(() => window.__creaseosMockup.brand ?? "");
    manifest[id] = { w, h, brand: used };
    done++;
    if (done % 10 === 0) console.log(`${done}/${ids.length}`);
  } catch (e) {
    console.log(`failed ${id}: ${e.message}`);
  }
}
for (const [name, structure, scene, brand] of SCENE_SHOTS) {
  try {
    const tmp = await shot({ structure, scene, brand }, 1600, false);
    execFileSync("convert", [tmp, "-resize", "1200x", "-quality", "84", join(OUT, SHOT_DIR, `${name}.webp`)]);
  } catch (e) {
    console.log(`failed scene ${name}: ${e.message}`);
  }
}
rmSync(join(OUT, ".tmp.png"), { force: true });
writeFileSync(manifestPath, JSON.stringify(Object.fromEntries(Object.entries(manifest).sort()), null, 1) + "\n");
await browser.close();
console.log(`rendered ${done} of ${ids.length}; page errors: ${errors.length}`);
if (errors.length) console.log(errors.slice(0, 5).join("\n"));
