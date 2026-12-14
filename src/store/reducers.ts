/**
 * Steem Keychain Mobile - Combined Reducers
 */

import {combineReducers} from 'redux';
import accounts from '@/features/accounts/store/accounts.reducer';
import activeAccount from '@/features/accounts/store/activeAccount.reducer';
import auth from '@/features/auth/store/auth.reducer';
import browser from '@/features/browser/store/browser.reducer';
import globalProperties from './global/globalProperties.reducer';
import lastAccount from '@/features/accounts/store/lastAccount.reducer';
import preferences from '@/features/settings/store/preferences.reducer';
import settings from '@/features/settings/store/settings.reducer';

const rootReducer = combineReducers({
  accounts,
  activeAccount,
  auth,
  browser,
  globalProperties,
  lastAccount,
  preferences,
  settings,
});

export default rootReducer;
