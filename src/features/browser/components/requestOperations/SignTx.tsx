import * as dsteem from '@steempro/dsteem';

/**
 * Steem Keychain Mobile - Sign Transaction Request Component
 *
 * Signs a transaction without broadcasting it.
 * Used by dApps that need multi-sig or deferred broadcast.
 */

import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {RequestId, RequestSignTx} from '@/shared/types/keychain.interface';
import {RequestComponentCommonProps} from './requestOperations.types';
import {useTheme} from '@/shared/context/theme.context';
import {getMk} from '@/services/crypto/mk.utils';
import {AccountKeyRole, executeWithAccountKeys} from '@/features/accounts/store/accounts.actions';
import DontShowAgainCheckbox from './components/DontShowAgainCheckbox';
import {canTrustOperation, trustOperation} from '@/utils/trustedOperations.utils';
import {Logger} from '@/services/logging';
import {useScreenshotProtection} from '@/shared/hooks/useScreenshotProtection';
import {auditTransactionBeforeSign} from '@/utils/transactionAudit.utils';
import {SteemOperation} from '@/shared/types/steem-operations.types';
import {AuthorityLevel} from '@/utils/authority.utils';

interface Props extends RequestComponentCommonProps<RequestSignTx> {
  request: RequestSignTx & RequestId;
}

const SignTx: React.FC<Props> = ({request, accounts, closeGracefully, sendResponse, sendError}) => {
  useScreenshotProtection();
  const {request_id, ...data} = request;
  // Normalize: Steem account names are always lowercase
  const username = data.username?.trim().toLowerCase() || '';
  const {tx, method} = data;
  const {theme} = useTheme();
  const [loading, setLoading] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);

  const keyType = method?.toLowerCase() || 'posting';

  // Parse tx for display
  let parsedTx: {operations?: unknown[]} | null;
  try {
    parsedTx = typeof tx === 'string' ? (JSON.parse(tx) as {operations?: unknown[]}) : tx;
  } catch {
    parsedTx = tx;
  }

  // Get operation names from tx
  const opNames = parsedTx?.operations
    ? parsedTx.operations
        .map((op: unknown) => (Array.isArray(op) ? (op[0] as string) : 'unknown'))
        .join(', ')
    : 'N/A';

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
    const account = accounts?.find(a => a.name === username);
    if (!account) {
      sendError({
        data: data,
        request_id: request_id || 0,
        error: 'no_account',
        message: `Account @${username} not found`,
      });
      return;
    }

    if (!account.keys?.[keyType as keyof typeof account.keys]) {
      sendError({
        data: data,
        request_id: request_id || 0,
        error: 'missing_key',
        message: `${method || 'Posting'} key not available for this account`,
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
        account.name,
        accounts,
        keyType as AccountKeyRole,
        async decryptedKeys => {
          const privateKey = decryptedKeys?.[keyType as keyof typeof decryptedKeys];
          if (!privateKey) {
            sendError({
              data: data,
              request_id: request_id || 0,
              error: 'decrypt_failed',
              message: `Failed to decrypt ${keyType} key`,
            });
            return;
          }

          // Sign the transaction without broadcasting
          const key = dsteem.PrivateKey.fromString(privateKey);

          // Parse the transaction
          const transaction =
            typeof tx === 'string'
              ? (JSON.parse(tx) as dsteem.Transaction)
              : (tx as unknown as dsteem.Transaction);

          // Audit transaction parameters and authority before signing
          const steemOps: SteemOperation[] = (transaction.operations || []).map((op: unknown) => {
            if (
              Array.isArray(op) &&
              typeof op[0] === 'string' &&
              typeof op[1] === 'object' &&
              op[1] !== null
            ) {
              return {type: op[0], ...op[1]} as SteemOperation;
            }
            return {type: 'unknown'} as unknown as SteemOperation;
          });

          const auditResult = auditTransactionBeforeSign(
            {
              ref_block_num: transaction.ref_block_num,
              ref_block_prefix: transaction.ref_block_prefix,
              expiration: transaction.expiration,
              operations: transaction.operations,
              extensions: transaction.extensions || [],
            },
            steemOps,
            keyType as AuthorityLevel,
          );

          if (!auditResult.valid) {
            const errorMsg = `Transaction audit failed: ${auditResult.issues.map(i => i.message).join('; ')}`;
            sendError({
              data: data,
              request_id: request_id || 0,
              error: 'audit_failed',
              message: errorMsg,
            });
            return;
          }

          // Sign using dsteem
          const signedTx = dsteem.cryptoUtils.signTransaction(transaction, [key]);

          if (dontShowAgain && data.domain) {
            await trustOperation(data.domain, 'signTx', account.name, keyType);
          }

          sendResponse({
            data: data,
            request_id: request_id || 0,
            result: signedTx,
            message: 'Transaction signed successfully (not broadcasted)',
          });
          closeGracefully();
        },
        mk,
      );
    } catch (error: unknown) {
      Logger.error('[SignTx] Operation failed', error);
      sendError({
        data: data,
        request_id: request_id || 0,
        error: (error as Error).message || 'Signing failed',
        message: (error as Error).message || 'Failed to sign transaction',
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
        <Ionicons name="key-outline" size={40} color={theme.primary} />
        <Text style={[styles.title, {color: theme.text}]}>Sign Transaction</Text>
      </View>

      <Text style={[styles.description, {color: theme.textSecondary}]}>
        The website {getDomain()} would like you to sign a transaction with your{' '}
        {method || 'Posting'} key. This will NOT broadcast the transaction.
      </Text>

      <View style={[styles.detailsCard, {backgroundColor: theme.surface}]}>
        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Account</Text>
          <Text style={[styles.value, {color: theme.text}]}>@{username}</Text>
        </View>

        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Key</Text>
          <Text
            style={[
              styles.value,
              {color: keyType === 'active' || keyType === 'owner' ? '#EF4444' : theme.text},
            ]}>
            {method || 'Posting'}
          </Text>
        </View>

        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Operations</Text>
          <Text style={[styles.value, {color: theme.text}]}>{opNames}</Text>
        </View>

        <View style={styles.jsonRow}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Transaction</Text>
          <ScrollView
            style={[styles.jsonScroll, {backgroundColor: theme.background}]}
            nestedScrollEnabled>
            <Text style={[styles.jsonPreview, {color: theme.textSecondary}]}>
              {JSON.stringify(parsedTx, null, 2)}
            </Text>
          </ScrollView>
        </View>
      </View>

      <DontShowAgainCheckbox
        checked={dontShowAgain}
        onChange={setDontShowAgain}
        operationName="transaction signing"
        visible={canTrustOperation(data.domain, 'signTx', keyType)}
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
          disabled={loading}>
          {loading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={[styles.buttonText, {color: '#FFFFFF'}]}>Sign</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {padding: 16, paddingBottom: 8},
  header: {alignItems: 'center', marginBottom: 12},
  title: {fontFamily: 'Inter-SemiBold', fontSize: 20, marginTop: 8, textAlign: 'center'},
  description: {
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 12,
  },
  detailsCard: {borderRadius: 12, padding: 14, marginBottom: 12},
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  jsonRow: {paddingTop: 8},
  label: {fontFamily: 'Inter-Medium', fontSize: 14},
  value: {fontFamily: 'Inter-Regular', fontSize: 14, flex: 1, textAlign: 'right', marginLeft: 16},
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
  buttons: {flexDirection: 'row', gap: 12, paddingBottom: 4},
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

export default SignTx;
