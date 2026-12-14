/**
 * Steem Keychain Mobile - Key Validation Utilities
 *
 * Functions for validating Steem private keys and matching
 * them against account authorities on the blockchain.
 */

import {AccountKeys} from '@/shared/types/actions.interfaces';
import {Authority, SteemAccount} from '@/shared/types/steem.types';
import {getAccount} from '@/utils/steemLibs.utils';
import {translate} from '@/utils/localize';

// Import dsteem for key operations
import * as dsteem from '@steempro/dsteem';

// Key type definition
export type KeyType = 'posting' | 'active' | 'memo' | 'owner';

/**
 * Validates if a string is a valid WIF (Wallet Import Format) private key.
 * WIF keys for Steem start with '5' and are 51 characters long.
 *
 * @param key - Key string to validate
 * @returns True if key is valid WIF format
 */
export const validateWIF = (key: string): boolean => {
  if (!key || typeof key !== 'string') {
    return false;
  }

  // Basic format check: starts with 5 and is 51 characters
  if (!key.startsWith('5') || key.length !== 51) {
    return false;
  }

  // Try to parse it as a private key
  try {
    dsteem.PrivateKey.fromString(key);
    return true;
  } catch {
    return false;
  }
};

/**
 * Returns all key roles that this private key satisfies for the given account.
 * Ordered by authority priority: owner, active, posting, memo.
 *
 * @param privateKey - Private key in WIF format
 * @param account - Account object from blockchain
 * @returns Array of matching key roles
 */
export const getMatchingKeyRoles = (
  privateKey: string,
  account: Pick<SteemAccount, 'memo_key' | 'posting' | 'active' | 'owner'> | dsteem.ExtendedAccount,
): KeyType[] => {
  const matched: KeyType[] = [];
  try {
    const publicKey = getPublicKeyFromPrivateKeyString(privateKey);
    if (!publicKey) {
      return matched;
    }

    // 1. Check owner authority
    if (account.owner && getPubkeyWeight(publicKey, account.owner) > 0) {
      matched.push('owner');
    }

    // 2. Check active authority
    if (account.active && getPubkeyWeight(publicKey, account.active) > 0) {
      matched.push('active');
    }

    // 3. Check posting authority
    if (account.posting && getPubkeyWeight(publicKey, account.posting) > 0) {
      matched.push('posting');
    }

    // 4. Check memo key
    if (account.memo_key && publicKey === account.memo_key) {
      matched.push('memo');
    }

    return matched;
  } catch {
    return matched;
  }
};

/**
 * Detects the highest-authority key type by matching the public key against account authorities.
 * Priority order: owner > active > posting > memo
 *
 * @param privateKey - Private key in WIF format
 * @param account - Account object from blockchain
 * @returns Key type or null if no match found
 */
export const getKeyType = (
  privateKey: string,
  account: Pick<SteemAccount, 'memo_key' | 'posting' | 'active' | 'owner'> | dsteem.ExtendedAccount,
): KeyType | null => {
  const roles = getMatchingKeyRoles(privateKey, account);
  return roles.length > 0 ? roles[0] : null;
};

/**
 * Checks if a public key matches the account's memo key.
 *
 * @param publicKey - Public key to check
 * @param memo - Account's memo key
 * @returns True if keys match
 */
const isMemoWif = (publicKey: string, memo: string): boolean => {
  return publicKey === memo;
};

/**
 * Gets the weight of a public key in an authority.
 *
 * @param publicKey - Public key to check
 * @param permissions - Authority object (posting, active, or owner)
 * @returns Weight of the key or 0 if not found
 */
const getPubkeyWeight = (publicKey: string, permissions: Authority | dsteem.Authority): number => {
  if (!permissions?.key_auths) {
    return 0;
  }

  for (const keyWeight of permissions.key_auths) {
    const lpub = String(keyWeight[0]);
    if (publicKey === lpub) {
      return keyWeight[1];
    }
  }
  return 0;
};

/**
 * Validates a private key against an account and determines its type.
 *
 * @param account - Extended account data from blockchain
 * @param pwd - Private key string (WIF format)
 * @param publicKey - Derived public key
 * @returns AccountKeys object with the matching key type or null
 */
const validatePrivateKey = (
  account: Pick<SteemAccount, 'memo_key' | 'posting' | 'active' | 'owner'> | dsteem.ExtendedAccount,
  pwd: string,
  publicKey: string,
): AccountKeys | null => {
  let keys: AccountKeys;

  if (isMemoWif(publicKey, account.memo_key)) {
    keys = {memo: pwd, memoPubkey: publicKey};
    return keys;
  } else if (getPubkeyWeight(publicKey, account.posting)) {
    keys = {posting: pwd, postingPubkey: publicKey};
    return keys;
  } else if (getPubkeyWeight(publicKey, account.active)) {
    keys = {active: pwd, activePubkey: publicKey};
    return keys;
  } else if (getPubkeyWeight(publicKey, account.owner)) {
    keys = {owner: pwd, ownerPubkey: publicKey};
    return keys;
  } else {
    return null;
  }
};

/**
 * Derives all key types from a master password and validates them.
 *
 * @param username - Steem account username
 * @param account - Extended account data from blockchain
 * @param pwd - Master password
 * @returns AccountKeys object with all matching keys or null
 */
