/**
 * RPC Error Parser
 *
 * Converts raw Steem blockchain RPC error messages into
 * human-readable, user-friendly error messages.
 *
 * Raw RPC errors are cryptic JSON blobs like:
 *   "available >= -delta: Account xxx does not have sufficient funds..."
 *
 * This module extracts meaning and returns clean messages like:
 *   "Insufficient balance. You have 0.622 STEEM but tried to use 1.000 STEEM."
 */

/**
 * Parsed error result with title + message for dialog display
 */
export interface ParsedError {
  title: string;
  message: string;
}

/**
 * Map Steem NAI (Numeric Asset Identifier) to human-readable currency
 */
const NAI_MAP: Record<string, string> = {
  '@@000000021': 'STEEM',
  '@@000000013': 'SBD',
  '@@000000037': 'VESTS',
};

/**
 * Convert a raw amount + precision + nai object to readable string
 * e.g. {"amount":"622","precision":3,"nai":"@@000000021"} → "0.622 STEEM"
 */
const formatNaiAmount = (obj: {amount: string; precision: number; nai: string}): string => {
  const raw = parseInt(obj.amount, 10);
  const divisor = Math.pow(10, obj.precision);
  const value = Math.abs(raw / divisor).toFixed(obj.precision);
  const currency = NAI_MAP[obj.nai] || 'tokens';
  return `${value} ${currency}`;
};

/**
 * Try to extract JSON objects from an error string
 */
const extractJsonObjects = (str: string): Record<string, unknown>[] => {
  const results: Record<string, unknown>[] = [];
  const regex = /\{[^{}]+\}/g;
  let match;
  while ((match = regex.exec(str)) !== null) {
    try {
      const parsed: unknown = JSON.parse(match[0].replace(/"/g, '"').replace(/"/g, '"'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        results.push(parsed as Record<string, unknown>);
      }
    } catch {
      try {
        const parsed: unknown = JSON.parse(match[0]);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          results.push(parsed as Record<string, unknown>);
        }
      } catch {
        // Ignore unparseable JSON string candidate
      }
    }
  }
  return results;
};

/**
 * Parse a raw RPC error into a user-friendly message
 */
