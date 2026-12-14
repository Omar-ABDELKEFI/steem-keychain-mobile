import * as Crypto from 'expo-crypto';
import {Logger} from '@/services/logging';
import {KeychainStorageKeyEnum} from '@/shared/constants/keychainStorageKey.enum';
import {EncryptedStorageService} from '@/services/storage/EncryptedStorageService';
import SecureStoreUtils from '@/services/storage/secureStore.utils';
import {ITERATIONS_V3_VAULT} from '@/services/crypto/encrypt.utils';
import {zeroize, zeroizeDecryptedKeys, withZeroization} from '@/utils/security.utils';

type KeyType = 'posting' | 'active' | 'memo' | 'owner';

/**
 * Service managing the application master key and in-memory decrypted key session cache.
 * Implements strict zeroization on key clearance and cache disposal to minimize memory exposure.
 */
export class MasterKeyService {
  private static masterKey: {value: string} | null = null;
  private static decryptedKeysCache: Record<string, Record<KeyType, {value: string}>> = {};

  // --- Master Key Management ---

  static get(): string | null {
    return this.masterKey ? this.masterKey.value : null;
  }

  static set(key: string): void {
    if (this.masterKey) {
      zeroize(this.masterKey);
    }
    this.masterKey = {value: key};
  }

  static has(): boolean {
    return this.masterKey !== null && this.masterKey.value.length > 0;
  }

  static clear(): void {
    if (this.masterKey) {
      zeroize(this.masterKey);
      this.masterKey = null;
    }
  }

  static async executeWithKey<T>(
    account: string,
    type: KeyType,
    callback: (key: string) => Promise<T>,
  ): Promise<T> {
    const keyHolder = !Reflect.get(this.decryptedKeysCache, account)
      ? undefined
      : Reflect.get(Reflect.get(this.decryptedKeysCache, account), type);
    if (!keyHolder?.value) {
      throw new Error(`Key not found for account ${account} and type ${type}`);
    }
    // Create a temporary copy to pass to withZeroization so the cache isn't wiped
    const tempHolder = {value: keyHolder.value};
    return withZeroization(tempHolder, callback);
  }

  /**
   * Executes an async callback with only the requested key roles for an account.
   * Uses already-decrypted session cache entries in O(1), invoking `resolveMissing`
   * only for uncached roles, and zeroizes all temporary copies in `finally`.
   */
  static async executeWithKeys<T>(
    account: string,
    types: KeyType[],
    callback: (keys: Partial<Record<KeyType, string>>) => Promise<T>,
    resolveMissing?: (type: KeyType) => string | undefined,
  ): Promise<T> {
    if (!this.has()) {
      throw new Error('Wallet is locked. Please unlock first.');
    }

    const holders: {value: string}[] = [];
    const scopedKeys: Partial<Record<KeyType, string>> = {};
    const accountCache = Reflect.get(this.decryptedKeysCache, account);

    for (const type of types) {
      const cached = !accountCache ? undefined : Reflect.get(accountCache, type);
      let resolved: string | undefined = cached?.value;
      if (!resolved && resolveMissing) {
        resolved = resolveMissing(type);
        if (resolved) {
          this.updateKeyInCache(account, type, resolved);
        }
      }
      if (resolved) {
        const holder = {value: resolved};
        holders.push(holder);
        Reflect.set(scopedKeys, type, holder.value);
      }
    }

    try {
      return await callback(scopedKeys);
    } finally {
      for (const holder of holders) {
        zeroize(holder);
      }
      zeroizeDecryptedKeys(scopedKeys);
    }
  }

  static hasKeyInCache(account: string, type: KeyType): boolean {
    const keyHolder = !Reflect.get(this.decryptedKeysCache, account)
      ? undefined
      : Reflect.get(Reflect.get(this.decryptedKeysCache, account), type);
    return Boolean(keyHolder && typeof keyHolder.value === 'string' && keyHolder.value.length > 0);
  }

  static setCache(newCache: Record<string, Record<KeyType, {value: string}>>): void {
    this.clearCache();
    for (const acc in newCache) {
      const accountKeys = Reflect.get(newCache, acc);
      if (!accountKeys) {
        continue;
      }
      const targetKeys = {} as Record<KeyType, {value: string}>;
      let hasValidKey = false;
      for (const type in accountKeys) {
        const entry = Reflect.get(accountKeys, type as KeyType);
        if (!entry || typeof entry.value !== 'string' || entry.value.length === 0) {
          continue;
        }
        Reflect.set(targetKeys, type as KeyType, {value: entry.value});
        hasValidKey = true;
      }
      if (hasValidKey) {
        Reflect.set(this.decryptedKeysCache, acc, targetKeys);
      }
    }
  }

