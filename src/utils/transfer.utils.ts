/**
 * Transfer Utilities
 *
 * Shared validation, sanitization, and helper functions
 * for Phase 2 transaction screens (Transfer, Receive, PowerUp).
 */

const STEEM_POWER_RESERVE = 5;

export const subtractSteemPowerReserve = (sp: string): number =>
  Math.max(0, (parseFloat(sp) || 0) - STEEM_POWER_RESERVE);

// Known exchange accounts that require a memo
const EXCHANGE_ACCOUNTS = [
  'bittrex',
  'poloniex',
  'openledger-dex',
  'deepcrypto8',
  'binance-hot',
  'huobi-pro',
  'upbit-exchange',
  'blocktrades',
  'ionomy',
  'mxchive',
  'gopax',
  'probit-exchange',
  'hot.dunamu',
];

// --------------------------------------------------
// Amount Sanitization
// --------------------------------------------------

/**
 * Sanitizes a numeric amount input for Steem (max 3 decimal places).
 * Allows only digits and a single decimal point.
 *
 * @param text - Raw input text
 * @returns Sanitized amount string
 */
export const sanitizeAmount = (text: string): string => {
  // Remove anything that isn't a digit or dot
  let cleaned = text.replace(/[^0-9.]/g, '');

  // Allow only one decimal point
  const dotIndex = cleaned.indexOf('.');
  if (dotIndex !== -1) {
    cleaned = cleaned.slice(0, dotIndex + 1) + cleaned.slice(dotIndex + 1).replace(/\./g, '');
  }

  // Limit to 3 decimal places (Steem precision)
  if (dotIndex !== -1 && cleaned.length - dotIndex > 4) {
    cleaned = cleaned.slice(0, dotIndex + 4);
  }

  // Remove leading zeros (but keep "0." pattern)
  if (cleaned.length > 1 && cleaned.startsWith('0') && cleaned[1] !== '.') {
    cleaned = cleaned.replace(/^0+/, '') || '0';
  }

  return cleaned;
};

// --------------------------------------------------
// Username Sanitization
// --------------------------------------------------

/**
 * Sanitizes a Steem username input.
 * Steem usernames: lowercase, 3-16 chars, a-z, 0-9, dot, dash.
 *
 * @param text - Raw input text
 * @returns Sanitized username
 */
export const sanitizeUsername = (text: string): string => {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9.-]/g, '');
};

// --------------------------------------------------
// Transfer Warnings
// --------------------------------------------------

export interface TransferWarning {
  type: 'exchange' | 'selfTransfer' | 'keyInMemo' | 'emptyMemo';
  severity: 'warning' | 'info';
  message: string;
}

/**
 * Analyzes a transfer and returns applicable warnings.
 *
 * @param from - Sender username
 * @param to - Recipient username
 * @param memo - Transfer memo
 * @returns Array of warnings (empty if none)
 */
export const getTransferWarnings = (from: string, to: string, memo: string): TransferWarning[] => {
  const warnings: TransferWarning[] = [];

  // 1. Self-transfer
  if (from.length > 0 && to.length > 0 && from.toLowerCase() === to.toLowerCase()) {
    warnings.push({
      type: 'selfTransfer',
      severity: 'info',
      message: 'You are sending to yourself.',
    });
  }

  // 2. Exchange without memo
  if (to && EXCHANGE_ACCOUNTS.includes(to.toLowerCase()) && (!memo || memo.trim().length === 0)) {
    warnings.push({
      type: 'exchange',
      severity: 'warning',
      message:
        'This account belongs to an exchange. Sending without a memo may result in lost funds.',
    });
  }

  // 3. Private key in memo (uncompressed WIF 5... or compressed WIF K... / L...)
  if (memo && (/\b5[a-zA-Z0-9]{50}\b/.test(memo) || /\b[KL][a-zA-Z0-9]{51}\b/.test(memo))) {
    warnings.push({
      type: 'keyInMemo',
      severity: 'warning',
      message: 'Your memo appears to contain a private key. Private keys should NEVER be shared.',
    });
  }

  return warnings;
};

// --------------------------------------------------
// Error Beautification
// --------------------------------------------------

/**
 * Maps raw blockchain error messages to user-friendly text.
 * Used by all transaction and governance screens.
 *
 * @param error - Raw error from broadcast
 * @returns User-friendly error message
 */
