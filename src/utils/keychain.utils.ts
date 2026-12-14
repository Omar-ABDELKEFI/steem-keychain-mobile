/**
 * Steem Keychain Mobile - Keychain Utilities
 *
 * Utility functions for handling keychain requests from the browser.
 * Based on hive-keychain-mobile and adapted for Steem blockchain.
 */

import {RefObject} from 'react';
import WebView from 'react-native-webview';
import {Account} from '@/shared/types/actions.interfaces';
import {translate} from '@/utils/localize';
import {
  KeychainRequest,
  KeychainRequestTypes,
  RequestError,
  RequestSuccess,
  SteemErrorMessage,
} from '@/shared/types/keychain.interface';

/**
 * Key types for internal use
 */
export enum KeyTypes {
  posting = 'posting',
  active = 'active',
  memo = 'memo',
  owner = 'owner',
}

/**
 * Request types that allow anonymous (no username specified) requests
 * User will be prompted to select an account
 */
export const ANONYMOUS_REQUESTS: KeychainRequestTypes[] = [
  KeychainRequestTypes.signBuffer,
  KeychainRequestTypes.custom,
  KeychainRequestTypes.transfer,
  KeychainRequestTypes.delegation,
  KeychainRequestTypes.witnessVote,
  KeychainRequestTypes.proxy,

  KeychainRequestTypes.vote,
  KeychainRequestTypes.post,

  KeychainRequestTypes.powerUp,
  KeychainRequestTypes.powerDown,
];

/**
 * Validate that the user has the required authority for the request
 */
export const validateAuthority = (
  accounts: Account[],
  req: KeychainRequest,
): {valid: boolean; error?: string} => {
  const {type} = req;
  // Normalize: Steem account names are always lowercase, trim whitespace
  const username = req.username ? req.username.trim().toLowerCase() : req.username;

  // Add account requests don't need authority validation
  if (type === KeychainRequestTypes.addAccount) {
    return {valid: true};
  }

  const wifType = getRequiredWifType(req);

  if (username) {
    // Specific account requested
    const account = accounts.find(e => e.name === username);
    if (!account) {
      return {
        valid: false,
        error: translate('request.error.no_account', {account: username}),
      };
    }
    if (!Reflect.get(account.keys, wifType)) {
      return {
        valid: false,
        error: translate('request.error.no_required_auth', {
          account: username,
          required_auth: wifType,
        }),
      };
    }
  } else if (ANONYMOUS_REQUESTS.includes(type)) {
    // Anonymous request - check if any account has required key
    if (!accounts.filter(e => !!Reflect.get(e.keys, wifType)).length) {
      return {
        valid: false,
        error: translate('request.error.no_required_auth_anonymous', {
          required_auth: wifType,
        }),
      };
    }
  }

  return {valid: true};
};

/**
 * Get accounts that have the required authority type
 */
export const getValidAuthorityAccounts = (accounts: Account[], wifType: KeyTypes): Account[] => {
  return accounts.filter(e => !!Reflect.get(e.keys, wifType));
};

/**
 * Get a user-friendly title for the request
 */
export const getRequestTitle = (request: KeychainRequest): string => {
  if ('title' in request && request.title && request.title.toLowerCase() !== 'title') {
    return request.title;
  }
  // Convert camelCase to Title Case
  return request.type
    .replace(/([A-Z])/g, ' $1')
    .trim()
    .replace(/^./, str => str.toUpperCase());
};

/**
 * Send an error response back to the WebView
 */
export const sendError = (tabRef: RefObject<WebView | null>, error: RequestError): void => {
  tabRef.current?.injectJavaScript(
    `window.steem_keychain.onAnswerReceived("steem_keychain_response",${JSON.stringify({
      success: false,
      result: null,
      ...error,
    })}); true;`,
  );
};

/**
 * Send a success response back to the WebView
 */
export const sendResponse = (tabRef: RefObject<WebView | null>, obj: RequestSuccess): void => {
  // Ensure result has id for transaction tracking
  const result = obj.result as Record<string, unknown> | undefined;
  if (result?.tx_id) {
    result.id = result.tx_id;
  }
  tabRef.current?.injectJavaScript(
    `window.steem_keychain.onAnswerReceived("steem_keychain_response",${JSON.stringify({
      success: true,
      error: null,
      ...obj,
    })}); true;`,
  );
};

