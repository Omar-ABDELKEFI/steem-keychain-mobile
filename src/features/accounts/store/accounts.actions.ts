import {RootState} from '@/store/types';

/**
 * Accounts Actions
 *
 * Redux actions for account management.
 */

import {Dispatch} from 'redux';
import {Logger} from '@/services/logging';
import {
  encryptString,
  decryptString,
  needsEncryptionUpgrade,
} from '@/services/crypto/encrypt.utils';
import {zeroize, zeroizeDecryptedKeys} from '@/utils/security.utils';
import {executeWithKeys, getMasterKey} from '@/services/crypto/mk.utils';
import {KeychainAccount} from '@/shared/types/keychain.interface';
import {Account as AccountState} from '@/shared/types/actions.interfaces';

// Action Types & Interfaces
import {
  ADD_ACCOUNT,
  REMOVE_ACCOUNT,
  UPDATE_ACCOUNT,
  LOAD_ACCOUNTS,
  ADD_KEY_TO_ACCOUNT,
  REMOVE_KEY_FROM_ACCOUNT,
  CLEAR_ACCOUNTS,
  DecryptedKeys,
} from './accounts.types';
export * from './accounts.types';

/**
 * Validates whether a string looks like a valid Steem WIF (Wallet Import Format) private key.
 * WIF keys are Base58Check-encoded, start with '5', and are 51 characters long.
 *
 * @param key - The string to validate
 * @returns True if the string matches WIF format
 */
const isValidWif = (key: string): boolean => {
  if (key?.length !== 51) {
    return false;
  }
  if (!key.startsWith('5')) {
    return false;
  }
  // Base58 characters (no 0, O, I, l)
  return /^[123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz]+$/.test(key);
};

// Action Interfaces
interface AddAccountAction {
  type: typeof ADD_ACCOUNT;
  payload: {
    account: KeychainAccount;
  };
}

interface RemoveAccountAction {
  type: typeof REMOVE_ACCOUNT;
  payload: {
    name: string;
  };
}

interface UpdateAccountAction {
  type: typeof UPDATE_ACCOUNT;
  payload: {
    account: KeychainAccount;
  };
}

interface LoadAccountsAction {
  type: typeof LOAD_ACCOUNTS;
  payload: {
    accounts: KeychainAccount[];
  };
}

interface AddKeyToAccountAction {
  type: typeof ADD_KEY_TO_ACCOUNT;
  payload: {
    name: string;
    keyType: string;
    key: string;
  };
}

interface RemoveKeyFromAccountAction {
  type: typeof REMOVE_KEY_FROM_ACCOUNT;
  payload: {
    name: string;
    keyType: string;
  };
}

export type AccountsActionTypes =
  | AddAccountAction
  | RemoveAccountAction
  | UpdateAccountAction
  | LoadAccountsAction
  | AddKeyToAccountAction
  | RemoveKeyFromAccountAction;

/**
 * Add a new account with encrypted keys
 */
export const addAccount = (
  accountData: {name: string; keys: Record<string, string>},
  masterKey: string,
) => {
  return (dispatch: Dispatch, getState: () => RootState) => {
    // Encrypt each key before storing
    const encryptedKeys: Record<string, string> = {};

    Object.entries(accountData.keys).forEach(([keyType, key]) => {
      Reflect.set(encryptedKeys, keyType, encryptString(key, masterKey));
    });

    const account: KeychainAccount = {
      name: accountData.name,
      keys: encryptedKeys,
    };

    // Check if account already exists
    const existingAccounts = getState().accounts || [];

    const existingIndex = existingAccounts.findIndex(a => a.name === account.name);

    if (existingIndex >= 0) {
      // Merge keys with existing account
      const existingAccount = Reflect.get(existingAccounts, existingIndex);
      const mergedKeys = {
        ...existingAccount.keys,
        ...encryptedKeys,
      };
      dispatch({
        type: UPDATE_ACCOUNT,
        payload: {
          account: {
            ...existingAccount,
            keys: mergedKeys,
          },
        },
      });
    } else {
      dispatch({
        type: ADD_ACCOUNT,
        payload: {account},
      });
    }
  };
};

