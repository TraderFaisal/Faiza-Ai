import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  classifyResearchError,
  formatResearchProviderLimitMessage,
  getResearchProviderHealthSnapshot,
  isResearchProviderInCooldown,
  markResearchProviderFailure,
  markResearchProviderSuccess,
  resetResearchProviderHealth,
  withResearchBackoff,
} from '../src/services/research/researchQuotaManager.ts';
import { parseDuckDuckGoLiteHtml } from '../src/services/research/webSearchService.ts';

test('classifyResearchError detects HTTP 429, RESOURCE_EXHAUSTED, QUOTA_EXHAUSTED, and quota text', () => {
  const hardQuota = classifyResearchError(
    Object.assign(new Error('You exceeded your current quota, please check your plan and billing details.'), {
      status: 429,
    })
  );
  assert.equal(hardQuota.category, 'QUOTA_EXHAUSTED');
  assert.equal(hardQuota.isLimitError, true);
  assert.equal(hardQuota.isRetryable, false);
  assert.equal(hardQuota.shouldFallbackProvider, true);

  const resourceExhausted = classifyResearchError(
    Object.assign(new Error('RESOURCE_EXHAUSTED: too many requests'), { code: 'RESOURCE_EXHAUSTED' })
  );
  assert.equal(resourceExhausted.category, 'RATE_LIMIT');
  assert.equal(resourceExhausted.isLimitError, true);
  assert.equal(resourceExhausted.httpStatus, 429);

  const explicitQuotaCode = classifyResearchError(
    Object.assign(new Error('Limit reached'), { code: 'QUOTA_EXHAUSTED' })
  );
  assert.equal(explicitQuotaCode.category, 'QUOTA_EXHAUSTED');
  assert.equal(explicitQuotaCode.isRetryable, false);

  const retryAfter = classifyResearchError(
    Object.assign(new Error('Rate limit hit. Retry after 12s'), { status: 429 })
  );
  assert.equal(retryAfter.category, 'RATE_LIMIT');
  assert.equal(retryAfter.retryAfterMs, 12_000);
});

test('classifyResearchError classifies auth, model not found, and timeout errors properly', () => {
  const auth = classifyResearchError(Object.assign(new Error('API key not valid'), { status: 401 }));
  assert.equal(auth.category, 'AUTH_INVALID');
  assert.equal(auth.isRetryable, false);
  assert.equal(auth.shouldFallbackProvider, true);

  const notFound = classifyResearchError(Object.assign(new Error('Model not found'), { status: 404 }));
  assert.equal(notFound.category, 'MODEL_NOT_FOUND');
  assert.equal(notFound.isRetryable, false);

  const timeout = classifyResearchError(new Error('Research request timed out.'));
  assert.equal(timeout.category, 'TIMEOUT');
  assert.equal(timeout.isRetryable, true);
});

test('provider health registry separates web_search and ai_model cooldown scopes', () => {
  resetResearchProviderHealth();

  markResearchProviderFailure(
    'gemini_google_search',
    'Gemini Web Grounding',
    'web_search',
    Object.assign(new Error('You exceeded your current quota'), { status: 429 })
  );
  markResearchProviderSuccess('gemini_text', 'Gemini AI', 'ai_model');

  assert.equal(isResearchProviderInCooldown('gemini_google_search'), true);
  assert.equal(isResearchProviderInCooldown('gemini_text'), false);

  const snapshot = getResearchProviderHealthSnapshot();
  const webEntry = snapshot.find((s) => s.id === 'gemini_google_search');
  const aiEntry = snapshot.find((s) => s.id === 'gemini_text');

  assert.equal(webEntry?.scope, 'web_search');
  assert.equal(webEntry?.healthy, false);
  assert.equal(webEntry?.status, 'QUOTA_EXHAUSTED');
  assert.ok((webEntry?.cooldownRemainingSec ?? 0) > 0);

  assert.equal(aiEntry?.scope, 'ai_model');
  assert.equal(aiEntry?.healthy, true);
  assert.equal(aiEntry?.status, 'HEALTHY');

  resetResearchProviderHealth();
  assert.equal(isResearchProviderInCooldown('gemini_google_search'), false);
});

