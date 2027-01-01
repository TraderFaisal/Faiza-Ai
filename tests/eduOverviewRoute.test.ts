import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { createEduHubRouter } from '../src/routes/eduHubRoutes.ts';

test('Education Hub router returns JSON 401 on /api/edu/overview and JSON 404 on unknown /api routes without HTML fallback', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api', createEduHubRouter(() => true));
  app.use('/api', (req, res) => {
    res.status(404).json({
      error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
      code: 'API_NOT_FOUND',
    });
  });
  app.get('*', (_req, res) => {
    res.status(200).type('html').send('<!doctype html><html><body>SPA</body></html>');
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const overviewRes = await fetch(`${baseUrl}/api/edu/overview`, {
      headers: { Accept: 'application/json' },
    });
    assert.equal(overviewRes.status, 401);
    assert.match(overviewRes.headers.get('content-type') || '', /application\/json/);
    const overviewJson = (await overviewRes.json()) as { error?: string };
    assert.match(overviewJson.error || '', /Unauthorized/i);

    const missingRes = await fetch(`${baseUrl}/api/edu/does-not-exist`);
    assert.equal(missingRes.status, 404);
    assert.match(missingRes.headers.get('content-type') || '', /application\/json/);
    const missingJson = (await missingRes.json()) as { code?: string };
    assert.equal(missingJson.code, 'API_NOT_FOUND');
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
});
