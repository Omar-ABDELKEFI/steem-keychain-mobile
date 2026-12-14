/**
 * Main Stack Navigator
 *
 * Handles all main app screens after authentication.
 * Uses feature flags to gate access to screens.
 */

import React from 'react';
import {createStackNavigator} from '@react-navigation/stack';
import {useTheme} from '@/shared/context/theme.context';
import FeatureGate from '@/shared/components/FeatureGate';
import {FeatureFlags} from '@/config/featureFlags.config';

// Screens
import WalletScreen from '@/features/wallet/components/WalletScreen';
import AddAccountScreen from '@/features/accounts/components/AddAccountScreen';
import AddAccountByKeyScreen from '@/features/accounts/components/AddAccountByKeyScreen';
import AddAccountByMasterScreen from '@/features/accounts/components/AddAccountByMasterScreen';
import ScanQRScreen from '@/features/accounts/components/ScanQRScreen';
import ManageAccountsScreen from '@/features/accounts/components/ManageAccountsScreen';
import SettingsScreen from '@/features/settings/components/SettingsScreen';
import RPCSettingsScreen from '@/features/settings/components/RPCSettingsScreen';
import NotificationSettingsScreen from '@/features/settings/components/NotificationSettingsScreen';
import PrivacyPolicyScreen from '@/features/settings/components/PrivacyPolicyScreen';
import TermsOfServiceScreen from '@/features/settings/components/TermsOfServiceScreen';

// Notifications Screen
import NotificationsScreen from '@/features/notifications/components/NotificationsScreen';

// Operation Screens
import TransferScreen from '@/features/operations/components/TransferScreen';
import ReceiveScreen from '@/features/operations/components/ReceiveScreen';
import PowerUpScreen from '@/features/operations/components/PowerUpScreen';
import DelegateScreen from '@/features/operations/components/DelegateScreen';
import DelegationsScreen from '@/features/wallet/components/DelegationsScreen';

// Governance Screens
import {
  WitnessVotingScreen,
  ProxyScreen,
  SavingsScreen,
  PowerDownScreen,
  AccountHistoryScreen,
  ProposalsScreen,
} from '@/features/governance/components';

// Browser Screen
import BrowserScreen from '@/features/browser/screens/Browser.screen';
import UniversalScannerScreen from '@/features/scanner/components/UniversalScannerScreen';

// Prop-forwarding feature gate HOC
const withFeatureGate = <P extends object>(
  Component: React.ComponentType<P>,
  feature: FeatureFlags,
  featureName: string,
): React.FC<P> => {
  const WrappedComponent: React.FC<P> = (props: P) => (
    <FeatureGate feature={feature} featureName={featureName}>
      <Component {...props} />
    </FeatureGate>
  );
  WrappedComponent.displayName = `WithFeatureGate(${Component.displayName || Component.name || 'Component'})`;
  return WrappedComponent;
};

// Feature-gated screen wrappers preserving navigation and route props
const GatedTransferScreen = withFeatureGate(
  TransferScreen,
  FeatureFlags.SEND_TRANSFER,
  'Send Tokens',
);
const GatedReceiveScreen = withFeatureGate(
  ReceiveScreen,
  FeatureFlags.RECEIVE_QR,
  'Receive Tokens',
);
const GatedPowerUpScreen = withFeatureGate(PowerUpScreen, FeatureFlags.POWER_UP, 'Power Up');
const GatedDelegateScreen = withFeatureGate(DelegateScreen, FeatureFlags.DELEGATION, 'Delegation');
const GatedDelegationsScreen = withFeatureGate(
  DelegationsScreen,
  FeatureFlags.DELEGATION_VIEW,
  'Delegations',
);
const GatedSettingsScreen = withFeatureGate(
  SettingsScreen,
  FeatureFlags.SETTINGS_BASIC,
  'Settings',
);
const GatedRPCSettingsScreen = withFeatureGate(
  RPCSettingsScreen,
  FeatureFlags.RPC_SETTINGS,
  'RPC Settings',
);
const GatedNotificationSettingsScreen = withFeatureGate(
  NotificationSettingsScreen,
  FeatureFlags.NOTIFICATION_SETTINGS,
  'Notification Settings',
);
const GatedNotificationsScreen = withFeatureGate(
  NotificationsScreen,
  FeatureFlags.ACTIVITY_NOTIFICATIONS,
  'Notifications',
);
const GatedBrowserScreen = withFeatureGate(BrowserScreen, FeatureFlags.BROWSER_WEBVIEW, 'Browser');
const GatedWitnessVotingScreen = withFeatureGate(
  WitnessVotingScreen,
  FeatureFlags.WITNESS_VOTING,
  'Witness Voting',
);
const GatedProxyScreen = withFeatureGate(ProxyScreen, FeatureFlags.PROXY_SETTING, 'Proxy Voting');
const GatedSavingsScreen = withFeatureGate(SavingsScreen, FeatureFlags.SAVINGS_DEPOSIT, 'Savings');
const GatedPowerDownScreen = withFeatureGate(
  PowerDownScreen,
  FeatureFlags.POWER_DOWN,
  'Power Down',
);
const GatedAccountHistoryScreen = withFeatureGate(
  AccountHistoryScreen,
  FeatureFlags.ACCOUNT_HISTORY_VIEW,
  'Account History',
);
const GatedProposalsScreen = withFeatureGate(
  ProposalsScreen,
  FeatureFlags.PROPOSALS_VIEW,
  'Proposals',
);
const GatedManageAccountsScreen = withFeatureGate(
  ManageAccountsScreen,
  FeatureFlags.MANAGE_ACCOUNTS,
  'Manage Accounts',
);

