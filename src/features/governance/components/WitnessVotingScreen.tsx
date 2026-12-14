import {useAsyncEffect} from '@/shared/hooks/useAsyncEffect';
import {useNetwork} from '@/shared/context/NetworkContext';
/**
 * WitnessVotingScreen
 *
 * Screen for voting and managing witness votes.
 * Allows users to vote/unvote for witnesses.
 */

import React, {useState, useCallback, useMemo, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Linking,
  Keyboard,
} from 'react-native';
import {useNavigation, NavigationProp} from '@react-navigation/native';
import {MainStackParamList} from '@/navigators/types';
import {Ionicons} from '@expo/vector-icons';
import {useTheme} from '@/shared/context/theme.context';
import Header from '@/shared/components/Header';
import {useAppSelector, useAppDispatch} from '@/shared/hooks/redux';
import {getWitnessesByVote, witnessVote} from '@/utils/steemLibs.utils';
import {
  refreshActiveAccount,
  toggleActiveAccountWitnessVote,
} from '@/features/accounts/store/activeAccount.actions';
import {beautifyTransferError} from '@/utils/transfer.utils';
import useActiveKey from '@/features/auth/hooks/useActiveKey';
import {Avatar} from '@/shared/components';
import {Semantic} from '@/shared/styles/theme';
import {FeatureFlags, isFeatureEnabled} from '@/config/featureFlags.config';
import ConfirmDialog from '@/shared/components/ConfirmDialog';
import Toast from '@/shared/components/Toast';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Logger} from '@/services/logging';

import {Witness as SteemWitness} from '@/shared/types/steem.types';

interface Witness extends SteemWitness {
  rank: number;
  running_version: string;
}

const WITNESS_DISABLED_KEY = 'STM1111111111111111111111111111111114T1Anm';
const MAX_WITNESS_VOTES = 30;
const ROW_HIT_SLOP = {top: 10, bottom: 10, left: 10, right: 10};

function formatWitnessVotes(votes: string | number | undefined | null): string {
  if (!votes) {
    return '0.0B';
  }
  const parsed = typeof votes === 'number' ? votes : parseFloat(votes);
  if (isNaN(parsed) || !isFinite(parsed) || parsed < 0) {
    return '0.0B';
  }
  const num = parsed / 1e12;
  if (num >= 1000) {
    return `${(num / 1000).toFixed(1)}T`;
  }
  return `${num.toFixed(1)}B`;
}

interface WitnessRowProps {
  item: Witness;
  isVoted: boolean;
  isVoting: boolean;
  cardColor: string;
  primaryColor: string;
  textColor: string;
  textSecondaryColor: string;
  onOpenUrl: (url: string) => void;
  onVote: (witness: Witness, isVoted: boolean) => void;
}

