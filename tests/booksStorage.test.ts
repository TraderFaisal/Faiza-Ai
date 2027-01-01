import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  BOOKS_BLOB_CHUNK_SIZE,
  chunkBuffer,
  parseByteRange,
  signBookAccessToken,
  verifyBookAccessToken,
} from '../src/services/books/storageService.ts';

test('parseByteRange handles valid ranges, clamping, open-ended, and suffix ranges', () => {
  assert.equal(parseByteRange(undefined, 1000), null);
  assert.equal(parseByteRange('', 1000), null);
  assert.equal(parseByteRange('items=0-10', 1000), null);
  assert.equal(parseByteRange('bytes=0-1, 2-3', 1000), null);
  assert.equal(parseByteRange('bytes=0-99', 0), null);

  assert.deepEqual(parseByteRange('bytes=0-99', 1000), { kind: 'range', start: 0, end: 99 });
  assert.deepEqual(parseByteRange('bytes=50-', 1000), { kind: 'range', start: 50, end: 999 });
  assert.deepEqual(parseByteRange('bytes=-100', 1000), { kind: 'range', start: 900, end: 999 });
  assert.deepEqual(parseByteRange('bytes=-5000', 1000), { kind: 'range', start: 0, end: 999 });
  // End past EOF should clamp to totalSize - 1 per RFC 9110
  assert.deepEqual(parseByteRange('bytes=950-5000', 1000), { kind: 'range', start: 950, end: 999 });
});

test('parseByteRange rejects invalid and out-of-bounds ranges', () => {
  assert.equal(parseByteRange('bytes=1000-1005', 1000), 'invalid');
  assert.equal(parseByteRange('bytes=500-400', 1000), 'invalid');
  assert.equal(parseByteRange('bytes=-0', 1000), 'invalid');
  assert.equal(parseByteRange('bytes=-', 1000), 'invalid');
  assert.equal(parseByteRange('bytes=abc-def', 1000), 'invalid');
  assert.equal(parseByteRange('bytes=10', 1000), 'invalid');
  assert.equal(parseByteRange('bytes=999999-', 1000), 'invalid');
});

test('chunkBuffer splits multi-MB payloads cleanly and preserves exact SHA-256 on concat', () => {
  assert.deepEqual(chunkBuffer(Buffer.alloc(0)), []);

  const payload = crypto.randomBytes(BOOKS_BLOB_CHUNK_SIZE * 2 + 12345);
  const chunks = chunkBuffer(payload);
  assert.equal(chunks.length, 3);
  assert.equal(chunks[0].length, BOOKS_BLOB_CHUNK_SIZE);
  assert.equal(chunks[1].length, BOOKS_BLOB_CHUNK_SIZE);
  assert.equal(chunks[2].length, 12345);

  const rebuilt = Buffer.concat(chunks);
  assert.equal(rebuilt.length, payload.length);
  const origHash = crypto.createHash('sha256').update(payload).digest('hex');
  const rebuiltHash = crypto.createHash('sha256').update(rebuilt).digest('hex');
  assert.equal(rebuiltHash, origHash);
});

test('signBookAccessToken and verifyBookAccessToken enforce validity and expiry', () => {
  const token = signBookAccessToken(42, '0a651c54-eed9-4c9d-bf0d-0e441149b28f', 'read', 60);
  const verified = verifyBookAccessToken(token);
  assert.ok(verified);
  assert.equal(verified.userId, 42);
  assert.equal(verified.bookId, '0a651c54-eed9-4c9d-bf0d-0e441149b28f');
  assert.equal(verified.mode, 'read');

  assert.equal(verifyBookAccessToken(`${token}x`), null);
  assert.equal(verifyBookAccessToken('invalid'), null);

  const expired = signBookAccessToken(42, '0a651c54-eed9-4c9d-bf0d-0e441149b28f', 'read', -10);
  assert.equal(verifyBookAccessToken(expired), null);
});
