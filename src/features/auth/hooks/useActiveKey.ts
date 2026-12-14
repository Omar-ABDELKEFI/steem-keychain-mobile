/**
 * useActiveKey Hook
 *
 * Centralizes the duplicated key derivation pattern used across
 * governance and transaction screens.
 *
 * Reads from the pre-decrypted keys cache (populated at unlock time)
 * so there is no per-operation re-decryption overhead.
 */

import {useCallback} from 'react';
import {useAppSelector} from '@/shared/hooks/redux';
import {executeWithKey, hasDecryptedKey} from '@/services/crypto/mk.utils';

export type KeyType = 'active' | 'posting' | 'memo' | 'owner';

interface UseActiveKeyReturn {
  /** Executes a callback with the active key */
  withActiveKey: <T>(callback: (key: string) => Promise<T>) => Promise<T>;
  /** Executes a callback with the posting key */
  withPostingKey: <T>(callback: (key: string) => Promise<T>) => Promise<T>;
  /** Executes a callback with a specific key type */
  withKey: <T>(type: KeyType, callback: (key: string) => Promise<T>) => Promise<T>;
  /** Checks if a key exists */
  hasKey: (type: KeyType) => boolean;
}

const KEY_TYPE_LABELS: Record<KeyType, string> = {
  active: 'Active',
  posting: 'Posting',
  memo: 'Memo',
  owner: 'Owner',
};

const useActiveKey = (): UseActiveKeyReturn => {
  const activeAccount = useAppSelector(state => state.activeAccount);

  const hasKey = useCallback(
    (type: KeyType): boolean => {
      if (!activeAccount?.name) {
        return false;
      }
      return hasDecryptedKey(activeAccount.name, type);
    },
    [activeAccount?.name],
  );

  const withKey = useCallback(
    async <T>(type: KeyType, callback: (key: string) => Promise<T>): Promise<T> => {
      if (!activeAccount?.name) {
        throw new Error('No active account selected.');
      }
      if (!hasDecryptedKey(activeAccount.name, type)) {
        const label = Reflect.get(KEY_TYPE_LABELS, type);
        throw new Error(`${label} key required. Please add your ${label} key in account settings.`);
      }
      try {
        return await executeWithKey(activeAccount.name, type, callback);
      } catch (error) {
        if (error instanceof Error && error.message.startsWith('Key not found for account ')) {
          const label = Reflect.get(KEY_TYPE_LABELS, type);
          throw new Error(
            `${label} key required. Please add your ${label} key in account settings.`,
            {cause: error},
          );
        }
        throw error;
      }
    },
    [activeAccount?.name],
  );

  const withActiveKey = useCallback(
    <T>(callback: (key: string) => Promise<T>) => withKey('active', callback),
    [withKey],
  );

  const withPostingKey = useCallback(
    <T>(callback: (key: string) => Promise<T>) => withKey('posting', callback),
    [withKey],
  );

  return {withActiveKey, withPostingKey, withKey, hasKey};
};

export default useActiveKey;
