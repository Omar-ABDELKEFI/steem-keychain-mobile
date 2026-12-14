/**
 * Steem Keychain Mobile - Vote Request Component
 *
 * UI component for handling vote requests from dApps.
 * Supports account selection when username is null.
 */

import React, {useState, useEffect} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, ActivityIndicator} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {Account} from '@/shared/types/actions.interfaces';
import {RequestId, RequestVote} from '@/shared/types/keychain.interface';
import {RequestComponentCommonProps} from './requestOperations.types';
import {useTheme} from '@/shared/context/theme.context';
import {vote} from '@/utils/steemLibs.utils';
import {getMk} from '@/services/crypto/mk.utils';
import {executeWithAccountKeys} from '@/features/accounts/store/accounts.actions';
import AccountSelector from './components/AccountSelector';
import DontShowAgainCheckbox from './components/DontShowAgainCheckbox';
import {canTrustOperation, trustOperation} from '@/utils/trustedOperations.utils';
import {Logger} from '@/services/logging';
import {useScreenshotProtection} from '@/shared/hooks/useScreenshotProtection';

interface Props extends RequestComponentCommonProps<RequestVote> {
  request: RequestVote & RequestId;
}

const Vote: React.FC<Props> = ({request, accounts, closeGracefully, sendResponse, sendError}) => {
  useScreenshotProtection();
  const {request_id, ...data} = request;
  // Normalize: Steem account names are always lowercase
  const username = data.username?.trim().toLowerCase() || '';
  const author = data.author?.trim().toLowerCase() || '';
  const {permlink, weight} = data;
  const {theme} = useTheme();
  const [loading, setLoading] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);

  // Account selection for anonymous requests (username is null)
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);

  // Set initial account
  useEffect(() => {
    if (username) {
      // Find the specified account
      const account = accounts.find(a => a.name === username);
      if (account) {
        setSelectedAccount(account);
      }
    } else if (accounts.length > 0) {
      // Default to first account if username not specified
      setSelectedAccount(accounts[0]);
    }
  }, [username, accounts]);

  const votePercent = (Number(weight) / 100).toFixed(0);
  const isDownvote = Number(weight) < 0;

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

    if (!selectedAccount.keys?.posting) {
      sendError({
        data: data,
        request_id: request_id || 0,
        error: 'missing_key',
        message: 'Posting key not available for this account',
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
        'posting',
        async decryptedKeys => {
          if (!decryptedKeys?.posting) {
            sendError({
              data: data,
              request_id: request_id || 0,
              error: 'decrypt_failed',
              message: 'Failed to decrypt posting key',
            });
            return;
          }

          // Broadcast the actual vote transaction with decrypted key
          const result = await vote(
            decryptedKeys.posting,
            selectedAccount.name,
            author,
            permlink,
            Number(weight),
          );

          // Save trust preference if checkbox is checked
          if (dontShowAgain && data.domain) {
            await trustOperation(data.domain, 'vote', selectedAccount.name, 'Posting');
          }

          // Update data with selected username
          const responseData = {...data, username: selectedAccount.name};

          sendResponse({
            data: responseData,
            request_id: request_id || 0,
            result: result,
            message: `Successfully voted on @${author}/${permlink}`,
          });
          closeGracefully();
        },
        mk,
      );
    } catch (error: unknown) {
      Logger.error('[Vote] Operation failed', error);
      sendError({
        data: data,
        request_id: request_id || 0,
        error: (error as Error).message || 'Vote failed',
        message: (error as Error).message || 'Failed to broadcast vote',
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
          name={isDownvote ? 'arrow-down-circle-outline' : 'arrow-up-circle-outline'}
          size={48}
          color={isDownvote ? '#EF4444' : theme.primary}
        />
        <Text style={[styles.title, {color: theme.text}]}>
          {isDownvote ? 'Downvote' : 'Upvote'}
        </Text>
      </View>

      <View style={[styles.detailsCard, {backgroundColor: theme.surface}]}>
        {/* Account Selector - show when username is null or for selection */}
        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Account</Text>
          {!username && accounts.length > 1 ? (
            <AccountSelector
              accounts={accounts}
              selectedAccount={selectedAccount}
              onSelect={setSelectedAccount}
              keyType="posting"
            />
          ) : (
            <Text style={[styles.value, {color: theme.text}]}>
              @{selectedAccount?.name || username || 'None'}
            </Text>
          )}
        </View>

        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Author</Text>
          <Text style={[styles.value, {color: theme.text}]}>@{author}</Text>
        </View>
        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Post</Text>
          <Text style={[styles.value, {color: theme.text}]} numberOfLines={1}>
            {permlink}
          </Text>
        </View>
        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Weight</Text>
          <Text style={[styles.valueAmount, {color: isDownvote ? '#EF4444' : theme.primary}]}>
            {votePercent}%
          </Text>
        </View>
      </View>

      {/* Don't show again checkbox */}
      <DontShowAgainCheckbox
        checked={dontShowAgain}
        onChange={setDontShowAgain}
        operationName="votes"
        visible={canTrustOperation(data.domain, 'vote', 'Posting')}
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
  container: {padding: 16, paddingBottom: 40},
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
  valueAmount: {fontFamily: 'Inter-Bold', fontSize: 18},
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

export default Vote;
