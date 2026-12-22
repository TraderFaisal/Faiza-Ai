import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  DEFAULT_ULTRON_GEMINI_MODEL,
  DEFAULT_ULTRON_GROQ_MODEL,
  DEFAULT_ULTRON_MODE_CONFIG,
  ULTRON_ORB_PALETTES,
  sanitizeUltronModeConfig,
} from '../src/types/ultron.ts';
import {
  DEFAULT_GROQ_BASE_URL,
  buildOllamaChatUrl,
  buildOmniRouteOrder,
  parseRetryAfterSeconds,
  validateGroqBaseUrl,
  validateOllamaBaseUrl,
} from '../src/services/ultron/omniRoute.ts';
import {
  ULTRON_TOOL_CATALOG,
  analyzeTextContent,
  evaluateSafeArithmetic,
} from '../src/services/ultron/toolRegistry.ts';
import {
  ULTRON_AGENT_CATALOG,
  selectUltronAgentsForPrompt,
} from '../src/services/ultron/orchestrator.ts';
import { maskSecretKey } from '../src/services/ultron/store.ts';

test('sanitizeUltronModeConfig clamps bounds, maps legacy nvidia to gemini, and keeps primary/fallback distinct', () => {
  const sanitized = sanitizeUltronModeConfig({
    provider: 'nvidia' as never,
    primaryProvider: 'nvidia' as never,
    fallbackProvider: 'gemini',
    groqModel: 'llama-3.1-8b-instant',
    geminiModel: 'gemini-3.5-flash',
    orbColor: 'neon_pink' as never,
    visualStyle: 'hologram3d' as never,
    voiceRate: 5.5,
    maxAgents: 99,
    maxIterations: 0,
    voiceId: 'UnknownVoice',
    autonomousMode: true,
    requireConfirmation: false,
    toolPermissions: {
      webSearch: false,
      browserAccess: true,
      visionAccess: true,
      memoryAccess: false,
      fileAnalysis: true,
      calculator: true,
      deviceActions: true,
    },
  });

  assert.equal(sanitized.primaryProvider, 'gemini');
  assert.equal(sanitized.provider, 'gemini');
  // Fallback cannot equal primary, so it flips cleanly to groq
  assert.equal(sanitized.fallbackProvider, 'groq');
  assert.equal(sanitized.groqModel, 'llama-3.1-8b-instant');
  assert.equal(sanitized.geminiModel, 'gemini-3.5-flash');
  assert.equal(sanitized.model, 'gemini-3.5-flash');
  assert.equal(sanitized.orbColor, DEFAULT_ULTRON_MODE_CONFIG.orbColor);
  assert.equal(sanitized.visualStyle, DEFAULT_ULTRON_MODE_CONFIG.visualStyle);
  assert.equal(sanitized.voiceRate, 1.4);
  assert.equal(sanitized.maxAgents, 8);
  assert.equal(sanitized.maxIterations, 1);
  assert.equal(sanitized.voiceId, DEFAULT_ULTRON_MODE_CONFIG.voiceId);
  assert.equal(sanitized.autonomousMode, true);
  assert.equal(sanitized.requireConfirmation, false);
  assert.equal(sanitized.toolPermissions.webSearch, false);
  assert.equal(sanitized.toolPermissions.memoryAccess, false);
  assert.equal(sanitized.toolPermissions.deviceActions, true);

  // Explicit Groq primary + none fallback
  const groqOnly = sanitizeUltronModeConfig({
    provider: 'groq',
    primaryProvider: 'groq',
    fallbackProvider: 'none',
    groqModel: 'llama-3.3-70b-versatile',
  });
  assert.equal(groqOnly.primaryProvider, 'groq');
  assert.equal(groqOnly.fallbackProvider, 'none');
  assert.equal(groqOnly.model, 'llama-3.3-70b-versatile');

  assert.equal(DEFAULT_ULTRON_MODE_CONFIG.primaryProvider, 'gemini');
  assert.equal(DEFAULT_ULTRON_MODE_CONFIG.fallbackProvider, 'groq');
  assert.equal(DEFAULT_ULTRON_GROQ_MODEL, 'llama-3.3-70b-versatile');
  assert.equal(DEFAULT_ULTRON_GEMINI_MODEL, 'gemini-3.5-flash-lite');
  assert.equal(Object.keys(ULTRON_ORB_PALETTES).length, 4);
  assert.equal(DEFAULT_ULTRON_MODE_CONFIG.toolPermissions.deviceActions, false);
});

