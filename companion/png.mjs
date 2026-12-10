// Pure deterministic PNG encoder for synthetic companion captures.
// Produces valid 24-bit RGB PNG files (no external image dependencies).
import { deflateSync, inflateSync } from 'node:zlib'

const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii')
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const body = Buffer.concat([typeBuf, data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body), 0)
  return Buffer.concat([len, body, crc])
}

// Canvas and FRAME's synthetic encoder write non-interlaced, 8-bit RGB(A).
// Validate the compressed scanlines, then persist the original encoded bytes.
export function isCapturePng(bytes) {
  if (bytes.length < 57 || !bytes.subarray(0, 8).equals(signature) ||
      bytes.readUInt32BE(8) !== 13 || bytes.toString('ascii', 12, 16) !== 'IHDR') return false
  const width = bytes.readUInt32BE(16)
  const height = bytes.readUInt32BE(20)
  const channels = bytes[25] === 2 ? 3 : bytes[25] === 6 ? 4 : 0
  if (!width || !height || width * height > 32_000_000 || !channels ||
      bytes[24] !== 8 || bytes[26] !== 0 || bytes[27] !== 0 || bytes[28] !== 0) return false

  const imageData = []
  let imageBytes = 0
  let ended = false
  let afterImageData = false
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const length = bytes.readUInt32BE(offset)
    const end = offset + 12 + length
    if (end > bytes.length || crc32(bytes.subarray(offset + 4, end - 4)) !== bytes.readUInt32BE(end - 4)) return false
    const kind = bytes.toString('latin1', offset + 4, offset + 8)
    if (kind === 'IDAT') {
      if (afterImageData) return false
      if (length) imageData.push(bytes.subarray(offset + 8, end - 4))
      imageBytes += length
    } else if (kind === 'IEND') {
      ended = length === 0 && end === bytes.length
      break
    } else {
      if (offset !== 8 && !/^[a-z][A-Za-z]{3}$/.test(kind)) return false
      if (imageBytes) afterImageData = true
    }
    offset = end
  }
  if (!ended || !imageBytes) return false
  const stride = width * channels + 1
  try {
    const rows = inflateSync(Buffer.concat(imageData, imageBytes), { maxOutputLength: stride * height })
    if (rows.length !== stride * height) return false
    for (let offset = 0; offset < rows.length; offset += stride) {
      if (rows[offset] > 4) return false
    }
    return true
  } catch {
    return false
  }
}

function hslToRgb(h, s, l) {
  const a = s * Math.min(l, 1 - l)
  const f = n => {
    const k = (n + h / 30) % 12
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return [f(0), f(8), f(4)]
}

export function syntheticPng(hue, seq, width = 96, height = 64) {
  const raw = Buffer.alloc(height * (1 + width * 3))
  const guests = 1 + (seq % 3)
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 3)
    raw[rowStart] = 0 // filter type None
    for (let x = 0; x < width; x++) {
      let [r, g, b] = hslToRgb(
        (hue + y * 1.5) % 360,
        0.55,
        0.34 + (x / width) * 0.3,
      )
      for (let i = 0; i < guests; i++) {
        const cx =
          ((i + 1) * width) / (guests + 1) + ((seq * 11 + i * 7) % 9) - 4
        const cy = height * 0.56
        const head = (x - cx) ** 2 + (y - (cy - 12)) ** 2 < 64
        const body = Math.abs(x - cx) < 10 && y > cy - 4
        if (head || body) {
          ;[r, g, b] = hslToRgb(
            (hue + 180 + i * 40 + seq * 13) % 360,
            0.62,
            head ? 0.76 : 0.45,
          )
        }
      }
      const off = rowStart + 1 + x * 3
      raw[off] = r
      raw[off + 1] = g
      raw[off + 2] = b
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // RGB color type
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
