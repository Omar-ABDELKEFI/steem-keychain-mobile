import AsyncStorage from '@react-native-async-storage/async-storage';
import {KeychainStorageKeyEnum} from '@/shared/constants/keychainStorageKey.enum';
import {decryptToJsonAsync, encryptJsonAsync} from '@/services/crypto/encrypt.utils';
import {Logger} from '@/services/logging';
import {zeroize} from '@/utils/security.utils';

/**
 * Storage service providing AES-encrypted persistence backed by AsyncStorage.
 * Used for storing encrypted accounts, tokens, and sensitive wallet states at rest.
 */
export class EncryptedStorageService {
  /**
   * Retrieves and decrypts data from encrypted storage using the session password container.
   *
   * @param key - The storage key identifier
   * @param password - Ephemeral password container object (zeroized upon completion)
   * @returns The decrypted and parsed data, or null if key does not exist or decryption fails
   */
  static async get<T>(key: KeychainStorageKeyEnum, password: {value: string}): Promise<T | null> {
    const value = await AsyncStorage.getItem(key);
    if (!value) {
      zeroize(password);
      return null;
    }

    try {
      return (await decryptToJsonAsync(value, password.value)) as T;
    } catch (error) {
      Logger.error('Failed to decrypt from encrypted storage', error);
      return null;
    } finally {
      zeroize(password);
    }
  }

  /**
   * Encrypts and saves data to encrypted storage using the session password container.
   *
   * @param key - The storage key identifier
   * @param value - The JSON payload and integrity hash to encrypt and persist
   * @param password - Ephemeral password container object (zeroized upon completion)
   */
  static async save(
    key: KeychainStorageKeyEnum,
    value: {list: unknown[]; hash?: string},
    password: {value: string},
    iterations?: number,
  ): Promise<void> {
    try {
      const encryptedValue = await encryptJsonAsync(value, password.value, iterations);
      await AsyncStorage.setItem(key, encryptedValue);
    } finally {
      zeroize(password);
    }
  }

  /**
   * Removes an item from encrypted storage.
   *
   * @param key - The storage key identifier to delete
   */
  static async remove(key: KeychainStorageKeyEnum): Promise<void> {
    await AsyncStorage.removeItem(key);
  }

  /**
   * Clears all persisted storage entries.
   */
  static async clearAll(): Promise<void> {
    await AsyncStorage.clear();
  }

  /**
   * Checks if an item exists in storage under the given key.
   *
   * @param key - The storage key identifier
   * @returns True if entry exists, false otherwise
   */
  static async has(key: KeychainStorageKeyEnum): Promise<boolean> {
    const value = await AsyncStorage.getItem(key);
    return value !== null;
  }

  /**
   * Retrieves all storage key identifiers currently present in AsyncStorage.
   *
   * @returns Array of storage keys
   */
  static async getAllKeys(): Promise<readonly string[]> {
    return await AsyncStorage.getAllKeys();
  }
}
