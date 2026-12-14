import {useNetwork} from '@/shared/context/NetworkContext';
/**
 * ProxyScreen
 *
 * Screen for setting or clearing witness voting proxy.
 * When a proxy is set, the proxy account votes on behalf of the user.
 */

import React, {useState, useCallback, useEffect, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Keyboard,
} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useTheme} from '@/shared/context/theme.context';
import Header from '@/shared/components/Header';
import {useAppSelector, useAppDispatch} from '@/shared/hooks/redux';
import {getAccount, setProxy} from '@/utils/steemLibs.utils';
import {
  refreshActiveAccount,
  patchActiveAccount,
} from '@/features/accounts/store/activeAccount.actions';
import {beautifyTransferError} from '@/utils/transfer.utils';
import useActiveKey from '@/features/auth/hooks/useActiveKey';
import {Avatar} from '@/shared/components';
import KeyboardAwareScreen from '@/shared/components/KeyboardAwareScreen';
import {FeatureFlags, isFeatureEnabled} from '@/config/featureFlags.config';
import ConfirmDialog from '@/shared/components/ConfirmDialog';
import Toast from '@/shared/components/Toast';
import {Logger} from '@/services/logging';

const isValidSteemUsername = (name: string): boolean => {
  if (name.length < 3 || name.length > 16) {
    return false;
  }
  const segments = name.split('.');
  return segments.every(seg => /^[a-z][a-z0-9-]{1,14}[a-z0-9]$/.test(seg));
};

