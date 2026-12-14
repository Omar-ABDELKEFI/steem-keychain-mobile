/**
 * Steem Keychain Mobile - Keys Interface
 *
 * Types for private key handling.
 */

/**
 * Represents a key value (can be string or undefined)
 */
export type Key = string | undefined;

/**
 * Types of private keys
 */
export enum PrivateKeyType {
  /**
   * Standard WIF private key
   */
  PRIVATE_KEY = 'PRIVATE_KEY',

  /**
   * Key stored on a Ledger hardware wallet
   */
  LEDGER = 'LEDGER',

  /**
   * Account authorized to sign on behalf of another
   */
  AUTHORIZED_ACCOUNT = 'AUTHORIZED_ACCOUNT',

  /**
   * Key used in multisig operations
   */
  MULTISIG = 'MULTISIG',
}

/**
 * Key storage format for accounts
 */
export interface StoredKey {
  /**
   * Private key in WIF format (or Ledger path)
   */
  key: string;

  /**
   * Type of the key
   */
  type: PrivateKeyType;

  /**
   * Associated public key
   */
  publicKey: string;
}

/**
 * All key types for an account
 */
export interface AccountKeySet {
  owner?: StoredKey;
  active?: StoredKey;
  posting?: StoredKey;
  memo?: StoredKey;
}
