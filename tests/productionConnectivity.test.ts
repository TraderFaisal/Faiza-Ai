import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  isLocalhostHostname,
  validateServerOrigin,
  VERIFIED_PRODUCTION_SERVER_URL,
} from '../src/utils/nativeRuntime.ts';
import { fetchWithRetry } from '../src/utils/safeJson.ts';

test('validateServerOrigin accepts HTTPS production origins and strips trailing slashes', () => {
  const res = validateServerOrigin(`${VERIFIED_PRODUCTION_SERVER_URL}/`);
  assert.equal(res.ok, true);
  assert.equal(res.origin, VERIFIED_PRODUCTION_SERVER_URL);

  const custom = validateServerOrigin('api.example.com/');
  assert.equal(custom.ok, true);
  assert.equal(custom.origin, 'https://api.example.com');
});

test('validateServerOrigin rejects empty, localhost, loopback, emulator, and non-HTTPS production origins', () => {
  assert.equal(validateServerOrigin('').ok, false);
  assert.equal(validateServerOrigin('http://localhost:3000').ok, false);
  assert.equal(validateServerOrigin('https://localhost:3000').ok, false);
  assert.equal(validateServerOrigin('http://127.0.0.1:3000').ok, false);
  assert.equal(validateServerOrigin('http://10.0.2.2:3000').ok, false);
  assert.equal(validateServerOrigin('http://example.com').ok, false);
  assert.equal(validateServerOrigin('ftp://example.com').ok, false);
  assert.equal(isLocalhostHostname('localhost'), true);
  assert.equal(isLocalhostHostname('127.0.0.1'), true);
  assert.equal(isLocalhostHostname('faizaai.ai.studio'), false);
});

test('fetchWithRetry aborts hung requests with a clear timeout error', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        reject(new DOMException('Aborted', 'AbortError'));
      });
    })) as typeof fetch;

  try {
    await assert.rejects(
      () => fetchWithRetry('https://example.com/slow', { method: 'GET' }, { maxRetries: 0, timeoutMs: 40 }),
      /timed out/i
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('production APK, server, and CI configs enforce HTTPS, lockfile installs, and 404 hygiene', () => {
  const root = process.cwd();
  const capConfig = fs.readFileSync(path.join(root, 'capacitor.config.ts'), 'utf8');
  assert.match(capConfig, /appId:\s*'com\.faiza\.ai'/);
  assert.match(capConfig, /androidScheme:\s*'https'/);
  assert.match(capConfig, /allowMixedContent:\s*false/);

  const manifest = fs.readFileSync(path.join(root, 'android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert.match(manifest, /android\.permission\.INTERNET/);
  assert.match(manifest, /android:networkSecurityConfig="@xml\/network_security_config"/);

  const serverSrc = fs.readFileSync(path.join(root, 'server.ts'), 'utf8');
  assert.match(serverSrc, /capacitor:\/\/localhost/);
  assert.match(serverSrc, /Access-Control-Expose-Headers/);
  assert.match(serverSrc, /isMissingStaticAssetRequest/);
  assert.match(serverSrc, /API_NOT_FOUND/);

  const autoEditorClient = fs.readFileSync(path.join(root, 'src/services/autoEditor/autoEditorClient.ts'), 'utf8');
  assert.match(autoEditorClient, /resolveWsUrl\(`\/ws\/auto-editor/);
  assert.match(autoEditorClient, /fetchWithRetry/);

  const skydiveClient = fs.readFileSync(path.join(root, 'src/services/skydive/skydiveClient.ts'), 'utf8');
  assert.match(skydiveClient, /resolveWsUrl\(`\/ws\/skydive/);

  const workflow = fs.readFileSync(path.join(root, '.github/workflows/build-debug-apk.yml'), 'utf8');
  assert.match(workflow, /--frozen-lockfile/);
  assert.match(workflow, /npm run lint/);
  assert.match(workflow, /npm test/);
  assert.match(workflow, /VITE_APP_SERVER_URL/);
  assert.match(workflow, /package="com\.faiza\.ai"/);
  assert.match(workflow, /android\.permission\.INTERNET/);
});
