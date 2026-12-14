/**
 * Root Navigator
 *
 * Determines whether to show Auth or Main navigation.
 */

import React, {useEffect} from 'react';
import {createStackNavigator} from '@react-navigation/stack';
import {useAppSelector, useAppDispatch} from '@/shared/hooks/redux';
import {setActiveAccount} from '@/features/accounts/store/activeAccount.actions';
import {setAppReadyCheck, processPendingDeepLink} from '@/utils/linking.utils';
import AuthStack from './AuthStack.navigator';
import MainDrawer from './MainDrawer.navigator';
import ModalScreen, {ModalScreenProps} from '@/features/browser/components/ModalScreen';

export interface RootStackParamList extends Record<string, object | undefined> {
  Auth: undefined;
  Main: undefined;
  ModalScreen: ModalScreenProps;
}

const Stack = createStackNavigator<RootStackParamList, string>();

const RootNavigator: React.FC = () => {
  const dispatch = useAppDispatch();
  const auth = useAppSelector(state => state.auth);
  const accounts = useAppSelector(state => state.accounts);
  const activeAccount = useAppSelector(state => state.activeAccount);
  const preferences = useAppSelector(state => state.preferences);
  const lastAccount = useAppSelector(state => state.lastAccount);

  // Determine navigation state:
  // 1. No accounts yet -> Show Auth (Intro -> Signup)
  // 2. Has accounts but not unlocked -> Show Auth (will show Unlock)
  // 3. Unlocked with accounts -> Show Main
  const hasAccounts = accounts && accounts.length > 0;
  const isUnlocked = auth?.isUnlocked;

  // Verify that active account actually exists in user's accounts list
  const activeAccountExists =
    activeAccount?.name && accounts?.some(acc => acc.name === activeAccount.name);

  // Only show Main when unlocked, has accounts, AND active account is valid
  // This prevents invalid activeAccount state or crash when deleted account is still cached
  const showMain = isUnlocked && hasAccounts && activeAccountExists;

  // Set app readiness for deep linking and process any links queued while locked
  useEffect(() => {
    setAppReadyCheck(() => Boolean(showMain));
    if (showMain) {
      void processPendingDeepLink();
    }
  }, [showMain]);

  // Set default account on app start or when active account no longer exists
  // Priority: 1. Default account from preferences, 2. Last used account, 3. First account
  useEffect(() => {
    if (isUnlocked && hasAccounts && !activeAccountExists) {
      const defaultAccountName = preferences?.defaultAccount;
      const lastAccountName = lastAccount?.name;

      // Check if default account exists in accounts list
      const defaultExists =
        defaultAccountName && accounts.some(acc => acc.name === defaultAccountName);

      // Check if last account exists in accounts list
      const lastExists = lastAccountName && accounts.some(acc => acc.name === lastAccountName);

      if (defaultExists) {
        // Priority 1: Use the configured default account
        void dispatch(setActiveAccount(defaultAccountName));
      } else if (lastExists) {
        // Priority 2: Use the last used account
        void dispatch(setActiveAccount(lastAccountName));
      } else if (accounts.length > 0 && accounts[0]?.name) {
        // Priority 3: Fallback to first valid account
        void dispatch(setActiveAccount(accounts[0].name));
      }
    }
  }, [
    isUnlocked,
    hasAccounts,
    activeAccountExists,
    preferences?.defaultAccount,
    lastAccount?.name,
    accounts,
    dispatch,
  ]);

  return (
    <Stack.Navigator id="root-stack" screenOptions={{headerShown: false}}>
      {showMain ? (
        <>
          <Stack.Screen name="Main" component={MainDrawer} />
          <Stack.Screen
            name="ModalScreen"
            component={ModalScreen}
            options={{
              headerShown: false,
              presentation: 'transparentModal',
              cardStyle: {backgroundColor: 'transparent'},
              animation: 'fade',
            }}
          />
        </>
      ) : (
        <Stack.Screen name="Auth" component={AuthStack} />
      )}
    </Stack.Navigator>
  );
};

export default RootNavigator;
