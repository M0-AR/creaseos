import { describe, expect, it } from "vitest";
import { STRUCTURES } from "../structures";
import { getBoard } from "../boards";
import { verifyDieline } from "../verify";
import { SIZE_PRESETS, getPresets, presetTemplateCount } from "../presets";
import { CONTAINER_PRESETS } from "../styles/containers";
import { AR_PRESETS } from "../../i18n/ar-phrases-presets";

const byId = new Map(STRUCTURES.map((s) => [s.id, s]));

describe("size presets", () => {
  it("only names structures that exist", () => {
    for (const id of Object.keys(SIZE_PRESETS)) expect(byId.has(id), id).toBe(true);
    for (const id of Object.keys(CONTAINER_PRESETS)) expect(byId.has(id), id).toBe(true);
  });

  it.each(STRUCTURES.filter((s) => s.category !== "container").map((s) => s.id))("%s has 3 to 8 presets", (id) => {
    const n = getPresets(id).length;
    expect(n).toBeGreaterThanOrEqual(3);
    expect(n).toBeLessThanOrEqual(8);
  });

  it.each(STRUCTURES.map((s) => s.id))("%s presets have unique ids and names, sit in range and build a valid blank", (id) => {
    const s = byId.get(id)!;
    const presets = getPresets(id);
    expect(new Set(presets.map((p) => p.id)).size, "ids").toBe(presets.length);
    expect(new Set(presets.map((p) => p.name)).size, "names").toBe(presets.length);
    const board = getBoard(s.materials[0]);
    for (const p of presets) {
      expect(p.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(p.name.trim().length).toBeGreaterThan(0);
      for (const k of ["L", "W", "H"] as const) {
        expect(p[k], `${p.name} ${k}`).toBeGreaterThanOrEqual(s.dims[k].min);
        expect(p[k], `${p.name} ${k}`).toBeLessThanOrEqual(s.dims[k].max);
      }
      expect(verifyDieline(s.build({ L: p.L, W: p.W, H: p.H, board })), p.name).toEqual([]);
    }
  });

  it("merges container presets into getPresets", () => {
    for (const [id, list] of Object.entries(CONTAINER_PRESETS)) {
      const ids = getPresets(id).map((p) => p.id);
      for (const p of list) expect(ids).toContain(p.id);
    }
  });

  it("counts every preset as a template", () => {
    const ids = new Set([...Object.keys(SIZE_PRESETS), ...Object.keys(CONTAINER_PRESETS)]);
    const total = [...ids].reduce((n, id) => n + getPresets(id).length, 0);
    expect(presetTemplateCount()).toBe(total);
    expect(presetTemplateCount()).toBeGreaterThanOrEqual(3 * STRUCTURES.filter((s) => s.category !== "container").length);
  });

  it("has Arabic for every preset name and note", () => {
    for (const list of Object.values(SIZE_PRESETS)) {
      for (const p of list) {
        expect(AR_PRESETS[p.name], p.name).toBeTruthy();
        if (p.note) expect(AR_PRESETS[p.note], p.note).toBeTruthy();
      }
    }
  });

  it("keeps a sample of real sizes", () => {
    const find = (id: string, name: string) => getPresets(id).find((p) => p.name === name);
    expect(find("pizza-box", "Pizza 12 in")).toMatchObject({ L: 310, W: 310 });
    expect(find("gable-top-carton", "Milk 1 L")).toMatchObject({ L: 70, W: 70 });
    expect(find("playing-card-box", "Poker deck")).toMatchObject({ L: 63.5, H: 88.9 });
    expect(find("envelope", "DL envelope")).toMatchObject({ L: 220, W: 110 });
  });
});
