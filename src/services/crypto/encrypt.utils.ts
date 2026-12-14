/**
 * Steem Keychain Mobile - Encryption Utilities
 *
 * Versioned encryption utilities using AES-256-CBC + HMAC-SHA256 (Encrypt-then-MAC)
 * with PBKDF2-SHA256 key derivation for new V3 ciphertexts.
 *
 * Version headers:
 * - "v3:" = PBKDF2-SHA256 (explicit iteration cost header) + AES-256-CBC + HMAC-SHA256 Encrypt-then-MAC
 * - "v2:" = Legacy V2 (PBKDF2-SHA256 100 iterations, unauthenticated CBC — read-only for migration)
 * - Unversioned = Legacy V1 (low iterations, SHA256/SHA1 fallback — read-only for migration)
 */

import CryptoJS from 'crypto-es';
import {Logger} from '@/services/logging';
import {Platform} from 'react-native';
import {
  bytesToHex,
  hexToBytes,
  pbkdf2Sha256Async,
  pbkdf2Sha256Sync,
} from '@/services/crypto/pbkdf2Fast';

// ---------------------------------------------------------------------------
// Encryption version & iteration constants
// ---------------------------------------------------------------------------

/**
 * Current encryption envelope prefix (Encrypt-then-MAC + strong PBKDF2 cost).
 */
export const ENCRYPTION_VERSION_V3 = 'v3:';

/**
 * Legacy V2 prefix kept read-only for transparent unlock migration.
 */
const ENCRYPTION_VERSION_V2 = 'v2:';

/** Strong PBKDF2-SHA256 iteration counts for new V3 encryptions */
export const ITERATIONS_V3 = 10000;
export const ITERATIONS_V3_VAULT = 60000;

/** Minimum/maximum accepted V3 iteration bounds to block downgrade or DoS headers */
const MIN_V3_ITERATIONS = 10000;
const MAX_V3_ITERATIONS = 500000;

/** Legacy iteration counts kept ONLY for decrypting old data during migration */
const ITERATIONS_V2_LEGACY = 100;
const ITERATIONS_SHA1_LEGACY = 100;
const ITERATIONS_SHA256_LEGACY = Platform.OS === 'android' ? 1000 : 5000;

const KEY_SIZE_BITS = 256;

/**
 * Hash algorithm options for PBKDF2
 */
enum Hasher {
  SHA256 = 'sha256',
  SHA1 = 'sha1',
}

/**
 * Interface for encrypted JSON with integrity hash
 */
export interface EncryptionJson {
  hash?: string;
  list: unknown[];
}

const zeroizeWordArray = (wordArray?: {words?: number[]} | null): void => {
  if (wordArray?.words) {
    for (let i = 0; i < wordArray.words.length; i++) {
      Reflect.set(wordArray.words, i, 0);
    }
  }
};

/**
 * Generates cryptographically secure random bytes using globalThis.crypto.getRandomValues.
 * Fails closed instead of allowing insecure PRNG fallbacks.
 */
type WordArrayType = ReturnType<typeof CryptoJS.enc.Hex.parse>;

const getRandomBytes = (byteCount: number): Uint8Array => {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('Cryptographically secure random number generator unavailable');
  }
  const bytes = new Uint8Array(byteCount);
  cryptoObj.getRandomValues(bytes);
  return bytes;
};

const bytesToWordArray = (bytes: Uint8Array, offset = 0, length = bytes.length): WordArrayType => {
  const words: number[] = [];
  for (let i = 0; i < length; i += 4) {
    const b0 = bytes.at(offset + i) ?? 0;
    const b1 = i + 1 < length ? (bytes.at(offset + i + 1) ?? 0) : 0;
    const b2 = i + 2 < length ? (bytes.at(offset + i + 2) ?? 0) : 0;
    const b3 = i + 3 < length ? (bytes.at(offset + i + 3) ?? 0) : 0;
    words.push((b0 << 24) | (b1 << 16) | (b2 << 8) | b3);
  }
  return CryptoJS.lib.WordArray.create(words, length);
};

