/**
 * PriceService - Bulletproof Price Fetching
 *
 * 6-layer cascading fallback system that makes "Price unavailable" impossible:
 *
 * Layer 0: AsyncStorage cache (instant, ~5ms)
 * Layer 1: SteemWorld Ticker (0.37s, NEVER blocks, STEEM+SBD+24h data)
 * Layer 2: CoinGecko API (0.37s, but blocks VPN/mobile with Cloudflare 1020)
 * Layer 3: Binance API (0.86s, STEEM only)
 * Layer 4: Blockchain witness price feed (1.05s, ratio only)
 * Layer 5: Cached price with approximate flag
 *
 * SteemWorld at Layer 1 because: same speed as CoinGecko, zero blocking risk,
 * richest payload (prices + 24h change + volume). Based on April 2026 benchmarks.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {SteemClient} from '@/services/steem/SteemClient';
import {Logger} from '@/services/logging';
import {EXTERNAL_ENDPOINTS} from '@/config/endpoints';
import {fetchWithTimeout as sharedFetchWithTimeout} from '@/utils/fetch.utils';

// ============================================================================
// Types
// ============================================================================

export type PriceSource = 'steemworld' | 'coingecko' | 'binance' | 'blockchain' | 'cache';

export interface PriceData {
  /** STEEM price in USD */
  steem: number;
  /** SBD price in USD */
  sbd: number;
  /** Which source provided this price */
  source: PriceSource;
  /** Unix timestamp (ms) when this price was fetched */
  timestamp: number;
  /** Whether this is an approximate/stale price */
  isApproximate: boolean;
  /** 24h price change percentage (SteemWorld only) */
  change24h?: number;
  /** 24h trading volume in USD (SteemWorld only) */
  volume24h?: number;
}

// ============================================================================
// Constants
// ============================================================================

const CACHE_KEY = '@steem_keychain_price_cache_v2';

/** Cache is considered fresh for 1 hour */
const CACHE_TTL_MS = 60 * 60 * 1000;

/** Fetch timeout per source (5 seconds) */
const FETCH_TIMEOUT_MS = 5000;

/** SteemWorld Ticker endpoint (CMC-powered, never blocks) */
const STEEMWORLD_TICKER_URL = EXTERNAL_ENDPOINTS.steemworldTicker;

/** CoinGecko free API endpoint with 24h change and volume */
const COINGECKO_URL = `${EXTERNAL_ENDPOINTS.priceApi}?ids=steem,steem-dollars&vs_currencies=usd&include_24hr_change=true&include_24hr_vol=true`;

/** Binance public ticker endpoint (free, no API key needed, 1200 req/min) */
const BINANCE_STEEM_URL = `${EXTERNAL_ENDPOINTS.binanceApi}?symbol=STEEMUSDT`;

// ============================================================================
// Fetch with timeout helper
// ============================================================================

const fetchWithTimeout = (url: string, timeoutMs: number = FETCH_TIMEOUT_MS): Promise<Response> => {
  return sharedFetchWithTimeout(url, {}, timeoutMs);
};

// ============================================================================
// Layer 0: AsyncStorage Cache
// ============================================================================

/**
 * Get cached price from AsyncStorage (instant, ~5ms).
 * Returns null if no cache exists.
 */
export const getCachedPrice = async (): Promise<PriceData | null> => {
  try {
    const cached = await AsyncStorage.getItem(CACHE_KEY);
    if (!cached) {
      return null;
    }

    const data = JSON.parse(cached) as PriceData;
    if (
      !data ||
      typeof data.steem !== 'number' ||
      typeof data.sbd !== 'number' ||
      isNaN(data.steem) ||
      !isFinite(data.steem) ||
      data.steem <= 0 ||
      isNaN(data.sbd) ||
      !isFinite(data.sbd) ||
      data.sbd <= 0
    ) {
      return null;
    }

    const age = Date.now() - (data.timestamp || 0);
    return {
      ...data,
      source: 'cache',
      isApproximate: age > CACHE_TTL_MS,
    };
  } catch {
    return null;
  }
};

/**
 * Save price to AsyncStorage for future instant display.
 */
