export type BarcodeSymbology = "ean13" | "upca" | "itf14" | "code128" | "code39" | "itf";

export interface SymbologyMeta {
  id: BarcodeSymbology;
  label: string;
  use: string;
  hint: string;
  defaultX: number;
  defaultHeight: number;
  defaultQuiet: { left: number; right: number };
  magnification: boolean;
  digits: boolean;
}

export const SYMBOLOGIES: SymbologyMeta[] = [
  {
    id: "ean13",
    label: "EAN-13",
    use: "Retail worldwide",
    hint: "12 digits (check digit added) or 13 digits (verified).",
    defaultX: 0.33,
    defaultHeight: 22.85,
    defaultQuiet: { left: 11, right: 7 },
    magnification: true,
    digits: true,
  },
  {
    id: "upca",
    label: "UPC-A",
    use: "Retail US & Canada",
    hint: "11 digits (check digit added) or 12 digits (verified).",
    defaultX: 0.33,
    defaultHeight: 22.85,
    defaultQuiet: { left: 9, right: 9 },
    magnification: true,
    digits: true,
  },
  {
    id: "itf14",
    label: "ITF-14",
    use: "Shipping cases",
    hint: "13 digits (check digit added) or 14 digits (verified).",
    defaultX: 0.635,
    defaultHeight: 31.75,
    defaultQuiet: { left: 10, right: 10 },
    magnification: false,
    digits: true,
  },
  {
    id: "code128",
    label: "Code 128",
    use: "SKUs and logistics",
    hint: "Printable ASCII. Digits are packed two per symbol.",
    defaultX: 0.33,
    defaultHeight: 15,
    defaultQuiet: { left: 10, right: 10 },
    magnification: false,
    digits: true,
  },
  {
    id: "code39",
    label: "Code 39",
    use: "Industrial labels",
    hint: "A–Z, 0–9, space and - . $ / + %. Extended mode accepts full ASCII.",
    defaultX: 0.33,
    defaultHeight: 15,
    defaultQuiet: { left: 10, right: 10 },
    magnification: false,
    digits: true,
  },
  {
    id: "itf",
    label: "Interleaved 2 of 5",
    use: "Warehouse cartons",
    hint: "An even number of digits.",
    defaultX: 0.33,
    defaultHeight: 15,
    defaultQuiet: { left: 10, right: 10 },
    magnification: false,
    digits: true,
  },
];

export function getSymbology(id: BarcodeSymbology): SymbologyMeta {
  return SYMBOLOGIES.find((s) => s.id === id) ?? SYMBOLOGIES[0];
}

export interface BarcodeOptions {
  symbology: BarcodeSymbology;
  value: string;
  magnification: number;
  moduleWidth: number;
  barHeight: number;
  quietZone: "standard" | "custom" | "none";
  quietModules: number;
  bwr: number;
  bearerBars: boolean;
  mod43: boolean;
  extended: boolean;
  barsColor: string;
  bgColor: string;
  transparent: boolean;
  showDigits: boolean;
  lightMargin: boolean;
}

export function defaultBarcodeOptions(symbology: BarcodeSymbology): BarcodeOptions {
  const meta = getSymbology(symbology);
  return {
    symbology,
    value: "",
    magnification: 100,
    moduleWidth: meta.defaultX,
    barHeight: meta.defaultHeight,
    quietZone: "standard",
    quietModules: 10,
    bwr: 0,
    bearerBars: symbology === "itf14",
    mod43: false,
    extended: false,
    barsColor: "#111111",
    bgColor: "#ffffff",
    transparent: false,
    showDigits: true,
    lightMargin: false,
  };
}

export interface EncodeResult {
  ok: true;
  symbology: BarcodeSymbology;
  value: string;
  bits: string;
  guard: string;
  text: { left: string; center: string; right: string };
}

export interface EncodeError {
  ok: false;
  error: string;
}

const L_CODES = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
const R_CODES = L_CODES.map((code) => code.replace(/[01]/g, (b) => (b === "0" ? "1" : "0")));
const G_CODES = R_CODES.map((code) => code.split("").reverse().join(""));
const PARITY = ["AAAAAA", "AABABB", "AABBAB", "AABBBA", "ABAABB", "ABBAAB", "ABBBAA", "ABABAB", "ABABBA", "ABBABA"];

