import assert from 'node:assert/strict';
import test from 'node:test';
import zlib from 'node:zlib';
import {
  PHOTOLINK_MAX_PAYLOAD_BYTES,
  computeCrc32,
  decodePhotoLinkFromPixels,
  embedPhotoLinkInPixels,
  getRippleRedundancyFactor,
  hamming74DecodeCodeword,
  hamming74EncodeNibble,
  isSafeHttpUrl,
  validatePhotoLinkUrl,
  type PixelBuffer,
} from '../src/services/photolink/rippleSignalEngine.ts';
import { mobileSkillsRegistry } from '../src/services/automation/MobileSkillsRegistry.ts';
import { parseAppControlCommand } from '../src/services/appControl/commandParser.ts';

function makeGradientPhoto(width: number, height: number, seedOffset = 0): PixelBuffer {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      data[idx] = (x * 7 + y * 3 + seedOffset) & 255;
      data[idx + 1] = (x * 5 + y * 11 + seedOffset * 2) & 255;
      data[idx + 2] = (x * 13 + y * 17 + seedOffset * 3) & 255;
      data[idx + 3] = 255;
    }
  }
  return { width, height, data };
}

// Minimal standards-compliant lossless RGBA PNG encoder/decoder using Node zlib
function pngChunk(type: string, payload: Uint8Array): Buffer {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(payload.length, 0);
  const crcInput = Buffer.concat([typeBuf, Buffer.from(payload)]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(computeCrc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, Buffer.from(payload), crcBuf]);
}

function encodeLosslessPng(img: PixelBuffer): Buffer {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(img.width, 0);
  ihdr.writeUInt32BE(img.height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = img.width * 4;
  const raw = Buffer.alloc((stride + 1) * img.height);
  for (let y = 0; y < img.height; y += 1) {
    raw[y * (stride + 1)] = 0; // filter None
    Buffer.from(img.data.buffer, img.data.byteOffset + y * stride, stride).copy(
      raw,
      y * (stride + 1) + 1
    );
  }
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function decodeLosslessPng(png: Buffer): PixelBuffer {
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'Valid PNG signature');
  let offset = 8;
  let width = 0;
  let height = 0;
  const idatParts: Buffer[] = [];
  while (offset < png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.subarray(offset + 4, offset + 8).toString('ascii');
    const data = png.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
    } else if (type === 'IDAT') {
      idatParts.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + length;
  }
  const raw = zlib.inflateSync(Buffer.concat(idatParts));
  const stride = width * 4;
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1);
    assert.equal(raw[rowStart], 0, 'Expect filter type 0');
    rgba.set(raw.subarray(rowStart + 1, rowStart + 1 + stride), y * stride);
  }
  return { width, height, data: rgba };
}

test('URL validation enforces http/https safety and exact 61-byte UTF-8 limit without truncation', () => {
  const ok = validatePhotoLinkUrl('https://faiza.ai/u/faisal');
  assert.equal(ok.valid, true);
  assert.equal(ok.normalizedUrl, 'https://faiza.ai/u/faisal');
  assert.ok(ok.utf8Bytes <= PHOTOLINK_MAX_PAYLOAD_BYTES);

  // Exact 61-byte URL succeeds
  const prefix = 'https://example.com/';
  const exact61 = prefix + 'a'.repeat(PHOTOLINK_MAX_PAYLOAD_BYTES - prefix.length);
  assert.equal(exact61.length, 61);
  assert.equal(validatePhotoLinkUrl(exact61).valid, true);

  // 62-byte URL is rejected (NEVER truncated)
  const over62 = prefix + 'a'.repeat(PHOTOLINK_MAX_PAYLOAD_BYTES + 1 - prefix.length);
  const badLen = validatePhotoLinkUrl(over62);
  assert.equal(badLen.valid, false);
  assert.equal(badLen.normalizedUrl, null);
  assert.match(badLen.error || '', /61-byte limit/i);

  // Multi-byte UTF-8 URL that is <61 JS chars but >61 UTF-8 bytes must be rejected
  const multiByte = 'https://example.com/' + 'ক'.repeat(15); // 20 + 45 = 65 bytes
  assert.ok(multiByte.length < 61);
  assert.equal(validatePhotoLinkUrl(multiByte).valid, false);

  // Dangerous schemes rejected
  assert.equal(validatePhotoLinkUrl('javascript:alert(1)').valid, false);
  assert.equal(validatePhotoLinkUrl('data:text/html,hi').valid, false);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('https://example.com'), true);
});

test('Hamming(7,4) encodes and corrects every single-bit error deterministically', () => {
  for (let nibble = 0; nibble < 16; nibble += 1) {
    const code = hamming74EncodeNibble(nibble);
    const clean = hamming74DecodeCodeword(code);
    assert.equal(clean.nibble, nibble);
    assert.equal(clean.corrected, false);

    for (let bit = 0; bit < 7; bit += 1) {
      const corrupted = code ^ (1 << bit);
      const fixed = hamming74DecodeCodeword(corrupted);
      assert.equal(fixed.nibble, nibble, `Failed to repair bit ${bit} for nibble ${nibble}`);
      assert.equal(fixed.corrected, true);
    }
  }
});

