/**
 * Auth Stack Navigator
 *
 * Handles intro, signup, unlock, and account import screens.
 */

import React from 'react';
import {createStackNavigator} from '@react-navigation/stack';
import {useTheme} from '@/shared/context/theme.context';
import {useAppSelector} from '@/shared/hooks/redux';

// Auth Screens
import IntroScreen from '@/features/auth/components/IntroScreen';
import SignupScreen from '@/features/auth/components/SignupScreen';
import UnlockScreen from '@/features/auth/components/UnlockScreen';

// Account Import Screens
import AddAccountScreen from '@/features/accounts/components/AddAccountScreen';
import AddAccountByKeyScreen from '@/features/accounts/components/AddAccountByKeyScreen';
import AddAccountByMasterScreen from '@/features/accounts/components/AddAccountByMasterScreen';
import ScanQRScreen from '@/features/accounts/components/ScanQRScreen';

import {AuthStackParamList} from './types';
export type {AuthStackParamList};

const Stack = createStackNavigator<AuthStackParamList, string>();

const AuthStack: React.FC = () => {
  const {theme} = useTheme();
  const accounts = useAppSelector(state => state.accounts);

  // If user has accounts, go directly to Unlock screen
  // Otherwise, show the Intro/Signup flow
  const hasAccounts = accounts && accounts.length > 0;

  return (
    <Stack.Navigator
      id="auth-stack"
      initialRouteName={hasAccounts ? 'Unlock' : 'Intro'}
      screenOptions={{
        headerShown: false,
        cardStyle: {
          backgroundColor: theme.background,
        },
      }}>
      <Stack.Screen name="Intro" component={IntroScreen} />
      <Stack.Screen name="Signup" component={SignupScreen} />
      <Stack.Screen name="Unlock" component={UnlockScreen} />
      <Stack.Screen name="AddAccount" component={AddAccountScreen} />
      <Stack.Screen name="AddAccountByKey" component={AddAccountByKeyScreen} />
      <Stack.Screen name="AddAccountByMaster" component={AddAccountByMasterScreen} />
      <Stack.Screen name="ScanQR" component={ScanQRScreen} />
    </Stack.Navigator>
  );
};

export default AuthStack;
