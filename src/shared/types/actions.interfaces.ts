/**
 * Steem Keychain Mobile - Action Interfaces
 *
 * TypeScript interfaces for Redux actions and state.
 */

import {PlatformOSType} from 'react-native';
import {
  ExtendedAccount,
  ResourceCredits,
  DynamicGlobalProperties,
  MedianPrice,
  RewardFund,
} from './steem.types';

import {Action} from 'redux';

/**
 * Base action payload interface
 */
export interface ActionPayload<T> extends Action {
  readonly payload?: T;
  [x: string]: unknown;
}

/**
 * Last used account tracking
 */
export interface LastAccount {
  has: boolean;
  name?: string;
}

/**
 * Nullable string type
 */
export type NullableString = string | null;

/**
 * Authentication state
 */
export interface Auth {
  ignoreNextBiometrics?: boolean;
}

/**
 * RPC configuration
 */
export interface Rpc {
  uri: string;
  testnet?: boolean;
  chainId?: string;
}

/**
 * Application settings
 */
export interface Settings {
  rpc: Rpc;
  mobileSettings: MobileSettings;
}

/**
 * Mobile-specific settings
 */
export interface MobileSettings {
  platformRelevantFeatures: Record<string, PlatformOSType[]>;
}

/**
 * Settings update payload
 */
export interface SettingsPayload {
  rpc?: Rpc;

  mobileSettings?: MobileSettings;
}

/**
 * Browser page
 */
export interface Page {
  url: string;
  name?: string;
  icon?: string;
}

/**
 * Browser tab
 */
export interface Tab {
  id: number;
  url: string;
  name?: string;
  icon?: string;
  image?: string;
  desktop?: boolean;
}

/**
 * Browser state update payload
 */
export interface BrowserPayload {
  url?: string;
  history?: Page;
  shouldFocus?: boolean;
  id?: number | null;
  data?: Partial<Tab>;
  showManagement?: boolean;
  favorite?: Page;
  favorites?: Page[];
}

/**
 * Browser state
 */
export interface Browser {
  history: Page[];
  favorites: Page[];
  tabs: Tab[];
  activeTab: number | null;
  shouldFocus: boolean;
  showManagement: boolean;
}

/**
 * Wallet transaction
 */
export interface Transaction {
  key: string;
  amount: string;
  from: string;
  memo: string;
  timestamp: string;
  to: string;
  type: string;
  last?: boolean;
}

/**
 * Transactions state
 */
export interface Transactions {
  loading: boolean;
  list: Transaction[];
}

/**
 * Incoming delegation
 */
export interface IncomingDelegation {
  delegation_date: string;
  delegator: string;
  vesting_shares: number;
}

/**
 * Outgoing delegation
 */
export interface OutgoingDelegation {
  id: number;
  delegator: string;
  delegatee: string;
  vesting_shares: string;
  min_delegation_time: string;
}

/**
 * Delegations state
 */
export interface Delegations {
  incoming: IncomingDelegation[];
  outgoing: OutgoingDelegation[];
}

/**
 * Delegations update payload
 */
export interface DelegationsPayload {
  incoming?: IncomingDelegation[];
  outgoing?: OutgoingDelegation[];
}

/**
 * Conversion request
 */
export interface Conversion {
  amount: string;
  conversion_date: string;
  id: number;
  owner: string;
  requestid: number;
}

/**
 * Account keys storage
 */
export interface AccountKeys {
  owner?: string;
  ownerPubkey?: string;
  active?: string;
  activePubkey?: string;
  posting?: string;
  postingPubkey?: string;
  memo?: string;
  memoPubkey?: string;
}

/**
 * Account data structure
 */
export interface Account {
  name: string;
  keys: AccountKeys;
  account?: ExtendedAccount; // Extended account from blockchain
}

/**
 * Active account state
 */
export interface ActiveAccount {
  name?: string;
  keys?: AccountKeys;
  account?: ExtendedAccount;
  rc?: ResourceCredits;
}

/**
 * Global properties
 */
export interface GlobalProperties {
  globals?: DynamicGlobalProperties;
  price?: MedianPrice;
  rewardFund?: RewardFund;
}

/**
 * Preferences state
 */
export interface Preferences {
  hiddenTokens: string[];
  favoriteUsers: string[];
}

/**
 * User preferences
 */
export interface UserPreferences {
  autolock?: number;
  keychainify?: boolean;
  claimRewards?: boolean;
  claimAccounts?: boolean;
  claimSavings?: boolean;
}
