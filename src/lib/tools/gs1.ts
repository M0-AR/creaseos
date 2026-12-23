export type Gs1IssueField = "domain" | "gtin" | "cpv" | "lot" | "serial" | "expiry";

export interface Gs1Issue {
  field: Gs1IssueField;
  message: string;
}

export interface Gs1DigitalLinkInput {
  domain?: string;
  gtin?: string;
  cpv?: string;
  lot?: string;
  serial?: string;
  expiry?: string;
}

export interface Gs1DigitalLinkResult {
  uri: string;
  gtin14: string;
  elementString: string;
  canonical: boolean;
  issues: Gs1Issue[];
}

export const GS1_CANONICAL_DOMAIN = "https://id.gs1.org";

const XCHAR = /^[0-9A-Za-z!"%&'()*+,\-./:;<=>?_]+$/;

function encodeGs1Segment(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

export function gs1CheckDigit(body: string): number {
  if (!/^\d+$/.test(body)) throw new Error("GTIN body must contain digits only.");
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    const digit = Number(body[body.length - 1 - i]);
    sum += digit * (i % 2 === 0 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10;
}

export function normalizeGtin(raw: string): { gtin?: string; issue?: string } {
  const digits = (raw ?? "").replace(/[\s-]/g, "");
  if (!digits) return { issue: "Enter a GTIN." };
  if (!/^\d+$/.test(digits)) return { issue: "Use digits only for a GTIN." };
  if (![8, 12, 13, 14].includes(digits.length)) {
    return { issue: "Enter a GTIN-8, GTIN-12, GTIN-13 or GTIN-14 (8, 12, 13 or 14 digits)." };
  }
  const padded = digits.padStart(14, "0");
  const expected = gs1CheckDigit(padded.slice(0, 13));
  if (Number(padded[13]) !== expected) {
    return { issue: `GTIN check digit is invalid; the last digit should be ${expected}.` };
  }
  return { gtin: padded };
}

function normalizeDomain(raw: string | undefined): { base?: string; issue?: string; canonical?: boolean } {
  const input = (raw ?? "").trim();
  if (!input) return { base: GS1_CANONICAL_DOMAIN, canonical: true };
  const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(input) ? input : `https://${input}`;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return { issue: "Enter a valid resolver URL, such as https://id.gs1.org." };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { issue: "Resolver URL must use https:// (or http:// for testing)." };
  }
  if (url.username || url.password) return { issue: "Resolver URL must not contain a username or password." };
  if (url.search || url.hash) return { issue: "Resolver URL must not contain a query string or fragment." };
  if (!url.hostname) return { issue: "Enter a valid resolver hostname." };
  const base = `${url.protocol}//${url.host}${url.pathname.replace(/\/+$/, "")}`;
  return {
    base,
    canonical: url.protocol === "https:" && url.hostname === "id.gs1.org" && url.pathname.replace(/\/+$/, "") === "",
  };
}

function segmentValue(
  field: "cpv" | "lot" | "serial",
  raw: string | undefined,
  label: string,
  issues: Gs1Issue[],
): string | undefined {
  const value = (raw ?? "").trim();
  if (!value) return undefined;
  if (value.length > 20) {
    issues.push({ field, message: `${label} must be 1–20 characters.` });
    return undefined;
  }
  if (!XCHAR.test(value)) {
    issues.push({
      field,
      message: `${label} may only use the GS1 82-character set (letters, digits and !"%&'()*+,-./:;<=>?_ and similar).`,
    });
    return undefined;
  }
  return value;
}

function expiryValue(raw: string | undefined, issues: Gs1Issue[]): string | undefined {
  const value = (raw ?? "").trim();
  if (!value) return undefined;
  if (!/^\d{6}$/.test(value)) {
    issues.push({ field: "expiry", message: "Expiry date must use YYMMDD, for example 271231." });
    return undefined;
  }
  const month = Number(value.slice(2, 4));
  const day = Number(value.slice(4, 6));
  if (month < 1 || month > 12 || day > 31) {
    issues.push({ field: "expiry", message: "Expiry date has an invalid month or day." });
    return undefined;
  }
  if (day > 0) {
    const year = 2000 + Number(value.slice(0, 2));
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
      issues.push({ field: "expiry", message: "Expiry date is not a real calendar date." });
      return undefined;
    }
  }
  return value;
}

export function buildGs1DigitalLink(input: Gs1DigitalLinkInput): Gs1DigitalLinkResult {
  const issues: Gs1Issue[] = [];
  const domain = normalizeDomain(input.domain);
  if (domain.issue) issues.push({ field: "domain", message: domain.issue });

  const gtinResult = normalizeGtin(input.gtin ?? "");
  if (gtinResult.issue) issues.push({ field: "gtin", message: gtinResult.issue });

  const cpv = segmentValue("cpv", input.cpv, "Consumer product variant (22)", issues);
  const lot = segmentValue("lot", input.lot, "Lot (10)", issues);
  const serial = segmentValue("serial", input.serial, "Serial (21)", issues);
  const expiry = expiryValue(input.expiry, issues);

  const gtin14 = gtinResult.gtin ?? "";
  if (issues.length > 0 || !gtin14 || !domain.base) {
    return { uri: "", gtin14, elementString: "", canonical: Boolean(domain.canonical), issues };
  }

  const path = [
    `/01/${gtin14}`,
    cpv ? `/22/${encodeGs1Segment(cpv)}` : "",
    lot ? `/10/${encodeGs1Segment(lot)}` : "",
    serial ? `/21/${encodeGs1Segment(serial)}` : "",
  ].join("");
  const query = expiry ? `?17=${expiry}` : "";
  const elementString = [
    `(01)${gtin14}`,
    cpv ? `(22)${cpv}` : "",
    lot ? `(10)${lot}` : "",
    serial ? `(21)${serial}` : "",
    expiry ? `(17)${expiry}` : "",
  ].join("");

  return {
    uri: `${domain.base}${path}${query}`,
    gtin14,
    elementString,
    canonical: Boolean(domain.canonical),
    issues,
  };
}
