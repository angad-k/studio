// A small lossless PNG optimiser: exact pixels in, the smallest PNG this can find out.
// - fewer than 257 colours: palette PNG (1/2/4/8-bit), else RGB (or RGBA if any alpha);
// - filters: tries "none", each fixed filter and the per-row minimum-sum heuristic;
// - zlib level 9 with the default and "filtered" strategies.
// Used for pixel art, which spec 4.3 keeps lossless, and by tools/render.mjs for the share images and icons.
import { deflateSync, constants } from "node:zlib";

const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = (buf) => { let c = -1; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (type, data) => {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0); out.write(type, 4, "latin1"); data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
};

function filterRows(raw, rowBytes, h, bpp, mode) {
  const out = Buffer.alloc((rowBytes + 1) * h);
  const prev = Buffer.alloc(rowBytes);
  const cand = [0, 1, 2, 3, 4].map(() => Buffer.alloc(rowBytes));
  for (let y = 0; y < h; y++) {
    const row = raw.subarray(y * rowBytes, (y + 1) * rowBytes);
    const up = y ? raw.subarray((y - 1) * rowBytes, y * rowBytes) : prev;
    for (let i = 0; i < rowBytes; i++) {
      const a = i >= bpp ? row[i - bpp] : 0, b = up[i], c = i >= bpp ? up[i - bpp] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      cand[0][i] = row[i]; cand[1][i] = row[i] - a; cand[2][i] = row[i] - b;
      cand[3][i] = row[i] - ((a + b) >> 1); cand[4][i] = row[i] - pr;
    }
    let f = mode;
    if (mode === "adaptive") {
      let best = Infinity;
      for (let k = 0; k < 5; k++) { let s = 0; for (const v of cand[k]) s += v < 128 ? v : 256 - v; if (s < best) { best = s; f = k; } }
    }
    out[y * (rowBytes + 1)] = f;
    cand[f].copy(out, y * (rowBytes + 1) + 1);
  }
  return out;
}

export function encodePNG(rgba, w, h) {
  let alpha = false;
  const colours = new Map();
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] !== 255) alpha = true;
    if (colours.size <= 256) {
      const k = rgba.readUInt32BE(i);
      if (!colours.has(k)) colours.set(k, colours.size);
    }
  }
  let raw, rowBytes, bpp, ihdrType, depth = 8, extra = [];
  if (colours.size <= 256) {
    depth = colours.size <= 2 ? 1 : colours.size <= 4 ? 2 : colours.size <= 16 ? 4 : 8;
    rowBytes = Math.ceil((w * depth) / 8); bpp = 1; ihdrType = 3;
    raw = Buffer.alloc(rowBytes * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const idx = colours.get(rgba.readUInt32BE((y * w + x) * 4));
      const bit = x * depth;
      raw[y * rowBytes + (bit >> 3)] |= idx << (8 - depth - (bit & 7));
    }
    const plte = Buffer.alloc(colours.size * 3), trns = Buffer.alloc(colours.size);
    for (const [k, i] of colours) { plte[i * 3] = k >>> 24; plte[i * 3 + 1] = (k >>> 16) & 255; plte[i * 3 + 2] = (k >>> 8) & 255; trns[i] = k & 255; }
    extra.push(chunk("PLTE", plte));
    if (alpha) extra.push(chunk("tRNS", trns));
  } else {
    bpp = alpha ? 4 : 3; ihdrType = alpha ? 6 : 2; rowBytes = w * bpp;
    raw = Buffer.alloc(rowBytes * h);
    for (let p = 0, q = 0; p < rgba.length; p += 4) { raw[q++] = rgba[p]; raw[q++] = rgba[p + 1]; raw[q++] = rgba[p + 2]; if (alpha) raw[q++] = rgba[p + 3]; }
  }
  const modes = ihdrType === 3 ? [0, "adaptive"] : [0, 1, 2, 4, "adaptive"];
  let best = null;
  for (const m of modes) {
    const filtered = filterRows(raw, rowBytes, h, bpp, m);
    for (const strategy of [constants.Z_DEFAULT_STRATEGY, constants.Z_FILTERED]) {
      const z = deflateSync(filtered, { level: 9, memLevel: 9, strategy });
      if (!best || z.length < best.length) best = z;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = depth; ihdr[9] = ihdrType;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), ...extra, chunk("IDAT", best), chunk("IEND", Buffer.alloc(0))]);
}

export const colourCount = (rgba) => { const s = new Set(); for (let i = 0; i < rgba.length; i += 4) s.add(rgba.readUInt32BE(i)); return s.size; };