import {MainStackParamList} from './types';
export type {MainStackParamList};

const Stack = createStackNavigator<MainStackParamList, string>();

const MainStack: React.FC = () => {
  const {theme} = useTheme();

  const screenOptions = {
    headerStyle: {
      backgroundColor: theme.card,
      elevation: 0,
      shadowOpacity: 0,
      borderBottomWidth: 0,
    },
    headerTintColor: theme.text,
    headerTitleStyle: {
      fontWeight: '600' as const,
    },
    cardStyle: {
      backgroundColor: theme.background,
    },
  };

  return (
    <Stack.Navigator id="main-stack" screenOptions={screenOptions}>
      <Stack.Screen name="Wallet" component={WalletScreen} options={{headerShown: false}} />
      <Stack.Screen name="Browser" component={GatedBrowserScreen} options={{headerShown: false}} />
      <Stack.Screen name="AddAccount" component={AddAccountScreen} options={{headerShown: false}} />
      <Stack.Screen
        name="AddAccountByKey"
        component={AddAccountByKeyScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="AddAccountByMaster"
        component={AddAccountByMasterScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen name="ScanQR" component={ScanQRScreen} options={{headerShown: false}} />
      <Stack.Screen
        name="UniversalScanner"
        component={UniversalScannerScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="ManageAccounts"
        component={GatedManageAccountsScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="Settings"
        component={GatedSettingsScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="Transfer"
        component={GatedTransferScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen name="Receive" component={GatedReceiveScreen} options={{headerShown: false}} />
      <Stack.Screen name="PowerUp" component={GatedPowerUpScreen} options={{headerShown: false}} />
      <Stack.Screen
        name="Delegate"
        component={GatedDelegateScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="Delegations"
        component={GatedDelegationsScreen}
        options={{headerShown: false}}
      />
      {/* Settings Screens */}
      <Stack.Screen
        name="RPCSettings"
        component={GatedRPCSettingsScreen}
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="NotificationSettings"
        component={GatedNotificationSettingsScreen}
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="PrivacyPolicy"
        component={PrivacyPolicyScreen}
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="TermsOfService"
        component={TermsOfServiceScreen}
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="Notifications"
        component={GatedNotificationsScreen}
        options={{headerShown: false}}
      />
      {/* Governance Screens */}
      <Stack.Screen
        name="WitnessVoting"
        component={GatedWitnessVotingScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen name="Proxy" component={GatedProxyScreen} options={{headerShown: false}} />
      <Stack.Screen name="Savings" component={GatedSavingsScreen} options={{headerShown: false}} />
      <Stack.Screen
        name="PowerDown"
        component={GatedPowerDownScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="AccountHistory"
        component={GatedAccountHistoryScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="Proposals"
        component={GatedProposalsScreen}
        options={{headerShown: false}}
      />
    </Stack.Navigator>
  );
};

export default MainStack;
