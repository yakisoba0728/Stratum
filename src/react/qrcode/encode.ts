// A QR Code (model 2) encoder after ISO/IEC 18004: numeric, alphanumeric and byte (UTF-8) modes, error correction L, M,
// Q and H, the smallest version that fits (1–40), Reed–Solomon over GF(256), and the mask with the lowest penalty.
// Plain functions with no DOM: a server component may call `encodeQR` and draw the modules itself.

export type QRErrorLevel = "L" | "M" | "Q" | "H";
export type QRMode = "numeric" | "alphanumeric" | "byte";

export interface QROptions {
  /** Error correction: L recovers about 7% of the symbol, M 15%, Q 25%, H 30%. Default "M". */
  level?: QRErrorLevel;
  /** Force a mode. By default the narrowest that holds the whole text: numeric, then alphanumeric, then byte. */
  mode?: QRMode;
  /** The smallest version to use (1–40). Default 1. */
  minVersion?: number;
  /** The largest version to try (1–40). Default 40. */
  maxVersion?: number;
  /** Force a mask (0–7). By default the one with the lowest penalty score. */
  mask?: number;
}

export interface QRMatrix {
  /** 1–40: the symbol is 17 + 4 × version modules wide. */
  version: number;
  /** Modules per side (without the quiet zone). */
  size: number;
  level: QRErrorLevel;
  mode: QRMode;
  mask: number;
  /** Row-major, `size × size`: 1 is a dark module. `modules[y * size + x]`. */
  modules: Uint8Array;
}