test('Exact embed -> lossless PNG encode -> decode round-trip across portrait, landscape, square, and small sizes', () => {
  const cases = [
    { label: 'portrait', width: 480, height: 720, url: 'https://faiza.ai/portrait/faisal' },
    { label: 'landscape', width: 800, height: 450, url: 'https://example.com/land?id=42' },
    { label: 'square', width: 512, height: 512, url: 'http://short.link/abc' },
    { label: 'compact', width: 128, height: 128, url: 'https://faiza.ai' },
    {
      label: 'max-61-bytes',
      width: 640,
      height: 480,
      url: 'https://example.com/' + 'x'.repeat(41),
    },
  ];

  for (const tc of cases) {
    const source = makeGradientPhoto(tc.width, tc.height, tc.width);
    const embedded = embedPhotoLinkInPixels(source, tc.url);

    // Dimensions, orientation, and source immutability preserved
    assert.equal(embedded.image.width, tc.width, `${tc.label} width`);
    assert.equal(embedded.image.height, tc.height, `${tc.label} height`);
    assert.ok(embedded.stats.maxChannelDelta <= 1, `${tc.label} max delta <= 1`);
    assert.ok(embedded.stats.psnrDb > 50, `${tc.label} PSNR > 50 dB (got ${embedded.stats.psnrDb})`);
    assert.equal(embedded.stats.redundancyFactor, getRippleRedundancyFactor(tc.width, tc.height));

    // Real lossless PNG byte round-trip
    const pngBytes = encodeLosslessPng(embedded.image);
    const reloaded = decodeLosslessPng(pngBytes);
    const decoded = decodePhotoLinkFromPixels(reloaded);

    assert.equal(decoded.found, true, `${tc.label} found`);
    assert.equal(decoded.crcValid, true, `${tc.label} crcValid`);
    assert.equal(decoded.url, tc.url, `${tc.label} exact URL match`);
    assert.equal(decoded.hammingCorrections, 0, `${tc.label} zero ECC errors on clean PNG`);
    assert.equal(decoded.confidence, 1, `${tc.label} 100% confidence on clean PNG`);
  }
});

test('Plain unembedded images return found=false and corrupted images fail CRC32 cleanly', () => {
  const plain = makeGradientPhoto(320, 240, 19);
  const plainDecode = decodePhotoLinkFromPixels(plain);
  assert.equal(plainDecode.found, false);
  assert.equal(plainDecode.url, null);
  assert.equal(plainDecode.crcValid, false);

  // Heavy tampering must fail verification honestly instead of fabricating a URL
  const embedded = embedPhotoLinkInPixels(plain, 'https://faiza.ai/check');
  const tampered = new Uint8ClampedArray(embedded.image.data);
  for (let i = 2; i < tampered.length; i += 4) {
    tampered[i] = tampered[i] ^ 1; // Flip every blue LSB
  }
  const tamperedDecode = decodePhotoLinkFromPixels({
    width: plain.width,
    height: plain.height,
    data: tampered,
  });
  assert.equal(tamperedDecode.found, false);
  assert.equal(tamperedDecode.url, null);
});

test('Permanent skill registration and natural-language command routing work', async () => {
  const skill = mobileSkillsRegistry.getSkill('invisible_photolink_engine');
  assert.ok(skill, 'FAIZA Invisible PhotoLink Engine must be registered');
  assert.equal(skill.name, 'FAIZA Invisible PhotoLink Engine');

  const validCheck = await mobileSkillsRegistry.executeSkill(
    'invisible_photolink_engine',
    'validate_url',
    { url: 'https://faiza.ai/demo' }
  );
  assert.equal(validCheck.success, true);

  const overCheck = await mobileSkillsRegistry.executeSkill(
    'invisible_photolink_engine',
    'validate_url',
    { url: 'https://example.com/' + 'z'.repeat(60) }
  );
  assert.equal(overCheck.success, false);

  const limits = await mobileSkillsRegistry.executeSkill(
    'invisible_photolink_engine',
    'limitations'
  );
  assert.equal(limits.success, true);
  assert.equal(limits.data?.isEncryption, false);
  assert.equal(limits.data?.maxPayloadBytes, 61);

  const ripplinkRepo = mobileSkillsRegistry
    .getEvaluatedRepositories()
    .find((r) => r.id === 'ripplink');
  assert.ok(ripplinkRepo, 'wantedvikas/ripplink honesty record must exist');
  assert.equal(ripplinkRepo.integrationStatus, 'unavailable');

  // Verify natural-language router recognizes PhotoLink Studio
  const parsed = parseAppControlCommand('open Invisible PhotoLink Studio', {
    currentPage: 'hud',
    currentSettingsTab: null,
    lastActiveFeatureId: null,
    lastActiveSettingId: null,
    history: [],
    historyIndex: -1,
  });
  assert.equal(parsed.intent, 'navigate');
  assert.equal(parsed.targetFeatureId, 'photolink_studio');
});
