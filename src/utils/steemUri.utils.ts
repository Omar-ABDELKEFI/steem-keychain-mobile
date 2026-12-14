/**
 * Steem URI Parser
 *
 * Parses steem:// protocol URIs and converts them to operations.
 * Based on the steem-uri standard.
 */

import {
  KeychainRequest,
  KeychainRequestTypes,
  KeychainKeyTypes,
} from '@/shared/types/keychain.interface';
import {Logger} from '@/services/logging';

/**
 * Normalize a Steem account name.
 * Steem account names are ALWAYS lowercase by protocol rules.
 * This trims whitespace and forces lowercase to prevent
 * "is_valid_account_name" errors from the blockchain.
 */
const n = (name: string | undefined): string => (name || '').trim().toLowerCase();

const parseKeyType = (raw?: string): KeychainKeyTypes => {
  const normalized = raw?.toLowerCase();
  return (
    Object.values(KeychainKeyTypes).find(k => k.toLowerCase() === normalized) ??
    KeychainKeyTypes.Posting
  );
};

/**
 * Parse a steem:// URI and return a KeychainRequest
 */
export const parseSteemUri = (uri: string): KeychainRequest | null => {
  try {
    // Validate URI starts with steem://
    if (!uri.startsWith('steem://')) {
      return null;
    }

    // Remove protocol prefix
    const path = uri.substring(8);

    // Parse operation type and params
    const questionIndex = path.indexOf('?');
    const operation = questionIndex === -1 ? path : path.substring(0, questionIndex);
    const queryString = questionIndex === -1 ? '' : path.substring(questionIndex + 1);
    const params = parseQueryString(queryString);

    if (operation.startsWith('@') || operation.startsWith('%40')) {
      const recipient = operation.replace(/^(@|%40)/, '');
      let transferAmount = params.amount || '';
      let transferCurrency = params.currency || 'STEEM';
      if (transferAmount.includes(' ')) {
        const parts = transferAmount.split(' ');
        transferAmount = parts[0];
        transferCurrency = parts[1] || transferCurrency;
      }
      return {
        type: KeychainRequestTypes.transfer,
        username: n(params.from),
        to: n(recipient || params.to),
        amount: transferAmount,
        memo: params.memo || '',
        currency: transferCurrency,
        enforce: params.enforce === 'true',
      } as KeychainRequest;
    }

    switch (operation) {
      case 'sign':
        if (params.message || params.msg) {
          return {
            type: KeychainRequestTypes.signBuffer,
            username: n(params.username || params.account),
            message: params.message || params.msg || '',
            method: parseKeyType(params.keyType || params.method),
          } as KeychainRequest;
        }
        return parseSignOperation(params);

      case 'signBuffer':
      case 'sign-buffer':
        // Handle signBuffer for authentication/login
        return {
          type: KeychainRequestTypes.signBuffer,
          username: n(params.username || params.account),
          message: params.message || params.msg || '',
          method: parseKeyType(params.keyType || params.method),
        } as KeychainRequest;

      case 'transfer': {
        // Parse amount - may be "1.000 STEEM" or just "1.000"
        let transferAmount = params.amount || '';
        let transferCurrency = params.currency || 'STEEM';
        if (transferAmount.includes(' ')) {
          const parts = transferAmount.split(' ');
          transferAmount = parts[0];
          transferCurrency = parts[1] || transferCurrency;
        }
        return {
          type: KeychainRequestTypes.transfer,
          username: n(params.from),
          to: n(params.to),
          amount: transferAmount,
          memo: params.memo || '',
          currency: transferCurrency,
          enforce: params.enforce === 'true',
        } as KeychainRequest;
      }

      case 'delegate':
        return {
          type: KeychainRequestTypes.delegation,
          username: n(params.from),
          delegatee: n(params.to),
          amount: params.amount || '',
          unit: 'SP',
        } as KeychainRequest;

      case 'vote': {
        const rawWeight = parseInt(params.weight || '10000', 10);
        const safeWeight = Number.isFinite(rawWeight)
          ? Math.max(-10000, Math.min(10000, rawWeight))
          : 10000;
        return {
          type: KeychainRequestTypes.vote,
          username: n(params.voter),
          author: n(params.author),
          permlink: params.permlink || '',
          weight: safeWeight,
        } as KeychainRequest;
      }

      case 'follow':
        return {
          type: KeychainRequestTypes.custom,
          username: n(params.follower),
          method: KeychainKeyTypes.Posting,
          id: 'follow',
          json: JSON.stringify([
            'follow',
            {
              follower: n(params.follower),
              following: n(params.following),
              what: ['blog'],
            },
          ]),
          display_msg: `Follow @${n(params.following)}`,
        } as KeychainRequest;

      case 'unfollow':
        return {
          type: KeychainRequestTypes.custom,
          username: n(params.follower),
          method: KeychainKeyTypes.Posting,
          id: 'follow',
          json: JSON.stringify([
            'follow',
            {
              follower: n(params.follower),
              following: n(params.following),
              what: [],
            },
          ]),
          display_msg: `Unfollow @${n(params.following)}`,
        } as KeychainRequest;

      case 'reblog':
        return {
          type: KeychainRequestTypes.custom,
          username: n(params.account),
          method: KeychainKeyTypes.Posting,
          id: 'follow',
          json: JSON.stringify([
            'reblog',
            {
              account: n(params.account),
              author: n(params.author),
              permlink: params.permlink,
            },
          ]),
          display_msg: `Reblog post by @${n(params.author)}`,
        } as KeychainRequest;

      case 'witness-vote':
        return {
          type: KeychainRequestTypes.witnessVote,
          username: n(params.account),
          witness: n(params.witness),
          vote: params.approve !== 'false',
        } as KeychainRequest;

      case 'power-up':
        return {
          type: KeychainRequestTypes.powerUp,
          username: n(params.from),
          recipient: n(params.to || params.from),
          steem: params.amount || '',
        } as KeychainRequest;

      case 'power-down':
        return {
          type: KeychainRequestTypes.powerDown,
          username: n(params.account),
          steem_power: params.amount || '',
        } as KeychainRequest;

      case 'post':
      case 'comment':
        // Handle post/comment operations via deep link
        return {
          type: KeychainRequestTypes.post,
          username: n(params.username),
          title: params.title || '',
          body: params.body || '',
          parent_perm: params.parent_perm || params.parentPermlink || '',
          parent_username: n(params.parent_username || params.parentAuthor) || null,
          json_metadata: params.json_metadata || '{}',
          permlink: params.permlink || '',
          comment_options: params.comment_options || null,
        } as KeychainRequest;

      case 'broadcast':
        // Handle broadcast operations for custom operations
        return {
          type: KeychainRequestTypes.broadcast,
          username: n(params.username),
          operations: params.operations || '[]',
          method: parseKeyType(params.keyType),
        } as KeychainRequest;

      default:
        Logger.debug('Unknown steem:// operation', {operation});
        return null;
    }
  } catch (error) {
    if (__DEV__) {
      Logger.error('Error parsing steem URI', error);
    }
    return null;
  }
};

