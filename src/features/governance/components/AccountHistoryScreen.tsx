import React, {useCallback} from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useTheme} from '@/shared/context/theme.context';
import Header from '@/shared/components/Header';
import Text from '@/shared/components/Text';
import Toast from '@/shared/components/Toast';
import {EmptyState} from '@/shared/components';
import {SdsAccountOperation} from '@/shared/types/sds.interface';
import {useAccountHistory, FilterType} from '../hooks/useAccountHistory';
import {SafeAreaView} from 'react-native-safe-area-context';
import {
  getOperationIconForOp,
  getOperationDescription,
  formatRelativeTime,
} from '@/utils/history.utils';

const TAB_HIT_SLOP = {top: 10, bottom: 10, left: 10, right: 10};

interface FilterTabItemProps {
  item: {key: FilterType; label: string};
  isSelected: boolean;
  primaryColor: string;
  cardColor: string;
  textSecondaryColor: string;
  onSelect: (key: FilterType) => void;
}

const FilterTabItem = React.memo<FilterTabItemProps>(
  ({item, isSelected, primaryColor, cardColor, textSecondaryColor, onSelect}) => (
    <TouchableOpacity
      hitSlop={TAB_HIT_SLOP}
      accessibilityRole="button"
      style={[
        styles.filterTab,
        {
          backgroundColor: isSelected ? primaryColor : cardColor,
        },
      ]}
      onPress={() => {
        onSelect(item.key);
      }}>
      <Text
        style={[
          styles.filterText,
          {
            color: isSelected ? '#fff' : textSecondaryColor,
          },
        ]}>
        {item.label}
      </Text>
    </TouchableOpacity>
  ),
);

interface HistoryRowProps {
  item: SdsAccountOperation;
  accountName: string;
  cardColor: string;
  primaryColor: string;
  textColor: string;
  textSecondaryColor: string;
}

const HistoryRow = React.memo<HistoryRowProps>(
  ({item, accountName, cardColor, primaryColor, textColor, textSecondaryColor}) => {
    const icon = getOperationIconForOp(item.op, accountName);
    const description = getOperationDescription(item.op, accountName);

    return (
      <View style={[styles.historyItem, {backgroundColor: cardColor}]}>
        <View style={[styles.iconContainer, {backgroundColor: primaryColor + '20'}]}>
          <Ionicons name={icon as never} size={20} color={primaryColor} />
        </View>
        <View style={styles.itemContent}>
          <Text style={[styles.itemDescription, {color: textColor}]} numberOfLines={2}>
            {description}
          </Text>
          <Text style={[styles.itemTime, {color: textSecondaryColor}]}>
            {formatRelativeTime(item.time)}
          </Text>
        </View>
      </View>
    );
  },
);

const historyKeyExtractor = (item: SdsAccountOperation) => `${String(item.id)}-${item.op[0]}`;
const filterKeyExtractor = (item: {key: FilterType}) => item.key;

