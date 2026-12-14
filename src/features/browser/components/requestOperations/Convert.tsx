/**
 * Steem Keychain Mobile - Convert Request Component
 *
 * Handles SBD → STEEM conversion requests from dApps.
 * NOTE: Steem only supports SBD→STEEM conversion (3.5-day median price).
 */

import React, {useEffect, useState} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, ActivityIndicator} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {RequestId, RequestConvert} from '@/shared/types/keychain.interface';
import {RequestComponentCommonProps} from './requestOperations.types';
import {useTheme} from '@/shared/context/theme.context';
import {convert} from '@/utils/steemLibs.utils';
import {getMk} from '@/services/crypto/mk.utils';
import {executeWithAccountKeys} from '@/features/accounts/store/accounts.actions';
import AccountSelector from './components/AccountSelector';
import DontShowAgainCheckbox from './components/DontShowAgainCheckbox';
import {trustOperation} from '@/utils/trustedOperations.utils';
import {Account} from '@/shared/types/actions.interfaces';
import {Logger} from '@/services/logging';
import {useScreenshotProtection} from '@/shared/hooks/useScreenshotProtection';

interface Props extends RequestComponentCommonProps<RequestConvert> {
  request: RequestConvert & RequestId;
}

const Convert: React.FC<Props> = ({
  request,
  accounts,
  closeGracefully,
  sendResponse,
  sendError,
}) => {
  useScreenshotProtection();
  const {request_id, ...data} = request;
  const {amount} = data;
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

    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      sendError({
        data: data,
        request_id: request_id || 0,
        error: 'invalid_amount',
        message: 'Conversion amount must be a positive number',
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

          const formattedAmount = `${parseFloat(amount).toFixed(3)} SBD`;
          // Generate unique request ID from timestamp
          const conversionRequestId = Math.floor(Date.now() / 1000);

          const result = await convert(
            decryptedKeys.active,
            selectedAccount.name,
            formattedAmount,
            conversionRequestId,
          );

          if (dontShowAgain && data.domain) {
            await trustOperation(data.domain, 'convert');
          }

          sendResponse({
            data: {...data, username: selectedAccount.name},
            request_id: request_id || 0,
            result,
            message: `Successfully initiated conversion of ${formattedAmount} to STEEM`,
          });
          closeGracefully();
        },
        mk,
      );
    } catch (error: unknown) {
      Logger.error('[Convert] Operation failed', error);
      sendError({
        data: data,
        request_id: request_id || 0,
        error: (error as Error).message || 'Conversion failed',
        message: (error as Error).message || 'Failed to broadcast conversion',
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
      {/* Header */}
      <View style={styles.header}>
        <Ionicons name="swap-vertical-outline" size={48} color={theme.primary} />
        <Text style={[styles.title, {color: theme.text}]}>Convert SBD to STEEM</Text>
      </View>

      {/* Request Details */}
      <View style={[styles.detailsCard, {backgroundColor: theme.surface}]}>
        {/* From */}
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

        {/* Amount */}
        <View style={styles.row}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Amount</Text>
          <Text style={[styles.valueAmount, {color: theme.primary}]}>
            {parseFloat(amount).toFixed(3)} SBD
          </Text>
        </View>

        {/* Output */}
        <View style={[styles.row, {borderBottomWidth: 0}]}>
          <Text style={[styles.label, {color: theme.textSecondary}]}>Receive</Text>
          <Text style={[styles.value, {color: theme.text}]}>STEEM (at 3.5-day median price)</Text>
        </View>
      </View>

      {/* Info Banner */}
      <View style={[styles.infoBanner, {backgroundColor: theme.surface}]}>
        <Ionicons name="time-outline" size={16} color={theme.primary} />
        <Text style={[styles.infoText, {color: theme.textSecondary}]}>
          Conversion takes 3.5 days. The amount of STEEM received is based on the median price over
          that period.
        </Text>
      </View>

      {/* Don't show again */}
      <DontShowAgainCheckbox
        checked={dontShowAgain}
        onChange={setDontShowAgain}
        operationName="conversions"
      />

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
            <Text style={[styles.buttonText, {color: '#FFFFFF'}]}>Convert</Text>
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
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  infoText: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    marginLeft: 8,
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

export default Convert;
