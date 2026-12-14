/**
 * Custom Drawer Content
 *
 * Account switching and navigation drawer.
 */

import React, {useMemo} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, Image, useWindowDimensions} from 'react-native';
import {DrawerContentScrollView, DrawerContentComponentProps} from '@react-navigation/drawer';
import {Ionicons} from '@expo/vector-icons';
import {useTheme, ThemeColors} from '@/shared/context/theme.context';
import {useAppSelector, useAppDispatch} from '@/shared/hooks/redux';
import {setActiveAccount} from '@/features/accounts/store/activeAccount.actions';
import {LogoCompact} from '@/assets/brand';
import Avatar from '@/shared/components/Avatar';
import {FeatureFlags, isFeatureEnabled} from '@/config/featureFlags.config';

interface AccountItemProps {
  name: string;
  isActive: boolean;
  theme: ThemeColors;
  onPress: (name: string) => void;
}

const AccountItem = React.memo<AccountItemProps>(({name, isActive, theme, onPress}) => (
  <TouchableOpacity
    hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
    accessibilityRole="button"
    style={[
      styles.accountItem,
      {
        backgroundColor: isActive ? theme.primary + '20' : 'transparent',
      },
    ]}
    onPress={() => {
      onPress(name);
    }}>
    <Avatar username={name} size="sm" showBorder={isActive} borderColor={theme.primary} />
    <Text style={[styles.accountName, {color: isActive ? theme.primary : theme.text}]}>
      @{name}
    </Text>
    {isActive && <Ionicons name="checkmark" size={18} color={theme.primary} />}
  </TouchableOpacity>
));

interface DrawerNavItemProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  screen: string;
  theme: ThemeColors;
  onPress: (screen: string) => void;
}

const DrawerNavItem = React.memo(({icon, label, screen, theme, onPress}: DrawerNavItemProps) => (
  <TouchableOpacity
    hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
    accessibilityRole="button"
    style={styles.navItem}
    onPress={() => {
      onPress(screen);
    }}>
    <Ionicons name={icon} size={22} color={theme.primary} style={styles.navIcon} />
    <Text style={[styles.navText, {color: theme.text}]}>{label}</Text>
  </TouchableOpacity>
));

