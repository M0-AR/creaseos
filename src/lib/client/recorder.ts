/**
 * Records a WebGL canvas to a video file with the browser's own encoders (no libraries). The animation is stepped
 * one frame at a time, each frame drawn for its exact time. Where WebCodecs is available every frame is encoded with
 * its own timestamp and packed into MP4 or WebM here, so the video is frame-exact however slow the drawing is;
 * elsewhere MediaRecorder records the canvas stream paced to the clock. MP4 (H.264) is preferred when the browser
 * can write it, otherwise WebM (VP9, then VP8).
 */

export type VideoSize = "720p" | "1080p";
export type VideoFormat = "auto" | "mp4" | "webm";

export const VIDEO_SIZES: Record<VideoSize, { width: number; height: number; label: string; bitrate: number }> = {
  "720p": { width: 1280, height: 720, label: "720p · 1280 × 720", bitrate: 6_000_000 },
  "1080p": { width: 1920, height: 1080, label: "1080p · 1920 × 1080", bitrate: 12_000_000 },
};

export interface MimeChoice {
  mimeType: string;
  extension: "mp4" | "webm";
}

const MP4_TYPES = [
  "video/mp4;codecs=avc1.640028",
  "video/mp4;codecs=avc1.4d0028",
  "video/mp4;codecs=avc1.42E01F",
  "video/mp4;codecs=avc1",
  "video/mp4",
];
const WEBM_TYPES = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];

/** The best recording type the browser supports for the wanted format, or null when it cannot record. */
export function pickMimeType(format: VideoFormat, isSupported: (type: string) => boolean): MimeChoice | null {
  const ok = (type: string) => {
    try {
      return isSupported(type);
    } catch {
      return false;
    }
  };
  const mp4 = MP4_TYPES.find(ok);
  const webm = WEBM_TYPES.find(ok);
  const order: (MimeChoice | null)[] =
    format === "webm"
      ? [webm ? { mimeType: webm, extension: "webm" } : null, mp4 ? { mimeType: mp4, extension: "mp4" } : null]
      : [mp4 ? { mimeType: mp4, extension: "mp4" } : null, webm ? { mimeType: webm, extension: "webm" } : null];
  return order.find((c) => c !== null) ?? null;
}

export function canRecordVideo(): boolean {
  if (typeof window !== "undefined" && typeof window.VideoEncoder !== "undefined") return true;
  return (
    typeof window !== "undefined" &&
    typeof window.MediaRecorder !== "undefined" &&
    typeof HTMLCanvasElement !== "undefined" &&
    typeof HTMLCanvasElement.prototype.captureStream === "function" &&
    pickMimeType("auto", (t) => MediaRecorder.isTypeSupported(t)) !== null
  );
}

/** Number of frames to render, and the normalised time of frame i (a loop never repeats its first frame). */
export function frameTimes(durationSec: number, fps: number, loop: boolean): number[] {
  const n = Math.max(2, Math.round(durationSec * fps));
  return Array.from({ length: n }, (_, i) => (loop ? i / n : i / (n - 1)));
}