/**
 * Validate that a request has all required fields
 */
export const validateRequest = (
  req: KeychainRequest | {type: string; [key: string]: unknown},
): boolean => {
  if (!req?.type) {
    return false;
  }

  switch (req.type) {
    case 'decode':
      return (
        isFilled(req.username) &&
        isFilled(req.message) &&
        typeof req.message === 'string' &&
        req.message.length > 1 &&
        req.message.startsWith('#') &&
        isFilledKey(req.method)
      );

    case 'encode':
      return (
        isFilled(req.username) &&
        isFilled(req.receiver) &&
        isFilled(req.message) &&
        typeof req.message === 'string' &&
        req.message.length > 1 &&
        req.message.startsWith('#') &&
        isFilledKey(req.method)
      );

    case 'signBuffer':
      return isFilled(req.message) && isFilledKey(req.method);

    case 'vote':
      return isFilledWeight(req.weight) && isFilled(req.permlink) && isFilled(req.author);

    case 'post':
      return (
        isFilled(req.body) &&
        ((isFilled(req.title) &&
          isFilledOrEmpty(req.permlink) &&
          !isFilled(req.parent_username) &&
          isFilled(req.parent_perm) &&
          isFilled(req.json_metadata)) ||
          (!isFilled(req.title) &&
            isFilledOrEmpty(req.permlink) &&
            isFilled(req.parent_username) &&
            isFilled(req.parent_perm) &&
            isFilledOrEmpty(req.json_metadata))) &&
        isCustomOptions(req)
      );

    case 'custom':
      return isFilled(req.json) && isFilled(req.id);

    case 'addAccountAuthority':
      return isFilled(req.authorizedUsername) && isFilled(req.role) && isFilled(req.weight);

    case 'removeAccountAuthority':
      return isFilled(req.authorizedUsername) && isFilled(req.role);

    case 'addKeyAuthority':
      return isFilled(req.authorizedKey) && isFilled(req.role) && isFilled(req.weight);

    case 'removeKeyAuthority':
      return isFilled(req.authorizedKey) && isFilled(req.role);

    case 'broadcast':
      if (!isFilled(req.operations) || !isFilled(req.method)) {
        return false;
      }
      try {
        const ops =
          typeof req.operations === 'string'
            ? (JSON.parse(req.operations) as unknown)
            : req.operations;
        return Array.isArray(ops);
      } catch {
        return false;
      }

    case 'signTx':
      return isFilled(req.tx) && isFilled(req.method);

    case 'witnessVote':
      return isFilled(req.witness) && isBoolean(req.vote);

    case 'proxy':
      return isFilledOrEmpty(req.proxy);

    case 'delegation':
      return isFilled(req.delegatee) && isFilledAmtSP(req) && isFilledDelegationUnit(req.unit);

    case 'transfer':
      return (
        isFilledAmt(req.amount) &&
        isFilled(req.to) &&
        isFilledCurrency(req.currency) &&
        hasTransferInfo(req)
      );

    case 'powerUp':
      return isFilled(req.username) && isFilledAmt(req.steem) && isFilled(req.recipient);

    case 'powerDown':
      return (
        isFilled(req.username) && (isFilledAmt(req.steem_power) || req.steem_power === '0.000')
      );

    case 'createClaimedAccount':
      return isFilled(req.username) && isFilled(req.new_account);

    case 'convert':
      return isFilled(req.username) && isFilledAmt(req.amount);

    case 'addAccount':
      return isFilledKeys(req.keys);

    case 'createProposal': {
      const r = req as unknown as Record<string, unknown>;
      return (
        isFilled(r.username) &&
        isFilled(r.receiver) &&
        isFilled(r.subject) &&
        isFilled(r.permlink) &&
        isFilled(r.daily_pay) &&
        isFilled(r.start) &&
        isFilled(r.end)
      );
    }

    case 'removeProposal': {
      const r = req as unknown as Record<string, unknown>;
      return isFilled(r.username) && isFilled(r.proposal_ids);
    }

    case 'updateProposalVote': {
      const r = req as unknown as Record<string, unknown>;
      return isFilled(r.username) && isFilled(r.proposal_ids) && isBoolean(r.approve);
    }

    case 'encodeWithKeys': {
      const r = req as unknown as Record<string, unknown>;
      return (
        isFilled(r.username) &&
        isFilled(r.publicKeys) &&
        isFilled(r.message) &&
        isFilledKey(r.method)
      );
    }

    case 'swap': {
      const r = req as unknown as Record<string, unknown>;
      return (
        isFilled(r.username) &&
        isFilled(r.startToken) &&
        isFilled(r.endToken) &&
        isFilled(r.amount) &&
        isFilled(r.slippage) &&
        isFilled(r.steps)
      );
    }

    default:
      return false;
  }
};

