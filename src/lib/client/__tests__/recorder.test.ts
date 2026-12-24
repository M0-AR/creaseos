import { describe, expect, it } from "vitest";
import { VIDEO_SIZES, frameTimes, muxMp4, muxWebm, pickMimeType, setWebmDuration, videoFileName } from "../recorder";

describe("video recorder helpers", () => {
  it("prefers MP4 (H.264) when the browser supports it", () => {
    const chrome = (t: string) => t.startsWith("video/mp4;codecs=avc1") || t.startsWith("video/webm");
    expect(pickMimeType("auto", chrome)).toEqual({ mimeType: "video/mp4;codecs=avc1.640028", extension: "mp4" });
    expect(pickMimeType("webm", chrome)).toEqual({ mimeType: "video/webm;codecs=vp9", extension: "webm" });
  });

  it("falls back to WebM VP9, then VP8, and to null when nothing records", () => {
    expect(pickMimeType("auto", (t) => t.startsWith("video/webm"))?.mimeType).toBe("video/webm;codecs=vp9");
    expect(pickMimeType("mp4", (t) => t === "video/webm;codecs=vp8")?.mimeType).toBe("video/webm;codecs=vp8");
    expect(pickMimeType("auto", () => false)).toBeNull();
    expect(
      pickMimeType("auto", () => {
        throw new Error("boom");
      }),
    ).toBeNull();
  });

  it("steps whole frames: loops skip the repeated end frame, one-shots include it", () => {
    const loop = frameTimes(4, 30, true);
    expect(loop).toHaveLength(120);
    expect(loop[0]).toBe(0);
    expect(loop[119]).toBeCloseTo(119 / 120, 9);
    const once = frameTimes(4, 30, false);
    expect(once).toHaveLength(120);
    expect(once[119]).toBe(1);
  });

  it("has 720p and 1080p sizes and safe file names", () => {
    expect(VIDEO_SIZES["720p"]).toMatchObject({ width: 1280, height: 720 });
    expect(VIDEO_SIZES["1080p"]).toMatchObject({ width: 1920, height: 1080 });
    expect(videoFileName("Mockup mailer-box / Pure white!", "720p", "mp4")).toBe("mockup-mailer-box-pure-white-720p.mp4");
    expect(videoFileName("", "1080p", "webm")).toBe("mockup-1080p.webm");
  });

  it("adds the missing Duration to a live-stream WebM", () => {
    const webm = new Uint8Array([
      0x1a, 0x45, 0xdf, 0xa3, 0x84, 0x42, 0x86, 0x81, 0x01, // EBML header
      0x18, 0x53, 0x80, 0x67, 0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, // Segment, unknown size
      0x15, 0x49, 0xa9, 0x66, 0x87, 0x2a, 0xd7, 0xb1, 0x83, 0x0f, 0x42, 0x40, // Info › TimecodeScale 1 ms
      0x1f, 0x43, 0xb6, 0x75, 0x81, 0x00, // Cluster
    ]);
    const out = setWebmDuration(webm, 4000);
    expect(out.length).toBe(webm.length + 11);
    expect(out[25]).toBe(0x80 | (7 + 11)); // Info size grew by the new element
    expect(Array.from(out.subarray(33, 36))).toEqual([0x44, 0x89, 0x88]);
    expect(new DataView(out.buffer, out.byteOffset + 36, 8).getFloat64(0)).toBe(4000);
    expect(Array.from(out.subarray(44))).toEqual([0x1f, 0x43, 0xb6, 0x75, 0x81, 0x00]);
    // A second pass overwrites in place, and non-WebM bytes are left alone.
    const again = setWebmDuration(out, 5000);
    expect(again.length).toBe(out.length);
    expect(new DataView(again.buffer, again.byteOffset + 36, 8).getFloat64(0)).toBe(5000);
    const mp4 = new Uint8Array([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70]);
    expect(setWebmDuration(mp4, 1000)).toBe(mp4);
  });
});

describe("video muxers", () => {
  const frames = [
    { data: new Uint8Array([1, 2, 3, 4]), key: true },
    { data: new Uint8Array([5, 6]), key: false },
    { data: new Uint8Array([7, 8, 9]), key: false },
  ];

  function boxes(buf: Uint8Array, start = 0, end = buf.length): { type: string; start: number; size: number }[] {
    const out = [];
    const view = new DataView(buf.buffer, buf.byteOffset);
    for (let p = start; p < end; ) {
      const size = view.getUint32(p);
      out.push({ type: String.fromCharCode(...buf.subarray(p + 4, p + 8)), start: p, size });
      p += size;
    }
    return out;
  }

  it("writes an MP4 whose boxes nest and whose chunk offset points at the samples", () => {
    const mp4 = muxMp4({ frames, width: 1280, height: 720, fps: 30, avcC: new Uint8Array([1, 0x64, 0, 0x28, 0xff, 0xe0, 0]) });
    const top = boxes(mp4);
    expect(top.map((b) => b.type)).toEqual(["ftyp", "mdat", "moov"]);
    expect(top.reduce((n, b) => n + b.size, 0)).toBe(mp4.length);
    const text = new TextDecoder("latin1").decode(mp4);
    for (const t of ["mvhd", "trak", "tkhd", "mdhd", "hdlr", "stsd", "avc1", "avcC", "stts", "stss", "stsz", "stco"]) expect(text).toContain(t);
    const stco = text.indexOf("stco");
    const offset = new DataView(mp4.buffer).getUint32(stco + 12);
    expect(Array.from(mp4.subarray(offset, offset + 9))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    // 3 frames at 30 fps = 100 ms in the movie header (timescale 1000).
    const mvhd = text.indexOf("mvhd");
    expect(new DataView(mp4.buffer).getUint32(mvhd + 20)).toBe(100);
  });

  it("writes a WebM with a duration, a VP9 track and a keyframe cluster", () => {
    const webm = muxWebm({ frames, width: 1280, height: 720, fps: 30, codec: "V_VP9" });
    expect(Array.from(webm.subarray(0, 4))).toEqual([0x1a, 0x45, 0xdf, 0xa3]);
    const text = new TextDecoder("latin1").decode(webm);
    expect(text).toContain("webm");
    expect(text).toContain("V_VP9");
    // setWebmDuration finds the Duration the muxer wrote and can overwrite it in place.
    const patched = setWebmDuration(webm, 1234);
    expect(patched.length).toBe(webm.length);
    expect(patched).not.toEqual(webm);
  });
});
