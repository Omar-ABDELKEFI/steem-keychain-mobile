/**
 * Settings Screen
 *
 * App settings and preferences.
 */

import React, {useCallback, useState} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, ScrollView, Switch} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {Ionicons} from '@expo/vector-icons';
import Header from '@/shared/components/Header';
import {useTheme} from '@/shared/context/theme.context';
import {useDialog} from '@/shared/context/dialog.context';
import {useAppSelector, useAppDispatch} from '@/shared/hooks/redux';
import {setPreferences, resetPreferences} from '@/features/settings/store/preferences.actions';
import {
  lockWallet,
  getMk,
  saveMkToSecureStore,
  removeMkFromSecureStore,
  removeMasterKeyHash,
} from '@/services/crypto/mk.utils';
import {BiometricCapability, getBiometricCapability} from '@/services/crypto/biometric.utils';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {setAuth, resetAuth} from '@/features/auth/store/auth.actions';
import {clearAccounts} from '@/features/accounts/store/accounts.actions';
import {clearActiveAccount} from '@/features/accounts/store/activeAccount.actions';
import {CLEAR_LAST_ACCOUNT} from '@/features/accounts/store/lastAccount.reducer';
import {RESET_SETTINGS} from '@/features/settings/store/settings.reducer';
import {CLEAR_BROWSER_HISTORY, SET_FAVORITES} from '@/features/browser/store/browser.reducer';
import {EncryptedStorageUtils} from '@/services/storage/encryptedStorage.utils';
import {Semantic} from '@/shared/styles/theme';
import {Logger} from '@/services/logging';
import {SafeAreaView} from 'react-native-safe-area-context';
import {isFeatureEnabled, FeatureFlags} from '@/config/featureFlags.config';
import {
  getAllTrustedOperations,
  clearDomainTrust,
  clearAllTrust,
  getOperationDisplayName,
} from '@/utils/trustedOperations.utils';
import {getSupportedCurrencies, getCurrencyDisplayInfo} from '@/services/CurrencyService';
interface SettingsItemProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  value?: boolean;
  onPress?: () => void;
  onValueChange?: (value: boolean) => void;
  theme: Record<string, string>;
  danger?: boolean;
}

const SettingsItem: React.FC<SettingsItemProps> = ({
  icon,
  title,
  subtitle,
  value,
  onPress,
  onValueChange,
  theme,
  danger,
}) => (
  <TouchableOpacity
    hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
    accessibilityRole="button"
    style={[styles.settingsItem, {backgroundColor: theme.card, borderColor: theme.border}]}
    onPress={onPress}
    disabled={value !== undefined}>
    <View
      style={[
        styles.iconContainer,
        {backgroundColor: danger ? Semantic.errorBg : theme.accentMuted},
      ]}>
      <Ionicons name={icon} size={20} color={danger ? Semantic.error : theme.primary} />
    </View>
    <View style={styles.settingsContent}>
      <Text style={[styles.settingsTitle, {color: danger ? Semantic.error : theme.text}]}>
        {title}
      </Text>
      {subtitle && (
        <Text style={[styles.settingsSubtitle, {color: theme.textSecondary}]}>{subtitle}</Text>
      )}
    </View>
    {value !== undefined && onValueChange && (
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{false: theme.border, true: theme.accentStrong}}
        thumbColor={value ? theme.primary : '#f4f3f4'}
      />
    )}
    {onPress && value === undefined && (
      <Ionicons name="chevron-forward" size={20} color={theme.textTertiary} />
    )}
  </TouchableOpacity>
);

