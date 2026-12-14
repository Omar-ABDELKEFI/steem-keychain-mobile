/**
 * Steem Keychain Mobile - Custom JSON Request Component
 *
 * UI component for handling custom_json requests from dApps.
 * Used for follow, reblog, and other custom operations.
 */

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {Account} from '@/shared/types/actions.interfaces';
import {RequestId, RequestCustomJSON} from '@/shared/types/keychain.interface';
import {RequestComponentCommonProps} from './requestOperations.types';
import {useTheme} from '@/shared/context/theme.context';
import {broadcastJson} from '@/utils/steemLibs.utils';
import {getMk} from '@/services/crypto/mk.utils';
import {executeWithAccountKeys} from '@/features/accounts/store/accounts.actions';
import AccountSelector from './components/AccountSelector';
import DontShowAgainCheckbox from './components/DontShowAgainCheckbox';
import {canTrustOperation, trustOperation} from '@/utils/trustedOperations.utils';
import {Logger} from '@/services/logging';
import {useScreenshotProtection} from '@/shared/hooks/useScreenshotProtection';

interface Props extends RequestComponentCommonProps<RequestCustomJSON> {
  request: RequestCustomJSON & RequestId;
}

const Custom: React.FC<Props> = ({request, accounts, closeGracefully, sendResponse, sendError}) => {
  useScreenshotProtection();
  const {request_id, ...data} = request;
  // Normalize: Steem account names are always lowercase
  const username = data.username?.trim().toLowerCase() || '';
  const {id, json, method, display_msg} = data;
  const displayMessage = typeof display_msg === 'string' ? display_msg.trim() : '';
  const {theme} = useTheme();
  const [loading, setLoading] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);

  // Account selection for anonymous requests (username is null)
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);

  // Determine if this requires active authority
  const isActiveRequired = method?.toLowerCase() === 'active';
  const keyType = isActiveRequired ? 'active' : 'posting';

  // Set initial account
  useEffect(() => {
    if (username) {
      const account = accounts.find(a => a.name === username);
      if (account) {
        setSelectedAccount(account);
      }
    } else if (accounts.length > 0) {
      // Default to first account with required key
      const accountWithKey = accounts.find(acc =>
        acc.keys === null || acc.keys === undefined ? undefined : Reflect.get(acc.keys, keyType),
      );
      setSelectedAccount(accountWithKey || accounts[0]);
    }
  }, [username, accounts, keyType]);

  // Parse JSON for display
  let parsedJson: unknown;
  try {
    parsedJson = typeof json === 'string' ? JSON.parse(json) : json;
  } catch {
    parsedJson = json;
  }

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

    if (
      !(selectedAccount.keys === null || selectedAccount.keys === undefined
        ? undefined
        : Reflect.get(selectedAccount.keys, keyType))
    ) {
      sendError({
        data: data,
        request_id: request_id || 0,
        error: 'missing_key',
        message: `${keyType} key not available for this account`,
      });
      return;
    }

    // Get master key for decryption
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
        keyType,
        async decryptedKeys => {
          const decryptedKey = decryptedKeys?.[keyType as keyof typeof decryptedKeys];
          if (!decryptedKey) {
            sendError({
              data: data,
              request_id: request_id || 0,
              error: 'decrypt_failed',
              message: `Failed to decrypt ${keyType} key`,
            });
            return;
          }

          // Broadcast the custom_json transaction
          const result = await broadcastJson(
            decryptedKey,
            selectedAccount.name,
            id,
            isActiveRequired,
            json,
          );

          // Save trust preference if checkbox is checked
          if (dontShowAgain && data.domain) {
            await trustOperation(data.domain, 'custom', selectedAccount.name, keyType);
          }

          const responseData = {...data, username: selectedAccount.name};

          sendResponse({
            data: responseData,
            request_id: request_id || 0,
            result: result,
            message: `Successfully broadcasted custom_json: ${id}`,
          });
          closeGracefully();
        },
        mk,
      );
    } catch (error: unknown) {
      Logger.error('[Custom] Operation failed', error);
      sendError({
        data: data,
        request_id: request_id || 0,
        error: (error as Error).message || 'Custom JSON failed',
        message: (error as Error).message || 'Failed to broadcast custom_json',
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
        <Ionicons name="code-slash-outline" size={40} color={theme.primary} />
        <Text style={[styles.title, {color: theme.text}]}>Custom JSON</Text>
        {displayMessage ? (
          <Text style={[styles.subtitle, {color: theme.textSecondary}]} numberOfLines={2}>
            {displayMessage}
          </Text>
        ) : null}
      </View>

      <View style={[styles.detailsCard, {backgroundColor: theme.surface}]}>
        {/* Account Selector */}
        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Account</Text>
          {!username && accounts.length > 1 ? (
            <AccountSelector
              accounts={accounts}
              selectedAccount={selectedAccount}
              onSelect={setSelectedAccount}
              keyType={keyType}
            />
          ) : (
            <Text style={[styles.value, {color: theme.text}]}>
              @{selectedAccount?.name || username || 'None'}
            </Text>
          )}
        </View>

        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>ID</Text>
          <Text style={[styles.value, {color: theme.primary}]}>{id}</Text>
        </View>

        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Authority</Text>
          <Text style={[styles.value, {color: isActiveRequired ? '#EF4444' : theme.text}]}>
            {isActiveRequired ? 'Active' : 'Posting'}
          </Text>
        </View>

        <View style={styles.jsonRow}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Payload</Text>
          <ScrollView
            style={[styles.jsonScroll, {backgroundColor: theme.background}]}
            nestedScrollEnabled>
            <Text style={[styles.jsonPreview, {color: theme.textSecondary}]}>
              {JSON.stringify(parsedJson, null, 2)}
            </Text>
          </ScrollView>
        </View>
      </View>

      {/* Don't show again checkbox */}
      <DontShowAgainCheckbox
        checked={dontShowAgain}
        onChange={setDontShowAgain}
        operationName="custom JSON"
        visible={canTrustOperation(data.domain, 'custom', keyType)}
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
  container: {padding: 16, paddingBottom: 8},
  header: {alignItems: 'center', marginBottom: 16},
  title: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 20,
    marginTop: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    lineHeight: 18,
    marginTop: 6,
    textAlign: 'center',
  },
  detailsCard: {
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  jsonRow: {
    paddingTop: 9,
  },
  label: {
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    flex: 1,
  },
  value: {
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    flex: 2,
    textAlign: 'right',
  },
  jsonScroll: {
    maxHeight: 110,
    marginTop: 6,
    borderRadius: 8,
  },
  jsonPreview: {
    fontFamily: 'monospace',
    fontSize: 11,
    padding: 10,
    lineHeight: 15,
  },
  buttons: {
    flexDirection: 'row',
    gap: 12,
    paddingBottom: 4,
  },
  button: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    borderWidth: 1,
  },
  confirmButton: {},
  buttonText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
  },
});

export default Custom;
