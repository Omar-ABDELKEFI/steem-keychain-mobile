/**
 * PowerUpScreen
 *
 * Phase 2 (R9) - Convert STEEM to Steem Power (SP).
 *
 * Features:
 * - Pre-decrypted keys cache (no re-decryption per operation)
 * - SP conversion preview (shows equivalent SP before confirming)
 * - Dynamic power-down weeks (fetched from chain config via RPC)
 * - Decimal validation (max 3 decimal places)
 * - Debounced recipient validation
 * - ConfirmDialog instead of Alert.alert
 * - Error beautification
 * - Remaining STEEM balance after power up
 * - Toast feedback
 */

import {hasDecryptedKey, executeWithKey} from '@/services/crypto/mk.utils';
import React, {useState, useCallback, useMemo, useRef, useEffect} from 'react';
import {
  View,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Keyboard,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {Ionicons} from '@expo/vector-icons';
import {useTheme} from '@/shared/context/theme.context';
import {useAppSelector, useAppDispatch} from '@/shared/hooks/redux';
import {refreshActiveAccount} from '@/features/accounts/store/activeAccount.actions';
import {
  powerUp,
  getAccount,
  spToVests,
  vestsToSpAsync,
  getChainParams,
} from '@/utils/steemLibs.utils';
import {
  sanitizeAmount,
  sanitizeUsername,
  beautifyTransferError,
  validateAmount,
} from '@/utils/transfer.utils';
import Header from '@/shared/components/Header';
import Text from '@/shared/components/Text';
import Toast from '@/shared/components/Toast';
import ConfirmDialog from '@/shared/components/ConfirmDialog';
import KeyboardAwareScreen from '@/shared/components/KeyboardAwareScreen';

const DEBOUNCE_MS = 600;

const PowerUpScreen: React.FC = () => {
  const navigation = useNavigation();
  const {theme} = useTheme();
  const dispatch = useAppDispatch();

  const activeAccount = useAppSelector(state => state.activeAccount);

  // Form state
  const [recipient, setRecipient] = useState(activeAccount?.name || '');
  const [amount, setAmount] = useState('');

  // UI state
  const [loading, setLoading] = useState(false);
  const [validatingRecipient, setValidatingRecipient] = useState(false);
  const [recipientValid, setRecipientValid] = useState<boolean | null>(true); // self = valid
  const [spPreview, setSpPreview] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [toast, setToast] = useState<{
    visible: boolean;
    message: string;
    type: 'success' | 'error';
  }>({visible: false, message: '', type: 'success'});

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const validationReqIdRef = useRef(0);
  const isMountedRef = useRef(true);
  const recipientRef = useRef<TextInput>(null);
  const amountRef = useRef<TextInput>(null);

  // Chain parameters (fetched from RPC)
  const [powerDownWeeks, setPowerDownWeeks] = useState(4); // HF23 default

  useEffect(() => {
    let cancelled = false;
    void getChainParams().then(params => {
      if (!cancelled) {
        setPowerDownWeeks(params.powerDownWeeks);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const steemBalance = useMemo(
    () => parseFloat(activeAccount?.account?.balance?.replace(' STEEM', '') || '0'),
    [activeAccount?.account?.balance],
  );

  const remainingBalance = useMemo(() => {
    const parsed = parseFloat(amount);
    if (isNaN(parsed) || parsed <= 0) {
      return steemBalance;
    }
    return Math.max(0, steemBalance - parsed);
  }, [amount, steemBalance]);

  const isSelf = recipient === activeAccount?.name;

  // Cleanup debounce on unmount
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

  // Reset form state when active account changes to prevent stale data
  useEffect(() => {
    setRecipient(activeAccount?.name || '');
    setAmount('');
    setRecipientValid(true); // self = valid
    setSpPreview(null);
  }, [activeAccount?.name]);

  // --------------------------------------------------
  // SP Conversion Preview
  // --------------------------------------------------

  useEffect(() => {
    const parsed = parseFloat(amount);
    if (isNaN(parsed) || parsed <= 0) {
      setSpPreview(null);
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        // 1 STEEM → X VESTS → X SP (should be ~1:1 but depends on global props)
        const vests = spToVests(parsed);
        const parsedVests = parseFloat(vests);
        if (!cancelled && Number.isFinite(parsedVests) && parsedVests > 0) {
          const sp = await vestsToSpAsync(parsedVests);
          if (!cancelled) {
            setSpPreview(sp);
          }
        }
      } catch {
        if (!cancelled) {
          setSpPreview(null);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [amount]);

  // --------------------------------------------------
  // Recipient validation (debounced)
  // --------------------------------------------------

  const validateRecipient = useCallback(
    async (username: string) => {
      const reqId = ++validationReqIdRef.current;
      if (!username || username.length < 3) {
        setRecipientValid(null);
        return;
      }
      // If it's the current user, always valid
      if (username === activeAccount?.name) {
        setRecipientValid(true);
        return;
      }
      setValidatingRecipient(true);
      try {
        const account = await getAccount(username.toLowerCase());
        if (validationReqIdRef.current === reqId) {
          setRecipientValid(!!account);
        }
      } catch {
        if (validationReqIdRef.current === reqId) {
          setRecipientValid(false);
        }
      } finally {
        if (validationReqIdRef.current === reqId) {
          setValidatingRecipient(false);
        }
      }
    },
    [activeAccount?.name],
  );

  const handleRecipientChange = useCallback(
    (text: string) => {
      const cleaned = sanitizeUsername(text);
      setRecipient(cleaned);

      if (cleaned === activeAccount?.name) {
        setRecipientValid(true);
        return;
      }

      setRecipientValid(null);
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      if (cleaned.length >= 3) {
        debounceRef.current = setTimeout(() => {
          void validateRecipient(cleaned);
        }, DEBOUNCE_MS);
      }
    },
    [activeAccount?.name, validateRecipient],
  );

  // --------------------------------------------------
  // Amount handling
  // --------------------------------------------------

  const handleAmountChange = useCallback((text: string) => {
    setAmount(sanitizeAmount(text));
  }, []);

  const setMaxAmount = useCallback(() => {
    setAmount(steemBalance.toFixed(3));
  }, [steemBalance]);

  // --------------------------------------------------
  // Validation & Confirm
  // --------------------------------------------------

  const handlePressPowerUp = useCallback(() => {
    Keyboard.dismiss();
    const amountError = validateAmount(amount, steemBalance);
    if (amountError) {
      setToast({visible: true, message: amountError, type: 'error'});
      return;
    }

    if (!recipient) {
      setToast({visible: true, message: 'Please enter a recipient.', type: 'error'});
      return;
    }
    if (recipientValid === false) {
      setToast({
        visible: true,
        message: 'Recipient account does not exist.',
        type: 'error',
      });
      return;
    }

    if ((validatingRecipient || recipientValid === null) && !isSelf) {
      setToast({
        visible: true,
        message: 'Verifying recipient, please wait...',
        type: 'error',
      });
      return;
    }

    if (!hasDecryptedKey(activeAccount?.name || '', 'active')) {
      setToast({
        visible: true,
        message: 'Active key required for power up.',
        type: 'error',
      });
      return;
    }

    setShowConfirm(true);
  }, [
    amount,
    steemBalance,
    recipient,
    recipientValid,
    validatingRecipient,
    isSelf,
    activeAccount?.name,
  ]);

  // --------------------------------------------------
  // Execute Power Up
  // --------------------------------------------------

  const executePowerUp = useCallback(async () => {
    setShowConfirm(false);
    setLoading(true);

    try {
      const accountName = activeAccount?.name || '';
      if (!hasDecryptedKey(accountName, 'active')) {
        setToast({visible: true, message: 'Active key not found.', type: 'error'});
        return;
      }

      await executeWithKey(accountName, 'active', async activeKey => {
        await powerUp(
          activeKey,
          accountName,
          recipient.toLowerCase(),
          `${parseFloat(amount).toFixed(3)} STEEM`,
        );
      });

      const targetMsg = isSelf ? '' : ` to @${recipient}`;
      if (isMountedRef.current) {
        setToast({
          visible: true,
          message: `Powered up ${parseFloat(amount).toFixed(3)} STEEM${targetMsg}`,
          type: 'success',
        });
        void dispatch(refreshActiveAccount());
        navTimeoutRef.current = setTimeout(() => {
          if (isMountedRef.current) {
            navigation.goBack();
          }
        }, 1200);
      }
    } catch (error: unknown) {
      setToast({visible: true, message: beautifyTransferError(error), type: 'error'});
    } finally {
      setLoading(false);
    }
  }, [activeAccount?.name, amount, isSelf, navigation, recipient, dispatch]);

  // --------------------------------------------------
  // Confirmation message
  // --------------------------------------------------

  const confirmMessage = useMemo(() => {
    const parsed = parseFloat(amount || '0').toFixed(3);
    const target = isSelf ? '' : ` to @${recipient}`;
    let msg = `Power up ${parsed} STEEM${target}?`;
    if (spPreview) {
      msg += `\n\nYou will receive approximately ${spPreview} SP.`;
    }
    msg += `\n\nSteem Power takes ${String(powerDownWeeks)} weeks to fully power down.`;
    return msg;
  }, [amount, isSelf, recipient, spPreview, powerDownWeeks]);

  // --------------------------------------------------
  // Render
  // --------------------------------------------------

  return (
    <>
      <KeyboardAwareScreen
        backgroundColor={theme.background}
        header={
          <Header
            title="Power Up"
            showBack
            onBack={() => {
              navigation.goBack();
            }}
            includeSafeArea={false}
          />
        }>
        {/* Info Card */}
        <View style={[styles.infoCard, {backgroundColor: theme.primary + '15'}]}>
          <Ionicons name="flash" size={24} color={theme.primary} />
          <View style={styles.infoContent}>
            <Text variant="label" style={{color: theme.primary}}>
              What is Power Up?
            </Text>
            <Text variant="caption" color="textSecondary">
              Converting STEEM to Steem Power (SP) gives you more influence on the network and earns
              curation rewards. Powering down takes {powerDownWeeks} weeks (paid in weekly
              installments).
            </Text>
          </View>
        </View>

        {/* From Account */}
        <View style={styles.field}>
          <Text variant="caption" color="textSecondary" style={styles.label}>
            From
          </Text>
          <View
            style={[
              styles.inputContainer,
              {backgroundColor: theme.card, borderColor: 'transparent'},
            ]}>
            <Ionicons name="person" size={20} color={theme.textSecondary} />
            <Text style={[styles.staticText, {color: theme.text}]}>
              @{activeAccount?.name || 'Unknown'}
            </Text>
          </View>
        </View>

        {/* Recipient */}
        <View style={styles.field}>
          <Text variant="caption" color="textSecondary" style={styles.label}>
            Power Up To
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
          <Text variant="caption" color="textSecondary" style={styles.hint}>
            Leave as your username to power up to yourself
          </Text>
        </View>

        {/* Amount */}
        <View style={styles.field}>
          <Text variant="caption" color="textSecondary" style={styles.label}>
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
              returnKeyType="done"
              onSubmitEditing={handlePressPowerUp}
            />
            <Text style={{color: theme.textSecondary, marginRight: 8}}>STEEM</Text>
            <TouchableOpacity onPress={setMaxAmount} style={styles.maxButton}>
              <Text style={{color: theme.primary, fontWeight: '600'}}>MAX</Text>
            </TouchableOpacity>
          </View>

          {/* Balance & SP Preview */}
          <View style={styles.balanceRow}>
            <Text variant="caption" color="textSecondary" style={styles.balanceText}>
              Available: {steemBalance.toFixed(3)} STEEM
            </Text>
            {amount && parseFloat(amount) > 0 && (
              <Text variant="caption" color="textSecondary" style={styles.balanceText}>
                Remaining: {remainingBalance.toFixed(3)} STEEM
              </Text>
            )}
          </View>

          {spPreview && (
            <View style={[styles.spPreview, {backgroundColor: theme.primary + '15'}]}>
              <Ionicons name="flash-outline" size={16} color={theme.primary} />
              <Text variant="caption" style={{color: theme.primary}}>
                {'\u2248'} {spPreview} SP
              </Text>
            </View>
          )}
        </View>

        {/* Power Up Button */}
        <TouchableOpacity
          style={[
            styles.powerUpButton,
            {backgroundColor: theme.primary},
            loading && styles.buttonDisabled,
          ]}
          onPress={handlePressPowerUp}
          disabled={loading}
          activeOpacity={0.8}>
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons name="flash" size={20} color="#fff" />
              <Text style={styles.buttonText}>Power Up</Text>
            </>
          )}
        </TouchableOpacity>
      </KeyboardAwareScreen>

      {/* Confirm Dialog */}
      <ConfirmDialog
        visible={showConfirm}
        title="Confirm Power Up"
        message={confirmMessage}
        variant="info"
        confirmLabel="Power Up"
        confirmIcon="flash"
        onConfirm={() => {
          void executePowerUp();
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

const styles = StyleSheet.create({
  infoCard: {
    flexDirection: 'row',
    padding: 16,
    borderRadius: 12,
    gap: 12,
    marginBottom: 20,
  },
  infoContent: {
    flex: 1,
    gap: 4,
  },
  field: {
    gap: 6,
    marginBottom: 16,
  },
  label: {
    marginLeft: 4,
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
  },
  staticText: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
  },
  hint: {
    marginLeft: 4,
  },
  maxButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 44,
    justifyContent: 'center',
  },
  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginLeft: 4,
    marginTop: 4,
  },
  balanceText: {
    fontSize: 12,
  },
  spPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginTop: 4,
  },
  powerUpButton: {
    flexDirection: 'row',
    height: 56,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
});

export default PowerUpScreen;
