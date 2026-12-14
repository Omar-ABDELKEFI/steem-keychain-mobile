/**
 * Wallet Screen
 *
 * Main wallet view showing account balance and quick actions.
 * Optimized with enhanced text contrast and consistent styling.
 */

import React, {useEffect, useState, useCallback, useMemo, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  Alert,
} from 'react-native';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import {
  useNavigation,
  DrawerActions,
  useFocusEffect,
  NavigationProp,
} from '@react-navigation/native';
import {Ionicons} from '@expo/vector-icons';
import {useTheme, ThemeColors} from '@/shared/context/theme.context';
import {useAppSelector, useAppDispatch} from '@/shared/hooks/redux';
import {loadGlobalProperties, loadPrices} from '@/store/global/globalProperties.actions';
import {
  patchActiveAccount,
  refreshActiveAccount,
} from '@/features/accounts/store/activeAccount.actions';
import {PriceData} from '@/services/PriceService';
import {claimRewardBalance, getAccount, vestsToSpAsync} from '@/utils/steemLibs.utils';
import {executeWithKey, hasDecryptedKey} from '@/services/crypto/mk.utils';
import {beautifyTransferError} from '@/utils/transfer.utils';
import {SteemLogo, SbdLogo, SpLogo} from '@/assets/images/steem';
import {Avatar} from '@/shared/components';
import {SteemDataService} from '@/services/steem/SteemDataService';
import {Logger} from '@/services/logging/Logger';
import {SdsAccountOperation} from '@/shared/types/sds.interface';
import {FeatureFlags, isFeatureEnabled} from '@/config/featureFlags.config';
import {
  getOpDisplayForOp,
  formatRelativeTime,
  getOperationDescription,
  isOwnAction,
} from '@/utils/history.utils';
import {getCurrencyDisplayInfo} from '@/services/CurrencyService';
import {formatCurrencyValue} from '@/utils/format.utils';

const STEEM_ICON = <SteemLogo width={24} height={24} />;
const SBD_ICON = <SbdLogo width={24} height={24} />;
const SP_ICON = <SpLogo width={24} height={24} />;

interface BalanceItemProps {
  label: string;
  value: string;
  theme: ThemeColors;
  icon?: React.ReactNode;
  onPress?: () => void;
  subtitle?: string;
}

const BalanceItem: React.FC<BalanceItemProps> = React.memo(
  ({label, value, theme, icon, onPress, subtitle}) => (
    <TouchableOpacity
      style={[styles.balanceItem, {backgroundColor: theme.card, borderColor: theme.border}]}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}>
      <View style={styles.balanceHeader}>
        {icon && <View style={styles.tokenIcon}>{icon}</View>}
        <Text style={[styles.balanceLabel, {color: theme.textSecondary}]}>{label}</Text>
      </View>
      <View style={styles.balanceRight}>
        {!!value && <Text style={[styles.balanceValue, {color: theme.text}]}>{value}</Text>}
        {subtitle && (
          <Text style={[styles.delegationSubtitle, {color: theme.textTertiary}]}>{subtitle}</Text>
        )}
      </View>
      {onPress && (
        <Ionicons
          name="chevron-forward"
          size={20}
          color={theme.textTertiary}
          style={styles.chevron}
        />
      )}
    </TouchableOpacity>
  ),
);

interface QuickActionProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  theme: ThemeColors;
  onPress: () => void;
}

const QuickAction: React.FC<QuickActionProps> = React.memo(({icon, label, theme, onPress}) => (
  <TouchableOpacity style={styles.quickAction} onPress={onPress}>
    <View style={[styles.quickActionIcon, {backgroundColor: theme.accentMuted}]}>
      <Ionicons name={icon} size={22} color={theme.primary} />
    </View>
    <Text
      style={[styles.quickActionLabel, {color: theme.textSecondary}]}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.75}>
      {label}
    </Text>
  </TouchableOpacity>
));

// ============================================================================
// RECENT ACTIVITY HELPERS (imported from history.utils.ts)
// ============================================================================

interface RecentActivityItemProps {
  operation: SdsAccountOperation;
  account: string;
  theme: ThemeColors;
}

