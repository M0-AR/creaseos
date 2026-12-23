import { buildGs1DigitalLink } from "./gs1";

export type EccLevel = "L" | "M" | "Q" | "H";

export const ECC_LABELS: Record<EccLevel, string> = { L: "L (7%)", M: "M (15%)", Q: "Q (25%)", H: "H (30%)" };

const ECC_FORMAT_BITS: Record<EccLevel, number> = { L: 1, M: 0, Q: 3, H: 2 };
const ECC_INDEX: Record<EccLevel, number> = { L: 0, M: 1, Q: 2, H: 3 };

const ECC_CODEWORDS_PER_BLOCK: number[][] = [
  [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
];

const NUM_ERROR_CORRECTION_BLOCKS: number[][] = [
  [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
];

function rawDataModules(ver: number): number {
  let result = (16 * ver + 128) * ver + 64;
  if (ver >= 2) {
    const numAlign = Math.floor(ver / 7) + 2;
    result -= (25 * numAlign - 10) * numAlign - 55;
    if (ver >= 7) result -= 36;
  }
  return result;
}

export function totalCodewords(version: number): number {
  return Math.floor(rawDataModules(version) / 8);
}

export function dataCodewords(version: number, ecc: EccLevel): number {
  const e = ECC_INDEX[ecc];
  return totalCodewords(version) - ECC_CODEWORDS_PER_BLOCK[e][version] * NUM_ERROR_CORRECTION_BLOCKS[e][version];
}

function alignmentPositions(ver: number): number[] {
  if (ver === 1) return [];
  const numAlign = Math.floor(ver / 7) + 2;
  const step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (numAlign * 2 - 2)) * 2;
  const result = [6];
  for (let pos = ver * 4 + 10; result.length < numAlign; pos -= step) result.splice(1, 0, pos);
  return result;
}

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsDivisor(degree: number): Uint8Array {
  const result = new Uint8Array(degree);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      result[j] = gfMul(result[j], root);
      if (j + 1 < degree) result[j] ^= result[j + 1];
    }
    root = gfMul(root, 0x02);
  }
  return result;
}

function rsRemainder(data: Uint8Array, divisor: Uint8Array): Uint8Array {
  const result = new Uint8Array(divisor.length);
  for (const b of data) {
    const factor = b ^ result[0];
    result.copyWithin(0, 1);
    result[divisor.length - 1] = 0;
    for (let i = 0; i < divisor.length; i++) result[i] ^= gfMul(divisor[i], factor);
  }
  return result;
}

interface BitBuffer {
  bits: number[];
}

function pushBits(buf: BitBuffer, value: number, length: number): void {
  for (let i = length - 1; i >= 0; i--) buf.bits.push((value >>> i) & 1);
}

export interface QrMatrix {
  text: string;
  version: number;
  size: number;
  ecc: EccLevel;
  mask: number;
  modules: boolean[][];
  dataCodewords: number;
  totalCodewords: number;
  byteLength: number;
}

function utf8Bytes(text: string): number[] {
  return Array.from(new TextEncoder().encode(text));
}

export function pickVersion(byteLength: number, ecc: EccLevel): number | null {
  for (let ver = 1; ver <= 40; ver++) {
    const countBits = ver <= 9 ? 8 : 16;
    const needed = 4 + countBits + byteLength * 8;
    if (dataCodewords(ver, ecc) * 8 >= needed) return ver;
  }
  return null;
}

export function maxByteCapacity(ecc: EccLevel): { version: number; bytes: number } {
  const ver = 40;
  const bits = dataCodewords(ver, ecc) * 8 - 4 - 16;
  return { version: ver, bytes: Math.floor(bits / 8) };
}

