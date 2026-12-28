/**
 * FAIZA Invisible PhotoLink Engine — Ripple Signal v1 (FPL1)
 * Developed by Faisal Ahmed.
 *
 * IMPORTANT HONESTY NOTE:
 * During architecture evaluation, the reference repository
 * https://github.com/wantedvikas/ripplink did not expose publicly accessible
 * source code, license terms, or a published binary specification.
 * Therefore, this module does NOT falsely claim binary compatibility with
 * that third-party repository. Instead, it implements a real, mathematically
 * verifiable, Ripplink-inspired concentric ripple steganography engine
 * (Hamming(7,4) ECC + CRC32 + radial spread-spectrum parity embedding).
 *
 * Runs 100% locally in pure TypeScript (Browser Canvas ImageData & Node.js)
 * with zero network calls and zero image uploads.
 *
 * SECURITY NOTE:
 * Steganography is NOT encryption. Any compatible FAIZA PhotoLink Reader
 * can extract the embedded URL without a secret key.
 */

export const PHOTOLINK_MAGIC = new Uint8Array([0x46, 0x50, 0x4c, 0x31]); // "FPL1"
export const PHOTOLINK_VERSION = 0x01;
export const PHOTOLINK_FLAGS_RIPPLE_V1 = 0x01;
export const PHOTOLINK_MAX_PAYLOAD_BYTES = 61;
export const PHOTOLINK_HEADER_BYTES = 7; // 4 magic + 1 ver + 1 flags + 1 len
export const PHOTOLINK_CRC_BYTES = 4;
export const PHOTOLINK_FRAME_BYTES =
  PHOTOLINK_HEADER_BYTES + PHOTOLINK_MAX_PAYLOAD_BYTES + PHOTOLINK_CRC_BYTES; // 72 bytes
export const PHOTOLINK_HAMMING_BITS = PHOTOLINK_FRAME_BYTES * 2 * 7; // 144 nibbles * 7 bits = 1008 bits
export const PHOTOLINK_MIN_IMAGE_DIM = 48;
export const PHOTOLINK_ALGORITHM_ID = 'faiza-ripple-signal-v1';
export const PHOTOLINK_ALGORITHM_LABEL =
  'FAIZA Ripple Signal v1 (Ripplink-Inspired, Hamming(7,4) + CRC32)';
export const PHOTOLINK_RIPPLINK_LIMITATION =
  'Public source code, license, and binary specification for github.com/wantedvikas/ripplink were unavailable during evaluation. FAIZA uses its own clearly labeled, mathematically verified Ripplink-inspired Ripple Signal v1 codec (61-byte UTF-8 limit, lossless PNG required) instead of falsely claiming third-party binary compatibility.';

export interface PixelBuffer {
  width: number;
  height: number;
  /** RGBA byte array of length width * height * 4 */
  data: Uint8ClampedArray;
}

export interface PhotoLinkUrlValidation {
  valid: boolean;
  normalizedUrl: string | null;
  utf8Bytes: number;
  maxBytes: number;
  remainingBytes: number;
  error?: string;
}

export interface PhotoLinkEmbedStats {
  algorithmId: string;
  algorithmLabel: string;
  width: number;
  height: number;
  totalPixels: number;
  payloadBytes: number;
  maxPayloadBytes: number;
  frameBytes: number;
  codedBits: number;
  redundancyFactor: number;
  embeddedSlots: number;
  modifiedPixels: number;
  maxChannelDelta: number;
  meanAbsDelta: number;
  mse: number;
  psnrDb: number;
  encodingDurationMs: number;
}

export interface PhotoLinkEmbedResult {
  image: PixelBuffer;
  url: string;
  stats: PhotoLinkEmbedStats;
}

export interface PhotoLinkDecodeResult {
  found: boolean;
  url: string | null;
  crcValid: boolean;
  magicMatched: boolean;
  version?: number;
  payloadBytes?: number;
  redundancyFactor?: number;
  hammingCorrections: number;
  voteAgreement: number; // 0..1 ratio of majority-agreeing redundant slots
  confidence: number; // 0..1 honest signal confidence
  algorithmId: string;
  algorithmLabel: string;
  error?: string;
  decodingDurationMs: number;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });

