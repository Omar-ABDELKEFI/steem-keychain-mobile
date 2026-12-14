/**
 * Steem Keychain Mobile - Transfer Request Component
 *
 * UI component for handling transfer requests from dApps.
 * When enforce=false, fields are editable by the user.
 * When enforce=true, fields are read-only.
 */

import React, {useEffect, useState} from 'react';
import {View, Text, TextInput, StyleSheet, TouchableOpacity, ActivityIndicator} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {Account} from '@/shared/types/actions.interfaces';
import {RequestId, RequestTransfer} from '@/shared/types/keychain.interface';
import {RequestComponentCommonProps} from './requestOperations.types';
import {useTheme} from '@/shared/context/theme.context';
import {transfer} from '@/utils/steemLibs.utils';
import {getMk} from '@/services/crypto/mk.utils';
import {executeWithAccountKeys} from '@/features/accounts/store/accounts.actions';
import AccountSelector from './components/AccountSelector';
import DontShowAgainCheckbox from './components/DontShowAgainCheckbox';
import {canTrustOperation, trustOperation} from '@/utils/trustedOperations.utils';
import {resolveAndEncryptMemo} from '@/utils/memo.utils';
import {Logger} from '@/services/logging';
import {useScreenshotProtection} from '@/shared/hooks/useScreenshotProtection';

interface Props extends RequestComponentCommonProps<RequestTransfer> {
  request: RequestTransfer & RequestId;
}

/**
 * Transfer request confirmation UI
 */