function addEccAndInterleave(data: Uint8Array, version: number, ecc: EccLevel): Uint8Array {
  const e = ECC_INDEX[ecc];
  const numBlocks = NUM_ERROR_CORRECTION_BLOCKS[e][version];
  const blockEccLen = ECC_CODEWORDS_PER_BLOCK[e][version];
  const raw = totalCodewords(version);
  const numShortBlocks = numBlocks - (raw % numBlocks);
  const shortBlockLen = Math.floor(raw / numBlocks);

  const blocks: { dat: Uint8Array; ecc: Uint8Array }[] = [];
  const divisor = rsDivisor(blockEccLen);
  let k = 0;
  for (let i = 0; i < numBlocks; i++) {
    const datLen = shortBlockLen - blockEccLen + (i < numShortBlocks ? 0 : 1);
    const dat = data.slice(k, k + datLen);
    k += datLen;
    blocks.push({ dat, ecc: rsRemainder(dat, divisor) });
  }

  const result = new Uint8Array(raw);
  let pos = 0;
  const maxDat = Math.max(...blocks.map((b) => b.dat.length));
  for (let i = 0; i < maxDat; i++) {
    for (const b of blocks) if (i < b.dat.length) result[pos++] = b.dat[i];
  }
  for (let i = 0; i < blockEccLen; i++) {
    for (const b of blocks) result[pos++] = b.ecc[i];
  }
  return result;
}

export function encodeQr(text: string, ecc: EccLevel, forceVersion?: number): QrMatrix {
  const bytes = utf8Bytes(text);
  const version = forceVersion ?? pickVersion(bytes.length, ecc);
  if (version === null) {
    const max = maxByteCapacity(ecc);
    throw new Error(`Data is too long for a QR code at level ${ecc} (max ${max.bytes} bytes).`);
  }
  if (version < 1 || version > 40) throw new Error("QR version must be between 1 and 40.");
  const countBits = version <= 9 ? 8 : 16;
  const capacityBits = dataCodewords(version, ecc) * 8;
  const needed = 4 + countBits + bytes.length * 8;
  if (needed > capacityBits) {
    throw new Error(`Data does not fit in QR version ${version} at level ${ecc}.`);
  }

  const buf: BitBuffer = { bits: [] };
  pushBits(buf, 0b0100, 4);
  pushBits(buf, bytes.length, countBits);
  for (const b of bytes) pushBits(buf, b, 8);

  const capacity = capacityBits;
  pushBits(buf, 0, Math.min(4, capacity - buf.bits.length));
  while (buf.bits.length % 8 !== 0) buf.bits.push(0);
  for (let pad = 0xec; buf.bits.length < capacity; pad ^= 0xec ^ 0x11) pushBits(buf, pad, 8);

  const data = new Uint8Array(buf.bits.length / 8);
  for (let i = 0; i < buf.bits.length; i++) data[i >>> 3] |= buf.bits[i] << (7 - (i & 7));

  const all = addEccAndInterleave(data, version, ecc);
  const dataLenBits = all.length * 8;

  const size = version * 4 + 17;
  const modules: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const isFn: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));

  const setFn = (x: number, y: number, dark: boolean) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    modules[y][x] = dark;
    isFn[y][x] = true;
  };

  const drawFinder = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy));
        setFn(cx + dx, cy + dy, dist !== 2 && dist !== 4);
      }
    }
  };
  drawFinder(3, 3);
  drawFinder(size - 4, 3);
  drawFinder(3, size - 4);

  for (let i = 8; i < size - 8; i++) {
    if (!isFn[6][i]) setFn(i, 6, i % 2 === 0);
    if (!isFn[i][6]) setFn(6, i, i % 2 === 0);
  }

  const align = alignmentPositions(version);
  for (let i = 0; i < align.length; i++) {
    for (let j = 0; j < align.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === align.length - 1) || (i === align.length - 1 && j === 0)) continue;
      const cx = align[i];
      const cy = align[j];
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          setFn(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }
  }

  const drawFormat = (mask: number) => {
    const dataBits = (ECC_FORMAT_BITS[ecc] << 3) | mask;
    let rem = dataBits;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits = ((dataBits << 10) | rem) ^ 0x5412;
    const bit = (i: number) => ((bits >>> i) & 1) !== 0;
    for (let i = 0; i <= 5; i++) setFn(8, i, bit(i));
    setFn(8, 7, bit(6));
    setFn(8, 8, bit(7));
    setFn(7, 8, bit(8));
    for (let i = 9; i < 15; i++) setFn(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) setFn(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) setFn(8, size - 15 + i, bit(i));
    setFn(8, size - 8, true);
  };
  drawFormat(0);

  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) !== 0;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFn(a, b, dark);
      setFn(b, a, dark);
    }
  }

  const baseModules: boolean[][] = modules.map((row) => row.slice());
  let bitIndex = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!isFn[y][x] && bitIndex < dataLenBits) {
          const dark = ((all[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1) !== 0;
          baseModules[y][x] = dark;
          bitIndex++;
        }
      }
    }
  }

  const maskFn = (mask: number, x: number, y: number): boolean => {
    switch (mask) {
      case 0: return (x + y) % 2 === 0;
      case 1: return y % 2 === 0;
      case 2: return x % 3 === 0;
      case 3: return (x + y) % 3 === 0;
      case 4: return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0;
      case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
      case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
      default: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
    }
  };

  const applyMask = (mask: number): boolean[][] => {
    const out = baseModules.map((row) => row.slice());
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!isFn[y][x] && maskFn(mask, x, y)) out[y][x] = !out[y][x];
      }
    }
    return out;
  };

  const penalty = (grid: boolean[][]): number => {
    let score = 0;
    const finderA = [true, false, true, true, true, false, true, false, false, false, false];
    const finderB = [false, false, false, false, true, false, true, true, true, false, true];
    const matches = (line: boolean[], at: number, pattern: boolean[]) => {
      for (let i = 0; i < pattern.length; i++) if (line[at + i] !== pattern[i]) return false;
      return true;
    };
    const scanLine = (line: boolean[]) => {
      let runColor = false;
      let runLen = 0;
      for (const c of line) {
        if (c === runColor) {
          runLen++;
          if (runLen === 5) score += 3;
          else if (runLen > 5) score += 1;
        } else {
          runColor = c;
          runLen = 1;
        }
      }
      for (let i = 0; i + 11 <= line.length; i++) {
        if (matches(line, i, finderA) || matches(line, i, finderB)) score += 40;
      }
    };
    for (const row of grid) scanLine(row);
    for (let x = 0; x < size; x++) scanLine(grid.map((row) => row[x]));
    for (let y = 0; y < size - 1; y++) {
      for (let x = 0; x < size - 1; x++) {
        const c = grid[y][x];
        if (c === grid[y][x + 1] && c === grid[y + 1][x] && c === grid[y + 1][x + 1]) score += 3;
      }
    }
    let dark = 0;
    for (const row of grid) for (const c of row) if (c) dark++;
    const total = size * size;
    score += Math.floor(Math.abs(dark / total - 0.5) * 20) * 10;
    return score;
  };

  let bestMask = 0;
  let bestScore = Infinity;
  const grids: boolean[][][] = [];
  for (let mask = 0; mask < 8; mask++) {
    const grid = applyMask(mask);
    grids.push(grid);
    const s = penalty(grid);
    if (s < bestScore) {
      bestScore = s;
      bestMask = mask;
    }
  }
  drawFormat(bestMask);
  // Re-apply the chosen mask on top of the final format modules.
  const finalGrid = grids[bestMask].map((row, y) => row.map((v, x) => (isFn[y][x] ? modules[y][x] : v)));

  return {
    text,
    version,
    size,
    ecc,
    mask: bestMask,
    modules: finalGrid,
    dataCodewords: data.length,
    totalCodewords: rawDataModules(version) / 8,
    byteLength: bytes.length,
  };
}