const buildV3MacKeyAndEncKey = (
  derivedBytes: Uint8Array,
): {encKey: WordArrayType; macKey: WordArrayType; cleanup: () => void} => {
  const encKey = bytesToWordArray(derivedBytes, 0, 32);
  const macKey = bytesToWordArray(derivedBytes, 32, 32);
  derivedBytes.fill(0);
  return {
    encKey,
    macKey,
    cleanup: () => {
      zeroizeWordArray(encKey);
      zeroizeWordArray(macKey);
    },
  };
};

const constantTimeHexEqual = (a: string, b: string): boolean => {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
};

/**
 * Returns true if the string matches a known encrypted payload envelope
 * (V3, V2, or legacy unversioned salt+iv+ciphertext), and never a raw WIF.
 */
export const isEncryptedPayload = (value: unknown): value is string => {
  if (typeof value !== 'string' || value.length < 65) {
    return false;
  }
  if (value.startsWith(ENCRYPTION_VERSION_V3)) {
    return /^v3:[0-9a-f]{136}[A-Za-z0-9+/=]+$/.test(value);
  }
  if (value.startsWith(ENCRYPTION_VERSION_V2)) {
    return /^v2:[0-9a-f]{64}[A-Za-z0-9+/=]+$/.test(value);
  }
  return /^[0-9a-f]{64}[A-Za-z0-9+/=]+$/.test(value);
};

/**
 * Returns true when an existing encrypted payload uses a legacy format and should be
 * transparently re-encrypted to V3 after valid unlock.
 */
export const needsEncryptionUpgrade = (value: unknown): boolean => {
  return typeof value === 'string' && value.length > 0 && !value.startsWith(ENCRYPTION_VERSION_V3);
};

/**
 * Encrypts a JSON object with integrity verification using V3 Encrypt-then-MAC.
 *
 * @param json - Object containing a 'list' property to encrypt
 * @param pwd - Master password for encryption
 * @param iterations - Optional PBKDF2 iteration cost (defaults to ITERATIONS_V3)
 * @returns Encrypted string prefixed with "v3:"
 */
export const encryptJson = (
  json: EncryptionJson,
  pwd: string,
  iterations: number = ITERATIONS_V3,
): string => {
  if (pwd === null || pwd === undefined) {
    throw new Error('Password cannot be null');
  }
  const hash = CryptoJS.SHA256(JSON.stringify(json.list)).toString();
  const payloadWithHash = {...json, hash};
  return encryptV3(JSON.stringify(payloadWithHash), pwd, iterations);
};

/**
 * Non-blocking async variant of encryptJson using native or chunked PBKDF2-SHA256.
 */
export const encryptJsonAsync = async (
  json: EncryptionJson,
  pwd: string,
  iterations: number = ITERATIONS_V3,
): Promise<string> => {
  if (pwd === null || pwd === undefined) {
    throw new Error('Password cannot be null');
  }
  const hash = CryptoJS.SHA256(JSON.stringify(json.list)).toString();
  const payloadWithHash = {...json, hash};
  return encryptV3Async(JSON.stringify(payloadWithHash), pwd, iterations);
};

/**
 * Verifies integrity hash — supports both SHA-256 (v2/v3) and MD5 (legacy).
 */
const verifyIntegrity = (decrypted: EncryptionJson): boolean => {
  if (!decrypted || typeof decrypted !== 'object') {
    return false;
  }
  if (!decrypted.hash || !Array.isArray(decrypted.list)) {
    return false;
  }

  // Try SHA-256 first
  const sha256Hash = CryptoJS.SHA256(JSON.stringify(decrypted.list)).toString();
  if (decrypted.hash === sha256Hash) {
    return true;
  }

  // Fallback: legacy MD5 integrity (32 hex chars)
  if (decrypted.hash.length === 32) {
    try {
      const md5Hash = CryptoJS.MD5(JSON.stringify(decrypted.list)).toString();
      return decrypted.hash === md5Hash;
    } catch {
      return false;
    }
  }

  return false;
};

