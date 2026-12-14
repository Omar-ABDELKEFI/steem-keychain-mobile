/**
 * Accounts Action Types & Interfaces
 *
 * Defines Redux action constants and interfaces for account management,
 * decoupling reducers from action creators to prevent circular dependencies.
 */

export const ADD_ACCOUNT = 'ADD_ACCOUNT';
export const REMOVE_ACCOUNT = 'REMOVE_ACCOUNT';
export const UPDATE_ACCOUNT = 'UPDATE_ACCOUNT';
export const LOAD_ACCOUNTS = 'LOAD_ACCOUNTS';
export const ADD_KEY_TO_ACCOUNT = 'ADD_KEY_TO_ACCOUNT';
export const REMOVE_KEY_FROM_ACCOUNT = 'REMOVE_KEY_FROM_ACCOUNT';
export const CLEAR_ACCOUNTS = 'CLEAR_ACCOUNTS';

export interface DecryptedKeys {
  posting?: string;
  active?: string;
  memo?: string;
  owner?: string;
}
