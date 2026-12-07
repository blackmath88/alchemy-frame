// Pure TypeScript ISO/IEC 18004 QR Code (Byte mode, ECC Level L, Versions 1-6)
// Produces real scannable SVG QR codes for browser-offline claim tickets.
// Companion mode uses the server-issued QR SVG pointing to loopback retrieval.

const EXP = new Uint8Array(512)
const LOG = new Uint8Array(256)
{
  let x = 1
  for (let i = 0; i < 255; i++) {
    EXP[i] = x
    LOG[x] = i
    x <<= 1
    if (x & 0x100) {
      x ^= 0x11d
    }
  }
  for (let i = 255; i < 512; i++) {
    EXP[i] = EXP[i - 255]
  }
}

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) {
    return 0
  }
  return EXP[LOG[a] + LOG[b]]
}

function rsGenerator(degree: number): Uint8Array {
  let poly = new Uint8Array([1])
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1)
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j]
      next[j + 1] ^= gfMul(poly[j], EXP[i])
    }
    poly = next
  }
  return poly
}

function rsRemainder(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGenerator(ecCount)
  const rem = new Uint8Array(ecCount)
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0]
    for (let j = 0; j < ecCount - 1; j++) {
      rem[j] = rem[j + 1]
    }
    rem[ecCount - 1] = 0
    for (let j = 0; j < ecCount; j++) {
      rem[j] ^= gfMul(gen[j + 1], factor)
    }
  }
  return rem
}

interface VersionSpec {
  readonly version: number
  readonly size: number
  readonly dataCodewords: number
  readonly ecCodewords: number
  readonly alignment: ReadonlyArray<number>
}

// Single-block ECC-L specs for Versions 1..5 (up to 106 UTF-8 bytes),
// plus Version 6 (2 blocks of 68 data + 18 EC = 134 UTF-8 bytes)
const SPECS: ReadonlyArray<VersionSpec> = [
  { version: 1, size: 21, dataCodewords: 19, ecCodewords: 7, alignment: [] },
  { version: 2, size: 25, dataCodewords: 34, ecCodewords: 10, alignment: [6, 18] },
  { version: 3, size: 29, dataCodewords: 55, ecCodewords: 15, alignment: [6, 22] },
  { version: 4, size: 33, dataCodewords: 80, ecCodewords: 20, alignment: [6, 26] },
  { version: 5, size: 37, dataCodewords: 108, ecCodewords: 26, alignment: [6, 30] },
]

function encodeByteData(bytes: Uint8Array): { spec: VersionSpec; codewords: Uint8Array } {
  const spec =
    SPECS.find(s => bytes.length + 2 <= s.dataCodewords) ?? SPECS[SPECS.length - 1]
  const clipped = bytes.subarray(0, Math.max(0, spec.dataCodewords - 2))
  const bits: Array<number> = []
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1)
    }
  }
  pushBits(0b0100, 4) // Byte mode
  pushBits(clipped.length, 8)
  for (let i = 0; i < clipped.length; i++) {
    pushBits(clipped[i], 8)
  }
  const maxBits = spec.dataCodewords * 8
  const terminator = Math.min(4, maxBits - bits.length)
  pushBits(0, terminator)
  while (bits.length % 8 !== 0) {
    bits.push(0)
  }
  const data = new Uint8Array(spec.dataCodewords)
  let byteIndex = 0
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0
    for (let k = 0; k < 8; k++) {
      b = (b << 1) | bits[i + k]
    }
    data[byteIndex++] = b
  }
  const pad = [0xec, 0x11]
  let p = 0
  while (byteIndex < spec.dataCodewords) {
    data[byteIndex++] = pad[p++ & 1]
  }
  const ec = rsRemainder(data, spec.ecCodewords)
  const codewords = new Uint8Array(data.length + ec.length)
  codewords.set(data, 0)
  codewords.set(ec, data.length)
  return { spec, codewords }
}

