/**
 * Steem Keychain Mobile - Key Utilities
 *
 * Utilities for Steem private key validation, type detection,
 * and account authority matching.
 */

import {Account, AccountKeys} from '@/shared/types/actions.interfaces';
import {KeychainKeyTypesLC} from '@/shared/types/keychain.interface';
import {Key, PrivateKeyType} from '@/shared/types/keys.interface';
import * as dsteem from '@steempro/dsteem';

/**
 * Checks if a key string represents an authorized account (@username format).
 *
 * @param key - Key string to check
 * @returns True if key starts with '@'
 */
export const isAuthorizedAccount = (key: string): boolean => {
  return typeof key === 'string' && key.startsWith('@');
};

/**
 * Counts the number of keys in an AccountKeys object.
 *
 * @param keys - AccountKeys object to count
 * @returns Number of keys present
 */
export const keysCount = (keys: AccountKeys): number => {
  if (!keys) {
    return 0;
  }
  return Object.keys(keys).filter(k => !k.includes('Pubkey')).length;
};

/**
 * Checks if an account has any keys stored.
 *
 * @param keys - AccountKeys object to check
 * @returns True if account has at least one key
 */
export const hasKeys = (keys: AccountKeys): boolean => {
  return keysCount(keys) > 0;
};

/**
 * Determines the type of a private key.
 *
 * @param privateKey - Private key to analyze
 * @param publicKey - Optional public key for additional context
 * @returns PrivateKeyType enum value
 */
export const getKeyType = (privateKey: Key, publicKey?: Key): PrivateKeyType => {
  if (typeof privateKey === 'string' && privateKey.startsWith('#')) {
    return PrivateKeyType.LEDGER;
  } else if (typeof publicKey === 'string' && publicKey.startsWith('@')) {
    return PrivateKeyType.AUTHORIZED_ACCOUNT;
  } else {
    return PrivateKeyType.PRIVATE_KEY;
  }
};

/**
 * Checks if a key is exportable (private key or authorized account).
 *
 * @param privateKey - Private key to check
 * @param publicKey - Public key for context
 * @returns True if key can be exported
 */
export const isExportable = (privateKey: Key | undefined, publicKey: Key | undefined): boolean => {
  if (privateKey && publicKey) {
    const keyType = getKeyType(privateKey, publicKey);
    return keyType === PrivateKeyType.PRIVATE_KEY || keyType === PrivateKeyType.AUTHORIZED_ACCOUNT;
  }
  return false;
};

/**
 * Interface for tracking wrong keys on accounts
 */
export type WrongKeysOnUser = Record<string, string[]>;

/**
 * Validates a specific key against account authorities on the blockchain.
 *
 * @param key - Key property name (e.g., 'activePubkey')
 * @param value - Key value (public key)
 * @param accountName - Account name
 * @param extendedAccount - Extended account data from blockchain
 * @param foundWrongKey - Accumulator for found wrong keys
 * @param skipKey - Whether to skip this key check
 * @returns Updated foundWrongKey object
 */
export const checkWrongKeyOnAccount = (
  key: string,
  value: string,
  accountName: string,
  extendedAccount: dsteem.ExtendedAccount,
  foundWrongKey: WrongKeysOnUser,
  skipKey?: boolean,
): WrongKeysOnUser => {
  if (skipKey || !key.includes('Pubkey') || value.includes('@')) {
    return foundWrongKey;
  }

  const rawKeyType = key.split('Pubkey')[0];
  const keyType = new Map<string, KeychainKeyTypesLC>([
    [KeychainKeyTypesLC.posting, KeychainKeyTypesLC.posting],
    [KeychainKeyTypesLC.active, KeychainKeyTypesLC.active],
    [KeychainKeyTypesLC.memo, KeychainKeyTypesLC.memo],
    [KeychainKeyTypesLC.owner, KeychainKeyTypesLC.owner],
  ]).get(rawKeyType);
  if (!keyType) {
    return foundWrongKey;
  }

  const addWrongKey = (type: KeychainKeyTypesLC) => {
    let wrongKeys = Reflect.get(foundWrongKey, accountName);
    if (!Array.isArray(wrongKeys)) {
      wrongKeys = [];
      Reflect.set(foundWrongKey, accountName, wrongKeys);
    }
    wrongKeys.push(type);
  };

  if (keyType === KeychainKeyTypesLC.active || keyType === KeychainKeyTypesLC.posting) {
    const hasKey = Reflect.get(extendedAccount, keyType)?.key_auths?.find(
      (keyAuth: [string | dsteem.PublicKey, number]) => String(keyAuth[0]) === value,
    );
    if (!hasKey) {
      addWrongKey(keyType);
    }
  } else if (keyType === KeychainKeyTypesLC.memo && extendedAccount.memo_key !== value) {
    addWrongKey(keyType);
  }

  return foundWrongKey;
};

/**
 * Validates all keys on an account against blockchain authorities.
 *
 * @param account - Account object with keys
 * @param extendedAccount - Extended account data from blockchain
 * @param noKeyCheck - Keys to skip checking
 * @returns Object mapping account names to arrays of wrong key types
 */
export const checkKeysOnAccount = (
  account: Account,
  extendedAccount: dsteem.ExtendedAccount,
  noKeyCheck: WrongKeysOnUser,
): WrongKeysOnUser => {
  const {name: accountName, keys} = account;
  if (!accountName) {
    return {};
  }

  let foundWrongKey: WrongKeysOnUser = {[accountName]: []};

  if (!Object.prototype.hasOwnProperty.call(noKeyCheck, accountName)) {
    noKeyCheck = {...noKeyCheck, [accountName]: []};
  }

  Object.entries(keys).forEach(([key, value]: [string, string | undefined]) => {
    if (!value?.length) {
      return;
    }

    const isKeyInNoCheckList = !!Reflect.get(noKeyCheck, accountName)?.find(
      (keyName: string) => keyName === key.split('Pubkey')[0],
    );

    foundWrongKey = checkWrongKeyOnAccount(
      key,
      value,
      accountName,
      extendedAccount,
      foundWrongKey,
      isKeyInNoCheckList,
    );
  });

  return foundWrongKey;
};

const KeyUtils = {
  isAuthorizedAccount,
  keysCount,
  hasKeys,
  getKeyType,
  isExportable,
  checkWrongKeyOnAccount,
  checkKeysOnAccount,
};

export default KeyUtils;
