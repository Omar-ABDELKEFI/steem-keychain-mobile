/**
 * Steem Keychain Mobile - Steem Configuration
 *
 * Core configuration for Steem blockchain connectivity
 * and security settings.
 */

import {STEEM_RPC_NODES, EXTERNAL_ENDPOINTS, BROWSER_DAPPS, ENDPOINTS} from './endpoints';

/**
 * Main Steem blockchain configuration
 */
export const SteemConfig = {
  /**
   * List of Steem RPC nodes in order of preference
   */
  RPC_NODES: STEEM_RPC_NODES,

  /**
   * Default RPC node to use on first launch
   */
  DEFAULT_RPC: STEEM_RPC_NODES[0],

  /**
   * Steem blockchain chain ID
   */
  CHAIN_ID: '0000000000000000000000000000000000000000000000000000000000000000',

  /**
   * Account creation signup URL
   */
  CREATE_ACCOUNT_URL: 'https://signup.steemit.com',

  /**
   * Request timeout in milliseconds
   */
  TIMEOUT: 10000,

  /**
   * Steem native tokens
   */
  TOKENS: {
    STEEM: 'STEEM',
    SBD: 'SBD',
    VESTS: 'VESTS',
  },

  /**
   * Steem operation types
   */
  OPERATIONS: {
    TRANSFER: 'transfer',
    TRANSFER_TO_VESTING: 'transfer_to_vesting',
    WITHDRAW_VESTING: 'withdraw_vesting',
    DELEGATE_VESTING_SHARES: 'delegate_vesting_shares',
    VOTE: 'vote',
    CUSTOM_JSON: 'custom_json',
    COMMENT: 'comment',
    ACCOUNT_WITNESS_VOTE: 'account_witness_vote',
    ACCOUNT_WITNESS_PROXY: 'account_witness_proxy',
    CONVERT: 'convert',
    CLAIM_REWARD_BALANCE: 'claim_reward_balance',
    TRANSFER_TO_SAVINGS: 'transfer_to_savings',
    TRANSFER_FROM_SAVINGS: 'transfer_from_savings',
  },
};

/**
 * Security configuration
 */
export const SecurityConfig = {
  /**
   * Auto-lock timeout in milliseconds (default: 10 minutes)
   */
  AUTO_LOCK_TIMEOUT: 600000,

  /**
   * Maximum PIN/password attempts before lockout
   */
  MAX_PIN_ATTEMPTS: 5,

  /**
   * Lockout duration in milliseconds (default: 5 minutes)
   */
  LOCKOUT_DURATION: 300000,

  /**
   * PBKDF2 iterations for Android (lower for performance)
   */
  ENCRYPTION_ITERATIONS_ANDROID: 1000,

  /**
   * PBKDF2 iterations for iOS (higher for security)
   */
  ENCRYPTION_ITERATIONS_IOS: 5000,

  /**
   * Minimum password length
   */
  MIN_PASSWORD_LENGTH: 8,

  /**
   * Session timeout check interval in milliseconds
   */
  SESSION_CHECK_INTERVAL: 60000,
};

/**
 * Browser configuration for in-app dApp browser
 */
export const BrowserConfig = {
  /**
   * Default homepage URL
   */
  HOMEPAGE_URL: 'https://steemit.com',

  /**
   * Browser UI dimensions
   */
  FOOTER_HEIGHT: 40,
  HEADER_HEIGHT: 40,

  /**
   * Popular Steem dApps
   */
  POPULAR_DAPPS: BROWSER_DAPPS,
};

/**
 * Keychain request configuration
 */
export const KeychainConfig = {
  /**
   * Operations that don't require a username parameter
   */
  NO_USERNAME_TYPES: ['delegation', 'witnessVote', 'proxy', 'custom', 'signBuffer', 'transfer'],

  /**
   * Operations requiring active key
   */
  ACTIVE_KEY_OPERATIONS: [
    'transfer',
    'delegate_vesting_shares',
    'transfer_to_vesting',
    'withdraw_vesting',
    'convert',
    'transfer_to_savings',
    'transfer_from_savings',
    'custom_json', // when active: true
  ],

  /**
   * Operations requiring posting key
   */
  POSTING_KEY_OPERATIONS: [
    'vote',
    'comment',
    'custom_json', // when active: false
    'claim_reward_balance',
  ],
};

/**
 * API endpoints configuration
 */
export const ApiConfig = {
  /**
   * Keychain API for accounts data
   */
  KEYCHAIN_API: ENDPOINTS.KEYCHAIN_API,

  /**
   * CoinGecko Price API for STEEM/SBD
   */
  PRICE_API: EXTERNAL_ENDPOINTS.priceApi,

  /**
   * Binance public ticker API (free, no key needed, 1200 req/min)
   */
  BINANCE_API: EXTERNAL_ENDPOINTS.binanceApi,

  /**
   * SteemWorld Ticker API (CMC-powered, never blocks VPN/mobile)
   * Provides STEEM + SBD prices in USD with 24h change & volume
   */
  STEEMWORLD_TICKER_API: EXTERNAL_ENDPOINTS.steemworldTicker,

  /**
   * SteemWorld Currency Rates API (CMC-powered, 402 fiat+crypto rates)
   * Updated every few minutes, used for multi-currency wallet display
   */
  STEEMWORLD_RATES_API: EXTERNAL_ENDPOINTS.steemworldRates,
};

/**
 * Price fetching configuration
 */
export const PriceConfig = {
  /** Cache TTL in milliseconds (1 hour) */
  CACHE_TTL: 60 * 60 * 1000,

  /** Background refresh interval in milliseconds (5 minutes) */
  REFRESH_INTERVAL: 5 * 60 * 1000,

  /** Per-source fetch timeout in milliseconds */
  FETCH_TIMEOUT: 5000,
};

export default {
  SteemConfig,
  SecurityConfig,
  BrowserConfig,
  KeychainConfig,
  ApiConfig,
  PriceConfig,
};