const RecentActivityItem: React.FC<RecentActivityItemProps> = React.memo(
  ({operation, account, theme}) => {
    const display = getOpDisplayForOp(operation.op, account);
    const description = getOperationDescription(operation.op, account);

    return (
      <View style={[styles.activityItem, {borderBottomColor: theme.border}]}>
        <View style={[styles.activityIcon, {backgroundColor: theme.primary + '18'}]}>
          <Ionicons name={display.icon} size={18} color={theme.primary} />
        </View>
        <View style={styles.activityContent}>
          <Text style={[styles.activityLabel, {color: theme.text}]} numberOfLines={1}>
            {display.label}
          </Text>
          <Text
            style={[styles.activityDescription, {color: theme.textSecondary}]}
            numberOfLines={1}>
            {description}
          </Text>
        </View>
        <Text style={[styles.activityTime, {color: theme.textTertiary}]}>
          {formatRelativeTime(operation.time)}
        </Text>
      </View>
    );
  },
);

const WalletScreen: React.FC = () => {
  const {theme} = useTheme();
  const navigation = useNavigation<NavigationProp<Record<string, unknown>>>();
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();

  const activeAccount = useAppSelector(state => state.activeAccount);

  const claimInProgress = useRef(false);
  const [isClaiming, setIsClaiming] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [steemPower, setSteemPower] = useState('0.000');
  const [receivedDelegation, setReceivedDelegation] = useState('0.000');
  const [outgoingDelegation, setOutgoingDelegation] = useState('0.000');
  const [unreadCount, setUnreadCount] = useState(0);
  const activityRequest = useRef(0);
  const [activity, setActivity] = useState<{
    accountName: string;
    operations: SdsAccountOperation[];
    status: 'loading' | 'loaded' | 'error';
  }>();
  const activeActivity = activity?.accountName === activeAccount.name ? activity : undefined;
  const recentActivity = activeActivity?.operations ?? [];
  const isLoadingActivity = !activeActivity || activeActivity.status === 'loading';
  const activityError = activeActivity?.status === 'error';

  const claimRewards = async () => {
    const accountName = activeAccount.name;
    if (!accountName || claimInProgress.current) {
      return;
    }
    if (!hasDecryptedKey(accountName, 'posting')) {
      Alert.alert('Posting key required', 'Add the posting key for this account to claim rewards.');
      return;
    }

    claimInProgress.current = true;
    setIsClaiming(true);
    try {
      const account = await getAccount(accountName);
      if (!account) {
        throw new Error('Could not load the account reward balances.');
      }
      const steemReward = account.reward_steem_balance ?? '0.000 STEEM';
      const sbdReward = account.reward_sbd_balance ?? '0.000 SBD';
      const vestsReward = account.reward_vesting_balance ?? '0.000000 VESTS';
      if (![steemReward, sbdReward, vestsReward].some(reward => parseFloat(reward) > 0)) {
        await dispatch(refreshActiveAccount());
        Alert.alert('No rewards to claim');
        return;
      }
      await executeWithKey(accountName, 'posting', key =>
        claimRewardBalance(key, accountName, steemReward, sbdReward, vestsReward),
      );
      dispatch(
        patchActiveAccount(accountName, {
          reward_steem_balance: '0.000 STEEM',
          reward_sbd_balance: '0.000 SBD',
          reward_vesting_balance: '0.000000 VESTS',
        }),
      );
      await dispatch(refreshActiveAccount());
      Alert.alert('Rewards claimed');
    } catch (error: unknown) {
      Alert.alert('Could not claim rewards', beautifyTransferError(error));
    } finally {
      claimInProgress.current = false;
      setIsClaiming(false);
    }
  };

  // Price from Redux (fed by PriceService cascading fallback)
  const priceData: PriceData | null = useAppSelector(state => state.globalProperties.price);
  const currencyRates = useAppSelector(state => state.globalProperties.currencyRates);
  const preferences = useAppSelector(state => state.preferences);

  // Active display currency
  const displayCurrency = preferences?.currency || 'USD';

  // ============================================================================
  // Tap-to-Cycle: rotate through [Default, USD, BTC] on balance tap
  // ============================================================================
  const [cycleCurrencyIndex, setCycleCurrencyIndex] = useState(0);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  /**
   * Build the cycle list dynamically:
   * - Slot 0: User's default currency (from Settings)
   * - Slot 1: USD (if default isn't USD)
   * - Slot 2: BTC (always)
   * Deduplicates so we never show the same currency twice.
   */
  const cycleCurrencies = useMemo(() => {
    const list: string[] = [displayCurrency];
    if (displayCurrency !== 'USD') {
      list.push('USD');
    }
    if (displayCurrency !== 'BTC') {
      list.push('BTC');
    }
    return list;
  }, [displayCurrency]);

  // Reset cycle index when user changes default currency in Settings
  useEffect(() => {
    setCycleCurrencyIndex(0);
  }, [displayCurrency]);

  const handleBalanceTap = useCallback(() => {
    // Fade out → switch currency → fade in
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 120,
      useNativeDriver: true,
    }).start(() => {
      setCycleCurrencyIndex(prev => (prev + 1) % cycleCurrencies.length);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }).start();
    });
  }, [fadeAnim, cycleCurrencies.length]);

  // Fetch unread notification count
  const fetchUnreadCount = useCallback(async () => {
    if (activeAccount?.name) {
      try {
        const count = await SteemDataService.getUnreadCount(activeAccount.name);
        setUnreadCount(count);
      } catch (error: unknown) {
        Logger.error('[Wallet] Failed to fetch unread count', {
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }
  }, [activeAccount?.name]);

  // Fetch recent activity from SDS account_history_api
  const fetchRecentActivity = useCallback(async () => {
    if (!activeAccount?.name || !isFeatureEnabled(FeatureFlags.ACCOUNT_HISTORY_VIEW)) {
      return;
    }
    const accountName = activeAccount.name;
    const request = ++activityRequest.current;
    setActivity(previous => ({
      accountName,
      operations: previous?.accountName === accountName ? previous.operations : [],
      status: 'loading',
    }));
    try {
      const operations = await SteemDataService.getRecentActivity(accountName, 30);
      if (request === activityRequest.current) {
        const ownActivity = operations.filter(op => isOwnAction(op.op, accountName));
        setActivity({accountName, operations: ownActivity.slice(0, 10), status: 'loaded'});
      }
    } catch (error: unknown) {
      if (request === activityRequest.current) {
        setActivity(previous => ({
          accountName,
          operations: previous?.accountName === accountName ? previous.operations : [],
          status: 'error',
        }));
      }
      Logger.error('[Wallet] Failed to fetch recent activity', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }, [activeAccount?.name]);

  // Refresh data when screen is focused
  useFocusEffect(
    useCallback(() => {
      void fetchUnreadCount();
      void fetchRecentActivity();
      return () => {
        activityRequest.current += 1;
      };
    }, [fetchUnreadCount, fetchRecentActivity]),
  );

  useEffect(() => {
    // Load global properties and prices on mount
    void dispatch(loadGlobalProperties());
    void dispatch(loadPrices());
  }, [dispatch]);

  // Convert VESTS to SP in parallel when account data changes
  useEffect(() => {
    let cancelled = false;
    const convertVestsToSp = async () => {
      const vesting = activeAccount?.account?.vesting_shares;
      const receivedVests = activeAccount?.account?.received_vesting_shares;
      const delegatedVests = activeAccount?.account?.delegated_vesting_shares;

      const [sp, received, outgoing] = await Promise.all([
        vesting ? vestsToSpAsync(vesting) : Promise.resolve<string | null>(null),
        receivedVests ? vestsToSpAsync(receivedVests) : Promise.resolve('0.000'),
        delegatedVests ? vestsToSpAsync(delegatedVests) : Promise.resolve('0.000'),
      ]);

      if (!cancelled) {
        if (sp !== null) {
          setSteemPower(sp);
        }
        setReceivedDelegation(received);
        setOutgoingDelegation(outgoing);
      }
    };
    void convertVestsToSp();
    return () => {
      cancelled = true;
    };
  }, [
    activeAccount?.account?.vesting_shares,
    activeAccount?.account?.received_vesting_shares,
    activeAccount?.account?.delegated_vesting_shares,
  ]);

  const navActions = useMemo(
    () => ({
      savings: () => {
        navigation.navigate('Savings');
      },
      delegations: () => {
        navigation.navigate('Delegations');
      },
      scanner: () => {
        navigation.navigate('UniversalScanner');
      },
      transfer: () => {
        navigation.navigate('Transfer');
      },
      receive: () => {
        navigation.navigate('Receive');
      },
      powerUp: () => {
        navigation.navigate('PowerUp');
      },
      delegate: () => {
        navigation.navigate('Delegate');
      },
      powerDown: () => {
        navigation.navigate('PowerDown');
      },
      witnessVoting: () => {
        navigation.navigate('WitnessVoting');
      },
      proxy: () => {
        navigation.navigate('Proxy');
      },
      proposals: () => {
        navigation.navigate('Proposals');
      },
      browser: () => {
        navigation.navigate('Browser');
      },
      accountHistory: () => {
        navigation.navigate('AccountHistory');
      },
    }),
    [navigation],
  );

  const onRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([
        dispatch(loadGlobalProperties()),
        dispatch(refreshActiveAccount()),
        dispatch(loadPrices()),
        fetchRecentActivity(),
      ]);
    } finally {
      setIsRefreshing(false);
    }
  }, [dispatch, fetchRecentActivity]);

  const openDrawer = () => {
    navigation.dispatch(DrawerActions.openDrawer());
  };

  const formatBalance = (amount: string | number | undefined): string => {
    if (!amount) {
      return '0.000';
    }
    const num = typeof amount === 'string' ? parseFloat(amount) : amount;
    if (isNaN(num) || !Number.isFinite(num)) {
      return '0.000';
    }
    return num.toFixed(3);
  };

  // Memoize delegation subtitle to avoid IIFE on every render
  const delegationSubtitle = useMemo(() => {
    const received = parseFloat(receivedDelegation) || 0;
    const outgoing = parseFloat(outgoingDelegation) || 0;
    const netDelegation = received - outgoing;
    if (netDelegation === 0 || !Number.isFinite(netDelegation)) {
      return undefined;
    }
    const formattedNet = netDelegation.toFixed(3);
    return netDelegation > 0 ? `+${formattedNet}` : formattedNet;
  }, [receivedDelegation, outgoingDelegation]);

  // Extract account balances (including savings balances for accurate total valuation)
  const steem = formatBalance(activeAccount?.account?.balance?.replace(' STEEM', ''));
  const sbd = formatBalance(activeAccount?.account?.sbd_balance?.replace(' SBD', ''));
  const savingsSteem = formatBalance(
    activeAccount?.account?.savings_balance?.replace(' STEEM', ''),
  );
  const savingsSbd = formatBalance(
    activeAccount?.account?.savings_sbd_balance?.replace(' SBD', ''),
  );
  const canOpenSavings = isFeatureEnabled(FeatureFlags.SAVINGS_DEPOSIT);
  const hasPendingRewards = [
    activeAccount.account?.reward_steem_balance,
    activeAccount.account?.reward_sbd_balance,
    activeAccount.account?.reward_vesting_balance,
  ].some(reward => parseFloat(reward ?? '0') > 0);
  // steemPower is now set via useEffect with proper VESTS to SP conversion

  /**
   * Compute the displayed balance string for the current cycle position.
   */
  const cycledBalanceDisplay = useMemo(() => {
    if (!priceData || priceData.steem <= 0) {
      return null;
    }

    const parsedSteem = (parseFloat(steem) || 0) + (parseFloat(savingsSteem) || 0);
    const parsedSp = parseFloat(steemPower) || 0;
    const parsedSbd = (parseFloat(sbd) || 0) + (parseFloat(savingsSbd) || 0);

    const totalUsd =
      (parsedSteem + parsedSp) * (priceData.steem || 0) + parsedSbd * (priceData.sbd || 0);

    if (!Number.isFinite(totalUsd)) {
      return null;
    }

    const activeCurrency = Reflect.get(cycleCurrencies, cycleCurrencyIndex);

    // USD — direct display
    if (activeCurrency === 'USD') {
      return {value: `$${totalUsd.toFixed(2)}`, label: 'USD'};
    }

    // BTC — use crypto rate from currencyRates
    if (activeCurrency === 'BTC') {
      const btcRate = currencyRates?.BTC;
      if (btcRate && btcRate.rateUsd > 0) {
        const btcValue = totalUsd / btcRate.rateUsd;
        const decimals = btcValue < 0.001 ? 8 : btcValue < 1 ? 6 : 4;
        return {value: `₿${btcValue.toFixed(decimals)}`, label: 'BTC'};
      }
      return {value: `$${totalUsd.toFixed(2)}`, label: 'USD'};
    }

    // Any other fiat currency
    const rate =
      currencyRates && Object.prototype.hasOwnProperty.call(currencyRates, activeCurrency)
        ? Reflect.get(currencyRates, activeCurrency)
        : undefined;
    if (rate && rate.rateUsd > 0) {
      const info = getCurrencyDisplayInfo(activeCurrency);
      return {
        value: formatCurrencyValue(totalUsd, info.displaySymbol, activeCurrency, rate.rateUsd),
        label: activeCurrency,
      };
    }

    // Fallback to USD
    return {value: `$${totalUsd.toFixed(2)}`, label: 'USD'};
  }, [
    priceData,
    steem,
    savingsSteem,
    steemPower,
    sbd,
    savingsSbd,
    cycleCurrencies,
    cycleCurrencyIndex,
    currencyRates,
  ]);

  return (
    <SafeAreaView style={[styles.container, {backgroundColor: theme.background}]}>
      {/* Header */}
      <View style={[styles.header, {borderBottomColor: theme.border}]}>
        <TouchableOpacity style={styles.menuButton} onPress={openDrawer}>
          <Ionicons name="menu-outline" size={28} color={theme.text} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.headerCenter} onPress={openDrawer}>
          {activeAccount?.name && <Avatar username={activeAccount.name} size="sm" />}
          <Text style={[styles.accountName, {color: theme.text}]}>
            @{activeAccount?.name || 'No Account'}
          </Text>
        </TouchableOpacity>
        <View style={styles.headerActions}>
          {isFeatureEnabled(FeatureFlags.ACTIVITY_NOTIFICATIONS) && (
            <TouchableOpacity
              style={styles.headerActionButton}
              onPress={() => {
                navigation.navigate('Notifications');
              }}>
              <Ionicons name="notifications-outline" size={24} color={theme.text} />
              {unreadCount > 0 && (
                <View style={[styles.notificationBadge, {backgroundColor: theme.primary}]}>
                  <Text style={styles.notificationBadgeText}>
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          )}
          {isFeatureEnabled(FeatureFlags.SETTINGS_BASIC) && (
            <TouchableOpacity
              style={styles.headerActionButton}
              onPress={() => {
                navigation.navigate('Settings');
              }}>
              <Ionicons name="settings-outline" size={24} color={theme.text} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, {paddingBottom: insets.bottom + 24}]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              void onRefresh();
            }}
            tintColor={theme.primary}
          />
        }>
        {activeAccount?.name ? (
          <>
            {/* Balance Card - Only show if wallet balance feature is enabled */}
            {isFeatureEnabled(FeatureFlags.WALLET_BALANCE) ? (
              <>
                <TouchableOpacity
                  style={[styles.balanceCard, {backgroundColor: theme.card}]}
                  onPress={handleBalanceTap}
                  activeOpacity={0.7}>
                  <Text style={[styles.balanceTitle, {color: theme.textSecondary}]}>
                    Total Balance (est.)
                    {cycledBalanceDisplay && cycledBalanceDisplay.label !== 'USD'
                      ? ` • ${cycledBalanceDisplay.label}`
                      : ''}
                  </Text>
                  {isFeatureEnabled(FeatureFlags.PRICE_DISPLAY) ? (
                    cycledBalanceDisplay ? (
                      <Animated.Text
                        style={[styles.totalBalance, {color: theme.text, opacity: fadeAnim}]}>
                        {priceData?.isApproximate ? '~' : ''}
                        {cycledBalanceDisplay.value}
                      </Animated.Text>
                    ) : (
                      <Text style={[styles.totalBalance, {color: theme.textSecondary}]}>
                        Loading...
                      </Text>
                    )
                  ) : (
                    <Text style={[styles.totalBalance, {color: theme.textSecondary}]}>
                      Prices coming soon
                    </Text>
                  )}
                  {isFeatureEnabled(FeatureFlags.PRICE_DISPLAY) && cycleCurrencies.length > 1 && (
                    <Text style={[styles.balanceCycleHint, {color: theme.textTertiary}]}>
                      Tap to change currency
                    </Text>
                  )}
                </TouchableOpacity>

                {/* Individual Balances */}
                <View style={styles.balances}>
                  <BalanceItem
                    label="STEEM"
                    value={`${steem} STEEM`}
                    theme={theme}
                    icon={STEEM_ICON}
                    subtitle={`Savings: ${savingsSteem} STEEM`}
                  />
                  <BalanceItem
                    label="SBD"
                    value={`${sbd} SBD`}
                    theme={theme}
                    icon={SBD_ICON}
                    subtitle={`Savings: ${savingsSbd} SBD`}
                  />
                  {canOpenSavings && (
                    <BalanceItem
                      label="Savings"
                      value=""
                      theme={theme}
                      onPress={navActions.savings}
                    />
                  )}
                  {(isClaiming || hasPendingRewards) && (
                    <BalanceItem
                      label={isClaiming ? 'Claiming rewards…' : 'Claim Rewards'}
                      value=""
                      theme={theme}
                      onPress={isClaiming ? undefined : () => void claimRewards()}
                    />
                  )}
                  <BalanceItem
                    label="STEEM Power"
                    value={`${steemPower} SP`}
                    theme={theme}
                    icon={SP_ICON}
                    subtitle={delegationSubtitle}
                    onPress={
                      isFeatureEnabled(FeatureFlags.DELEGATION_VIEW)
                        ? navActions.delegations
                        : undefined
                    }
                  />
                </View>
              </>
            ) : (
              /* Core Foundation Mode - Show welcome message */
              <View style={[styles.balanceCard, {backgroundColor: theme.card}]}>
                <View style={[styles.welcomeIcon, {backgroundColor: theme.accentMuted}]}>
                  <Ionicons name="checkmark-circle" size={48} color={theme.primary} />
                </View>
                <Text style={[styles.welcomeTitle, {color: theme.text}]}>
                  Account Imported Successfully
                </Text>
                <Text style={[styles.welcomeSubtitle, {color: theme.textSecondary}]}>
                  @{activeAccount.name} is ready. Wallet features coming soon!
                </Text>
              </View>
            )}

            {/* Quick Actions - Only show if any operation is enabled */}
            {(isFeatureEnabled(FeatureFlags.SEND_TRANSFER) ||
              isFeatureEnabled(FeatureFlags.RECEIVE_QR) ||
              isFeatureEnabled(FeatureFlags.POWER_UP) ||
              isFeatureEnabled(FeatureFlags.DELEGATION) ||
              isFeatureEnabled(FeatureFlags.POWER_DOWN)) && (
              <>
                <Text style={[styles.sectionTitle, {color: theme.text}]}>Quick Actions</Text>
                <View style={styles.quickActions}>
                  <QuickAction
                    icon="scan-outline"
                    label="Scan"
                    theme={theme}
                    onPress={navActions.scanner}
                  />
                  {isFeatureEnabled(FeatureFlags.SEND_TRANSFER) && (
                    <QuickAction
                      icon="arrow-up-circle-outline"
                      label="Send"
                      theme={theme}
                      onPress={navActions.transfer}
                    />
                  )}
                  {isFeatureEnabled(FeatureFlags.RECEIVE_QR) && (
                    <QuickAction
                      icon="arrow-down-circle-outline"
                      label="Receive"
                      theme={theme}
                      onPress={navActions.receive}
                    />
                  )}
                  {isFeatureEnabled(FeatureFlags.POWER_UP) && (
                    <QuickAction
                      icon="flash-outline"
                      label="Power Up"
                      theme={theme}
                      onPress={navActions.powerUp}
                    />
                  )}
                  {isFeatureEnabled(FeatureFlags.DELEGATION) && (
                    <QuickAction
                      icon="git-compare-outline"
                      label="Delegate"
                      theme={theme}
                      onPress={navActions.delegate}
                    />
                  )}
                  {isFeatureEnabled(FeatureFlags.POWER_DOWN) && (
                    <QuickAction
                      icon="trending-down-outline"
                      label="Power Down"
                      theme={theme}
                      onPress={navActions.powerDown}
                    />
                  )}
                </View>
              </>
            )}

            {/* Governance Actions - Only show if actual governance features are enabled (NOT history) */}
            {(isFeatureEnabled(FeatureFlags.WITNESS_VOTING) ||
              isFeatureEnabled(FeatureFlags.PROXY_SETTING) ||
              isFeatureEnabled(FeatureFlags.PROPOSALS_VIEW)) && (
              <>
                <Text style={[styles.sectionTitle, {color: theme.text}]}>Governance</Text>
                <View style={styles.quickActions}>
                  {isFeatureEnabled(FeatureFlags.WITNESS_VOTING) && (
                    <QuickAction
                      icon="people-outline"
                      label="Witnesses"
                      theme={theme}
                      onPress={navActions.witnessVoting}
                    />
                  )}
                  {isFeatureEnabled(FeatureFlags.PROXY_SETTING) && (
                    <QuickAction
                      icon="person-circle-outline"
                      label="Proxy"
                      theme={theme}
                      onPress={navActions.proxy}
                    />
                  )}
                  {isFeatureEnabled(FeatureFlags.PROPOSALS_VIEW) && (
                    <QuickAction
                      icon="document-text-outline"
                      label="Proposals"
                      theme={theme}
                      onPress={navActions.proposals}
                    />
                  )}
                </View>
              </>
            )}

            {/* Browser & dApps - Only show if browser is enabled */}
            {isFeatureEnabled(FeatureFlags.BROWSER_WEBVIEW) && (
              <>
                <Text style={[styles.sectionTitle, {color: theme.text}]}>Browser & dApps</Text>
                <TouchableOpacity
                  style={[
                    styles.browserCard,
                    {backgroundColor: theme.card, borderColor: theme.border},
                  ]}
                  onPress={navActions.browser}>
                  <View style={[styles.browserIconContainer, {backgroundColor: theme.accentMuted}]}>
                    <Ionicons name="globe-outline" size={32} color={theme.primary} />
                  </View>
                  <View style={styles.browserInfo}>
                    <Text style={[styles.browserTitle, {color: theme.text}]}>Steem Browser</Text>
                    <Text style={[styles.browserDescription, {color: theme.textSecondary}]}>
                      Browse dApps with your Keychain
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={24} color={theme.textTertiary} />
                </TouchableOpacity>
              </>
            )}

            {/* Recent Activity - Live data from SDS account_history_api */}
            {isFeatureEnabled(FeatureFlags.ACCOUNT_HISTORY_VIEW) && (
              <>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, {color: theme.text, marginBottom: 0}]}>
                    Recent Activity
                  </Text>
                  <TouchableOpacity
                    style={styles.viewAllButton}
                    onPress={navActions.accountHistory}>
                    <Text style={[styles.viewAllText, {color: theme.primary}]}>View All</Text>
                    <Ionicons name="chevron-forward" size={16} color={theme.primary} />
                  </TouchableOpacity>
                </View>
                <View
                  style={[
                    styles.activityCard,
                    {backgroundColor: theme.card, borderColor: theme.border},
                  ]}>
                  {isLoadingActivity && recentActivity.length === 0 ? (
                    <View style={styles.activityLoading}>
                      <ActivityIndicator size="small" color={theme.primary} />
                      <Text style={[styles.activityLoadingText, {color: theme.textSecondary}]}>
                        Loading activity...
                      </Text>
                    </View>
                  ) : recentActivity.length > 0 ? (
                    recentActivity.map((op, _index) => (
                      <RecentActivityItem
                        key={op.id}
                        operation={op}
                        account={activeAccount?.name || ''}
                        theme={theme}
                      />
                    ))
                  ) : activityError && recentActivity.length === 0 ? (
                    <View style={styles.activityEmpty}>
                      <Ionicons name="cloud-offline-outline" size={32} color={theme.textTertiary} />
                      <Text style={[styles.activityEmptyText, {color: theme.textSecondary}]}>
                        Failed to load recent activity
                      </Text>
                      <TouchableOpacity
                        accessibilityRole="button"
                        onPress={() => {
                          void fetchRecentActivity();
                        }}
                        style={{
                          marginTop: 8,
                          paddingHorizontal: 16,
                          paddingVertical: 8,
                          borderRadius: 12,
                          backgroundColor: theme.primary,
                        }}>
                        <Text style={{color: '#FFFFFF', fontWeight: '600', fontSize: 13}}>
                          Retry
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={styles.activityEmpty}>
                      <Ionicons name="time-outline" size={32} color={theme.textTertiary} />
                      <Text style={[styles.activityEmptyText, {color: theme.textSecondary}]}>
                        No recent activity
                      </Text>
                    </View>
                  )}
                </View>
              </>
            )}
          </>
        ) : (
          /* No Account State */
          <View style={styles.noAccount}>
            <View style={[styles.noAccountIconContainer, {backgroundColor: theme.accentMuted}]}>
              <Ionicons name="hand-right-outline" size={48} color={theme.primary} />
            </View>
            <Text style={[styles.noAccountTitle, {color: theme.text}]}>
              Welcome to Steem Keychain
            </Text>
            <Text style={[styles.noAccountSubtitle, {color: theme.textSecondary}]}>
              Add an account to get started
            </Text>
            <TouchableOpacity
              style={[styles.addAccountButton, {backgroundColor: theme.primary}]}
              onPress={() => {
                navigation.navigate('AddAccount');
              }}>
              <Text style={styles.addAccountButtonText}>Add Account</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  menuButton: {
    padding: 8,
  },
  headerCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  accountName: {
    fontSize: 18,
    fontWeight: '600',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerActionButton: {
    padding: 8,
    position: 'relative',
  },
  notificationBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  notificationBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  settingsButton: {
    padding: 8,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  balanceCard: {
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 16,
  },
  balanceTitle: {
    fontSize: 15,
    fontWeight: '500',
    marginBottom: 6,
  },
  totalBalance: {
    fontSize: 38,
    fontWeight: 'bold',
    letterSpacing: -0.5,
  },
  balanceCycleHint: {
    fontSize: 11,
    fontWeight: '400',
    marginTop: 8,
    letterSpacing: 0.2,
  },
  balances: {
    gap: 12,
    marginBottom: 24,
  },
  balanceItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  balanceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tokenIcon: {
    marginRight: 10,
  },
  balanceLabel: {
    fontSize: 15,
    fontWeight: '500',
  },
  balanceRight: {
    alignItems: 'flex-end',
    flex: 1,
  },
  balanceValue: {
    fontSize: 17,
    fontWeight: '600',
  },
  delegationSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 4,
    fontFamily: 'Inter-Medium',
  },
  chevron: {
    marginLeft: 8,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '600',
    marginBottom: 14,
    letterSpacing: -0.25,
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    marginBottom: 24,
  },
  quickAction: {
    alignItems: 'center',
    flex: 1,
    paddingHorizontal: 2,
  },
  quickActionIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  quickActionLabel: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  browserCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 24,
  },
  browserIconContainer: {
    width: 58,
    height: 58,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  browserInfo: {
    flex: 1,
  },
  browserTitle: {
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 4,
  },
  browserDescription: {
    fontSize: 14,
    lineHeight: 20,
  },
  emptyState: {
    padding: 32,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 15,
  },
  // Section header with "View All" link
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 4,
    paddingLeft: 8,
  },
  viewAllText: {
    fontSize: 14,
    fontWeight: '500',
  },
  // Activity card & items
  activityCard: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 24,
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  activityIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  activityContent: {
    flex: 1,
    marginRight: 8,
  },
  activityLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  activityDescription: {
    fontSize: 12,
    lineHeight: 16,
  },
  activityTime: {
    fontSize: 11,
    fontWeight: '500',
  },
  activityLoading: {
    paddingVertical: 32,
    alignItems: 'center',
    gap: 10,
  },
  activityLoadingText: {
    fontSize: 13,
  },
  activityEmpty: {
    paddingVertical: 28,
    alignItems: 'center',
    gap: 8,
  },
  activityEmptyText: {
    fontSize: 14,
    fontWeight: '500',
  },
  noAccount: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 80,
  },
  noAccountIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
  },
  noAccountTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    marginBottom: 10,
    letterSpacing: -0.5,
  },
  noAccountSubtitle: {
    fontSize: 17,
    marginBottom: 28,
  },
  addAccountButton: {
    paddingHorizontal: 36,
    paddingVertical: 16,
    borderRadius: 14,
  },
  addAccountButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: 0.25,
  },
  // Welcome state styles (Core Foundation mode)
  welcomeIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    alignSelf: 'center',
  },
  welcomeTitle: {
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 8,
  },
  welcomeSubtitle: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
});

export default WalletScreen;