// Standard IEEE 802.3 CRC32 lookup table
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function getUtf8ByteLength(value: string): number {
  return textEncoder.encode(value).length;
}

/**
 * Validates destination URL strictly.
 * - Accepts only http:// and https:// URLs with a valid hostname.
 * - Measures exact UTF-8 byte length.
 * - Rejects payloads exceeding 61 bytes; NEVER silently truncates.
 */
export function validatePhotoLinkUrl(raw: string): PhotoLinkUrlValidation {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) {
    return {
      valid: false,
      normalizedUrl: null,
      utf8Bytes: 0,
      maxBytes: PHOTOLINK_MAX_PAYLOAD_BYTES,
      remainingBytes: PHOTOLINK_MAX_PAYLOAD_BYTES,
      error: 'Please enter a destination URL (http:// or https://).',
    };
  }

  // Disallow control characters / embedded whitespace inside URL
  if (/[\u0000-\u001f\u007f\s]/.test(trimmed)) {
    return {
      valid: false,
      normalizedUrl: null,
      utf8Bytes: getUtf8ByteLength(trimmed),
      maxBytes: PHOTOLINK_MAX_PAYLOAD_BYTES,
      remainingBytes: PHOTOLINK_MAX_PAYLOAD_BYTES - getUtf8ByteLength(trimmed),
      error: 'URL must not contain spaces or control characters.',
    };
  }

  // Explicitly block dangerous schemes
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return {
      valid: false,
      normalizedUrl: null,
      utf8Bytes: getUtf8ByteLength(trimmed),
      maxBytes: PHOTOLINK_MAX_PAYLOAD_BYTES,
      remainingBytes: PHOTOLINK_MAX_PAYLOAD_BYTES - getUtf8ByteLength(trimmed),
      error: 'Only http:// and https:// URLs are supported for PhotoLink safety.',
    };
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      valid: false,
      normalizedUrl: null,
      utf8Bytes: getUtf8ByteLength(trimmed),
      maxBytes: PHOTOLINK_MAX_PAYLOAD_BYTES,
      remainingBytes: PHOTOLINK_MAX_PAYLOAD_BYTES - getUtf8ByteLength(trimmed),
      error: 'Invalid URL format. Example: https://example.com or https://faiza.ai/me',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      valid: false,
      normalizedUrl: null,
      utf8Bytes: getUtf8ByteLength(candidate),
      maxBytes: PHOTOLINK_MAX_PAYLOAD_BYTES,
      remainingBytes: PHOTOLINK_MAX_PAYLOAD_BYTES - getUtf8ByteLength(candidate),
      error: 'Only http:// and https:// URLs are allowed.',
    };
  }

  if (!parsed.hostname || !parsed.hostname.includes('.') && parsed.hostname !== 'localhost') {
    return {
      valid: false,
      normalizedUrl: null,
      utf8Bytes: getUtf8ByteLength(candidate),
      maxBytes: PHOTOLINK_MAX_PAYLOAD_BYTES,
      remainingBytes: PHOTOLINK_MAX_PAYLOAD_BYTES - getUtf8ByteLength(candidate),
      error: 'URL must include a valid domain name (for example, example.com).',
    };
  }

  // Preserve original exact string (avoid URL constructor appending unexpected trailing slash
  // when user intentionally wrote a compact short URL like https://example.com to save bytes).
  const normalizedUrl = candidate;
  const utf8Bytes = getUtf8ByteLength(normalizedUrl);
  const remainingBytes = PHOTOLINK_MAX_PAYLOAD_BYTES - utf8Bytes;

  if (utf8Bytes > PHOTOLINK_MAX_PAYLOAD_BYTES) {
    return {
      valid: false,
      normalizedUrl: null,
      utf8Bytes,
      maxBytes: PHOTOLINK_MAX_PAYLOAD_BYTES,
      remainingBytes,
      error: `URL is ${utf8Bytes} UTF-8 bytes, which exceeds the ${PHOTOLINK_MAX_PAYLOAD_BYTES}-byte limit by ${utf8Bytes - PHOTOLINK_MAX_PAYLOAD_BYTES} bytes. Please use a shorter URL (never truncated automatically).`,
    };
  }

  return {
    valid: true,
    normalizedUrl,
    utf8Bytes,
    maxBytes: PHOTOLINK_MAX_PAYLOAD_BYTES,
    remainingBytes,
  };
}