test('withResearchBackoff skips retries on hard quota/auth errors and caps retryable attempts', async () => {
  let quotaCalls = 0;
  await assert.rejects(
    () =>
      withResearchBackoff(
        async () => {
          quotaCalls++;
          throw Object.assign(new Error('You exceeded your current quota'), { status: 429 });
        },
        { maxRetries: 2, baseDelayMs: 5, maxDelayMs: 20 }
      ),
    /quota/i
  );
  assert.equal(quotaCalls, 1);

  let authCalls = 0;
  await assert.rejects(
    () =>
      withResearchBackoff(
        async () => {
          authCalls++;
          throw Object.assign(new Error('Unauthorized invalid api key'), { status: 401 });
        },
        { maxRetries: 2, baseDelayMs: 5, maxDelayMs: 20 }
      ),
    /api key/i
  );
  assert.equal(authCalls, 1);

  let transientCalls = 0;
  const result = await withResearchBackoff(
    async () => {
      transientCalls++;
      if (transientCalls < 2) {
        throw Object.assign(new Error('Service temporarily overloaded'), { status: 503 });
      }
      return 'recovered';
    },
    { maxRetries: 2, baseDelayMs: 5, maxDelayMs: 20 }
  );
  assert.equal(result, 'recovered');
  assert.equal(transientCalls, 2);
});

test('formatResearchProviderLimitMessage names exact exhausted providers and separates search vs AI status', () => {
  const formatted = formatResearchProviderLimitMessage({
    searchFailures: [
      { provider: 'Gemini Web Grounding', category: 'QUOTA_EXHAUSTED', message: '429 quota' },
    ],
    aiFailures: [{ provider: 'Groq', category: 'RATE_LIMIT', message: '429 rpm' }],
    hasLiveWebSources: false,
  });

  assert.equal(formatted.status, 429);
  assert.equal(formatted.code, 'PROVIDER_LIMIT_REACHED');
  assert.deepEqual(formatted.exhaustedProviders, ['Gemini Web Grounding', 'Groq']);
  assert.match(formatted.message, /Gemini Web Grounding/);
  assert.match(formatted.message, /Groq/);
  assert.match(formatted.message, /Web Search status:/);
  assert.match(formatted.message, /AI Model status:/);
});

test('parseDuckDuckGoLiteHtml decodes uddg URLs, extracts snippets, and skips unsafe schemes', () => {
  const html = `
    <table>
      <tr>
        <td>
          <a class="result-link" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fwww.nvidia.com%2Fen-us%2F">
            NVIDIA Official &amp; AI Computing
          </a>
        </td>
      </tr>
      <tr>
        <td class="result-snippet">World leader in <b>AI</b> computing and GPUs.</td>
      </tr>
      <tr>
        <td>
          <a class="result-link" href="javascript:alert(1)">Unsafe Result</a>
        </td>
      </tr>
      <tr>
        <td class="result-snippet">Should be skipped.</td>
      </tr>
    </table>
  `;

  const parsed = parseDuckDuckGoLiteHtml(html, 5);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].url, 'https://www.nvidia.com/en-us/');
  assert.equal(parsed[0].domain, 'nvidia.com');
  assert.equal(parsed[0].title, 'NVIDIA Official & AI Computing');
  assert.equal(parsed[0].snippet, 'World leader in AI computing and GPUs.');
});

test('researchRoutes exposes /research/status and passes forceRefresh to runLiveResearch', () => {
  const routesPath = path.resolve(process.cwd(), 'src/routes/researchRoutes.ts');
  const content = fs.readFileSync(routesPath, 'utf8');
  assert.match(content, /router\.get\(['"]\/research\/status['"]/);
  assert.match(content, /getResearchProviderStatus/);
  assert.match(content, /forceRefresh/);
  assert.match(content, /exhaustedProviders/);
});
