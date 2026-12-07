// Synthetic camera and deterministic image processing. No real photos: every
// image is generated from (booth hue, capture sequence). Pure functions, so the
// same bytes come out in Node, in the browser and in a Worker.

export const WIDTH = 48;
export const HEIGHT = 32;
export const THUMB_SCALE = 4;

/** Raw RGB image: 4-byte header (w, h as u16 LE) followed by w*h*3 bytes. */
export type Image = Uint8Array;

const hsl = (h: number, s: number, l: number): [number, number, number] => {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [f(0), f(8), f(4)];
};

const header = (w: number, h: number) => [w & 0xff, w >> 8, h & 0xff, h >> 8];

export const sizeOf = (img: Image) => ({ w: img[0]! | (img[1]! << 8), h: img[2]! | (img[3]! << 8) });

/** Deterministic synthetic "photo": a backdrop in the booth's colour and a few guests. */
export const capture = (hue: number, seq: number): Image => {
  const img = new Uint8Array(4 + WIDTH * HEIGHT * 3);
  img.set(header(WIDTH, HEIGHT));
  const guests = 1 + (seq % 3);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      let [r, g, b] = hsl((hue + y * 2) % 360, 0.55, 0.35 + (x / WIDTH) * 0.3);
      for (let i = 0; i < guests; i++) {
        const cx = ((i + 1) * WIDTH) / (guests + 1) + ((seq * 7 + i * 5) % 5) - 2;
        const cy = HEIGHT * 0.55;
        const head = (x - cx) ** 2 + (y - (cy - 6)) ** 2 < 16;
        const body = Math.abs(x - cx) < 5 && y > cy - 2;
        if (head || body) [r, g, b] = hsl((hue + 180 + i * 40 + seq * 13) % 360, 0.6, head ? 0.75 : 0.45);
      }
      const o = 4 + (y * WIDTH + x) * 3;
      img[o] = r;
      img[o + 1] = g;
      img[o + 2] = b;
    }
  }
  return img;
};

/** Box-filter downsample. Deterministic: integer arithmetic only. */
export const thumbnail = (img: Image, scale = THUMB_SCALE): Image => {
  const { w, h } = sizeOf(img);
  const tw = Math.floor(w / scale);
  const th = Math.floor(h / scale);
  const out = new Uint8Array(4 + tw * th * 3);
  out.set(header(tw, th));
  for (let ty = 0; ty < th; ty++) {
    for (let tx = 0; tx < tw; tx++) {
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let dy = 0; dy < scale; dy++) {
          for (let dx = 0; dx < scale; dx++) {
            sum += img[4 + ((ty * scale + dy) * w + (tx * scale + dx)) * 3 + c]!;
          }
        }
        out[4 + (ty * tw + tx) * 3 + c] = Math.floor(sum / (scale * scale));
      }
    }
  }
  return out;
};

/** FNV-1a 32-bit, hex. Used as a content fingerprint in receipts and spans (never the bytes). */
export const digest = (bytes: Uint8Array): string => {
  let h = 0x811c9dc5;
  for (const b of bytes) {
    h ^= b;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
};

/** Dominant hue bucket, used by the deterministic caption fixture. */
export const dominantTone = (img: Image): "warm" | "green" | "cool" | "violet" => {
  let r = 0, g = 0, b = 0;
  for (let i = 4; i < img.length; i += 3) {
    r += img[i]!;
    g += img[i + 1]!;
    b += img[i + 2]!;
  }
  if (r >= g && r >= b) return b > g ? "violet" : "warm";
  if (g >= b) return "green";
  return "cool";
};

/** Encode as a 24-bit BMP so a browser can display it without a canvas. */
export const toBmp = (img: Image): Uint8Array => {
  const { w, h } = sizeOf(img);
  const rowSize = Math.ceil((w * 3) / 4) * 4;
  const size = 54 + rowSize * h;
  const out = new Uint8Array(size);
  const dv = new DataView(out.buffer);
  out[0] = 0x42;
  out[1] = 0x4d;
  dv.setUint32(2, size, true);
  dv.setUint32(10, 54, true);
  dv.setUint32(14, 40, true);
  dv.setInt32(18, w, true);
  dv.setInt32(22, -h, true);
  dv.setUint16(26, 1, true);
  dv.setUint16(28, 24, true);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const s = 4 + (y * w + x) * 3;
      const d = 54 + y * rowSize + x * 3;
      out[d] = img[s + 2]!;
      out[d + 1] = img[s + 1]!;
      out[d + 2] = img[s]!;
    }
  }
  return out;
};

export const toDataUrl = (img: Image): string => {
  const bmp = toBmp(img);
  let bin = "";
  for (const b of bmp) bin += String.fromCharCode(b);
  return `data:image/bmp;base64,${btoa(bin)}`;
};
