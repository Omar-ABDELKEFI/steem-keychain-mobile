import crypto from 'crypto';
import {NativeModules} from 'react-native';
import {
  encryptJson,
  encryptJsonAsync,
  decryptToJson,
  decryptToJsonAsync,
  encryptString,
  decryptString,
  decryptStringAsync,
} from '../../services/crypto/encrypt.utils';
import {
  bytesToHex,
  hexToBytes,
  pbkdf2Sha256Async,
  pbkdf2Sha256Sync,
} from '../../services/crypto/pbkdf2Fast';

describe('encrypt.utils', () => {
  // === Happy Path ===
  describe('encryptString', () => {
    it('should encrypt a plaintext string with a valid key', () => {
      const result = encryptString('my-secret-data', 'my-password-123');
      expect(result).toBeDefined();
      expect(typeof result).toBe('string');
      expect(result).not.toBe('my-secret-data'); // Must not be plaintext
      expect(result.startsWith('v3:')).toBe(true);
    });

    it('should produce different ciphertext for different plaintexts', () => {
      const r1 = encryptString('data-1', 'password');
      const r2 = encryptString('data-2', 'password');
      expect(r1).not.toBe(r2);
    });

    it('should produce different ciphertext for different keys', () => {
      const r1 = encryptString('same-data', 'key-1');
      const r2 = encryptString('same-data', 'key-2');
      expect(r1).not.toBe(r2);
    });
  });

  // === Decrypt ===
  describe('decryptString', () => {
    it('should decrypt ciphertext back to original plaintext', () => {
      const encrypted = encryptString('hello-world', 'test-key');
      const decrypted = decryptString(encrypted, 'test-key');
      expect(decrypted).toBe('hello-world');
    });

    it('should return null/throw for wrong key', () => {
      const encrypted = encryptString('secret', 'correct-key');
      let result: string;
      try {
        result = decryptString(encrypted, 'wrong-key');
      } catch {
        result = 'THROWN';
      }
      expect(result).not.toBe('secret');
    });
  });

  // === Edge Cases ===
  describe('edge cases', () => {
    it('should handle empty string plaintext', () => {
      const encrypted = encryptString('', 'key');
      const decrypted = decryptString(encrypted, 'key');
      expect(decrypted).toBe('');
    });

    it('should handle unicode characters', () => {
      const input = '你好世界 🌍 مرحبا';
      const encrypted = encryptString(input, 'key');
      const decrypted = decryptString(encrypted, 'key');
      expect(decrypted).toBe(input);
    });

    it('should handle very long plaintext (10KB)', () => {
      const longText = 'a'.repeat(10240);
      const encrypted = encryptString(longText, 'key');
      const decrypted = decryptString(encrypted, 'key');
      expect(decrypted).toBe(longText);
    });

    it('should handle special characters in key', () => {
      const encrypted = encryptString('data', '!@#$%^&*()_+-=[]{}|;:,.<>?');
      const decrypted = decryptString(encrypted, '!@#$%^&*()_+-=[]{}|;:,.<>?');
      expect(decrypted).toBe('data');
    });
  });

  // === Error Cases ===
  describe('error cases', () => {
    it('should throw/reject for null plaintext', () => {
      expect(() => encryptString(null as unknown as string, 'key')).toThrow();
    });

    it('should throw/reject for undefined key', () => {
      expect(() => encryptString('data', undefined as unknown as string)).toThrow();
    });

    it('should throw/reject for corrupted ciphertext', () => {
      expect(() => decryptString('not-valid-ciphertext', 'key')).toThrow();
    });
  });

  describe('encryptJson & decryptToJson', () => {
    it('should encrypt and decrypt JSON without mutating input object', () => {
      const inputObj = {list: ['account1', 'account2']};
      const encrypted = encryptJson(inputObj, 'secret-pass');

      // Assert input was not mutated
      expect((inputObj as {hash?: string}).hash).toBeUndefined();

      const decrypted = decryptToJson(encrypted, 'secret-pass');
      expect(decrypted).toBeDefined();
      expect((decrypted as {list: string[]})?.list).toEqual(['account1', 'account2']);
    });

    it('should cross-decrypt between sync and async V3 JSON/string wrappers', async () => {
      const inputObj = {list: ['pixel-craft', 'kafio-dev-4']};
      const asyncEncrypted = await encryptJsonAsync(inputObj, 'secret-pass');
      expect(asyncEncrypted.startsWith('v3:')).toBe(true);
      expect(decryptToJson(asyncEncrypted, 'secret-pass').list).toEqual([
        'pixel-craft',
        'kafio-dev-4',
      ]);

      const syncEncrypted = encryptString(
        '5KQwrPbwdL6PhXujxW37FSSQZ1JiwsST4cqQzDeyXtP79zkvFD3',
        'pw',
      );
      await expect(decryptStringAsync(syncEncrypted, 'pw')).resolves.toBe(
        '5KQwrPbwdL6PhXujxW37FSSQZ1JiwsST4cqQzDeyXtP79zkvFD3',
      );
      await expect(decryptToJsonAsync(asyncEncrypted, 'wrong-pass')).rejects.toThrow();
    });
  });

  describe('pbkdf2Sha256 RFC 8018 vector parity', () => {
    it('matches Node crypto.pbkdf2Sync bit-for-bit across ASCII, UTF-8, empty, and >64-byte passwords', async () => {
      const salt = hexToBytes('00112233445566778899aabbccddeeff');
      for (const pwd of ['', '12345678', 'päss🔑123!', 'x'.repeat(80)]) {
        const expectedHex = crypto.pbkdf2Sync(pwd, salt, 500, 64, 'sha256').toString('hex');
        const syncHex = bytesToHex(pbkdf2Sha256Sync(pwd, salt, 500, 64));
        const asyncHex = bytesToHex(await pbkdf2Sha256Async(pwd, salt, 500, 64, 150));
        expect(syncHex).toBe(expectedHex);
        expect(asyncHex).toBe(expectedHex);
      }
    });

    it('uses NativeModules.SteemCrypto when available and falls back safely on rejection', async () => {
      const salt = hexToBytes('00112233445566778899aabbccddeeff');
      const expectedHex = crypto.pbkdf2Sync('12345678', salt, 100, 32, 'sha256').toString('hex');
      const nativeModules = NativeModules as Record<string, unknown>;
      const prevModule = nativeModules.SteemCrypto;

      try {
        const mockNative = jest.fn().mockResolvedValue(expectedHex);
        nativeModules.SteemCrypto = {pbkdf2Sha256: mockNative};
        const nativeOut = await pbkdf2Sha256Async('12345678', salt, 100, 32);
        expect(mockNative).toHaveBeenCalledWith(
          '12345678',
          '00112233445566778899aabbccddeeff',
          100,
          32,
        );
        expect(bytesToHex(nativeOut)).toBe(expectedHex);

        // Fall back transparently to JS implementation when native rejects
        nativeModules.SteemCrypto = {
          pbkdf2Sha256: jest.fn().mockRejectedValue(new Error('Native unavailable')),
        };
        const fallbackOut = await pbkdf2Sha256Async('12345678', salt, 100, 32);
        expect(bytesToHex(fallbackOut)).toBe(expectedHex);
      } finally {
        if (prevModule === undefined) {
          delete nativeModules.SteemCrypto;
        } else {
          nativeModules.SteemCrypto = prevModule;
        }
      }
    });
  });
});
