/**
 * CurrencyService - Multi-Currency Conversion
 *
 * Uses SteemWorld's /ticker/rates/ endpoint (CMC-powered, updated every few minutes)
 * to provide real-time currency conversion for the wallet display.
 *
 * Supports 165 fiat currencies + 237 crypto assets.
 * Rates are cached in-memory (10min TTL) + AsyncStorage (offline fallback).
 *
 * IMPORTANT: The 'SBD' symbol in /ticker/rates/ is the Solomon Islands Dollar
 * (fiat, ~$0.12 USD), NOT Steem Dollars (~$0.49 USD). This service handles
 * conversion rates only — Steem/SBD prices come from PriceService.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {Logger} from '@/services/logging';
import {EXTERNAL_ENDPOINTS} from '@/config/endpoints';
import {fetchWithTimeout as sharedFetchWithTimeout} from '@/utils/fetch.utils';

// ============================================================================
// Types
// ============================================================================

export interface CurrencyRate {
  /** Unique identifier from CMC (e.g., 'euro', 'bitcoin') */
  id: string;
  /** Currency symbol (e.g., 'EUR', 'BTC') */
  symbol: string;
  /** Native currency symbol for display (e.g., '€', '₿', null) */
  currencySymbol: string | null;
  /** 'fiat' or 'crypto' */
  type: 'fiat' | 'crypto';
  /** Rate relative to 1 USD */
  rateUsd: number;
}

export interface CurrencyDisplayInfo {
  /** Symbol code (e.g., 'EUR') */
  symbol: string;
  /** Native symbol for display (e.g., '€') or falls back to symbol code */
  displaySymbol: string;
  /** Human-readable name (e.g., 'Euro') */
  name: string;
  /** Whether symbol goes before the amount (true for $, €, £) */
  prefixed: boolean;
}

interface RatesCache {
  rates: CurrencyRate[];
  timestamp: number;
}

// ============================================================================
// Constants
// ============================================================================

const RATES_CACHE_KEY = '@steem_keychain_currency_rates';

/** Rates cache TTL: 10 minutes (CMC data updates every few minutes) */
const RATES_TTL_MS = 10 * 60 * 1000;

/** Fetch timeout for rates endpoint */
const RATES_FETCH_TIMEOUT_MS = 8000;

const STEEMWORLD_RATES_URL = EXTERNAL_ENDPOINTS.steemworldRates;

/**
 * Fallback baseline fiat rates if offline on initial startup
 */
const FALLBACK_FIAT_RATES: readonly CurrencyRate[] = [
  {id: 'united-states-dollar', symbol: 'USD', currencySymbol: '$', type: 'fiat', rateUsd: 1.0},
  {id: 'euro', symbol: 'EUR', currencySymbol: '€', type: 'fiat', rateUsd: 1.08},
  {id: 'british-pound-sterling', symbol: 'GBP', currencySymbol: '£', type: 'fiat', rateUsd: 1.28},
  {id: 'canadian-dollar', symbol: 'CAD', currencySymbol: '$', type: 'fiat', rateUsd: 0.73},
  {id: 'australian-dollar', symbol: 'AUD', currencySymbol: '$', type: 'fiat', rateUsd: 0.65},
  {id: 'japanese-yen', symbol: 'JPY', currencySymbol: '¥', type: 'fiat', rateUsd: 0.0065},
  {id: 'south-korean-won', symbol: 'KRW', currencySymbol: '₩', type: 'fiat', rateUsd: 0.00072},
  {id: 'chinese-yuan-renminbi', symbol: 'CNY', currencySymbol: '¥', type: 'fiat', rateUsd: 0.14},
] as const;

/**
 * Popular fiat currencies pinned at the top of the picker.
 * Order: global economic significance + Steem community demographics.
 */
const POPULAR_CURRENCIES: readonly string[] = [
  'USD',
  'EUR',
  'GBP',
  'JPY',
  'KRW',
  'TND',
  'CHF',
  'CAD',
  'AUD',
  'CNY',
  'INR',
  'BRL',
  'RUB',
  'MXN',
  'SGD',
  'HKD',
  'SEK',
  'NOK',
  'NZD',
  'ZAR',
  'TRY',
  'AED',
  'SAR',
  'PHP',
  'IDR',
  'MYR',
  'THB',
  'VND',
  'NGN',
  'EGP',
  'PKR',
  'BDT',
] as const;

/**
 * Currencies where the symbol appears after the amount (postfixed).
 * Most currencies (€, $, £, ¥) are prefixed. These are exceptions.
 */