test('buildOmniRouteOrder supports Groq/Gemini primary+fallback routing and removes NVIDIA dependency', () => {
  assert.deepEqual(buildOmniRouteOrder('auto'), ['gemini', 'groq', 'openrouter', 'ollama']);
  assert.deepEqual(buildOmniRouteOrder('groq', 'gemini'), ['groq', 'gemini']);
  assert.deepEqual(buildOmniRouteOrder('gemini', 'groq'), ['gemini', 'groq']);
  assert.deepEqual(buildOmniRouteOrder('groq', 'none'), ['groq']);
  assert.deepEqual(buildOmniRouteOrder('gemini', 'none'), ['gemini']);
  assert.deepEqual(buildOmniRouteOrder('openrouter', 'groq'), ['openrouter', 'groq']);
  assert.deepEqual(buildOmniRouteOrder('ollama'), ['ollama', 'groq']);
});

test('validateGroqBaseUrl enforces HTTPS and falls back to official Groq endpoint', () => {
  assert.equal(validateGroqBaseUrl(''), DEFAULT_GROQ_BASE_URL);
  assert.equal(validateGroqBaseUrl(undefined), DEFAULT_GROQ_BASE_URL);
  assert.equal(
    validateGroqBaseUrl('https://api.groq.com/openai/v1/'),
    'https://api.groq.com/openai/v1'
  );
  assert.equal(validateGroqBaseUrl('http://127.0.0.1:8080/v1'), DEFAULT_GROQ_BASE_URL);
  assert.equal(validateGroqBaseUrl('http://169.254.169.254/latest'), DEFAULT_GROQ_BASE_URL);
  assert.equal(validateGroqBaseUrl('not-a-valid-url'), DEFAULT_GROQ_BASE_URL);
});

test('parseRetryAfterSeconds handles numeric seconds, HTTP dates, caps, and invalid headers', () => {
  assert.equal(parseRetryAfterSeconds(null), undefined);
  assert.equal(parseRetryAfterSeconds('invalid'), undefined);
  assert.equal(parseRetryAfterSeconds('2'), 2);
  assert.equal(parseRetryAfterSeconds('120'), 60);
  const futureDate = new Date(Date.now() + 5_000).toUTCString();
  const parsedDate = parseRetryAfterSeconds(futureDate);
  assert.ok(typeof parsedDate === 'number' && parsedDate >= 1 && parsedDate <= 10);
});

test('validateOllamaBaseUrl blocks loopback by default and allows explicit HTTPS or opted-in loopback', () => {
  const prev = process.env.ALLOW_LOCAL_OLLAMA;
  try {
    delete process.env.ALLOW_LOCAL_OLLAMA;
    assert.equal(validateOllamaBaseUrl('http://127.0.0.1:11434'), null);
    assert.equal(validateOllamaBaseUrl('http://localhost:11434'), null);
    assert.equal(validateOllamaBaseUrl('http://169.254.169.254/latest/meta-data'), null);
    assert.equal(
      validateOllamaBaseUrl('https://ollama.example.com/'),
      'https://ollama.example.com'
    );

    process.env.ALLOW_LOCAL_OLLAMA = 'true';
    assert.equal(validateOllamaBaseUrl('http://127.0.0.1:11434/'), 'http://127.0.0.1:11434');
  } finally {
    if (prev === undefined) delete process.env.ALLOW_LOCAL_OLLAMA;
    else process.env.ALLOW_LOCAL_OLLAMA = prev;
  }

  assert.equal(buildOllamaChatUrl('https://ollama.com'), 'https://ollama.com/v1/chat/completions');
  assert.equal(buildOllamaChatUrl('https://ollama.com/v1'), 'https://ollama.com/v1/chat/completions');
  assert.equal(buildOllamaChatUrl('https://ollama.com/v1/'), 'https://ollama.com/v1/chat/completions');
});

test('maskSecretKey never exposes full Groq or Gemini API credentials', () => {
  assert.equal(maskSecretKey(''), null);
  assert.equal(maskSecretKey('short'), '••••••••');

  const maskedGroq = maskSecretKey('gsk_1234567890abcdefWXYZ');
  assert.ok(maskedGroq);
  assert.ok(maskedGroq!.includes('••••'));
  assert.ok(!maskedGroq!.includes('1234567890abcdef'));
  assert.ok(maskedGroq!.endsWith('WXYZ'));

  const maskedGemini = maskSecretKey('AIzaSy1234567890abcdef9876');
  assert.ok(maskedGemini);
  assert.ok(maskedGemini!.includes('••••'));
  assert.ok(!maskedGemini!.includes('1234567890abcdef'));
  assert.ok(maskedGemini!.endsWith('9876'));
});

