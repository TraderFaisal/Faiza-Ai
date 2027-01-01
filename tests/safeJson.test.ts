import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractHttpErrorDetail,
  fetchWithRetry,
  HtmlResponseError,
  isSessionRefreshRecommendedError,
  safeParseJsonResponse,
  safeReadErrorPayload,
} from '../src/utils/safeJson.ts';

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

test('safeParseJsonResponse detects AI Studio cookie-check gateway HTML redirects', async () => {
  const cookieHtml = new Response(
    '<!doctype html><html lang="en"><head><title>Cookie check</title></head><body><script>setAuthFlowTestCookie()</script></body></html>',
    {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    }
  );
  Object.defineProperty(cookieHtml, 'url', {
    value: 'https://example.run.app/__cookie_check.html?return_url=%2Fapi%2Fedu%2Foverview',
  });

  await assert.rejects(
    () => safeParseJsonResponse(cookieHtml, 'Education Hub API (/api/edu/overview)'),
    (err: unknown) => {
      assert.ok(err instanceof HtmlResponseError);
      assert.equal(err.code, 'COOKIE_CHECK_REDIRECT');
      assert.equal(isSessionRefreshRecommendedError(err), true);
      assert.match(err.message, /reload the page/i);
      return true;
    }
  );
});

test('safeParseJsonResponse classifies SPA fallback HTML and warmup HTML distinctly', async () => {
  const spaHtml = new Response(
    '<!doctype html><html><head><title>FAIZA — Personal AI Companion</title></head><body><div id="root"></div></body></html>',
    {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    }
  );
  await assert.rejects(
    () => safeParseJsonResponse(spaHtml, 'FAIZA API'),
    (err: unknown) => {
      assert.ok(err instanceof HtmlResponseError);
      assert.equal(err.code, 'SPA_HTML_FALLBACK');
      assert.equal(isSessionRefreshRecommendedError(err), false);
      return true;
    }
  );

  const warmupHtml = new Response('<!DOCTYPE html><html><title>Warmup</title></html>', {
    status: 503,
    headers: { 'content-type': 'text/html' },
  });
  await assert.rejects(
    () => safeParseJsonResponse(warmupHtml, 'FAIZA API'),
    (err: unknown) => {
      assert.ok(err instanceof HtmlResponseError);
      assert.equal(err.code, 'BACKEND_WARMUP');
      return true;
    }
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

test('extractHttpErrorDetail turns 429 and gateway HTML responses into actionable messages', async () => {
  const empty429 = new Response('', {
    status: 429,
    headers: { 'content-type': 'text/html' },
  });
  const detail429 = await extractHttpErrorDetail(empty429, 'Books API');
  assert.equal(detail429.code, 'RATE_LIMITED');
  assert.match(detail429.message, /too many requests/i);
  assert.match(detail429.message, /429/);

  const jsonErr = new Response(
    JSON.stringify({ error: 'Custom admin error', code: 'CUSTOM_CODE' }),
    {
      status: 429,
      headers: { 'content-type': 'application/json' },
    }
  );
  const detailJson = await extractHttpErrorDetail(jsonErr, 'Books API');
  assert.equal(detailJson.message, 'Custom admin error');
  assert.equal(detailJson.code, 'CUSTOM_CODE');
});

test('isSessionRefreshRecommendedError detects HTML-instead-of-JSON strings', () => {
  assert.equal(
    isSessionRefreshRecommendedError(
      'Books API (/api/admin/books/analytics) returned HTML instead of JSON (HTTP 200).'
    ),
    true
  );
});

test('fetchWithRetry retries transient 429 on GET and does not retry POST', async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    if (calls === 1) {
      return new Response('rate limit', { status: 429, headers: { 'retry-after': '0' } });
    }
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }) as typeof fetch;

  try {
    const okRes = await fetchWithRetry('https://example.test/api/books/settings', { method: 'GET' });
    assert.equal(okRes.status, 200);
    assert.equal(calls, 2);

    calls = 0;
    const postRes = await fetchWithRetry('https://example.test/api/books/orders', { method: 'POST' });
    assert.equal(postRes.status, 429);
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