const ProxyScreen: React.FC = () => {
  const {theme} = useTheme();
  const {isConnected} = useNetwork();
  const dispatch = useAppDispatch();

  const activeAccount = useAppSelector(state => state.activeAccount);
  const {withActiveKey} = useActiveKey();

  const [currentProxy, setCurrentProxy] = useState<string>('');
  const [newProxy, setNewProxy] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSetting, setIsSetting] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [witnessVotesCount, setWitnessVotesCount] = useState(0);

  // Confirm dialog state
  const pendingConfirmAction = useRef<(() => Promise<void>) | null>(null);
  const [confirmDialog, setConfirmDialog] = useState({
    visible: false,
    title: '',
    message: '',
    variant: 'warning' as 'warning' | 'danger',
    confirmLabel: 'Confirm',
  });
  const [toast, setToast] = useState<{
    visible: boolean;
    message: string;
    type: 'success' | 'error' | 'warning';
  }>({visible: false, message: '', type: 'success'});

  // Load current proxy — uses Redux account data (instant, no RPC)
  const loadProxy = useCallback(() => {
    try {
      if (activeAccount?.name) {
        const account = activeAccount.account;
        if (account) {
          setCurrentProxy(account.proxy || '');
          setWitnessVotesCount(account.witness_votes?.length || 0);
        }
      }
    } catch (error) {
      Logger.error('Failed to load proxy', error);
    } finally {
      setIsLoading(false);
    }
  }, [activeAccount?.name, activeAccount?.account]);

  useEffect(() => {
    loadProxy();
  }, [loadProxy]);

  // Reset form state and refresh chain state when active account changes / screen mounts
  useEffect(() => {
    setNewProxy('');
    if (activeAccount?.name) {
      void dispatch(refreshActiveAccount());
    }
  }, [activeAccount?.name, dispatch]);

  // Perform the actual set proxy operation
  const performSetProxy = useCallback(
    async (proxyName: string) => {
      if (!activeAccount?.name) {
        return;
      }
      const accountName = activeAccount.name;
      setIsSetting(true);
      try {
        await withActiveKey(async activeKey => {
          await setProxy(activeKey, accountName, proxyName);
        });

        setCurrentProxy(proxyName);
        setNewProxy('');
        setWitnessVotesCount(0);
        if (activeAccount.account) {
          dispatch(
            patchActiveAccount(accountName, {
              proxy: proxyName,
              witness_votes: [],
            }),
          );
        }

        setToast({
          visible: true,
          message: `@${proxyName} is now your witness voting proxy.`,
          type: 'success',
        });
      } catch (error) {
        if (__DEV__) {
          Logger.error('Set proxy failed', error);
        }
        setToast({
          visible: true,
          message: beautifyTransferError(error),
          type: 'error',
        });
      } finally {
        setIsSetting(false);
      }
    },
    [activeAccount?.name, activeAccount?.account, withActiveKey, dispatch],
  );

  // Handle set proxy
  const handleSetProxy = useCallback(async () => {
    if (!activeAccount?.name || !newProxy.trim() || isSetting || isClearing) {
      return;
    }

    if (!isConnected) {
      setToast({visible: true, message: 'No internet connection.', type: 'error'});
      return;
    }

    Keyboard.dismiss();

    const proxyName = newProxy.trim().toLowerCase().replace(/^@+/, '');

    if (!isValidSteemUsername(proxyName)) {
      setToast({visible: true, message: 'Invalid username format.', type: 'error'});
      return;
    }

    // Cannot proxy to yourself
    if (proxyName === activeAccount.name.toLowerCase()) {
      setToast({visible: true, message: 'You cannot set yourself as a proxy.', type: 'error'});
      return;
    }

    // Validate proxy account exists
    setIsSetting(true);
    try {
      const proxyAccount = await getAccount(proxyName);
      if (!proxyAccount) {
        setToast({visible: true, message: `Account @${proxyName} does not exist.`, type: 'error'});
        return;
      }
    } catch {
      setToast({visible: true, message: 'Failed to verify proxy account.', type: 'error'});
      return;
    } finally {
      setIsSetting(false);
    }

    // Warn about losing witness votes if they have any
    if (witnessVotesCount > 0) {
      pendingConfirmAction.current = () => performSetProxy(proxyName);
      setConfirmDialog({
        visible: true,
        title: 'Warning',
        message: `Setting a proxy will remove your ${String(witnessVotesCount)} current witness vote${witnessVotesCount > 1 ? 's' : ''}. @${proxyName} will vote on your behalf. Continue?`,
        variant: 'warning',
        confirmLabel: 'Set Proxy',
      });
    } else {
      pendingConfirmAction.current = () => performSetProxy(proxyName);
      setConfirmDialog({
        visible: true,
        title: 'Set Proxy',
        message: `Set @${proxyName} as your witness voting proxy?`,
        variant: 'warning',
        confirmLabel: 'Confirm',
      });
    }
  }, [
    activeAccount?.name,
    newProxy,
    witnessVotesCount,
    performSetProxy,
    isSetting,
    isClearing,
    isConnected,
  ]);

  // Execute clear proxy (called from confirm dialog)
  const executeClearProxy = useCallback(async () => {
    if (!activeAccount?.name) {
      return;
    }
    const accountName = activeAccount.name;
    setIsClearing(true);
    try {
      // Empty string clears the proxy
      await withActiveKey(async activeKey => {
        await setProxy(activeKey, accountName, '');
      });

      setCurrentProxy('');
      if (activeAccount.account) {
        dispatch(
          patchActiveAccount(accountName, {
            proxy: '',
          }),
        );
      }

      setToast({
        visible: true,
        message: 'Proxy removed. You can now vote for witnesses directly.',
        type: 'success',
      });
    } catch (error) {
      if (__DEV__) {
        Logger.error('Clear proxy failed', error);
      }
      setToast({
        visible: true,
        message: beautifyTransferError(error),
        type: 'error',
      });
    } finally {
      setIsClearing(false);
    }
  }, [activeAccount?.name, activeAccount?.account, withActiveKey, dispatch]);

  // Handle clear proxy
  const handleClearProxy = useCallback(() => {
    if (!activeAccount?.name || !currentProxy || isClearing || isSetting) {
      return;
    }

    if (!isConnected) {
      setToast({visible: true, message: 'No internet connection.', type: 'error'});
      return;
    }

    pendingConfirmAction.current = executeClearProxy;
    setConfirmDialog({
      visible: true,
      title: 'Clear Proxy',
      message: `Remove @${currentProxy} as your witness voting proxy? You will need to vote for witnesses manually.`,
      variant: 'danger',
      confirmLabel: 'Clear Proxy',
    });
  }, [activeAccount?.name, currentProxy, executeClearProxy, isClearing, isSetting, isConnected]);

  if (isLoading) {
    return (
      <View style={[styles.container, {backgroundColor: theme.background}]}>
        <Header title="Witness Proxy" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </View>
    );
  }

  // Feature flag guard
  if (!isFeatureEnabled(FeatureFlags.PROXY_SETTING)) {
    return (
      <View style={[styles.container, {backgroundColor: theme.background}]}>
        <Header title="Witness Proxy" />
        <View style={styles.loadingContainer}>
          <Ionicons name="time-outline" size={48} color={theme.textSecondary} />
          <Text style={[styles.loadingText, {color: theme.textSecondary}]}>
            Proxy settings will be available soon.
          </Text>
        </View>
      </View>
    );
  }

  // Header component
  const headerComponent = <Header title="Witness Proxy" includeSafeArea={false} />;

  return (
    <>
      <KeyboardAwareScreen
        backgroundColor={theme.background}
        header={headerComponent}
        contentContainerStyle={styles.content}>
        {/* Info Card */}
        <View style={[styles.infoCard, {backgroundColor: theme.card}]}>
          <Ionicons name="information-circle-outline" size={24} color={theme.primary} />
          <Text style={[styles.infoText, {color: theme.textSecondary}]}>
            A proxy is an account that votes for witnesses on your behalf. When you set a proxy,
            your witness votes are replaced by the proxy's choices.
          </Text>
        </View>

        {/* Current Proxy Status */}
        <View style={[styles.statusCard, {backgroundColor: theme.card}]}>
          <Text style={[styles.statusLabel, {color: theme.textSecondary}]}>Current Proxy</Text>
          {currentProxy ? (
            <View style={styles.currentProxyContainer}>
              <View style={styles.proxyInfo}>
                <Avatar username={currentProxy} size="md" showBorder borderColor={theme.primary} />
                <Text style={[styles.proxyName, {color: theme.text}]}>@{currentProxy}</Text>
              </View>
              <TouchableOpacity
                hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                accessibilityRole="button"
                style={[styles.clearButton, {backgroundColor: theme.error + '20'}]}
                onPress={() => {
                  handleClearProxy();
                }}
                disabled={isClearing}>
                {isClearing ? (
                  <ActivityIndicator size="small" color={theme.error} />
                ) : (
                  <>
                    <Ionicons name="close-circle" size={20} color={theme.error} />
                    <Text style={[styles.clearButtonText, {color: theme.error}]}>Clear Proxy</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.noProxyContainer}>
              <Ionicons name="person-outline" size={32} color={theme.textSecondary} />
              <Text style={[styles.noProxyText, {color: theme.textSecondary}]}>No proxy set</Text>
              {witnessVotesCount > 0 && (
                <Text style={[styles.votesText, {color: theme.primary}]}>
                  You have {witnessVotesCount} witness vote
                  {witnessVotesCount > 1 ? 's' : ''}
                </Text>
              )}
            </View>
          )}
        </View>

        {/* Set New Proxy */}
        {!currentProxy && (
          <View style={[styles.setProxyCard, {backgroundColor: theme.card}]}>
            <Text style={[styles.setProxyLabel, {color: theme.text}]}>Set a Proxy</Text>
            <Text style={[styles.setProxyHint, {color: theme.textSecondary}]}>
              Enter the username of an account you trust to vote for witnesses on your behalf.
            </Text>

            <View style={styles.inputContainer}>
              <Text style={[styles.atSymbol, {color: theme.textSecondary}]}>@</Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    color: theme.text,
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                  },
                ]}
                value={newProxy}
                onChangeText={val => {
                  setNewProxy(val.replace(/^@+/, ''));
                }}
                placeholder="username"
                placeholderTextColor={theme.textSecondary}
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={16}
                returnKeyType="done"
                onSubmitEditing={() => {
                  void handleSetProxy();
                }}
              />
            </View>

            <TouchableOpacity
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
              accessibilityRole="button"
              style={[
                styles.setButton,
                {
                  backgroundColor: newProxy.trim() ? theme.primary : theme.primary + '50',
                },
              ]}
              onPress={() => {
                void handleSetProxy();
              }}
              disabled={!newProxy.trim() || isSetting}>
              {isSetting ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={20} color="#fff" />
                  <Text style={styles.setButtonText}>Set Proxy</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* Popular Proxies Suggestion */}
        {!currentProxy && (
          <View style={styles.suggestionSection}>
            <Text style={[styles.suggestionTitle, {color: theme.textSecondary}]}>Tip</Text>
            <Text style={[styles.suggestionText, {color: theme.textSecondary}]}>
              Choose a trusted community member or organization that aligns with your values. They
              will vote for witnesses that they believe are best for the Steem blockchain.
            </Text>
          </View>
        )}
      </KeyboardAwareScreen>

      {/* Confirm Dialog */}
      <ConfirmDialog
        visible={confirmDialog.visible}
        title={confirmDialog.title}
        message={confirmDialog.message}
        variant={confirmDialog.variant}
        confirmLabel={confirmDialog.confirmLabel}
        onConfirm={() => {
          void (async () => {
            setConfirmDialog(prev => ({...prev, visible: false}));
            if (pendingConfirmAction.current) {
              await pendingConfirmAction.current();
              pendingConfirmAction.current = null;
            }
          })();
        }}
        onCancel={() => {
          setConfirmDialog(prev => ({...prev, visible: false}));
          pendingConfirmAction.current = null;
        }}
        loading={isSetting || isClearing}
      />

      {/* Toast */}
      <Toast
        visible={toast.visible}
        message={toast.message}
        type={toast.type}
        onHide={() => {
          setToast(prev => ({...prev, visible: false}));
        }}
      />
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  content: {
    padding: 16,
  },
  infoCard: {
    flexDirection: 'row',
    padding: 16,
    borderRadius: 12,
    gap: 12,
    marginBottom: 16,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'Inter-Regular',
    lineHeight: 20,
  },
  statusCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  statusLabel: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  currentProxyContainer: {
    gap: 16,
  },
  proxyInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  proxyName: {
    fontSize: 18,
    fontFamily: 'Inter-SemiBold',
  },
  clearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  clearButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
  },
  noProxyContainer: {
    alignItems: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  noProxyText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
  },
  votesText: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
  },
  setProxyCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  setProxyLabel: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    marginBottom: 8,
  },
  setProxyHint: {
    fontSize: 13,
    fontFamily: 'Inter-Regular',
    lineHeight: 20,
    marginBottom: 16,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  atSymbol: {
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    marginRight: 4,
  },
  input: {
    flex: 1,
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 16,
    fontFamily: 'Inter-Regular',
  },
  setButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 8,
    gap: 8,
  },
  setButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
  },
  suggestionSection: {
    paddingTop: 8,
  },
  suggestionTitle: {
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
    marginBottom: 8,
  },
  suggestionText: {
    fontSize: 13,
    fontFamily: 'Inter-Regular',
    lineHeight: 20,
  },
  loadingText: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    textAlign: 'center' as const,
    marginTop: 12,
  },
});

export default ProxyScreen;