/**
 * Shared JSON envelope integrity check and parsing for decrypted JSON payloads.
 */
const parseAndVerifyJsonPayload = (decryptedString: string): EncryptionJson => {
  const decrypted = JSON.parse(decryptedString) as EncryptionJson;
  if (!verifyIntegrity(decrypted)) {
    throw new Error('Integrity check failed');
  }
  return decrypted;
};

/**
 * Decrypts an encrypted string to JSON and verifies integrity.
 * Fails closed (throws Error) on invalid password, MAC mismatch, or integrity failure.
 *
 * @param msg - Encrypted message string (may include version prefix)
 * @param pwd - Master password for decryption
 * @returns Decrypted JSON object
 * @throws Error if decryption or integrity verification fails
 */
export const decryptToJson = (msg: string, pwd: string): EncryptionJson => {
  if (!msg || typeof msg !== 'string') {
    throw new Error('Invalid encrypted JSON payload');
  }

  if (msg.startsWith(ENCRYPTION_VERSION_V3)) {
    try {
      return parseAndVerifyJsonPayload(decryptV3(msg, pwd));
    } catch (e) {
      if (__DEV__) {
        Logger.error('V3 decryption error', e);
      }
      throw new Error('Unable to decrypt', {cause: e});
    }
  }

  // Determine legacy V2 vs V1
  const isV2 = msg.startsWith(ENCRYPTION_VERSION_V2);
  const payload = isV2 ? msg.slice(ENCRYPTION_VERSION_V2.length) : msg;

  // V2: 100-iteration SHA-256 only
  if (isV2) {
    try {
      const decrypted = decryptLegacy(payload, pwd, Hasher.SHA256, true);
      if (decrypted.sigBytes < 0) {
        throw new Error('Invalid decrypted padding');
      }
      return parseAndVerifyJsonPayload(decrypted.toString(CryptoJS.enc.Utf8));
    } catch (e) {
      if (__DEV__) {
        Logger.error('V2 decryption error', e);
      }
      throw new Error('Unable to decrypt', {cause: e});
    }
  }

  // Legacy V1: try SHA-256 (legacy iterations) → then SHA-1 fallback
  try {
    const decrypted = decryptLegacy(payload, pwd, Hasher.SHA256, false);
    if (decrypted.sigBytes < 0) {
      throw new Error('Invalid decrypted padding');
    }
    return parseAndVerifyJsonPayload(decrypted.toString(CryptoJS.enc.Utf8));
  } catch {
    // Fallback to SHA1 for very old data
    try {
      const decrypted = decryptLegacy(payload, pwd, Hasher.SHA1, false);
      if (decrypted.sigBytes < 0) {
        throw new Error('Invalid decrypted padding');
      }
      return parseAndVerifyJsonPayload(decrypted.toString(CryptoJS.enc.Utf8));
    } catch (e) {
      if (__DEV__) {
        Logger.error('Legacy decryption error', e);
      }
      throw new Error('Unable to decrypt', {cause: e});
    }
  }
};

/**
 * Non-blocking async variant of decryptToJson using native or chunked PBKDF2-SHA256.
 */
export const decryptToJsonAsync = async (msg: string, pwd: string): Promise<EncryptionJson> => {
  if (!msg || typeof msg !== 'string') {
    throw new Error('Invalid encrypted JSON payload');
  }

  if (msg.startsWith(ENCRYPTION_VERSION_V3)) {
    try {
      const decryptedString = await decryptV3Async(msg, pwd);
      return parseAndVerifyJsonPayload(decryptedString);
    } catch (e) {
      if (__DEV__) {
        Logger.error('V3 async decryption error', e);
      }
      throw new Error('Unable to decrypt', {cause: e});
    }
  }

  return decryptToJson(msg, pwd);
};

