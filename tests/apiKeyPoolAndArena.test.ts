import assert from 'node:assert/strict';
import test from 'node:test';
import {
  estimateCostUsd,
  validateExternalProviderBaseUrl,
} from '../src/services/multiAgent/providerHub.ts';
import { FAIZA_THEME_COLORS, getThemeColorMeta } from '../src/constants/themes.ts';

test('validateExternalProviderBaseUrl allows official Arena.ai/OpenRouter/Groq/xAI HTTPS endpoints and blocks SSRF targets', () => {
  assert.equal(validateExternalProviderBaseUrl('https://api.arena.ai/v1/'), 'https://api.arena.ai/v1');
  assert.equal(validateExternalProviderBaseUrl('https://api.groq.com/openai/v1'), 'https://api.groq.com/openai/v1');
  assert.equal(validateExternalProviderBaseUrl('https://api.x.ai/v1'), 'https://api.x.ai/v1');
  assert.equal(validateExternalProviderBaseUrl('https://openrouter.ai/api/v1'), 'https://openrouter.ai/api/v1');

  // Block insecure HTTP and private/loopback/metadata hosts
  assert.equal(validateExternalProviderBaseUrl('http://api.arena.ai/v1'), null);
  assert.equal(validateExternalProviderBaseUrl('https://localhost:3000/v1'), null);
  assert.equal(validateExternalProviderBaseUrl('https://127.0.0.1/v1'), null);
  assert.equal(validateExternalProviderBaseUrl('https://169.254.169.254/latest/meta-data'), null);
  assert.equal(validateExternalProviderBaseUrl('https://10.0.0.5/v1'), null);
  assert.equal(validateExternalProviderBaseUrl('https://192.168.1.1/v1'), null);
  assert.equal(validateExternalProviderBaseUrl('https://172.16.0.1/v1'), null);
});

test('estimateCostUsd returns non-negative estimates for Arena.ai, Groq, and xAI default models', () => {
  assert.ok(estimateCostUsd('arena-auto', 1000, 1000) > 0);
  assert.ok(estimateCostUsd('llama-3.3-70b-versatile', 1000, 1000) > 0);
  assert.ok(estimateCostUsd('grok-3-mini', 1000, 1000) > 0);
  assert.equal(estimateCostUsd('arena-auto', 0, 0), 0);
});

test('New theme palettes including arena_pulse and cyber_mint are registered cleanly', () => {
  const expectedNewIds = [
    'arena_pulse',
    'deep_ocean',
    'cyber_mint',
    'solar_flare',
    'royal_berry',
    'graphite_ice',
  ];
  const ids = new Set(FAIZA_THEME_COLORS.map((t) => t.id));
  for (const id of expectedNewIds) {
    assert.ok(ids.has(id as never), `Missing theme palette: ${id}`);
    const meta = getThemeColorMeta(id);
    assert.equal(meta.id, id);
  }
});
