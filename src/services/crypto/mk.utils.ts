/**
 * Master Key & Session Utility Facade
 *
 * High-level functional exports delegating to {@link MasterKeyService}.
 * Provides convenient helpers for master key lifecycle management,
 * secure enclave hardware persistence, and scoped key execution with automatic zeroization.
 */

import {MasterKeyService} from './MasterKeyService';

type KeyType = 'posting' | 'active' | 'memo' | 'owner';

/** Retrieves the current in-memory master key value, or null if locked. */
export const getMk = () => MasterKeyService.get();
/** Retrieves the current in-memory master key value, or null if locked. */
export const getMasterKey = () => MasterKeyService.get();
/** Sets the in-memory master key value for the active session. */
export const setMasterKey = (key: string) => {
  MasterKeyService.set(key);
};
/** Checks if a master key is currently loaded in memory. */
export const hasMk = () => MasterKeyService.has();
/** Clears and zeroizes the active master key from memory. */
export const clearMasterKey = () => {
  MasterKeyService.clear();
};
/** Clears and zeroizes the active master key from memory. */
export const clearMk = () => {
  MasterKeyService.clear();
};

export const hasDecryptedKey = (account: string, type: KeyType) =>
  MasterKeyService.hasKeyInCache(account, type);
export const executeWithKey = <T>(
  account: string,
  type: KeyType,
  callback: (key: string) => Promise<T>,
) => MasterKeyService.executeWithKey(account, type, callback);
export const executeWithKeys = <T>(
  account: string,
  types: KeyType[],
  callback: (keys: Partial<Record<KeyType, string>>) => Promise<T>,
  resolveMissing?: (type: KeyType) => string | undefined,
) => MasterKeyService.executeWithKeys(account, types, callback, resolveMissing);

export const setDecryptedKeysCache = (cache: Record<string, Record<KeyType, {value: string}>>) => {
  MasterKeyService.setCache(cache);
};
export const updateDecryptedKey = (account: string, type: KeyType, key: string) => {
  MasterKeyService.updateKeyInCache(account, type, key);
};
export const removeDecryptedKey = (account: string, type: KeyType) => {
  MasterKeyService.removeKeyFromCache(account, type);
};
export const removeAccountFromCache = (account: string) => {
  MasterKeyService.removeAccountFromCache(account);
};
export const clearDecryptedKeysCache = () => {
  MasterKeyService.clearCache();
};

export const getMkFromSecureStore = () => MasterKeyService.getFromSecureStore();
export const saveMkToSecureStore = (key: string) => MasterKeyService.saveToSecureStore(key);
export const removeMkFromSecureStore = () => MasterKeyService.removeFromSecureStore();

export const saveMasterKeyHash = (key: string) => MasterKeyService.saveHash(key);
export const removeMasterKeyHash = () => MasterKeyService.removeHash();
export const verifyMasterKey = (key: string) => MasterKeyService.verify(key);

export const lockWallet = () => {
  MasterKeyService.lock();
};