interface ParsedV3Envelope {
  iterHex: string;
  saltHex: string;
  ivHex: string;
  hmacHex: string;
  ciphertext: string;
  iterations: number;
}

const parseV3Envelope = (transitMessage: string): ParsedV3Envelope => {
  const body = transitMessage.slice(ENCRYPTION_VERSION_V3.length);
  // 8 (iter) + 32 (salt) + 32 (iv) + 64 (hmac) + at least 1 char ciphertext
  if (body.length < 137) {
    throw new Error('Invalid encrypted data: input too short');
  }

  const iterHex = body.substring(0, 8);
  const saltHex = body.substring(8, 40);
  const ivHex = body.substring(40, 72);
  const hmacHex = body.substring(72, 136);
  const ciphertext = body.substring(136);

  if (
    !/^[0-9a-f]{8}$/.test(iterHex) ||
    !/^[0-9a-f]{32}$/.test(saltHex) ||
    !/^[0-9a-f]{32}$/.test(ivHex) ||
    !/^[0-9a-f]{64}$/.test(hmacHex)
  ) {
    throw new Error('Invalid encrypted data header');
  }

  const iterations = parseInt(iterHex, 16);
  if (isNaN(iterations) || iterations < MIN_V3_ITERATIONS || iterations > MAX_V3_ITERATIONS) {
    throw new Error('Invalid encrypted key derivation parameters');
  }

  return {iterHex, saltHex, ivHex, hmacHex, ciphertext, iterations};
};

const finishEncryptV3 = (
  msg: string,
  iterHex: string,
  saltBytes: Uint8Array,
  ivBytes: Uint8Array,
  derivedBytes: Uint8Array,
): string => {
  const iv = bytesToWordArray(ivBytes, 0, ivBytes.length);
  const {encKey, macKey, cleanup} = buildV3MacKeyAndEncKey(derivedBytes);
  try {
    const encrypted = CryptoJS.AES.encrypt(msg, encKey, {
      iv,
      padding: CryptoJS.pad.Pkcs7,
      mode: CryptoJS.mode.CBC,
    });
    const saltHex = bytesToHex(saltBytes);
    const ivHex = bytesToHex(ivBytes);
    const ciphertext = encrypted.toString();
    const macInput = `${ENCRYPTION_VERSION_V3}${iterHex}${saltHex}${ivHex}${ciphertext}`;
    const hmacHex = CryptoJS.HmacSHA256(macInput, macKey).toString(CryptoJS.enc.Hex);
    return `${ENCRYPTION_VERSION_V3}${iterHex}${saltHex}${ivHex}${hmacHex}${ciphertext}`;
  } finally {
    saltBytes.fill(0);
    ivBytes.fill(0);
    zeroizeWordArray(iv);
    cleanup();
  }
};

const finishDecryptV3 = (envelope: ParsedV3Envelope, derivedBytes: Uint8Array): string => {
  const {iterHex, saltHex, ivHex, hmacHex, ciphertext} = envelope;
  const iv = CryptoJS.enc.Hex.parse(ivHex);
  const {encKey, macKey, cleanup} = buildV3MacKeyAndEncKey(derivedBytes);
  try {
    const macInput = `${ENCRYPTION_VERSION_V3}${iterHex}${saltHex}${ivHex}${ciphertext}`;
    const expectedMac = CryptoJS.HmacSHA256(macInput, macKey).toString(CryptoJS.enc.Hex);

    if (!constantTimeHexEqual(hmacHex, expectedMac)) {
      throw new Error('Decryption failed: authentication failed');
    }

    const decrypted = CryptoJS.AES.decrypt(ciphertext, encKey, {
      iv,
      padding: CryptoJS.pad.Pkcs7,
      mode: CryptoJS.mode.CBC,
    });
    if (decrypted.sigBytes < 0) {
      throw new Error('Decryption failed: invalid padding');
    }
    return decrypted.toString(CryptoJS.enc.Utf8);
  } finally {
    zeroizeWordArray(iv);
    cleanup();
  }
};

