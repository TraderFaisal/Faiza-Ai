import test from 'node:test';
import assert from 'node:assert/strict';
import { safeParseJsonResponse, safeReadErrorPayload } from '../src/utils/safeJson.ts';

test('safeParseJsonResponse parses valid JSON payload', async () => {
  const res = new Response(JSON.stringify({ ok: true, count: 3 }), {
    status: 200,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
  const parsed = await safeParseJsonResponse<{ ok: boolean; count: number }>(res, 'Test API');
  assert.deepEqual(parsed, { ok: true, count: 3 });
});

test('safeParseJsonResponse handles empty 200 vs empty 500 error', async () => {
  const okEmpty = new Response('', { status: 200 });
  const parsedOk = await safeParseJsonResponse<Record<string, unknown>>(okEmpty, 'Test API');
  assert.deepEqual(parsedOk, {});

  const errEmpty = new Response('', { status: 500 });
  await assert.rejects(
    () => safeParseJsonResponse(errEmpty, 'Test API'),
    /Test API returned HTTP 500 with an empty response\./
  );
});

test('safeParseJsonResponse rejects lowercase <!doctype html> even on HTTP 200 without raw JSON.parse crash', async () => {
  const html200 = new Response('<!doctype html><html><body>SPA</body></html>', {
    status: 200,
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
  await assert.rejects(
    () => safeParseJsonResponse(html200, 'FAIZA API'),
    /FAIZA API returned HTML instead of JSON \(HTTP 200\)/
  );

  const htmlWithoutHeader = new Response('   <!DOCTYPE html><html></html>', {
    status: 404,
  });
  await assert.rejects(
    () => safeParseJsonResponse(htmlWithoutHeader, 'FAIZA API'),
    /FAIZA API returned HTML instead of JSON \(HTTP 404\)/
  );
});

test('safeParseJsonResponse throws clear diagnostic on malformed non-HTML text', async () => {
  const bad = new Response('not-json-payload', {
    status: 502,
    headers: { 'content-type': 'text/plain' },
  });
  await assert.rejects(
    () => safeParseJsonResponse(bad, 'Upstream API'),
    /Upstream API returned invalid JSON \(HTTP 502\): not-json-payload/
  );
});

test('safeReadErrorPayload returns parsed JSON errors and null for HTML or malformed bodies', async () => {
  const jsonErr = new Response(JSON.stringify({ error: 'Invalid key', code: 'BAD_KEY' }), {
    status: 401,
    headers: { 'content-type': 'application/json' },
  });
  const parsed = await safeReadErrorPayload(jsonErr);
  assert.deepEqual(parsed, { error: 'Invalid key', code: 'BAD_KEY' });

  const htmlErr = new Response('<!doctype html><html><title>404</title></html>', {
    status: 404,
    headers: { 'content-type': 'text/html' },
  });
  assert.equal(await safeReadErrorPayload(htmlErr), null);

  const plainErr = new Response('Gateway Timeout', { status: 504 });
  assert.equal(await safeReadErrorPayload(plainErr), null);
});
