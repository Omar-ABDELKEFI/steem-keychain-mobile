/**
 * Steem Keychain Mobile - Create Claimed Account Request Component
 *
 * Creates a new Steem account using a claimed account token.
 * CRITICAL OPERATION: Creates a permanent blockchain account.
 */

import React, {useEffect, useState} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, ActivityIndicator} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {RequestId, RequestCreateClaimedAccount} from '@/shared/types/keychain.interface';
import {RequestComponentCommonProps} from './requestOperations.types';
import {useTheme} from '@/shared/context/theme.context';
import {createClaimedAccount} from '@/utils/steemLibs.utils';
import {getMk} from '@/services/crypto/mk.utils';
import {executeWithAccountKeys} from '@/features/accounts/store/accounts.actions';
import AccountSelector from './components/AccountSelector';
import DontShowAgainCheckbox from './components/DontShowAgainCheckbox';
import {trustOperation} from '@/utils/trustedOperations.utils';
import {Account} from '@/shared/types/actions.interfaces';
import {Logger} from '@/services/logging';
import {useScreenshotProtection} from '@/shared/hooks/useScreenshotProtection';

interface Props extends RequestComponentCommonProps<RequestCreateClaimedAccount> {
  request: RequestCreateClaimedAccount & RequestId;
}

const CreateClaimedAccount: React.FC<Props> = ({
  request,
  accounts,
  closeGracefully,
  sendResponse,
  sendError,
}) => {
  useScreenshotProtection();
  const {request_id, ...data} = request;
  const {owner, active, posting, memo} = data;
  const new_account = data.new_account?.trim().toLowerCase() || '';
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

  // Parse authority from string (could be JSON or public key)
  const parseAuthority = (auth: unknown): Record<string, unknown> => {
    if (typeof auth === 'object' && auth !== null) {
      return auth as Record<string, unknown>;
    }
    try {
      const parsed = JSON.parse(auth as string) as Record<string, unknown>;
      return parsed;
    } catch {
      // If it's a single public key, wrap it in standard authority format
      return {
        weight_threshold: 1,
        account_auths: [],
        key_auths: [[auth, 1]],
      };
    }
  };

  // Validate account name
  const isValidAccountName = (name: string): boolean => {
    if (!name || name.length < 3 || name.length > 16) {
      return false;
    }
    return /^[a-z][a-z0-9.-]*[a-z0-9]$/.test(name);
  };

  const handleConfirm = async () => {
    if (!selectedAccount) {
      sendError({
        data: data,
        request_id: request_id || 0,
        error: 'no_account',
        message: 'No account selected',
      });
      closeGracefully();
      return;
    }
    if (!isValidAccountName(new_account)) {
      sendError({
        data: data,
        request_id: request_id || 0,
        error: 'invalid_account_name',
        message: 'Invalid account name. Must be 3-16 chars, lowercase, start with letter.',
      });
      closeGracefully();
      return;
    }
    if (!selectedAccount.keys?.active) {
      sendError({
        data: data,
        request_id: request_id || 0,
        error: 'missing_key',
        message: 'Active key not available for this account',
      });
      closeGracefully();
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
      closeGracefully();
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
            closeGracefully();
            return;
          }

          const ownerAuth = parseAuthority(owner);
          const activeAuth = parseAuthority(active);
          const postingAuth = parseAuthority(posting);

          const result = await createClaimedAccount(
            decryptedKeys.active,
            selectedAccount.name,
            new_account,
            ownerAuth as unknown as Parameters<typeof createClaimedAccount>[3],
            activeAuth as unknown as Parameters<typeof createClaimedAccount>[4],
            postingAuth as unknown as Parameters<typeof createClaimedAccount>[5],
            memo || '',
          );

          if (dontShowAgain && data.domain) {
            await trustOperation(data.domain, 'createClaimedAccount');
          }

          sendResponse({
            data: {...data, username: selectedAccount.name},
            request_id: request_id || 0,
            result,
            message: `Successfully created account @${new_account}`,
          });
          closeGracefully();
        },
        mk,
      );
    } catch (error: unknown) {
      Logger.error('[CreateClaimedAccount] Operation failed', error);
      sendError({
        data: data,
        request_id: request_id || 0,
        error: (error as Error).message || 'Account creation failed',
        message: (error as Error).message || 'Failed to create claimed account',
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
      <View style={[styles.infoBanner, {backgroundColor: 'rgba(245, 158, 11, 0.15)'}]}>
        <Ionicons name="information-circle-outline" size={16} color="#F59E0B" />
        <Text style={[styles.infoText, {color: '#F59E0B'}]}>
          This will use one of your claimed account tokens. This action is irreversible.
        </Text>
      </View>

      <View style={[styles.detailsCard, {backgroundColor: theme.surface}]}>
        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Creator</Text>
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
          <Text style={[styles.label, {color: theme.textSecondary}]}>New Account</Text>
          <Text style={[styles.value, {color: theme.primary}]}>@{new_account}</Text>
        </View>
        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Memo Key</Text>
          <Text style={[styles.value, {color: theme.text}]} numberOfLines={1}>
            {memo ? `${memo.substring(0, 10)}...${memo.substring(memo.length - 6)}` : 'None'}
          </Text>
        </View>
        <View style={[styles.row, {borderBottomWidth: 0}]}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Authorities</Text>
          <Text style={[styles.value, {color: theme.text}]}>Owner, Active, Posting</Text>
        </View>
      </View>

      <DontShowAgainCheckbox
        checked={dontShowAgain}
        onChange={setDontShowAgain}
        operationName="account creation"
      />

      <View style={styles.buttons}>
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={[styles.button, styles.cancelButton, {borderColor: theme.border}]}
          onPress={() => {
            handleCancel();
          }}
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
            <Text style={[styles.buttonText, {color: '#FFFFFF'}]}>Create Account</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {padding: 16, paddingTop: 8},
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  infoText: {fontFamily: 'Inter-Medium', fontSize: 12, marginLeft: 8, flex: 1, lineHeight: 16},
  detailsCard: {borderRadius: 12, padding: 12, marginBottom: 12},
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  label: {fontFamily: 'Inter-Regular', fontSize: 14, minWidth: 60},
  value: {fontFamily: 'Inter-Medium', fontSize: 14, textAlign: 'right', flex: 1, marginLeft: 16},
  buttons: {flexDirection: 'row', gap: 12, marginTop: 4},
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

export default CreateClaimedAccount;