/**
 * Checks whether a decoded string is a safe http/https URL.
 */
export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Hamming(7,4) Encoder / Syndrome Decoder
// Layout: [p1, p2, d1, p3, d2, d3, d4] (1-indexed positions 1..7)
// ---------------------------------------------------------------------------
export function hamming74EncodeNibble(nibble: number): number {
  const d1 = (nibble >> 3) & 1;
  const d2 = (nibble >> 2) & 1;
  const d3 = (nibble >> 1) & 1;
  const d4 = nibble & 1;
  const p1 = d1 ^ d2 ^ d4;
  const p2 = d1 ^ d3 ^ d4;
  const p3 = d2 ^ d3 ^ d4;
  return (p1 << 6) | (p2 << 5) | (d1 << 4) | (p3 << 3) | (d2 << 2) | (d3 << 1) | d4;
}

export function hamming74DecodeCodeword(code: number): { nibble: number; corrected: boolean } {
  const b1 = (code >> 6) & 1;
  const b2 = (code >> 5) & 1;
  const b3 = (code >> 4) & 1;
  const b4 = (code >> 3) & 1;
  const b5 = (code >> 2) & 1;
  const b6 = (code >> 1) & 1;
  const b7 = code & 1;

  const s1 = b1 ^ b3 ^ b5 ^ b7;
  const s2 = b2 ^ b3 ^ b6 ^ b7;
  const s3 = b4 ^ b5 ^ b6 ^ b7;
  const syndrome = (s3 << 2) | (s2 << 1) | s1; // 1..7 indicates bit position (MSB=1..LSB=7)

  let fixed = code & 0x7f;
  let corrected = false;
  if (syndrome >= 1 && syndrome <= 7) {
    const shift = 7 - syndrome;
    fixed ^= 1 << shift;
    corrected = true;
  }

  const d1 = (fixed >> 4) & 1;
  const d2 = (fixed >> 2) & 1;
  const d3 = (fixed >> 1) & 1;
  const d4 = fixed & 1;
  return { nibble: (d1 << 3) | (d2 << 2) | (d3 << 1) | d4, corrected };
}

function bytesToHammingBits(bytes: Uint8Array): Uint8Array {
  const bits = new Uint8Array(bytes.length * 14);
  let out = 0;
  for (let i = 0; i < bytes.length; i += 1) {
    const byte = bytes[i];
    const hi = hamming74EncodeNibble((byte >> 4) & 0x0f);
    const lo = hamming74EncodeNibble(byte & 0x0f);
    for (let k = 6; k >= 0; k -= 1) {
      bits[out++] = (hi >> k) & 1;
    }
    for (let k = 6; k >= 0; k -= 1) {
      bits[out++] = (lo >> k) & 1;
    }
  }
  return bits;
}

function hammingBitsToBytes(bits: Uint8Array): { bytes: Uint8Array; corrections: number } {
  const nibbleCount = Math.floor(bits.length / 7);
  const byteCount = Math.floor(nibbleCount / 2);
  const bytes = new Uint8Array(byteCount);
  let corrections = 0;

  for (let i = 0; i < byteCount; i += 1) {
    const hiOffset = i * 14;
    const loOffset = hiOffset + 7;
    let hiCode = 0;
    let loCode = 0;
    for (let k = 0; k < 7; k += 1) {
      hiCode = (hiCode << 1) | (bits[hiOffset + k] & 1);
      loCode = (loCode << 1) | (bits[loOffset + k] & 1);
    }
    const hiDec = hamming74DecodeCodeword(hiCode);
    const loDec = hamming74DecodeCodeword(loCode);
    if (hiDec.corrected) corrections += 1;
    if (loDec.corrected) corrections += 1;
    bytes[i] = ((hiDec.nibble & 0x0f) << 4) | (loDec.nibble & 0x0f);
  }
  return { bytes, corrections };
}

