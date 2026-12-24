import { describe, expect, it } from "vitest";
import { MOTIONS, REST_FRAME, cycleTime, easeInOut, getMotion, motionFrame, type MotionFrame } from "../motion";
import { AR_PHRASES } from "../../i18n/ar";

function numbers(f: MotionFrame): number[] {
  return [...f.position, ...f.rotation, f.scale, f.fold, f.lid, f.camera.azimuth, f.camera.elevation, f.camera.zoom];
}

/** Two frames show the same pose (rotations compared modulo a full turn). */
function samePose(a: MotionFrame, b: MotionFrame) {
  const wrap = (v: number) => Math.atan2(Math.sin(v), Math.cos(v));
  expect(a.position[0]).toBeCloseTo(b.position[0], 6);
  expect(a.position[1]).toBeCloseTo(b.position[1], 6);
  expect(a.position[2]).toBeCloseTo(b.position[2], 6);
  for (let i = 0; i < 3; i++) expect(wrap(a.rotation[i] - b.rotation[i])).toBeCloseTo(0, 6);
  expect(a.scale).toBeCloseTo(b.scale, 6);
  expect(a.fold).toBeCloseTo(b.fold, 6);
  expect(a.lid).toBeCloseTo(b.lid, 6);
  expect(wrap(a.camera.azimuth - b.camera.azimuth)).toBeCloseTo(0, 6);
  expect(a.camera.elevation).toBeCloseTo(b.camera.elevation, 6);
  expect(a.camera.zoom).toBeCloseTo(b.camera.zoom, 6);
}

describe("motion presets", () => {
  it("has six presets with unique ids and 4–8 s durations", () => {
    expect(MOTIONS).toHaveLength(6);
    expect(new Set(MOTIONS.map((m) => m.id)).size).toBe(6);
    for (const m of MOTIONS) {
      expect(m.duration).toBeGreaterThanOrEqual(4);
      expect(m.duration).toBeLessThanOrEqual(8);
    }
  });

  it("gives finite frames with fold and lid in 0..1 everywhere", () => {
    for (const m of MOTIONS) {
      for (const hasLid of [true, false]) {
        for (let i = 0; i <= 200; i++) {
          const f = motionFrame(m.id, i / 200, { hasLid });
          for (const v of numbers(f)) expect(Number.isFinite(v), `${m.id} @${i}`).toBe(true);
          expect(f.fold).toBeGreaterThanOrEqual(0);
          expect(f.fold).toBeLessThanOrEqual(1);
          expect(f.lid).toBeGreaterThanOrEqual(0);
          expect(f.lid).toBeLessThanOrEqual(1);
          expect(f.scale).toBeGreaterThan(0);
          expect(f.camera.zoom).toBeGreaterThan(0);
          // The pack never sinks into the floor.
          expect(f.position[1]).toBeGreaterThanOrEqual(-1e-9);
        }
      }
    }
  });

  it("loops cleanly: looping presets match at t = 0 and t = 1", () => {
    for (const m of MOTIONS.filter((x) => x.loop)) samePose(motionFrame(m.id, 0), motionFrame(m.id, 1));
  });

  it("turns a full circle on the turntable and around the orbit", () => {
    expect(motionFrame("turntable", 0.5).rotation[1]).toBeCloseTo(Math.PI, 6);
    expect(motionFrame("pedestal-orbit", 0.25).camera.azimuth).toBeCloseTo(Math.PI / 2, 6);
  });

  it("drop and settle falls from above and ends at rest", () => {
    expect(motionFrame("drop-settle", 0).position[1]).toBeGreaterThan(0.5);
    for (const t of [0.75, 0.9, 1]) samePose(motionFrame("drop-settle", t), REST_FRAME);
  });

  it("fold-up reveal starts flat and ends folded and at rest", () => {
    expect(motionFrame("fold-reveal", 0).fold).toBe(0);
    const end = motionFrame("fold-reveal", 1);
    expect(end.fold).toBe(1);
    expect(end.camera.elevation).toBeCloseTo(0, 6);
    expect(end.rotation[1]).toBeCloseTo(0, 6);
  });

  it("unbox opens the lid when there is one, and otherwise grows into a closed pack", () => {
    expect(motionFrame("unbox", 0, { hasLid: true }).lid).toBe(0);
    expect(motionFrame("unbox", 1, { hasLid: true }).lid).toBe(1);
    const noLid = motionFrame("unbox", 1, { hasLid: false });
    expect(noLid.lid).toBe(0);
    expect(noLid.scale).toBeCloseTo(1, 6);
    expect(noLid.position[1]).toBeCloseTo(0, 6);
    expect(motionFrame("unbox", 0, { hasLid: false }).scale).toBeLessThan(1);
  });

  it("maps playing time to t, holding non-looping presets at their end", () => {
    const turn = getMotion("turntable")!;
    expect(cycleTime(turn, 3)).toBeCloseTo(0.5, 6);
    expect(cycleTime(turn, 6)).toBeCloseTo(0, 6);
    const drop = getMotion("drop-settle")!;
    expect(cycleTime(drop, 4.5)).toBe(1);
    expect(cycleTime(drop, 5.2 + 2)).toBeCloseTo(0.5, 6);
    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(1)).toBe(1);
  });

  it("has Arabic for every motion name and note", () => {
    for (const m of MOTIONS) {
      expect(AR_PHRASES[m.name], m.name).toBeTruthy();
      expect(AR_PHRASES[m.note], m.note).toBeTruthy();
    }
  });
});
