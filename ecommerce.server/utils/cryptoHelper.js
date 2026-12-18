const crypto = require('crypto');

const PREFIX = 'enc:v1:';

function getEncryptionKey() {
  const raw =
    process.env.PAYMENT_ENCRYPTION_KEY ||
    process.env.ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    'himalaya-ecommerce-default-aes-key-2026';
  return crypto.createHash('sha256').update(String(raw)).digest();
}

function encryptSecret(plainText) {
  if (!plainText || !String(plainText).trim()) return '';
  const str = String(plainText).trim();
  if (str.startsWith(PREFIX)) return str;

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(str, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${PREFIX}${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptSecret(cipherText) {
  if (!cipherText || typeof cipherText !== 'string') return '';
  if (!cipherText.startsWith(PREFIX)) return cipherText;

  try {
    const parts = cipherText.slice(PREFIX.length).split(':');
    if (parts.length !== 3) return '';
    const [ivHex, tagHex, dataHex] = parts;
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}

function maskSecret(cipherText) {
  const plain = decryptSecret(cipherText);
  if (!plain) return '';
  if (plain.length <= 4) return '••••';
  return `${'•'.repeat(Math.min(10, plain.length - 4))}${plain.slice(-4)}`;
}

/**
 * Mask keeping only the first N characters visible — the rest is shown as
 * XXXXX. Used by the Mail Setup page so client key / secret are never
 * fully revealed (e.g. "abcXXXXX" instead of the full value).
 */
function maskSecretLeading(cipherText, visibleChars = 3) {
  const plain = decryptSecret(cipherText);
  if (!plain) return '';
  if (plain.length <= visibleChars) return 'XXXXX';
  return `${plain.slice(0, visibleChars)}XXXXX`;
}

module.exports = { encryptSecret, decryptSecret, maskSecret, maskSecretLeading };