test('OpenUltron core files and .env.example do not require NVIDIA credentials', () => {
  const filesToCheck = [
    '.env.example',
    'src/types/ultron.ts',
    'src/services/ultron/omniRoute.ts',
    'src/services/ultron/store.ts',
    'src/routes/ultronRoutes.ts',
    'src/services/ultron/ultronClient.ts',
    'src/components/Ultron/UltronEngineSettingsPanel.tsx',
  ];
  for (const rel of filesToCheck) {
    const content = fs.readFileSync(rel, 'utf8');
    assert.ok(!content.includes('NVIDIA_API_KEY'), `${rel} must not require NVIDIA_API_KEY`);
    assert.ok(!content.includes('NVIDIA_DEFAULT_MODEL'), `${rel} must not require NVIDIA_DEFAULT_MODEL`);
  }
  const envExample = fs.readFileSync('.env.example', 'utf8');
  assert.ok(envExample.includes('GROQ_API_KEY'));
  assert.ok(envExample.includes('GROQ_BASE_URL='));
  assert.ok(envExample.includes('GROQ_DEFAULT_MODEL'));
  assert.ok(envExample.includes('GEMINI_API_KEY'));
  assert.ok(envExample.includes('GEMINI_DEFAULT_MODEL'));
});

test('evaluateSafeArithmetic computes accurately and rejects unsafe inputs', () => {
  assert.equal(evaluateSafeArithmetic('2 + 3 * 4'), 14);
  assert.equal(evaluateSafeArithmetic('(2 + 3) * 4'), 20);
  assert.equal(evaluateSafeArithmetic('-5 + 12 / 3'), -1);
  assert.equal(evaluateSafeArithmetic('2 ^ 8'), 256);
  assert.equal(evaluateSafeArithmetic('(1250 * 1.18) + (480 / 6)'), 1555);

  assert.throws(() => evaluateSafeArithmetic('10 / 0'), /zero/i);
  assert.throws(() => evaluateSafeArithmetic('process.exit(1)'), /unsupported/i);
  assert.throws(() => evaluateSafeArithmetic('alert(1)'), /unsupported/i);
  assert.throws(() => evaluateSafeArithmetic('2 + (3 * 4'), /parentheses/i);
});

test('analyzeTextContent reports metrics, JSON validity, and detects Groq API key leaks', () => {
  const validJson = analyzeTextContent('{"name":"faiza","version":2}', 'config.json');
  assert.equal(validJson.jsonValid, true);
  assert.equal(validJson.secretWarnings.length, 0);

  const badJson = analyzeTextContent('{"broken": ', 'config.json');
  assert.equal(badJson.jsonValid, false);

  const leakedGroq = analyzeTextContent('const key = "gsk_abcdefghijklmnopqrstuvwxyz123456";', 'app.ts');
  assert.ok(leakedGroq.secretWarnings.some((w) => w.toLowerCase().includes('groq')));
});

test('Ultron catalogs expose 8 unique agents and 7 unique tools', () => {
  assert.equal(ULTRON_AGENT_CATALOG.length, 8);
  assert.equal(new Set(ULTRON_AGENT_CATALOG.map((a) => a.id)).size, 8);
  assert.deepEqual(
    ULTRON_AGENT_CATALOG.map((a) => a.id),
    ['master', 'research', 'coder', 'browser', 'vision', 'reasoning', 'memory', 'execution']
  );

  assert.equal(ULTRON_TOOL_CATALOG.length, 7);
  assert.equal(new Set(ULTRON_TOOL_CATALOG.map((t) => t.id)).size, 7);
  const deviceTool = ULTRON_TOOL_CATALOG.find((t) => t.id === 'device_action');
  assert.equal(deviceTool?.requiresConfirmation, true);
});

test('selectUltronAgentsForPrompt routes specialized tasks and respects maxAgents limit', () => {
  const full = selectUltronAgentsForPrompt({
    prompt:
      'Search the latest TypeScript bug fix on https://example.com, check my memory preference, and calculate 120 * 4',
    maxAgents: 8,
    hasImageAttachment: true,
    forceMultiAgent: true,
  });
  const ids = new Set(full.map((s) => s.agentId));
  assert.ok(ids.has('vision'));
  assert.ok(ids.has('browser'));
  assert.ok(ids.has('research'));
  assert.ok(ids.has('coder'));
  assert.ok(ids.has('memory'));
  assert.ok(ids.has('execution'));

  const capped = selectUltronAgentsForPrompt({
    prompt:
      'Search the latest TypeScript bug fix on https://example.com, check my memory preference, and calculate 120 * 4',
    maxAgents: 2,
    hasImageAttachment: true,
  });
  assert.equal(capped.length, 2);
});