// Indexed [level][version]; index 0 is unused.
const ECC_PER_BLOCK: Record<QRErrorLevel, number[]> = {
  L: [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  M: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  Q: [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  H: [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
};
const BLOCKS: Record<QRErrorLevel, number[]> = {
  L: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  M: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  Q: [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  H: [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
};
/** The two format bits of each level (the spec's order: M is 00). */
const LEVEL_BITS: Record<QRErrorLevel, number> = { L: 1, M: 0, Q: 3, H: 2 };
/** Bits of the character count, for versions 1–9, 10–26 and 27–40. */
const COUNT_BITS: Record<QRMode, [number, number, number]> = { numeric: [10, 12, 14], alphanumeric: [9, 11, 13], byte: [8, 16, 16] };
const MODE_BITS: Record<QRMode, number> = { numeric: 0x1, alphanumeric: 0x2, byte: 0x4 };
const ALPHANUMERIC = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";

const countBits = (mode: QRMode, version: number) => COUNT_BITS[mode][version <= 9 ? 0 : version <= 26 ? 1 : 2];

/** Modules left for data and error correction once the function patterns are drawn. */
export function rawDataModules(version: number): number {
  let n = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const align = Math.floor(version / 7) + 2;
    n -= (25 * align - 10) * align - 55;
    if (version >= 7) n -= 36;
  }
  return n;
}

/** Data codewords (bytes) a version holds at a level. */
export function dataCodewords(version: number, level: QRErrorLevel): number {
  return Math.floor(rawDataModules(version) / 8) - ECC_PER_BLOCK[level][version]! * BLOCKS[level][version]!;
}

/** Centres of the alignment patterns along one axis (version 1 has none). */
export function alignmentPositions(version: number): number[] {
  if (version === 1) return [];
  const count = Math.floor(version / 7) + 2;
  const step = Math.floor((version * 8 + count * 3 + 5) / (count * 4 - 4)) * 2;
  const out = [6];
  for (let pos = version * 4 + 10; out.length < count; pos -= step) out.splice(1, 0, pos);
  return out;
}

/** The narrowest mode that holds all of `text`. */
export function detectMode(text: string): QRMode {
  if (/^[0-9]*$/.test(text)) return "numeric";
  if ([...text].every((c) => ALPHANUMERIC.includes(c))) return "alphanumeric";
  return "byte";
}

const utf8 = (text: string) => new TextEncoder().encode(text);

class Bits {
  data: number[] = [];
  push(value: number, length: number) {
    for (let i = length - 1; i >= 0; i--) this.data.push((value >>> i) & 1);
  }
}

/** The segment's payload bits (without mode and count) and its character count. */
function payload(text: string, mode: QRMode): { bits: Bits; count: number } {
  const bits = new Bits();
  if (mode === "numeric") {
    if (!/^[0-9]*$/.test(text)) throw new RangeError("QRCode: numeric mode takes digits only");
    for (let i = 0; i < text.length; i += 3) {
      const chunk = text.slice(i, i + 3);
      bits.push(Number(chunk), chunk.length * 3 + 1);
    }
    return { bits, count: text.length };
  }
  if (mode === "alphanumeric") {
    for (let i = 0; i < text.length; i += 2) {
      const a = ALPHANUMERIC.indexOf(text[i]!);
      const b = i + 1 < text.length ? ALPHANUMERIC.indexOf(text[i + 1]!) : -2;
      if (a < 0 || b === -1) throw new RangeError("QRCode: alphanumeric mode takes 0–9, A–Z, space and $%*+-./: only");
      if (b === -2) bits.push(a, 6);
      else bits.push(a * 45 + b, 11);
    }
    return { bits, count: text.length };
  }
  const bytes = utf8(text);
  for (const b of bytes) bits.push(b, 8);
  return { bits, count: bytes.length };
}

// GF(256) with the QR polynomial x^8 + x^4 + x^3 + x^2 + 1.
function gfMultiply(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}

/** The generator polynomial of `degree` (coefficients from the highest power down, the leading 1 left out). */
export function rsGenerator(degree: number): number[] {
  const result = new Array<number>(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < result.length; j++) {
      result[j] = gfMultiply(result[j]!, root);
      if (j + 1 < result.length) result[j]! ^= result[j + 1]!;
    }
    root = gfMultiply(root, 0x02);
  }
  return result;
}

/** The Reed–Solomon error correction codewords of `data` for a generator from `rsGenerator`. */
export function rsRemainder(data: ArrayLike<number>, generator: number[]): number[] {
  const result = new Array<number>(generator.length).fill(0);
  for (let k = 0; k < data.length; k++) {
    const factor = data[k]! ^ result.shift()!;
    result.push(0);
    for (let i = 0; i < generator.length; i++) result[i]! ^= gfMultiply(generator[i]!, factor);
  }
  return result;
}

/** The data codewords (with terminator and padding) for `text` in a version, or null when it doesn't fit. */
export function dataBytes(text: string, mode: QRMode, version: number, level: QRErrorLevel): number[] | null {
  const { bits: body, count } = payload(text, mode);
  const cb = countBits(mode, version);
  if (count >= 1 << cb) return null;
  const capacity = dataCodewords(version, level) * 8;
  const bits = new Bits();
  bits.push(MODE_BITS[mode], 4);
  bits.push(count, cb);
  bits.data.push(...body.data);
  if (bits.data.length > capacity) return null;
  bits.push(0, Math.min(4, capacity - bits.data.length));
  bits.push(0, (8 - (bits.data.length % 8)) % 8);
  for (let pad = 0xec; bits.data.length < capacity; pad ^= 0xec ^ 0x11) bits.push(pad, 8);
  const out: number[] = [];
  for (let i = 0; i < bits.data.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits.data[i + j]!;
    out.push(b);
  }
  return out;
}

/** Splits the data into blocks, adds each block's error correction, and interleaves them. */
export function interleave(data: number[], version: number, level: QRErrorLevel): number[] {
  const blocks = BLOCKS[level][version]!;
  const ecc = ECC_PER_BLOCK[level][version]!;
  const raw = Math.floor(rawDataModules(version) / 8);
  const short = blocks - (raw % blocks);
  const shortLength = Math.floor(raw / blocks);
  const generator = rsGenerator(ecc);
  const parts: number[][] = [];
  for (let i = 0, k = 0; i < blocks; i++) {
    const d = data.slice(k, k + shortLength - ecc + (i < short ? 0 : 1));
    k += d.length;
    const e = rsRemainder(d, generator);
    if (i < short) d.push(0); // a placeholder so every block has the same length; skipped below
    parts.push([...d, ...e]);
  }
  const out: number[] = [];
  for (let i = 0; i < parts[0]!.length; i++) {
    for (let j = 0; j < parts.length; j++) {
      if (i !== shortLength - ecc || j >= short) out.push(parts[j]![i]!);
    }
  }
  return out;
}

/** The 15 format bits (level and mask, BCH-coded and masked with 101010000010010). */
export function formatBits(level: QRErrorLevel, mask: number): number {
  const data = (LEVEL_BITS[level] << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}

/** The 18 version bits (version 7 and up). */
export function versionBits(version: number): number {
  let rem = version;
  for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
  return (version << 12) | rem;
}

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

class Grid {
  size: number;
  modules: Uint8Array;
  fn: Uint8Array;
  constructor(size: number) {
    this.size = size;
    this.modules = new Uint8Array(size * size);
    this.fn = new Uint8Array(size * size);
  }
  get = (x: number, y: number) => this.modules[y * this.size + x] === 1;
  setFn(x: number, y: number, dark: boolean) {
    this.modules[y * this.size + x] = dark ? 1 : 0;
    this.fn[y * this.size + x] = 1;
  }
}

function drawFunctionPatterns(g: Grid, version: number) {
  const size = g.size;
  for (let i = 0; i < size; i++) {
    g.setFn(6, i, i % 2 === 0);
    g.setFn(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]] as const) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx, y = cy + dy;
        if (x < 0 || x >= size || y < 0 || y >= size) continue;
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        g.setFn(x, y, d !== 2 && d !== 4);
      }
    }
  }
  const pos = alignmentPositions(version);
  const last = pos.length - 1;
  for (let i = 0; i <= last; i++) {
    for (let j = 0; j <= last; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) continue;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) g.setFn(pos[i]! + dx, pos[j]! + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
  }
  drawFormat(g, "M", 0); // reserves the format areas; redrawn with the real mask
  if (version >= 7) {
    const bits = versionBits(version);
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) === 1;
      const a = size - 11 + (i % 3), b = Math.floor(i / 3);
      g.setFn(a, b, dark);
      g.setFn(b, a, dark);
    }
  }
}

