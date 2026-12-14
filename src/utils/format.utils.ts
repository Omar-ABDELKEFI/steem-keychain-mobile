/**
 * Format Utilities
 *
 * Common formatting functions for displaying numbers, balances, and text.
 */

/**
 * Add commas to a number string for readability
 */
export const withCommas = (nb: string, decimals = 3): string => {
  const parsed = parseFloat(nb);
  if (isNaN(parsed) || !Number.isFinite(parsed)) {
    return '0' + (decimals > 0 ? '.' + '0'.repeat(decimals) : '');
  }
  const fixedStr = parsed.toFixed(decimals);
  const [intPart, decPart] = fixedStr.split('.');
  const isNegative = intPart.startsWith('-');
  const digits = isNegative ? intPart.slice(1) : intPart;
  let formatted = '';
  for (let i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 === 0) {
      formatted += ',';
    }
    formatted += digits.charAt(i);
  }
  return (
    (isNegative ? '-' : '') +
    formatted +
    (decPart !== undefined && decimals > 0 ? `.${decPart}` : '')
  );
};

/**
 * Format a balance for display
 * Shows 0 decimals for large numbers, 3 decimals otherwise
 */
export const formatBalance = (balance: number | string): string => {
  const numBalance = typeof balance === 'string' ? parseFloat(balance) : balance;
  if (isNaN(numBalance)) {
    return '0.000';
  }

  if (numBalance > 1000 || numBalance < -1000) {
    return withCommas(numBalance.toString(), 0);
  }
  return withCommas(numBalance.toString(), 3);
};

/**
 * Format a balance with currency
 */
export const formatBalanceCurrency = (balanceStr: string): string => {
  const parts = balanceStr.split(' ');
  const balance = parseFloat(parts[0].replace(/,/g, ''));
  const currency = parts[1] || '';
  return `${formatBalance(balance)} ${currency}`.trim();
};

/**
 * Get clean numeric value from formatted string
 */
export const getCleanAmountValue = (numberWithComma: string): string => {
  return numberWithComma.split(' ')[0].replace(/,/g, '');
};

/**
 * Capitalize first letter of a string
 */
export const capitalize = (str: string): string => str.charAt(0).toUpperCase() + str.slice(1);

/**
 * Add spaces before capital letters in camelCase
 */
export const wordsFromCamelCase = (sentence: string): string => {
  return sentence.split(/(?=[A-Z])/).join(' ');
};

/**
 * Format a number with sign prefix
 */
export const signedNumber = (nb: number): string =>
  nb > 0 ? `+ ${String(nb)}` : nb.toString().replace('-', '- ');

/**
 * Format timestamp to relative time
 */
export const formatTimeAgo = (timestamp: string | Date): string => {
  const date = typeof timestamp === 'string' ? new Date(timestamp) : timestamp;
  const now = new Date();
  const diff = now.getTime() - date.getTime();

  const minutes = Math.floor(diff / (1000 * 60));
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (minutes < 1) {
    return 'Just now';
  }
  if (minutes < 60) {
    return `${String(minutes)}m ago`;
  }
  if (hours < 24) {
    return `${String(hours)}h ago`;
  }
  if (days < 7) {
    return `${String(days)}d ago`;
  }

  return date.toLocaleDateString();
};

/**
 * Truncate string with ellipsis
 */
export const truncateString = (str: string, maxLength: number): string => {
  if (str.length <= maxLength) {
    return str;
  }
  return str.slice(0, maxLength - 3) + '...';
};

/**
 * Format percentage
 */
export const formatPercentage = (value: number, decimals = 2): string => {
  return `${value.toFixed(decimals)}%`;
};

/**
 * Format large numbers with abbreviations (K, M, B)
 */
export const formatLargeNumber = (num: number): string => {
  if (num >= 1e9) {
    return `${(num / 1e9).toFixed(2)}B`;
  }
  if (num >= 1e6) {
    return `${(num / 1e6).toFixed(2)}M`;
  }
  if (num >= 1e3) {
    return `${(num / 1e3).toFixed(2)}K`;
  }
  return num.toFixed(2);
};

/**
 * Currencies that use 0 decimal places (values are large numbers per 1 USD)
 */
const ZERO_DECIMAL_CURRENCIES = new Set([
  'JPY',
  'KRW',
  'VND',
  'IDR',
  'CLP',
  'COP',
  'HUF',
  'ISK',
  'KHR',
  'LAK',
  'MMK',
  'PYG',
  'UGX',
  'UZS',
]);

/**
 * Currencies where the symbol appears after the amount (postfixed).
 */
const FORMAT_POSTFIX_CURRENCIES = new Set([
  'SEK',
  'NOK',
  'DKK',
  'ISK',
  'CZK',
  'PLN',
  'HRK',
  'RON',
  'HUF',
  'TRY',
  'RUB',
  'UAH',
  'BRL',
]);

/**
 * Format a value in a specific currency.
 *
 * @param amountUsd - Amount in USD
 * @param currencySymbol - Display symbol (e.g., '€', '¥', '$')
 * @param currencyCode - Currency code (e.g., 'EUR', 'JPY')
 * @param rate - How many USD 1 unit of this currency is worth
 * @returns Formatted string like '€123.45' or '¥12,345'
 */
export const formatCurrencyValue = (
  amountUsd: number,
  currencySymbol: string,
  currencyCode: string,
  rate: number,
): string => {
  if (rate <= 0) {
    return `$${amountUsd.toFixed(2)}`;
  }

  const converted = amountUsd / rate;
  const decimals = ZERO_DECIMAL_CURRENCIES.has(currencyCode) ? 0 : 2;
  const formatted = converted.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  const isPostfix = FORMAT_POSTFIX_CURRENCIES.has(currencyCode);
  return isPostfix ? `${formatted} ${currencySymbol}` : `${currencySymbol}${formatted}`;
};

export default {
  withCommas,
  formatBalance,
  formatBalanceCurrency,
  getCleanAmountValue,
  capitalize,
  wordsFromCamelCase,
  signedNumber,
  formatTimeAgo,
  truncateString,
  formatPercentage,
  formatLargeNumber,
  formatCurrencyValue,
};
