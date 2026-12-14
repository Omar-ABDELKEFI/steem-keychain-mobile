/**
 * Delegate Screen
 *
 * Phase 2 (R10) - Delegate Steem Power (SP) to another account.
 *
 * Features:
 * - Pre-decrypted keys cache (no re-decryption per operation)
 * - Debounced delegatee validation
 * - SP/VESTS conversion
 * - View current delegations
 * - Remove delegation (amount = 0)
 * - ConfirmDialog instead of Alert.alert
 * - Error beautification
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
import {useTheme, ThemeColors} from '@/shared/context/theme.context';
import {useAppSelector, useAppDispatch} from '@/shared/hooks/redux';
import {refreshActiveAccount} from '@/features/accounts/store/activeAccount.actions';
import {
  delegate,
  getAccount,
  vestsToSp,
  vestsToSpAsync,
  spToVestsAsync,
  getVestingDelegations,
  getChainParams,
} from '@/utils/steemLibs.utils';
import {
  sanitizeAmount,
  sanitizeUsername,
  beautifyTransferError,
  subtractSteemPowerReserve,
} from '@/utils/transfer.utils';
import Header from '@/shared/components/Header';
import Text from '@/shared/components/Text';
import Toast from '@/shared/components/Toast';
import ConfirmDialog from '@/shared/components/ConfirmDialog';
import EmptyState from '@/shared/components/EmptyState';
import KeyboardAwareScreen from '@/shared/components/KeyboardAwareScreen';
import {Logger} from '@/services/logging/Logger';

interface Delegation {
  delegatee: string;
  vesting_shares: string;
}

const DEBOUNCE_MS = 600;

const DelegateScreen: React.FC = () => {
  const navigation = useNavigation();
  const {theme} = useTheme();
  const dispatch = useAppDispatch();

  const activeAccount = useAppSelector(state => state.activeAccount);

  // Form state
  const [delegatee, setDelegatee] = useState('');
  const [amount, setAmount] = useState('');

  // UI state
  const [loading, setLoading] = useState(false);
  const [loadingDelegations, setLoadingDelegations] = useState(true);
  const [validatingDelegatee, setValidatingDelegatee] = useState(false);
  const [delegateeValid, setDelegateeValid] = useState<boolean | null>(null);
  const [currentDelegations, setCurrentDelegations] = useState<Delegation[]>([]);
  const [availableSp, setAvailableSp] = useState(0);
  const [showConfirm, setShowConfirm] = useState(false);
  const [toast, setToast] = useState<{
    visible: boolean;
    message: string;
    type: 'success' | 'error';
  }>({visible: false, message: '', type: 'success'});

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const validationReqIdRef = useRef(0);

  const isMountedRef = useRef(true);
  const delegateeRef = useRef<TextInput>(null);
  const amountRef = useRef<TextInput>(null);

  // Chain parameters (fetched from RPC)
  const [delegationReturnDays, setDelegationReturnDays] = useState(5); // HF20 default

  useEffect(() => {
    let cancelled = false;
    void getChainParams().then(params => {
      if (!cancelled) {
        setDelegationReturnDays(params.delegationReturnDays);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Cleanup debounce and nav timeout on unmount
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const loadDelegations = useCallback(async () => {
    if (!activeAccount?.name) {
      return;
    }
    setLoadingDelegations(true);
    try {
      const delegations = await getVestingDelegations(activeAccount.name, '', 100);
      if (isMountedRef.current) {
        setCurrentDelegations(delegations || []);
      }
    } catch (error: unknown) {
      Logger.error('[Delegate] Failed to load delegations', {error});
    } finally {
      if (isMountedRef.current) {
        setLoadingDelegations(false);
      }
    }
  }, [activeAccount?.name]);

  const calculateAvailableSp = useCallback(async () => {
    if (!activeAccount?.account) {
      return;
    }

    const vestingShares = parseFloat(
      activeAccount.account.vesting_shares?.replace(' VESTS', '') || '0',
    );
    const delegatedVests = parseFloat(
      activeAccount.account.delegated_vesting_shares?.replace(' VESTS', '') || '0',
    );
    const toWithdraw = parseFloat(String(activeAccount.account.to_withdraw ?? 0)) || 0;
    const withdrawn = parseFloat(String(activeAccount.account.withdrawn ?? 0)) || 0;
    const poweringDownVests = Math.max(0, (toWithdraw - withdrawn) / 1e6);

    const availableVests = Math.max(0, vestingShares - delegatedVests - poweringDownVests);
    try {
      const sp = await vestsToSpAsync(availableVests);
      if (isMountedRef.current) {
        setAvailableSp(subtractSteemPowerReserve(sp));
      }
    } catch {
      if (isMountedRef.current) {
        setAvailableSp(0);
      }
    }
  }, [activeAccount?.account]);

  // Load delegations + calculate SP + reset form when account changes
  useEffect(() => {
    void loadDelegations();
    void calculateAvailableSp();
    setDelegatee('');
    setAmount('');
    setDelegateeValid(null);
  }, [loadDelegations, calculateAvailableSp]);

  // --------------------------------------------------
  // Delegatee validation (debounced)
  // --------------------------------------------------

  const validateDelegatee = useCallback(
    async (username: string) => {
      const reqId = ++validationReqIdRef.current;
      if (!username || username.length < 3) {
        setDelegateeValid(null);
        return;
      }
      if (username === activeAccount?.name) {
        setDelegateeValid(false);
        return;
      }
      setValidatingDelegatee(true);
      try {
        const account = await getAccount(username.toLowerCase());
        if (validationReqIdRef.current === reqId) {
          setDelegateeValid(!!account);
        }
      } catch {
        if (validationReqIdRef.current === reqId) {
          setDelegateeValid(false);
        }
      } finally {
        if (validationReqIdRef.current === reqId) {
          setValidatingDelegatee(false);
        }
      }
    },
    [activeAccount?.name],
  );

  const handleDelegateeChange = useCallback(
    (text: string) => {
      const cleaned = sanitizeUsername(text);
      setDelegatee(cleaned);
      setDelegateeValid(null);

      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      if (cleaned.length >= 3) {
        debounceRef.current = setTimeout(() => {
          void validateDelegatee(cleaned);
        }, DEBOUNCE_MS);
      }
    },
    [validateDelegatee],
  );

  // --------------------------------------------------
  // Amount handling
  // --------------------------------------------------

  const handleAmountChange = useCallback((text: string) => {
    setAmount(sanitizeAmount(text));
  }, []);

  const setMaxAmount = useCallback(() => {
    setAmount(availableSp.toFixed(3));
  }, [availableSp]);

  const isRemove = useMemo(() => {
    const num = parseFloat(amount);
    return !isNaN(num) && num === 0;
  }, [amount]);

  // --------------------------------------------------
  // Pre-confirm validation
  // --------------------------------------------------

  const handlePressDelegate = useCallback(() => {
    Keyboard.dismiss();
    if (!delegatee) {
      setToast({visible: true, message: 'Please enter a delegatee username.', type: 'error'});
      return;
    }

    if (delegatee.toLowerCase() === activeAccount?.name?.toLowerCase()) {
      setToast({visible: true, message: 'Cannot delegate to yourself.', type: 'error'});
      return;
    }

    if (delegateeValid === false) {
      setToast({visible: true, message: 'Delegatee account does not exist.', type: 'error'});
      return;
    }

    if (validatingDelegatee || delegateeValid === null) {
      setToast({visible: true, message: 'Verifying account, please wait...', type: 'error'});
      return;
    }

    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || (!isRemove && amountNum <= 0)) {
      setToast({visible: true, message: 'Please enter an amount to delegate.', type: 'error'});
      return;
    }

    const existingDel = currentDelegations.find(
      d => d.delegatee.toLowerCase() === delegatee.toLowerCase(),
    );
    const existingSp = existingDel ? parseFloat(vestsToSp(existingDel.vesting_shares)) || 0 : 0;
    const maxDelegatableSp = availableSp + existingSp;

    if (amountNum > maxDelegatableSp) {
      setToast({visible: true, message: 'Insufficient Steem Power.', type: 'error'});
      return;
    }

    if (!hasDecryptedKey(activeAccount?.name || '', 'active')) {
      setToast({visible: true, message: 'Active key required for delegation.', type: 'error'});
      return;
    }

    setShowConfirm(true);
  }, [
    delegatee,
    delegateeValid,
    validatingDelegatee,
    amount,
    isRemove,
    availableSp,
    currentDelegations,
    activeAccount?.name,
  ]);

  // --------------------------------------------------
  // Execute delegation
  // --------------------------------------------------

  const executeDelegate = useCallback(async () => {
    setShowConfirm(false);
    setLoading(true);

    try {
      const accountName = activeAccount?.name || '';
      if (!hasDecryptedKey(accountName, 'active')) {
        setToast({visible: true, message: 'Active key not found.', type: 'error'});
        return;
      }

      const amountNum = parseFloat(amount);
      const vestsAmount = await spToVestsAsync(amountNum);

      await executeWithKey(accountName, 'active', async activeKey => {
        await delegate(
          activeKey,
          accountName,
          delegatee.toLowerCase(),
          `${parseFloat(vestsAmount).toFixed(6)} VESTS`,
        );
      });

      setToast({
        visible: true,
        message: isRemove
          ? `Removed delegation from @${delegatee}`
          : `Delegated ${parseFloat(amount).toFixed(3)} SP to @${delegatee}`,
        type: 'success',
      });

      // Reset form and refresh data — stay on screen
      setDelegatee('');
      setAmount('');
      setDelegateeValid(null);
      void dispatch(refreshActiveAccount());
      void loadDelegations();
      void calculateAvailableSp();
    } catch (error: unknown) {
      setToast({visible: true, message: beautifyTransferError(error), type: 'error'});
    } finally {
      setLoading(false);
    }
  }, [
    activeAccount?.name,
    amount,
    delegatee,
    isRemove,
    loadDelegations,
    calculateAvailableSp,
    dispatch,
  ]);

  // --------------------------------------------------
  // Confirmation message
  // --------------------------------------------------

  const confirmMessage = useMemo(() => {
    if (isRemove) {
      return `Remove delegation from @${delegatee}?`;
    }
    const parsed = parseFloat(amount || '0').toFixed(3);
    return `Delegate ${parsed} SP to @${delegatee}?\n\nNote: It takes ${String(delegationReturnDays)} days to cancel a delegation.`;
  }, [amount, delegatee, isRemove, delegationReturnDays]);

  return (
    <>
      <KeyboardAwareScreen
        backgroundColor={theme.background}
        header={
          <Header
            title="Delegate SP"
            showBack
            onBack={() => {
              navigation.goBack();
            }}
            includeSafeArea={false}
          />
        }>
        {/* Info Card */}
        <View style={[styles.infoCard, {backgroundColor: theme.primary + '15'}]}>
          <Ionicons name="swap-horizontal" size={24} color={theme.primary} />
          <View style={styles.infoContent}>
            <Text variant="label" style={{color: theme.primary}}>
              About Delegation
            </Text>
            <Text variant="caption" color="textSecondary">
              Delegate your Steem Power to other accounts. They can use it for voting, but you
              retain ownership. Takes {delegationReturnDays} days to undelegate.
            </Text>
          </View>
        </View>

        {/* Available SP */}
        <View style={[styles.balanceCard, {backgroundColor: theme.card}]}>
          <Text variant="caption" color="textSecondary">
            Available to Delegate
          </Text>
          <Text variant="h2" style={{color: theme.primary}}>
            {availableSp.toFixed(3)} SP
          </Text>
        </View>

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

        {/* Delegatee */}
        <View style={styles.field}>
          <Text variant="caption" color="textSecondary" style={{marginLeft: 4}}>
            Delegate To
          </Text>
          <View
            style={[
              styles.inputContainer,
              {
                backgroundColor: theme.card,
                borderColor:
                  delegateeValid === false
                    ? theme.error
                    : delegateeValid === true
                      ? theme.success
                      : theme.border,
              },
            ]}>
            <Text style={{color: theme.textSecondary}}>@</Text>
            <TextInput
              ref={delegateeRef}
              style={[styles.input, {color: theme.text}]}
              value={delegatee}
              onChangeText={handleDelegateeChange}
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
            {validatingDelegatee && <ActivityIndicator size="small" color={theme.primary} />}
            {!validatingDelegatee && delegateeValid === true && (
              <Ionicons name="checkmark-circle" size={20} color={theme.success} />
            )}
            {!validatingDelegatee && delegateeValid === false && (
              <Ionicons name="close-circle" size={20} color={theme.error} />
            )}
          </View>
          {delegateeValid === false && (
            <Text variant="caption" style={{color: theme.error, marginLeft: 4}}>
              {delegatee.toLowerCase() === activeAccount?.name?.toLowerCase()
                ? 'Cannot delegate to yourself.'
                : 'Account does not exist on the Steem blockchain.'}
            </Text>
          )}
        </View>

        {/* Amount */}
        <View style={styles.field}>
          <Text variant="caption" color="textSecondary" style={{marginLeft: 4}}>
            Amount (SP)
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
              onSubmitEditing={handlePressDelegate}
            />
            <Text style={{color: theme.textSecondary, marginRight: 8}}>SP</Text>
            <TouchableOpacity onPress={setMaxAmount} style={styles.maxButton}>
              <Text style={{color: theme.primary, fontWeight: '600'}}>MAX</Text>
            </TouchableOpacity>
          </View>
          <Text variant="caption" color="textSecondary" style={{marginLeft: 4}}>
            Enter 0 to remove an existing delegation
          </Text>
        </View>

        {/* Delegate Button */}
        <TouchableOpacity
          style={[
            styles.delegateButton,
            {backgroundColor: theme.primary},
            loading && styles.buttonDisabled,
          ]}
          onPress={handlePressDelegate}
          disabled={loading}
          activeOpacity={0.8}>
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons name="swap-horizontal" size={20} color="#fff" />
              <Text
                style={{
                  color: '#fff',
                  fontSize: 18,
                  fontWeight: '600',
                  fontFamily: 'Inter-SemiBold',
                }}>
                {isRemove ? 'Remove Delegation' : 'Delegate'}
              </Text>
            </>
          )}
        </TouchableOpacity>

        {/* Current Delegations */}
        <View style={styles.delegationsSection}>
          <Text variant="h4" style={styles.sectionTitle}>
            Current Delegations
          </Text>
          {loadingDelegations ? (
            <ActivityIndicator color={theme.primary} style={styles.loader} />
          ) : currentDelegations.length === 0 ? (
            <View style={[styles.emptyState, {backgroundColor: theme.card}]}>
              <EmptyState variant="delegations" size="small" />
            </View>
          ) : (
            currentDelegations.map(del => (
              <DelegationItem
                key={del.delegatee}
                delegation={del}
                theme={theme}
                onPress={() => {
                  setDelegatee(del.delegatee);
                  setDelegateeValid(true);
                }}
              />
            ))
          )}
        </View>
      </KeyboardAwareScreen>

      {/* Confirm Dialog */}
      <ConfirmDialog
        visible={showConfirm}
        title={isRemove ? 'Remove Delegation' : 'Confirm Delegation'}
        message={confirmMessage}
        variant="info"
        confirmLabel={isRemove ? 'Remove' : 'Delegate'}
        confirmIcon="swap-horizontal"
        onConfirm={() => {
          void executeDelegate();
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

interface DelegationItemProps {
  delegation: Delegation;
  theme: ThemeColors;
  onPress: () => void;
}

const DelegationItem: React.FC<DelegationItemProps> = ({delegation, theme, onPress}) => {
  const [spAmount, setSpAmount] = useState('...');

  useEffect(() => {
    const loadSp = async () => {
      try {
        const sp = await vestsToSpAsync(delegation.vesting_shares.replace(' VESTS', ''));
        setSpAmount(parseFloat(sp).toFixed(3));
      } catch {
        setSpAmount('?');
      }
    };
    void loadSp();
  }, [delegation.vesting_shares]);

  return (
    <TouchableOpacity
      style={[styles.delegationItem, {backgroundColor: theme.card}]}
      onPress={onPress}>
      <View style={styles.delegationInfo}>
        <Text variant="label">@{delegation.delegatee}</Text>
        <Text variant="caption" color="textSecondary">
          {spAmount} SP
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={theme.textSecondary} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  infoCard: {
    flexDirection: 'row',
    padding: 16,
    borderRadius: 12,
    gap: 12,
    marginBottom: 16,
  },
  infoContent: {
    flex: 1,
    gap: 4,
  },
  balanceCard: {
    padding: 20,
    borderRadius: 16,
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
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
  },
  maxButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 44,
    justifyContent: 'center' as const,
  },
  delegateButton: {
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
  delegationsSection: {
    marginTop: 16,
  },
  sectionTitle: {
    marginBottom: 12,
  },
  loader: {
    marginVertical: 20,
  },
  emptyState: {
    padding: 24,
    borderRadius: 12,
    alignItems: 'center',
  },
  delegationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
  },
  delegationInfo: {
    flex: 1,
    gap: 2,
  },
});

export default DelegateScreen;
