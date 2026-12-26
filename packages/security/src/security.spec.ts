import { createCipheriv } from 'node:crypto';
import { decryptSecret, encryptSecret, hashPassword, randomToken, sha256, slugify, verifyPassword } from './index';

describe('@hammock/security', () => {
  describe('password', () => {
    it('hashes and verifies a valid password', async () => {
      const hash = await hashPassword('correct horse battery staple');
      expect(hash).toMatch(/^scrypt\$16384\$8\$1\$/);
      await expect(verifyPassword('correct horse battery staple', hash)).resolves.toBe(true);
      await expect(verifyPassword('wrong-password', hash)).resolves.toBe(false);
    });

    it('rejects passwords shorter than 10 characters', async () => {
      await expect(hashPassword('short')).rejects.toThrow('al menos 10 caracteres');
    });

    it('returns false for malformed stored hashes', async () => {
      await expect(verifyPassword('anything', 'not-a-hash')).resolves.toBe(false);
      await expect(verifyPassword('anything', 'scrypt$bad$8$1$salt$hash')).resolves.toBe(false);
    });
  });

  describe('AES-256-GCM secrets', () => {
    const key = Buffer.alloc(32, 7).toString('base64');

    it('encrypts and decrypts round trip', () => {
      const payload = encryptSecret('totp-secret-value', key, 3);
      expect(payload.keyVersion).toBe(3);
      expect(payload.ciphertext).not.toContain('totp-secret-value');
      expect(decryptSecret(payload, key)).toBe('totp-secret-value');
    });

    it('fails on tampered ciphertext/auth tag/iv', () => {
      const payload = encryptSecret('sensitive', key);

      const cipherBuf = Buffer.from(payload.ciphertext, 'base64');
      cipherBuf[0] = cipherBuf[0]! ^ 1;
      const tamperedCipher = { ...payload, ciphertext: cipherBuf.toString('base64') };
      expect(() => decryptSecret(tamperedCipher, key)).toThrow();

      const tagBuf = Buffer.from(payload.authTag, 'base64');
      tagBuf[0] = tagBuf[0]! ^ 1;
      const tamperedTag = { ...payload, authTag: tagBuf.toString('base64') };
      expect(() => decryptSecret(tamperedTag, key)).toThrow();

      const tamperedIv = { ...payload, iv: Buffer.alloc(12, 9).toString('base64') };
      expect(() => decryptSecret(tamperedIv, key)).toThrow();
    });

    it('rejects invalid key sizes', () => {
      const shortKey = Buffer.alloc(16, 1).toString('base64');
      expect(() => encryptSecret('x', shortKey)).toThrow('32 bytes');
      expect(() =>
        decryptSecret(
          { ciphertext: 'AA==', iv: Buffer.alloc(12).toString('base64'), authTag: Buffer.alloc(16).toString('base64'), keyVersion: 1 },
          shortKey,
        ),
      ).toThrow('32 bytes');
    });
  });

  describe('tokens', () => {
    it('creates url-safe random tokens', () => {
      const token = randomToken(24);
      expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
      expect(token.length).toBeGreaterThan(20);
      expect(randomToken(24)).not.toBe(token);
    });

    it('hashes deterministically with sha256', () => {
      expect(sha256('abc')).toBe(sha256('abc'));
      expect(sha256('abc')).not.toBe(sha256('abcd'));
      expect(sha256('abc')).toMatch(/^[a-f0-9]{64}$/);
    });

    it('slugifies human names safely', () => {
      expect(slugify('  Valentina Ríos & Co.  ')).toBe('valentina-rios-co');
      expect(slugify('Ñandú / Pop Latino')).toBe('nandu-pop-latino');
    });
  });
});