/**
 * Remove an account
 */
export const removeAccount = (name: string) => ({
  type: REMOVE_ACCOUNT,
  payload: {name},
});

/**
 * Add a key to an existing account
 */
export const addKeyToAccount = (name: string, keyType: string, key: string, masterKey: string) => {
  const encryptedKey = encryptString(key, masterKey);

  return {
    type: ADD_KEY_TO_ACCOUNT,
    payload: {
      name,
      keyType,
      key: encryptedKey,
    },
  };
};

/**
 * Remove a key from an account
 */
export const removeKeyFromAccount = (name: string, keyType: string) => ({
  type: REMOVE_KEY_FROM_ACCOUNT,
  payload: {name, keyType},
});

/**
 * Load accounts (from persisted state)
 */
export const loadAccounts = (accounts: KeychainAccount[]) => ({
  type: LOAD_ACCOUNTS,
  payload: {accounts},
});

/**
 * Get decrypted account keys
 *
 * @param accountName - The name of the account
 * @param accounts - Array of accounts from redux state
 * @param masterKey - Master password to decrypt keys
 * @param targetKeyType - Optional specific key role to decrypt ('posting' | 'active' | 'memo' | 'owner')
 * @returns Object with decrypted keys or null if account not found
 */
export const getAccountKeys = (
  accountName: string,
  accounts: AccountState[],
  masterKey: string,
  targetKeyType?: 'posting' | 'active' | 'memo' | 'owner',
): DecryptedKeys | null => {
  const account = accounts.find(a => a.name === accountName);
  if (!account?.keys) {
    return null;
  }

  const decryptedKeys: DecryptedKeys = {};

  try {
    if ((!targetKeyType || targetKeyType === 'posting') && account.keys.posting) {
      const key = decryptString(account.keys.posting, masterKey);
      if (isValidWif(key)) {
        decryptedKeys.posting = key;
      } else if (__DEV__) {
        Logger.warn('Posting key failed WIF validation after decryption');
      }
    }
    if ((!targetKeyType || targetKeyType === 'active') && account.keys.active) {
      const key = decryptString(account.keys.active, masterKey);
      if (isValidWif(key)) {
        decryptedKeys.active = key;
      } else if (__DEV__) {
        Logger.warn('Active key failed WIF validation after decryption');
      }
    }
    if ((!targetKeyType || targetKeyType === 'memo') && account.keys.memo) {
      const key = decryptString(account.keys.memo, masterKey);
      if (isValidWif(key)) {
        decryptedKeys.memo = key;
      } else if (__DEV__) {
        Logger.warn('Memo key failed WIF validation after decryption');
      }
    }
    if ((!targetKeyType || targetKeyType === 'owner') && account.keys.owner) {
      const key = decryptString(account.keys.owner, masterKey);
      if (isValidWif(key)) {
        decryptedKeys.owner = key;
      } else if (__DEV__) {
        Logger.warn('Owner key failed WIF validation after decryption');
      }
    }
  } catch (error) {
    zeroizeDecryptedKeys(decryptedKeys);
    if (__DEV__) {
      Logger.error('Failed to decrypt keys', error);
    }
    return null;
  }

  return decryptedKeys;
};

export type AccountKeyRole = 'posting' | 'active' | 'memo' | 'owner';

/**
 * Executes an async operation with only the requested decrypted key role(s) for an account.
 * Uses the unlocked MasterKeyService session cache in O(1) when already decrypted,
 * falling back to single-role PBKDF2 decryption only if a role is missing from cache.
 */