function drawFormat(g: Grid, level: QRErrorLevel, mask: number) {
  const bits = formatBits(level, mask);
  const bit = (i: number) => ((bits >>> i) & 1) === 1;
  const size = g.size;
  for (let i = 0; i <= 5; i++) g.setFn(8, i, bit(i));
  g.setFn(8, 7, bit(6));
  g.setFn(8, 8, bit(7));
  g.setFn(7, 8, bit(8));
  for (let i = 9; i < 15; i++) g.setFn(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) g.setFn(size - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) g.setFn(8, size - 15 + i, bit(i));
  g.setFn(8, size - 8, true); // the dark module
}

function drawCodewords(g: Grid, data: number[]) {
  const size = g.size;
  let i = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5; // skip the vertical timing pattern
    for (let v = 0; v < size; v++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - v : v;
        if (!g.fn[y * size + x] && i < data.length * 8) {
          g.modules[y * size + x] = (data[i >>> 3]! >>> (7 - (i & 7))) & 1;
          i++;
        }
      }
    }
  }
}

function applyMask(g: Grid, mask: number) {
  const f = MASKS[mask]!;
  for (let y = 0; y < g.size; y++) {
    for (let x = 0; x < g.size; x++) {
      if (!g.fn[y * g.size + x] && f(x, y)) g.modules[y * g.size + x]! ^= 1;
    }
  }
}

