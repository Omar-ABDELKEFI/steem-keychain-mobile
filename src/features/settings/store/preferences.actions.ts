/**
 * Preferences Actions
 *
 * Redux actions for user preferences.
 */

// Action Types
import {STEEM_RPC_NODES} from '@/config/endpoints';

export const SET_PREFERENCES = 'SET_PREFERENCES';
export const RESET_PREFERENCES = 'RESET_PREFERENCES';

// Preferences Interface
export interface PreferencesState {
  useBiometric: boolean;
  autoLockTime: number; // in minutes, 0 = never
  currency: string;
  language: string;
  rpcNode: string;
  darkMode: boolean; // Theme preference
  defaultAccount: string | null; // Default account to load on app start
}

// Default Preferences
export const defaultPreferences: PreferencesState = {
  useBiometric: true,
  autoLockTime: 5,
  currency: 'USD',
  language: 'en',
  rpcNode: STEEM_RPC_NODES[0],
  darkMode: true,
  defaultAccount: null,
};

// Action Interfaces
interface SetPreferencesAction {
  type: typeof SET_PREFERENCES;
  payload: Partial<PreferencesState>;
}

interface ResetPreferencesAction {
  type: typeof RESET_PREFERENCES;
}

export type PreferencesActionTypes = SetPreferencesAction | ResetPreferencesAction;

/**
 * Set user preferences
 */
export const setPreferences = (preferences: Partial<PreferencesState>) => ({
  type: SET_PREFERENCES,
  payload: preferences,
});

/**
 * Reset preferences to defaults
 */
export const resetPreferences = () => ({
  type: RESET_PREFERENCES,
});