const POSTFIX_CURRENCIES = new Set([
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
 * Human-readable names for common currencies.
 * Derived from the 'id' field but cleaned up for UI display.
 */
const CURRENCY_NAMES: Record<string, string> = {
  USD: 'US Dollar',
  EUR: 'Euro',
  GBP: 'British Pound',
  JPY: 'Japanese Yen',
  KRW: 'South Korean Won',
  TND: 'Tunisian Dinar',
  CHF: 'Swiss Franc',
  CAD: 'Canadian Dollar',
  AUD: 'Australian Dollar',
  CNY: 'Chinese Yuan',
  INR: 'Indian Rupee',
  BRL: 'Brazilian Real',
  RUB: 'Russian Ruble',
  MXN: 'Mexican Peso',
  SGD: 'Singapore Dollar',
  HKD: 'Hong Kong Dollar',
  SEK: 'Swedish Krona',
  NOK: 'Norwegian Krone',
  NZD: 'New Zealand Dollar',
  ZAR: 'South African Rand',
  TRY: 'Turkish Lira',
  AED: 'UAE Dirham',
  SAR: 'Saudi Riyal',
  PHP: 'Philippine Peso',
  IDR: 'Indonesian Rupiah',
  MYR: 'Malaysian Ringgit',
  THB: 'Thai Baht',
  VND: 'Vietnamese Dong',
  NGN: 'Nigerian Naira',
  EGP: 'Egyptian Pound',
  PKR: 'Pakistani Rupee',
  BDT: 'Bangladeshi Taka',
};

// ============================================================================
// In-Memory Cache
// ============================================================================

let ratesMap: Map<string, CurrencyRate> | null = null;
let ratesTimestamp = 0;
let allFiatRates: CurrencyRate[] = [];

// ============================================================================
// Fetch with timeout
// ============================================================================

const fetchWithTimeout = (
  url: string,
  timeoutMs: number = RATES_FETCH_TIMEOUT_MS,
): Promise<Response> => {
  return sharedFetchWithTimeout(url, {}, timeoutMs);
};

// ============================================================================
// Core: Fetch & Cache Rates
// ============================================================================

/**
 * Fetches all currency rates from SteemWorld /ticker/rates/.
 * Results are cached in-memory (10min TTL) and persisted to AsyncStorage.
 *
 * @returns Map of symbol → CurrencyRate, or null if fetch fails and no cache.
 */
export const fetchRates = async (): Promise<Map<string, CurrencyRate> | null> => {
  // Return in-memory cache if fresh
  if (ratesMap && Date.now() - ratesTimestamp < RATES_TTL_MS) {
    return ratesMap;
  }

  // Try live fetch
  try {
    const response = await fetchWithTimeout(STEEMWORLD_RATES_URL);
    if (!response.ok) {
      throw new Error(`SteemWorld Rates HTTP ${String(response.status)}`);
    }

    const json = (await response.json()) as {
      data?: {
        id: string;
        symbol: string;
        currencySymbol: string | null;
        type: string;
        rateUsd: string;
      }[];
    };

    if (!json?.data || !Array.isArray(json.data) || json.data.length === 0) {
      throw new Error('SteemWorld Rates: empty or invalid data');
    }

    // Parse and normalize
    const rates: CurrencyRate[] = json.data
      .filter(item => item.symbol && item.rateUsd)
      .map(item => ({
        id: item.id,
        symbol: item.symbol,
        currencySymbol: item.currencySymbol,
        type: item.type as 'fiat' | 'crypto',
        rateUsd: parseFloat(item.rateUsd),
      }))
      .filter(item => !isNaN(item.rateUsd) && item.rateUsd > 0);

    // Build Map (keyed by symbol)
    // For duplicate symbols across fiat/crypto (like SBD = Solomon Islands Dollar),
    // fiat takes priority since this is used for wallet display currency conversion.
    const map = new Map<string, CurrencyRate>();
    // Insert crypto first, then fiat overwrites duplicates (fiat wins)
    const cryptoRates = rates.filter(r => r.type === 'crypto');
    const fiatRates = rates.filter(r => r.type === 'fiat');
    for (const rate of cryptoRates) {
      map.set(rate.symbol, rate);
    }
    for (const rate of fiatRates) {
      map.set(rate.symbol, rate);
    }

    // Update in-memory cache
    ratesMap = map;
    ratesTimestamp = Date.now();
    allFiatRates = fiatRates;

    // Persist to AsyncStorage
    const cachePayload: RatesCache = {rates, timestamp: Date.now()};
    await AsyncStorage.setItem(RATES_CACHE_KEY, JSON.stringify(cachePayload)).catch(
      (e: unknown) => {
        Logger.warn('[CurrencyService] Failed to persist rates', {
          error: e instanceof Error ? e.message : 'Unknown error',
        });
      },
    );

    Logger.info('[CurrencyService] Fetched rates', {
      total: rates.length,
      fiat: fiatRates.length,
      crypto: cryptoRates.length,
    });
    return map;
  } catch (error: unknown) {
    Logger.warn('[CurrencyService] Live fetch failed', {error: (error as Error).message});
  }

  // Fall back to AsyncStorage cache
  try {
    const cached = await AsyncStorage.getItem(RATES_CACHE_KEY);
    if (cached) {
      const data = JSON.parse(cached) as RatesCache;
      if (data?.rates?.length > 0) {
        const map = new Map<string, CurrencyRate>();
        const cryptoRates = data.rates.filter(r => r.type === 'crypto');
        const fiatRates = data.rates.filter(r => r.type === 'fiat');
        for (const rate of cryptoRates) {
          map.set(rate.symbol, rate);
        }
        for (const rate of fiatRates) {
          map.set(rate.symbol, rate);
        }

        ratesMap = map;
        ratesTimestamp = data.timestamp;
        allFiatRates = fiatRates;

        Logger.info('[CurrencyService] Using cached rates');
        return map;
      }
    }
  } catch {
    // Cache corrupted, ignore
  }

  // Fall back to baseline major fiat rates if first run offline
  if (!ratesMap || ratesMap.size === 0) {
    const map = new Map<string, CurrencyRate>();
    for (const rate of FALLBACK_FIAT_RATES) {
      map.set(rate.symbol, rate);
    }
    ratesMap = map;
    allFiatRates = [...FALLBACK_FIAT_RATES];
  }

  return ratesMap;
};

/**
 * Get rates formatted as a serializable record for Redux
 */
export const getRatesRecord = (): Record<string, CurrencyRate> | null => {
  if (!ratesMap) {
    return null;
  }
  return Object.fromEntries(ratesMap.entries());
};

/**
 * Fetches rates and returns a serializable record for Redux
 */
export const fetchRatesRecord = async (): Promise<Record<string, CurrencyRate> | null> => {
  const map = await fetchRates();
  if (!map) {
    return null;
  }
  return Object.fromEntries(map.entries());
};

// ============================================================================
// Conversion
// ============================================================================

/**
 * Convert a USD amount to the target currency.
 * Returns the original USD amount if rates are unavailable or currency not found.
 *
 * @param amountUsd - Amount in USD
 * @param targetCurrency - Target currency symbol (e.g., 'EUR')
 * @returns Converted amount in target currency
 */
export const convertUsdTo = (amountUsd: number, targetCurrency: string): number => {
  if (targetCurrency === 'USD') {
    return amountUsd;
  }
  if (!ratesMap) {
    return amountUsd;
  }

  const rate = ratesMap.get(targetCurrency);
  if (!rate || rate.rateUsd <= 0) {
    return amountUsd;
  }

  // rate.rateUsd = how many USD 1 unit of this currency is worth
  // So: amount_in_target = amount_usd / rate.rateUsd
  return amountUsd / rate.rateUsd;
};

// ============================================================================
// Currency Display Info
// ============================================================================

/**
 * Get display-friendly info for a currency.
 */
export const getCurrencyDisplayInfo = (symbol: string): CurrencyDisplayInfo => {
  const rate = ratesMap?.get(symbol);

  const name =
    Reflect.get(CURRENCY_NAMES, symbol) ||
    rate?.id
      ?.split('-')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ') ||
    symbol;

  const displaySymbol = rate?.currencySymbol || symbol;
  const prefixed = !POSTFIX_CURRENCIES.has(symbol);

  return {symbol, displaySymbol, name, prefixed};
};

/**
 * Get supported fiat currencies for the settings picker.
 * Returns popular currencies first, then all remaining sorted alphabetically.
 */
export const getSupportedCurrencies = (): CurrencyRate[] => {
  if (allFiatRates.length === 0) {
    return [];
  }

  const popularSet = new Set(POPULAR_CURRENCIES);
  const popular: CurrencyRate[] = [];
  const rest: CurrencyRate[] = [];

  for (const rate of allFiatRates) {
    if (popularSet.has(rate.symbol)) {
      popular.push(rate);
    } else {
      rest.push(rate);
    }
  }

  // Sort popular by their defined order
  popular.sort((a, b) => {
    return POPULAR_CURRENCIES.indexOf(a.symbol) - POPULAR_CURRENCIES.indexOf(b.symbol);
  });

  // Sort rest alphabetically by symbol
  rest.sort((a, b) => a.symbol.localeCompare(b.symbol));

  return [...popular, ...rest];
};

/**
 * Check if rates are loaded and available.
 */
export const hasRates = (): boolean => ratesMap !== null && ratesMap.size > 0;

/**
 * Get the raw rates map (for Redux store hydration).
 */
export const getRatesMap = (): Map<string, CurrencyRate> | null => ratesMap;

/**
 * Get the popular currency symbols list (for UI pinning).
 */
export const getPopularCurrencies = (): readonly string[] => POPULAR_CURRENCIES;

export default {
  fetchRates,
  convertUsdTo,
  getCurrencyDisplayInfo,
  getSupportedCurrencies,
  hasRates,
  getRatesMap,
  getPopularCurrencies,
};
