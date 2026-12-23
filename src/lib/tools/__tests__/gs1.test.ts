import { describe, expect, it } from "vitest";
import { buildGs1DigitalLink, gs1CheckDigit, normalizeGtin } from "../gs1";

describe("GS1 check digits", () => {
  it("calculates known GTIN check digits", () => {
    expect(gs1CheckDigit("9638507")).toBe(4);
    expect(gs1CheckDigit("03600029145")).toBe(2);
    expect(gs1CheckDigit("400638133393")).toBe(1);
    expect(gs1CheckDigit("1001234500001")).toBe(7);
  });

  it("pads GTIN-8, GTIN-12 and GTIN-13 to 14 digits", () => {
    expect(normalizeGtin("96385074").gtin).toBe("00000096385074");
    expect(normalizeGtin("036000291452").gtin).toBe("00036000291452");
    expect(normalizeGtin("9520 1234 5678 8").gtin).toBe("09520123456788");
  });

  it("rejects invalid lengths and check digits", () => {
    expect(normalizeGtin("12345").issue).toMatch(/8, 12, 13 or 14/);
    expect(normalizeGtin("09520123456789").issue).toMatch(/should be 8/);
    expect(normalizeGtin("09520ABC456788").issue).toMatch(/digits only/);
    expect(normalizeGtin("").issue).toMatch(/Enter a GTIN/);
  });
});

describe("GS1 Digital Link builder", () => {
  it("builds the canonical GTIN URI", () => {
    const r = buildGs1DigitalLink({ gtin: "9520123456788" });
    expect(r.issues).toEqual([]);
    expect(r.uri).toBe("https://id.gs1.org/01/09520123456788");
    expect(r.elementString).toBe("(01)09520123456788");
    expect(r.canonical).toBe(true);
  });

  it("builds GTIN + CPV in canonical path order", () => {
    const r = buildGs1DigitalLink({ gtin: "9520123456788", cpv: "2A" });
    expect(r.uri).toBe("https://id.gs1.org/01/09520123456788/22/2A");
    expect(r.elementString).toBe("(01)09520123456788(22)2A");
  });

  it("builds GTIN + lot + serial + expiry", () => {
    const r = buildGs1DigitalLink({
      gtin: "9520123456788",
      lot: "ABC1",
      serial: "12345",
      expiry: "180426",
    });
    expect(r.uri).toBe("https://id.gs1.org/01/09520123456788/10/ABC1/21/12345?17=180426");
    expect(r.elementString).toBe("(01)09520123456788(10)ABC1(21)12345(17)180426");
  });

  it("keeps CPV, lot and serial in spec order", () => {
    const r = buildGs1DigitalLink({
      gtin: "09520123456788",
      serial: "12345XYZ",
      lot: "ABC123",
      cpv: "2A",
    });
    expect(r.uri).toBe("https://id.gs1.org/01/09520123456788/22/2A/10/ABC123/21/12345XYZ");
  });

  it("supports a custom resolver domain and path prefix", () => {
    const r = buildGs1DigitalLink({ domain: "brand.example.com/pack/", gtin: "9520123456788" });
    expect(r.uri).toBe("https://brand.example.com/pack/01/09520123456788");
    expect(r.canonical).toBe(false);
  });

  it("percent-encodes reserved GS1 characters in path segments", () => {
    const r = buildGs1DigitalLink({ gtin: "9520123456788", lot: "A/B?C", serial: "A'B!C*D(E)" });
    expect(r.uri).toBe(
      "https://id.gs1.org/01/09520123456788/10/A%2FB%3FC/21/A%27B%21C%2AD%28E%29",
    );
  });

  it("rejects invalid segments, lengths and expiry dates", () => {
    const badLot = buildGs1DigitalLink({ gtin: "9520123456788", lot: "A B" });
    expect(badLot.uri).toBe("");
    expect(badLot.issues[0].field).toBe("lot");

    const longSerial = buildGs1DigitalLink({ gtin: "9520123456788", serial: "x".repeat(21) });
    expect(longSerial.issues[0].message).toMatch(/1–20/);

    expect(buildGs1DigitalLink({ gtin: "9520123456788", expiry: "271332" }).issues[0].field).toBe("expiry");
    expect(buildGs1DigitalLink({ gtin: "9520123456788", expiry: "270230" }).issues[0].message).toMatch(/not a real/);
    expect(buildGs1DigitalLink({ gtin: "9520123456788", expiry: "280229" }).issues).toEqual([]);
  });

  it("keeps the canonical-domain flag while reporting missing GTIN", () => {
    const r = buildGs1DigitalLink({});
    expect(r.uri).toBe("");
    expect(r.canonical).toBe(true);
    expect(r.issues[0].message).toMatch(/Enter a GTIN/);
  });

  it("rejects an unsafe resolver URL", () => {
    expect(buildGs1DigitalLink({ domain: "ftp://example.com", gtin: "9520123456788" }).issues[0].field).toBe("domain");
    expect(buildGs1DigitalLink({ domain: "https://example.com/x?y=1", gtin: "9520123456788" }).issues[0].field).toBe(
      "domain",
    );
  });
});
