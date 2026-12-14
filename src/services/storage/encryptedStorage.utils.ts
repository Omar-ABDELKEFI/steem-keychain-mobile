/**
 * Encrypted Storage Utility Facade
 *
 * Convenience facade over {@link EncryptedStorageService} providing functional access
 * to encrypted wallet payloads, account credentials, and state storage at rest.
 */

import {KeychainStorageKeyEnum} from '@/shared/constants/keychainStorageKey.enum';
import {EncryptedStorageService} from './EncryptedStorageService';

export const EncryptedStorageUtils = {
  getFromEncryptedStorage: (key: KeychainStorageKeyEnum, password: string) =>
    EncryptedStorageService.get(key, {value: password}),
  saveOnEncryptedStorage: (
    key: KeychainStorageKeyEnum,
    value: {list: unknown[]; hash?: string},
    password: string,
  ) => EncryptedStorageService.save(key, value, {value: password}),
  removeFromEncryptedStorage: (key: KeychainStorageKeyEnum) => EncryptedStorageService.remove(key),
  clearEncryptedStorage: () => EncryptedStorageService.clearAll(),
  hasEncryptedStorageValue: (key: KeychainStorageKeyEnum) => EncryptedStorageService.has(key),
  getAllKeys: () => EncryptedStorageService.getAllKeys(),
};
