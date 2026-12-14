/**
 * Steem Keychain Mobile - Encode Message Request Component
 *
 * Encodes/encrypts a message using the user's private key.
 * The encoded message can only be decoded by the recipient.
 */

import React, {useState} from 'react';
import {View, Text, StyleSheet, ScrollView, TouchableOpacity} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {RequestId, RequestEncode} from '@/shared/types/keychain.interface';
import {RequestComponentCommonProps} from './requestOperations.types';
import {useTheme} from '@/shared/context/theme.context';
import {canTrustOperation, trustOperation} from '@/utils/trustedOperations.utils';
import {encodeMemo} from '@/shared/components/bridge';
import {resolveRecipientPublicKey, MemoKeyRole} from '@/utils/memo.utils';
import {executeWithAccountKeys} from '@/features/accounts/store/accounts.actions';
import {Logger} from '@/services/logging';
import {useScreenshotProtection} from '@/shared/hooks/useScreenshotProtection';

interface Props extends RequestComponentCommonProps<RequestEncode> {
  request: RequestEncode & RequestId;
}

const Encode: React.FC<Props> = ({request, accounts, closeGracefully, sendResponse, sendError}) => {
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

      // Get the appropriate key based on the method requested
      const keyType = (request.method?.toLowerCase() || 'memo') as MemoKeyRole;

      const encoded = await executeWithAccountKeys(
        account.name,
        accounts,
        keyType,
        async decryptedKeys => {
          const privateKey = Reflect.get(decryptedKeys, keyType);

          if (!privateKey) {
            throw new Error(`No ${request.method} key found for @${request.username}`);
          }

          if (!request.receiver) {
            throw new Error('No recipient provided');
          }

          // Resolve recipient public key (supports both raw STM... keys and Steem usernames)
          const recipientPubKey = await resolveRecipientPublicKey(request.receiver, keyType);

          // Encode the message using the Bridge (async)
          const encodedMessage = await encodeMemo(privateKey, recipientPubKey, request.message);

          if (!encodedMessage?.startsWith('#')) {
            throw new Error('Failed to encode message');
          }

          return encodedMessage;
        },
      );

      // Save "Don't ask again" preference ONLY after operation succeeds
      if (dontAskAgain) {
        const domain = getDomain();
        if (domain) {
          await trustOperation(domain, 'encode', account.name, request.method);
        }
      }

      sendResponse({
        data: data,
        request_id: request_id || 0,
        result: encoded,
        message: 'Message encoded successfully',
      });
      closeGracefully();
    } catch (error: unknown) {
      Logger.error('[Encode] Operation failed', error);
      sendError({
        data: data,
        request_id: request_id || 0,
        error: (error as Error).message || 'Encoding failed',
        message: (error as Error).message || 'Encoding failed',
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
  const keyType = request.method || 'Memo';

  // Format message for display (truncate if too long)
  const displayMessage =
    request.message?.length > 100
      ? request.message.substring(0, 100) + '...'
      : request.message || '';

  return (
    <ScrollView style={styles.container}>
      {/* Header with lock icon */}
      <View style={styles.header}>
        <Ionicons name="lock-closed-outline" size={48} color={theme.primary} />
        <Text style={[styles.title, {color: theme.text}]}>Encode Message</Text>
      </View>

      {/* Description */}
      <Text style={[styles.description, {color: theme.textSecondary}]}>
        The website {domain} would like to encode a message with your {keyType} key for the account:
        @{request.username}
      </Text>

      {/* Details card */}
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
        <View style={[styles.separator, {backgroundColor: theme.border}]} />
        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Recipient</Text>
          <Text
            style={[styles.value, {color: theme.text}]}
            numberOfLines={1}
            ellipsizeMode="middle">
            {request.receiver || 'N/A'}
          </Text>
        </View>
        {displayMessage && (
          <>
            <View style={[styles.separator, {backgroundColor: theme.border}]} />
            <View style={styles.messageRow}>
              <Text style={[styles.label, {color: theme.textSecondary}]}>Message</Text>
              <Text style={[styles.messageText, {color: theme.text}]} numberOfLines={3}>
                {displayMessage}
              </Text>
            </View>
          </>
        )}
      </View>

      {/* Don't ask again checkbox */}
      {canTrustOperation(domain, 'encode', keyType) && (
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={styles.checkboxRow}
          onPress={() => {
            setDontAskAgain(!dontAskAgain);
          }}
          activeOpacity={0.7}>
          <Ionicons
            name={dontAskAgain ? 'checkbox' : 'square-outline'}
            size={22}
            color={dontAskAgain ? theme.primary : theme.textSecondary}
          />
          <Text style={[styles.checkboxLabel, {color: theme.textSecondary}]}>
            Don&apos;t ask again for this site
          </Text>
        </TouchableOpacity>
      )}

      {/* Action buttons */}
      <View style={styles.buttonContainer}>
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={[styles.button, styles.cancelButton, {borderColor: theme.border}]}
          onPress={handleCancel}
          disabled={loading}>
          <Text style={[styles.buttonText, {color: theme.text}]}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={[
            styles.button,
            styles.confirmButton,
            {backgroundColor: theme.primary},
            loading && {opacity: 0.7},
          ]}
          onPress={() => {
            void handleConfirm();
          }}
          disabled={loading}>
          {loading ? (
            <Text style={[styles.buttonText, {color: '#FFFFFF'}]}>Encoding...</Text>
          ) : (
            <Text style={[styles.buttonText, {color: '#FFFFFF'}]}>Encode</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 22,
    fontFamily: 'Inter-Bold',
    marginTop: 12,
  },
  description: {
    fontSize: 15,
    fontFamily: 'Inter-Regular',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 22,
  },
  detailsCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  messageRow: {
    paddingVertical: 10,
  },
  label: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    textTransform: 'capitalize',
  },
  value: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    maxWidth: '60%',
    textAlign: 'right',
  },
  messageText: {
    fontSize: 13,
    fontFamily: 'Inter-Regular',
    marginTop: 8,
    lineHeight: 18,
  },
  separator: {
    height: 1,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
    paddingVertical: 8,
  },
  checkboxLabel: {
    marginLeft: 10,
    fontSize: 14,
    fontFamily: 'Inter-Regular',
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    borderWidth: 1,
  },
  confirmButton: {},
  buttonText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
  },
});

export default Encode;
