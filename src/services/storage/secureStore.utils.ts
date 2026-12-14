/**
 * Steem Keychain Mobile - Secure Store Utilities
 *
 * Biometric-protected secure storage using expo-secure-store.
 * Used for storing master key and other sensitive data that
 * requires biometric authentication to access.
 */

import * as SecureStore from 'expo-secure-store';
import {translate} from '@/utils/localize';

/**
 * Saves data to secure store with biometric protection.
 *
 * @param radix - Storage key identifier
 * @param value - String value to store
 * @param title - Localization key for authentication prompt
 * @param requireAuth - Whether to require biometric authentication (default: false for initial setup)
 */
const saveOnSecureStore = async (
  radix: string,
  value: string,
  title: string,
  requireAuth = false,
): Promise<void> => {
  await SecureStore.setItemAsync(radix, value, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED,
    keychainService: radix,
    requireAuthentication: requireAuth,
    ...(requireAuth && {authenticationPrompt: translate(title)}),
  });
};

/**
 * Retrieves data from secure store (triggers biometric prompt).
 *
 * @param radix - Storage key identifier
 * @returns Stored value or null if not found
 */
const getFromSecureStore = async (radix: string): Promise<string | null> => {
  return await SecureStore.getItemAsync(radix, {
    keychainService: radix,
    authenticationPrompt: translate('encryption.retrieve'),
    requireAuthentication: true,
    keychainAccessible: SecureStore.WHEN_UNLOCKED,
  });
};

/**
 * Deletes a single item from secure store.
 *
 * @param radix - Storage key identifier
 */
const deleteFromSecureStore = async (radix: string): Promise<void> => {
  await SecureStore.deleteItemAsync(radix, {
    keychainService: radix,
  });
};

/**
 * Clears all chunks of a chunked secure store entry.
 * Used when data was split into multiple chunks due to size limits.
 *
 * @param radix - Base storage key identifier
 */
const clearSecureStore = async (radix: string): Promise<void> => {
  const lengthStr = await SecureStore.getItemAsync(`${radix}_length`, {
    keychainService: radix,
  });
  const length = parseInt(lengthStr || '0');

  let i = 0;
  while (i < length) {
    await SecureStore.deleteItemAsync(`${radix}_${String(i)}`, {
      keychainService: radix,
    });
    i++;
  }

  await SecureStore.deleteItemAsync(`${radix}_length`, {
    keychainService: radix,
  });
};

/**
 * Checks if a value exists in secure store without retrieving it.
 *
 * @param radix - Storage key identifier
 * @returns True if value exists
 */
const hasSecureStoreValue = async (radix: string): Promise<boolean> => {
  try {
    // Try to check without requiring authentication
    const value = await SecureStore.getItemAsync(radix, {
      keychainService: radix,
      requireAuthentication: false,
    });
    return value !== null;
  } catch (error: unknown) {
    let rawError = '';
    if (error instanceof Error) {
      rawError = error.message;
    } else if (typeof error === 'string') {
      rawError = error;
    } else {
      try {
        rawError = JSON.stringify(error) ?? String(error);
      } catch {
        rawError = String(error);
      }
    }
    const errorMsg = rawError.toLowerCase();
    // If native OS rejected unauthenticated access, the item definitely exists
    if (
      errorMsg.includes('authenticate') ||
      errorMsg.includes('interaction') ||
      errorMsg.includes('auth') ||
      errorMsg.includes('locked')
    ) {
      return true;
    }
    return false;
  }
};

/**
 * Utility to chunk an array into smaller arrays of specified size.
 *
 * @param myArray - Array to chunk
 * @param chunkSize - Maximum size of each chunk
 * @returns Array of chunked arrays
 */
const chunkArray = <T>(myArray: T[], chunkSize: number): T[][] => {
  const arrayLength = myArray.length;
  const tempArray: T[][] = [];

  for (let index = 0; index < arrayLength; index += chunkSize) {
    const myChunk = myArray.slice(index, index + chunkSize);
    tempArray.push(myChunk);
  }

  return tempArray;
};

const SecureStoreUtils = {
  saveOnSecureStore,
  getFromSecureStore,
  deleteFromSecureStore,
  clearSecureStore,
  hasSecureStoreValue,
  chunkArray,
};

export default SecureStoreUtils;