const normalizeKeyType = (method?: string): KeyTypes => {
  const lower = method?.toLowerCase();
  return Object.values(KeyTypes).find(k => k === lower) ?? KeyTypes.posting;
};

/**
 * Get the required key type for a request
 */
export const getRequiredWifType = (
  request: Partial<KeychainRequest> | {type?: string; method?: string; [key: string]: unknown},
): KeyTypes => {
  switch (request.type) {
    case 'decode':
    case 'encode':
    case 'signBuffer':
    case 'broadcast':
    case 'addAccountAuthority':
    case 'removeAccountAuthority':
    case 'removeKeyAuthority':
    case 'addKeyAuthority':
    case 'signTx':
      return normalizeKeyType(request.method);

    case 'post':
    case 'vote':
      return KeyTypes.posting;

    case 'custom':
      return normalizeKeyType(request.method);

    case 'transfer':
    case 'delegation':
    case 'witnessVote':
    case 'proxy':
    case 'powerUp':
    case 'powerDown':
    case 'createClaimedAccount':
    case 'convert':
    case 'createProposal':
    case 'removeProposal':
    case 'updateProposalVote':
    case 'swap':
      return KeyTypes.active;

    case 'encodeWithKeys':
      return normalizeKeyType(request.method);

    default:
      return KeyTypes.posting;
  }
};

// ============================================================================
// Validation Helper Functions
// ============================================================================

/**
 * Check if transfer has required info based on enforce/memo settings
 */
const hasTransferInfo = (req: {
  type?: unknown;
  enforce?: unknown;
  username?: unknown;
  memo?: unknown;
}): boolean => {
  if (req.enforce) {
    return isFilled(req.username);
  } else if (typeof req.memo === 'string' && isFilled(req.memo) && req.memo.startsWith('#')) {
    // Encrypted memos require username
    return isFilled(req.username);
  }
  return true;
};

/**
 * Check if value is filled (not null/undefined/empty)
 */
const isFilled = (obj: unknown): boolean => {
  return obj !== null && obj !== undefined && obj !== '';
};

/**
 * Check if value is a boolean
 */
const isBoolean = (obj: unknown): boolean => {
  return typeof obj === 'boolean';
};

/**
 * Check if value is filled or empty string (allowed)
 */
const isFilledOrEmpty = (obj: unknown): obj is string => {
  return obj !== null && obj !== undefined && typeof obj === 'string';
};

/**
 * Check if delegation unit is valid
 */
const isFilledDelegationUnit = (obj: unknown): obj is string => {
  return typeof obj === 'string' && (obj === 'VESTS' || obj === 'SP');
};

/**
 * Check if amount is valid (positive, 3 decimals)
 */
const isFilledAmt = (obj: unknown, enforceDecimals = true): obj is string => {
  if (typeof obj !== 'string' || !isFilled(obj) || isNaN(parseFloat(obj)) || parseFloat(obj) <= 0) {
    return false;
  }
  if (enforceDecimals) {
    return countDecimals(obj) === 3;
  }
  return true;
};

/**
 * Check if SP/VESTS amount is valid
 */
