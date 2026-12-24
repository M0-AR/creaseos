import { describe, expect, it } from "vitest";
import {
  CAMERA_ANGLES,
  DEFAULT_SCENE_ID,
  SCENES,
  SCENE_GROUPS,
  getScene,
  isHexColor,
  kelvinToHex,
  sceneColors,
  sceneSwatch,
  scenesInGroup,
} from "../scenes";
import { AR_PHRASES } from "../../i18n/ar";

describe("scene presets", () => {
  it("has 24 scenes with unique ids and names", () => {
    expect(SCENES).toHaveLength(24);
    expect(new Set(SCENES.map((s) => s.id)).size).toBe(SCENES.length);
    expect(new Set(SCENES.map((s) => s.name)).size).toBe(SCENES.length);
    for (const s of SCENES) expect(s.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("fills every group and uses only known groups and camera angles", () => {
    for (const g of SCENE_GROUPS) expect(scenesInGroup(g.id).length).toBeGreaterThanOrEqual(3);
    const groups = new Set(SCENE_GROUPS.map((g) => g.id));
    for (const s of SCENES) {
      expect(groups.has(s.group)).toBe(true);
      expect(CAMERA_ANGLES[s.camera]).toBeDefined();
    }
  });

  it("uses valid #rrggbb colours", () => {
    for (const s of SCENES) {
      for (const c of sceneColors(s)) expect(isHexColor(c), `${s.id}: ${c}`).toBe(true);
    }
  });

  it("keeps lights, floors and props in sensible ranges", () => {
    for (const s of SCENES) {
      const { floor, lighting } = s;
      expect(floor.roughness).toBeGreaterThanOrEqual(0);
      expect(floor.roughness).toBeLessThanOrEqual(1);
      expect(floor.reflect).toBeGreaterThanOrEqual(0);
      expect(floor.reflect).toBeLessThanOrEqual(1);
      expect(floor.shadow).toBeGreaterThanOrEqual(0);
      expect(floor.shadow).toBeLessThanOrEqual(100);
      expect(floor.contact).toBeGreaterThanOrEqual(0);
      expect(floor.contact).toBeLessThanOrEqual(1);
      for (const l of [lighting.key, lighting.fill, lighting.rim]) {
        expect(l.intensity).toBeGreaterThan(0);
        expect(l.kelvin).toBeGreaterThanOrEqual(1500);
        expect(l.kelvin).toBeLessThanOrEqual(12000);
        expect(l.elevation).toBeGreaterThan(0);
        expect(l.elevation).toBeLessThan(90);
      }
      expect(lighting.exposure).toBeGreaterThanOrEqual(0.6);
      expect(lighting.exposure).toBeLessThanOrEqual(1.6);
      expect(s.props.filter((p) => p.under).length).toBeLessThanOrEqual(1);
      for (const p of s.props) {
        expect(p.size).toBeGreaterThan(0);
        if (p.under) expect(["pedestal", "plinth", "steps"]).toContain(p.kind);
        // Props beside the pack stay clear of it (the pack's bounding radius is 1).
        else if (p.kind !== "arch") expect(Math.hypot(p.x, p.z), `${s.id} ${p.kind}`).toBeGreaterThan(1.05);
        else expect(p.z).toBeGreaterThan(1.2);
      }
    }
  });

  it("falls back to the default scene for unknown ids", () => {
    expect(getScene("nope").id).toBe(DEFAULT_SCENE_ID);
    expect(getScene(undefined).id).toBe(DEFAULT_SCENE_ID);
    expect(getScene("ember-glow").id).toBe("ember-glow");
  });

  it("turns colour temperature into warm and cool light", () => {
    expect(kelvinToHex(6600)).toMatch(/^#ff(f[0-9a-f]|e[0-9a-f])/);
    const warm = kelvinToHex(2700);
    const cool = kelvinToHex(9000);
    expect(parseInt(warm.slice(5, 7), 16)).toBeLessThan(parseInt(warm.slice(1, 3), 16));
    expect(parseInt(cool.slice(1, 3), 16)).toBeLessThan(parseInt(cool.slice(5, 7), 16));
    for (const k of [500, 1000, 4000, 6500, 12000, 50000]) expect(isHexColor(kelvinToHex(k))).toBe(true);
  });

  it("builds a card swatch for every scene", () => {
    for (const s of SCENES) {
      const sw = sceneSwatch(s);
      expect(sw.backdrop.length).toBeGreaterThan(3);
      expect(isHexColor(sw.floor)).toBe(true);
    }
  });

  it("has Arabic for every group, scene and camera angle name", () => {
    const names = [...SCENE_GROUPS.map((g) => g.label), ...SCENES.map((s) => s.name), ...Object.values(CAMERA_ANGLES).map((c) => c.label)];
    for (const n of names) expect(AR_PHRASES[n], n).toBeTruthy();
  });
});
