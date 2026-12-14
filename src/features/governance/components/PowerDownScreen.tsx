/**
 * PowerDownScreen
 *
 * Phase 3 (R13) - Manage Steem Power power down (unstaking).
 *
 * Features:
 * - Pre-decrypted keys cache (no re-decryption per operation)
 * - Start, modify, or cancel power down
 * - Current power down status (weekly payout, weeks remaining, next payout)
 * - SP balance card with delegated/received breakdown
 * - Weekly payout preview
 * - ConfirmDialog instead of Alert.alert
 * - Error beautification via beautifyTransferError
 * - Toast feedback
 * - KeyboardAwareScreen for input handling
 * - Custom Text component
 * - sanitizeAmount for input
 */

import React, {useState, useCallback, useMemo} from 'react';
import {useAsyncEffect} from '@/shared/hooks/useAsyncEffect';
import {useNetwork} from '@/shared/context/NetworkContext';
import {
  View,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Keyboard,
} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useTheme} from '@/shared/context/theme.context';
import Header from '@/shared/components/Header';
import Text from '@/shared/components/Text';
import Toast from '@/shared/components/Toast';
import ConfirmDialog from '@/shared/components/ConfirmDialog';
import KeyboardAwareScreen from '@/shared/components/KeyboardAwareScreen';
import {useAppSelector, useAppDispatch} from '@/shared/hooks/redux';
import {refreshActiveAccount} from '@/features/accounts/store/activeAccount.actions';
import {
  getAccount,
  powerDown,
  vestsToSp,
  spToVestsAsync,
  getChainParams,
} from '@/utils/steemLibs.utils';
import {
  sanitizeAmount,
  beautifyTransferError,
  validateAmount,
  subtractSteemPowerReserve,
} from '@/utils/transfer.utils';
import {hasDecryptedKey, executeWithKey} from '@/services/crypto/mk.utils';
import {formatBalance} from '@/utils/format.utils';
import {Logger} from '@/services/logging';

const POWER_DOWN_WEEKS = 4; // HF23 default, overridden by getChainParams()