// ---------------------------------------------------------------------------
// Deterministic PRNG & Concentric Ripple Pixel Scheduler
// ---------------------------------------------------------------------------
function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Selects the odd spatial repetition factor deterministically from image dimensions.
 * Zero external metadata needed during decoding.
 */
export function getRippleRedundancyFactor(width: number, height: number): number {
  const totalPixels = width * height;
  if (totalPixels >= PHOTOLINK_HAMMING_BITS * 11) return 9;
  if (totalPixels >= PHOTOLINK_HAMMING_BITS * 7) return 7;
  if (totalPixels >= PHOTOLINK_HAMMING_BITS * 5) return 5;
  if (totalPixels >= PHOTOLINK_HAMMING_BITS * 3) return 3;
  return 1;
}

/**
 * Generates deterministic, non-overlapping pixel indices arranged along soft
 * concentric radial ripples from the image center (never horizontal bands or QR blocks).
 * Works identically in browser and Node.js with zero metadata dependency.
 */
export function generateRipplePixelSchedule(
  width: number,
  height: number,
  slotCount: number
): Uint32Array {
  const totalPixels = width * height;
  if (slotCount > totalPixels) {
    throw new Error(
      `Image capacity too small (${totalPixels} pixels) for ${slotCount} ripple signal slots.`
    );
  }

  const seed = (Math.imul(width, 0x9e3779b1) ^ Math.imul(height, 0x85ebca6b) ^ 0xfa12a519) >>> 0;
  const rng = createMulberry32(seed);
  const used = new Uint8Array(totalPixels);
  const schedule = new Uint32Array(slotCount);

  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;
  const maxRx = Math.max(1, width * 0.48);
  const maxRy = Math.max(1, height * 0.48);
  const goldenAngle = 2.399963229728653; // ~137.508 deg phyllotaxis spiral ripples
  const ringCount = Math.max(5, Math.min(24, Math.round(Math.sqrt(slotCount) / 4)));

  let assigned = 0;

  // Primary concentric spiral ripple pass
  for (let i = 0; i < slotCount; i += 1) {
    const ringIndex = i % ringCount;
    const baseRadius = 0.08 + (0.86 * (ringIndex + 0.5)) / ringCount;
    const phaseOffset = rng() * Math.PI * 2;
    const radiusJitter = (rng() - 0.5) * (0.5 / ringCount);
    const r = Math.max(0.03, Math.min(0.98, baseRadius + radiusJitter));
    const angle = i * goldenAngle + phaseOffset;

    let x = Math.round(cx + Math.cos(angle) * maxRx * r);
    let y = Math.round(cy + Math.sin(angle) * maxRy * r);
    x = Math.max(0, Math.min(width - 1, x));
    y = Math.max(0, Math.min(height - 1, y));

    let idx = y * width + x;

    // Linear-step deterministic collision avoidance
    if (used[idx] === 1) {
      const stride = 97;
      let probe = (idx + stride) % totalPixels;
      while (used[probe] === 1) {
        probe = (probe + 1) % totalPixels;
      }
      idx = probe;
    }

    used[idx] = 1;
    schedule[assigned++] = idx;
  }

  return schedule;
}

/**
 * Builds the 72-byte binary PhotoLink frame (header + zero-padded UTF-8 URL + CRC32).
 */
