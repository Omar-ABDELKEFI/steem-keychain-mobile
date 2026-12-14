/**
 * TransferScreen
 *
 * Phase 2 (R7) - Send STEEM/SBD to another account.
 *
 * Features:
 * - Pre-decrypted keys cache (no re-decryption per transfer)
 * - Decimal validation (max 3 decimal places)
 * - Memo encryption toggle via Bridge
 * - Transfer warnings (exchange without memo, private key in memo, self-transfer)
 * - Debounced recipient validation
 * - Custom confirmation dialog (ConfirmDialog, not Alert.alert)
 * - Error beautification
 * - Remaining balance preview after transfer
 */

import {hasDecryptedKey, executeWithKey} from '@/services/crypto/mk.utils';
import React, {useState, useCallback, useMemo, useRef, useEffect} from 'react';
import {
  View,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Switch,
  Keyboard,
} from 'react-native';
import {useNavigation, useRoute, RouteProp} from '@react-navigation/native';
import {Ionicons} from '@expo/vector-icons';
import {MainStackParamList} from '@/navigators/types';
import {useTheme} from '@/shared/context/theme.context';
import {useAppSelector, useAppDispatch} from '@/shared/hooks/redux';
import {refreshActiveAccount} from '@/features/accounts/store/activeAccount.actions';
import {transfer, getAccount} from '@/utils/steemLibs.utils';
import {
  sanitizeAmount,
  sanitizeUsername,
  getTransferWarnings,
  beautifyTransferError,
  formatAmountForBroadcast,
  validateAmount,
} from '@/utils/transfer.utils';
import {encodeMemo} from '@/shared/components/bridge';
import Header from '@/shared/components/Header';
import Text from '@/shared/components/Text';
import Toast from '@/shared/components/Toast';
import ConfirmDialog from '@/shared/components/ConfirmDialog';
import KeyboardAwareScreen from '@/shared/components/KeyboardAwareScreen';

type Currency = 'STEEM' | 'SBD';
type TransferScreenRouteProp = RouteProp<MainStackParamList, 'Transfer'>;

const DEBOUNCE_MS = 600;

const TransferScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute<TransferScreenRouteProp>();
  const {theme} = useTheme();
  const dispatch = useAppDispatch();

  const activeAccount = useAppSelector(state => state.activeAccount);

  // Form state (initialized with route params if navigated with transfer data)
  const [recipient, setRecipient] = useState(route.params?.to || '');
  const [amount, setAmount] = useState(route.params?.amount || '');
  const [memo, setMemo] = useState(route.params?.memo || '');
  const [currency, setCurrency] = useState<Currency>(route.params?.currency || 'STEEM');
  const [encryptMemo, setEncryptMemo] = useState(false);

  // UI state
  const [loading, setLoading] = useState(false);
  const [validatingRecipient, setValidatingRecipient] = useState(false);
  const [recipientValid, setRecipientValid] = useState<boolean | null>(null);
  const [recipientPublicMemo, setRecipientPublicMemo] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [toast, setToast] = useState<{
    visible: boolean;
    message: string;
    type: 'success' | 'error';
  }>({
    visible: false,
    message: '',
    type: 'success',
  });

  // Refs
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const validationReqIdRef = useRef(0);
  const isMountedRef = useRef(true);
  const recipientRef = useRef<TextInput>(null);
  const amountRef = useRef<TextInput>(null);
  const memoRef = useRef<TextInput>(null);

  // Balances
  const steemBalance = useMemo(
    () => parseFloat(activeAccount?.account?.balance?.replace(' STEEM', '') || '0'),
    [activeAccount?.account?.balance],
  );
  const sbdBalance = useMemo(
    () => parseFloat(activeAccount?.account?.sbd_balance?.replace(' SBD', '') || '0'),
    [activeAccount?.account?.sbd_balance],
  );
  const availableBalance = currency === 'STEEM' ? steemBalance : sbdBalance;

  // Remaining balance after transfer
  const remainingBalance = useMemo(() => {
    const parsed = parseFloat(amount);
    if (isNaN(parsed) || parsed <= 0) {
      return availableBalance;
    }
    return Math.max(0, availableBalance - parsed);
  }, [amount, availableBalance]);

  // Warnings
  const warnings = useMemo(
    () => getTransferWarnings(activeAccount?.name || '', recipient, memo),
    [activeAccount?.name, recipient, memo],
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      if (navTimeoutRef.current) {
        clearTimeout(navTimeoutRef.current);
      }
    };
  }, []);

  // --------------------------------------------------
  // Recipient validation (debounced)
  // --------------------------------------------------

  const validateRecipient = useCallback(async (username: string) => {
    const reqId = ++validationReqIdRef.current;
    if (!username || username.length < 3) {
      setRecipientValid(null);
      setRecipientPublicMemo(null);
      return;
    }
    setValidatingRecipient(true);
    try {
      const account = await getAccount(username.toLowerCase());
      if (validationReqIdRef.current !== reqId) {
        return;
      }
      if (account) {
        setRecipientValid(true);
        setRecipientPublicMemo(account.memo_key || null);
      } else {
        setRecipientValid(false);
        setRecipientPublicMemo(null);
      }
    } catch {
      if (validationReqIdRef.current !== reqId) {
        return;
      }
      setRecipientValid(false);
      setRecipientPublicMemo(null);
    } finally {
      if (validationReqIdRef.current === reqId) {
        setValidatingRecipient(false);
      }
    }
  }, []);

  // Reset or initialize form state when active account or route params change
  useEffect(() => {
    const initialTo = route.params?.to || '';
    setRecipient(initialTo);
    setAmount(route.params?.amount || '');
    setMemo(route.params?.memo || '');
    setCurrency(route.params?.currency || 'STEEM');
    setEncryptMemo(false);
    setRecipientValid(null);
    setRecipientPublicMemo(null);
    if (initialTo && initialTo.length >= 3) {
      void validateRecipient(initialTo);
    }
  }, [activeAccount?.name, route.params, validateRecipient]);

  const handleRecipientChange = useCallback(
    (text: string) => {
      const cleaned = sanitizeUsername(text);
      setRecipient(cleaned);
      setRecipientValid(null);

      // Debounced validation
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      if (cleaned.length >= 3) {
        debounceRef.current = setTimeout(() => {
          void validateRecipient(cleaned);
        }, DEBOUNCE_MS);
      }
    },
    [validateRecipient],
  );

  // --------------------------------------------------
  // Amount handling
  // --------------------------------------------------

  const handleAmountChange = useCallback((text: string) => {
    setAmount(sanitizeAmount(text));
  }, []);

  const setMaxAmount = useCallback(() => {
    setAmount(availableBalance.toFixed(3));
  }, [availableBalance]);

  // --------------------------------------------------
  // Pre-confirm validation
  // --------------------------------------------------

  const handlePressSend = useCallback(() => {
    Keyboard.dismiss();
    // Validate amount
    const amountError = validateAmount(amount, availableBalance);
    if (amountError) {
      setToast({visible: true, message: amountError, type: 'error'});
      return;
    }

    // Validate recipient
    if (!recipient) {
      setToast({visible: true, message: 'Please enter a recipient.', type: 'error'});
      return;
    }
    if (recipientValid === false) {
      setToast({visible: true, message: 'Recipient account does not exist.', type: 'error'});
      return;
    }

    if (validatingRecipient || recipientValid === null) {
      setToast({visible: true, message: 'Verifying recipient, please wait...', type: 'error'});
      return;
    }

    // Validate active key
    if (!hasDecryptedKey(activeAccount?.name || '', 'active')) {
      setToast({visible: true, message: 'Active key required for transfers.', type: 'error'});
      return;
    }

    // Show confirmation dialog
    setShowConfirm(true);
  }, [
    amount,
    availableBalance,
    recipient,
    recipientValid,
    validatingRecipient,
    activeAccount?.name,
  ]);

  // --------------------------------------------------
  // Execute transfer
  // --------------------------------------------------

  const executeTransfer = useCallback(async () => {
    setShowConfirm(false);
    setLoading(true);

    try {
      const accountName = activeAccount?.name || '';
      if (!hasDecryptedKey(accountName, 'active')) {
        setToast({visible: true, message: 'Active key not found.', type: 'error'});
        return;
      }

      let finalMemo = memo;
      const shouldEncryptMemo =
        (encryptMemo && memo.trim().length > 0) || memo.trim().startsWith('#');

      await executeWithKey(accountName, 'active', async activeKey => {
        if (shouldEncryptMemo) {
          if (!recipientPublicMemo) {
            throw new Error('Recipient memo public key is unavailable for encryption.');
          }
          if (!hasDecryptedKey(accountName, 'memo')) {
            throw new Error(
              'Memo key not found. Cannot encrypt memo. Please add your Memo key in account settings.',
            );
          }
          const rawToEncrypt = memo.trim().startsWith('#') ? memo.trim() : `#${memo}`;
          await executeWithKey(accountName, 'memo', async memoKey => {
            const encrypted = await encodeMemo(memoKey, recipientPublicMemo, rawToEncrypt);
            if (encrypted?.startsWith('#') && encrypted !== rawToEncrypt) {
              finalMemo = encrypted;
            } else {
              throw new Error('Memo encryption returned an invalid result.');
            }
          });
        }
        const formattedAmount = formatAmountForBroadcast(amount, currency);
        await transfer(activeKey, accountName, recipient.toLowerCase(), formattedAmount, finalMemo);
      });

      if (isMountedRef.current) {
        setToast({
          visible: true,
          message: `Sent ${parseFloat(amount).toFixed(3)} ${currency} to @${recipient}`,
          type: 'success',
        });
        void dispatch(refreshActiveAccount());
        navTimeoutRef.current = setTimeout(() => {
          if (isMountedRef.current) {
            navigation.goBack();
          }
        }, 1200);
      }
    } catch (error) {
      setToast({visible: true, message: beautifyTransferError(error), type: 'error'});
    } finally {
      setLoading(false);
    }
  }, [
    activeAccount?.name,
    amount,
    currency,
    dispatch,
    encryptMemo,
    memo,
    navigation,
    recipient,
    recipientPublicMemo,
  ]);

  // --------------------------------------------------
  // Confirmation message
  // --------------------------------------------------

  const confirmMessage = useMemo(() => {
    const parts = [`Send ${parseFloat(amount || '0').toFixed(3)} ${currency} to @${recipient}`];
    if (memo.trim()) {
      parts.push(`\nMemo: ${encryptMemo ? '(encrypted)' : memo}`);
    }
    if (warnings.length > 0) {
      parts.push('\n');
      warnings.forEach(w => parts.push(`\n${w.message}`));
    }
    return parts.join('');
  }, [amount, currency, recipient, memo, encryptMemo, warnings]);

  // --------------------------------------------------
  // Render
  // --------------------------------------------------

  return (
    <>
      <KeyboardAwareScreen
        backgroundColor={theme.background}
        header={
          <Header
            title="Send"
            showBack
            onBack={() => {
              navigation.goBack();
            }}
            includeSafeArea={false}
          />
        }
        extraScrollHeight={150}>
        {/* From Account */}
        <View style={styles.field}>
          <Text variant="caption" color="textSecondary" style={{marginLeft: 4}}>
            From
          </Text>
          <View
            style={[
              styles.inputContainer,
              {backgroundColor: theme.card, borderColor: 'transparent'},
            ]}>
            <Ionicons name="person" size={20} color={theme.textSecondary} />
            <Text style={{color: theme.text, fontSize: 16, fontFamily: 'Inter-Regular'}}>
              @{activeAccount?.name || 'Unknown'}
            </Text>
          </View>
        </View>

        {/* Recipient */}
        <View style={styles.field}>
          <Text variant="caption" color="textSecondary" style={{marginLeft: 4}}>
            To
          </Text>
          <View
            style={[
              styles.inputContainer,
              {
                backgroundColor: theme.card,
                borderColor:
                  recipientValid === false
                    ? theme.error
                    : recipientValid === true
                      ? theme.success
                      : theme.border,
              },
            ]}>
            <Text style={{color: theme.textSecondary}}>@</Text>
            <TextInput
              ref={recipientRef}
              style={[styles.input, {color: theme.text}]}
              value={recipient}
              onChangeText={handleRecipientChange}
              placeholder="username"
              placeholderTextColor={theme.textSecondary}
              maxLength={16}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => {
                amountRef.current?.focus();
              }}
            />
            {validatingRecipient && <ActivityIndicator size="small" color={theme.primary} />}
            {!validatingRecipient && recipientValid === true && (
              <Ionicons name="checkmark-circle" size={20} color={theme.success} />
            )}
            {!validatingRecipient && recipientValid === false && (
              <Ionicons name="close-circle" size={20} color={theme.error} />
            )}
          </View>
          {recipientValid === false && (
            <Text variant="caption" style={{color: theme.error, marginLeft: 4}}>
              Account does not exist on the Steem blockchain.
            </Text>
          )}
        </View>

        {/* Currency Toggle */}
        <View style={styles.field}>
          <Text variant="caption" color="textSecondary" style={{marginLeft: 4}}>
            Currency
          </Text>
          <View style={styles.currencyToggle}>
            {(['STEEM', 'SBD'] as Currency[]).map(c => (
              <TouchableOpacity
                key={c}
                style={[
                  styles.currencyButton,
                  {
                    backgroundColor: currency === c ? theme.primary : theme.card,
                    borderColor: theme.border,
                  },
                ]}
                onPress={() => {
                  setCurrency(c);
                }}>
                <Text
                  style={{
                    color: currency === c ? '#fff' : theme.text,
                    fontWeight: '600',
                  }}>
                  {c}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Amount */}
        <View style={styles.field}>
          <Text variant="caption" color="textSecondary" style={{marginLeft: 4}}>
            Amount
          </Text>
          <View
            style={[
              styles.inputContainer,
              {backgroundColor: theme.card, borderColor: theme.border},
            ]}>
            <TextInput
              ref={amountRef}
              style={[styles.input, {color: theme.text}]}
              value={amount}
              onChangeText={handleAmountChange}
              placeholder="0.000"
              placeholderTextColor={theme.textSecondary}
              keyboardType="decimal-pad"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => {
                memoRef.current?.focus();
              }}
            />
            <TouchableOpacity onPress={setMaxAmount} style={styles.maxButton}>
              <Text style={{color: theme.primary, fontWeight: '600'}}>MAX</Text>
            </TouchableOpacity>
          </View>
          {/* Balance info */}
          <View style={styles.balanceRow}>
            <Text variant="caption" color="textSecondary">
              Available: {availableBalance.toFixed(3)} {currency}
            </Text>
            {amount && parseFloat(amount) > 0 && (
              <Text variant="caption" color="textSecondary">
                Remaining: {remainingBalance.toFixed(3)} {currency}
              </Text>
            )}
          </View>
        </View>

        {/* Memo */}
        <View style={styles.field}>
          <View style={styles.memoHeader}>
            <Text variant="caption" color="textSecondary">
              Memo (optional)
            </Text>
            {recipientPublicMemo && (
              <View style={styles.encryptToggle}>
                <Ionicons
                  name="lock-closed-outline"
                  size={14}
                  color={encryptMemo ? theme.primary : theme.textSecondary}
                />
                <Text
                  variant="caption"
                  style={{
                    color: encryptMemo ? theme.primary : theme.textSecondary,
                    marginHorizontal: 4,
                  }}>
                  Encrypt
                </Text>
                <Switch
                  value={encryptMemo}
                  onValueChange={setEncryptMemo}
                  trackColor={{
                    false: theme.border,
                    true: theme.primary + '80',
                  }}
                  thumbColor={encryptMemo ? theme.primary : theme.textSecondary}
                  style={styles.switch}
                />
              </View>
            )}
          </View>
          <View
            style={[
              styles.inputContainer,
              styles.memoContainer,
              {backgroundColor: theme.card, borderColor: theme.border},
            ]}>
            <TextInput
              ref={memoRef}
              style={[styles.input, styles.memoInput, {color: theme.text}]}
              value={memo}
              onChangeText={setMemo}
              placeholder="Enter memo..."
              placeholderTextColor={theme.textSecondary}
              multiline
              numberOfLines={3}
              returnKeyType="done"
              submitBehavior="blurAndSubmit"
              onSubmitEditing={handlePressSend}
            />
          </View>
        </View>

        {/* Warnings */}
        {warnings.length > 0 && (
          <View style={styles.warningsContainer}>
            {warnings.map(w => (
              <View
                key={w.message}
                style={[
                  styles.warningRow,
                  {
                    backgroundColor:
                      w.severity === 'warning'
                        ? 'rgba(245, 158, 11, 0.12)'
                        : 'rgba(6, 182, 212, 0.12)',
                  },
                ]}>
                <Ionicons
                  name={w.severity === 'warning' ? 'warning-outline' : 'information-circle-outline'}
                  size={18}
                  color={w.severity === 'warning' ? '#F59E0B' : '#06B6D4'}
                />
                <Text
                  variant="caption"
                  style={{
                    flex: 1,
                    lineHeight: 18,
                    color: w.severity === 'warning' ? '#F59E0B' : '#06B6D4',
                  }}>
                  {w.message}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Send Button */}
        <TouchableOpacity
          style={[
            styles.sendButton,
            {backgroundColor: theme.primary},
            loading && styles.sendButtonDisabled,
          ]}
          onPress={handlePressSend}
          disabled={loading}
          activeOpacity={0.8}>
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons name="arrow-up" size={20} color="#fff" />
              <Text
                style={{
                  color: '#fff',
                  fontSize: 18,
                  fontWeight: '600',
                  fontFamily: 'Inter-SemiBold',
                }}>
                Send {currency}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </KeyboardAwareScreen>

      {/* Confirm Dialog */}
      <ConfirmDialog
        visible={showConfirm}
        title="Confirm Transfer"
        message={confirmMessage}
        variant={warnings.some(w => w.severity === 'warning') ? 'warning' : 'info'}
        confirmLabel="Send"
        confirmIcon="arrow-up"
        onConfirm={() => {
          void executeTransfer();
        }}
        onCancel={() => {
          setShowConfirm(false);
        }}
        loading={loading}
      />

      {/* Toast */}
      <Toast
        visible={toast.visible}
        message={toast.message}
        type={toast.type}
        onHide={() => {
          setToast(prev => ({...prev, visible: false}));
        }}
      />
    </>
  );
};

interface TransferStyles {
  field: import('react-native').ViewStyle;
  inputContainer: import('react-native').ViewStyle;
  input: import('react-native').TextStyle;
  currencyToggle: import('react-native').ViewStyle;
  currencyButton: import('react-native').ViewStyle;
  balanceRow: import('react-native').ViewStyle;
  maxButton: import('react-native').ViewStyle;
  memoHeader: import('react-native').ViewStyle;
  encryptToggle: import('react-native').ViewStyle;
  switch: import('react-native').ViewStyle;
  memoContainer: import('react-native').ViewStyle;
  memoInput: import('react-native').TextStyle;
  warningsContainer: import('react-native').ViewStyle;
  warningRow: import('react-native').ViewStyle;
  sendButton: import('react-native').ViewStyle;
  sendButtonDisabled: import('react-native').ViewStyle;
}

const styles = StyleSheet.create<TransferStyles>({
  field: {
    gap: 6,
    marginBottom: 16,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 56,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    paddingVertical: 0,
  },
  currencyToggle: {
    flexDirection: 'row',
    gap: 12,
  },
  currencyButton: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginLeft: 4,
    marginTop: 2,
  },
  maxButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 44,
    justifyContent: 'center',
  },
  memoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginLeft: 4,
  },
  encryptToggle: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  switch: {
    transform: [{scaleX: 0.75}, {scaleY: 0.75}],
  },
  memoContainer: {
    height: 88,
    alignItems: 'flex-start',
    paddingVertical: 12,
  },
  memoInput: {
    textAlignVertical: 'top',
  },
  warningsContainer: {
    gap: 8,
    marginBottom: 12,
  },
  warningRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 10,
    gap: 8,
  },
  sendButton: {
    flexDirection: 'row',
    height: 56,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  sendButtonDisabled: {
    opacity: 0.6,
  },
});

export default TransferScreen;
