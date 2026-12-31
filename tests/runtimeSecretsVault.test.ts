import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decryptVaultSecret,
  deriveStableServerHmacSecret,
  encryptVaultSecret,
  maskSecretValue,
} from '../src/services/security/vaultCrypto.ts';
import {
  PROTECTED_FOUNDER_EMAIL,
  RUNTIME_SECRET_DEFINITIONS,
  VAULT_ID_TO_CONTROL_FIELD,
  getEffectiveExtraAdminEmailsSync,
  isRuntimeItemEnabledSync,
  listRuntimeSecretsStatus,
  validateSafeExternalHttpsUrl,
} from '../src/services/admin/runtimeSecretsVault.ts';
import { ALL_MANAGED_PROVIDERS } from '../src/services/gemini/apiKeyManager.ts';
import { isAdminEmail } from '../src/middleware/auth.ts';
import type { ApiKeyProvider } from '../src/types/faiza.ts';

test('vaultCrypto encrypts/decrypts round-trip, detects tampering, and masks secrets', () => {
  const secret = 'sk-test-1234567890abcdefXYZ';
  const encrypted = encryptVaultSecret(secret);
  assert.notEqual(encrypted, secret);
  assert.ok(encrypted.includes(':'), 'AES-GCM payload should be colon-delimited');
  assert.equal(decryptVaultSecret(encrypted), secret);

  // Tampering with ciphertext must fail GCM authentication
  const parts = encrypted.split(':');
  const lastChar = parts[2].slice(-1);
  parts[2] = parts[2].slice(0, -1) + (lastChar === 'a' ? 'b' : 'a');
  assert.throws(() => decryptVaultSecret(parts.join(':')));

  const masked = maskSecretValue(secret);
  assert.ok(masked.startsWith('sk-tes'));
  assert.ok(masked.endsWith('fXYZ'));
  assert.ok(!masked.includes('1234567890'));
  assert.equal(maskSecretValue('short'), 'sh••••rt');
  assert.equal(maskSecretValue(''), '••••');

  const h1 = deriveStableServerHmacSecret('purpose-a');
  const h2 = deriveStableServerHmacSecret('purpose-a');
  const h3 = deriveStableServerHmacSecret('purpose-b');
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
  assert.equal(h1.length, 64);
});

test('validateSafeExternalHttpsUrl blocks SSRF vectors and gates loopback behind ALLOW_LOCAL_OLLAMA', () => {
  assert.equal(
    validateSafeExternalHttpsUrl('https://api.deepseek.com/v1/'),
    'https://api.deepseek.com/v1'
  );
  assert.equal(
    validateSafeExternalHttpsUrl('https://openrouter.ai/api/v1'),
    'https://openrouter.ai/api/v1'
  );

  const blocked = [
    'http://api.deepseek.com/v1',
    'https://localhost:11434/v1',
    'https://127.0.0.1:8080/v1',
    'https://[::1]:11434/v1',
    'https://0.0.0.0/v1',
    'https://169.254.169.254/latest/meta-data',
    'https://metadata.google.internal/computeMetadata/v1/',
    'https://10.0.0.12/v1',
    'https://192.168.1.10/v1',
    'https://172.16.5.2/v1',
    'https://100.64.0.1/v1',
    'https://service.local/v1',
    'https://api.internal/v1',
    'not-a-url',
  ];
  for (const url of blocked) {
    assert.equal(validateSafeExternalHttpsUrl(url), null, `Expected SSRF URL to be blocked: ${url}`);
  }

  const prevFlag = process.env.ALLOW_LOCAL_OLLAMA;
  try {
    delete process.env.ALLOW_LOCAL_OLLAMA;
    assert.equal(
      validateSafeExternalHttpsUrl('http://127.0.0.1:11434/v1', { allowLocalLoopback: true }),
      null
    );
    process.env.ALLOW_LOCAL_OLLAMA = 'true';
    assert.equal(
      validateSafeExternalHttpsUrl('http://127.0.0.1:11434/v1/', { allowLocalLoopback: true }),
      'http://127.0.0.1:11434/v1'
    );
    // Still blocks cloud metadata even when ALLOW_LOCAL_OLLAMA=true
    assert.equal(
      validateSafeExternalHttpsUrl('http://169.254.169.254/latest', { allowLocalLoopback: true }),
      null
    );
  } finally {
    if (prevFlag === undefined) {
      delete process.env.ALLOW_LOCAL_OLLAMA;
    } else {
      process.env.ALLOW_LOCAL_OLLAMA = prevFlag;
    }
  }
});

