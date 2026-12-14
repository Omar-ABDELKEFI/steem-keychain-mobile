/**
 * Steem Keychain Mobile - Verify Key (Decode) Request Component
 *
 * Matches the extension UI which shows "Verify Key" and a friendly message
 * instead of showing the raw encrypted message.
 */

import React, {useState} from 'react';
import {View, Text, StyleSheet, ScrollView, TouchableOpacity} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {RequestId, RequestDecode} from '@/shared/types/keychain.interface';
import {RequestComponentCommonProps} from './requestOperations.types';
import {useTheme} from '@/shared/context/theme.context';
import {canTrustOperation, trustOperation} from '@/utils/trustedOperations.utils';
import {decodeMemo} from '@/shared/components/bridge';
import {AccountKeyRole, executeWithAccountKeys} from '@/features/accounts/store/accounts.actions';
import {useScreenshotProtection} from '@/shared/hooks/useScreenshotProtection';

interface Props extends RequestComponentCommonProps<RequestDecode> {
  request: RequestDecode & RequestId;
}

const Decode: React.FC<Props> = ({request, accounts, closeGracefully, sendResponse, sendError}) => {
  useScreenshotProtection();
  const {request_id, ...data} = request;
  const {theme} = useTheme();
  const [loading, setLoading] = useState(false);
  const [dontAskAgain, setDontAskAgain] = useState(false);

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
      // Find the account (normalize: Steem account names are always lowercase)
      const normalizedUsername = request.username?.trim().toLowerCase() || '';
      const account = accounts?.find(a => a.name === normalizedUsername);
      if (!account) {
        throw new Error(`Account @${request.username} not found`);
      }

      // Get the appropriate key for decoding based on the method requested
      const keyType = (request.method?.toLowerCase() || 'memo') as AccountKeyRole;

      const decoded = await executeWithAccountKeys(
        account.name,
        accounts,
        keyType,
        async decryptedKeys => {
          const privateKey = Reflect.get(decryptedKeys, keyType);

          if (!privateKey) {
            throw new Error(`No ${request.method} key found for @${request.username}`);
          }

          // Decode the message using the Bridge (async)
          const decodedMessage = await decodeMemo(privateKey, request.message);

          // If decoded equals original message, decoding failed
          if (decodedMessage === request.message) {
            throw new Error(
              `Failed to decode message with ${request.method} key. The key may not match the one used to encode the message.`,
            );
          }

          return decodedMessage;
        },
      );

      // Save "Don't ask again" preference ONLY after decode succeeds
      if (dontAskAgain) {
        const domain = getDomain();
        if (domain) {
          await trustOperation(domain, 'decode', account.name, request.method);
        }
      }

      sendResponse({
        data: data,
        request_id: request_id || 0,
        result: decoded,
        message: 'Key verified successfully',
      });
      closeGracefully();
    } catch (error: unknown) {
      sendError({
        data: data,
        request_id: request_id || 0,
        error: (error as Error).message || 'Verification failed',
        message: (error as Error).message || 'Verification failed',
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

  return (
    <ScrollView style={styles.container}>
      {/* Header with lock icon - like extension */}
      <View style={styles.header}>
        <Ionicons name="key-outline" size={48} color={theme.primary} />
        <Text style={[styles.title, {color: theme.text}]}>Verify Key</Text>
      </View>

      {/* Description - matches extension wording exactly */}
      <Text style={[styles.description, {color: theme.textSecondary}]}>
        The website {domain} would like to verify that you have access to the private {keyType} key
        for the account: @{request.username}
      </Text>

      {/* Simple details card - only show Account and Key like extension */}
      <View style={[styles.detailsCard, {backgroundColor: theme.surface}]}>
        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Account</Text>
          <Text style={[styles.value, {color: theme.text}]}>@{request.username}</Text>
        </View>
        <View style={[styles.separator, {backgroundColor: theme.border}]} />
        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Key</Text>
          <Text style={[styles.value, {color: theme.text}]}>{keyType}</Text>
        </View>
      </View>

      {/* Don't ask again checkbox */}
      {canTrustOperation(domain, 'decode', keyType) && (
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
            Do not prompt again to send decode transactions from the @{request.username} account on{' '}
            {domain}
          </Text>
        </TouchableOpacity>
      )}

      {/* Action buttons */}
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
            {loading ? 'Verifying...' : 'Confirm'}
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
    marginBottom: 16,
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
    marginBottom: 20,
    paddingHorizontal: 8,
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
    paddingVertical: 12,
  },
  separator: {
    height: 1,
    marginHorizontal: -16,
    paddingHorizontal: 16,
  },
  label: {
    fontFamily: 'Inter-Regular',
    fontSize: 14,
  },
  value: {
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    textAlign: 'right',
    maxWidth: '60%',
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 20,
    paddingHorizontal: 4,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    marginRight: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  checkboxLabel: {
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    flex: 1,
    lineHeight: 18,
  },
  buttons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  button: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 24,
    alignItems: 'center',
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

export default Decode;