const isFilledAmtSP = (obj: {type?: unknown; amount?: unknown; unit?: unknown}): boolean => {
  if (typeof obj.amount !== 'string' || !isFilled(obj.amount) || isNaN(parseFloat(obj.amount))) {
    return false;
  }
  return (
    (countDecimals(obj.amount) === 3 && obj.unit === 'SP') ||
    (countDecimals(obj.amount) === 6 && obj.unit === 'VESTS')
  );
};

/**
 * Check if vote weight is valid (-10000 to 10000)
 */
const isFilledWeight = (obj: unknown): boolean => {
  return (
    isFilled(obj) &&
    !isNaN(Number(obj)) &&
    Number(obj) >= -10000 &&
    Number(obj) <= 10000 &&
    Number(obj) === Math.floor(Number(obj))
  );
};

/**
 * Check if currency is STEEM or SBD
 */
const isFilledCurrency = (obj: unknown): obj is string => {
  return typeof obj === 'string' && isFilled(obj) && (obj === 'STEEM' || obj === 'SBD');
};

/**
 * Check if key type is valid
 */
const isFilledKey = (obj: unknown): obj is string => {
  if (typeof obj !== 'string' || !isFilled(obj)) {
    return false;
  }
  const lower = obj.toLowerCase();
  return lower === 'memo' || lower === 'active' || lower === 'posting';
};

/**
 * Check if add account keys are valid
 */
const isFilledKeys = (obj: unknown): boolean => {
  if (typeof obj !== 'object' || !obj) {
    return false;
  }
  const keys = Object.keys(obj);
  if (!keys.length) {
    return false;
  }
  return keys.includes('posting') || keys.includes('active') || keys.includes('memo');
};

/**
 * Check if comment options are valid
 */
const isCustomOptions = (obj: {
  type?: unknown;
  comment_options?: unknown;
  username?: unknown;
  permlink?: unknown;
}): boolean => {
  if (obj.comment_options === '' || !obj.comment_options) {
    return true;
  }
  if (typeof obj.comment_options !== 'string') {
    return false;
  }
  try {
    const comment_options = JSON.parse(obj.comment_options) as Record<string, unknown>;
    if (comment_options.author !== obj.username || comment_options.permlink !== obj.permlink) {
      return false;
    }
    return (
      'max_accepted_payout' in comment_options &&
      'percent_steem_dollars' in comment_options &&
      'allow_votes' in comment_options &&
      'allow_curation_rewards' in comment_options &&
      'extensions' in comment_options
    );
  } catch {
    return false;
  }
};

/**
 * Count decimal places in a number string (ignoring asset symbols)
 */
const countDecimals = (nb: string): number => {
  const numberPart = nb.split(' ')[0];
  const parts = numberPart.split('.');
  return parts[1] === undefined ? 0 : parts[1].length;
};

/**
 * Format error message for display
 */
export const beautifyErrorMessage = (err: SteemErrorMessage): string | null => {
  if (!err) {
    return null;
  }
  let error: string;
  if (err.message.includes('xception:')) {
    error = err.message.split('xception:').pop()?.replace('.rethrow', '.') || '';
  } else if (err.message.includes(':')) {
    error = err.message.split(':').pop() || '';
  } else {
    error = err.message;
  }
  if (error.replace(' ', '') === '') {
    return translate('request.error.unknown');
  }
  return `${translate('request.error.ops')} : ${error}`;
};

/**
 * Place the active account first while preserving relative order for remaining accounts
 * so omitted request usernames default to the currently selected wallet account.
 */
export const prioritizeActiveAccount = <T extends {name: string}>(
  accounts: T[],
  activeAccountName?: string | null,
): T[] => {
  if (!activeAccountName || accounts.length <= 1) {
    return accounts;
  }
  const activeAccount = accounts.find(account => account.name === activeAccountName);
  const [firstAccount] = accounts;
  if (!activeAccount || firstAccount === activeAccount) {
    return accounts;
  }
  return [activeAccount, ...accounts.filter(account => account !== activeAccount)];
};

/**
 * Sleep utility
 */
export const sleep = (ms: number): Promise<void> => {
  return new Promise(resolve => {
    setTimeout(resolve, ms);
  });
};