export type QrPayloadType = "link" | "text" | "wifi" | "contact" | "email" | "phone" | "gs1";

export function qrPayload(type: QrPayloadType, fields: Record<string, string>): string {
  const esc = (v: string) => v.replace(/([\\;,:"])/g, "\\$1");
  switch (type) {
    case "link": {
      const v = (fields.link ?? "").trim();
      if (!v) return "";
      return /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(v) ? v : `https://${v}`;
    }
    case "text":
      return fields.text ?? "";
    case "wifi": {
      const ssid = fields.ssid ?? "";
      if (!ssid) return "";
      const security = fields.security || "WPA";
      const parts = [`T:${security === "nopass" ? "nopass" : security}`, `S:${esc(ssid)}`];
      if (security !== "nopass" && fields.password) parts.push(`P:${esc(fields.password)}`);
      if (fields.hidden === "true") parts.push("H:true");
      return `WIFI:${parts.join(";")};;`;
    }
    case "contact": {
      const name = fields.name ?? "";
      if (!name.trim()) return "";
      const [first, ...rest] = name.trim().split(/\s+/);
      const lines = ["BEGIN:VCARD", "VERSION:3.0", `N:${rest.join(" ")};${first};;;`, `FN:${name}`];
      if (fields.org) lines.push(`ORG:${fields.org}`);
      if (fields.title) lines.push(`TITLE:${fields.title}`);
      if (fields.phone) lines.push(`TEL;TYPE=CELL:${fields.phone}`);
      if (fields.email) lines.push(`EMAIL:${fields.email}`);
      if (fields.url) lines.push(`URL:${fields.url}`);
      lines.push("END:VCARD");
      return lines.join("\n");
    }
    case "email": {
      const to = fields.email ?? "";
      if (!to) return "";
      const q = new URLSearchParams();
      if (fields.subject) q.set("subject", fields.subject);
      if (fields.body) q.set("body", fields.body);
      const query = q.toString();
      return `mailto:${to}${query ? `?${query}` : ""}`;
    }
    case "phone": {
      const number = fields.phone ?? "";
      return number ? `tel:${number.replace(/\s+/g, "")}` : "";
    }
    case "gs1":
      return buildGs1DigitalLink({
        domain: fields.gs1Domain,
        gtin: fields.gtin,
        cpv: fields.cpv,
        lot: fields.lot,
        serial: fields.serial,
        expiry: fields.expiry,
      }).uri;
  }
}

export interface QrStyle {
  fg: string;
  bg: string;
  moduleShape: "square" | "rounded" | "dots";
  dotSize: number;
  quietModules: number;
  frame: boolean;
  caption: string;
  frameColor: string;
  captionColor: string;
  logoDataUrl: string | null;
  logoMode: "centre" | "blend";
  logoPercent: number;
  transparent: boolean;
}

export function defaultQrStyle(): QrStyle {
  return {
    fg: "#111111",
    bg: "#ffffff",
    moduleShape: "square",
    dotSize: 1,
    quietModules: 4,
    frame: false,
    caption: "",
    frameColor: "#4c1d95",
    captionColor: "#ffffff",
    logoDataUrl: null,
    logoMode: "centre",
    logoPercent: 22,
    transparent: false,
  };
}

export interface QrGeometry {
  moduleMm: number;
  modules: number;
  codeSizeMm: number;
  quietMm: number;
  captionH: number;
  framePad: number;
  widthMm: number;
  heightMm: number;
  logoBox: { x: number; y: number; size: number } | null;
}

export function qrGeometry(matrix: QrMatrix, style: QrStyle, pdfWidthMm: number): QrGeometry {
  const captionH = style.caption.trim() ? pdfWidthMm * 0.16 : 0;
  const codeArea = pdfWidthMm - captionH;
  const totalModules = matrix.size + style.quietModules * 2;
  const moduleMm = codeArea / totalModules;
  const quietMm = moduleMm * style.quietModules;
  const logoBox = style.logoDataUrl
    ? (() => {
        const size = Math.min(codeArea * (style.logoPercent / 100), matrix.size * moduleMm * 0.34);
        return { x: (pdfWidthMm - size) / 2, y: (codeArea - size) / 2, size };
      })()
    : null;
  return {
    moduleMm,
    modules: matrix.size,
    codeSizeMm: matrix.size * moduleMm,
    quietMm,
    captionH,
    framePad: 0,
    widthMm: pdfWidthMm,
    heightMm: pdfWidthMm + captionH,
    logoBox,
  };
}

export function qrMinWidthMm(matrix: QrMatrix): number {
  return (matrix.size + 8) * 0.5;
}

const n3 = (v: number) => String(Math.round(v * 1000) / 1000);

function isFinderZone(x: number, y: number, size: number): boolean {
  const inTL = x < 7 && y < 7;
  const inTR = x >= size - 7 && y < 7;
  const inBL = x < 7 && y >= size - 7;
  return inTL || inTR || inBL;
}

function finderCell(x: number, y: number, size: number): boolean | null {
  let lx = x;
  let ly = y;
  if (x >= size - 7) lx = x - (size - 7);
  if (y >= size - 7) ly = y - (size - 7);
  if (!isFinderZone(x, y, size)) return null;
  if (lx === 0 || lx === 6 || ly === 0 || ly === 6) return true;
  if (lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4) return true;
  return false;
}

export function qrToSvg(matrix: QrMatrix, style: QrStyle, opts: { widthMm?: number; includeBackground?: boolean } = {}): string {
  const widthMm = Math.max(opts.widthMm ?? 40, 1);
  const g = qrGeometry(matrix, style, widthMm);
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n3(g.widthMm)}mm" height="${n3(g.heightMm)}mm" viewBox="0 0 ${n3(g.widthMm)} ${n3(g.heightMm)}">`,
  ];
  if (!style.transparent && (opts.includeBackground ?? true)) {
    parts.push(`<rect width="${n3(g.widthMm)}" height="${n3(g.heightMm)}" fill="${style.bg}"/>`);
  }
  const ox = g.quietMm;
  const oy = g.quietMm;

  if (style.frame) {
    parts.push(
      `<rect x="${n3(g.quietMm * 0.35)}" y="${n3(g.quietMm * 0.35)}" width="${n3(g.widthMm - g.quietMm * 0.7)}" height="${n3(widthMm - g.quietMm * 0.7)}" rx="${n3(g.quietMm * 0.6)}" fill="none" stroke="${style.frameColor}" stroke-width="${n3(g.quietMm * 0.28)}"/>`,
    );
  }

  const logo = g.logoBox;
  const inLogo = (cx: number, cy: number) =>
    logo ? cx >= logo.x && cx <= logo.x + logo.size && cy >= logo.y && cy <= logo.y + logo.size : false;

  const mod = g.moduleMm;
  const dot = mod * Math.min(1, Math.max(0.4, style.dotSize));

  if (style.moduleShape === "square") {
    let d = "";
    for (let y = 0; y < matrix.size; y++) {
      for (let x = 0; x < matrix.size; x++) {
        if (!matrix.modules[y][x]) continue;
        const cx = ox + x * mod + mod / 2;
        const cy = oy + y * mod + mod / 2;
        if (inLogo(cx, cy)) continue;
        d += `M${n3(ox + x * mod)} ${n3(oy + y * mod)}h${n3(mod)}v${n3(mod)}h-${n3(mod)}z`;
      }
    }
    parts.push(`<path d="${d}" fill="${style.fg}"/>`);
  } else if (style.moduleShape === "rounded") {
    const r = mod * 0.32 * Math.min(1, style.dotSize);
    let d = "";
    for (let y = 0; y < matrix.size; y++) {
      for (let x = 0; x < matrix.size; x++) {
        if (!matrix.modules[y][x]) continue;
        const cx = ox + x * mod + mod / 2;
        const cy = oy + y * mod + mod / 2;
        if (inLogo(cx, cy)) continue;
        const px = ox + x * mod + (mod - dot) / 2;
        const py = oy + y * mod + (mod - dot) / 2;
        d += `M${n3(px + r)} ${n3(py)}h${n3(dot - 2 * r)}a${n3(r)} ${n3(r)} 0 0 1 ${n3(r)} ${n3(r)}v${n3(dot - 2 * r)}a${n3(r)} ${n3(r)} 0 0 1 ${n3(-r)} ${n3(r)}h${n3(-(dot - 2 * r))}a${n3(r)} ${n3(r)} 0 0 1 ${n3(-r)} ${n3(-r)}v${n3(-(dot - 2 * r))}a${n3(r)} ${n3(r)} 0 0 1 ${n3(r)} ${n3(-r)}z`;
      }
    }
    parts.push(`<path d="${d}" fill="${style.fg}"/>`);
  } else {
    let d = "";
    const rad = dot / 2;
    for (let y = 0; y < matrix.size; y++) {
      for (let x = 0; x < matrix.size; x++) {
        if (!matrix.modules[y][x]) continue;
        const cx = ox + x * mod + mod / 2;
        const cy = oy + y * mod + mod / 2;
        if (inLogo(cx, cy)) continue;
        if (isFinderZone(x, y, matrix.size)) {
          const cell = finderCell(x, y, matrix.size);
          if (cell) d += `M${n3(ox + x * mod)} ${n3(oy + y * mod)}h${n3(mod)}v${n3(mod)}h-${n3(mod)}z`;
          continue;
        }
        d += `M${n3(cx - rad)} ${n3(cy)}a${n3(rad)} ${n3(rad)} 0 1 0 ${n3(2 * rad)} 0a${n3(rad)} ${n3(rad)} 0 1 0 ${n3(-2 * rad)} 0z`;
      }
    }
    parts.push(`<path d="${d}" fill="${style.fg}"/>`);
  }

  if (logo && style.logoDataUrl) {
    if (style.logoMode === "centre") {
      parts.push(
        `<rect x="${n3(logo.x)}" y="${n3(logo.y)}" width="${n3(logo.size)}" height="${n3(logo.size)}" rx="${n3(logo.size * 0.14)}" fill="${style.bg === "transparent" ? "#ffffff" : style.bg}"/>`,
      );
    }
    if (style.logoDataUrl.startsWith("data:image/svg+xml")) {
      const inner = logo.size * 0.92;
      parts.push(
        `<image href="${style.logoDataUrl}" x="${n3(logo.x + (logo.size - inner) / 2)}" y="${n3(logo.y + (logo.size - inner) / 2)}" width="${n3(inner)}" height="${n3(inner)}" preserveAspectRatio="xMidYMid meet"/>`,
      );
    } else {
      const inner = logo.size * 0.92;
      parts.push(
        `<image href="${style.logoDataUrl}" x="${n3(logo.x + (logo.size - inner) / 2)}" y="${n3(logo.y + (logo.size - inner) / 2)}" width="${n3(inner)}" height="${n3(inner)}" preserveAspectRatio="xMidYMid meet"/>`,
      );
    }
  }

  if (style.caption.trim()) {
    parts.push(
      `<rect x="0" y="${n3(widthMm)}" width="${n3(widthMm)}" height="${n3(g.captionH)}" fill="${style.frameColor}"/>`,
      `<text x="${n3(widthMm / 2)}" y="${n3(widthMm + g.captionH * 0.68)}" font-family="ui-sans-serif, system-ui, sans-serif" font-size="${n3(g.captionH * 0.5)}" font-weight="600" text-anchor="middle" fill="${style.captionColor}">${style.caption
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")}</text>`,
    );
  }
  parts.push("</svg>", "");
  return parts.join("\n");
}

export function qrToPng(matrix: QrMatrix, style: QrStyle, pixelWidth: number): string {
  const widthMm = 50;
  const g = qrGeometry(matrix, style, widthMm);
  const scale = pixelWidth / g.widthMm;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(g.widthMm * scale));
  canvas.height = Math.max(1, Math.round(g.heightMm * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is unavailable in this browser.");
  const px = (v: number) => v * scale;
  if (!style.transparent) {
    ctx.fillStyle = style.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.fillStyle = style.fg;
  const modPx = g.moduleMm * scale;
  const dotPx = modPx * Math.min(1, Math.max(0.4, style.dotSize));
  const logo = g.logoBox;
  const inLogo = (cx: number, cy: number) =>
    logo ? cx >= px(logo.x) && cx <= px(logo.x + logo.size) && cy >= px(logo.y) && cy <= px(logo.y + logo.size) : false;
  for (let y = 0; y < matrix.size; y++) {
    for (let x = 0; x < matrix.size; x++) {
      if (!matrix.modules[y][x]) continue;
      const cx = px(g.quietMm + x * g.moduleMm + g.moduleMm / 2);
      const cy = px(g.quietMm + y * g.moduleMm + g.moduleMm / 2);
      if (inLogo(cx, cy)) continue;
      if (style.moduleShape === "square") {
        ctx.fillRect(
          Math.round(px(g.quietMm + x * g.moduleMm)),
          Math.round(px(g.quietMm + y * g.moduleMm)),
          Math.ceil(modPx),
          Math.ceil(modPx),
        );
      } else {
        ctx.beginPath();
        ctx.arc(cx, cy, dotPx / 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  if (style.frame) {
    ctx.strokeStyle = style.frameColor;
    ctx.lineWidth = px(g.quietMm * 0.28);
    const f = px(g.quietMm * 0.35);
    const w = px(widthMm) - 2 * f;
    ctx.beginPath();
    ctx.roundRect(f, f, w, w, px(g.quietMm * 0.6));
    ctx.stroke();
  }
  if (style.caption.trim()) {
    ctx.fillStyle = style.frameColor;
    ctx.fillRect(0, px(widthMm), canvas.width, px(g.captionH));
    ctx.fillStyle = style.captionColor;
    ctx.font = `600 ${px(g.captionH * 0.5)}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(style.caption, canvas.width / 2, px(widthMm + g.captionH * 0.52));
  }
  return canvas.toDataURL("image/png");
}

export async function qrToPdf(matrix: QrMatrix, style: QrStyle, widthMm: number): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const mm = 72 / 25.4;
  const g = qrGeometry(matrix, style, widthMm);
  const page = doc.addPage([g.widthMm * mm, g.heightMm * mm]);
  const hex = (v: string) => {
    const clean = v.replace("#", "");
    const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
    return rgb(
      parseInt(full.slice(0, 2), 16) / 255,
      parseInt(full.slice(2, 4), 16) / 255,
      parseInt(full.slice(4, 6), 16) / 255,
    );
  };
  const fg = hex(style.fg);
  if (!style.transparent) {
    page.drawRectangle({ x: 0, y: 0, width: g.widthMm * mm, height: g.heightMm * mm, color: hex(style.bg) });
  }
  const mod = g.moduleMm;
  const logo = g.logoBox;
  const inLogo = (cx: number, cy: number) =>
    logo ? cx >= logo.x && cx <= logo.x + logo.size && cy >= logo.y && cy <= logo.y + logo.size : false;
  for (let y = 0; y < matrix.size; y++) {
    for (let x = 0; x < matrix.size; x++) {
      if (!matrix.modules[y][x]) continue;
      const mx = g.quietMm + x * mod;
      const my = g.quietMm + y * mod;
      if (inLogo(mx + mod / 2, my + mod / 2)) continue;
      const size = style.moduleShape === "square" ? mod : mod * Math.min(1, Math.max(0.4, style.dotSize));
      const off = (mod - size) / 2;
      if (style.moduleShape === "dots" && !isFinderZone(x, y, matrix.size)) {
        page.drawCircle({ x: (mx + mod / 2) * mm, y: (g.heightMm - my - mod / 2) * mm, size: (size / 2) * mm, color: fg });
      } else {
        page.drawRectangle({
          x: (mx + off) * mm,
          y: (g.heightMm - my - off - size) * mm,
          width: size * mm,
          height: size * mm,
          color: fg,
        });
      }
    }
  }
  if (style.frame) {
    page.drawRectangle({
      x: g.quietMm * 0.35 * mm,
      y: (g.heightMm - (g.quietMm * 0.35 + widthMm - g.quietMm * 0.7)) * mm,
      width: (widthMm - g.quietMm * 0.7) * mm,
      height: (widthMm - g.quietMm * 0.7) * mm,
      borderColor: hex(style.frameColor),
      borderWidth: g.quietMm * 0.28 * mm,
    });
  }
  if (style.caption.trim()) {
    const size = g.captionH * 0.5 * mm;
    const w = font.widthOfTextAtSize(style.caption, size);
    page.drawRectangle({
      x: 0,
      y: (g.heightMm - widthMm - g.captionH) * mm,
      width: g.widthMm * mm,
      height: g.captionH * mm,
      color: hex(style.frameColor),
    });
    page.drawText(style.caption, {
      x: (g.widthMm * mm - w) / 2,
      y: (g.heightMm - widthMm - g.captionH * 0.72) * mm,
      size,
      font,
      color: hex(style.captionColor),
    });
  }
  if (style.logoDataUrl) {
    try {
      const blob = await (await fetch(style.logoDataUrl)).blob();
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const img = style.logoDataUrl.startsWith("data:image/svg+xml")
        ? null
        : style.logoDataUrl.startsWith("data:image/png")
          ? await doc.embedPng(bytes)
          : await doc.embedJpg(bytes);
      if (img && logo) {
        if (style.logoMode === "centre") {
          page.drawRectangle({
            x: logo.x * mm,
            y: (g.heightMm - logo.y - logo.size) * mm,
            width: logo.size * mm,
            height: logo.size * mm,
            color: hex(style.bg === "transparent" ? "#ffffff" : style.bg),
          });
        }
        const inner = logo.size * 0.92;
        const dims = img.scale(1);
        const k = Math.min((inner * mm) / dims.width, (inner * mm) / dims.height);
        page.drawImage(img, {
          x: (logo.x + (logo.size - inner) / 2) * mm,
          y: (g.heightMm - (logo.y + logo.size - (logo.size - inner) / 2)) * mm,
          width: dims.width * k,
          height: dims.height * k,
        });
      }
    } catch {
      // Logo embedding failed; the code stays scannable without it.
    }
  }
  return doc.save();
}
