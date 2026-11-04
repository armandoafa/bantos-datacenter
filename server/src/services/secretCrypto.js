// Cifrado simétrico (AES-256-GCM) para secretos guardados en base de datos (p. ej. API keys por tenant).
// La clave maestra vive solo en el entorno del servidor: SECRETS_MASTER_KEY (64 caracteres hex = 32 bytes).
import crypto from 'crypto';

function masterKey() {
  const hex = process.env.SECRETS_MASTER_KEY;
  if (!hex || !/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error('SECRETS_MASTER_KEY no está configurada (se requieren 64 caracteres hexadecimales)');
  }
  return Buffer.from(hex, 'hex');
}

/** @returns {string} base64( iv(12) | tag(16) | ciphertext ) */
export function encryptSecret(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', masterKey(), iv);
  const enc = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), enc]).toString('base64');
}

export function decryptSecret(payload) {
  const buf = Buffer.from(String(payload), 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', masterKey(), buf.subarray(0, 12));
  decipher.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString('utf8');
}