/**
 * Encrypts a message string using V3 AES-256-CBC + HMAC-SHA256 (Encrypt-then-MAC).
 *
 * Format: "v3:" + iter(8 hex) + salt(32 hex) + iv(32 hex) + hmac(64 hex) + ciphertext(base64)
 */
const encryptV3 = (msg: string, pass: string, iterations: number = ITERATIONS_V3): string => {
  const safeIterations = Math.min(
    MAX_V3_ITERATIONS,
    Math.max(MIN_V3_ITERATIONS, Math.floor(iterations)),
  );
  const iterHex = safeIterations.toString(16).padStart(8, '0');
  const saltBytes = getRandomBytes(16);
  const ivBytes = getRandomBytes(16);

  // Derive 512 bits: first 256 bits for AES-256 encryption, next 256 bits for HMAC-SHA256
  const derivedBytes = pbkdf2Sha256Sync(pass, saltBytes, safeIterations, (KEY_SIZE_BITS * 2) / 8);
  return finishEncryptV3(msg, iterHex, saltBytes, ivBytes, derivedBytes);
};

const encryptV3Async = async (
  msg: string,
  pass: string,
  iterations: number = ITERATIONS_V3,
): Promise<string> => {
  const safeIterations = Math.min(
    MAX_V3_ITERATIONS,
    Math.max(MIN_V3_ITERATIONS, Math.floor(iterations)),
  );
  const iterHex = safeIterations.toString(16).padStart(8, '0');
  const saltBytes = getRandomBytes(16);
  const ivBytes = getRandomBytes(16);

  const derivedBytes = await pbkdf2Sha256Async(
    pass,
    saltBytes,
    safeIterations,
    (KEY_SIZE_BITS * 2) / 8,
  );
  return finishEncryptV3(msg, iterHex, saltBytes, ivBytes, derivedBytes);
};

/**
 * Verifies HMAC-SHA256 tag in constant time before decrypting a V3 payload.
 */
const decryptV3 = (transitMessage: string, pass: string): string => {
  const envelope = parseV3Envelope(transitMessage);
  const saltBytes = hexToBytes(envelope.saltHex);
  const derivedBytes = pbkdf2Sha256Sync(
    pass,
    saltBytes,
    envelope.iterations,
    (KEY_SIZE_BITS * 2) / 8,
  );
  return finishDecryptV3(envelope, derivedBytes);
};

const decryptV3Async = async (transitMessage: string, pass: string): Promise<string> => {
  const envelope = parseV3Envelope(transitMessage);
  const saltBytes = hexToBytes(envelope.saltHex);
  const derivedBytes = await pbkdf2Sha256Async(
    pass,
    saltBytes,
    envelope.iterations,
    (KEY_SIZE_BITS * 2) / 8,
  );
  return finishDecryptV3(envelope, derivedBytes);
};

/**
 * Decrypts legacy V1/V2 AES-256-CBC encrypted messages (read-only migration path).
 */
const decryptLegacy = (
  transitMessage: string,
  pass: string,
  hasher: Hasher = Hasher.SHA256,
  isV2 = false,
): ReturnType<typeof CryptoJS.AES.decrypt> => {
  // Input validation: salt(32) + iv(32) + at least 1 char of ciphertext
  if (!transitMessage || transitMessage.length < 65) {
    throw new Error('Invalid encrypted data: input too short');
  }

  // Extract salt (first 32 hex chars = 16 bytes)
  const saltHex = transitMessage.substring(0, 32);

  // Extract IV (next 32 hex chars = 16 bytes)
  const iv = CryptoJS.enc.Hex.parse(transitMessage.substring(32, 64));

  // Extract ciphertext (remaining string)
  const encrypted = transitMessage.substring(64);

  const iterations = isV2
    ? ITERATIONS_V2_LEGACY
    : hasher === Hasher.SHA256
      ? ITERATIONS_SHA256_LEGACY
      : ITERATIONS_SHA1_LEGACY;

  const key =
    hasher === Hasher.SHA256
      ? (() => {
          const derivedBytes = pbkdf2Sha256Sync(
            pass,
            hexToBytes(saltHex),
            iterations,
            KEY_SIZE_BITS / 8,
          );
          const wordKey = bytesToWordArray(derivedBytes, 0, derivedBytes.length);
          derivedBytes.fill(0);
          return wordKey;
        })()
      : CryptoJS.PBKDF2(pass, CryptoJS.enc.Hex.parse(saltHex), {
          keySize: KEY_SIZE_BITS / 32,
          iterations,
          hasher: CryptoJS.algo.SHA1,
        });

  // Decrypt using AES-256-CBC
  try {
    return CryptoJS.AES.decrypt(encrypted, key, {
      iv: iv,
      padding: CryptoJS.pad.Pkcs7,
      mode: CryptoJS.mode.CBC,
    });
  } finally {
    zeroizeWordArray(key);
  }
};