export function videoFileName(base: string, size: VideoSize, extension: string): string {
  const safe = base
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${safe || "mockup"}-${size}.${extension}`;
}

export interface RecordCanvasOptions {
  canvas: HTMLCanvasElement;
  durationSec: number;
  fps?: number;
  loop: boolean;
  size: VideoSize;
  format?: VideoFormat;
  baseName?: string;
  /** Draw frame i at normalised time t. Called once per frame, in order. */
  renderFrame: (t: number, index: number) => void;
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

export interface RecordingResult {
  blob: Blob;
  fileName: string;
  mimeType: string;
  width: number;
  height: number;
  durationSec: number;
}

// ── WebM duration ───────────────────────────────────────────────────────────
// Chrome's MediaRecorder writes WebM as a live stream, without a Duration in the segment info, so players cannot
// show the length or seek. These helpers add it (EBML: Segment 0x18538067 › Info 0x1549A966 › Duration 0x4489).

function readVint(buf: Uint8Array, pos: number, keepMarker: boolean): { value: number; length: number } | null {
  const first = buf[pos];
  if (first === undefined || first === 0) return null;
  let length = 1;
  while (length <= 8 && !(first & (0x80 >> (length - 1)))) length++;
  if (length > 8 || pos + length > buf.length) return null;
  let value = keepMarker ? first : first & (0xff >> length);
  for (let i = 1; i < length; i++) value = value * 256 + buf[pos + i];
  return { value, length };
}

function isUnknownSize(buf: Uint8Array, pos: number, length: number): boolean {
  if ((buf[pos] & (0xff >> length)) !== 0xff >> length) return false;
  for (let i = 1; i < length; i++) if (buf[pos + i] !== 0xff) return false;
  return true;
}

function writeSize(value: number, length: number): Uint8Array | null {
  if (value >= Math.pow(2, 7 * length) - 1) return null;
  const out = new Uint8Array(length);
  let v = value;
  for (let i = length - 1; i >= 0; i--) {
    out[i] = v % 256;
    v = Math.floor(v / 256);
  }
  out[0] |= 0x80 >> (length - 1);
  return out;
}

/**
 * Returns the WebM bytes with the segment Duration set (in milliseconds, at the default 1 ms timecode scale), or
 * the input unchanged when it is not a WebM file this can safely patch.
 */
export function setWebmDuration(buf: Uint8Array, durationMs: number): Uint8Array {
  const header = readVint(buf, 0, true);
  if (!header || header.value !== 0x1a45dfa3) return buf;
  const headerSize = readVint(buf, header.length, false);
  if (!headerSize) return buf;
  let pos = header.length + headerSize.length + headerSize.value;
  const segId = readVint(buf, pos, true);
  if (!segId || segId.value !== 0x18538067) return buf;
  const segSizePos = pos + segId.length;
  const segSize = readVint(buf, segSizePos, false);
  if (!segSize) return buf;
  const segUnknown = isUnknownSize(buf, segSizePos, segSize.length);
  pos = segSizePos + segSize.length;
  // Info comes near the start, before the first cluster.
  for (let guard = 0; guard < 16 && pos < buf.length; guard++) {
    const id = readVint(buf, pos, true);
    const sizePos = pos + (id?.length ?? 0);
    const size = id ? readVint(buf, sizePos, false) : null;
    if (!id || !size || isUnknownSize(buf, sizePos, size.length)) return buf;
    const dataStart = sizePos + size.length;
    if (id.value !== 0x1549a966) {
      pos = dataStart + size.value;
      continue;
    }
    const dataEnd = dataStart + size.value;
    // An existing Duration is overwritten in place.
    let p = dataStart;
    while (p < dataEnd) {
      const cid = readVint(buf, p, true);
      const csize = cid ? readVint(buf, p + cid.length, false) : null;
      if (!cid || !csize) return buf;
      const cdata = p + cid.length + csize.length;
      if (cid.value === 0x4489 && (csize.value === 8 || csize.value === 4)) {
        const out = buf.slice();
        const view = new DataView(out.buffer, out.byteOffset + cdata, csize.value);
        if (csize.value === 8) view.setFloat64(0, durationMs);
        else view.setFloat32(0, durationMs);
        return out;
      }
      p = cdata + csize.value;
    }
    const element = new Uint8Array(11);
    element.set([0x44, 0x89, 0x88]);
    new DataView(element.buffer).setFloat64(3, durationMs);
    const newInfoSize = writeSize(size.value + element.length, size.length);
    if (!newInfoSize) return buf;
    let newSegSize: Uint8Array | null = null;
    if (!segUnknown) {
      newSegSize = writeSize(segSize.value + element.length, segSize.length);
      if (!newSegSize) return buf;
    }
    const out = new Uint8Array(buf.length + element.length);
    out.set(buf.subarray(0, dataEnd), 0);
    out.set(element, dataEnd);
    out.set(buf.subarray(dataEnd), dataEnd + element.length);
    out.set(newInfoSize, sizePos);
    if (newSegSize) out.set(newSegSize, segSizePos);
    return out;
  }
  return buf;
}

// ── Muxers for frames encoded with WebCodecs ────────────────────────────────

export interface EncodedFrame {
  data: Uint8Array;
  key: boolean;
}

export interface MuxInput {
  frames: EncodedFrame[];
  width: number;
  height: number;
  fps: number;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

function u(bytes: number, value: number): Uint8Array {
  const out = new Uint8Array(bytes);
  let v = value;
  for (let i = bytes - 1; i >= 0; i--) {
    out[i] = v % 256;
    v = Math.floor(v / 256);
  }
  return out;
}

const ascii = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0));

// WebM (Matroska): EBML elements with 8-byte sizes, one cluster per keyframe.
function ebml(id: number, payload: Uint8Array): Uint8Array {
  const idBytes = u(id > 0xffffff ? 4 : id > 0xffff ? 3 : id > 0xff ? 2 : 1, id);
  const size = u(8, payload.length);
  size[0] = 0x01;
  return concat([idBytes, size, payload]);
}
const euint = (id: number, value: number) => ebml(id, u(value > 0xffffff ? 8 : value > 0xffff ? 4 : value > 0xff ? 2 : 1, value));
function efloat(id: number, value: number): Uint8Array {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setFloat64(0, value);
  return ebml(id, b);
}

export function muxWebm(input: MuxInput & { codec: "V_VP9" | "V_VP8" }): Uint8Array {
  const frameMs = 1000 / input.fps;
  const header = ebml(
    0x1a45dfa3,
    concat([euint(0x4286, 1), euint(0x42f7, 1), euint(0x42f2, 4), euint(0x42f3, 8), ebml(0x4282, ascii("webm")), euint(0x4287, 4), euint(0x4285, 2)]),
  );
  const info = ebml(
    0x1549a966,
    concat([euint(0x2ad7b1, 1_000_000), ebml(0x4d80, ascii("CreaseOS")), ebml(0x5741, ascii("CreaseOS")), efloat(0x4489, input.frames.length * frameMs)]),
  );
  const tracks = ebml(
    0x1654ae6b,
    ebml(
      0xae,
      concat([
        euint(0xd7, 1),
        euint(0x73c5, 1),
        euint(0x83, 1),
        euint(0x9c, 0),
        ebml(0x86, ascii(input.codec)),
        euint(0x23e383, Math.round(1e9 / input.fps)),
        ebml(0xe0, concat([euint(0xb0, input.width), euint(0xba, input.height)])),
      ]),
    ),
  );
  const clusters: Uint8Array[] = [];
  let blocks: Uint8Array[] = [];
  let clusterMs = 0;
  const flush = () => {
    if (blocks.length) clusters.push(ebml(0x1f43b675, concat([euint(0xe7, clusterMs), ...blocks])));
    blocks = [];
  };
  input.frames.forEach((f, i) => {
    const ms = Math.round(i * frameMs);
    if (f.key || i === 0 || ms - clusterMs > 30000) {
      flush();
      clusterMs = ms;
    }
    const head = new Uint8Array(4);
    head[0] = 0x81; // track 1
    new DataView(head.buffer).setInt16(1, ms - clusterMs);
    head[3] = f.key ? 0x80 : 0;
    blocks.push(ebml(0xa3, concat([head, f.data])));
  });
  flush();
  return concat([header, ebml(0x18538067, concat([info, tracks, ...clusters]))]);
}

// MP4 (ISO BMFF) with one H.264 track: ftyp, mdat, then moov with the sample tables.
function box(type: string, ...parts: Uint8Array[]): Uint8Array {
  const body = concat(parts);
  return concat([u(4, body.length + 8), ascii(type), body]);
}
const fullBox = (type: string, version: number, flags: number, ...parts: Uint8Array[]) => box(type, u(1, version), u(3, flags), ...parts);
const MATRIX = concat([u(4, 0x10000), u(4, 0), u(4, 0), u(4, 0), u(4, 0x10000), u(4, 0), u(4, 0), u(4, 0), u(4, 0x40000000)]);

export function muxMp4(input: MuxInput & { avcC: Uint8Array }): Uint8Array {
  const n = input.frames.length;
  const timescale = input.fps * 1000;
  const delta = 1000;
  const durationMs = Math.round((n * 1000) / input.fps);
  const ftyp = box("ftyp", ascii("isom"), u(4, 512), ascii("isom"), ascii("iso2"), ascii("avc1"), ascii("mp41"));
  const mdatBody = concat(input.frames.map((f) => f.data));
  const mdatHeader = concat([u(4, mdatBody.length + 8), ascii("mdat")]);
  const dataOffset = ftyp.length + mdatHeader.length;

  const avc1 = box(
    "avc1",
    u(6, 0),
    u(2, 1),
    u(16, 0),
    u(2, input.width),
    u(2, input.height),
    u(4, 0x00480000),
    u(4, 0x00480000),
    u(4, 0),
    u(2, 1),
    new Uint8Array(32),
    u(2, 0x18),
    u(2, 0xffff),
    box("avcC", input.avcC),
  );
  const keys = input.frames.map((f, i) => (f.key ? i + 1 : 0)).filter((k) => k > 0);
  const stbl = box(
    "stbl",
    fullBox("stsd", 0, 0, u(4, 1), avc1),
    fullBox("stts", 0, 0, u(4, 1), u(4, n), u(4, delta)),
    fullBox("stss", 0, 0, u(4, keys.length), ...keys.map((k) => u(4, k))),
    fullBox("stsc", 0, 0, u(4, 1), u(4, 1), u(4, n), u(4, 1)),
    fullBox("stsz", 0, 0, u(4, 0), u(4, n), ...input.frames.map((f) => u(4, f.data.length))),
    fullBox("stco", 0, 0, u(4, 1), u(4, dataOffset)),
  );
  const minf = box(
    "minf",
    fullBox("vmhd", 0, 1, u(8, 0)),
    box("dinf", fullBox("dref", 0, 0, u(4, 1), fullBox("url ", 0, 1))),
    stbl,
  );
  const mdia = box(
    "mdia",
    fullBox("mdhd", 0, 0, u(4, 0), u(4, 0), u(4, timescale), u(4, n * delta), u(2, 0x55c4), u(2, 0)),
    fullBox("hdlr", 0, 0, u(4, 0), ascii("vide"), u(12, 0), ascii("VideoHandler\0")),
    minf,
  );
  const tkhd = fullBox("tkhd", 0, 3, u(4, 0), u(4, 0), u(4, 1), u(4, 0), u(4, durationMs), u(8, 0), u(2, 0), u(2, 0), u(2, 0), u(2, 0), MATRIX, u(4, input.width * 0x10000), u(4, input.height * 0x10000));
  const mvhd = fullBox("mvhd", 0, 0, u(4, 0), u(4, 0), u(4, 1000), u(4, durationMs), u(4, 0x10000), u(2, 0x100), u(10, 0), MATRIX, u(24, 0), u(4, 2));
  const moov = box("moov", mvhd, box("trak", tkhd, mdia));
  return concat([ftyp, mdatHeader, mdatBody, moov]);
}

// ── Recording ───────────────────────────────────────────────────────────────

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, Math.max(0, ms)));

interface WebCodecsPlan {
  extension: "mp4" | "webm";
  mimeType: string;
  config: VideoEncoderConfig;
  webmCodec?: "V_VP9" | "V_VP8";
}

async function planWebCodecs(format: VideoFormat, width: number, height: number, bitrate: number, fps: number): Promise<WebCodecsPlan | null> {
  if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") return null;
  const base = { width, height, bitrate, framerate: fps, latencyMode: "realtime" as const };
  const mp4: WebCodecsPlan = {
    extension: "mp4",
    mimeType: "video/mp4;codecs=avc1.640028",
    config: { ...base, codec: "avc1.640028", avc: { format: "avc" } },
  };
  const vp9: WebCodecsPlan = { extension: "webm", mimeType: "video/webm;codecs=vp9", config: { ...base, codec: "vp09.00.40.08" }, webmCodec: "V_VP9" };
  const vp8: WebCodecsPlan = { extension: "webm", mimeType: "video/webm;codecs=vp8", config: { ...base, codec: "vp8" }, webmCodec: "V_VP8" };
  const order = format === "webm" ? [vp9, vp8, mp4] : [mp4, vp9, vp8];
  for (const plan of order) {
    try {
      const r = await VideoEncoder.isConfigSupported(plan.config);
      if (r.supported) return plan;
    } catch {
      /* try the next codec */
    }
  }
  return null;
}

/** Frame-exact path: every frame is encoded with its own timestamp, however long it takes to draw. */
async function recordWithWebCodecs(opts: RecordCanvasOptions, plan: WebCodecsPlan, fps: number): Promise<RecordingResult> {
  const { width, height } = VIDEO_SIZES[opts.size];
  const frames: EncodedFrame[] = [];
  let description: Uint8Array | null = null;
  let failure: unknown = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      frames.push({ data, key: chunk.type === "key" });
      const desc = meta?.decoderConfig?.description;
      if (desc && !description) {
        description =
          ArrayBuffer.isView(desc)
            ? new Uint8Array(desc.buffer, desc.byteOffset, desc.byteLength).slice()
            : new Uint8Array(desc as ArrayBuffer).slice();
      }
    },
    error: (e) => {
      failure = e;
    },
  });
  encoder.configure(plan.config);
  const times = frameTimes(opts.durationSec, fps, opts.loop);
  const frameUs = 1e6 / fps;
  try {
    for (let i = 0; i < times.length; i++) {
      if (opts.signal?.aborted) throw new DOMException("Recording cancelled.", "AbortError");
      if (failure) throw failure;
      opts.renderFrame(times[i], i);
      const frame = new VideoFrame(opts.canvas, { timestamp: Math.round(i * frameUs), duration: Math.round(frameUs) });
      encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
      frame.close();
      opts.onProgress?.((i + 1) / times.length);
      // Keep the encoder queue short and let the page breathe.
      while (encoder.encodeQueueSize > 3) await sleep(4);
      if (i % 4 === 3) await sleep(0);
    }
    await encoder.flush();
    if (failure) throw failure;
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
  const input = { frames, width, height, fps };
  let bytes: Uint8Array;
  if (plan.extension === "mp4") {
    if (!description) throw new Error("The H.264 encoder gave no stream description.");
    bytes = muxMp4({ ...input, avcC: description });
  } else {
    bytes = muxWebm({ ...input, codec: plan.webmCodec! });
  }
  return {
    blob: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: plan.mimeType.split(";")[0] }),
    fileName: videoFileName(opts.baseName ?? "mockup", opts.size, plan.extension),
    mimeType: plan.mimeType,
    width,
    height,
    durationSec: frames.length / fps,
  };
}

/** Fallback for browsers without WebCodecs: MediaRecorder on the canvas stream, paced to the clock. */
async function recordWithMediaRecorder(opts: RecordCanvasOptions, fps: number): Promise<RecordingResult> {
  const choice = pickMimeType(opts.format ?? "auto", (t) => MediaRecorder.isTypeSupported(t));
  if (!choice) throw new Error("This browser cannot record video.");
  const { width, height, bitrate } = VIDEO_SIZES[opts.size];

  const stream = opts.canvas.captureStream(0);
  const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;
  if (!track) throw new Error("This browser cannot record video.");

  const recorder = new MediaRecorder(stream, { mimeType: choice.mimeType, videoBitsPerSecond: bitrate });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };
  const stopped = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve();
    recorder.onerror = () => reject(new Error("Recording failed."));
  });

  const times = frameTimes(opts.durationSec, fps, opts.loop);
  const frameMs = 1000 / fps;
  let aborted = false;
  let elapsedMs = 0;
  try {
    // Draw the first frame before starting so the video does not open on a stale image.
    opts.renderFrame(times[0], 0);
    recorder.start();
    await sleep(0);
    const start = performance.now();
    for (let i = 0; i < times.length; i++) {
      if (opts.signal?.aborted) {
        aborted = true;
        break;
      }
      if (i > 0) opts.renderFrame(times[i], i);
      track.requestFrame();
      opts.onProgress?.((i + 1) / times.length);
      // Let the browser present the canvas so the recorder takes this frame before the next one is drawn.
      await new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
      await sleep(start + (i + 1) * frameMs - performance.now());
    }
    elapsedMs = performance.now() - start;
  } finally {
    if (recorder.state !== "inactive") recorder.stop();
    await stopped.catch(() => undefined);
    track.stop();
  }
  if (aborted) throw new DOMException("Recording cancelled.", "AbortError");

  const type = choice.mimeType.split(";")[0];
  let blob = new Blob(chunks, { type });
  if (choice.extension === "webm") {
    // The recorder stamps frames by the clock, so the real length is the time the frames took.
    const fixed = setWebmDuration(new Uint8Array(await blob.arrayBuffer()), Math.round(elapsedMs));
    blob = new Blob([fixed as Uint8Array<ArrayBuffer>], { type });
  }
  return {
    blob,
    fileName: videoFileName(opts.baseName ?? "mockup", opts.size, choice.extension),
    mimeType: choice.mimeType,
    width,
    height,
    durationSec: Math.round(elapsedMs) / 1000,
  };
}

export async function recordCanvas(opts: RecordCanvasOptions): Promise<RecordingResult> {
  const fps = opts.fps ?? 30;
  const { width, height, bitrate } = VIDEO_SIZES[opts.size];
  const plan = await planWebCodecs(opts.format ?? "auto", width, height, bitrate, fps);
  if (plan) return recordWithWebCodecs(opts, plan, fps);
  return recordWithMediaRecorder(opts, fps);
}
