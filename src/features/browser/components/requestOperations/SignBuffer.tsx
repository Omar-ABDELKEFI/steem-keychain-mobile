/**
 * Steem Keychain Mobile - Sign Buffer Request Component
 *
 * Signs a message with the user's private key.
 * Used by dApps like SteemWorld for login verification.
 */

import React, {useState, useEffect} from 'react';
import {View, Text, StyleSheet, ScrollView, TouchableOpacity} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import * as dsteem from '@steempro/dsteem';
import {Account} from '@/shared/types/actions.interfaces';
import {RequestId, RequestSignBuffer} from '@/shared/types/keychain.interface';
import {RequestComponentCommonProps} from './requestOperations.types';
import {useTheme} from '@/shared/context/theme.context';
import {canTrustOperation, trustOperation} from '@/utils/trustedOperations.utils';
import {signBuffer} from '@/shared/components/bridge';
import {executeWithAccountKeys} from '@/features/accounts/store/accounts.actions';
import {Logger} from '@/services/logging';
import {useScreenshotProtection} from '@/shared/hooks/useScreenshotProtection';
import AccountSelector from './components/AccountSelector';

interface Props extends RequestComponentCommonProps<RequestSignBuffer> {
  request: RequestSignBuffer & RequestId;
}

const SignBuffer: React.FC<Props> = ({
  request,
  accounts,
  closeGracefully,
  sendResponse,
  sendError,
}) => {
  useScreenshotProtection();
  const {request_id, ...data} = request;
  const {theme} = useTheme();
  const [loading, setLoading] = useState(false);
  const [dontAskAgain, setDontAskAgain] = useState(false);
  const username = request.username?.trim().toLowerCase() || '';
  const requestedKeyRole = (request.method?.toLowerCase() || 'posting') as
    'posting' | 'active' | 'memo' | 'owner';
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);

  useEffect(() => {
    if (username) {
      const account = accounts?.find(a => a.name === username);
      if (account) {
        setSelectedAccount(account);
      }
    } else if (accounts && accounts.length > 0) {
      const accountWithKey = accounts.find(acc =>
        acc.keys ? Boolean(Reflect.get(acc.keys, requestedKeyRole)) : false,
      );
      setSelectedAccount(accountWithKey || accounts[0]);
    }
  }, [username, accounts, requestedKeyRole]);

  // Get the domain from the request
  const getDomain = (): string => {
    if (request.domain) {
      try {
        return new URL(request.domain).hostname;
      } catch {
        return request.domain;
      }
    }
    return '';
  };

  const handleConfirm = async () => {
    setLoading(true);
    try {
      const account = selectedAccount || accounts?.find(a => a.name === username);
      if (!account) {
        throw new Error(`Account @${request.username ?? 'unknown'} not found`);
      }

      // Get the appropriate key based on the method requested
      const keyType = requestedKeyRole;

      // Decrypt ONLY the requested key via O(1) cache-backed session execution
      const {signature, publicKey} = await executeWithAccountKeys(
        account.name,
        accounts,
        keyType,
        async decryptedKeys => {
          const privateKey = Reflect.get(decryptedKeys, keyType);

          if (!privateKey) {
            throw new Error(`No ${request.method} key found for @${account.name}`);
          }

          // Get the public key for the response (from original account, not decrypted)
          const pubKeyType = `${keyType}Pubkey` as keyof typeof account.keys;
          let resolvedPublicKey = Reflect.get(account.keys, pubKeyType) || '';
          if (!resolvedPublicKey && privateKey) {
            try {
              resolvedPublicKey = dsteem.PrivateKey.fromString(privateKey)
                .createPublic()
                .toString();
            } catch (e) {
              Logger.warn('[SignBuffer] Failed to derive public key from private key', {
                error: e instanceof Error ? e.message : String(e),
              });
            }
          }

          // Sign the message using the Bridge (async)
          const signed = await signBuffer(request.message, privateKey);

          if (!signed) {
            throw new Error('Failed to sign message');
          }

          return {signature: signed, publicKey: resolvedPublicKey};
        },
      );

      // Save "Don't ask again" preference ONLY after signBuffer succeeds
      if (dontAskAgain) {
        const domain = getDomain();
        if (domain) {
          await trustOperation(domain, 'signBuffer', account.name, request.method);
        }
      }

      sendResponse({
        data: {...data, username: account.name} as RequestSignBuffer,
        request_id: request_id || 0,
        result: signature,
        publicKey: publicKey,
        message: 'Message signed successfully',
      } as unknown as import('@/shared/types/keychain.interface').RequestSuccess<
        import('@/shared/types/keychain.interface').RequestSignBuffer
      >);
      closeGracefully();
    } catch (error: unknown) {
      Logger.error('[SignBuffer] Operation failed', error);
      sendError({
        data: data,
        request_id: request_id || 0,
        error: (error as Error).message || 'Signing failed',
        message: (error as Error).message || 'Signing failed',
      });
      closeGracefully();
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

  const domain = getDomain();
  const keyType = request.method || 'Posting';

  // Format message for display (truncate if too long)
  const displayMessage =
    request.message?.length > 200
      ? request.message.substring(0, 200) + '...'
      : request.message || '';

  return (
    <ScrollView style={styles.container}>
      {/* Header with signature icon */}
      <View style={styles.header}>
        <Ionicons name="create-outline" size={48} color={theme.primary} />
        <Text style={[styles.title, {color: theme.text}]}>Sign Message</Text>
      </View>

      {/* Description */}
      <Text style={[styles.description, {color: theme.textSecondary}]}>
        The website {domain} would like you to sign a message with your {keyType} key for the
        account: @{selectedAccount?.name || username || 'None'}
      </Text>

      {/* Details card */}
      <View style={[styles.detailsCard, {backgroundColor: theme.surface}]}>
        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Account</Text>
          {!username && accounts.length > 1 ? (
            <AccountSelector
              accounts={accounts}
              selectedAccount={selectedAccount}
              onSelect={setSelectedAccount}
              keyType={requestedKeyRole === 'owner' ? 'active' : requestedKeyRole}
            />
          ) : (
            <Text style={[styles.value, {color: theme.text}]}>
              @{selectedAccount?.name || username || 'None'}
            </Text>
          )}
        </View>
        <View style={[styles.separator, {backgroundColor: theme.border}]} />
        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Key</Text>
          <Text style={[styles.value, {color: theme.text}]}>{keyType}</Text>
        </View>
        <View style={[styles.separator, {backgroundColor: theme.border}]} />
        <View style={styles.messageRow}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Message</Text>
          <Text style={[styles.messageValue, {color: theme.text}]} numberOfLines={5}>
            {displayMessage}
          </Text>
        </View>
      </View>

      {/* Don't ask again checkbox */}
      {canTrustOperation(domain, 'signBuffer', keyType) && (
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={styles.checkboxContainer}
          onPress={() => {
            setDontAskAgain(!dontAskAgain);
          }}
          activeOpacity={0.7}>
          <View
            style={[
              styles.checkbox,
              {
                borderColor: dontAskAgain ? theme.primary : theme.border,
                backgroundColor: dontAskAgain ? theme.primary : 'transparent',
              },
            ]}>
            {dontAskAgain && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
          </View>
          <Text style={[styles.checkboxLabel, {color: theme.textSecondary}]}>
            Don't ask again for {domain}
          </Text>
        </TouchableOpacity>
      )}

      {/* Buttons */}
      <View style={styles.buttons}>
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={[styles.button, styles.cancelButton, {borderColor: theme.border}]}
          onPress={handleCancel}>
          <Text style={[styles.buttonText, {color: theme.textSecondary}]}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={[styles.button, styles.confirmButton, {backgroundColor: theme.primary}]}
          onPress={() => {
            void handleConfirm();
          }}
          disabled={loading}>
          <Text style={[styles.buttonText, {color: '#FFFFFF'}]}>
            {loading ? 'Signing...' : 'Sign'}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 20,
    marginTop: 12,
    textAlign: 'center',
  },
  description: {
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 24,
  },
  detailsCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  messageRow: {
    paddingVertical: 8,
  },
  label: {
    fontFamily: 'Inter-Medium',
    fontSize: 14,
  },
  value: {
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    flex: 1,
    textAlign: 'right',
  },
  messageValue: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    marginTop: 8,
    lineHeight: 18,
  },
  separator: {
    height: 1,
    marginVertical: 4,
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
    paddingHorizontal: 4,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  checkboxLabel: {
    fontFamily: 'Inter-Regular',
    fontSize: 14,
  },
  buttons: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 40,
  },
  button: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    borderWidth: 1,
    backgroundColor: 'transparent',
  },
  confirmButton: {},
  buttonText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
  },
});

export default SignBuffer;