const SettingsScreen: React.FC = () => {
  const {theme} = useTheme();
  const {showConfirm, showActionSheet} = useDialog();
  const navigation =
    useNavigation<import('@react-navigation/native').NavigationProp<Record<string, unknown>>>();
  const dispatch = useAppDispatch();
  const preferences = useAppSelector(state => state.preferences);
  const [biometricCapability, setBiometricCapability] = useState<BiometricCapability | 'checking'>(
    'checking',
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void getBiometricCapability().then(capability => {
        if (active) {
          setBiometricCapability(capability);
        }
      });
      return () => {
        active = false;
      };
    }, []),
  );

  const handleLock = async () => {
    const confirmed = await showConfirm({
      title: 'Lock Wallet?',
      message: "Your wallet will be locked and you'll need your password to unlock it again.",
      variant: 'danger',
      confirmLabel: 'Lock Now',
      confirmIcon: 'lock-closed-outline',
    });

    if (confirmed) {
      lockWallet();
      dispatch(setAuth({isUnlocked: false, hasAccounts: true}));
    }
  };

  const handleBiometricToggle = async (enabled: boolean) => {
    try {
      if (enabled) {
        // Verify hardware & enrollment before touching SecureStore to avoid native rejections
        const capability = await getBiometricCapability();
        setBiometricCapability(capability);
        if (capability !== 'available') {
          if (preferences?.useBiometric) {
            dispatch(setPreferences({useBiometric: false}));
          }
          await showConfirm({
            title:
              capability === 'no_hardware' ? 'Biometrics Unavailable' : 'Biometrics Not Enrolled',
            message:
              capability === 'no_hardware'
                ? 'This device does not support biometric authentication.'
                : 'No biometrics are enrolled on this device. Please add a fingerprint or Face ID in your device settings first.',
            variant: 'info',
            confirmLabel: 'OK',
            showCancel: false,
          });
          return;
        }

        // Save MK to secure store for biometric unlock
        const mk = getMk();
        if (mk) {
          await saveMkToSecureStore(mk);
          dispatch(setPreferences({useBiometric: true}));
        } else {
          await showConfirm({
            title: 'Wallet Locked',
            message: 'Please unlock your wallet first to enable biometric.',
            variant: 'warning',
            confirmLabel: 'OK',
            showCancel: false,
          });
        }
      } else {
        // Remove MK from secure store
        await removeMkFromSecureStore();
        dispatch(setPreferences({useBiometric: false}));
      }
    } catch (error) {
      Logger.warn('Biometric toggle failed or cancelled', {
        error: error instanceof Error ? error.message : String(error),
      });
      await showConfirm({
        title: 'Biometric Authentication',
        message: 'Could not update biometric settings. Authentication may have been cancelled.',
        variant: 'warning',
        confirmLabel: 'OK',
        showCancel: false,
      });
    }
  };

  const handleAutoLockChange = async () => {
    const currentTime = preferences?.autoLockTime ?? 5;
    const result = await showActionSheet({
      title: 'Auto-Lock Timer',
      message: 'Lock wallet after inactivity',
      options: [
        {label: '1 minute', value: 1, selected: currentTime === 1},
        {label: '5 minutes', value: 5, selected: currentTime === 5},
        {label: '15 minutes', value: 15, selected: currentTime === 15},
      ],
    });
    if (result !== null) {
      dispatch(setPreferences({autoLockTime: result as number}));
    }
  };

  const handleTrustedSites = async () => {
    const trustedOps = getAllTrustedOperations();
    const domains = Object.keys(trustedOps);

    if (domains.length === 0) {
      await showConfirm({
        title: 'Trusted Sites',
        message:
          'No trusted sites. When you check "Don\'t ask again" for an operation, the site will appear here.',
        variant: 'info',
        confirmLabel: 'OK',
        showCancel: false,
      });
      return;
    }

    // Show list of trusted domains with action sheet
    const domainOptions = domains.map(domain => ({
      label: `${domain} (${String(Reflect.get(trustedOps, domain).length)} ops)`,
      value: domain,
    }));
    domainOptions.push({
      label: 'Clear All Trusted Sites',
      value: 'clear_all',
    });

    const result = await showActionSheet({
      title: 'Trusted Sites',
      message: 'Sites with "Don\'t ask again" enabled',
      options: domainOptions,
    });

    if (result === 'clear_all') {
      const confirmed = await showConfirm({
        title: 'Clear All?',
        message: 'This will remove all "Don\'t ask again" preferences for all sites.',
        variant: 'danger',
        confirmLabel: 'Clear All',
      });
      if (confirmed) {
        await clearAllTrust();
        await showConfirm({
          title: 'Done',
          message: 'All trusted sites cleared.',
          variant: 'success',
          confirmLabel: 'OK',
          showCancel: false,
        });
      }
    } else if (result !== null) {
      void showDomainDetails(result as string, trustedOps[result as string]);
    }
  };

  const showDomainDetails = async (domain: string, operations: string[]) => {
    const opNames = operations.map(op => getOperationDisplayName(op)).join(', ');

    const confirmed = await showConfirm({
      title: domain,
      message: `Trusted operations:\n${opNames}`,
      variant: 'info',
      confirmLabel: 'Remove Trust',
      confirmIcon: 'trash-outline',
    });

    if (confirmed) {
      await clearDomainTrust(domain);
      await showConfirm({
        title: 'Done',
        message: `Trust removed for ${domain}`,
        variant: 'success',
        confirmLabel: 'OK',
        showCancel: false,
      });
    }
  };

  const handleCurrencyChange = async () => {
    const currencies = getSupportedCurrencies();
    const currentCurrency = preferences?.currency || 'USD';

    if (currencies.length === 0) {
      await showConfirm({
        title: 'Currency Rates',
        message: 'Currency rates are still loading. Please try again in a moment.',
        variant: 'info',
        confirmLabel: 'OK',
        showCancel: false,
      });
      return;
    }

    const options = currencies.map(rate => {
      const info = getCurrencyDisplayInfo(rate.symbol);
      const displaySym = info.displaySymbol !== rate.symbol ? ` (${info.displaySymbol})` : '';
      return {
        label: `${rate.symbol}${displaySym} — ${info.name}`,
        value: rate.symbol,
        selected: rate.symbol === currentCurrency,
      };
    });

    const result = await showActionSheet({
      title: 'Display Currency',
      message: 'Choose the currency for balance display',
      options,
    });

    if (result !== null) {
      dispatch(setPreferences({currency: result as string}));
    }
  };

  const handleClearData = async () => {
    const confirmed = await showConfirm({
      title: 'Clear All Data?',
      message: 'This will remove all accounts and reset the app. This action cannot be undone.',
      variant: 'danger',
      confirmLabel: 'Clear Data',
      confirmIcon: 'trash-outline',
    });

    if (confirmed) {
      try {
        // Clear master key from memory and secure store
        lockWallet();
        await removeMkFromSecureStore();
        await removeMasterKeyHash();

        // Clear all encrypted storage (accounts, etc.) and AsyncStorage
        await clearAllTrust();
        await EncryptedStorageUtils.clearEncryptedStorage();
        await AsyncStorage.clear();

        // Reset Redux state - RootNavigator will auto-redirect to Intro
        // based on auth state (hasAccounts: false, isUnlocked: false)
        dispatch(clearAccounts());
        dispatch(clearActiveAccount());
        dispatch({type: CLEAR_LAST_ACCOUNT});
        dispatch({type: RESET_SETTINGS});
        dispatch({type: CLEAR_BROWSER_HISTORY});
        dispatch({type: SET_FAVORITES, payload: {favorites: []}});
        dispatch(resetPreferences());
        dispatch(resetAuth());
      } catch (error) {
        Logger.error('Failed to clear data', error);
        await showConfirm({
          title: 'Error',
          message: 'Failed to clear data. Please try again.',
          variant: 'danger',
          confirmLabel: 'OK',
          showCancel: false,
        });
      }
    }
  };

  return (
    <SafeAreaView
      style={[styles.container, {backgroundColor: theme.background}]}
      edges={['bottom']}>
      <Header title="Settings" />

      <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent}>
        {/* ============================================================ */}
        {/* PHASE 1 (R4): Security Settings - biometric, auto-lock, lock */}
        {/* ============================================================ */}
        {(isFeatureEnabled(FeatureFlags.BIOMETRIC_SETTINGS) ||
          isFeatureEnabled(FeatureFlags.AUTO_LOCK) ||
          isFeatureEnabled(FeatureFlags.LOCK_NOW)) && (
          <>
            <Text style={[styles.sectionTitle, {color: theme.textSecondary}]}>SECURITY</Text>
            <View style={styles.section}>
              {isFeatureEnabled(FeatureFlags.BIOMETRIC_SETTINGS) && (
                <SettingsItem
                  icon="finger-print-outline"
                  title="Biometric Unlock"
                  subtitle={
                    biometricCapability === 'no_hardware'
                      ? 'Biometric hardware not available'
                      : biometricCapability === 'not_enrolled'
                        ? 'No biometrics enrolled on this device'
                        : 'Use Face ID / Fingerprint'
                  }
                  value={biometricCapability === 'available' && (preferences?.useBiometric ?? true)}
                  onValueChange={val => {
                    void handleBiometricToggle(val);
                  }}
                  theme={theme}
                />
              )}
              {isFeatureEnabled(FeatureFlags.AUTO_LOCK) && (
                <SettingsItem
                  icon="time-outline"
                  title="Auto-Lock"
                  subtitle={`After ${String(preferences?.autoLockTime ?? 5)} ${(preferences?.autoLockTime ?? 5) === 1 ? 'minute' : 'minutes'}`}
                  onPress={() => {
                    void handleAutoLockChange();
                  }}
                  theme={theme}
                />
              )}
              {isFeatureEnabled(FeatureFlags.LOCK_NOW) && (
                <SettingsItem
                  icon="lock-closed-outline"
                  title="Lock Now"
                  subtitle="Lock the wallet immediately"
                  onPress={() => {
                    void handleLock();
                  }}
                  theme={theme}
                />
              )}
            </View>
          </>
        )}

        {/* ============================================================ */}
        {/* PHASE 9 (R37): Trusted Operations                            */}
        {/* ============================================================ */}
        {isFeatureEnabled(FeatureFlags.TRUSTED_OPERATIONS) && (
          <>
            <Text style={[styles.sectionTitle, {color: theme.textSecondary}]}>PRIVACY</Text>
            <View style={styles.section}>
              <SettingsItem
                icon="shield-checkmark-outline"
                title="Trusted Sites"
                subtitle="Manage 'Don't ask again' sites"
                onPress={() => {
                  void handleTrustedSites();
                }}
                theme={theme}
              />
            </View>
          </>
        )}

        {/* ============================================================ */}
        {/* PHASE 9 (R38): Activity Notifications                        */}
        {/* ============================================================ */}
        {isFeatureEnabled(FeatureFlags.ACTIVITY_NOTIFICATIONS) && (
          <>
            <Text style={[styles.sectionTitle, {color: theme.textSecondary}]}>NOTIFICATIONS</Text>
            <View style={styles.section}>
              <SettingsItem
                icon="list-outline"
                title="Activity"
                subtitle="View all notifications"
                onPress={() => {
                  navigation.navigate('Notifications');
                }}
                theme={theme}
              />
              {isFeatureEnabled(FeatureFlags.NOTIFICATION_SETTINGS) && (
                <SettingsItem
                  icon="settings-outline"
                  title="Preferences"
                  subtitle="Manage notification settings"
                  onPress={() => {
                    navigation.navigate('NotificationSettings');
                  }}
                  theme={theme}
                />
              )}
            </View>
          </>
        )}

        {/* ============================================================ */}
        {/* PHASE 10 (R41): RPC Settings                                 */}
        {/* ============================================================ */}
        {isFeatureEnabled(FeatureFlags.RPC_SETTINGS) && (
          <>
            <Text style={[styles.sectionTitle, {color: theme.textSecondary}]}>NETWORK</Text>
            <View style={styles.section}>
              <SettingsItem
                icon="globe-outline"
                title="RPC Node"
                subtitle={preferences?.rpcNode || 'api.steemit.com'}
                onPress={() => {
                  navigation.navigate('RPCSettings');
                }}
                theme={theme}
              />
            </View>
          </>
        )}

        {/* ============================================================ */}
        {/* DISPLAY: Currency Picker                                       */}
        {/* ============================================================ */}
        {isFeatureEnabled(FeatureFlags.PRICE_DISPLAY) && (
          <>
            <Text style={[styles.sectionTitle, {color: theme.textSecondary}]}>DISPLAY</Text>
            <View style={styles.section}>
              <SettingsItem
                icon="cash-outline"
                title="Currency"
                subtitle={(() => {
                  const info = getCurrencyDisplayInfo(preferences?.currency || 'USD');
                  const sym = info.displaySymbol !== info.symbol ? ` (${info.displaySymbol})` : '';
                  return `${info.symbol}${sym} — ${info.name}`;
                })()}
                onPress={() => {
                  void handleCurrencyChange();
                }}
                theme={theme}
              />
            </View>
          </>
        )}

        {/* ============================================================ */}
        {/* PHASE 10 (R44): About & Clear Data                           */}
        {/* ============================================================ */}
        {isFeatureEnabled(FeatureFlags.CLEAR_DATA_ABOUT) && (
          <>
            <Text style={[styles.sectionTitle, {color: theme.textSecondary}]}>ABOUT</Text>
            <View style={styles.section}>
              <SettingsItem
                icon="information-circle-outline"
                title="Version"
                subtitle="1.0.0"
                theme={theme}
              />
              <SettingsItem
                icon="shield-checkmark-outline"
                title="Privacy Policy"
                subtitle="View privacy policy"
                onPress={() => {
                  navigation.navigate('PrivacyPolicy');
                }}
                theme={theme}
              />
              <SettingsItem
                icon="document-text-outline"
                title="Terms of Service"
                subtitle="View terms of service"
                onPress={() => {
                  navigation.navigate('TermsOfService');
                }}
                theme={theme}
              />
            </View>

            <Text style={[styles.sectionTitle, {color: Semantic.error}]}>DANGER ZONE</Text>
            <View style={styles.section}>
              <SettingsItem
                icon="trash-outline"
                title="Clear All Data"
                subtitle="Remove all accounts and reset app"
                onPress={() => {
                  void handleClearData();
                }}
                theme={theme}
                danger
              />
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 1,
    marginTop: 26,
    marginBottom: 10,
    marginLeft: 4,
  },
  section: {
    gap: 10,
  },
  settingsItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  settingsContent: {
    flex: 1,
  },
  settingsTitle: {
    fontSize: 17,
    fontWeight: '500',
    letterSpacing: -0.25,
  },
  settingsSubtitle: {
    fontSize: 14,
    marginTop: 3,
    lineHeight: 20,
  },
});

export default SettingsScreen;