test('PROTECTED_FOUNDER_EMAIL cannot be removed from admin allowlist', () => {
  const emails = getEffectiveExtraAdminEmailsSync();
  assert.ok(emails.includes(PROTECTED_FOUNDER_EMAIL));
  assert.equal(isAdminEmail(PROTECTED_FOUNDER_EMAIL), true);
  assert.equal(isAdminEmail(PROTECTED_FOUNDER_EMAIL.toUpperCase()), true);
  assert.equal(isAdminEmail('random-unprivileged-user@example.com'), false);
});

test('ALL_MANAGED_PROVIDERS and runtime secrets definitions stay complete and synchronized', () => {
  const expectedProviders: ApiKeyProvider[] = [
    'GEMINI',
    'OPENAI',
    'DEEPSEEK',
    'ANTHROPIC',
    'FREEMODEL',
    'OPENROUTER',
    'XAI',
    'GROQ',
    'TOGETHER',
    'CEREBRAS',
    'ARENA',
    'OPENAI_COMPAT',
    'OLLAMA',
    'WHISPER_STT',
    'GOOGLE_STT',
    'STRIPE',
    'TWELVE_DATA',
    'YOUTUBE',
    'CUSTOM',
  ];
  for (const p of expectedProviders) {
    assert.ok(ALL_MANAGED_PROVIDERS.has(p), `Missing provider in ALL_MANAGED_PROVIDERS: ${p}`);
  }
  assert.equal(ALL_MANAGED_PROVIDERS.size, expectedProviders.length);

  assert.ok(RUNTIME_SECRET_DEFINITIONS.length >= 21);
  assert.equal(VAULT_ID_TO_CONTROL_FIELD.GEMINI, 'geminiEnabled');
  assert.equal(VAULT_ID_TO_CONTROL_FIELD.TWELVE_DATA, 'twelveDataEnabled');
  assert.equal(VAULT_ID_TO_CONTROL_FIELD.WHISPER_STT, 'whisperSttEnabled');
  assert.equal(isRuntimeItemEnabledSync('GROQ', { groqEnabled: true }), true);
  assert.equal(isRuntimeItemEnabledSync('GROQ', { groqEnabled: false }), false);
});

test('listRuntimeSecretsStatus masks env secrets and never exposes plaintext secrets', async () => {
  const prevDummy = process.env.DEEPSEEK_API_KEY;
  const dummySecret = 'sk-deepseek-supersecret-9988776655';
  process.env.DEEPSEEK_API_KEY = dummySecret;
  try {
    const items = await listRuntimeSecretsStatus({ deepseekEnabled: true });
    const deepseek = items.find((i) => i.id === 'DEEPSEEK');
    assert.ok(deepseek);
    assert.equal(deepseek.hasEnvValue, true);
    assert.equal(deepseek.enabled, true);
    assert.ok(deepseek.envMasked && deepseek.envMasked.includes('••••'));

    const serialized = JSON.stringify(items);
    assert.ok(!serialized.includes(dummySecret), 'Raw env secret must never appear in API payload');
    assert.ok(!serialized.includes('secretEncrypted'), 'Encrypted payload must never appear in API payload');
  } finally {
    if (prevDummy === undefined) {
      delete process.env.DEEPSEEK_API_KEY;
    } else {
      process.env.DEEPSEEK_API_KEY = prevDummy;
    }
  }
});