const Transfer: React.FC<Props> = ({
  request,
  accounts,
  closeGracefully,
  sendResponse,
  sendError,
}) => {
  useScreenshotProtection();
  const {request_id, ...data} = request;
  const {memo, amount, currency, enforce} = data;
  // Normalize: Steem account names are always lowercase
  const username = data.username?.trim().toLowerCase() || '';
  const to = data.to?.trim().toLowerCase() || '';
  const {theme} = useTheme();
  const [loading, setLoading] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(false);

  // Editable fields (used when enforce is false)
  const [editTo, setEditTo] = useState(to || '');
  const [editAmount, setEditAmount] = useState(amount || '');
  const [editMemo, setEditMemo] = useState(memo || '');
  const [editCurrency, setEditCurrency] = useState(currency || 'STEEM');

  // Account selection for anonymous requests (username is null)
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);

  // Set initial account
  useEffect(() => {
    if (username) {
      const account = accounts.find(a => a.name === username);
      if (account) {
        setSelectedAccount(account);
      }
    } else if (accounts.length > 0) {
      // Default to first account with active key
      const accountWithActiveKey = accounts.find(acc => acc.keys?.active);
      setSelectedAccount(accountWithActiveKey || accounts[0]);
    }
  }, [username, accounts]);

  // Get the actual values to use (edited or original)
  const finalTo = enforce ? to : editTo;
  const finalAmount = enforce ? amount : editAmount;
  const finalMemo = enforce ? memo : editMemo;
  const finalCurrency = enforce ? currency : editCurrency;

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

    const sanitizedTo = (finalTo || '').trim().replace(/^@/, '').toLowerCase();
    const STEEM_USERNAME_REGEX = /^[a-z][a-z0-9\-.]{2,15}$/;
    if (!STEEM_USERNAME_REGEX.test(sanitizedTo)) {
      sendError({
        data: data,
        request_id: request_id || 0,
        error: 'invalid_recipient',
        message: 'Invalid recipient Steem username format',
      });
      return;
    }

    const trimmedAmt = finalAmount.trim();
    const amtParts = trimmedAmt.split('.');
    const isDigitsOnly = (s: string) => {
      for (let i = 0; i < s.length; i++) {
        const code = s.charCodeAt(i);
        if (code < 48 || code > 57) {
          return false;
        }
      }
      return true;
    };

    const isAmtValid =
      amtParts.length <= 2 &&
      amtParts[0].length > 0 &&
      isDigitsOnly(amtParts[0]) &&
      (amtParts.length === 1 ||
        (amtParts[1].length >= 1 && amtParts[1].length <= 3 && isDigitsOnly(amtParts[1])));

    if (!isAmtValid || parseFloat(finalAmount) <= 0) {
      sendError({
        data: data,
        request_id: request_id || 0,
        error: 'invalid_amount',
        message: 'Transfer amount must be a positive number with max 3 decimals',
      });
      return;
    }

    const cleanAmount = finalAmount.trim();
    const parts = cleanAmount.split('.');
    const integerPart = parts[0];
    const decimalPart = parts.length > 1 ? parts[1].padEnd(3, '0') : '000';
    const exactFormattedAmount = `${integerPart}.${decimalPart}`;

    const safeCurrency = (finalCurrency || 'STEEM').toUpperCase().trim();
    if (safeCurrency !== 'STEEM' && safeCurrency !== 'SBD') {
      sendError({
        data: data,
        request_id: request_id || 0,
        error: 'invalid_currency',
        message: 'Currency must be STEEM or SBD',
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

    const trimmedMemo = (finalMemo || '').trim();
    const isEncryptedMemo = trimmedMemo.startsWith('#');
    if (isEncryptedMemo && !selectedAccount.keys?.memo) {
      sendError({
        data: data,
        request_id: request_id || 0,
        error: 'missing_key',
        message: 'Memo key is required to encrypt transfer memos starting with #',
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
        isEncryptedMemo ? ['active', 'memo'] : 'active',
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

          // Encrypt memo if it starts with '#'
          const resolvedMemo = await resolveAndEncryptMemo(
            finalMemo || '',
            sanitizedTo,
            () => decryptedKeys?.memo,
          );

          // Format amount properly (e.g., "1.000 STEEM")
          const formattedAmount = `${exactFormattedAmount} ${safeCurrency}`;

          // Broadcast the actual transfer transaction
          const result = await transfer(
            decryptedKeys.active,
            selectedAccount.name,
            sanitizedTo,
            formattedAmount,
            resolvedMemo,
          );

          // Save trust preference if checkbox is checked
          if (dontShowAgain && data.domain) {
            await trustOperation(data.domain, 'transfer', selectedAccount.name, 'Active');
          }

          const responseData = {
            ...data,
            username: selectedAccount.name,
            to: finalTo,
            amount: finalAmount,
            memo: finalMemo,
            currency: finalCurrency,
          };

          sendResponse({
            data: responseData,
            request_id: request_id || 0,
            result: result,
            message: `Successfully transferred ${formattedAmount} to @${finalTo}`,
          });
          closeGracefully();
        },
        mk,
      );
    } catch (error: unknown) {
      Logger.error('[Transfer] Operation failed', error);
      sendError({
        data: data,
        request_id: request_id || 0,
        error: (error as Error).message || 'Transfer failed',
        message: (error as Error).message || 'Failed to broadcast transfer',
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

  const toggleCurrency = () => {
    if (!enforce) {
      setEditCurrency(editCurrency === 'STEEM' ? 'SBD' : 'STEEM');
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Ionicons name="arrow-up-circle-outline" size={48} color={theme.primary} />
        <Text style={[styles.title, {color: theme.text}]}>Transfer</Text>
        {!enforce && (
          <Text style={[styles.editableHint, {color: theme.primary}]}>Fields are editable</Text>
        )}
      </View>

      {/* Request Details */}
      <View style={[styles.detailsCard, {backgroundColor: theme.surface}]}>
        {/* From */}
        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>From</Text>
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

        {/* To */}
        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>To</Text>
          {enforce ? (
            <Text style={[styles.value, {color: theme.text}]}>@{to}</Text>
          ) : (
            <TextInput
              style={[styles.input, {color: theme.text, borderColor: theme.border}]}
              value={editTo}
              onChangeText={text => {
                setEditTo(
                  text
                    .trim()
                    .toLowerCase()
                    .replace(/[^a-z0-9.-]/g, ''),
                );
              }}
              placeholder="Recipient"
              placeholderTextColor={theme.textSecondary}
              autoCapitalize="none"
              autoCorrect={false}
            />
          )}
        </View>

        {/* Amount */}
        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Amount</Text>
          {enforce ? (
            <Text style={[styles.valueAmount, {color: theme.primary}]}>
              {parseFloat(amount).toFixed(3)} {currency}
            </Text>
          ) : (
            <View style={styles.amountRow}>
              <TextInput
                style={[styles.amountInput, {color: theme.primary, borderColor: theme.border}]}
                value={editAmount}
                onChangeText={setEditAmount}
                placeholder="0.000"
                placeholderTextColor={theme.textSecondary}
                keyboardType="decimal-pad"
              />
              <TouchableOpacity
                hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                accessibilityRole="button"
                style={[
                  styles.currencyToggle,
                  {backgroundColor: theme.surface, borderColor: theme.border},
                ]}
                onPress={toggleCurrency}>
                <Text style={[styles.currencyText, {color: theme.primary}]}>{editCurrency}</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Memo */}
        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Memo</Text>
          {enforce ? (
            memo && memo.length > 0 ? (
              <Text
                style={[
                  styles.value,
                  {color: theme.text},
                  memo.startsWith('#') && styles.encryptedMemo,
                ]}
                numberOfLines={2}>
                {memo.startsWith('#') ? '(encrypted)' : memo}
              </Text>
            ) : (
              <Text style={[styles.value, {color: theme.textSecondary}]}>None</Text>
            )
          ) : (
            <TextInput
              style={[styles.input, {color: theme.text, borderColor: theme.border}]}
              value={editMemo}
              onChangeText={setEditMemo}
              placeholder="Optional memo"
              placeholderTextColor={theme.textSecondary}
              autoCapitalize="none"
            />
          )}
        </View>
      </View>

      {/* Warning for encrypted memo */}
      {finalMemo && finalMemo.startsWith('#') && (
        <View style={[styles.warning, {backgroundColor: theme.surface}]}>
          <Ionicons name="lock-closed-outline" size={16} color={theme.primary} />
          <Text style={[styles.warningText, {color: theme.textSecondary}]}>
            Encrypted memo - requires memo key to read
          </Text>
        </View>
      )}

      {/* Don't show again checkbox (only if allowed by policy) */}
      {canTrustOperation(data.domain, 'transfer', 'Active') && (
        <DontShowAgainCheckbox
          checked={dontShowAgain}
          onChange={setDontShowAgain}
          operationName="transfers"
        />
      )}

      {/* Action Buttons */}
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
  container: {
    padding: 16,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 20,
    marginTop: 12,
  },
  editableHint: {
    fontFamily: 'Inter-Medium',
    fontSize: 12,
    marginTop: 4,
    opacity: 0.8,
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
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  label: {
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    minWidth: 60,
  },
  value: {
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    textAlign: 'right',
    flex: 1,
    marginLeft: 16,
  },
  valueAmount: {
    fontFamily: 'Inter-Bold',
    fontSize: 18,
  },
  input: {
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    flex: 1,
    marginLeft: 16,
    textAlign: 'right',
    borderBottomWidth: 1,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  amountRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 16,
    justifyContent: 'flex-end',
    gap: 8,
  },
  amountInput: {
    fontFamily: 'Inter-Bold',
    fontSize: 18,
    flex: 1,
    textAlign: 'right',
    borderBottomWidth: 1,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  currencyToggle: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  currencyText: {
    fontFamily: 'Inter-Bold',
    fontSize: 14,
  },
  encryptedMemo: {
    fontStyle: 'italic',
  },
  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  warningText: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    marginLeft: 8,
  },
  buttons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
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
  },
  confirmButton: {},
  buttonText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
  },
});

export default Transfer;
