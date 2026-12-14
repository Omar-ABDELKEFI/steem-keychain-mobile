/**
 * TransactionHistory Component
 *
 * Displays wallet transaction history (transfers, power ops, delegations, savings).
 * This is a FINANCIAL LEDGER - permanent records with NO read/unread concept.
 *
 * Key Architecture:
 * - Financial records should NEVER be "dismissed" or "marked as read"
 * - Users filter by transaction type, not by read status
 * - This is historical data, not notifications
 */

import React, {useState, useCallback, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {SteemDataService} from '@/services/steem/SteemDataService';
import {
  WalletTransaction,
  WalletTransactionType,
  WALLET_TX_CONFIG,
} from '@/shared/types/sds.interface';
import {Logger} from '@/services/logging';

interface TransactionHistoryProps {
  accountName: string;
  theme: Record<string, string>;
  onTransactionPress?: (transaction: WalletTransaction) => void;
}

/**
 * Filter options for transaction types
 */
const FILTER_OPTIONS: {key: WalletTransactionType | 'all'; label: string; icon: string}[] = [
  {key: 'all', label: 'All', icon: 'list-outline'},
  {key: 'transfer_in', label: 'Received', icon: 'arrow-down-circle-outline'},
  {key: 'transfer_out', label: 'Sent', icon: 'arrow-up-circle-outline'},
  {key: 'power_up', label: 'Power Up', icon: 'trending-up'},
  {key: 'power_down', label: 'Power Down', icon: 'trending-down'},
  {key: 'delegation_in', label: 'Delegated In', icon: 'git-pull-request-outline'},
  {key: 'delegation_out', label: 'Delegated Out', icon: 'git-branch-outline'},
  {key: 'savings_deposit', label: 'Savings In', icon: 'wallet-outline'},
  {key: 'savings_withdraw', label: 'Savings Out', icon: 'cash-outline'},
];

const TransactionHistory: React.FC<TransactionHistoryProps> = ({
  accountName,
  theme,
  onTransactionPress,
}) => {
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeFilter, setActiveFilter] = useState<WalletTransactionType | 'all'>('all');
  const [error, setError] = useState<string | null>(null);

  /**
   * Fetch wallet transaction history
   */
  const fetchTransactions = useCallback(async () => {
    if (!accountName) {
      return;
    }

    try {
      setError(null);
      const txHistory = await SteemDataService.getWalletHistory(accountName, 100);
      setTransactions(txHistory);
    } catch (err) {
      Logger.error('[TransactionHistory] Fetch error', err);
      setError('Failed to load transaction history');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [accountName]);

  useEffect(() => {
    void fetchTransactions();
  }, [fetchTransactions]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void fetchTransactions();
  }, [fetchTransactions]);

  /**
   * Format timestamp to readable date
   */
  const formatTime = useCallback((timestamp: number): string => {
    const now = Math.floor(Date.now() / 1000);
    const diff = now - timestamp;

    if (diff < 60) {
      return 'Just now';
    }
    if (diff < 3600) {
      return `${String(Math.floor(diff / 60))}m ago`;
    }
    if (diff < 86400) {
      return `${String(Math.floor(diff / 3600))}h ago`;
    }
    if (diff < 604800) {
      return `${String(Math.floor(diff / 86400))}d ago`;
    }

    const date = new Date(timestamp * 1000);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
    });
  }, []);

  /**
   * Format amount with unit
   */
  const formatAmount = useCallback((amount: number | string | undefined, unit: string): string => {
    const num = typeof amount === 'number' ? amount : parseFloat(String(amount || 0));
    const safeNum = Number.isFinite(num) ? num : 0;
    const formatted = safeNum.toLocaleString('en-US', {
      minimumFractionDigits: 3,
      maximumFractionDigits: 3,
    });
    return `${formatted} ${unit || ''}`.trim();
  }, []);

  /**
   * Get transaction description
   */
  const getTransactionDescription = useCallback((tx: WalletTransaction): string => {
    switch (tx.type) {
      case 'transfer_in':
        return `From @${tx.from}`;
      case 'transfer_out':
        return `To @${tx.to}`;
      case 'power_up':
        return tx.from === tx.to ? 'Self Power Up' : `From @${tx.from}`;
      case 'power_down':
        return 'Power Down Started';
      case 'savings_deposit':
        return 'Savings Deposit';
      case 'savings_withdraw':
        return 'Savings Withdrawal';
      case 'delegation_in':
        return `From @${tx.from}`;
      case 'delegation_out':
        return `To @${tx.to}`;
      default:
        return '';
    }
  }, []);

  /**
   * Filter transactions by type
   */
  const filteredTransactions = React.useMemo(() => {
    return transactions.filter(tx => {
      if (activeFilter === 'all') {
        return true;
      }
      return tx.type === activeFilter;
    });
  }, [transactions, activeFilter]);

  /**
   * Get amount color based on transaction type (green for incoming, orange for outgoing)
   */
  const getAmountColor = useCallback(
    (type: WalletTransactionType): string => {
      switch (type) {
        case 'transfer_in':
        case 'power_up':
        case 'delegation_in':
        case 'savings_deposit':
          return theme.success; // Teal - incoming/positive
        case 'transfer_out':
        case 'power_down':
        case 'delegation_out':
        case 'savings_withdraw':
          return theme.warning; // Orange - outgoing/negative
        default:
          return theme.text;
      }
    },
    [theme.text, theme.success, theme.warning],
  );

  /**
   * Render transaction item
   */
  const renderTransaction = useCallback(
    ({item}: {item: WalletTransaction}) => {
      const config = WALLET_TX_CONFIG[item.type] || WALLET_TX_CONFIG.transfer_in;
      const isOutgoing = [
        'transfer_out',
        'power_down',
        'delegation_out',
        'savings_withdraw',
      ].includes(item.type);

      return (
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={[styles.transactionItem, {backgroundColor: theme.card}]}
          activeOpacity={0.7}
          onPress={() => {
            onTransactionPress?.(item);
          }}>
          {/* Icon */}
          <View style={[styles.iconContainer, {backgroundColor: `${config.color}15`}]}>
            <Ionicons
              name={config.icon as keyof typeof Ionicons.glyphMap}
              size={22}
              color={config.color}
            />
          </View>

          {/* Content */}
          <View style={styles.contentContainer}>
            <View style={styles.headerRow}>
              <Text style={[styles.typeLabel, {color: theme.text}]} numberOfLines={1}>
                {config.label}
              </Text>
              <Text style={[styles.amount, {color: getAmountColor(item.type)}]}>
                {isOutgoing ? '-' : '+'}
                {formatAmount(item.amount, item.unit)}
              </Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={[styles.description, {color: theme.textSecondary}]}>
                {getTransactionDescription(item)}
              </Text>
              <Text style={[styles.timestamp, {color: theme.textTertiary}]}>
                {formatTime(item.time)}
              </Text>
            </View>

            {/* Memo (if exists and not encrypted) */}
            {item.memo && item.memo.length > 0 && (
              <Text style={[styles.memo, {color: theme.textTertiary}]} numberOfLines={1}>
                {item.memo.startsWith('#') ? '(Encrypted memo)' : item.memo}
              </Text>
            )}
          </View>
        </TouchableOpacity>
      );
    },
    [
      theme.card,
      theme.text,
      theme.textSecondary,
      theme.textTertiary,
      onTransactionPress,
      getAmountColor,
      formatAmount,
      getTransactionDescription,
      formatTime,
    ],
  );

  /**
   * Render filter buttons
   */
  const renderFilters = () => (
    <View style={[styles.filterContainer, {borderBottomColor: theme.border}]}>
      <FlatList
        initialNumToRender={15}
        windowSize={5}
        maxToRenderPerBatch={10}
        updateCellsBatchingPeriod={50}
        removeClippedSubviews={true}

        horizontal
        data={FILTER_OPTIONS}
        keyExtractor={item => item.key}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterList}
        renderItem={({item}) => {
          const isActive = activeFilter === item.key;
          return (
            <TouchableOpacity
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
              accessibilityRole="button"
              style={[
                styles.filterButton,
                {
                  backgroundColor: isActive ? `${theme.primary}15` : 'transparent',
                  borderColor: isActive ? theme.primary : theme.border,
                },
              ]}
              onPress={() => {
                setActiveFilter(item.key);
              }}>
              <Ionicons
                name={item.icon as keyof typeof Ionicons.glyphMap}
                size={14}
                color={isActive ? theme.primary : theme.textSecondary}
                style={styles.filterIcon}
              />
              <Text
                style={[
                  styles.filterLabel,
                  {color: isActive ? theme.primary : theme.textSecondary},
                ]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );

  /**
   * Render section header
   */
  const renderHeader = () => (
    <View style={[styles.header, {borderBottomColor: theme.border}]}>
      <Text style={[styles.sectionTitle, {color: theme.text}]}>Transaction History</Text>
      <Text style={[styles.sectionSubtitle, {color: theme.textSecondary}]}>Financial records</Text>
    </View>
  );

  /**
   * Render empty state
   */
  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <View style={[styles.emptyIconContainer, {backgroundColor: theme.card}]}>
        <Ionicons name="receipt-outline" size={48} color={theme.textTertiary} />
      </View>
      <Text style={[styles.emptyTitle, {color: theme.text}]}>No Transactions</Text>
      <Text style={[styles.emptyText, {color: theme.textSecondary}]}>
        {activeFilter === 'all'
          ? 'No transaction history yet'
          : `No ${FILTER_OPTIONS.find(f => f.key === activeFilter)?.label.toLowerCase() || ''} transactions`}
      </Text>
    </View>
  );

  /**
   * Render error state
   */
  const renderError = () => (
    <View style={styles.emptyContainer}>
      <View style={[styles.emptyIconContainer, {backgroundColor: theme.card}]}>
        <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />
      </View>
      <Text style={[styles.emptyTitle, {color: theme.text}]}>Something went wrong</Text>
      <Text style={[styles.emptyText, {color: theme.textSecondary}]}>{error}</Text>
      <TouchableOpacity
        hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
        accessibilityRole="button"
        style={[styles.retryButton, {backgroundColor: theme.primary}]}
        onPress={() => {
          void fetchTransactions();
        }}>
        <Text style={styles.retryText}>Try Again</Text>
      </TouchableOpacity>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={[styles.loadingText, {color: theme.textSecondary}]}>
          Loading transactions...
        </Text>
      </View>
    );
  }

  if (error) {
    return renderError();
  }

  return (
    <View style={styles.container}>
      {renderHeader()}
      {renderFilters()}
      <FlatList
        data={filteredTransactions}
        initialNumToRender={15}
        windowSize={5}
        maxToRenderPerBatch={10}
        updateCellsBatchingPeriod={50}
        removeClippedSubviews={true}
        keyExtractor={item => item.id}
        renderItem={renderTransaction}
        contentContainerStyle={
          filteredTransactions.length === 0 ? styles.emptyList : styles.listContent
        }
        ListEmptyComponent={renderEmptyState}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  sectionTitle: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
  },
  sectionSubtitle: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  filterContainer: {
    borderBottomWidth: 1,
    paddingVertical: 10,
  },
  filterList: {
    paddingHorizontal: 12,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    marginRight: 8,
  },
  filterIcon: {
    marginRight: 4,
  },
  filterLabel: {
    fontFamily: 'Inter-Medium',
    fontSize: 12,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    marginTop: 12,
  },
  listContent: {
    paddingVertical: 8,
  },
  emptyList: {
    flex: 1,
  },
  transactionItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginHorizontal: 12,
    marginVertical: 4,
    padding: 14,
    borderRadius: 12,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  contentContainer: {
    flex: 1,
    marginLeft: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  typeLabel: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 14,
    flex: 1,
    marginRight: 8,
  },
  amount: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 14,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  description: {
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    flex: 1,
  },
  timestamp: {
    fontFamily: 'Inter-Regular',
    fontSize: 11,
    marginLeft: 8,
  },
  memo: {
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    marginTop: 6,
    fontStyle: 'italic',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 18,
    marginBottom: 8,
  },
  emptyText: {
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  retryButton: {
    marginTop: 20,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
  },
  retryText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 14,
    color: '#FFFFFF',
  },
});

export default TransactionHistory;
