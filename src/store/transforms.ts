/**
 * Steem Keychain Mobile - Redux Persist Transforms
 *
 * Custom transforms for state serialization/deserialization.
 */

import {createTransform} from 'redux-persist';
import {Logger} from '@/services/logging';
import {isEncryptedPayload} from '@/services/crypto/encrypt.utils';
import {defaultPreferences} from '@/features/settings/store/preferences.actions';
import {Account, Browser, Settings, Preferences} from '@/shared/types/actions.interfaces';
import {PreferencesState} from '@/features/settings/store/preferences.actions';

const PRIVATE_KEY_ROLES = ['posting', 'active', 'memo', 'owner'] as const;

/**
 * Validates that an account object has a valid name and that every stored private key
 * uses an encrypted ciphertext envelope (rejecting plaintext WIF leaks at persistence boundaries).
 */
export const isValidPersistedAccount = (acc: Account): boolean => {
  if (!acc || typeof acc.name !== 'string' || acc.name.length === 0 || !acc.keys) {
    return false;
  }
  if (typeof acc.keys !== 'object') {
    return false;
  }
  for (const role of PRIVATE_KEY_ROLES) {
    const val = Reflect.get(acc.keys, role) as unknown;
    if (val !== undefined && val !== null && val !== '' && !isEncryptedPayload(val)) {
      return false;
    }
  }
  return true;
};

/**
 * Full preferences state combining Preferences and PreferencesState.
 * Mirrors the FullPreferencesState from the preferences reducer.
 */
interface FullPreferencesState extends Preferences, PreferencesState {}

/**
 * Transform for accounts state
 * CRITICAL: Ensures accounts are never lost during persist/rehydrate
 */
const accountsTransform = createTransform<Account[], Account[]>(
  // Transform state on its way to being serialized and persisted
  (inboundState: Account[]) => {
    // Ensure we're persisting a valid array
    if (!Array.isArray(inboundState)) {
      if (__DEV__) {
        Logger.warn(
          '[Redux Persist] accounts inbound state is not an array, defaulting to empty array',
        );
      }
      return [];
    }
    // Filter out any invalid accounts or plaintext private keys
    const validAccounts = inboundState.filter(isValidPersistedAccount);
    Logger.debug(`[Redux Persist] Persisting ${String(validAccounts.length)} accounts`);
    return validAccounts;
  },
  // Transform state being rehydrated
  (outboundState: Account[]) => {
    // Ensure we're rehydrating a valid array
    if (!Array.isArray(outboundState)) {
      if (__DEV__) {
        Logger.warn(
          '[Redux Persist] accounts outbound state is not an array, defaulting to empty array',
        );
      }
      return [];
    }
    // Filter out any corrupted accounts or plaintext private keys
    const validAccounts = outboundState.filter(isValidPersistedAccount);
    Logger.debug(`[Redux Persist] Rehydrating ${String(validAccounts.length)} accounts`);
    return validAccounts;
  },
  {whitelist: ['accounts']},
);

/**
 * Transform for browser state
 * Ensures arrays are properly initialized
 */
const browserTransform = createTransform<Browser, Browser>(
  // Transform state on its way to being serialized and persisted
  (inboundState: Browser) => {
    return {
      ...inboundState,
      // Clear temporary state
      shouldFocus: false,
      showManagement: false,
    };
  },
  // Transform state being rehydrated
  (outboundState: Browser) => {
    return {
      ...outboundState,
      // Ensure arrays exist
      history: outboundState?.history || [],
      favorites: outboundState?.favorites || [],
      tabs: outboundState?.tabs || [],
      activeTab: outboundState?.activeTab || null,
      shouldFocus: false,
      showManagement: false,
    };
  },
  // Define which reducers this transform gets called for
  {whitelist: ['browser']},
);

/**
 * Transform for settings state
 * Ensures default values are set
 */
const settingsTransform = createTransform<Settings, Settings>(
  (inboundState: Settings) => inboundState,
  (outboundState: Settings) => {
    return {
      ...outboundState,
      rpc: outboundState?.rpc || {uri: 'https://api.steemit.com'},
    };
  },
  {whitelist: ['settings']},
);

/**
 * Transform for preferences state
 * Merges defaultPreferences so new fields get defaults during rehydration
 */
const preferencesTransform = createTransform<FullPreferencesState, FullPreferencesState>(
  (inboundState: FullPreferencesState) => inboundState,
  (outboundState: FullPreferencesState) => {
    const restored = outboundState as Partial<FullPreferencesState> | undefined;
    return {
      ...defaultPreferences,
      ...restored,
      hiddenTokens: Array.isArray(restored?.hiddenTokens) ? restored.hiddenTokens : [],
      favoriteUsers: Array.isArray(restored?.favoriteUsers) ? restored.favoriteUsers : [],
    };
  },
  {whitelist: ['preferences']},
);

const transforms = [accountsTransform, browserTransform, settingsTransform, preferencesTransform];

export default transforms;