const DrawerContent: React.FC<DrawerContentComponentProps> = props => {
  const {theme} = useTheme();
  const dispatch = useAppDispatch();
  const accounts = useAppSelector(state => state.accounts);
  const activeAccount = useAppSelector(state => state.activeAccount);
  const {width: screenWidth} = useWindowDimensions();

  // Responsive logo size - logo is 3520x1216 (aspect ratio ~2.89)
  const logoSize = useMemo(() => {
    const width = Math.min(screenWidth * 0.6, 220);
    const aspectRatio = 3520 / 1216; // ~2.89
    return {
      width,
      height: width / aspectRatio,
    };
  }, [screenWidth]);

  const accountList = Array.isArray(accounts) ? accounts : [];

  const handleAccountSwitch = React.useCallback(
    (accountName: string) => {
      void dispatch(setActiveAccount(accountName));
      props.navigation.closeDrawer();
    },
    [dispatch, props.navigation],
  );

  const handleAddAccount = React.useCallback(() => {
    props.navigation.closeDrawer();
    props.navigation.navigate('MainStack', {screen: 'AddAccount'});
  }, [props.navigation]);

  const handleManageAccounts = React.useCallback(() => {
    props.navigation.closeDrawer();
    props.navigation.navigate('MainStack', {screen: 'ManageAccounts'});
  }, [props.navigation]);

  const navigateTo = React.useCallback(
    (screen: string) => {
      props.navigation.closeDrawer();
      props.navigation.navigate('MainStack', {screen});
    },
    [props.navigation],
  );

  return (
    <DrawerContentScrollView
      {...props}
      style={[styles.container, {backgroundColor: theme.background}]}>
      {/* Header */}
      <View style={[styles.header, {borderBottomColor: theme.border}]}>
        <Image
          source={LogoCompact}
          style={[styles.headerLogo, {width: logoSize.width, height: logoSize.height}]}
          resizeMode="contain"
        />
      </View>

      {/* Accounts Section */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, {color: theme.textSecondary}]}>ACCOUNTS</Text>
        {/* Show active account info */}
        {activeAccount?.name && (
          <View style={[styles.activeAccountInfo, {backgroundColor: theme.primary + '15'}]}>
            <Avatar
              username={activeAccount.name}
              size="sm"
              showBorder
              borderColor={theme.primary}
            />
            <Text style={[styles.activeAccountName, {color: theme.primary}]}>
              @{activeAccount.name}
            </Text>
          </View>
        )}

        {/* Account switching - Only show if feature is enabled and has multiple accounts */}
        {isFeatureEnabled(FeatureFlags.DRAWER_ACCOUNT_SWITCH) ? (
          <>
            {accountList.length > 1 && (
              <Text style={[styles.switchLabel, {color: theme.textSecondary}]}>Switch Account</Text>
            )}
            {accountList.length > 0 ? (
              accountList
                .filter((account): account is typeof account & {name: string} =>
                  Boolean(account.name && account.name !== activeAccount?.name),
                )
                .map(account => (
                  <AccountItem
                    key={account.name}
                    name={account.name}
                    isActive={false}
                    theme={theme}
                    onPress={handleAccountSwitch}
                  />
                ))
            ) : (
              <Text style={[styles.noAccounts, {color: theme.textSecondary}]}>
                No accounts added
              </Text>
            )}
          </>
        ) : (
          accountList.length === 0 && (
            <Text style={[styles.noAccounts, {color: theme.textSecondary}]}>No accounts added</Text>
          )
        )}

        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={[styles.addAccountButton, {borderColor: theme.primary}]}
          onPress={handleAddAccount}>
          <Text style={[styles.addAccountIcon, {color: theme.primary}]}>+</Text>
          <Text style={[styles.addAccountText, {color: theme.primary}]}>Add Account</Text>
        </TouchableOpacity>

        {isFeatureEnabled(FeatureFlags.MANAGE_ACCOUNTS) && accountList.length > 0 && (
          <TouchableOpacity
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
            accessibilityRole="button"
            style={[styles.manageAccountsButton, {borderColor: theme.border}]}
            onPress={handleManageAccounts}>
            <Ionicons name="settings-outline" size={18} color={theme.textSecondary} />
            <Text style={[styles.manageAccountsText, {color: theme.textSecondary}]}>
              Manage Accounts
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Navigation Section - Only show when navigation features are enabled (post Phase 1) */}
      {(isFeatureEnabled(FeatureFlags.BROWSER_WEBVIEW) ||
        isFeatureEnabled(FeatureFlags.ACCOUNT_HISTORY_VIEW) ||
        isFeatureEnabled(FeatureFlags.SETTINGS_BASIC)) && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, {color: theme.textSecondary}]}>NAVIGATION</Text>
          {isFeatureEnabled(FeatureFlags.BROWSER_WEBVIEW) && (
            <DrawerNavItem
              icon="globe-outline"
              label="Browser"
              screen="Browser"
              theme={theme}
              onPress={navigateTo}
            />
          )}
          {isFeatureEnabled(FeatureFlags.ACCOUNT_HISTORY_VIEW) && (
            <DrawerNavItem
              icon="time-outline"
              label="History"
              screen="AccountHistory"
              theme={theme}
              onPress={navigateTo}
            />
          )}
          {isFeatureEnabled(FeatureFlags.SETTINGS_BASIC) && (
            <DrawerNavItem
              icon="settings-outline"
              label="Settings"
              screen="Settings"
              theme={theme}
              onPress={navigateTo}
            />
          )}
        </View>
      )}

      {/* Operations Section */}
      {(isFeatureEnabled(FeatureFlags.SEND_TRANSFER) ||
        isFeatureEnabled(FeatureFlags.RECEIVE_QR) ||
        isFeatureEnabled(FeatureFlags.POWER_UP) ||
        isFeatureEnabled(FeatureFlags.POWER_DOWN) ||
        isFeatureEnabled(FeatureFlags.DELEGATION) ||
        isFeatureEnabled(FeatureFlags.SAVINGS_DEPOSIT)) && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, {color: theme.textSecondary}]}>OPERATIONS</Text>
          {isFeatureEnabled(FeatureFlags.SEND_TRANSFER) && (
            <DrawerNavItem
              icon="arrow-up-circle-outline"
              label="Transfer"
              screen="Transfer"
              theme={theme}
              onPress={navigateTo}
            />
          )}
          {isFeatureEnabled(FeatureFlags.RECEIVE_QR) && (
            <DrawerNavItem
              icon="arrow-down-circle-outline"
              label="Receive"
              screen="Receive"
              theme={theme}
              onPress={navigateTo}
            />
          )}
          {isFeatureEnabled(FeatureFlags.POWER_UP) && (
            <DrawerNavItem
              icon="flash-outline"
              label="Power Up"
              screen="PowerUp"
              theme={theme}
              onPress={navigateTo}
            />
          )}
          {isFeatureEnabled(FeatureFlags.POWER_DOWN) && (
            <DrawerNavItem
              icon="trending-down-outline"
              label="Power Down"
              screen="PowerDown"
              theme={theme}
              onPress={navigateTo}
            />
          )}
          {isFeatureEnabled(FeatureFlags.DELEGATION) && (
            <DrawerNavItem
              icon="git-compare-outline"
              label="Delegate"
              screen="Delegate"
              theme={theme}
              onPress={navigateTo}
            />
          )}
          {isFeatureEnabled(FeatureFlags.SAVINGS_DEPOSIT) && (
            <DrawerNavItem
              icon="shield-checkmark-outline"
              label="Savings"
              screen="Savings"
              theme={theme}
              onPress={navigateTo}
            />
          )}
        </View>
      )}

      {/* Governance Section */}
      {(isFeatureEnabled(FeatureFlags.WITNESS_VOTING) ||
        isFeatureEnabled(FeatureFlags.PROXY_SETTING) ||
        isFeatureEnabled(FeatureFlags.PROPOSALS_VIEW)) && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, {color: theme.textSecondary}]}>GOVERNANCE</Text>
          {isFeatureEnabled(FeatureFlags.WITNESS_VOTING) && (
            <DrawerNavItem
              icon="people-outline"
              label="Witnesses"
              screen="WitnessVoting"
              theme={theme}
              onPress={navigateTo}
            />
          )}
          {isFeatureEnabled(FeatureFlags.PROXY_SETTING) && (
            <DrawerNavItem
              icon="person-add-outline"
              label="Proxy"
              screen="Proxy"
              theme={theme}
              onPress={navigateTo}
            />
          )}
          {isFeatureEnabled(FeatureFlags.PROPOSALS_VIEW) && (
            <DrawerNavItem
              icon="document-text-outline"
              label="Proposals"
              screen="Proposals"
              theme={theme}
              onPress={navigateTo}
            />
          )}
        </View>
      )}

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={[styles.version, {color: theme.textSecondary}]}>Version 1.0.0</Text>
      </View>
    </DrawerContentScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    padding: 20,
    borderBottomWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerLogo: {
    width: 180,
    height: 50,
  },
  section: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1,
    marginBottom: 12,
  },
  accountItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginBottom: 4,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  accountName: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
  },
  checkmark: {
    fontSize: 18,
  },
  noAccounts: {
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 16,
  },
  activeAccountInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  activeAccountName: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 12,
  },
  switchLabel: {
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: 0.5,
    marginTop: 8,
    marginBottom: 4,
  },
  addAccountButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderStyle: 'dashed',
    marginTop: 8,
  },
  addAccountIcon: {
    fontSize: 20,
    marginRight: 8,
  },
  addAccountText: {
    fontSize: 14,
    fontWeight: '600',
  },
  manageAccountsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 8,
    gap: 8,
  },
  manageAccountsText: {
    fontSize: 13,
    fontWeight: '500',
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginBottom: 4,
  },
  navIcon: {
    marginRight: 12,
  },
  navText: {
    fontSize: 16,
  },
  footer: {
    padding: 24,
    alignItems: 'center',
  },
  version: {
    fontSize: 12,
  },
});

export default DrawerContent;