export const parseRPCError = (rawError: string, operationType?: string): ParsedError => {
  let error = rawError || '';
  try {
    const parsed = JSON.parse(error) as {
      message?: string;
      error?: {message?: string; data?: {message?: string; stack?: {format?: string}[]}};
    };
    if (parsed.error?.data?.stack?.length) {
      const stackMsgs = parsed.error.data.stack
        .map(s => s.format)
        .filter(Boolean)
        .join('; ');
      error = `${parsed.error.message || ''} ${stackMsgs} ${error}`;
    } else if (parsed.error?.message) {
      error = `${parsed.error.message} ${error}`;
    } else if (parsed.message) {
      error = `${parsed.message} ${error}`;
    }
  } catch {
    // rawError is plain text, use as-is
  }
  const errorLower = error.toLowerCase();

  // ─── Insufficient Funds ─────────────────────────────────────────
  if (
    errorLower.includes('does not have sufficient funds') ||
    errorLower.includes('insufficient')
  ) {
    const jsonObjects = extractJsonObjects(error);
    const isNaiAmount = (
      obj: Record<string, unknown>,
    ): obj is {amount: string; precision: number; nai: string} => {
      return (
        typeof obj.amount === 'string' &&
        typeof obj.precision === 'number' &&
        typeof obj.nai === 'string'
      );
    };
    if (jsonObjects.length >= 2 && isNaiAmount(jsonObjects[0]) && isNaiAmount(jsonObjects[1])) {
      const required = formatNaiAmount(jsonObjects[0]);
      const available = formatNaiAmount(jsonObjects[1]);
      return {
        title: 'Insufficient Balance',
        message: `Your account doesn't have enough funds.\n\nRequired: ${required}\nAvailable: ${available}`,
      };
    }
    // Fallback without parsed amounts
    const accountMatch = /Account\s+(\S+)\s+does not/i.exec(error);
    const account = accountMatch ? `@${accountMatch[1]}` : 'Your account';
    return {
      title: 'Insufficient Balance',
      message: `${account} doesn't have enough funds for this operation.`,
    };
  }

  // ─── Missing Authority (exact RPC format) ─────────────────────
  // Real RPC returns: "Missing Active Authority alice auth={...}"
  if (
    errorLower.includes('missing active authority') ||
    errorLower.includes('missing required active authority')
  ) {
    return {
      title: 'Active Key Required',
      message: 'This operation needs your Active key.\n\nAdd it via Settings → Manage Accounts.',
    };
  }
  if (
    errorLower.includes('missing posting authority') ||
    errorLower.includes('missing required posting authority')
  ) {
    return {
      title: 'Posting Key Required',
      message: 'This operation needs your Posting key.\n\nAdd it via Settings → Manage Accounts.',
    };
  }
  if (
    errorLower.includes('missing required owner authority') ||
    errorLower.includes('missing owner authority')
  ) {
    return {
      title: 'Owner Key Required',
      message:
        'This operation requires your Owner key. If you have not imported it, add it via Settings → Manage Accounts.',
    };
  }
  if (errorLower.includes('missing') && errorLower.includes('authority')) {
    return {
      title: 'Missing Key',
      message: 'Your account does not have the required key for this operation.',
    };
  }

  // ─── Self-Operation Errors ─────────────────────────────────────
  if (
    errorLower.includes('delegator != delegatee') ||
    (errorLower.includes('cannot delegate') && errorLower.includes('yourself'))
  ) {
    return {
      title: 'Cannot Delegate to Yourself',
      message: 'You cannot delegate Steem Power to your own account.',
    };
  }
  if (errorLower.includes('proxy != account') || errorLower.includes('cannot proxy to self')) {
    return {
      title: 'Cannot Proxy to Yourself',
      message: 'You cannot set yourself as your own voting proxy.',
    };
  }
  if (
    errorLower.includes('from != to') ||
    (errorLower.includes('transfer') && errorLower.includes('yourself'))
  ) {
    return {
      title: 'Cannot Transfer to Yourself',
      message: 'Sender and recipient cannot be the same account.',
    };
  }

  // ─── Account Not Found ──────────────────────────────────────────
  if (errorLower.includes('does not exist') || errorLower.includes('account not found')) {
    const accountMatch = /(?:Account|account)\s+(\S+)/.exec(error);
    const account = accountMatch ? `@${accountMatch[1]}` : 'The specified account';
    return {
      title: 'Account Not Found',
      message: `${account} doesn't exist on the Steem blockchain.\n\nPlease check the username.`,
    };
  }

  // ─── Zero / Negative Amount Errors ──────────────────────────────
  if (
    errorLower.includes('amount.amount > 0') ||
    errorLower.includes('must be positive') ||
    errorLower.includes('amount must be')
  ) {
    return {
      title: 'Invalid Amount',
      message: 'Amount must be greater than zero.',
    };
  }

  // ─── Bandwidth / Resource Credits ───────────────────────────────
  if (
    errorLower.includes('bandwidth') ||
    errorLower.includes('resource credit') ||
    errorLower.includes('rc_plugin')
  ) {
    return {
      title: 'Not Enough Resources',
      message:
        'Your account has run out of bandwidth.\n\nWait a few hours for it to recharge, or power up more STEEM.',
    };
  }

  // ─── Duplicate Transaction ──────────────────────────────────────
  if (errorLower.includes('duplicate transaction') || errorLower.includes('already submitted')) {
    return {
      title: 'Duplicate Transaction',
      message:
        'This exact transaction was already submitted.\n\nChange the amount or memo slightly if you intend to repeat it.',
    };
  }

  // ─── Vote Errors ────────────────────────────────────────────────
  if (errorLower.includes('already voted') || errorLower.includes('you have already voted')) {
    return {
      title: 'Already Voted',
      message:
        'You already voted on this post.\n\nYou can change your vote weight or remove your vote.',
    };
  }
  if (errorLower.includes('voter has used the maximum number')) {
    return {
      title: 'Vote Limit Reached',
      message: 'You have reached the daily vote limit. Please wait before voting again.',
    };
  }
  if (
    errorLower.includes('weight is not a steemit percentage') ||
    errorLower.includes('steem_100_percent')
  ) {
    return {
      title: 'Invalid Vote Weight',
      message: 'Vote weight must be between -100% and 100%.',
    };
  }
  if (
    errorLower.includes('comment not found') ||
    (errorLower.includes('comment') && errorLower.includes('does not exist'))
  ) {
    return {
      title: 'Post Not Found',
      message: "The post or comment you tried to vote on doesn't exist or was deleted.",
    };
  }

  // ─── Comment / Post Errors ──────────────────────────────────────
  if (
    errorLower.includes('comment_cashout_duration') ||
    errorLower.includes('comment is past payout')
  ) {
    return {
      title: 'Post Expired',
      message: 'This post has passed its payout window and can no longer receive votes.',
    };
  }
  if (
    errorLower.includes('you may only comment once every') ||
    errorLower.includes('steem_min_reply_interval')
  ) {
    return {
      title: 'Too Fast',
      message: 'Please wait a few seconds before posting another comment.',
    };
  }

  // ─── Delegation Errors ──────────────────────────────────────────
  if (
    (errorLower.includes('delegation') || errorLower.includes('delegat')) &&
    errorLower.includes('insufficient')
  ) {
    return {
      title: 'Insufficient Steem Power',
      message:
        'Not enough available Steem Power for this delegation.\n\nYour own SP minus existing delegations may not cover this amount.',
    };
  }
  if (errorLower.includes('delegation') && errorLower.includes('minimum')) {
    return {
      title: 'Delegation Too Small',
      message: 'The delegation amount is below the minimum required by the network.',
    };
  }

  // ─── Power Down Errors ──────────────────────────────────────────
  if (
    errorLower.includes('sufficient steem power for withdraw') ||
    (errorLower.includes('vesting_shares') && errorLower.includes('withdraw'))
  ) {
    return {
      title: 'Insufficient Steem Power',
      message:
        'Not enough Steem Power available.\n\nYour outgoing delegations are subtracted from your available SP for withdrawal.',
    };
  }
  if (errorLower.includes('vesting withdraw') && errorLower.includes('cannot be negative')) {
    return {
      title: 'Invalid Power Down',
      message: 'The power down amount must be greater than zero.',
    };
  }

  // ─── Savings Errors ────────────────────────────────────────────
  if (
    errorLower.includes('savings') &&
    (errorLower.includes('insufficient') || errorLower.includes('does not have sufficient'))
  ) {
    return {
      title: 'Insufficient Savings',
      message: 'Your savings balance is too low for this withdrawal.',
    };
  }

  // ─── Convert Errors ─────────────────────────────────────────────
  if (errorLower.includes('convert') && errorLower.includes('insufficient')) {
    return {
      title: 'Insufficient SBD',
      message: 'Your SBD balance is too low for this conversion.',
    };
  }

  // ─── Network / Connection Errors ────────────────────────────────
  if (
    errorLower.includes('network') ||
    errorLower.includes('timeout') ||
    errorLower.includes('econnrefused') ||
    errorLower.includes('enotfound') ||
    errorLower.includes('fetch failed') ||
    errorLower.includes('nodes failed')
  ) {
    return {
      title: 'Connection Error',
      message:
        'Could not reach the Steem network.\n\nCheck your internet connection and try again.',
    };
  }

  // ─── Witness Vote Errors ────────────────────────────────────────
  if (errorLower.includes('witness') && errorLower.includes('max_voted_witnesses')) {
    return {
      title: 'Witness Vote Limit',
      message: 'You already voted for the max 30 witnesses.\n\nRemove one to add a new one.',
    };
  }

  // ─── Key Decrypt Errors ─────────────────────────────────────────
  if (errorLower.includes('decrypt') || errorLower.includes('unable to load script')) {
    return {
      title: 'Key Error',
      message: 'Failed to decrypt your key. Please try unlocking your wallet again.',
    };
  }

  // ─── User Cancel ────────────────────────────────────────────────
  if (errorLower.includes('user_cancel') || errorLower.includes('canceled by the user')) {
    return {
      title: 'Cancelled',
      message: 'Operation was cancelled.',
    };
  }

  // ─── Generic Fallback ──────────────────────────────────────────
  // Extract the most useful part of the RPC error if possible
  const rpcMatch = /RPCError:\s*(.+?)(?:\]|$)/.exec(error);
  const cleanMessage = rpcMatch ? rpcMatch[1].trim() : error;

  // Remove JSON blobs from the message for readability
  const readableMessage = cleanMessage
    .replace(/\{[^}]+\}/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  const opLabel = operationType
    ? operationType.charAt(0).toUpperCase() + operationType.slice(1)
    : 'Operation';

  return {
    title: `${opLabel} Failed`,
    message: readableMessage || 'An unexpected error occurred. Please try again.',
  };
};
