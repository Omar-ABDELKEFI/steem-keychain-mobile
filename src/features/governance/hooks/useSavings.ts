import {useState, useCallback, useMemo, useEffect, useRef} from 'react';
import {Keyboard} from 'react-native';
import {useAppSelector, useAppDispatch} from '@/shared/hooks/redux';
import useActiveKey from '@/features/auth/hooks/useActiveKey';
import {
  refreshActiveAccount,
  adjustActiveAccountBalances,
} from '@/features/accounts/store/activeAccount.actions';
import {isFeatureEnabled} from '@/config/featureFlags.config';
import {FeatureFlags} from '@/config/featureFlags.config';
import {Logger} from '@/services/logging/Logger';
import {useNetwork} from '@/shared/context/NetworkContext';
import {
  getSavingsWithdrawFrom,
  getDynamicGlobalProperties,
  transferToSavings,
  transferFromSavings,
  cancelTransferFromSavings,
} from '@/utils/steemLibs.utils';
import {beautifyTransferError, sanitizeAmount} from '@/utils/transfer.utils';
import {SavingsWithdrawal} from '@/shared/types/steem.types';

let lastSavingsRequestId = 0;

export const useSavings = () => {
  const {isConnected} = useNetwork();
  const dispatch = useAppDispatch();
  const activeAccount = useAppSelector(state => state.activeAccount?.account);
  const {withActiveKey} = useActiveKey();

  const [activeTab, setActiveTab] = useState<'deposit' | 'withdraw'>('deposit');
  const [amount, setAmountState] = useState('');
  const setAmount = useCallback((val: string) => {
    setAmountState(sanitizeAmount(val));
  }, []);
  const [currency, setCurrency] = useState<'STEEM' | 'SBD'>('STEEM');
  const [memo, setMemo] = useState('');

  const [withdrawals, setWithdrawals] = useState<SavingsWithdrawal[]>([]);
  const [apr, setApr] = useState<string>('0.00');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [cancellingRequestId, setCancellingRequestId] = useState<number | null>(null);

  const [toast, setToast] = useState<{
    visible: boolean;
    message: string;
    type: 'success' | 'error' | 'warning' | 'info';
  }>({visible: false, message: '', type: 'success'});

  const [confirmDialog, setConfirmDialog] = useState<{
    visible: boolean;
    title: string;
    message: string;
    variant: 'danger' | 'warning' | 'info';
    confirmLabel: string;
  }>({
    visible: false,
    title: '',
    message: '',
    variant: 'warning',
    confirmLabel: 'Confirm',
  });

  const pendingConfirmAction = useRef<(() => Promise<void>) | null>(null);
  const loadSequenceRef = useRef(0);
  const activeAccountNameRef = useRef<string | undefined>(activeAccount?.name);
  activeAccountNameRef.current = activeAccount?.name;

  const steemBalance = activeAccount?.balance ? activeAccount.balance.split(' ')[0] : '0.000';
  const sbdBalance = activeAccount?.sbd_balance ? activeAccount.sbd_balance.split(' ')[0] : '0.000';
  const steemSavings = activeAccount?.savings_balance
    ? activeAccount.savings_balance.split(' ')[0]
    : '0.000';
  const sbdSavings = activeAccount?.savings_sbd_balance
    ? activeAccount.savings_sbd_balance.split(' ')[0]
    : '0.000';

  const loadData = useCallback(async () => {
    const targetAccountName = activeAccount?.name;
    if (!targetAccountName) {
      return;
    }
    const seq = ++loadSequenceRef.current;
    try {
      const [withdrawList, globals] = await Promise.all([
        getSavingsWithdrawFrom(targetAccountName),
        getDynamicGlobalProperties(),
      ]);
      if (seq !== loadSequenceRef.current || activeAccountNameRef.current !== targetAccountName) {
        return;
      }
      setWithdrawals(withdrawList || []);
      if (globals && typeof globals.sbd_interest_rate === 'number') {
        setApr((globals.sbd_interest_rate / 100).toFixed(2));
      }
    } catch (error) {
      if (__DEV__) {
        Logger.error('Failed to load savings data', error);
      }
    }
  }, [activeAccount?.name]);

  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    void dispatch(refreshActiveAccount());
    void loadData().finally(() => {
      setIsRefreshing(false);
    });
  }, [loadData, dispatch]);

  const activeAccountName = activeAccount?.name;

  useEffect(() => {
    ++loadSequenceRef.current;
    setWithdrawals([]);
    if (activeAccountName) {
      // Fetch fresh balances once when opening or switching accounts.
      void dispatch(refreshActiveAccount());
    }
    void loadData();
  }, [activeAccountName, dispatch, loadData]);

  useEffect(() => {
    return () => {
      pendingConfirmAction.current = null;
    };
  }, []);

  useEffect(() => {
    if (!isFeatureEnabled(FeatureFlags.SAVINGS_WITHDRAWAL) && activeTab === 'withdraw') {
      setActiveTab('deposit');
    }
  }, [activeTab]);

  const availableBalance = useMemo(() => {
    if (activeTab === 'deposit') {
      return currency === 'STEEM' ? steemBalance : sbdBalance;
    } else {
      return currency === 'STEEM' ? steemSavings : sbdSavings;
    }
  }, [activeTab, currency, steemBalance, sbdBalance, steemSavings, sbdSavings]);

  const handleSetMax = useCallback(() => {
    setAmountState(sanitizeAmount(availableBalance));
  }, [availableBalance]);

  const executeConfirmAction = useCallback(() => {
    setConfirmDialog(prev => ({...prev, visible: false}));
    if (pendingConfirmAction.current) {
      void pendingConfirmAction.current();
      pendingConfirmAction.current = null;
    }
  }, []);

  const cancelConfirmAction = useCallback(() => {
    setConfirmDialog(prev => ({...prev, visible: false}));
    pendingConfirmAction.current = null;
  }, []);

  const handleDeposit = useCallback(() => {
    if (!activeAccount?.name || !amount || isProcessing) {
      return;
    }

    if (!isConnected) {
      setToast({visible: true, message: 'No internet connection.', type: 'error'});
      return;
    }

    Keyboard.dismiss();
    const numAmount = parseFloat(amount);
    const available = parseFloat(availableBalance);

    if (isNaN(numAmount) || numAmount <= 0) {
      setToast({visible: true, message: 'Please enter a valid amount.', type: 'error'});
      return;
    }
    if (numAmount > available) {
      setToast({visible: true, message: `You don't have enough ${currency}.`, type: 'error'});
      return;
    }

    pendingConfirmAction.current = async () => {
      const submittedAccount = activeAccount.name;
      setIsProcessing(true);
      try {
        const amountStr = `${numAmount.toFixed(3)} ${currency}`;
        await withActiveKey(async (activeKey: string) => {
          await transferToSavings(activeKey, submittedAccount, submittedAccount, amountStr, memo);
        });

        setToast({
          visible: true,
          message: `${numAmount.toFixed(3)} ${currency} deposited to savings.`,
          type: 'success',
        });
        if (activeAccountNameRef.current === submittedAccount) {
          setAmountState('');
          setMemo('');
        }
        // Apply optimistic deltas to the latest Redux account state so concurrent
        // refreshes or unrelated currencies are preserved.
        const balanceField = currency === 'STEEM' ? 'balance' : 'sbd_balance';
        const savingsField = currency === 'STEEM' ? 'savings_balance' : 'savings_sbd_balance';
        dispatch(
          adjustActiveAccountBalances(submittedAccount, [
            {field: balanceField, delta: -numAmount, symbol: currency},
            {field: savingsField, delta: numAmount, symbol: currency},
          ]),
        );
      } catch (error) {
        if (__DEV__) {
          Logger.error('Deposit failed', error);
        }
        setToast({visible: true, message: beautifyTransferError(error), type: 'error'});
      } finally {
        setIsProcessing(false);
      }
    };

    setConfirmDialog({
      visible: true,
      title: 'Confirm Deposit',
      message: `Deposit ${numAmount.toFixed(3)} ${currency} to your savings?`,
      variant: 'warning',
      confirmLabel: 'Deposit',
    });
  }, [
    activeAccount,
    withActiveKey,
    amount,
    currency,
    memo,
    availableBalance,
    isConnected,
    dispatch,
    isProcessing,
  ]);

  const handleWithdraw = useCallback(() => {
    if (!activeAccount?.name || !amount || isProcessing) {
      return;
    }

    if (!isConnected) {
      setToast({visible: true, message: 'No internet connection.', type: 'error'});
      return;
    }

    Keyboard.dismiss();
    const numAmount = parseFloat(amount);
    const available = parseFloat(availableBalance);

    if (isNaN(numAmount) || numAmount <= 0) {
      setToast({visible: true, message: 'Please enter a valid amount.', type: 'error'});
      return;
    }
    if (numAmount > available) {
      setToast({visible: true, message: `You don't have enough ${currency}.`, type: 'error'});
      return;
    }

    pendingConfirmAction.current = async () => {
      const submittedAccount = activeAccount.name;
      setIsProcessing(true);
      try {
        const amountStr = `${numAmount.toFixed(3)} ${currency}`;
        let requestId = Date.now() >>> 0;
        const existingIds = new Set(withdrawals.map(w => w.request_id));
        while (requestId <= lastSavingsRequestId || existingIds.has(requestId)) {
          requestId = (requestId + 1) >>> 0;
        }
        lastSavingsRequestId = requestId;
        await withActiveKey(async (activeKey: string) => {
          await transferFromSavings(
            activeKey,
            submittedAccount,
            submittedAccount,
            amountStr,
            requestId,
            memo,
          );
        });

        setToast({
          visible: true,
          message: `${numAmount.toFixed(3)} ${currency} withdrawal initiated (takes 3 days).`,
          type: 'success',
        });
        const optimisticWithdrawal: SavingsWithdrawal = {
          id: requestId,
          from: submittedAccount,
          to: submittedAccount,
          memo,
          request_id: requestId,
          amount: amountStr,
          complete: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 19),
        };
        if (activeAccountNameRef.current === submittedAccount) {
          setAmountState('');
          setMemo('');
          ++loadSequenceRef.current;
          setWithdrawals(prev => [...prev, optimisticWithdrawal]);
        }
        const savingsField = currency === 'STEEM' ? 'savings_balance' : 'savings_sbd_balance';
        dispatch(
          adjustActiveAccountBalances(submittedAccount, [
            {field: savingsField, delta: -numAmount, symbol: currency},
          ]),
        );
      } catch (error) {
        if (__DEV__) {
          Logger.error('Withdraw failed', error);
        }
        setToast({visible: true, message: beautifyTransferError(error), type: 'error'});
      } finally {
        setIsProcessing(false);
      }
    };

    setConfirmDialog({
      visible: true,
      title: 'Confirm Withdraw',
      message: `Withdraw ${numAmount.toFixed(3)} ${currency} from your savings? It will take 3 days to complete.`,
      variant: 'warning',
      confirmLabel: 'Withdraw',
    });
  }, [
    activeAccount,
    withActiveKey,
    amount,
    currency,
    memo,
    availableBalance,
    isConnected,
    dispatch,
    isProcessing,
    withdrawals,
  ]);

  const handleCancelWithdraw = useCallback(
    (requestId: number) => {
      if (!activeAccount?.name || isProcessing || cancellingRequestId !== null) {
        return;
      }

      if (!isConnected) {
        setToast({visible: true, message: 'No internet connection.', type: 'error'});
        return;
      }

      pendingConfirmAction.current = async () => {
        const submittedAccount = activeAccount.name;
        setIsProcessing(true);
        setCancellingRequestId(requestId);
        const cancelled = withdrawals.find(w => w.request_id === requestId);
        try {
          await withActiveKey(async (activeKey: string) => {
            await cancelTransferFromSavings(activeKey, submittedAccount, requestId);
          });

          setToast({visible: true, message: 'Withdrawal cancelled successfully.', type: 'success'});
          if (activeAccountNameRef.current === submittedAccount) {
            ++loadSequenceRef.current;
            setWithdrawals(prev => prev.filter(w => w.request_id !== requestId));
          }
          if (cancelled) {
            const [rawAmount, rawCurrency] = cancelled.amount.split(' ');
            const refundAmount = parseFloat(rawAmount);
            if (
              !isNaN(refundAmount) &&
              refundAmount > 0 &&
              (rawCurrency === 'STEEM' || rawCurrency === 'SBD')
            ) {
              const savingsField =
                rawCurrency === 'STEEM' ? 'savings_balance' : 'savings_sbd_balance';
              dispatch(
                adjustActiveAccountBalances(submittedAccount, [
                  {field: savingsField, delta: refundAmount, symbol: rawCurrency},
                ]),
              );
            }
          }
        } catch (error) {
          if (__DEV__) {
            Logger.error('Cancel withdraw failed', error);
          }
          setToast({visible: true, message: beautifyTransferError(error), type: 'error'});
        } finally {
          setIsProcessing(false);
          setCancellingRequestId(null);
        }
      };

      setConfirmDialog({
        visible: true,
        title: 'Cancel Withdraw',
        message: 'Are you sure you want to cancel this withdrawal?',
        variant: 'danger',
        confirmLabel: 'Cancel Withdraw',
      });
    },
    [
      activeAccount,
      withActiveKey,
      isConnected,
      isProcessing,
      cancellingRequestId,
      withdrawals,
      dispatch,
    ],
  );

  return {
    activeTab,
    setActiveTab,
    amount,
    setAmount,
    currency,
    setCurrency,
    memo,
    setMemo,
    withdrawals,
    apr,
    isRefreshing,
    isProcessing,
    cancellingRequestId,
    toast,
    setToast,
    confirmDialog,
    setConfirmDialog,
    steemBalance,
    sbdBalance,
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
  };
};