function digitsOnly(value: string): string {
  return value.replace(/[\s-]/g, "");
}

export function gtinCheckDigit(data: string): number {
  let sum = 0;
  for (let i = 0; i < data.length; i++) {
    const d = Number(data[data.length - 1 - i]);
    sum += d * (i % 2 === 0 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10;
}

const CODE128_PATTERNS = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
  "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
  "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
  "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
  "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
  "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
  "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
  "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141",
  "114131", "311141", "411131", "211412", "211214", "211232", "2331112",
];

const CODE39_TABLE: Record<string, string> = {
  "0": "000110100", "1": "100100001", "2": "001100001", "3": "101100000", "4": "000110001",
  "5": "100110000", "6": "001110000", "7": "000100101", "8": "100100100", "9": "001100100",
  A: "100001001", B: "001001001", C: "101001000", D: "000011001", E: "100011000", F: "001011000",
  G: "000001101", H: "100001100", I: "001001100", J: "000011100", K: "100000011", L: "001000011",
  M: "101000010", N: "000010011", O: "100010010", P: "001010010", Q: "000000111", R: "100000110",
  S: "001000110", T: "000010110", U: "110000001", V: "011000001", W: "111000000", X: "010010001",
  Y: "110010000", Z: "011010000", "-": "010000101", ".": "110000100", " ": "011000100",
  $: "010101000", "/": "010100010", "+": "010001010", "%": "000101010", "*": "010010100",
};

const CODE39_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%";

const ITF_PATTERNS = ["00110", "10001", "01001", "11000", "00101", "10100", "01100", "00011", "10010", "01010"];

function expandCode39Extended(text: string): string | null {
  let out = "";
  for (const ch of text) {
    const c = ch.charCodeAt(0);
    if (c > 127) return null;
    if (c === 0) out += "%U";
    else if (c >= 1 && c <= 26) out += "$" + String.fromCharCode(64 + c);
    else if (c >= 27 && c <= 31) out += "%" + String.fromCharCode(65 + c - 27);
    else if (c === 32) out += " ";
    else if (c >= 33 && c <= 44) out += "/" + String.fromCharCode(65 + c - 33);
    else if (c === 45) out += "-";
    else if (c === 46) out += ".";
    else if (c === 47) out += "/O";
    else if (c >= 48 && c <= 57) out += String.fromCharCode(c);
    else if (c === 58) out += "/Z";
    else if (c >= 59 && c <= 63) out += "%" + String.fromCharCode(70 + c - 59);
    else if (c === 64) out += "%V";
    else if (c >= 65 && c <= 90) out += String.fromCharCode(c);
    else if (c >= 91 && c <= 95) out += "%" + String.fromCharCode(75 + c - 91);
    else if (c === 96) out += "%W";
    else if (c >= 97 && c <= 122) out += "+" + String.fromCharCode(65 + c - 97);
    else if (c >= 123 && c <= 126) out += "%" + String.fromCharCode(80 + c - 123);
    else if (c === 127) out += "%T";
  }
  return out;
}

function encodeItfModules(digits: string): string {
  let bits = "1010";
  for (let i = 0; i < digits.length; i += 2) {
    const barPattern = ITF_PATTERNS[Number(digits[i])];
    const spacePattern = ITF_PATTERNS[Number(digits[i + 1])];
    for (let k = 0; k < 5; k++) {
      const bar = barPattern[k] === "1" ? 3 : 1;
      const space = spacePattern[k] === "1" ? 3 : 1;
      bits += "1".repeat(bar) + "0".repeat(space);
    }
  }
  return bits + "11101";
}

function encodeCode39(text: string, mod43: boolean): EncodeResult | EncodeError {
  if (!text) return { ok: false, error: "Enter a value to encode." };
  let full = text;
  if (mod43) {
    let sum = 0;
    for (const ch of full) sum += CODE39_CHARS.indexOf(ch);
    full += CODE39_CHARS[sum % 43];
  }
  for (const ch of full) {
    if (!(ch in CODE39_TABLE) || ch === "*") {
      return { ok: false, error: `Code 39 can't encode "${ch}". Use A–Z, 0–9, space or - . $ / + %.` };
    }
  }
  const seq = `*${full}*`;
  let bits = "";
  let guard = "";
  seq.split("").forEach((ch, i) => {
    if (i > 0) {
      bits += "0";
      guard += "0";
    }
    const pattern = CODE39_TABLE[ch];
    for (let k = 0; k < 9; k++) {
      const width = pattern[k] === "1" ? 3 : 1;
      bits += (k % 2 === 0 ? "1" : "0").repeat(width);
      guard += "0".repeat(width);
    }
  });
  return { ok: true, symbology: "code39", value: full, bits, guard, text: { left: "", center: full, right: "" } };
}

function encodeCode128(value: string): EncodeResult | EncodeError {
  if (!value) return { ok: false, error: "Enter a value to encode." };
  for (const ch of value) {
    const c = ch.charCodeAt(0);
    if (c < 32 || c > 126) {
      return { ok: false, error: "Code 128 accepts printable ASCII characters only." };
    }
  }
  const codes: number[] = [];
  const digitRun = (from: number) => {
    let n = 0;
    while (from + n < value.length && value[from + n] >= "0" && value[from + n] <= "9") n++;
    return n;
  };
  let i = 0;
  let set: "B" | "C" = "B";
  const allDigits = /^[0-9]+$/.test(value);
  if (allDigits && value.length >= 4 && value.length % 2 === 0) set = "C";
  codes.push(set === "C" ? 105 : 104);
  while (i < value.length) {
    if (set === "C") {
      if (i + 1 < value.length && /^[0-9]{2}$/.test(value.slice(i, i + 2))) {
        codes.push(Number(value.slice(i, i + 2)));
        i += 2;
      } else {
        codes.push(100);
        set = "B";
      }
      continue;
    }
    const run = digitRun(i);
    if (run >= 4) {
      if (run % 2 === 1) {
        codes.push(value.charCodeAt(i) - 32);
        i += 1;
      }
      codes.push(99);
      set = "C";
      continue;
    }
    codes.push(value.charCodeAt(i) - 32);
    i += 1;
  }
  let sum = codes[0];
  for (let k = 1; k < codes.length; k++) sum += codes[k] * k;
  codes.push(sum % 103);
  codes.push(106);
  let bits = "";
  let guard = "";
  for (const code of codes) {
    const pattern = CODE128_PATTERNS[code];
    for (let k = 0; k < pattern.length; k++) {
      const width = Number(pattern[k]);
      bits += (k % 2 === 0 ? "1" : "0").repeat(width);
      guard += "0".repeat(width);
    }
  }
  return { ok: true, symbology: "code128", value, bits, guard, text: { left: "", center: value, right: "" } };
}

export function encodeBarcode(
  symbology: BarcodeSymbology,
  rawValue: string,
  opts: { mod43?: boolean; extended?: boolean } = {},
): EncodeResult | EncodeError {
  const meta = getSymbology(symbology);
  const value = rawValue.trim();
  if (!value) return { ok: false, error: "Enter a value to encode." };

  if (symbology === "ean13") {
    const d = digitsOnly(value);
    if (!/^\d+$/.test(d) || (d.length !== 12 && d.length !== 13)) {
      return { ok: false, error: "EAN-13 needs 12 digits (check digit added) or 13 digits (verified)." };
    }
    let full = d;
    if (d.length === 12) full = d + gtinCheckDigit(d);
    else if (gtinCheckDigit(d.slice(0, 12)) !== Number(d[12])) {
      return { ok: false, error: `Check digit should be ${gtinCheckDigit(d.slice(0, 12))}, not ${d[12]}.` };
    }
    const parity = PARITY[Number(full[0])];
    let bits = "101";
    for (let k = 1; k <= 6; k++) bits += parity[k - 1] === "A" ? L_CODES[Number(full[k])] : G_CODES[Number(full[k])];
    const middleStart = bits.length;
    bits += "01010";
    for (let k = 7; k <= 12; k++) bits += R_CODES[Number(full[k])];
    bits += "101";
    const guard = "111" + "0".repeat(middleStart - 3) + "11111" + "0".repeat(bits.length - 8 - middleStart) + "111";
    return {
      ok: true,
      symbology,
      value: full,
      bits,
      guard,
      text: { left: full[0] + full.slice(1, 7), center: "", right: full.slice(7, 13) },
    };
  }

  if (symbology === "upca") {
    const d = digitsOnly(value);
    if (!/^\d+$/.test(d) || (d.length !== 11 && d.length !== 12)) {
      return { ok: false, error: "UPC-A needs 11 digits (check digit added) or 12 digits (verified)." };
    }
    let full = d;
    if (d.length === 11) full = d + gtinCheckDigit(d);
    else if (gtinCheckDigit(d.slice(0, 11)) !== Number(d[11])) {
      return { ok: false, error: `Check digit should be ${gtinCheckDigit(d.slice(0, 11))}, not ${d[11]}.` };
    }
    let bits = "101";
    for (let k = 0; k < 6; k++) bits += L_CODES[Number(full[k])];
    bits += "01010";
    for (let k = 6; k < 12; k++) bits += R_CODES[Number(full[k])];
    bits += "101";
    const guard = "111" + "0".repeat(42) + "11111" + "0".repeat(42) + "111";
    return { ok: true, symbology, value: full, bits, guard, text: { left: full.slice(0, 6), center: "", right: full.slice(6, 12) } };
  }

  if (symbology === "itf14") {
    const d = digitsOnly(value);
    if (!/^\d+$/.test(d) || (d.length !== 13 && d.length !== 14)) {
      return { ok: false, error: "ITF-14 needs 13 digits (check digit added) or 14 digits (verified)." };
    }
    let full = d;
    if (d.length === 13) full = d + gtinCheckDigit(d);
    else if (gtinCheckDigit(d.slice(0, 13)) !== Number(d[13])) {
      return { ok: false, error: `Check digit should be ${gtinCheckDigit(d.slice(0, 13))}, not ${d[13]}.` };
    }
    const bits = encodeItfModules(full);
    return { ok: true, symbology, value: full, bits, guard: "0".repeat(bits.length), text: { left: "", center: full, right: "" } };
  }

  if (symbology === "itf") {
    const d = digitsOnly(value);
    if (!/^\d+$/.test(d) || d.length % 2 !== 0 || d.length < 2) {
      return { ok: false, error: "Interleaved 2 of 5 needs an even number of digits." };
    }
    const bits = encodeItfModules(d);
    return { ok: true, symbology, value: d, bits, guard: "0".repeat(bits.length), text: { left: "", center: d, right: "" } };
  }

  if (symbology === "code39") {
    let source = value;
    if (opts.extended) {
      const expanded = expandCode39Extended(value);
      if (expanded === null) return { ok: false, error: "Extended Code 39 supports ASCII characters only." };
      source = expanded;
    } else if (/[a-z]/.test(value)) {
      return { ok: false, error: "Code 39 is upper-case only — enable Extended mode for lower case." };
    }
    const result = encodeCode39(source, Boolean(opts.mod43));
    if (result.ok) {
      result.text = { left: "", center: value, right: "" };
      result.value = value;
    }
    return result;
  }

  return encodeCode128(value);
}

export interface BarcodeDrawing {
  symbology: BarcodeSymbology;
  value: string;
  widthMm: number;
  heightMm: number;
  barsTopMm: number;
  barsHeightMm: number;
  xMm: number;
  rects: { x: number; y: number; w: number; h: number }[];
  texts: { x: number; y: number; size: number; text: string; anchor: "start" | "middle" | "end" }[];
  barsColor: string;
  bgColor: string;
  transparent: boolean;
}

export interface BuildDrawingResult {
  ok: true;
  drawing: BarcodeDrawing;
  value: string;
}

export function buildBarcodeDrawing(opts: BarcodeOptions): BuildDrawingResult | EncodeError {
  const meta = getSymbology(opts.symbology);
  const encoded = encodeBarcode(opts.symbology, opts.value, { mod43: opts.mod43, extended: opts.extended });
  if (!encoded.ok) return encoded;
  const { bits, guard } = encoded;

  const module = meta.magnification
    ? Math.max(0.05, 0.33 * (opts.magnification / 100))
    : Math.max(0.05, opts.moduleWidth);
  const barHeight = Math.max(2, opts.barHeight);
  const bwr = Math.max(0, Math.min(opts.bwr, module * 0.8));

  const quiet =
    opts.quietZone === "none"
      ? { left: 0, right: 0 }
      : opts.quietZone === "custom"
        ? { left: Math.max(0, opts.quietModules), right: Math.max(0, opts.quietModules) }
        : meta.defaultQuiet;

  const hasGuard = meta.magnification;
  const guardExtra = hasGuard ? 5 * module : 0;
  const bearer = opts.symbology === "itf14" && opts.bearerBars;
  const bearerThickness = bearer ? Math.max(1.2, 2 * module) : 0;
  const bearerGap = bearer ? Math.max(0.8, 1.2 * module) : 0;

  const leftPad = quiet.left * module;
  const rightPad = quiet.right * module;
  const symbolW = bits.length * module;
  const barsTop = bearer ? bearerGap + bearerThickness : 0;
  const barsBottom = barsTop + barHeight + guardExtra;
  const textSize = opts.showDigits ? Math.min(5, Math.max(1.8, module * 7.4)) : 0;
  const textGap = opts.showDigits ? Math.max(0.8, module * 1.6) : 0;
  const heightMm = barsBottom + textGap + (opts.showDigits ? textSize : 0);
  const widthMm = Math.max(leftPad + symbolW + rightPad, bearer ? symbolW + leftPad + rightPad : 0);

  const rects: BarcodeDrawing["rects"] = [];

  if (bearer) {
    const bx = leftPad - bearerGap;
    const bw = symbolW + 2 * bearerGap;
    rects.push({ x: bx, y: 0, w: bw, h: bearerThickness });
    rects.push({ x: bx, y: barsBottom + bearerGap, w: bw, h: bearerThickness });
  }

  let i = 0;
  while (i < bits.length) {
    if (bits[i] !== "1") {
      i++;
      continue;
    }
    let j = i;
    let isGuard = false;
    while (j < bits.length && bits[j] === "1") {
      if (guard[j] === "1") isGuard = true;
      j++;
    }
    const runW = (j - i) * module;
    const x0 = leftPad + i * module;
    if (isGuard) {
      rects.push({ x: x0, y: barsTop, w: Math.max(0.05, runW - bwr * 0.5), h: barHeight + guardExtra });
    } else {
      rects.push({ x: x0, y: barsTop, w: Math.max(runW * 0.25, runW - bwr), h: barHeight });
    }
    i = j;
  }

  const texts: BarcodeDrawing["texts"] = [];
  if (opts.showDigits) {
    const textY = barsBottom + textGap + textSize * 0.82;
    if (opts.symbology === "ean13") {
      const leftDigits = encoded.text.left;
      const rightDigits = encoded.text.right;
      texts.push({ x: Math.max(module, leftPad - module * 1.2), y: textY, size: textSize, text: leftDigits[0], anchor: "middle" });
      texts.push({ x: leftPad + 24 * module, y: textY, size: textSize, text: leftDigits.slice(1, 7), anchor: "middle" });
      texts.push({ x: leftPad + 71 * module, y: textY, size: textSize, text: rightDigits, anchor: "middle" });
    } else if (opts.symbology === "upca") {
      texts.push({ x: leftPad + 21 * module, y: textY, size: textSize, text: encoded.text.left, anchor: "middle" });
      texts.push({ x: leftPad + 74 * module, y: textY, size: textSize, text: encoded.text.right, anchor: "middle" });
    } else {
      texts.push({ x: leftPad + symbolW / 2, y: textY, size: textSize, text: encoded.text.center, anchor: "middle" });
    }
  }

  return {
    ok: true,
    value: encoded.value,
    drawing: {
      symbology: opts.symbology,
      value: encoded.value,
      widthMm,
      heightMm,
      barsTopMm: barsTop,
      barsHeightMm: barHeight,
      xMm: leftPad,
      rects,
      texts,
      barsColor: opts.barsColor,
      bgColor: opts.bgColor,
      transparent: opts.transparent,
    },
  };
}

function escapeXml(v: string): string {
  return v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const n3 = (v: number) => String(Math.round(v * 1000) / 1000);

export function barcodeToSvg(drawing: BarcodeDrawing): string {
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n3(drawing.widthMm)}mm" height="${n3(drawing.heightMm)}mm" viewBox="0 0 ${n3(drawing.widthMm)} ${n3(drawing.heightMm)}">`,
  ];
  if (!drawing.transparent) {
    parts.push(`<rect width="${n3(drawing.widthMm)}" height="${n3(drawing.heightMm)}" fill="${drawing.bgColor}"/>`);
  }
  for (const r of drawing.rects) {
    parts.push(`<rect x="${n3(r.x)}" y="${n3(r.y)}" width="${n3(r.w)}" height="${n3(r.h)}" fill="${drawing.barsColor}"/>`);
  }
  for (const t of drawing.texts) {
    parts.push(
      `<text x="${n3(t.x)}" y="${n3(t.y)}" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="${n3(t.size)}" text-anchor="${t.anchor}" fill="${drawing.barsColor}" xml:space="preserve">${escapeXml(t.text)}</text>`,
    );
  }
  parts.push("</svg>", "");
  return parts.join("\n");
}

