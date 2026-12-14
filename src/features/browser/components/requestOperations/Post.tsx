/**
 * Steem Keychain Mobile - Post/Comment Request Component
 *
 * UI component for handling post/comment requests from dApps.
 * Supports account selection when username is null.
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
import {RequestId, RequestPost} from '@/shared/types/keychain.interface';
import {RequestComponentCommonProps} from './requestOperations.types';
import {useTheme} from '@/shared/context/theme.context';
import {post} from '@/utils/steemLibs.utils';
import {getMk} from '@/services/crypto/mk.utils';
import {executeWithAccountKeys} from '@/features/accounts/store/accounts.actions';
import AccountSelector from './components/AccountSelector';
import DontShowAgainCheckbox from './components/DontShowAgainCheckbox';
import {canTrustOperation, trustOperation} from '@/utils/trustedOperations.utils';
import {Logger} from '@/services/logging';
import {useScreenshotProtection} from '@/shared/hooks/useScreenshotProtection';

interface Props extends RequestComponentCommonProps<RequestPost> {
  request: RequestPost & RequestId;
}

const Post: React.FC<Props> = ({request, accounts, closeGracefully, sendResponse, sendError}) => {
  useScreenshotProtection();
  const {request_id, ...data} = request;
  // Normalize: Steem account names are always lowercase
  const username = data.username?.trim().toLowerCase() || '';
  const parent_username = data.parent_username?.trim().toLowerCase() || '';
  const {title, body, permlink, parent_perm, json_metadata, comment_options} = data;
  const {theme} = useTheme();
  const [loading, setLoading] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);

  // Account selection for anonymous requests (username is null)
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);

  const isComment = !!parent_username;

  // Set initial account
  useEffect(() => {
    if (username) {
      const account = accounts.find(a => a.name === username);
      if (account) {
        setSelectedAccount(account);
      }
    } else if (accounts.length > 0) {
      setSelectedAccount(accounts[0]);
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

          // Broadcast the actual post/comment transaction
          const result = await post(
            decryptedKeys.posting,
            selectedAccount.name,
            permlink,
            title || '',
            body,
            parent_username || '',
            parent_perm,
            typeof json_metadata === 'object'
              ? JSON.stringify(json_metadata)
              : json_metadata || '{}',
            comment_options || '',
          );

          // Save trust preference if checkbox is checked
          if (dontShowAgain && data.domain) {
            await trustOperation(data.domain, 'post', selectedAccount.name, 'Posting');
          }

          const responseData = {...data, username: selectedAccount.name};

          sendResponse({
            data: responseData,
            request_id: request_id || 0,
            result: result,
            message: isComment
              ? `Successfully posted comment on @${parent_username}/${parent_perm}`
              : title
                ? `Successfully posted: ${title}`
                : 'Successfully posted',
          });
          closeGracefully();
        },
        mk,
      );
    } catch (error: unknown) {
      Logger.error('[Post] Operation failed', error);
      sendError({
        data: data,
        request_id: request_id || 0,
        error: (error as Error).message || 'Post failed',
        message: (error as Error).message || 'Failed to broadcast post',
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
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Ionicons
          name={isComment ? 'chatbubble-outline' : 'document-text-outline'}
          size={48}
          color={theme.primary}
        />
        <Text style={[styles.title, {color: theme.text}]}>{isComment ? 'Comment' : 'Post'}</Text>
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
              keyType="posting"
            />
          ) : (
            <Text style={[styles.value, {color: theme.text}]}>
              @{selectedAccount?.name || username || 'None'}
            </Text>
          )}
        </View>

        {title ? (
          <View style={styles.row}>
            <Text style={[styles.label, {color: theme.textSecondary}]}>Title</Text>
            <Text style={[styles.value, {color: theme.text}]} numberOfLines={2}>
              {title}
            </Text>
          </View>
        ) : null}

        {isComment && (
          <View style={styles.row}>
            <Text style={[styles.label, {color: theme.textSecondary}]}>Reply To</Text>
            <Text style={[styles.value, {color: theme.text}]} numberOfLines={1}>
              @{parent_username}/{parent_perm}
            </Text>
          </View>
        )}

        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Permlink</Text>
          <Text style={[styles.value, {color: theme.text}]} numberOfLines={1}>
            {permlink}
          </Text>
        </View>

        <View style={styles.bodyRow}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Content</Text>
          <Text style={[styles.bodyPreview, {color: theme.textSecondary}]} numberOfLines={4}>
            {body?.substring(0, 200)}
            {body?.length > 200 ? '...' : ''}
          </Text>
        </View>
      </View>

      {/* Don't show again checkbox */}
      <DontShowAgainCheckbox
        checked={dontShowAgain}
        onChange={setDontShowAgain}
        operationName={isComment ? 'comments' : 'posts'}
        visible={canTrustOperation(data.domain, 'post', 'Posting')}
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
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {padding: 16, paddingBottom: 40},
  header: {alignItems: 'center', marginBottom: 24},
  title: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 20,
    marginTop: 12,
    textAlign: 'center',
  },
  detailsCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  bodyRow: {
    paddingVertical: 12,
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
  bodyPreview: {
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    marginTop: 8,
    lineHeight: 20,
  },
  buttons: {
    flexDirection: 'row',
    gap: 12,
    paddingBottom: 20,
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

export default Post;
