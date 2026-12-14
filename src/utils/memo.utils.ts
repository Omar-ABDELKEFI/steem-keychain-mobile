/**
 * Steem Keychain Mobile - Memo Encryption & Recipient Key Resolution Utilities
 *
 * Ensures that memos starting with '#' are NEVER broadcast in plaintext,
 * and resolves recipient public keys whether specified as a raw STM... public key
 * or a Steem account username.
 */

import {getAccount} from './steemLibs.utils';
import {encodeMemo} from '@/shared/components/bridge';

export type MemoKeyRole = 'memo' | 'posting' | 'active' | 'owner';

/**
 * Resolves a recipient identifier (either a raw `STM...` public key or a Steem account username)
 * into a valid `STM...` public key for the requested authority role.
 */
export const resolveRecipientPublicKey = async (
  receiver: string,
  role: MemoKeyRole = 'memo',
): Promise<string> => {
  const trimmed = (receiver || '').trim();
  if (!trimmed) {
    throw new Error('No recipient provided for encryption');
  }

  // Raw Steem public key (Base58check prefixed with STM)
  if (trimmed.startsWith('STM') && trimmed.length >= 50) {
    return trimmed;
  }

  const normalizedUsername = trimmed.replace(/^@/, '').toLowerCase();
  const account = await getAccount(normalizedUsername);
  if (!account) {
    throw new Error(`Recipient account @${normalizedUsername} not found on the Steem blockchain`);
  }

  let pubKey = '';
  switch (role) {
    case 'posting':
      pubKey = account.posting?.key_auths?.[0]?.[0] || '';
      break;
    case 'active':
      pubKey = account.active?.key_auths?.[0]?.[0] || '';
      break;
    case 'owner':
      pubKey = account.owner?.key_auths?.[0]?.[0] || '';
      break;
    case 'memo':
    default:
      pubKey = account.memo_key || '';
      break;
  }

  if (!pubKey?.startsWith('STM')) {
    throw new Error(`Cannot resolve ${role} public key for @${normalizedUsername}`);
  }

  return pubKey;
};

/**
 * Encrypts a transfer memo if it starts with '#'.
 * Fails closed (throws) if '#' memo encryption is requested but the sender's memo key
 * is missing, the recipient's memo public key cannot be resolved, or encryption fails.
 */
export const resolveAndEncryptMemo = async (
  rawMemo: string | undefined,
  recipientUsername: string,
  getMemoKey: () => string | undefined | Promise<string | undefined>,
): Promise<string> => {
  if (!rawMemo) {
    return '';
  }
  if (!rawMemo.startsWith('#')) {
    return rawMemo;
  }
  if (rawMemo.trim().length <= 1) {
    throw new Error('Encrypted memo starting with # cannot be empty');
  }

  const memoKey = await getMemoKey();
  if (!memoKey) {
    throw new Error('Memo key is required to encrypt messages starting with #');
  }

  const recipientPubKey = await resolveRecipientPublicKey(recipientUsername, 'memo');
  const encrypted = await encodeMemo(memoKey, recipientPubKey, rawMemo);
  if (!encrypted || !encrypted.startsWith('#') || encrypted === rawMemo) {
    throw new Error('Failed to encrypt memo with memo key');
  }

  return encrypted;
};