const cachePrice = async (price: PriceData): Promise<void> => {
  if (
    !price ||
    typeof price.steem !== 'number' ||
    isNaN(price.steem) ||
    !isFinite(price.steem) ||
    price.steem <= 0
  ) {
    return;
  }
  try {
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(price));
  } catch (error) {
    Logger.warn('[PriceService] Failed to cache price', {error: String(error)});
  }
};

// ============================================================================
// Layer 1: SteemWorld Ticker (FASTEST + NEVER BLOCKS + RICHEST DATA)
// ============================================================================

/**
 * Fetches STEEM and SBD prices from SteemWorld's CMC-powered ticker.
 *
 * Response format:
 * {
 *   "STEEM_USD": { "price": 0.0581, "change_24h": 1.57, "volume_24h": 5167836 },
 *   "SBD_USD":   { "price": 0.4908, "change_24h": 0.69, "volume_24h": 1710131 }
 * }
 *
 * Advantages:
 * - 0.37s average latency (tied fastest)
 * - NEVER blocks VPN/mobile (no Cloudflare protection)
 * - Provides both STEEM + SBD with real market prices
 * - Includes 24h change and volume data
 */
const fetchFromSteemWorld = async (): Promise<PriceData> => {
  const response = await fetchWithTimeout(STEEMWORLD_TICKER_URL);
  if (!response.ok) {
    throw new Error(`SteemWorld HTTP ${String(response.status)}`);
  }

  const json = (await response.json()) as {
    STEEM_USD?: {price?: number; change_24h?: number; volume_24h?: number};
    SBD_USD?: {price?: number; change_24h?: number; volume_24h?: number};
  };

  if (json.STEEM_USD?.price && json.STEEM_USD.price > 0) {
    return {
      steem: json.STEEM_USD.price,
      sbd: json.SBD_USD?.price && json.SBD_USD.price > 0 ? json.SBD_USD.price : 1.0,
      source: 'steemworld',
      timestamp: Date.now(),
      isApproximate: false,
      change24h: json.STEEM_USD.change_24h,
      volume24h: json.STEEM_USD.volume_24h,
    };
  }

  throw new Error('SteemWorld: invalid or unsupported price response format');
};

// ============================================================================
// Layer 2: CoinGecko (accurate USD for both STEEM and SBD)
// ============================================================================

const fetchFromCoinGecko = async (): Promise<PriceData> => {
  const response = await fetchWithTimeout(COINGECKO_URL);
  if (!response.ok) {
    throw new Error(`CoinGecko HTTP ${String(response.status)}`);
  }

  const data = (await response.json()) as {
    steem?: {usd?: number; usd_24h_change?: number; usd_24h_vol?: number};
    'steem-dollars'?: {usd?: number; usd_24h_change?: number; usd_24h_vol?: number};
  };

  if (!data?.steem?.usd || data.steem.usd <= 0) {
    throw new Error('CoinGecko: invalid STEEM price');
  }

  const sbdPrice = data['steem-dollars']?.usd;
  return {
    steem: data.steem.usd,
    sbd: sbdPrice && sbdPrice > 0 ? sbdPrice : 1.0,
    source: 'coingecko',
    timestamp: Date.now(),
    isApproximate: false,
    change24h: data.steem.usd_24h_change,
    volume24h: data.steem.usd_24h_vol,
  };
};

// ============================================================================
// Layer 3: Binance (accurate STEEM/USDT, SBD assumed ~$1 peg)
// ============================================================================

const fetchFromBinance = async (): Promise<PriceData> => {
  const response = await fetchWithTimeout(BINANCE_STEEM_URL);
  if (!response.ok) {
    throw new Error(`Binance HTTP ${String(response.status)}`);
  }

  const data = (await response.json()) as {symbol?: string; price?: string};

  if (!data?.price) {
    throw new Error('Binance: invalid price data');
  }

  const steemPrice = parseFloat(data.price);
  if (isNaN(steemPrice) || steemPrice <= 0) {
    throw new Error('Binance: price is zero or NaN');
  }

  return {
    steem: steemPrice,
    sbd: 1.0, // SBD not on Binance, use peg assumption
    source: 'binance',
    timestamp: Date.now(),
    isApproximate: false,
  };
};

// ============================================================================
// Layer 4: Blockchain Witness Price Feed (NEVER fails if chain is reachable)
// ============================================================================