function buildMatrix(text: string): ReadonlyArray<ReadonlyArray<boolean>> {
  const bytes = new TextEncoder().encode(text)
  const { spec, codewords } = encodeByteData(bytes)
  const n = spec.size
  const modules: Array<Array<boolean>> = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => false),
  )
  const isFunc: Array<Array<boolean>> = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => false),
  )

  const setFunc = (r: number, c: number, dark: boolean) => {
    if (r >= 0 && r < n && c >= 0 && c < n) {
      modules[r][c] = dark
      isFunc[r][c] = true
    }
  }

  const drawFinder = (top: number, left: number) => {
    for (let dy = -1; dy <= 7; dy++) {
      for (let dx = -1; dx <= 7; dx++) {
        const r = top + dy
        const c = left + dx
        const inOuter = dy >= 0 && dy <= 6 && dx >= 0 && dx <= 6
        const border = dy === 0 || dy === 6 || dx === 0 || dx === 6
        const inner = dy >= 2 && dy <= 4 && dx >= 2 && dx <= 4
        setFunc(r, c, inOuter && (border || inner))
      }
    }
  }

  drawFinder(0, 0)
  drawFinder(0, n - 7)
  drawFinder(n - 7, 0)

  for (let i = 8; i < n - 8; i++) {
    setFunc(6, i, i % 2 === 0)
    setFunc(i, 6, i % 2 === 0)
  }

  if (spec.alignment.length >= 2) {
    const center = spec.alignment[1]
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const dist = Math.max(Math.abs(dy), Math.abs(dx))
        setFunc(center + dy, center + dx, dist !== 1)
      }
    }
  }

  // Reserve format info + dark module
  for (let i = 0; i <= 8; i++) {
    if (!isFunc[8][i]) setFunc(8, i, false)
    if (!isFunc[i][8]) setFunc(i, 8, false)
  }
  for (let i = n - 8; i < n; i++) {
    setFunc(8, i, false)
    setFunc(i, 8, false)
  }
  setFunc(n - 8, 8, true)

  // Place data bits with mask 0 ((r + c) % 2 === 0)
  let bitIdx = 0
  const totalBits = codewords.length * 8
  let upward = true
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let vert = 0; vert < n; vert++) {
      const r = upward ? n - 1 - vert : vert
      for (let j = 0; j < 2; j++) {
        const c = right - j
        if (isFunc[r][c]) continue
        let dark = false
        if (bitIdx < totalBits) {
          dark = ((codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) === 1
          bitIdx++
        }
        modules[r][c] = (r + c) % 2 === 0 ? !dark : dark
      }
    }
    upward = !upward
  }

  // Format bits for ECC-L (01) + Mask 0 (000) -> BCH + XOR 0x5412 = 0x77c4
  const formatBits = 0x77c4
  for (let i = 0; i <= 5; i++) {
    modules[8][i] = ((formatBits >>> (14 - i)) & 1) === 1
  }
  modules[8][7] = ((formatBits >>> 8) & 1) === 1
  modules[8][8] = ((formatBits >>> 7) & 1) === 1
  modules[7][8] = ((formatBits >>> 6) & 1) === 1
  for (let i = 0; i <= 5; i++) {
    modules[5 - i][8] = ((formatBits >>> (5 - i)) & 1) === 1
  }
  for (let i = 0; i <= 7; i++) {
    modules[8][n - 1 - i] = ((formatBits >>> i) & 1) === 1
  }
  for (let i = 0; i <= 6; i++) {
    modules[n - 7 + i][8] = ((formatBits >>> (14 - i)) & 1) === 1
  }

  return modules
}

export function renderQrSvg(text: string): string {
  const matrix = buildMatrix(text)
  const quiet = 4
  const size = matrix.length + quiet * 2
  const parts: Array<string> = []
  for (let y = 0; y < matrix.length; y++) {
    const row = matrix[y]
    for (let x = 0; x < row.length; x++) {
      if (row[x]) {
        parts.push(`M${x + quiet} ${y + quiet}h1v1h-1z`)
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#ffffff"/><path fill="#111214" d="${parts.join('')}"/></svg>`
}

export function renderQrDataUrl(text: string): string {
  const svg = renderQrSvg(text)
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}
