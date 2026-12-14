/**
 * Steem Keychain Mobile - Proxy Request Component
 *
 * UI component for handling proxy set/remove requests from dApps.
 */

import React, {useState, useEffect} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, ActivityIndicator} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {Account} from '@/shared/types/actions.interfaces';
import {RequestId, RequestProxy} from '@/shared/types/keychain.interface';
import {RequestComponentCommonProps} from './requestOperations.types';
import {useTheme} from '@/shared/context/theme.context';
import {setProxy} from '@/utils/steemLibs.utils';
import {getMk} from '@/services/crypto/mk.utils';
import {executeWithAccountKeys} from '@/features/accounts/store/accounts.actions';
import AccountSelector from './components/AccountSelector';
import DontShowAgainCheckbox from './components/DontShowAgainCheckbox';
import {trustOperation} from '@/utils/trustedOperations.utils';
import {Logger} from '@/services/logging';
import {useScreenshotProtection} from '@/shared/hooks/useScreenshotProtection';

interface Props extends RequestComponentCommonProps<RequestProxy> {
  request: RequestProxy & RequestId;
}

const Proxy: React.FC<Props> = ({request, accounts, closeGracefully, sendResponse, sendError}) => {
  useScreenshotProtection();
  const {request_id, ...data} = request;
  // Normalize: Steem account names are always lowercase
  const username = data.username?.trim().toLowerCase() || '';
  const proxy = data.proxy?.trim().toLowerCase() || '';
  const {theme} = useTheme();
  const [loading, setLoading] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);

  const isSettingProxy = !!proxy;

  useEffect(() => {
    if (username) {
      const account = accounts.find(a => a.name === username);
      if (account) {
        setSelectedAccount(account);
      }
    } else if (accounts.length > 0) {
      const accountWithKey = accounts.find(acc => acc.keys?.active);
      setSelectedAccount(accountWithKey || accounts[0]);
    }
  }, [username, accounts]);

  const handleConfirm = async () => {
    if (!selectedAccount) {
      sendError({
        data: data,
        request_id: request_id || 0,
        error: 'no_account',
        message: 'No account selected',
      });
      return;
    }

    if (!selectedAccount.keys?.active) {
      sendError({
        data: data,
        request_id: request_id || 0,
        error: 'missing_key',
        message: 'Active key not available for this account',
      });
      return;
    }

    const mk = getMk();
    if (!mk) {
      sendError({
        data: data,
        request_id: request_id || 0,
        error: 'locked',
        message: 'Wallet is locked. Please unlock first.',
      });
      return;
    }

    setLoading(true);
    try {
      await executeWithAccountKeys(
        selectedAccount.name,
        accounts,
        'active',
        async decryptedKeys => {
          if (!decryptedKeys?.active) {
            sendError({
              data: data,
              request_id: request_id || 0,
              error: 'decrypt_failed',
              message: 'Failed to decrypt active key',
            });
            return;
          }

          const result = await setProxy(decryptedKeys.active, selectedAccount.name, proxy || '');

          if (dontShowAgain && data.domain) {
            await trustOperation(data.domain, 'proxy');
          }

          const responseData = {...data, username: selectedAccount.name};

          sendResponse({
            data: responseData,
            request_id: request_id || 0,
            result: result,
            message: isSettingProxy
              ? `Successfully set @${proxy} as proxy`
              : 'Successfully removed proxy',
          });
          closeGracefully();
        },
        mk,
      );
    } catch (error: unknown) {
      Logger.error('[Proxy] Operation failed', error);
      sendError({
        data: data,
        request_id: request_id || 0,
        error: (error as Error).message || 'Proxy operation failed',
        message: (error as Error).message || 'Failed to broadcast proxy operation',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    sendError({
      data: data,
      request_id: request_id || 0,
      error: 'user_cancel',
      message: 'Request was canceled by the user.',
    });
    closeGracefully();
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Ionicons
          name="people-outline"
          size={48}
          color={isSettingProxy ? theme.primary : '#F59E0B'}
        />
        <Text style={[styles.title, {color: theme.text}]}>
          {isSettingProxy ? 'Set Proxy' : 'Remove Proxy'}
        </Text>
      </View>

      <View style={[styles.detailsCard, {backgroundColor: theme.surface}]}>
        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Account</Text>
          {!username && accounts.length > 1 ? (
            <AccountSelector
              accounts={accounts}
              selectedAccount={selectedAccount}
              onSelect={setSelectedAccount}
              keyType="active"
            />
          ) : (
            <Text style={[styles.value, {color: theme.text}]}>
              @{selectedAccount?.name || username || 'None'}
            </Text>
          )}
        </View>

        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>
            {isSettingProxy ? 'Proxy' : 'Action'}
          </Text>
          <Text style={[styles.value, {color: theme.text}]}>
            {isSettingProxy ? `@${proxy}` : 'Remove current proxy'}
          </Text>
        </View>
      </View>

      {/* Info about proxy */}
      {isSettingProxy && (
        <View style={[styles.info, {backgroundColor: theme.surface}]}>
          <Ionicons name="information-circle-outline" size={16} color={theme.primary} />
          <Text style={[styles.infoText, {color: theme.textSecondary}]}>
            Setting a proxy gives @{proxy} the ability to vote on witnesses and proposals on your
            behalf.
          </Text>
        </View>
      )}

      <DontShowAgainCheckbox
        checked={dontShowAgain}
        onChange={setDontShowAgain}
        operationName="proxy settings"
      />

      <View style={styles.buttons}>
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={[styles.button, styles.cancelButton, {borderColor: theme.border}]}
          onPress={handleCancel}
          disabled={loading}>
          <Text style={[styles.buttonText, {color: theme.textSecondary}]}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={[styles.button, styles.confirmButton, {backgroundColor: theme.primary}]}
          onPress={() => {
            void handleConfirm();
          }}
          disabled={loading || !selectedAccount}>
          {loading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={[styles.buttonText, {color: '#FFFFFF'}]}>Confirm</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {padding: 16},
  header: {alignItems: 'center', marginBottom: 24},
  title: {fontFamily: 'Inter-SemiBold', fontSize: 20, marginTop: 12},
  detailsCard: {borderRadius: 12, padding: 16, marginBottom: 16},
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  label: {fontFamily: 'Inter-Regular', fontSize: 14},
  value: {fontFamily: 'Inter-Medium', fontSize: 14, textAlign: 'right', flex: 1, marginLeft: 16},
  info: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    gap: 8,
  },
  infoText: {fontFamily: 'Inter-Regular', fontSize: 12, flex: 1, lineHeight: 18},
  buttons: {flexDirection: 'row', gap: 12, marginTop: 8},
  button: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {borderWidth: 1},
  confirmButton: {},
  buttonText: {fontFamily: 'Inter-SemiBold', fontSize: 16},
});

export default Proxy;