const N1 = 3, N2 = 3, N3 = 40, N4 = 10;

/** The spec's penalty score of a finished symbol (lower is better): runs, 2×2 blocks, finder look-alikes, balance. */
export function penalty(modules: Uint8Array, size: number): number {
  let result = 0;
  const at = (x: number, y: number) => modules[y * size + x]!;
  // Runs of five or more of a colour, and 1:1:3:1:1 patterns with four light modules on a side, along rows and columns.
  for (const vertical of [false, true]) {
    for (let a = 0; a < size; a++) {
      let colour = 0, run = 0;
      const history = [0, 0, 0, 0, 0, 0, 0];
      for (let b = 0; b < size; b++) {
        const m = vertical ? at(a, b) : at(b, a);
        if (m === colour) {
          run++;
          if (run === 5) result += N1;
          else if (run > 5) result++;
        } else {
          addHistory(run, history, size);
          if (!colour) result += finderLike(history) * N3;
          colour = m;
          run = 1;
        }
      }
      result += finderTerminate(colour, run, history, size) * N3;
    }
  }
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      const c = at(x, y);
      if (c === at(x + 1, y) && c === at(x, y + 1) && c === at(x + 1, y + 1)) result += N2;
    }
  }
  let dark = 0;
  for (const m of modules) dark += m;
  const total = size * size;
  const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
  return result + k * N4;
}

function addHistory(run: number, history: number[], size: number) {
  if (history[0] === 0) run += size; // the light border before the first run counts as light
  history.pop();
  history.unshift(run);
}
function finderLike(h: number[]): number {
  const n = h[1]!;
  const core = n > 0 && h[2] === n && h[3] === n * 3 && h[4] === n && h[5] === n;
  return (core && h[0]! >= n * 4 && h[6]! >= n ? 1 : 0) + (core && h[6]! >= n * 4 && h[0]! >= n ? 1 : 0);
}
function finderTerminate(colour: number, run: number, history: number[], size: number): number {
  if (colour) {
    addHistory(run, history, size);
    run = 0;
  }
  run += size; // the light border after the last run
  addHistory(run, history, size);
  return finderLike(history);
}

/**
 * Encodes `text` into a QR Code: the smallest version from `minVersion` that holds it at the level, and the mask with
 * the lowest penalty (unless one is given). Throws a RangeError when it doesn't fit in `maxVersion`, or when a forced
 * mode can't hold the text.
 */
export function encodeQR(text: string, options: QROptions = {}): QRMatrix {
  const level = options.level ?? "M";
  const mode = options.mode ?? detectMode(text);
  const minVersion = Math.max(1, Math.min(40, Math.floor(options.minVersion ?? 1)));
  const maxVersion = Math.max(minVersion, Math.min(40, Math.floor(options.maxVersion ?? 40)));
  if (!(level in ECC_PER_BLOCK)) throw new RangeError(`QRCode: unknown error correction level "${level}"`);
  let version = minVersion;
  let data: number[] | null = null;
  for (; version <= maxVersion; version++) {
    data = dataBytes(text, mode, version, level);
    if (data) break;
  }
  if (!data) throw new RangeError(`QRCode: the data doesn't fit in version ${maxVersion} at level ${level}`);

  const size = version * 4 + 17;
  const g = new Grid(size);
  drawFunctionPatterns(g, version);
  drawCodewords(g, interleave(data, version, level));

  let mask = options.mask;
  if (mask === undefined || !(mask >= 0 && mask <= 7)) {
    let best = Infinity;
    for (let m = 0; m < 8; m++) {
      applyMask(g, m);
      drawFormat(g, level, m);
      const score = penalty(g.modules, size);
      if (score < best) {
        best = score;
        mask = m;
      }
      applyMask(g, m); // XOR again undoes it
    }
  }
  applyMask(g, mask!);
  drawFormat(g, level, mask!);
  return { version, size, level, mode, mask: mask!, modules: g.modules };
}