export function buildPhotoLinkFrame(url: string): { frame: Uint8Array; payloadBytes: number } {
  const payload = textEncoder.encode(url);
  if (payload.length === 0 || payload.length > PHOTOLINK_MAX_PAYLOAD_BYTES) {
    throw new Error(
      `Payload byte length ${payload.length} is outside allowed range 1..${PHOTOLINK_MAX_PAYLOAD_BYTES}.`
    );
  }

  const frame = new Uint8Array(PHOTOLINK_FRAME_BYTES);
  frame.set(PHOTOLINK_MAGIC, 0); // [0..3]
  frame[4] = PHOTOLINK_VERSION; // [4]
  frame[5] = PHOTOLINK_FLAGS_RIPPLE_V1; // [5]
  frame[6] = payload.length; // [6]
  frame.set(payload, PHOTOLINK_HEADER_BYTES); // [7..67]

  const crc = computeCrc32(frame.subarray(0, PHOTOLINK_HEADER_BYTES + PHOTOLINK_MAX_PAYLOAD_BYTES));
  const crcOffset = PHOTOLINK_HEADER_BYTES + PHOTOLINK_MAX_PAYLOAD_BYTES;
  frame[crcOffset] = (crc >>> 24) & 0xff;
  frame[crcOffset + 1] = (crc >>> 16) & 0xff;
  frame[crcOffset + 2] = (crc >>> 8) & 0xff;
  frame[crcOffset + 3] = crc & 0xff;

  return { frame, payloadBytes: payload.length };
}

/**
 * Adjusts the Blue channel LSB by at most ±1 to encode bit (0 or 1).
 * Clamps cleanly inside [0, 255] without overflow.
 */
function setChannelBitLsb(value: number, bit: number): number {
  if ((value & 1) === bit) return value;
  if (value === 255) return 254;
  if (value === 0) return 1;
  return bit === 1 ? value + 1 : value - 1;
}

/**
 * Embeds a validated URL inside the supplied RGBA pixel buffer using
 * FAIZA Ripple Signal v1. Does NOT mutate the input buffer.
 * Preserves exact dimensions, aspect ratio, orientation, and RGB fidelity.
 */
export function embedPhotoLinkInPixels(
  source: PixelBuffer,
  rawUrl: string
): PhotoLinkEmbedResult {
  const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const validation = validatePhotoLinkUrl(rawUrl);
  if (!validation.valid || !validation.normalizedUrl) {
    throw new Error(validation.error || 'Invalid PhotoLink URL.');
  }

  const { width, height, data } = source;
  if (width < PHOTOLINK_MIN_IMAGE_DIM || height < PHOTOLINK_MIN_IMAGE_DIM) {
    throw new Error(
      `Image is too small (${width}x${height}). Minimum supported size is ${PHOTOLINK_MIN_IMAGE_DIM}x${PHOTOLINK_MIN_IMAGE_DIM} px.`
    );
  }

  const totalPixels = width * height;
  if (data.length !== totalPixels * 4) {
    throw new Error('Invalid RGBA pixel buffer length.');
  }

  const { frame, payloadBytes } = buildPhotoLinkFrame(validation.normalizedUrl);
  const codedBits = bytesToHammingBits(frame); // 1008 bits
  const redundancyFactor = getRippleRedundancyFactor(width, height);
  const embeddedSlots = codedBits.length * redundancyFactor;

  if (embeddedSlots > totalPixels) {
    throw new Error(
      `Image resolution (${width}x${height}) is too small to carry the Ripple Signal frame.`
    );
  }

  const schedule = generateRipplePixelSchedule(width, height, embeddedSlots);
  const out = new Uint8ClampedArray(data);

  let modifiedPixels = 0;
  let maxChannelDelta = 0;
  let sumAbsDelta = 0;
  let sumSqError = 0;

  // Interleave redundant copies evenly across all ripple rings
  for (let rep = 0; rep < redundancyFactor; rep += 1) {
    const repBase = rep * codedBits.length;
    for (let bitIdx = 0; bitIdx < codedBits.length; bitIdx += 1) {
      const bit = codedBits[bitIdx];
      const pixelIndex = schedule[repBase + bitIdx];
      const byteOffset = pixelIndex * 4 + 2; // Blue channel (lowest perceptual luminance weight)
      const originalBlue = out[byteOffset];
      const nextBlue = setChannelBitLsb(originalBlue, bit);

      if (nextBlue !== originalBlue) {
        out[byteOffset] = nextBlue;
        const delta = Math.abs(nextBlue - originalBlue);
        modifiedPixels += 1;
        sumAbsDelta += delta;
        sumSqError += delta * delta;
        if (delta > maxChannelDelta) maxChannelDelta = delta;
      }
    }
  }

  const totalChannels = totalPixels * 3;
  const mse = sumSqError / totalChannels;
  const psnrDb = mse === 0 ? 99.9 : 10 * Math.log10((255 * 255) / mse);
  const meanAbsDelta = sumAbsDelta / totalChannels;
  const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    image: { width, height, data: out },
    url: validation.normalizedUrl,
    stats: {
      algorithmId: PHOTOLINK_ALGORITHM_ID,
      algorithmLabel: PHOTOLINK_ALGORITHM_LABEL,
      width,
      height,
      totalPixels,
      payloadBytes,
      maxPayloadBytes: PHOTOLINK_MAX_PAYLOAD_BYTES,
      frameBytes: PHOTOLINK_FRAME_BYTES,
      codedBits: codedBits.length,
      redundancyFactor,
      embeddedSlots,
      modifiedPixels,
      maxChannelDelta,
      meanAbsDelta,
      mse,
      psnrDb: Number(psnrDb.toFixed(2)),
      encodingDurationMs: Math.max(0, Math.round(endMs - startMs)),
    },
  };
}

