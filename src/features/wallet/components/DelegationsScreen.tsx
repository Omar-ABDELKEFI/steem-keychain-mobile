/**
 * Delegations Screen
 *
 * Shows incoming and outgoing STEEM Power delegations
 * Uses SDS API for delegation data
 */

import React, {useEffect, useState, useCallback, useMemo, useRef} from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useTheme} from '@/shared/context/theme.context';
import Header from '@/shared/components/Header';
import Text from '@/shared/components/Text';
import Toast from '@/shared/components/Toast';
import {useAppSelector} from '@/shared/hooks/redux';
import {vestsToSp} from '@/utils/steemLibs.utils';
import {SteemDataService} from '@/services/steem/SteemDataService';
import {Avatar} from '@/shared/components';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Logger} from '@/services/logging';

interface Delegation {
  time: number;
  from: string;
  to: string;
  vests: number;
  sp?: string;
}

function formatDelegationDate(timestamp: number): string {
  const date = new Date(timestamp * 1000);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function calculateDelegationsTotal(delegations: Delegation[]): string {
  if (delegations.length === 0) {
    return '0.000';
  }
  const totalVests = delegations.reduce((sum, d) => sum + (d.vests || 0), 0);
  return vestsToSp(`${String(totalVests)} VESTS`);
}

const delegationKeyExtractor = (item: Delegation) => `${item.from}-${item.to}-${String(item.time)}`;

interface DelegationRowProps {
  delegation: Delegation;
  account: string;
  cardColor: string;
  borderColor: string;
  textColor: string;
  textTertiaryColor: string;
}

const DelegationRow = React.memo<DelegationRowProps>(
  ({delegation, account, cardColor, borderColor, textColor, textTertiaryColor}) => (
    <View style={[styles.delegationItem, {backgroundColor: cardColor, borderColor}]}>
      <View style={styles.delegationLeft}>
        <Avatar username={account} size="sm" />
        <View style={styles.delegationInfo}>
          <Text style={[styles.delegationAccount, {color: textColor}]}>@{account}</Text>
          <Text style={[styles.delegationDate, {color: textTertiaryColor}]}>
            {formatDelegationDate(delegation.time)}
          </Text>
        </View>
      </View>
      <View style={styles.delegationRight}>
        <Text style={[styles.delegationAmount, {color: textColor}]}>{delegation.sp} SP</Text>
        <Text style={[styles.delegationVests, {color: textTertiaryColor}]}>
          {typeof delegation.vests === 'number' ? delegation.vests.toFixed(0) : '0'} VESTS
        </Text>
      </View>
    </View>
  ),
);

const DelegationsScreen: React.FC = () => {
  const {theme} = useTheme();
  const activeAccount = useAppSelector(state => state.activeAccount);
  const isMountedRef = useRef(true);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [incoming, setIncoming] = useState<Delegation[]>([]);
  const [outgoing, setOutgoing] = useState<Delegation[]>([]);
  const [activeTab, setActiveTab] = useState<'incoming' | 'outgoing'>('incoming');
  const [loadError, setLoadError] = useState(false);
  const [toast, setToast] = useState<{
    visible: boolean;
    message: string;
    type: 'success' | 'error';
  }>({visible: false, message: '', type: 'success'});

  const fetchDelegations = useCallback(async () => {
    if (!activeAccount?.name || !isMountedRef.current) {
      return;
    }

    try {
      let hasPartialError = false;

      // Fetch incoming & outgoing in PARALLEL for speed
      const [incomingResult, outgoingResult] = await Promise.allSettled([
        SteemDataService.getIncomingDelegations(activeAccount.name),
        SteemDataService.getOutgoingDelegations(activeAccount.name),
      ]);

      // Process incoming
      if (incomingResult.status === 'fulfilled') {
        const incomingData = incomingResult.value;
        const incomingDelegations = incomingData.map(d => {
          const vestsNum =
            typeof d.vests === 'number' ? d.vests : parseFloat(String(d.vests || 0)) || 0;
          // Synchronous conversion — globalProps are already cached from WalletScreen
          const sp = vestsToSp(`${String(vestsNum)} VESTS`);
          return {
            time: d.time,
            from: d.from,
            to: d.to,
            vests: vestsNum,
            sp,
          };
        });
        setIncoming(incomingDelegations);
      } else {
        if (__DEV__) {
          Logger.error('[Delegations] Failed to fetch incoming', incomingResult.reason);
        }
        hasPartialError = true;
      }

      // Process outgoing
      if (outgoingResult.status === 'fulfilled') {
        const outgoingData = outgoingResult.value;
        const outgoingDelegations = outgoingData.map(d => {
          const vestsNum =
            typeof d.vests === 'number' ? d.vests : parseFloat(String(d.vests || 0)) || 0;
          const sp = vestsToSp(`${String(vestsNum)} VESTS`);
          return {
            time: d.time,
            from: d.from,
            to: d.to,
            vests: vestsNum,
            sp,
          };
        });
        setOutgoing(outgoingDelegations);
      } else {
        if (__DEV__) {
          Logger.error('[Delegations] Failed to fetch outgoing', outgoingResult.reason);
        }
        hasPartialError = true;
      }

      const bothRejected =
        incomingResult.status === 'rejected' && outgoingResult.status === 'rejected';

      if (bothRejected) {
        setLoadError(true);
        setToast({
          visible: true,
          message: 'Failed to load delegations. Pull to refresh.',
          type: 'error',
        });
      } else {
        setLoadError(false);
        if (hasPartialError) {
          setToast({
            visible: true,
            message: 'Some delegation data failed to load.',
            type: 'error',
          });
        }
      }
    } catch (error) {
      Logger.error('[Delegations] Failed to fetch', error);
      setLoadError(true);
      setToast({
        visible: true,
        message: 'Failed to load delegations. Pull to refresh.',
        type: 'error',
      });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [activeAccount?.name]);

  useEffect(() => {
    void fetchDelegations();
  }, [fetchDelegations]);

  const onRefresh = useCallback(async () => {
    setIsRefreshing(true);
    setLoadError(false);
    await fetchDelegations();
  }, [fetchDelegations]);

  const renderDelegation = useCallback(
    ({item}: {item: Delegation}) => {
      const account = activeTab === 'incoming' ? item.from : item.to;
      return (
        <DelegationRow
          delegation={item}
          account={account}
          cardColor={theme.card}
          borderColor={theme.border}
          textColor={theme.text}
          textTertiaryColor={theme.textTertiary}
        />
      );
    },
    [activeTab, theme.card, theme.border, theme.text, theme.textTertiary],
  );

  const renderEmptyDelegations = useCallback(() => {
    if (loadError) {
      return (
        <View style={styles.emptyContainer}>
          <View style={[styles.emptyIcon, {backgroundColor: theme.accentMuted}]}>
            <Ionicons name="cloud-offline-outline" size={48} color={theme.textTertiary} />
          </View>
          <Text variant="h3" style={[styles.emptyTitle, {color: theme.text}]}>
            Failed to load
          </Text>
          <Text variant="body" style={[styles.emptySubtitle, {color: theme.textSecondary}]}>
            Pull down to retry loading delegations.
          </Text>
        </View>
      );
    }
    return (
      <View style={styles.emptyContainer}>
        <View style={[styles.emptyIcon, {backgroundColor: theme.accentMuted}]}>
          <Ionicons
            name={activeTab === 'incoming' ? 'arrow-down' : 'arrow-up'}
            size={48}
            color={theme.textTertiary}
          />
        </View>
        <Text variant="h3" style={[styles.emptyTitle, {color: theme.text}]}>
          No {activeTab} delegations
        </Text>
        <Text variant="body" style={[styles.emptySubtitle, {color: theme.textSecondary}]}>
          {activeTab === 'incoming'
            ? "You haven't received any delegations yet"
            : "You haven't delegated to anyone yet"}
        </Text>
      </View>
    );
  }, [loadError, activeTab, theme]);

  const currentList = activeTab === 'incoming' ? incoming : outgoing;
  const total = useMemo(() => calculateDelegationsTotal(currentList), [currentList]);

  return (
    <SafeAreaView
      style={[styles.container, {backgroundColor: theme.background}]}
      edges={['bottom']}>
      <Header title="Delegations" />

      {/* Summary Card */}
      <View style={styles.summaryContainer}>
        <View style={[styles.summaryCard, {backgroundColor: theme.card}]}>
          <Text style={[styles.summaryLabel, {color: theme.textSecondary}]}>
            Total {activeTab === 'incoming' ? 'Received' : 'Delegated'}
          </Text>
          <Text
            style={[styles.summaryAmount, {color: theme.text}]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.5}>
            {total} SP
          </Text>
          <Text style={[styles.summaryCount, {color: theme.textTertiary}]}>
            {currentList.length} {currentList.length === 1 ? 'delegation' : 'delegations'}
          </Text>
        </View>
      </View>

      {/* Tabs */}
      <View style={[styles.tabs, {borderBottomColor: theme.border}]}>
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={[styles.tab, activeTab === 'incoming' && {borderBottomColor: theme.primary}]}
          onPress={() => {
            setActiveTab('incoming');
          }}>
          <Ionicons
            name="arrow-down-circle-outline"
            size={20}
            color={activeTab === 'incoming' ? theme.primary : theme.textSecondary}
          />
          <Text
            style={[
              styles.tabText,
              {color: activeTab === 'incoming' ? theme.primary : theme.textSecondary},
            ]}>
            Incoming
          </Text>
          <View style={[styles.tabBadge, {backgroundColor: theme.accentMuted}]}>
            <Text style={[styles.tabBadgeText, {color: theme.text}]}>{incoming.length}</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={[styles.tab, activeTab === 'outgoing' && {borderBottomColor: theme.primary}]}
          onPress={() => {
            setActiveTab('outgoing');
          }}>
          <Ionicons
            name="arrow-up-circle-outline"
            size={20}
            color={activeTab === 'outgoing' ? theme.primary : theme.textSecondary}
          />
          <Text
            style={[
              styles.tabText,
              {color: activeTab === 'outgoing' ? theme.primary : theme.textSecondary},
            ]}>
            Outgoing
          </Text>
          <View style={[styles.tabBadge, {backgroundColor: theme.accentMuted}]}>
            <Text style={[styles.tabBadgeText, {color: theme.text}]}>{outgoing.length}</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* List */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.loadingText, {color: theme.textSecondary}]}>
            Loading delegations...
          </Text>
        </View>
      ) : (
        <FlatList
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          data={currentList}
          renderItem={renderDelegation}
          keyExtractor={delegationKeyExtractor}
          showsVerticalScrollIndicator={false}
          initialNumToRender={12}
          windowSize={21}
          maxToRenderPerBatch={10}
          updateCellsBatchingPeriod={50}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => {
                void onRefresh();
              }}
              tintColor={theme.primary}
            />
          }
          ListEmptyComponent={renderEmptyDelegations}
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  summaryContainer: {
    padding: 16,
  },
  summaryCard: {
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 15,
    fontWeight: '500',
    fontFamily: 'Inter-Medium',
    marginBottom: 8,
  },
  summaryAmount: {
    fontSize: 36,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
    letterSpacing: -0.5,
    marginBottom: 4,
    alignSelf: 'stretch',
    textAlign: 'center',
  },
  summaryCount: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 6,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabText: {
    fontSize: 15,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  tabBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    minWidth: 24,
    alignItems: 'center',
  },
  tabBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  delegationItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  delegationLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  delegationInfo: {
    marginLeft: 12,
    flex: 1,
  },
  delegationAccount: {
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
    marginBottom: 2,
  },
  delegationDate: {
    fontSize: 13,
    fontFamily: 'Inter-Regular',
  },
  delegationRight: {
    alignItems: 'flex-end',
    marginLeft: 12,
    flexShrink: 1,
  },
  delegationAmount: {
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
    marginBottom: 2,
  },
  delegationVests: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 80,
  },
  loadingText: {
    fontSize: 15,
    marginTop: 16,
    fontFamily: 'Inter-Regular',
  },
  emptyContainer: {
    paddingVertical: 80,
    alignItems: 'center',
  },
  emptyIcon: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 15,
    fontFamily: 'Inter-Regular',
    textAlign: 'center',
    paddingHorizontal: 32,
  },
});

export default DelegationsScreen;
