import crypto from 'node:crypto';

const EPHEMERAL_FALLBACK = crypto.randomBytes(32).toString('hex');

export function getVaultSeed(): string {
  return (
    process.env.API_KEY_ENCRYPTION_SECRET ||
    process.env.LICENSE_SIGNING_SECRET ||
    process.env.SQL_PASSWORD ||
    EPHEMERAL_FALLBACK
  );
}

export function getVaultEncryptionKey(): Buffer {
  return crypto.createHash('sha256').update(`faiza-key-vault:${getVaultSeed()}`).digest();
}

export function deriveStableServerHmacSecret(purpose: string): string {
  return crypto
    .createHash('sha256')
    .update(`faiza-hmac:${purpose}:${getVaultSeed()}`)
    .digest('hex');
}

export function encryptVaultSecret(rawValue: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getVaultEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(rawValue, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptVaultSecret(payload: string): string {
  const parts = payload.split(':');
  if (parts.length !== 3) {
    throw new Error('Stored secret payload is malformed.');
  }
  const [ivHex, tagHex, dataHex] = parts;
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getVaultEncryptionKey(),
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function maskSecretValue(raw: string): string {
  const clean = raw.trim();
  if (!clean) return '••••';
  if (clean.length <= 8) {
    return `${clean.slice(0, 2)}••••${clean.slice(-2)}`;
  }
  return `${clean.slice(0, 6)}••••${clean.slice(-4)}`;
}