/**
 * Simple string encryption (without JSON wrapper).
 * Always uses V3 Encrypt-then-MAC with PBKDF2-SHA256. Adds "v3:" version prefix.
 */
export const encryptString = (msg: string, pass: string): string => {
  if (msg === null || msg === undefined) {
    throw new Error('Plaintext cannot be null');
  }
  if (pass === null || pass === undefined) {
    throw new Error('Password cannot be null');
  }
  return encryptV3(msg, pass, ITERATIONS_V3);
};

/**
 * Non-blocking async string decryption (uses native/chunked PBKDF2 for V3).
 */
export const decryptStringAsync = async (msg: string, pass: string): Promise<string> => {
  if (!msg || typeof msg !== 'string') {
    throw new Error('Invalid encrypted data');
  }
  if (msg.startsWith(ENCRYPTION_VERSION_V3)) {
    return decryptV3Async(msg, pass);
  }
  return decryptString(msg, pass);
};

/**
 * Simple string decryption (without JSON wrapper).
 * Handles V3 (authenticated), legacy V2, and legacy V1 ciphertexts.
 * Throws cleanly on wrong key or corrupted data (never returns empty garbage silently).
 */
export const decryptString = (msg: string, pass: string): string => {
  if (!msg || typeof msg !== 'string') {
    throw new Error('Invalid encrypted data');
  }

  if (msg.startsWith(ENCRYPTION_VERSION_V3)) {
    return decryptV3(msg, pass);
  }

  const isV2 = msg.startsWith(ENCRYPTION_VERSION_V2);
  const payload = isV2 ? msg.slice(ENCRYPTION_VERSION_V2.length) : msg;

  if (isV2) {
    try {
      const decrypted = decryptLegacy(payload, pass, Hasher.SHA256, true);
      if (decrypted.sigBytes < 0) {
        throw new Error('Decryption failed (wrong key?)');
      }
      const result = decrypted.toString(CryptoJS.enc.Utf8);
      if (!result && decrypted.sigBytes > 0) {
        throw new Error('Decryption failed (wrong key?)');
      }
      return result;
    } catch {
      throw new Error('Decryption failed (wrong key?)');
    }
  }

  // Legacy V1: try SHA-256 first, then SHA-1 fallback
  try {
    const decrypted = decryptLegacy(payload, pass, Hasher.SHA256, false);
    if (decrypted.sigBytes >= 0) {
      const result = decrypted.toString(CryptoJS.enc.Utf8);
      if (result && result.length > 0) {
        return result;
      }
    }
  } catch {
    // Fall through to SHA-1
  }

  try {
    const decryptedFallback = decryptLegacy(payload, pass, Hasher.SHA1, false);
    if (decryptedFallback.sigBytes < 0) {
      throw new Error('Decryption failed');
    }
    const resultFallback = decryptedFallback.toString(CryptoJS.enc.Utf8);
    if (!resultFallback && decryptedFallback.sigBytes > 0) {
      throw new Error('Decryption failed');
    }
    return resultFallback;
  } catch {
    throw new Error('Decryption failed');
  }
};