export const beautifyTransferError = (error: unknown): string => {
  let msg = 'Unknown error';
  if (typeof error === 'string') {
    msg = error;
  } else if (error instanceof Error) {
    msg = error.message;
  } else if (
    error !== null &&
    typeof error === 'object' &&
    'message' in error &&
    typeof (error as Record<string, unknown>).message === 'string'
  ) {
    msg = (error as Record<string, unknown>).message as string;
  } else if (typeof error === 'number' || typeof error === 'boolean') {
    msg = String(error);
  }

  // --- Balance / Amount ---
  if (msg.includes('insufficient funds') || msg.includes('Insufficient balance')) {
    return 'Insufficient balance for this transaction.';
  }
  if (msg.includes('Cannot transfer a negative amount')) {
    return 'Amount must be greater than zero.';
  }
  if (msg.includes('Amount to transfer must be nonzero')) {
    return 'Amount must be greater than zero.';
  }
  if (msg.includes('STEEM_MIN_ACCOUNT_CREATION_FEE')) {
    return 'Amount is below the minimum required.';
  }

  // --- Authority / Keys ---
  if (
    msg.includes('Missing Active Authority') ||
    msg.includes('missing required active authority')
  ) {
    return 'The active key is missing or incorrect.';
  }
  if (
    msg.includes('Missing Posting Authority') ||
    msg.includes('missing required posting authority')
  ) {
    return 'The posting key is missing or incorrect.';
  }

  // --- Witness / Proxy / Governance --- (check before generic "does not exist" match)
  if (
    msg.includes('Already voted for witness') ||
    msg.includes('already voted') ||
    msg.includes('Vote currently exists')
  ) {
    return 'You have already voted for this witness.';
  }
  if (msg.includes('Vote does not exist')) {
    return 'You have not voted for this witness.';
  }
  if (msg.includes('Cannot proxy to yourself')) {
    return 'You cannot set yourself as a witness proxy.';
  }
  if (msg.includes('Account has already voted')) {
    return 'You have already voted on this proposal.';
  }
  if (msg.includes('STEEM_MAX_PROXY_RECURSION_DEPTH') || msg.includes('proxy loop')) {
    return 'Proxy chain is too deep. Choose a different proxy.';
  }
  if (msg.includes('Cannot find witness')) {
    return 'The specified witness could not be found.';
  }

  // --- Account existence ---
  if (msg.includes('account does not exist') || msg.includes('does not exist')) {
    return 'The specified account does not exist on the Steem blockchain.';
  }

  // --- Savings ---
  if (msg.includes('request_id') && msg.includes('already used')) {
    return 'This withdrawal request ID is already in use. Please try again.';
  }

  // --- Network ---
  if (
    msg.includes('timeout') ||
    msg.includes('ECONNREFUSED') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT') ||
    msg.includes('Network request failed') ||
    msg.includes('network') ||
    msg.includes('Failed to fetch')
  ) {
    return 'Network error. Please check your connection and try again.';
  }

  // --- Resource Credits ---
  if (msg.includes('bandwidth') || msg.includes('RC') || msg.includes('rc_plugin')) {
    return 'Not enough Resource Credits. Try again later.';
  }

  // Fallback: strip technical junk
  const clean = msg.replace(/Assert Exception.*?:\s*/i, '').replace(/itr != idx.*$/i, '');
  return clean.length > 120 ? clean.slice(0, 120) + '...' : clean;
};

// --------------------------------------------------
// Amount Formatting for Broadcast
// --------------------------------------------------

/**
 * Formats an amount string for Steem broadcast.
 * Ensures exactly 3 decimal places and currency suffix.
 *
 * @param amount - Numeric amount string
 * @param currency - 'STEEM' or 'SBD'
 * @returns Formatted amount (e.g. '1.000 STEEM')
 */
export const formatAmountForBroadcast = (amount: string, currency: 'STEEM' | 'SBD'): string => {
  const num = parseFloat(amount);
  if (isNaN(num) || num <= 0 || !Number.isFinite(num)) {
    return `0.000 ${currency}`;
  }
  return `${num.toFixed(3)} ${currency}`;
};

/**
 * Validates that an amount is a positive number within balance.
 *
 * @param amount - Amount string
 * @param maxBalance - Maximum available balance
 * @returns Error message or null if valid
 */
export const validateAmount = (amount: string, maxBalance: number): string | null => {
  if (!amount || amount.trim() === '') {
    return 'Please enter an amount.';
  }
  const trimmed = amount.trim();
  const parts = trimmed.split('.');
  const isDigitsOnly = (str: string) => str.length > 0 && /^\d+$/.test(str);
  const validFormat =
    parts.length === 1
      ? isDigitsOnly(parts[0])
      : parts.length === 2 &&
        isDigitsOnly(parts[0]) &&
        isDigitsOnly(parts[1]) &&
        parts[1].length <= 3;
  if (!validFormat) {
    return 'Invalid amount format. Maximum 3 decimal places allowed.';
  }
  const num = parseFloat(trimmed);
  if (isNaN(num) || num <= 0 || !Number.isFinite(num)) {
    return 'Amount must be greater than zero.';
  }
  if (num > maxBalance) {
    return 'Insufficient balance.';
  }
  return null;
};

export default {
  sanitizeAmount,
  sanitizeUsername,
  getTransferWarnings,
  beautifyTransferError,
  formatAmountForBroadcast,
  validateAmount,
  EXCHANGE_ACCOUNTS,
};
