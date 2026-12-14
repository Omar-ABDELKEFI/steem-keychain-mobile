import React, {useCallback, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import KeyboardAwareScreen from '@/shared/components/KeyboardAwareScreen';
import {Ionicons} from '@expo/vector-icons';
import {useTheme} from '@/shared/context/theme.context';
import Header from '@/shared/components/Header';
import {formatBalance} from '@/utils/format.utils';
import {FeatureFlags, isFeatureEnabled} from '@/config/featureFlags.config';
import ConfirmDialog from '@/shared/components/ConfirmDialog';
import Toast from '@/shared/components/Toast';
import {useSavings} from '../hooks/useSavings';

const SAVINGS_WITHDRAW_DAYS = 3;

const SavingsScreen: React.FC = () => {
  const {theme} = useTheme();

  const {
    activeTab,
    setActiveTab,
    amount,
    setAmount,
    currency,
    setCurrency,
    memo,
    setMemo,
    withdrawals,
    isRefreshing,
    isProcessing,
    cancellingRequestId,
    toast,
    setToast,
    confirmDialog,
    steemSavings,
    sbdSavings,
    availableBalance,
    handleRefresh,
    handleSetMax,
    handleDeposit,
    handleWithdraw,
    handleCancelWithdraw,
    executeConfirmAction,
    cancelConfirmAction,
  } = useSavings();

  const amountRef = useRef<TextInput>(null);
  const recipientRef = useRef<TextInput>(null);
  const memoRef = useRef<TextInput>(null);

  // Format time remaining
  const getTimeRemaining = useCallback((completeDate: string) => {
    const iso = completeDate.endsWith('Z') ? completeDate : `${completeDate}Z`;
    const complete = new Date(iso);
    const now = new Date();
    const diff = complete.getTime() - now.getTime();

    if (isNaN(diff) || diff <= 0) {
      return 'Ready';
    }

    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);
    const remainingHours = hours % 24;

    if (days > 0) {
      return `${String(days)}d ${String(remainingHours)}h`;
    }
    if (hours <= 0) {
      return '<1h';
    }
    return `${String(hours)}h`;
  }, []);

  // Header component
  const headerComponent = <Header title="Savings" includeSafeArea={false} />;

  return (
    <>
      <KeyboardAwareScreen
        backgroundColor={theme.background}
        header={headerComponent}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }>
        {/* Savings Balances */}
        <View style={[styles.balanceCard, {backgroundColor: theme.card}]}>
          <Text style={[styles.balanceLabel, {color: theme.textSecondary}]}>Savings Balance</Text>
          <View style={styles.balanceRow}>
            <View style={styles.balanceItem}>
              <Text
                style={[styles.balanceAmount, {color: theme.text}]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.6}>
                {formatBalance(steemSavings)}
              </Text>
              <Text style={[styles.balanceCurrency, {color: theme.primary}]}>STEEM</Text>
            </View>
            <View style={[styles.balanceDivider, {backgroundColor: theme.border}]} />
            <View style={styles.balanceItem}>
              <Text
                style={[styles.balanceAmount, {color: theme.text}]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.6}>
                {formatBalance(sbdSavings)}
              </Text>
              <Text style={[styles.balanceCurrency, {color: '#FFB800'}]}>SBD</Text>
            </View>
          </View>
        </View>

        {/* Tabs */}
        <View style={[styles.tabs, {backgroundColor: theme.card}]}>
          <TouchableOpacity
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
            accessibilityRole="button"
            style={[styles.tab, activeTab === 'deposit' && {backgroundColor: theme.primary}]}
            onPress={() => {
              setActiveTab('deposit');
            }}>
            <Ionicons
              name="arrow-down-circle-outline"
              size={18}
              color={activeTab === 'deposit' ? '#fff' : theme.textSecondary}
            />
            <Text
              style={[
                styles.tabText,
                {color: activeTab === 'deposit' ? '#fff' : theme.textSecondary},
              ]}>
              Deposit
            </Text>
          </TouchableOpacity>
          {isFeatureEnabled(FeatureFlags.SAVINGS_WITHDRAWAL) && (
            <TouchableOpacity
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
              accessibilityRole="button"
              style={[styles.tab, activeTab === 'withdraw' && {backgroundColor: theme.primary}]}
              onPress={() => {
                setActiveTab('withdraw');
              }}>
              <Ionicons
                name="arrow-up-circle-outline"
                size={18}
                color={activeTab === 'withdraw' ? '#fff' : theme.textSecondary}
              />
              <Text
                style={[
                  styles.tabText,
                  {color: activeTab === 'withdraw' ? '#fff' : theme.textSecondary},
                ]}>
                Withdraw
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Currency Selector */}
        <View style={styles.currencyRow}>
          <TouchableOpacity
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
            accessibilityRole="button"
            style={[
              styles.currencyButton,
              {
                backgroundColor: currency === 'STEEM' ? theme.primary + '20' : theme.card,
                borderColor: currency === 'STEEM' ? theme.primary : theme.border,
              },
            ]}
            onPress={() => {
              setCurrency('STEEM');
            }}>
            <Text
              style={[
                styles.currencyText,
                {color: currency === 'STEEM' ? theme.primary : theme.text},
              ]}>
              STEEM
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
            accessibilityRole="button"
            style={[
              styles.currencyButton,
              {
                backgroundColor: currency === 'SBD' ? '#FFB800' + '20' : theme.card,
                borderColor: currency === 'SBD' ? '#FFB800' : theme.border,
              },
            ]}
            onPress={() => {
              setCurrency('SBD');
            }}>
            <Text
              style={[styles.currencyText, {color: currency === 'SBD' ? '#FFB800' : theme.text}]}>
              SBD
            </Text>
          </TouchableOpacity>
        </View>

        {/* Form */}
        <View style={[styles.formCard, {backgroundColor: theme.card}]}>
          {/* Available Balance */}
          <View style={styles.availableRow}>
            <Text style={[styles.availableLabel, {color: theme.textSecondary}]}>Available:</Text>
            <Text style={[styles.availableAmount, {color: theme.text}]}>
              {formatBalance(availableBalance)} {currency}
            </Text>
          </View>

          {/* Amount Input */}
          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, {color: theme.textSecondary}]}>Amount</Text>
            <View
              style={[
                styles.inputRow,
                {backgroundColor: theme.background, borderColor: theme.border},
              ]}>
              <TextInput
                style={[styles.input, {color: theme.text}]}
                ref={amountRef}
                value={amount}
                onChangeText={setAmount}
                placeholder="0.000"
                placeholderTextColor={theme.textSecondary}
                keyboardType="decimal-pad"
                returnKeyType="next"

                onSubmitEditing={() => {
                  if (activeTab === 'withdraw') {
                    recipientRef.current?.focus();
                  } else {
                    memoRef.current?.focus();
                  }
                }}
              />
              <TouchableOpacity
                hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                accessibilityRole="button"
                style={[styles.maxButton, {backgroundColor: theme.primary + '20'}]}
                onPress={handleSetMax}>
                <Text style={[styles.maxButtonText, {color: theme.primary}]}>MAX</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Memo */}
          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, {color: theme.textSecondary}]}>Memo (optional)</Text>
            <TextInput
              ref={memoRef}
              style={[
                styles.memoInput,
                {
                  color: theme.text,
                  backgroundColor: theme.background,
                  borderColor: theme.border,
                },
              ]}
              value={memo}
              onChangeText={setMemo}
              placeholder="Add a memo..."
              placeholderTextColor={theme.textSecondary}
              multiline
              returnKeyType="done"
            />
          </View>

          {/* Withdraw Warning */}
          {activeTab === 'withdraw' && (
            <View style={[styles.warningBox, {backgroundColor: theme.warning + '15'}]}>
              <Ionicons name="time-outline" size={16} color={theme.warning} />
              <Text style={[styles.warningText, {color: theme.warning}]}>
                Withdrawals take {SAVINGS_WITHDRAW_DAYS} days to complete
              </Text>
            </View>
          )}

          {/* Action Button */}
          <TouchableOpacity
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
            accessibilityRole="button"
            style={[
              styles.actionButton,
              {
                backgroundColor: amount ? theme.primary : theme.primary + '50',
              },
            ]}
            onPress={activeTab === 'deposit' ? handleDeposit : handleWithdraw}
            disabled={!amount || isProcessing}>
            {isProcessing ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons
                  name={activeTab === 'deposit' ? 'arrow-down-circle' : 'arrow-up-circle'}
                  size={20}
                  color="#fff"
                />
                <Text style={styles.actionButtonText}>
                  {activeTab === 'deposit' ? 'Deposit' : 'Withdraw'}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Pending Withdrawals */}
        {withdrawals.length > 0 && (
          <View style={styles.pendingSection}>
            <Text style={[styles.pendingTitle, {color: theme.text}]}>Pending Withdrawals</Text>
            {withdrawals.map(withdrawal => (
              <View
                key={withdrawal.request_id}
                style={[styles.pendingItem, {backgroundColor: theme.card}]}>
                <View style={styles.pendingInfo}>
                  <Text style={[styles.pendingAmount, {color: theme.text}]}>
                    {withdrawal.amount}
                  </Text>
                  <Text style={[styles.pendingTo, {color: theme.textSecondary}]}>
                    to @{withdrawal.to}
                  </Text>
                  <View style={styles.pendingTimeRow}>
                    <Ionicons name="time-outline" size={14} color={theme.textSecondary} />
                    <Text style={[styles.pendingTime, {color: theme.textSecondary}]}>
                      {getTimeRemaining(withdrawal.complete)}
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                  accessibilityRole="button"
                  style={[styles.cancelButton, {backgroundColor: theme.error + '20'}]}
                  onPress={() => {
                    handleCancelWithdraw(withdrawal.request_id);
                  }}
                  disabled={isProcessing || cancellingRequestId !== null}>
                  {cancellingRequestId === withdrawal.request_id ? (
                    <ActivityIndicator size="small" color={theme.error} />
                  ) : (
                    <Ionicons name="close" size={20} color={theme.error} />
                  )}
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {/* Extra padding for keyboard */}
        <View style={{height: 40}} />
      </KeyboardAwareScreen>

      {/* Confirm Dialog */}
      <ConfirmDialog
        visible={confirmDialog.visible}
        title={confirmDialog.title}
        message={confirmDialog.message}
        variant={confirmDialog.variant}
        confirmLabel={confirmDialog.confirmLabel}
        onConfirm={executeConfirmAction}
        onCancel={cancelConfirmAction}
        loading={isProcessing}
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
  balanceCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  balanceLabel: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
    textAlign: 'center',
  },
  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  balanceItem: {
    flex: 1,
    alignItems: 'center',
  },
  balanceAmount: {
    fontSize: 24,
    fontFamily: 'Inter-Bold',
    alignSelf: 'stretch',
    textAlign: 'center',
  },
  balanceCurrency: {
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
    marginTop: 4,
  },
  balanceDivider: {
    width: 1,
    height: 40,
    marginHorizontal: 16,
  },
  tabs: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 12,
    marginBottom: 16,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  tabText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
  },
  currencyRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  currencyButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  currencyText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
  },
  formCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  availableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  availableLabel: {
    fontSize: 13,
    fontFamily: 'Inter-Regular',
  },
  availableAmount: {
    fontSize: 13,
    fontFamily: 'Inter-SemiBold',
    flex: 1,
    textAlign: 'right',
    marginLeft: 8,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  atSymbol: {
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    marginRight: 4,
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
  maxButtonText: {
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
  },
  memoInput: {
    height: 80,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingTop: 12,
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    textAlignVertical: 'top',
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    gap: 8,
    marginBottom: 16,
  },
  warningText: {
    flex: 1,
    fontSize: 12,
    fontFamily: 'Inter-Medium',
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
  pendingSection: {
    marginTop: 8,
  },
  pendingTitle: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    marginBottom: 12,
  },
  pendingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
  },
  pendingInfo: {
    flex: 1,
  },
  pendingAmount: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
  },
  pendingTo: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    marginTop: 2,
  },
  pendingTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 4,
  },
  pendingTime: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
  },
  cancelButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
});

export default SavingsScreen;