const PowerDownScreen: React.FC = () => {
  const {theme} = useTheme();
  const dispatch = useAppDispatch();
  const {isConnected} = useNetwork();

  const activeAccount = useAppSelector(state => state.activeAccount);

  // Account data
  const [vestingShares, setVestingShares] = useState('0.000000');
  const [delegatedVests, setDelegatedVests] = useState('0.000000');
  const [, setReceivedVests] = useState('0.000000');
  const [withdrawingVests, setWithdrawingVests] = useState('0.000000');
  const [toWithdrawVests, setToWithdrawVests] = useState('0');
  const [withdrawnVests, setWithdrawnVests] = useState('0');
  const [nextWithdrawTime, setNextWithdrawTime] = useState<Date | null>(null);

  // Computed SP values (from async calculation)
  const [totalSP, setTotalSP] = useState('0.000');
  const [delegatedSP, setDelegatedSP] = useState('0.000');
  const [receivedSP, setReceivedSP] = useState('0.000');
  const [weeklyWithdrawSP, setWeeklyWithdrawSP] = useState('0.000');

  // Chain parameters
  const [powerDownWeeks, setPowerDownWeeks] = useState(POWER_DOWN_WEEKS);

  // Form state
  const [amount, setAmount] = useState('');

  // UI state
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [toast, setToast] = useState<{
    visible: boolean;
    message: string;
    type: 'success' | 'error' | 'warning';
  }>({visible: false, message: '', type: 'success'});

  // Fetch chain parameters (runs once)
  useAsyncEffect(async signal => {
    try {
      const params = await getChainParams();
      if (!signal.aborted && params.powerDownWeeks) {
        setPowerDownWeeks(params.powerDownWeeks);
      }
    } catch (err: unknown) {
      if (!signal.aborted && __DEV__) {
        Logger.error(
          '[PowerDown] Failed to fetch chain params',
          err instanceof Error ? err.message : 'Unknown error',
        );
      }
    }
  }, []);

  // Load account data — uses Redux data first (instant), falls back to RPC
  const loadData = useCallback(async () => {
    try {
      const accountName = activeAccount?.name;
      if (!accountName) {
        return;
      }

      // Always fetch fresh from RPC to ensure we see the latest state
      // (Redux cache may be stale after operations like cancel power down)
      const data = await getAccount(accountName);
      if (!data) {
        return;
      }

      const vesting = data.vesting_shares?.split(' ')[0] ?? '0.000000';
      const delegated = data.delegated_vesting_shares?.split(' ')[0] ?? '0.000000';
      const received = data.received_vesting_shares?.split(' ')[0] ?? '0.000000';
      const withdrawVests = data.vesting_withdraw_rate?.split(' ')[0] ?? '0.000000';

      setVestingShares(vesting);
      setDelegatedVests(delegated);
      setReceivedVests(received);
      setWithdrawingVests(withdrawVests);

      // Store raw to_withdraw and withdrawn for weeks calculation
      setToWithdrawVests(String(data.to_withdraw || '0'));
      setWithdrawnVests(String(data.withdrawn || '0'));

      // Convert VESTS to SP synchronously — globalProps cached from WalletScreen
      setTotalSP(vestsToSp(vesting));
      setDelegatedSP(vestsToSp(delegated));
      setReceivedSP(vestsToSp(received));
      setWeeklyWithdrawSP(vestsToSp(withdrawVests));

      if (parseFloat(withdrawVests) > 0 && data.next_vesting_withdrawal) {
        const nextIso = data.next_vesting_withdrawal.endsWith('Z')
          ? data.next_vesting_withdrawal
          : `${data.next_vesting_withdrawal}Z`;
        const nextWithdraw = new Date(nextIso);
        const maxDate = new Date();
        maxDate.setFullYear(maxDate.getFullYear() + 10);
        if (!isNaN(nextWithdraw.getTime()) && nextWithdraw < maxDate) {
          setNextWithdrawTime(nextWithdraw);
        } else {
          setNextWithdrawTime(null);
        }
      } else {
        setNextWithdrawTime(null);
      }
    } catch {
      setToast({
        visible: true,
        message: 'Failed to load account data. Pull to refresh.',
        type: 'error',
      });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [activeAccount?.name]);

  useAsyncEffect(
    async _signal => {
      await loadData();
    },
    [loadData],
  );

  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    void loadData();
  }, [loadData]);

  // Available SP = raw (vestingShares - delegatedVests) converted via vestsToSp
  const availableSP = useMemo(() => {
    const rawAvailableVests = Math.max(
      0,
      (parseFloat(vestingShares) || 0) - (parseFloat(delegatedVests) || 0),
    );
    return subtractSteemPowerReserve(vestsToSp(rawAvailableVests.toFixed(6)));
  }, [vestingShares, delegatedVests]);

  // Is power down active
  const isPoweringDown = useMemo(() => {
    return parseFloat(withdrawingVests) > 0 && nextWithdrawTime !== null;
  }, [withdrawingVests, nextWithdrawTime]);

  // Estimate weeks remaining
  const weeksRemaining = useMemo(() => {
    if (!isPoweringDown) {
      return 0;
    }
    const withdrawRate = parseFloat(withdrawingVests);
    if (withdrawRate === 0) {
      return 0;
    }
    // Use to_withdraw - withdrawn (in micro-VESTS) to get remaining amount
    const toWithdraw = parseFloat(toWithdrawVests) / 1000000;
    const withdrawn = parseFloat(withdrawnVests) / 1000000;
    const remaining = (toWithdraw - withdrawn) / withdrawRate;
    return Math.max(0, Math.ceil(remaining));
  }, [isPoweringDown, withdrawingVests, toWithdrawVests, withdrawnVests]);

  // Time until next withdrawal
  const getTimeUntilNext = useCallback(() => {
    if (!nextWithdrawTime) {
      return '';
    }
    const now = new Date();
    const diff = nextWithdrawTime.getTime() - now.getTime();

    if (diff <= 0) {
      return 'Any moment now';
    }

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

    if (days > 0) {
      return `${String(days)}d ${String(hours)}h`;
    }
    if (hours <= 0) {
      return '<1h';
    }
    return `${String(hours)}h`;
  }, [nextWithdrawTime]);

  // Set max amount
  const handleSetMax = useCallback(() => {
    setAmount(availableSP.toFixed(3));
  }, [availableSP]);

  // Amount change with sanitization
  const handleAmountChange = useCallback((text: string) => {
    setAmount(sanitizeAmount(text));
  }, []);

  // Calculate weekly payout
  const weeklyPayout = useMemo(() => {
    const amountNum = parseFloat(amount) || 0;
    return amountNum / powerDownWeeks;
  }, [amount, powerDownWeeks]);

  // --------------------------------------------------
  // Validation & Confirm Power Down
  // --------------------------------------------------

  const handlePressPowerDown = useCallback(() => {
    Keyboard.dismiss();
    if (isStarting || isCancelling) {
      return;
    }

    const amountError = validateAmount(amount, availableSP);
    if (amountError) {
      setToast({visible: true, message: amountError, type: 'error'});
      return;
    }

    if (!hasDecryptedKey(activeAccount?.name || '', 'active')) {
      setToast({
        visible: true,
        message: 'Active key required for power down.',
        type: 'error',
      });
      return;
    }

    setShowConfirm(true);
  }, [amount, availableSP, activeAccount?.name, isStarting, isCancelling]);

  // Confirm message for the dialog
  const confirmMessage = useMemo(() => {
    const amountNum = parseFloat(amount) || 0;
    const action = isPoweringDown ? 'Modify' : 'Start';
    return `${action} power down of ${amountNum.toFixed(3)} SP?\n\nYou will receive ~${weeklyPayout.toFixed(3)} STEEM per week for ${String(powerDownWeeks)} weeks.`;
  }, [amount, isPoweringDown, weeklyPayout, powerDownWeeks]);

  // Execute power down
  const executePowerDown = useCallback(async () => {
    setShowConfirm(false);
    setIsStarting(true);

    try {
      const accountName = activeAccount?.name || '';
      if (!hasDecryptedKey(accountName, 'active')) {
        setToast({visible: true, message: 'Active key not found.', type: 'error'});
        return;
      }

      const amountNum = parseFloat(amount);
      const vestsAmount = await spToVestsAsync(amountNum.toString());
      const vestsStr = parseFloat(vestsAmount).toFixed(6) + ' VESTS';

      await executeWithKey(accountName, 'active', async activeKey => {
        await powerDown(activeKey, accountName, vestsStr);
      });

      const action = isPoweringDown ? 'modified' : 'started';
      setToast({
        visible: true,
        message: 'Power down ' + action + '! ~' + weeklyPayout.toFixed(3) + ' STEEM weekly.',
        type: 'success',
      });
      setAmount('');
      await dispatch(refreshActiveAccount());
      await loadData();
    } catch (error: unknown) {
      setToast({
        visible: true,
        message: beautifyTransferError(error),
        type: 'error',
      });
    } finally {
      setIsStarting(false);
    }
  }, [activeAccount?.name, amount, isPoweringDown, weeklyPayout, loadData, dispatch]);

  // --------------------------------------------------
  // Cancel Power Down
  // --------------------------------------------------

  const handlePressCancelPowerDown = useCallback(() => {
    if (isStarting || isCancelling) {
      return;
    }

    if (!hasDecryptedKey(activeAccount?.name || '', 'active')) {
      setToast({
        visible: true,
        message: 'Active key required to cancel power down.',
        type: 'error',
      });
      return;
    }
    setShowCancelConfirm(true);
  }, [activeAccount?.name, isStarting, isCancelling]);

  const executeCancelPowerDown = useCallback(async () => {
    setShowCancelConfirm(false);
    setIsCancelling(true);

    try {
      const accountName = activeAccount?.name || '';
      if (!hasDecryptedKey(accountName, 'active')) {
        setToast({visible: true, message: 'Active key not found.', type: 'error'});
        return;
      }

      await executeWithKey(accountName, 'active', async activeKey => {
        await powerDown(activeKey, accountName, '0.000000 VESTS');
      });

      setToast({
        visible: true,
        message: 'Power down cancelled. Your SP remains staked.',
        type: 'success',
      });
      await dispatch(refreshActiveAccount());
      await loadData();
    } catch (error: unknown) {
      setToast({
        visible: true,
        message: beautifyTransferError(error),
        type: 'error',
      });
    } finally {
      setIsCancelling(false);
    }
  }, [activeAccount?.name, loadData, dispatch]);

  // --------------------------------------------------
  // Loading state
  // --------------------------------------------------

  if (isLoading) {
    return (
      <View style={[styles.container, {backgroundColor: theme.background}]}>
        <Header title="Power Down" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text variant="body" style={{color: theme.textSecondary, marginTop: 12}}>
            Loading power down data...
          </Text>
        </View>
      </View>
    );
  }

  // --------------------------------------------------
  // Render
  // --------------------------------------------------

  return (
    <View style={[styles.container, {backgroundColor: theme.background}]}>
      <KeyboardAwareScreen
        backgroundColor={theme.background}
        header={<Header title="Power Down" includeSafeArea={false} />}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }>
        {/* Info Card */}
        <View style={[styles.infoCard, {backgroundColor: theme.card}]}>
          <Ionicons name="information-circle-outline" size={24} color={theme.primary} />
          <Text variant="bodySmall" style={[styles.infoText, {color: theme.textSecondary}]}>
            Power down converts your Steem Power (SP) back to liquid STEEM over {powerDownWeeks}{' '}
            weeks. You will receive 1/{powerDownWeeks}th of your powered down SP each week.
          </Text>
        </View>

        {/* SP Balance Card */}
        <View style={[styles.balanceCard, {backgroundColor: theme.card}]}>
          <Text variant="labelSmall" style={[styles.balanceLabel, {color: theme.textSecondary}]}>
            YOUR STEEM POWER
          </Text>
          <View style={styles.balanceRow}>
            <Text
              variant="h1"
              style={[styles.balanceAmount, {color: theme.text}]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.5}>
              {formatBalance(totalSP)}
            </Text>
            <Text variant="h4" style={[styles.balanceCurrency, {color: theme.purple}]}>
              SP
            </Text>
          </View>
          <View style={styles.balanceDetails}>
            {parseFloat(delegatedSP) > 0 && (
              <View style={styles.detailRow}>
                <Ionicons name="arrow-forward-outline" size={14} color={theme.textSecondary} />
                <Text variant="bodySmall" style={{color: theme.textSecondary}}>
                  {formatBalance(delegatedSP)} SP delegated out
                </Text>
              </View>
            )}
            {parseFloat(receivedSP) > 0 && (
              <View style={styles.detailRow}>
                <Ionicons name="arrow-back-outline" size={14} color={theme.textSecondary} />
                <Text variant="bodySmall" style={{color: theme.textSecondary}}>
                  {formatBalance(receivedSP)} SP received
                </Text>
              </View>
            )}
            <View style={styles.detailRow}>
              <Ionicons name="lock-open-outline" size={14} color={theme.primary} />
              <Text variant="bodySmall" style={{color: theme.primary}}>
                {availableSP.toFixed(3)} SP available to power down
              </Text>
            </View>
          </View>
        </View>

        {/* Current Power Down Status */}
        {isPoweringDown && (
          <View
            style={[
              styles.statusCard,
              {backgroundColor: theme.warning + '15', borderColor: theme.warning},
            ]}>
            <View style={styles.statusHeader}>
              <Ionicons name="trending-down" size={24} color={theme.warning} />
              <Text variant="h4" style={{color: theme.warning}}>
                Power Down Active
              </Text>
            </View>
            <View style={styles.statusDetails}>
              <View style={styles.statusRow}>
                <Text variant="bodySmall" style={{color: theme.textSecondary}}>
                  Weekly payout:
                </Text>
                <Text variant="label" style={[styles.rowValue, {color: theme.text}]}>
                  ~{formatBalance(weeklyWithdrawSP)} STEEM
                </Text>
              </View>
              <View style={styles.statusRow}>
                <Text variant="bodySmall" style={{color: theme.textSecondary}}>
                  Weeks remaining:
                </Text>
                <Text variant="label" style={[styles.rowValue, {color: theme.text}]}>
                  ~{weeksRemaining}
                </Text>
              </View>
              <View style={styles.statusRow}>
                <Text variant="bodySmall" style={{color: theme.textSecondary}}>
                  Next payout:
                </Text>
                <Text variant="label" style={[styles.rowValue, {color: theme.text}]}>
                  {getTimeUntilNext()}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
              accessibilityRole="button"
              style={[styles.cancelButton, {backgroundColor: theme.error + '20'}]}
              onPress={handlePressCancelPowerDown}
              disabled={isCancelling || isStarting || !isConnected}>
              {isCancelling ? (
                <ActivityIndicator size="small" color={theme.error} />
              ) : (
                <>
                  <Ionicons name="stop-circle" size={20} color={theme.error} />
                  <Text variant="label" style={{color: theme.error}}>
                    Cancel Power Down
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* Power Down Form */}
        <View style={[styles.formCard, {backgroundColor: theme.card}]}>
          <Text variant="h4" style={[styles.formTitle, {color: theme.text}]}>
            {isPoweringDown ? 'Modify Power Down' : 'Start Power Down'}
          </Text>

          {/* Amount Input */}
          <View style={styles.inputGroup}>
            <View style={styles.inputLabelRow}>
              <Text variant="labelSmall" style={{color: theme.textSecondary}}>
                Amount (SP)
              </Text>
              <Text variant="bodySmall" style={[styles.rowValue, {color: theme.textSecondary}]}>
                Available: {availableSP.toFixed(3)} SP
              </Text>
            </View>
            <View
              style={[
                styles.inputRow,
                {backgroundColor: theme.background, borderColor: theme.border},
              ]}>
              <TextInput
                style={[styles.input, {color: theme.text}]}
                value={amount}
                onChangeText={handleAmountChange}
                placeholder="0.000"
                placeholderTextColor={theme.textSecondary}
                keyboardType="decimal-pad"
                returnKeyType="done"
                onSubmitEditing={handlePressPowerDown}
                editable={isConnected}
              />
              <TouchableOpacity
                hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                accessibilityRole="button"
                style={[styles.maxButton, {backgroundColor: theme.primary + '20'}]}
                onPress={handleSetMax}
                disabled={!isConnected}>
                <Text variant="labelSmall" style={{color: theme.primary}}>
                  MAX
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Preview */}
          {parseFloat(amount) > 0 && (
            <View style={[styles.previewBox, {backgroundColor: theme.background}]}>
              <Text
                variant="labelSmall"
                style={[styles.previewTitle, {color: theme.textSecondary}]}>
                Power Down Preview
              </Text>
              <View style={styles.previewRow}>
                <Text variant="bodySmall" style={{color: theme.textSecondary}}>
                  Total:
                </Text>
                <Text variant="label" style={[styles.rowValue, {color: theme.text}]}>
                  {parseFloat(amount).toFixed(3)} SP
                </Text>
              </View>
              <View style={styles.previewRow}>
                <Text variant="bodySmall" style={{color: theme.textSecondary}}>
                  Weekly payout:
                </Text>
                <Text variant="label" style={[styles.rowValue, {color: theme.primary}]}>
                  ~{weeklyPayout.toFixed(3)} STEEM
                </Text>
              </View>
              <View style={styles.previewRow}>
                <Text variant="bodySmall" style={{color: theme.textSecondary}}>
                  Duration:
                </Text>
                <Text variant="label" style={[styles.rowValue, {color: theme.text}]}>
                  {powerDownWeeks} weeks
                </Text>
              </View>
            </View>
          )}

          {/* Action Button */}
          <TouchableOpacity
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
            accessibilityRole="button"
            style={[
              styles.actionButton,
              {backgroundColor: amount && isConnected ? theme.primary : theme.primary + '50'},
            ]}
            onPress={handlePressPowerDown}
            disabled={!amount || isStarting || isCancelling || !isConnected}>
            {isStarting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="trending-down" size={20} color="#fff" />
                <Text style={styles.actionButtonText}>
                  {isPoweringDown ? 'Modify' : 'Start'} Power Down
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAwareScreen>

      {/* Start/Modify Confirm Dialog */}
      <ConfirmDialog
        visible={showConfirm}
        title={isPoweringDown ? 'Modify Power Down' : 'Start Power Down'}
        message={confirmMessage}
        variant="warning"
        confirmLabel={isPoweringDown ? 'Modify' : 'Start'}
        confirmIcon="trending-down"
        onConfirm={() => {
          void executePowerDown();
        }}
        onCancel={() => {
          setShowConfirm(false);
        }}
        loading={isStarting}
      />

      {/* Cancel Confirm Dialog */}
      <ConfirmDialog
        visible={showCancelConfirm}
        title="Cancel Power Down"
        message="Stop your current power down? Your SP will remain staked."
        variant="danger"
        confirmLabel="Cancel Power Down"
        confirmIcon="close-circle"
        onConfirm={() => {
          void executeCancelPowerDown();
        }}
        onCancel={() => {
          setShowCancelConfirm(false);
        }}
        loading={isCancelling}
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
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: 16,
  },
  infoCard: {
    flexDirection: 'row',
    padding: 16,
    borderRadius: 12,
    gap: 12,
    marginBottom: 16,
  },
  infoText: {
    flex: 1,
    lineHeight: 20,
  },
  balanceCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  balanceLabel: {
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  balanceAmount: {
    letterSpacing: -0.5,
    flex: 1,
  },
  balanceCurrency: {},
  balanceDetails: {
    marginTop: 12,
    gap: 6,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusCard: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  statusDetails: {
    gap: 8,
    marginBottom: 16,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  cancelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  formCard: {
    padding: 16,
    borderRadius: 12,
  },
  formTitle: {
    marginBottom: 16,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  input: {
    flex: 1,
    height: 48,
    fontSize: 16,
    fontFamily: 'Inter-Regular',
  },
  maxButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  previewBox: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  previewTitle: {
    marginBottom: 8,
  },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  rowValue: {
    flex: 1,
    textAlign: 'right',
    marginLeft: 8,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 8,
    gap: 8,
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
  },
});

export default PowerDownScreen;