const WitnessRow = React.memo<WitnessRowProps>(
  ({
    item,
    isVoted,
    isVoting,
    cardColor,
    primaryColor,
    textColor,
    textSecondaryColor,
    onOpenUrl,
    onVote,
  }) => (
    <View style={[styles.witnessItem, {backgroundColor: cardColor}]}>
      <View style={styles.rankContainer}>
        <Text style={[styles.rank, {color: textSecondaryColor}]}>
          {item.rank > 0 ? `#${String(item.rank)}` : '—'}
        </Text>
      </View>

      <Avatar username={item.owner} size="sm" />

      <View style={styles.witnessInfo}>
        <View style={styles.witnessHeader}>
          <Text style={[styles.witnessName, {color: textColor}]}>@{item.owner}</Text>
          {item.url && (
            <TouchableOpacity
              hitSlop={ROW_HIT_SLOP}
              accessibilityRole="button"
              onPress={() => {
                onOpenUrl(item.url);
              }}
              style={styles.urlButton}>
              <Ionicons name="link-outline" size={16} color={primaryColor} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.witnessDetails}>
          <Text style={[styles.detailText, {color: textSecondaryColor}]}>
            {formatWitnessVotes(item.votes)} votes
          </Text>
          <Text style={[styles.detailText, {color: textSecondaryColor}]}>
            v{item.running_version}
          </Text>
          <Text style={[styles.detailText, {color: textSecondaryColor}]}>
            {item.total_missed} missed
          </Text>
        </View>
      </View>

      <TouchableOpacity
        hitSlop={ROW_HIT_SLOP}
        accessibilityRole="button"
        style={[
          styles.voteButton,
          {
            backgroundColor: isVoted ? Semantic.success + '20' : 'transparent',
          },
        ]}
        onPress={() => {
          onVote(item, isVoted);
        }}
        disabled={isVoting}>
        {isVoting ? (
          <ActivityIndicator size="small" color={primaryColor} />
        ) : (
          <Ionicons
            name={isVoted ? 'checkmark-circle' : 'ellipse-outline'}
            size={24}
            color={isVoted ? Semantic.success : textSecondaryColor}
          />
        )}
      </TouchableOpacity>
    </View>
  ),
);

const witnessKeyExtractor = (item: Witness) => item.owner;

const WitnessVotingScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp<MainStackParamList>>();
  const {theme} = useTheme();
  const {isConnected} = useNetwork();
  const dispatch = useAppDispatch();

  const activeAccount = useAppSelector(state => state.activeAccount);
  const {withActiveKey} = useActiveKey();

  // Detect proxy — user's witness votes are delegated
  const usingProxy = activeAccount?.account?.proxy || null;

  const [witnesses, setWitnesses] = useState<Witness[]>([]);
  const [votedWitnesses, setVotedWitnesses] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [votingWitness, setVotingWitness] = useState<string | null>(null);
  const [showOnlyVoted, setShowOnlyVoted] = useState(false);

  // Confirm dialog state
  const pendingConfirmAction = useRef<(() => Promise<void>) | null>(null);
  const activeAccountNameRef = useRef<string | undefined>(activeAccount?.name);
  activeAccountNameRef.current = activeAccount?.name;
  const [confirmDialog, setConfirmDialog] = useState({
    visible: false,
    title: '',
    message: '',
    variant: 'warning' as 'warning' | 'danger',
    confirmLabel: 'Confirm',
  });
  const [toast, setToast] = useState<{
    visible: boolean;
    message: string;
    type: 'success' | 'error' | 'warning';
  }>({visible: false, message: '', type: 'success'});

  // Sync votedWitnesses from Redux activeAccount without re-fetching 250 witnesses
  React.useEffect(() => {
    if (activeAccount?.account?.witness_votes) {
      setVotedWitnesses(activeAccount.account.witness_votes);
    } else {
      setVotedWitnesses([]);
    }
  }, [activeAccount?.account?.witness_votes]);

  // Load witnesses
  const loadData = useCallback(async () => {
    setLoadError(false);
    try {
      // Get top witnesses — the only RPC call needed
      const witnessData = await getWitnessesByVote('', 250);
      const rankedWitnesses: Witness[] = witnessData
        .filter(w => w.signing_key !== WITNESS_DISABLED_KEY)
        .map((w, index) => ({
          ...w,
          rank: index + 1,
          running_version: (w.running_version as string) || '',
        }));
      setWitnesses(rankedWitnesses);
    } catch (error: unknown) {
      if (__DEV__) {
        Logger.error('Failed to load witnesses', error);
      }
      setLoadError(true);
      setToast({
        visible: true,
        message: 'Failed to load witnesses. Please try again.',
        type: 'error',
      });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useAsyncEffect(
    async _signal => {
      void dispatch(refreshActiveAccount());
      await loadData();
    },
    [loadData, dispatch],
  );

  // Handle refresh
  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    void dispatch(refreshActiveAccount());
    void loadData();
  }, [loadData, dispatch]);

  const votedWitnessSet = useMemo(() => new Set(votedWitnesses), [votedWitnesses]);

  // Filter witnesses
  const filteredWitnesses = useMemo(() => {
    let result = witnesses;

    if (showOnlyVoted) {
      const topSet = new Set(witnesses.map(w => w.owner));
      const extraVoted: Witness[] = votedWitnesses
        .filter(owner => !topSet.has(owner))
        .map(owner => ({
          owner,
          rank: 0,
          votes: '0',
          url: '',
          running_version: '',
          signing_key: '',
          total_produced: 0,
          total_missed: 0,
          is_disabled: false,
          props: {
            sbd_interest_rate: 0,
            account_creation_fee: '0.000 STEEM',
            maximum_block_size: 0,
          },
          last_confirmed_block_num: 0,
        }));
      result = [...witnesses.filter(w => votedWitnessSet.has(w.owner)), ...extraVoted];
    }

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(w => w.owner.toLowerCase().includes(query));
    }

    return result;
  }, [witnesses, searchQuery, showOnlyVoted, votedWitnesses, votedWitnessSet]);

  // Execute the actual vote/unvote (called from confirm dialog)
  const executeVote = useCallback(
    async (witness: Witness, isVoted: boolean) => {
      if (!activeAccount?.name) {
        return;
      }
      const accountName = activeAccount.name;
      setVotingWitness(witness.owner);
      try {
        await withActiveKey(async activeKey => {
          await witnessVote(
            activeKey,
            accountName,
            witness.owner,
            !isVoted, // approve = true to vote, false to unvote
          );
        });

        // Apply the single-witness delta against the latest ballot & active account state
        if (activeAccountNameRef.current?.toLowerCase() === accountName.toLowerCase()) {
          setVotedWitnesses(prev =>
            isVoted
              ? prev.filter(w => w !== witness.owner)
              : prev.includes(witness.owner)
                ? prev
                : [...prev, witness.owner],
          );
        }
        if (activeAccount.account) {
          dispatch(toggleActiveAccountWitnessVote(accountName, witness.owner, !isVoted));
        }

        setToast({
          visible: true,
          message: `Successfully ${isVoted ? 'unvoted' : 'voted for'} @${witness.owner}`,
          type: 'success',
        });
      } catch (error: unknown) {
        if (__DEV__) {
          Logger.error('Vote failed', error);
        }
        setToast({
          visible: true,
          message: beautifyTransferError(error),
          type: 'error',
        });
      } finally {
        setVotingWitness(null);
      }
    },
    [activeAccount?.name, activeAccount?.account, withActiveKey, dispatch],
  );

  // Perform the actual vote/unvote — shows confirm dialog
  const performVote = useCallback(
    (witness: Witness, isVoted: boolean) => {
      // Check vote limit
      if (!isVoted && votedWitnesses.length >= MAX_WITNESS_VOTES) {
        setToast({
          visible: true,
          message: `You can only vote for ${String(MAX_WITNESS_VOTES)} witnesses. Please unvote a witness first.`,
          type: 'warning',
        });
        return;
      }

      const action = isVoted ? 'Unvote' : 'Vote for';
      pendingConfirmAction.current = () => executeVote(witness, isVoted);
      setConfirmDialog({
        visible: true,
        title: `${action} Witness`,
        message: `${action} @${witness.owner}?`,
        variant: isVoted ? 'danger' : 'warning',
        confirmLabel: 'Confirm',
      });
    },
    [votedWitnesses, executeVote],
  );

  // Handle vote/unvote
  const handleVote = useCallback(
    (witness: Witness, isVoted: boolean) => {
      if (!activeAccount?.name || votingWitness) {
        return;
      }

      if (!isConnected) {
        setToast({visible: true, message: 'No internet connection.', type: 'error'});
        return;
      }

      // Check vote limit before showing any confirmation
      if (!isVoted && votedWitnesses.length >= MAX_WITNESS_VOTES) {
        setToast({
          visible: true,
          message: `You can only vote for ${String(MAX_WITNESS_VOTES)} witnesses. Please unvote a witness first.`,
          type: 'warning',
        });
        return;
      }

      // On Steem, account_witness_vote is rejected while a proxy is set, so
      // the proxy must be cleared first (Proxy screen). Block with clear guidance
      // instead of broadcasting a transaction that is guaranteed to fail.
      if (usingProxy) {
        setToast({
          visible: true,
          message: `Your votes follow proxy @${usingProxy}. Clear the proxy in the Proxy screen to vote directly.`,
          type: 'warning',
        });
        return;
      }

      performVote(witness, isVoted);
    },
    [
      activeAccount?.name,
      votingWitness,
      isConnected,
      usingProxy,
      votedWitnesses.length,
      performVote,
    ],
  );

  // Open witness URL
  const handleOpenUrl = useCallback((url: string) => {
    if (url && /^https?:\/\//i.test(url)) {
      Linking.openURL(url).catch((e: unknown) => {
        if (__DEV__) {
          Logger.error('[Witness] Failed to open URL', {
            error: e instanceof Error ? e.message : 'Unknown error',
          });
        }
      });
    }
  }, []);

  // Format votes
  // Render witness item
  const renderWitness = useCallback(
    ({item}: {item: Witness}) => (
      <WitnessRow
        item={item}
        isVoted={votedWitnessSet.has(item.owner)}
        isVoting={votingWitness === item.owner}
        cardColor={theme.card}
        primaryColor={theme.primary}
        textColor={theme.text}
        textSecondaryColor={theme.textSecondary}
        onOpenUrl={handleOpenUrl}
        onVote={handleVote}
      />
    ),
    [
      votedWitnessSet,
      votingWitness,
      theme.card,
      theme.primary,
      theme.text,
      theme.textSecondary,
      handleOpenUrl,
      handleVote,
    ],
  );

  // Feature flag guard
  if (!isFeatureEnabled(FeatureFlags.WITNESS_VOTING)) {
    return (
      <View style={[styles.container, {backgroundColor: theme.background}]}>
        <Header title="Witness Voting" />
        <View style={styles.loadingContainer}>
          <Ionicons name="time-outline" size={48} color={theme.textSecondary} />
          <Text style={[styles.emptyText, {color: theme.textSecondary}]}>
            Witness voting will be available soon.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView
      edges={['bottom']}
      style={[styles.container, {backgroundColor: theme.background}]}>
      <Header title="Witness Voting" />

      {/* Vote Count */}
      <View style={[styles.voteCount, {backgroundColor: theme.card}]}>
        <Ionicons name="people-outline" size={20} color={theme.primary} />
        <Text style={[styles.voteCountText, {color: theme.text}]}>
          {votedWitnesses.length} / {MAX_WITNESS_VOTES} votes used
        </Text>
      </View>

      {/* Proxy Warning */}
      {usingProxy && (
        <TouchableOpacity
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={`Proxy active: @${usingProxy}. Tap to manage.`}
          onPress={() => {
            navigation.navigate('Proxy');
          }}
          style={[styles.proxyBanner, {backgroundColor: Semantic.warning + '20'}]}>
          <Ionicons name="information-circle" size={18} color={Semantic.warning} />
          <Text style={[styles.proxyText, {color: Semantic.warning, flex: 1}]}>
            Your proxy @{usingProxy} votes on your behalf. Tap to manage.
          </Text>
          <Ionicons name="chevron-forward" size={16} color={Semantic.warning} />
        </TouchableOpacity>
      )}

      {/* Search & Filter */}
      <View style={styles.searchContainer}>
        <View style={[styles.searchInput, {backgroundColor: theme.card}]}>
          <Ionicons name="search-outline" size={20} color={theme.textSecondary} />
          <TextInput
            style={[styles.searchText, {color: theme.text}]}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search witnesses..."
            placeholderTextColor={theme.textSecondary}
            maxLength={16}
            returnKeyType="search"
            onSubmitEditing={Keyboard.dismiss}
          />
          {searchQuery ? (
            <TouchableOpacity
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
              accessibilityRole="button"
              onPress={() => {
                setSearchQuery('');
              }}>
              <Ionicons name="close-circle" size={20} color={theme.textSecondary} />
            </TouchableOpacity>
          ) : null}
        </View>
        <TouchableOpacity
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
          accessibilityRole="button"
          style={[
            styles.filterButton,
            {
              backgroundColor: showOnlyVoted ? theme.primary : theme.card,
            },
          ]}
          onPress={() => {
            setShowOnlyVoted(!showOnlyVoted);
          }}>
          <Ionicons
            name="checkmark-done"
            size={20}
            color={showOnlyVoted ? '#fff' : theme.textSecondary}
          />
        </TouchableOpacity>
      </View>

      {/* Witness List */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.loadingText, {color: theme.textSecondary}]}>
            Loading witnesses...
          </Text>
        </View>
      ) : (
        <FlatList
          initialNumToRender={15}
          windowSize={21}
          maxToRenderPerBatch={10}
          updateCellsBatchingPeriod={50}

          data={filteredWitnesses}
          renderItem={renderWitness}
          keyExtractor={witnessKeyExtractor}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor={theme.primary}
              colors={[theme.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons
                name={loadError ? 'cloud-offline-outline' : 'people-outline'}
                size={48}
                color={theme.textSecondary}
              />
              <Text style={[styles.emptyText, {color: theme.textSecondary}]}>
                {loadError
                  ? 'Failed to load witnesses'
                  : showOnlyVoted
                    ? 'No voted witnesses'
                    : 'No witnesses found'}
              </Text>
              {loadError && (
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={handleRefresh}
                  style={{
                    marginTop: 12,
                    paddingHorizontal: 16,
                    paddingVertical: 8,
                    borderRadius: 8,
                    backgroundColor: theme.primary,
                  }}>
                  <Text style={{color: '#fff', fontFamily: 'Inter-SemiBold', fontSize: 13}}>
                    Retry
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          }
        />
      )}

      {/* Confirm Dialog */}
      <ConfirmDialog
        visible={confirmDialog.visible}
        title={confirmDialog.title}
        message={confirmDialog.message}
        variant={confirmDialog.variant}
        confirmLabel={confirmDialog.confirmLabel}
        onConfirm={() => {
          void (async () => {
            setConfirmDialog(prev => ({...prev, visible: false}));
            if (pendingConfirmAction.current) {
              await pendingConfirmAction.current();
              pendingConfirmAction.current = null;
            }
          })();
        }}
        onCancel={() => {
          setConfirmDialog(prev => ({...prev, visible: false}));
          pendingConfirmAction.current = null;
        }}
        loading={votingWitness !== null}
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
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  voteCount: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    gap: 8,
  },
  voteCountText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
  },
  searchContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderRadius: 12,
    height: 44,
    gap: 8,
  },
  searchText: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'Inter-Regular',
  },
  filterButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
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
  },
  witnessItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    gap: 8,
  },
  rankContainer: {
    width: 32,
    alignItems: 'center',
  },
  rank: {
    fontSize: 12,
    fontFamily: 'Inter-Medium',
  },
  witnessInfo: {
    flex: 1,
    marginLeft: 4,
  },
  witnessHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  witnessName: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
  },
  urlButton: {
    padding: 4,
  },
  witnessDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 4,
    gap: 12,
  },
  detailText: {
    fontSize: 11,
    fontFamily: 'Inter-Regular',
    flexShrink: 1,
  },
  voteButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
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
  proxyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 12,
    gap: 8,
  },
  proxyText: {
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
});

export default WitnessVotingScreen;