const safeDecodeURIComponent = (str: string): string => {
  try {
    return decodeURIComponent(str.replace(/\+/g, ' '));
  } catch {
    return str.replace(/\+/g, ' ');
  }
};

/**
 * Parse sign operation from URI
 */
const parseSignOperation = (params: Record<string, string>): KeychainRequest | null => {
  const encodedOps = params.ops || params.operations;
  if (!encodedOps) {
    return null;
  }

  try {
    const decoded = safeDecodeURIComponent(encodedOps);
    const parsed: unknown = JSON.parse(decoded);
    const ops: unknown[] = Array.isArray(parsed) ? parsed : [parsed];
    return {
      type: KeychainRequestTypes.broadcast,
      username: n(params.account || params.username),
      operations: ops,
      method: parseKeyType(params.keyType || params.method || 'Active'),
    } as KeychainRequest;
  } catch {
    return null;
  }
};

/**
 * Parse query string into key-value pairs
 */
const parseQueryString = (queryString: string): Record<string, string> => {
  const params: Record<string, string> = {};
  if (!queryString) {
    return params;
  }

  const pairs = queryString.split('&');
  for (const pair of pairs) {
    const eqIndex = pair.indexOf('=');
    if (eqIndex !== -1) {
      const key = pair.substring(0, eqIndex);
      const value = pair.substring(eqIndex + 1);
      params[safeDecodeURIComponent(key)] = safeDecodeURIComponent(value);
    }
  }
  return params;
};

/**
 * Build a steem:// URI from operation parameters
 */
export const buildSteemUri = (
  operation: string,
  params: Record<string, string | number | boolean>,
): string => {
  const queryParts: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      queryParts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
    }
  }
  return `steem://${operation}${queryParts.length > 0 ? '?' + queryParts.join('&') : ''}`;
};

/**
 * Check if a URL is a steem:// URI
 */
export const isSteemUri = (url: string): boolean => {
  return url.startsWith('steem://');
};

/**
 * Validate a steem:// URI format
 */
export const validateSteemUri = (uri: string): boolean => {
  if (!isSteemUri(uri)) {
    return false;
  }
  const request = parseSteemUri(uri);
  return request !== null;
};