const AccountHistoryScreen: React.FC = () => {
  const {theme} = useTheme();

  const {
    activeAccount,
    history,
    isLoading,
    isRefreshing,
    isLoadingMore,
    hasMore,
    filter,
    setFilter,
    loadError,
    searchingOlder,
    filterOptions,
    toast,
    setToast,
    loadMore,
    onRefresh,
  } = useAccountHistory();

  const accountName = activeAccount?.name || '';

  const handleFilterChange = useCallback(
    (newFilter: FilterType) => {
      if (newFilter === filter) {
        return;
      }
      setFilter(newFilter);
    },
    [filter, setFilter],
  );

  const renderFilterItem = useCallback(
    ({item}: {item: {key: FilterType; label: string}}) => (
      <FilterTabItem
        item={item}
        isSelected={filter === item.key}
        primaryColor={theme.primary}
        cardColor={theme.card}
        textSecondaryColor={theme.textSecondary}
        onSelect={handleFilterChange}
      />
    ),
    [filter, theme.primary, theme.card, theme.textSecondary, handleFilterChange],
  );

  const renderHistoryItem = useCallback(
    ({item}: {item: SdsAccountOperation}) => (
      <HistoryRow
        item={item}
        accountName={accountName}
        cardColor={theme.card}
        primaryColor={theme.primary}
        textColor={theme.text}
        textSecondaryColor={theme.textSecondary}
      />
    ),
    [accountName, theme.card, theme.primary, theme.text, theme.textSecondary],
  );

  const renderFooter = useCallback(() => {
    if (isLoadingMore) {
      return (
        <View style={styles.footerLoader}>
          <ActivityIndicator size="small" color={theme.primary} />
          {searchingOlder && (
            <Text style={[styles.footerText, {color: theme.textTertiary, marginTop: 6}]}>
              Searching older history...
            </Text>
          )}
        </View>
      );
    }
    // End of all history
    if (!hasMore && history.length > 0) {
      return (
        <View style={styles.footerMessage}>
          <Ionicons name="checkmark-circle-outline" size={16} color={theme.textTertiary} />
          <Text style={[styles.footerText, {color: theme.textTertiary}]}>
            End of account history
          </Text>
        </View>
      );
    }
    return null;
  }, [isLoadingMore, hasMore, history.length, searchingOlder, theme]);

  const renderEmptyState = useCallback(() => {
    if (loadError) {
      return (
        <View style={styles.emptyContainer}>
          <Ionicons name="cloud-offline-outline" size={48} color={theme.textTertiary} />
          <Text variant="body" style={[styles.emptyText, {color: theme.textSecondary}]}>
            Failed to load history. Pull down to retry.
          </Text>
        </View>
      );
    }

    const filterLabel = filterOptions.find(f => f.key === filter)?.label?.toLowerCase() || '';

    if (filter !== 'all') {
      return (
        <EmptyState
          variant="transactions"
          size="medium"
          title={`No ${filterLabel} activity`}
          subtitle={`No ${filterLabel} found for this account. Try a different filter.`}
        />
      );
    }

    return <EmptyState variant="transactions" size="medium" />;
  }, [loadError, filter, theme, filterOptions]);

  // ============================================================================
  // MAIN RENDER
  // ============================================================================

  return (
    <SafeAreaView
      style={[styles.container, {backgroundColor: theme.background}]}
      edges={['bottom']}>
      <Header title="Account History" />

      {/* Filter Tabs */}
      <View style={styles.filterContainer}>
        <FlatList
          horizontal
          data={filterOptions}
          keyExtractor={filterKeyExtractor}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterList}
          renderItem={renderFilterItem}
        />
      </View>

      {/* History List */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.loadingText, {color: theme.textSecondary}]}>
            {searchingOlder ? 'Searching history...' : 'Loading history...'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={history}
          renderItem={renderHistoryItem}
          keyExtractor={historyKeyExtractor}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          initialNumToRender={12}
          windowSize={21}
          maxToRenderPerBatch={10}
          updateCellsBatchingPeriod={50}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => {
                onRefresh();
              }}
              tintColor={theme.primary}
              colors={[theme.primary]}
            />
          }
          onEndReached={() => {
            void loadMore();
          }}
          onEndReachedThreshold={0.3}
          ListFooterComponent={renderFooter}
          ListEmptyComponent={renderEmptyState}
        />
      )}

      {/* Toast */}
      <Toast
        visible={toast.visible}
        message={toast.message}
        type={toast.type}
        onHide={() => {
          setToast(prev => ({...prev, visible: false}));
        }}
      />
    </SafeAreaView>
  );
};

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  filterContainer: {
    paddingVertical: 12,
  },
  filterList: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterTab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
  },
  filterText: {
    fontSize: 13,
    fontFamily: 'Inter-Medium',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    marginTop: 12,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    flexGrow: 1,
  },
  historyItem: {
    flexDirection: 'row',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    alignItems: 'center',
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemContent: {
    flex: 1,
    marginLeft: 12,
  },
  itemDescription: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    lineHeight: 20,
  },
  itemTime: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    marginTop: 2,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    marginTop: 12,
  },
  footerLoader: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  footerMessage: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 6,
  },
  footerText: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
  },
});

export default AccountHistoryScreen;