const derivateFromMasterPassword = (
  username: string,
  account: Pick<SteemAccount, 'memo_key' | 'posting' | 'active' | 'owner'> | dsteem.ExtendedAccount,
  pwd: string,
): AccountKeys | null => {
  const posting = dsteem.PrivateKey.fromLogin(username, pwd, 'posting');
  const active = dsteem.PrivateKey.fromLogin(username, pwd, 'active');
  const memo = dsteem.PrivateKey.fromLogin(username, pwd, 'memo');
  const owner = dsteem.PrivateKey.fromLogin(username, pwd, 'owner');

  const keys = {
    posting: posting.toString(),
    active: active.toString(),
    memo: memo.toString(),
    owner: owner.toString(),
    postingPubkey: posting.createPublic().toString(),
    activePubkey: active.createPublic().toString(),
    memoPubkey: memo.createPublic().toString(),
    ownerPubkey: owner.createPublic().toString(),
  };

  const has_owner = getPubkeyWeight(keys.ownerPubkey, account.owner);
  const has_active = getPubkeyWeight(keys.activePubkey, account.active);
  const has_posting = getPubkeyWeight(keys.postingPubkey, account.posting);
  const has_memo = keys.memoPubkey === account.memo_key;

  if (has_owner || has_active || has_posting || has_memo) {
    const workingKeys: AccountKeys = {};

    if (has_owner) {
      workingKeys.owner = keys.owner;
      workingKeys.ownerPubkey = keys.ownerPubkey;
    }
    if (has_active) {
      workingKeys.active = keys.active;
      workingKeys.activePubkey = keys.activePubkey;
    }
    if (has_posting) {
      workingKeys.posting = keys.posting;
      workingKeys.postingPubkey = keys.postingPubkey;
    }
    if (has_memo) {
      workingKeys.memo = keys.memo;
      workingKeys.memoPubkey = keys.memoPubkey;
    }

    return workingKeys;
  } else {
    return null;
  }
};

/**
 * Derives a public key from a private key string.
 *
 * @param pwd - Private key in WIF format
 * @returns Public key string or null if invalid
 */
export const getPublicKeyFromPrivateKeyString = (pwd: string): string | null => {
  try {
    const privateKey = dsteem.PrivateKey.fromString(pwd);
    const publicKey = privateKey.createPublic();
    return publicKey.toString();
  } catch {
    return null;
  }
};

/**
 * Validates keys from an existing account object.
 *
 * @param params - Object with account name and keys
 * @returns Valid keys object or null
 */
export const validateFromObject = async ({
  name,
  keys: {memo, posting, active, owner},
}: {
  name: string;
  keys: AccountKeys;
}): Promise<AccountKeys | null> => {
  const account = await getAccount(name);

  if (!account) {
    return null;
  }

  let keys: AccountKeys = {};

  if (memo) {
    const memoPubkey = getPublicKeyFromPrivateKeyString(memo);
    if (memoPubkey && isMemoWif(memoPubkey, account.memo_key)) {
      keys = {...keys, memo, memoPubkey: account.memo_key};
    }
  }

  if (posting) {
    const postingPubkey = getPublicKeyFromPrivateKeyString(posting);
    if (postingPubkey && getPubkeyWeight(postingPubkey, account.posting)) {
      keys = {...keys, posting, postingPubkey};
    }
  }

  if (active) {
    const activePubkey = getPublicKeyFromPrivateKeyString(active);
    if (activePubkey && getPubkeyWeight(activePubkey, account.active)) {
      keys = {...keys, active, activePubkey};
    }
  }

  if (owner) {
    const ownerPubkey = getPublicKeyFromPrivateKeyString(owner);
    if (ownerPubkey && getPubkeyWeight(ownerPubkey, account.owner)) {
      keys = {...keys, owner, ownerPubkey};
    }
  }

  return Object.keys(keys).length ? keys : null;
};

/**
 * Main validation function for adding accounts.
 * Validates a private key or master password against a Steem account.
 *
 * @param username - Steem account username
 * @param pwd - Private key (WIF) or master password
 * @returns AccountKeys object with validated keys or null
 * @throws Error if account not found or key is invalid
 */
const validateKey = async (username: string, pwd: string): Promise<AccountKeys | null> => {
  const cleanUsername = username?.trim().toLowerCase();
  const cleanPwd = pwd?.trim();

  if (!cleanUsername || !cleanPwd) {
    return null;
  }

  try {
    const account = await getAccount(cleanUsername);

    if (!account) {
      throw new Error(translate('request.error.transfer.get_account', {to: cleanUsername}));
    }

    // Check if input is a public key (error)
    if (cleanPwd.startsWith('STM') || cleanPwd.startsWith('TST')) {
      throw new Error('This is a public key! Please enter a private key or your master key.');
    }

    // Try to parse as private key
    const publicKey = getPublicKeyFromPrivateKeyString(cleanPwd);

    if (publicKey) {
      // It's a valid private key, validate against account
      return validatePrivateKey(account, cleanPwd, publicKey);
    }

    // If it looks like a WIF private key format but failed parsing (checksum error)
    if (cleanPwd.startsWith('5') && cleanPwd.length === 51) {
      throw new Error('Invalid private key checksum');
    }

    // Not a valid private key, try as master password
    return derivateFromMasterPassword(cleanUsername, account, cleanPwd);
  } catch (error: unknown) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error(typeof error === 'string' ? error : 'Key validation failed', {
      cause: error,
    });
  }
};

export default validateKey;