  static updateKeyInCache(account: string, type: KeyType, key: string): void {
    if (!key) {
      this.removeKeyFromCache(account, type);
      return;
    }
    if (!Reflect.get(this.decryptedKeysCache, account)) {
      Reflect.set(this.decryptedKeysCache, account, {} as Record<KeyType, {value: string}>);
    }
    if (Reflect.get(Reflect.get(this.decryptedKeysCache, account), type)) {
      zeroize(Reflect.get(Reflect.get(this.decryptedKeysCache, account), type));
    }
    Reflect.set(Reflect.get(this.decryptedKeysCache, account), type, {value: key});
  }

  static removeKeyFromCache(account: string, type: KeyType): void {
    if (
      !Reflect.get(this.decryptedKeysCache, account)
        ? undefined
        : Reflect.get(Reflect.get(this.decryptedKeysCache, account), type)
    ) {
      zeroize(Reflect.get(Reflect.get(this.decryptedKeysCache, account), type));
      Reflect.deleteProperty(Reflect.get(this.decryptedKeysCache, account), type);
    }
  }

  static removeAccountFromCache(account: string): void {
    if (Reflect.get(this.decryptedKeysCache, account)) {
      for (const type in Reflect.get(this.decryptedKeysCache, account)) {
        zeroize(Reflect.get(Reflect.get(this.decryptedKeysCache, account), type as KeyType));
      }
      Reflect.deleteProperty(this.decryptedKeysCache, account);
    }
  }

  static clearCache(): void {
    for (const acc in this.decryptedKeysCache) {
      for (const type in Reflect.get(this.decryptedKeysCache, acc)) {
        zeroize(Reflect.get(Reflect.get(this.decryptedKeysCache, acc), type as KeyType));
      }
    }
    this.decryptedKeysCache = {};
  }

  // --- Secure Store & Validation ---

  static async getFromSecureStore(): Promise<string | null> {
    try {
      return await SecureStoreUtils.getFromSecureStore(KeychainStorageKeyEnum.SECURE_MK);
    } catch (e) {
      Logger.error('Failed to get MK from SecureStore', e);
      return null;
    }
  }

  static async saveToSecureStore(key: string, requireAuth = true): Promise<void> {
    if (!key) {
      throw new Error('Master key cannot be empty');
    }
    if (key.length < 8) {
      throw new Error('Master key too short');
    }
    try {
      await SecureStoreUtils.saveOnSecureStore(
        KeychainStorageKeyEnum.SECURE_MK,
        key,
        'encryption.save',
        requireAuth,
      );
    } catch (e) {
      Logger.error('Failed to save MK to SecureStore', e);
      throw e;
    }
  }

  static async removeFromSecureStore(): Promise<void> {
    try {
      await SecureStoreUtils.deleteFromSecureStore(KeychainStorageKeyEnum.SECURE_MK);
    } catch (e) {
      Logger.error('Failed to remove MK from SecureStore', e);
      throw e;
    }
  }

  static async saveHash(key: string): Promise<void> {
    if (!key) {
      throw new Error('Master key cannot be empty');
    }
    try {
      const hash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, key);
      await EncryptedStorageService.save(
        KeychainStorageKeyEnum.MK_HASH,
        {list: [hash]},
        {value: key},
        ITERATIONS_V3_VAULT,
      );
    } catch (error) {
      Logger.error('Failed to save MK hash', error);
      throw error;
    }
  }

  static async removeHash(): Promise<void> {
    try {
      await EncryptedStorageService.remove(KeychainStorageKeyEnum.MK_HASH);
      await EncryptedStorageService.remove(KeychainStorageKeyEnum.ACCOUNTS);
    } catch (error) {
      Logger.error('Failed to remove MK hash', error);
      throw error;
    }
  }

  static async verify(key: string): Promise<boolean> {
    if (!key) {
      return false;
    }
    try {
      const expectedHash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, key);
      const hasPrimaryVault = await EncryptedStorageService.has(KeychainStorageKeyEnum.MK_HASH);
      if (hasPrimaryVault) {
        const data = await EncryptedStorageService.get<{list: unknown[]}>(
          KeychainStorageKeyEnum.MK_HASH,
          {value: key},
        );
        if (!data || !Array.isArray(data.list)) {
          return false;
        }
        return data.list.length === 0 || data.list.at(0) === expectedHash;
      }

      // Legacy fallback: migrate old ACCOUNTS hash slot to hardened MK_HASH vault
      const legacyData = await EncryptedStorageService.get<{list: unknown[]}>(
        KeychainStorageKeyEnum.ACCOUNTS,
        {value: key},
      );
      if (
        legacyData &&
        Array.isArray(legacyData.list) &&
        (legacyData.list.length === 0 || legacyData.list.at(0) === expectedHash)
      ) {
        await this.saveHash(key);
        try {
          await EncryptedStorageService.remove(KeychainStorageKeyEnum.ACCOUNTS);
        } catch (cleanupError) {
          Logger.warn('Failed to clean up legacy MK hash slot after migration', {
            error: cleanupError instanceof Error ? cleanupError.message : String(cleanupError),
          });
        }
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  // --- Session Management ---

  static lock(): void {
    this.clear();
    this.clearCache();
  }
}
