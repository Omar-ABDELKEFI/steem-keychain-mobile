/**
 * Steem Keychain Mobile - Remove Key Authority Request Component
 *
 * Removes a public key from an authority role on the user's account.
 */

import React, {useEffect, useState} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, ActivityIndicator} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {RequestId, RequestRemoveKeyAuthority} from '@/shared/types/keychain.interface';
import {RequestComponentCommonProps} from './requestOperations.types';
import {useTheme} from '@/shared/context/theme.context';
import {getAccount, updateAccount, removeKeyFromAuthority} from '@/utils/steemLibs.utils';
import {getMk} from '@/services/crypto/mk.utils';
import {executeWithAccountKeys} from '@/features/accounts/store/accounts.actions';
import AccountSelector from './components/AccountSelector';
import DontShowAgainCheckbox from './components/DontShowAgainCheckbox';
import {trustOperation} from '@/utils/trustedOperations.utils';
import {Account} from '@/shared/types/actions.interfaces';
import {Logger} from '@/services/logging';
import {useScreenshotProtection} from '@/shared/hooks/useScreenshotProtection';

interface Props extends RequestComponentCommonProps<RequestRemoveKeyAuthority> {
  request: RequestRemoveKeyAuthority & RequestId;
}

const RemoveKeyAuthority: React.FC<Props> = ({
  request,
  accounts,
  closeGracefully,
  sendResponse,
  sendError,
}) => {
  useScreenshotProtection();
  const {request_id, ...data} = request;
  const {authorizedKey, role} = data;
  const username = data.username?.trim().toLowerCase() || '';
  const {theme} = useTheme();
  const [loading, setLoading] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);

  useEffect(() => {
    if (username) {
      const account = accounts.find(a => a.name === username);
      if (account) {
        setSelectedAccount(account);
      }
    } else if (accounts.length > 0) {
      const accountWithActiveKey = accounts.find(acc => acc.keys?.active);
      setSelectedAccount(accountWithActiveKey || accounts[0]);
    }
  }, [username, accounts]);

  const getRoleLabel = (): string => {
    switch (role?.toLowerCase()) {
      case 'posting':
        return 'Posting';
      case 'active':
        return 'Active';
      case 'owner':
        return 'Owner';
      default:
        return role || 'Unknown';
    }
  };

  const truncateKey = (key: string): string => {
    if (!key || key.length < 20) {
      return key;
    }
    return `${key.substring(0, 10)}...${key.substring(key.length - 8)}`;
  };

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

          const chainAccount = await getAccount(selectedAccount.name);
          if (!chainAccount) {
            throw new Error('Account not found on blockchain');
          }

          const roleKey = role?.toLowerCase() || 'posting';
          const currentAuth = Reflect.get(chainAccount, roleKey) as
            import('@/shared/types/steem.types').Authority | undefined;
          if (!currentAuth) {
            throw new Error(`Cannot read ${roleKey} authority from blockchain`);
          }

          const updatedAuth = removeKeyFromAuthority(currentAuth, authorizedKey);

          const result = await updateAccount(
            decryptedKeys.active,
            selectedAccount.name,
            roleKey === 'owner' ? updatedAuth : undefined,
            roleKey === 'active' ? updatedAuth : undefined,
            roleKey === 'posting' ? updatedAuth : undefined,
            chainAccount.memo_key,
            chainAccount.json_metadata,
          );

          if (dontShowAgain && data.domain) {
            await trustOperation(data.domain, 'removeKeyAuthority');
          }

          sendResponse({
            data: {...data, username: selectedAccount.name},
            request_id: request_id || 0,
            result,
            message: `Successfully removed key from ${getRoleLabel()} authority`,
          });
          closeGracefully();
        },
        mk,
      );
    } catch (error: unknown) {
      Logger.error('[RemoveKeyAuthority] Operation failed', error);
      sendError({
        data: data,
        request_id: request_id || 0,
        error: (error as Error).message || 'Authority update failed',
        message: (error as Error).message || 'Failed to remove key authority',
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
        <Ionicons name="key-outline" size={48} color={theme.primary} />
        <Text style={[styles.title, {color: theme.text}]}>Remove Key Authority</Text>
      </View>

      <View style={[styles.infoBanner, {backgroundColor: 'rgba(245, 158, 11, 0.15)'}]}>
        <Ionicons name="information-circle-outline" size={20} color="#F59E0B" />
        <Text style={[styles.infoText, {color: '#F59E0B'}]}>
          This removes a public key from your {getRoleLabel()} authority. The corresponding private
          key will no longer have {getRoleLabel()} access.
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
          <Text style={[styles.label, {color: theme.textSecondary}]}>Remove Key</Text>
          <Text
            style={[styles.value, {color: theme.primary, fontFamily: 'JetBrains-Mono'}]}
            numberOfLines={1}>
            {truncateKey(authorizedKey)}
          </Text>
        </View>
        <View style={[styles.row, {borderBottomWidth: 0}]}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Authority Role</Text>
          <Text style={[styles.value, {color: theme.text}]}>{getRoleLabel()}</Text>
        </View>
      </View>

      <DontShowAgainCheckbox
        checked={dontShowAgain}
        onChange={setDontShowAgain}
        operationName="authority changes"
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
            <Text style={[styles.buttonText, {color: '#FFFFFF'}]}>Remove Key</Text>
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
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  infoText: {fontFamily: 'Inter-Medium', fontSize: 13, marginLeft: 8, flex: 1, lineHeight: 20},
  detailsCard: {borderRadius: 12, padding: 16, marginBottom: 16},
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  label: {fontFamily: 'Inter-Regular', fontSize: 14, minWidth: 60},
  value: {fontFamily: 'Inter-Medium', fontSize: 14, textAlign: 'right', flex: 1, marginLeft: 16},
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

export default RemoveKeyAuthority;
