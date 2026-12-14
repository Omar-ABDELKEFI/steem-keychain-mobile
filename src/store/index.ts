/**
 * Steem Keychain Mobile - Redux Store Configuration
 *
 * Configures Redux store with persistence and middleware.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import reducers from './reducers';
import {applyMiddleware, legacy_createStore as createStore, Middleware, Reducer} from 'redux';
import {
  createMigrate,
  MigrationManifest,
  PersistedState,
  persistReducer,
  persistStore,
} from 'redux-persist';
import {thunk} from 'redux-thunk';
import transforms, {isValidPersistedAccount} from './transforms';
import {Account, ActionPayload} from '@/shared/types/actions.interfaces';

const migrations: MigrationManifest = {
  2: (state: PersistedState): PersistedState => {
    if (!state) {
      return state;
    }
    const rawState = state as unknown as Record<string, unknown>;
    const accounts = Array.isArray(rawState.accounts)
      ? (rawState.accounts as Account[]).filter(isValidPersistedAccount)
      : [];
    return {
      ...state,
      accounts,
    } as PersistedState;
  },
};

/**
 * Redux Persist configuration
 * Persists accounts (with encrypted keys) and non-sensitive settings
 */
const persistConfig = {
  key: 'root',
  version: 2,
  storage: AsyncStorage,
  whitelist: [
    'accounts', // Encrypted account keys - MUST persist
    'lastAccount',
    'settings',
    'browser',
    'preferences',
  ],
  transforms,
  migrate: createMigrate(migrations, {debug: false}),
};

// Create persisted reducer
const persistedReducers = persistReducer<ReturnType<typeof reducers>, ActionPayload<unknown>>(
  persistConfig,
  reducers as unknown as Reducer<ReturnType<typeof reducers>, ActionPayload<unknown>>,
);

// Create store with thunk middleware
const store = createStore(persistedReducers, applyMiddleware(thunk as unknown as Middleware));

// Create persistor
const persistor = persistStore(store);

/**
 * Gets a sanitized version of state for debugging/logging.
 * Removes sensitive data like keys.
 *
 * @returns Sanitized state object
 */
const getSafeState = () => {
  const state: Partial<ReturnType<typeof store.getState>> & Record<string, unknown> = {
    ...store.getState(),
  };

  // Remove sensitive account keys
  if (state.accounts) {
    state.accounts = state.accounts.map((e: Account) => {
      const {keys: _keys, ...rest} = e;
      return rest as unknown as Account;
    });
  }

  // Remove active account keys
  if (state.activeAccount) {
    const activeAccount = state.activeAccount as Record<string, unknown>;
    const {keys: _keys, account: _account, ...rest} = activeAccount;
    state.activeAccount = rest;
  }

  // Remove auth data
  delete state.auth;
  delete state._persist;

  return state;
};

export {getSafeState, persistor, store};

export * from './types';