export async function barcodeToPdf(drawing: BarcodeDrawing): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.CourierBold);
  const mm = 72 / 25.4;
  const page = doc.addPage([drawing.widthMm * mm, drawing.heightMm * mm]);
  const hex = (v: string) => {
    const clean = v.replace("#", "");
    const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
    return rgb(
      parseInt(full.slice(0, 2), 16) / 255,
      parseInt(full.slice(2, 4), 16) / 255,
      parseInt(full.slice(4, 6), 16) / 255,
    );
  };
  const bars = hex(drawing.barsColor);
  if (!drawing.transparent) {
    page.drawRectangle({ x: 0, y: 0, width: drawing.widthMm * mm, height: drawing.heightMm * mm, color: hex(drawing.bgColor) });
  }
  for (const r of drawing.rects) {
    page.drawRectangle({
      x: r.x * mm,
      y: (drawing.heightMm - r.y - r.h) * mm,
      width: r.w * mm,
      height: r.h * mm,
      color: bars,
    });
  }
  for (const t of drawing.texts) {
    const size = t.size * mm;
    const w = font.widthOfTextAtSize(t.text, size);
    const x = t.anchor === "middle" ? t.x * mm - w / 2 : t.anchor === "end" ? t.x * mm - w : t.x * mm;
    page.drawText(t.text, { x, y: (drawing.heightMm - t.y) * mm, size, font, color: bars });
  }
  return doc.save();
}

export function barcodeToPng(drawing: BarcodeDrawing, dpi: number): string {
  const scale = dpi / 25.4;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(drawing.widthMm * scale));
  canvas.height = Math.max(1, Math.ceil(drawing.heightMm * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is unavailable in this browser.");
  if (!drawing.transparent) {
    ctx.fillStyle = drawing.bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.fillStyle = drawing.barsColor;
  for (const r of drawing.rects) {
    const x = Math.round(r.x * scale);
    const y = Math.round(r.y * scale);
    const w = Math.max(1, Math.round((r.x + r.w) * scale) - x);
    const h = Math.max(1, Math.round((r.y + r.h) * scale) - y);
    ctx.fillRect(x, y, w, h);
  }
  for (const t of drawing.texts) {
    ctx.font = `bold ${Math.round(t.size * scale)}px ui-monospace, Menlo, Consolas, monospace`;
    ctx.textAlign = t.anchor === "middle" ? "center" : t.anchor === "end" ? "right" : "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(t.text, t.x * scale, t.y * scale);
  }
  return canvas.toDataURL("image/png");
}