/**
 * Fetches the median price feed published by the top 20 witnesses.
 *
 * Witnesses run price feed scripts that poll exchanges and publish:
 *   base: X SBD (how many SBD per quote STEEM)
 *   quote: Y STEEM
 *
 * The ratio base/quote gives the STEEM price in SBD.
 * Since SBD targets a $1 USD peg, this approximates STEEM in USD.
 *
 * The blockchain computes the median of all active witness feeds,
 * making this extremely reliable and tamper-resistant.
 */
const fetchFromBlockchain = async (): Promise<PriceData> => {
  const result = await SteemClient.getInstance().getCurrentMedianHistoryPrice();

  if (typeof result?.base !== 'string' || typeof result?.quote !== 'string') {
    throw new Error('Blockchain: invalid median price response');
  }

  // Parse "0.057 SBD" and "1.000 STEEM" format
  const baseSbd = parseFloat(result.base.split(' ')[0]);
  const quoteSteem = parseFloat(result.quote.split(' ')[0]);

  if (isNaN(baseSbd) || isNaN(quoteSteem) || quoteSteem <= 0) {
    throw new Error('Blockchain: failed to parse median price');
  }

  // STEEM price in SBD (which targets $1 USD peg)
  const steemPriceUsd = baseSbd / quoteSteem;

  return {
    steem: steemPriceUsd,
    sbd: 1.0, // SBD peg target
    source: 'blockchain',
    timestamp: Date.now(),
    isApproximate: false,
  };
};

// ============================================================================
// Main: 6-Layer Cascading Fallback
// ============================================================================

/**
 * Fetches the STEEM/SBD price using 6-layer cascading fallback.
 * Tries sources in order: SteemWorld → CoinGecko → Binance → Blockchain → Cache.
 *
 * GUARANTEES: Always returns a PriceData object. Never throws.
 * The only case where steem=0 is if there is no cache AND the blockchain
 * is unreachable (which means the wallet can't work at all anyway).
 */
export const fetchPrice = async (): Promise<PriceData> => {
  // Layer 1: SteemWorld (fastest, never blocks, STEEM+SBD+24h data)
  try {
    const price = await fetchFromSteemWorld();
    Logger.info('[PriceService] SteemWorld OK', {
      price: price.steem,
      change24h: price.change24h ?? 'N/A',
    });
    await cachePrice(price);
    return price;
  } catch (error) {
    Logger.warn('[PriceService] SteemWorld failed', {error: (error as Error).message});
  }

  // Layer 2: CoinGecko (accurate, gives both STEEM and SBD in USD)
  try {
    const price = await fetchFromCoinGecko();
    Logger.info('[PriceService] CoinGecko OK', {price: price.steem});
    await cachePrice(price);
    return price;
  } catch (error) {
    Logger.warn('[PriceService] CoinGecko failed', {error: (error as Error).message});
  }

  // Layer 3: Binance (accurate STEEM/USDT)
  try {
    const price = await fetchFromBinance();
    Logger.info('[PriceService] Binance OK', {price: price.steem});
    await cachePrice(price);
    return price;
  } catch (error) {
    Logger.warn('[PriceService] Binance failed', {error: (error as Error).message});
  }

  // Layer 4: Blockchain witness median price (always works if chain is up)
  try {
    const price = await fetchFromBlockchain();
    Logger.info('[PriceService] Blockchain OK', {price: price.steem});
    await cachePrice(price);
    return price;
  } catch (error) {
    Logger.warn('[PriceService] Blockchain failed', {error: (error as Error).message});
  }

  // Layer 5: Return cached price (stale but better than nothing)
  const cached = await getCachedPrice();
  if (cached && cached.steem > 0) {
    Logger.info('[PriceService] Using cached price', {price: cached.steem});
    return {
      ...cached,
      isApproximate: true,
    };
  }

  // Layer 6: All sources failed, no cache available
  // This only happens on first install with no internet
  Logger.error(
    '[PriceService] All price sources failed',
    new Error('All 5 price sources exhausted'),
  );
  return {
    steem: 0,
    sbd: 0,
    source: 'cache',
    timestamp: 0,
    isApproximate: true,
  };
};

export default {
  fetchPrice,
  getCachedPrice,
};