export const executeWithAccountKeys = async <T>(
  accountName: string,
  accounts: AccountState[],
  targetRoles: AccountKeyRole | AccountKeyRole[],
  callback: (keys: DecryptedKeys) => Promise<T>,
  masterKeyOverride?: string,
): Promise<T> => {
  const roles = Array.isArray(targetRoles) ? targetRoles : [targetRoles];
  const account = accounts.find(a => a.name === accountName);
  if (!account?.keys) {
    return await callback({});
  }

  const sessionMk = getMasterKey();
  const effectiveMk = masterKeyOverride ?? sessionMk;
  if (!effectiveMk) {
    throw new Error('Wallet is locked. Please unlock first.');
  }

  const accountKeys = account.keys;
  const decryptSingleRole = (role: AccountKeyRole): string | undefined => {
    const encrypted = Reflect.get(accountKeys, role);
    if (typeof encrypted !== 'string' || !encrypted) {
      return undefined;
    }
    try {
      const decrypted = decryptString(encrypted, effectiveMk);
      if (isValidWif(decrypted)) {
        return decrypted;
      }
      if (__DEV__) {
        Logger.warn(`${role} key failed WIF validation after decryption`);
      }
      return undefined;
    } catch (error) {
      if (__DEV__) {
        Logger.error(`Failed to decrypt ${role} key`, error);
      }
      return undefined;
    }
  };

  if (sessionMk && effectiveMk === sessionMk) {
    return await executeWithKeys(accountName, roles, callback, decryptSingleRole);
  }

  const manualKeys: DecryptedKeys = {};
  for (const role of roles) {
    const decrypted = decryptSingleRole(role);
    if (decrypted) {
      Reflect.set(manualKeys, role, decrypted);
    }
  }
  try {
    return await callback(manualKeys);
  } finally {
    zeroizeDecryptedKeys(manualKeys);
  }
};

/**
 * Clear all accounts from state
 * Used when clearing all app data
 */
export const clearAccounts = () => ({
  type: CLEAR_ACCOUNTS,
});

const PRIVATE_KEY_ROLES = ['posting', 'active', 'memo', 'owner'] as const;

/**
 * Lazily re-encrypts any legacy v1/v2 account private keys using the v3 Encrypt-then-MAC format.
 * Safe and idempotent: leaves v3 payloads and public keys untouched.
 *
 * @returns Number of private keys migrated to v3
 */
export const migrateAccountsToV3 = (masterKey: string) => {
  return (dispatch: Dispatch, getState: () => RootState): number => {
    if (!masterKey) {
      return 0;
    }

    const accounts = getState().accounts || [];
    let migratedCount = 0;

    for (const account of accounts) {
      if (!account?.keys) {
        continue;
      }

      const nextKeys: Record<string, string> = {};
      for (const [k, v] of Object.entries(account.keys)) {
        if (typeof v === 'string') {
          Reflect.set(nextKeys, k, v);
        }
      }

      let modified = false;
      for (const role of PRIVATE_KEY_ROLES) {
        const encrypted = Reflect.get(account.keys, role);
        if (typeof encrypted !== 'string' || !encrypted || !needsEncryptionUpgrade(encrypted)) {
          continue;
        }

        const sensitive = {value: ''};
        try {
          sensitive.value = decryptString(encrypted, masterKey);
          if (isValidWif(sensitive.value)) {
            Reflect.set(nextKeys, role, encryptString(sensitive.value, masterKey));
            modified = true;
            migratedCount += 1;
          }
        } catch (error) {
          Logger.warn(`Skipping v3 encryption migration for ${account.name}.${role}`, {
            error: error instanceof Error ? error.message : String(error),
          });
        } finally {
          zeroize(sensitive);
        }
      }

      if (modified) {
        dispatch({
          type: UPDATE_ACCOUNT,
          payload: {
            account: {
              name: account.name,
              keys: nextKeys,
            },
          },
        });
      }
    }

    return migratedCount;
  };
};