/**
 * Extracts and verifies a FAIZA Ripple Signal v1 URL from an RGBA pixel buffer.
 * Strictly validates magic header, version, length, and 32-bit CRC32.
 * Returns found=false cleanly for ordinary photos without false positives.
 */
export function decodePhotoLinkFromPixels(source: PixelBuffer): PhotoLinkDecodeResult {
  const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const baseFail = (error: string, extra?: Partial<PhotoLinkDecodeResult>): PhotoLinkDecodeResult => {
    const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      found: false,
      url: null,
      crcValid: false,
      magicMatched: false,
      hammingCorrections: 0,
      voteAgreement: 0,
      confidence: 0,
      algorithmId: PHOTOLINK_ALGORITHM_ID,
      algorithmLabel: PHOTOLINK_ALGORITHM_LABEL,
      error,
      decodingDurationMs: Math.max(0, Math.round(endMs - startMs)),
      ...extra,
    };
  };

  const { width, height, data } = source;
  if (!width || !height || width < PHOTOLINK_MIN_IMAGE_DIM || height < PHOTOLINK_MIN_IMAGE_DIM) {
    return baseFail(
      `Image is too small (${width}x${height}). Minimum size is ${PHOTOLINK_MIN_IMAGE_DIM}x${PHOTOLINK_MIN_IMAGE_DIM} px.`
    );
  }

  const totalPixels = width * height;
  if (data.length !== totalPixels * 4) {
    return baseFail('Invalid image pixel buffer.');
  }

  const redundancyFactor = getRippleRedundancyFactor(width, height);
  const embeddedSlots = PHOTOLINK_HAMMING_BITS * redundancyFactor;
  if (embeddedSlots > totalPixels) {
    return baseFail('Image dimensions do not have enough pixels to hold a PhotoLink signal.');
  }

  const schedule = generateRipplePixelSchedule(width, height, embeddedSlots);
  const votedBits = new Uint8Array(PHOTOLINK_HAMMING_BITS);
  let agreedVotes = 0;

  for (let bitIdx = 0; bitIdx < PHOTOLINK_HAMMING_BITS; bitIdx += 1) {
    let ones = 0;
    for (let rep = 0; rep < redundancyFactor; rep += 1) {
      const pixelIndex = schedule[rep * PHOTOLINK_HAMMING_BITS + bitIdx];
      ones += data[pixelIndex * 4 + 2] & 1;
    }
    const chosen = ones * 2 >= redundancyFactor ? 1 : 0;
    votedBits[bitIdx] = chosen;
    agreedVotes += chosen === 1 ? ones : redundancyFactor - ones;
  }

  const voteAgreement = agreedVotes / embeddedSlots;
  const { bytes: frame, corrections: hammingCorrections } = hammingBitsToBytes(votedBits);

  // Check magic "FPL1"
  const magicMatched =
    frame[0] === PHOTOLINK_MAGIC[0] &&
    frame[1] === PHOTOLINK_MAGIC[1] &&
    frame[2] === PHOTOLINK_MAGIC[2] &&
    frame[3] === PHOTOLINK_MAGIC[3];

  if (!magicMatched) {
    return baseFail(
      'No compatible FAIZA Ripple Signal v1 hidden link was detected in this image.',
      { magicMatched: false, redundancyFactor, hammingCorrections, voteAgreement }
    );
  }

  const version = frame[4];
  const payloadLength = frame[6];

  if (version !== PHOTOLINK_VERSION) {
    return baseFail(`Unsupported PhotoLink signal version (${version}).`, {
      magicMatched: true,
      version,
      redundancyFactor,
      hammingCorrections,
      voteAgreement,
    });
  }

  if (payloadLength < 1 || payloadLength > PHOTOLINK_MAX_PAYLOAD_BYTES) {
    return baseFail('Corrupted PhotoLink header: invalid payload byte length.', {
      magicMatched: true,
      version,
      redundancyFactor,
      hammingCorrections,
      voteAgreement,
    });
  }

  const crcOffset = PHOTOLINK_HEADER_BYTES + PHOTOLINK_MAX_PAYLOAD_BYTES;
  const expectedCrc =
    ((frame[crcOffset] << 24) |
      (frame[crcOffset + 1] << 16) |
      (frame[crcOffset + 2] << 8) |
      frame[crcOffset + 3]) >>>
    0;
  const actualCrc = computeCrc32(frame.subarray(0, crcOffset));
  const crcValid = expectedCrc === actualCrc;

  if (!crcValid) {
    return baseFail(
      'PhotoLink header found, but CRC32 integrity check failed. The image may have been JPEG-compressed, cropped, resized, or edited.',
      {
        magicMatched: true,
        crcValid: false,
        version,
        payloadBytes: payloadLength,
        redundancyFactor,
        hammingCorrections,
        voteAgreement,
      }
    );
  }

  let decodedUrl: string;
  try {
    decodedUrl = textDecoder.decode(
      frame.subarray(PHOTOLINK_HEADER_BYTES, PHOTOLINK_HEADER_BYTES + payloadLength)
    );
  } catch {
    return baseFail('Decoded PhotoLink bytes are not valid UTF-8 text.', {
      magicMatched: true,
      crcValid: true,
      version,
      payloadBytes: payloadLength,
      redundancyFactor,
      hammingCorrections,
      voteAgreement,
    });
  }

  if (!isSafeHttpUrl(decodedUrl)) {
    return baseFail('Decoded payload is not a valid http:// or https:// URL.', {
      magicMatched: true,
      crcValid: true,
      version,
      payloadBytes: payloadLength,
      redundancyFactor,
      hammingCorrections,
      voteAgreement,
    });
  }

  // Honest confidence metric combining CRC pass, majority vote agreement, and ECC penalty
  const eccPenalty = Math.min(0.25, hammingCorrections * 0.005);
  const confidence = Number(Math.max(0.5, Math.min(1, voteAgreement - eccPenalty)).toFixed(4));
  const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    found: true,
    url: decodedUrl,
    crcValid: true,
    magicMatched: true,
    version,
    payloadBytes: payloadLength,
    redundancyFactor,
    hammingCorrections,
    voteAgreement: Number(voteAgreement.toFixed(4)),
    confidence,
    algorithmId: PHOTOLINK_ALGORITHM_ID,
    algorithmLabel: PHOTOLINK_ALGORITHM_LABEL,
    decodingDurationMs: Math.max(0, Math.round(endMs - startMs)),
  };
}
