/**
 * ProposalsScreen
 *
 * Display and vote on Steem Decentralized Fund (SDF) proposals.
 */

import React, {useState, useEffect, useCallback, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Linking,
  ActivityIndicator,
} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {Logger} from '@/services/logging/Logger';
import {useTheme} from '@/shared/context/theme.context';
import Header from '@/shared/components/Header';
import {useAppSelector, useAppDispatch} from '@/shared/hooks/redux';
import {beautifyTransferError} from '@/utils/transfer.utils';
import useActiveKey from '@/features/auth/hooks/useActiveKey';
import {refreshActiveAccount} from '@/features/accounts/store/activeAccount.actions';
import {vestsToSp, getDynamicGlobalProperties, broadcast} from '@/utils/steemLibs.utils';
import {SteemClient} from '@/services/steem/SteemClient';

import {Semantic} from '@/shared/context/theme.context';
import {Avatar} from '@/shared/components/index';
import {FeatureFlags, isFeatureEnabled} from '@/config/featureFlags.config';
import ConfirmDialog from '@/shared/components/ConfirmDialog';
import Toast from '@/shared/components/Toast';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNetwork} from '@/shared/context/NetworkContext';

interface Proposal {
  id: number;
  proposal_id: number;
  creator: string;
  receiver: string;
  subject: string;
  daily_pay: string;
  total_votes: string;
  start_date: string;
  end_date: string;
  startDateLabel: string;
  endDateLabel: string;
  status: string;
  voted: boolean;
  totalVotesSP: string;
  funded: 'fully' | 'partially' | 'not_funded';
}

interface RawProposal {
  id: number;
  proposal_id: number;
  creator: string;
  receiver: string;
  subject: string;
  daily_pay: string;
  total_votes: string;
  start_date: string;
  end_date: string;
  status: string;
}

interface ProposalVote {
  voter: string;
  proposal: {proposal_id: number};
}

function formatProposalVotes(votes: number): string {
  if (isNaN(votes) || !isFinite(votes) || votes < 0) {
    return '0';
  }
  if (votes >= 1000000) {
    return (votes / 1000000).toFixed(2) + 'M';
  } else if (votes >= 1000) {
    return (votes / 1000).toFixed(2) + 'K';
  }
  return votes.toFixed(0);
}

function formatProposalDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return isNaN(d.getTime()) ? dateStr : d.toLocaleDateString();
  } catch {
    return dateStr;
  }
}

function getFundedBadgeColor(funded: string, fallbackColor: string): string {
  switch (funded) {
    case 'fully':
      return Semantic.success;
    case 'partially':
      return Semantic.warning;
    default:
      return fallbackColor;
  }
}

const proposalKeyExtractor = (item: Proposal) => item.proposal_id.toString();

interface ProposalRowProps {
  item: Proposal;
  isVoting: boolean;
  canVote: boolean;
  cardColor: string;
  textColor: string;
  textSecondaryColor: string;
  primaryColor: string;
  onOpenProposal: (proposalId: number) => void;
  onOpenCreator: (creator: string) => void;
  onVote: (proposal: Proposal) => void;
}

const ProposalRow = React.memo<ProposalRowProps>(
  ({
    item,
    isVoting,
    canVote,
    cardColor,
    textColor,
    textSecondaryColor,
    primaryColor,
    onOpenProposal,
    onOpenCreator,
    onVote,
  }) => {
    const fundedColor = getFundedBadgeColor(item.funded, textSecondaryColor);

    return (
      <View style={[styles.proposalCard, {backgroundColor: cardColor}]}>
        {/* Header */}
        <View style={styles.proposalHeader}>
          <TouchableOpacity
            style={styles.proposalTitleContainer}
            onPress={() => {
              onOpenProposal(item.proposal_id);
            }}>
            <Text style={[styles.proposalTitle, {color: textColor}]} numberOfLines={2}>
              {item.subject}
            </Text>
            <Ionicons name="open-outline" size={14} color={primaryColor} style={styles.linkIcon} />
          </TouchableOpacity>
          <View style={[styles.fundedBadge, {backgroundColor: fundedColor + '20'}]}>
            <Text style={[styles.fundedText, {color: fundedColor}]}>
              {item.funded === 'fully'
                ? 'Funded'
                : item.funded === 'partially'
                  ? 'Partial'
                  : 'Not Funded'}
            </Text>
          </View>
        </View>

        {/* Creator */}
        <TouchableOpacity
          style={styles.creatorRow}
          onPress={() => {
            onOpenCreator(item.creator);
          }}>
          <Avatar username={item.creator} size="xs" />
          <Text style={[styles.creatorLabel, {color: textSecondaryColor}]}>by </Text>
          <Text style={[styles.creatorName, {color: primaryColor}]}>@{item.creator}</Text>
          {item.receiver !== item.creator && (
            <>
              <Text style={[styles.receiverText, {color: textSecondaryColor}]}> → </Text>
              <Avatar username={item.receiver} size="xs" />
              <Text style={[styles.receiverText, {color: textSecondaryColor}]}>
                @{item.receiver}
              </Text>
            </>
          )}
        </TouchableOpacity>

        {/* Details — Row 1: Daily + Votes */}
        <View style={styles.detailsRow}>
          <View style={styles.detailItem}>
            <Text style={[styles.detailLabel, {color: textSecondaryColor}]}>Daily</Text>
            <Text style={[styles.detailValue, {color: textColor}]}>{item.daily_pay}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={[styles.detailLabel, {color: textSecondaryColor}]}>Votes</Text>
            <Text style={[styles.detailValue, {color: textColor}]}>{item.totalVotesSP} SP</Text>
          </View>
        </View>

        {/* Details — Row 2: Start + End */}
        <View style={styles.detailsRow2}>
          <View style={styles.detailItem}>
            <Text style={[styles.detailLabel, {color: textSecondaryColor}]}>Start</Text>
            <Text style={[styles.detailValue, {color: textColor}]}>{item.startDateLabel}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={[styles.detailLabel, {color: textSecondaryColor}]}>End</Text>
            <Text style={[styles.detailValue, {color: textColor}]}>{item.endDateLabel}</Text>
          </View>
        </View>

        {/* Vote Button */}
        <TouchableOpacity
          style={[
            styles.voteButton,
            {
              backgroundColor: item.voted ? primaryColor + '20' : primaryColor,
              borderWidth: item.voted ? 1 : 0,
              borderColor: primaryColor,
            },
          ]}
          onPress={() => {
            onVote(item);
          }}
          disabled={isVoting || !canVote}>
          {isVoting ? (
            <ActivityIndicator size="small" color={item.voted ? primaryColor : '#fff'} />
          ) : (
            <>
              <Ionicons
                name={item.voted ? 'checkmark-circle' : 'thumbs-up-outline'}
                size={18}
                color={item.voted ? primaryColor : '#fff'}
              />
              <Text style={[styles.voteButtonText, {color: item.voted ? primaryColor : '#fff'}]}>
                {item.voted ? 'Voted' : 'Vote'}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    );
  },
);

const ProposalsScreen: React.FC = () => {
  const {theme} = useTheme();
  const {isConnected} = useNetwork();
  const dispatch = useAppDispatch();

  const activeAccount = useAppSelector(state => state.activeAccount);
  const {withActiveKey} = useActiveKey();

  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [votingProposal, setVotingProposal] = useState<number | null>(null);

  // Confirm dialog state
  const pendingConfirmAction = useRef<(() => Promise<void>) | null>(null);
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

  // Read proxy directly from Redux — no extra state needed
  const usingProxy = activeAccount?.account?.proxy || null;

  // Load proposals in parallel to minimize initial waterfall latency
  const loadProposals = useCallback(async () => {
    setLoadError(false);
    try {
      const voterName = usingProxy || activeAccount?.name;

      const [, daoResult, proposalsResult, votesResult] = await Promise.all([
        getDynamicGlobalProperties().catch(() => null),
        SteemClient.getInstance()
          .getAccount('steem.dao')
          .catch((e: unknown) => {
            Logger.warn('[Proposals] Failed to get dao balance', {
              error: e instanceof Error ? e.message : 'Unknown error',
            });
            return null;
          }),
        SteemClient.getInstance().listProposals() as Promise<RawProposal[]>,
        voterName
          ? (
              SteemClient.getInstance().listProposalVotes(voterName) as Promise<ProposalVote[]>
            ).catch((e: unknown) => {
              Logger.warn('[Proposals] Failed to get votes', {
                error: e instanceof Error ? e.message : 'Unknown error',
              });
              return [] as ProposalVote[];
            })
          : Promise.resolve([] as ProposalVote[]),
      ]);

      let dailyBudget = 0;
      if (daoResult?.sbd_balance) {
        dailyBudget = parseFloat(daoResult.sbd_balance.split(' ')[0]) / 100;
      }

      const votedProposalSet = new Set<number>();
      if (voterName) {
        for (const v of votesResult) {
          if (v.voter === voterName) {
            votedProposalSet.add(v.proposal.proposal_id);
          }
        }
      }

      // Process proposals — sync vestsToSp (no async per-proposal)
      const returnProposal = proposalsResult.find(
        p => p.proposal_id === 0 || p.receiver === 'steem.dao',
      );
      const returnProposalVotes = returnProposal ? parseFloat(returnProposal.total_votes) || 0 : 0;

      let remainingBudget = dailyBudget;
      const processedProposals: Proposal[] = proposalsResult.map(p => {
        const dailyPay = parseFloat(p.daily_pay?.split(' ')?.[0] ?? '0') || 0;
        const propVotes = parseFloat(p.total_votes) || 0;

        let funded: 'fully' | 'partially' | 'not_funded' = 'not_funded';
        if (
          p.status !== 'inactive' &&
          p.proposal_id !== 0 &&
          p.receiver !== 'steem.dao' &&
          propVotes >= returnProposalVotes &&
          remainingBudget > 0
        ) {
          if (remainingBudget >= dailyPay) {
            funded = 'fully';
            remainingBudget -= dailyPay;
          } else {
            funded = 'partially';
            remainingBudget = 0;
          }
        }

        // Convert total_votes (VESTS) to SP — sync, uses cached globalProps
        const totalVotesVests = (parseFloat(p.total_votes) || 0) / 1000000;
        const totalVotesSP = vestsToSp(totalVotesVests.toString());

        return {
          id: p.id,
          proposal_id: p.proposal_id,
          creator: p.creator,
          receiver: p.receiver,
          subject: p.subject,
          daily_pay: p.daily_pay,
          total_votes: p.total_votes,
          start_date: p.start_date,
          end_date: p.end_date,
          startDateLabel: formatProposalDate(p.start_date),
          endDateLabel: formatProposalDate(p.end_date),
          status: p.status,
          voted: votedProposalSet.has(p.proposal_id),
          totalVotesSP: formatProposalVotes(parseFloat(totalVotesSP)),
          funded,
        };
      });

      setProposals(processedProposals);
    } catch (error: unknown) {
      Logger.error('[Proposals] Failed to load proposals', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      setLoadError(true);
      setToast({
        visible: true,
        message: 'Failed to load proposals. Please try again.',
        type: 'error',
      });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [activeAccount?.name, usingProxy]);

  useEffect(() => {
    void loadProposals();
  }, [loadProposals]);

  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    void loadProposals();
  }, [loadProposals]);

  // Execute proposal vote (called from confirm dialog)
  const executeProposalVote = useCallback(
    async (proposal: Proposal) => {
      if (!activeAccount?.name) {
        return;
      }
      setVotingProposal(proposal.proposal_id);
      try {
        await withActiveKey(async activeKey => {
          await broadcast(
            activeKey,
            [
              {
                type: 'update_proposal_votes',
                voter: activeAccount.name,
                proposal_ids: [proposal.proposal_id],
                approve: !proposal.voted,
                extensions: [],
              } as unknown as import('@/shared/types/steem-operations.types').SteemOperation,
            ],
            'active',
          );
        });

        // Update local state
        setProposals(prev =>
          prev.map(p => (p.proposal_id === proposal.proposal_id ? {...p, voted: !p.voted} : p)),
        );

        void dispatch(refreshActiveAccount());

        setToast({
          visible: true,
          message: `Successfully ${proposal.voted ? 'removed vote from' : 'voted for'} the proposal.`,
          type: 'success',
        });
      } catch (error: unknown) {
        Logger.error('[Proposals] Vote failed', {
          error: error instanceof Error ? error.message : 'Unknown error',
        });
        setToast({
          visible: true,
          message: beautifyTransferError(error),
          type: 'error',
        });
      } finally {
        setVotingProposal(null);
      }
    },
    [activeAccount?.name, withActiveKey, dispatch],
  );

  // Handle vote/unvote
  const handleVote = useCallback(
    (proposal: Proposal) => {
      if (!activeAccount?.name || votingProposal !== null) {
        return;
      }

      if (!isConnected) {
        setToast({
          visible: true,
          message: 'No internet connection.',
          type: 'error',
        });
        return;
      }

      if (usingProxy) {
        setToast({
          visible: true,
          message: `You are using @${usingProxy} as your proxy. They vote on proposals on your behalf.`,
          type: 'warning',
        });
        return;
      }

      const action = proposal.voted ? 'Remove vote from' : 'Vote for';
      pendingConfirmAction.current = () => executeProposalVote(proposal);
      setConfirmDialog({
        visible: true,
        title: `${action} Proposal`,
        message: `${action} "${proposal.subject}"?`,
        variant: 'warning',
        confirmLabel: 'Confirm',
      });
    },
    [activeAccount?.name, votingProposal, isConnected, usingProxy, executeProposalVote],
  );

  // Open proposal in browser
  const openProposal = useCallback((proposalId: number) => {
    Linking.openURL(`https://steempro.com/proposals/${String(proposalId)}`).catch((e: unknown) => {
      Logger.warn('[Proposals] Failed to open proposal URL', {
        error: e instanceof Error ? e.message : 'Unknown error',
      });
    });
  }, []);

  // Open creator profile
  const openCreator = useCallback((creator: string) => {
    Linking.openURL(`https://steempro.com/@${creator}`).catch((e: unknown) => {
      Logger.warn('[Proposals] Failed to open creator profile', {
        error: e instanceof Error ? e.message : 'Unknown error',
      });
    });
  }, []);

  const canVote = !usingProxy && isFeatureEnabled(FeatureFlags.PROPOSALS_VOTING);

  // Render proposal item
  const renderProposal = useCallback(
    ({item}: {item: Proposal}) => (
      <ProposalRow
        item={item}
        isVoting={votingProposal === item.proposal_id}
        canVote={canVote}
        cardColor={theme.card}
        textColor={theme.text}
        textSecondaryColor={theme.textSecondary}
        primaryColor={theme.primary}
        onOpenProposal={openProposal}
        onOpenCreator={openCreator}
        onVote={handleVote}
      />
    ),
    [
      votingProposal,
      canVote,
      theme.card,
      theme.text,
      theme.textSecondary,
      theme.primary,
      openProposal,
      openCreator,
      handleVote,
    ],
  );

  return (
    <SafeAreaView
      edges={['bottom']}
      style={[styles.container, {backgroundColor: theme.background}]}>
      <Header title="Proposals (SDF)" rightIcon="refresh-outline" onRightPress={handleRefresh} />

      {/* Proxy Warning */}
      {usingProxy && (
        <View style={[styles.proxyBanner, {backgroundColor: Semantic.warning + '20'}]}>
          <Ionicons name="information-circle" size={18} color={Semantic.warning} />
          <Text style={[styles.proxyText, {color: Semantic.warning}]}>
            Your proxy @{usingProxy} votes on your behalf
          </Text>
        </View>
      )}

      {/* Info Card */}
      <View style={[styles.infoCard, {backgroundColor: theme.card}]}>
        <Ionicons name="bulb-outline" size={20} color={theme.primary} />
        <Text style={[styles.infoText, {color: theme.textSecondary}]}>
          Vote for proposals to fund Steem development and community projects. Proposals above the
          return proposal receive funding.
        </Text>
      </View>

      {/* Proposals List */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.loadingText, {color: theme.textSecondary}]}>
            Loading proposals...
          </Text>
        </View>
      ) : (
        <FlatList
          data={proposals}
          renderItem={renderProposal}
          keyExtractor={proposalKeyExtractor}
          contentContainerStyle={styles.listContent}
          initialNumToRender={8}
          windowSize={21}
          maxToRenderPerBatch={8}
          updateCellsBatchingPeriod={50}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor={theme.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons
                name={loadError ? 'cloud-offline-outline' : 'document-outline'}
                size={48}
                color={theme.textSecondary}
              />
              <Text style={[styles.emptyText, {color: theme.textSecondary}]}>
                {loadError ? 'Failed to load proposals' : 'No active proposals found'}
              </Text>
              {loadError && (
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={handleRefresh}
                  style={{
                    marginTop: 8,
                    paddingHorizontal: 16,
                    paddingVertical: 8,
                    borderRadius: 8,
                    backgroundColor: theme.primary,
                  }}>
                  <Text style={{color: '#fff', fontWeight: '600', fontSize: 13}}>Retry</Text>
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
          setConfirmDialog(prev => ({...prev, visible: false}));
          if (pendingConfirmAction.current) {
            void pendingConfirmAction.current();
            pendingConfirmAction.current = null;
          }
        }}
        onCancel={() => {
          setConfirmDialog(prev => ({...prev, visible: false}));
          pendingConfirmAction.current = null;
        }}
        loading={votingProposal !== null}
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

  proxyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  proxyText: {
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    gap: 10,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  proposalCard: {
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  proposalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  proposalTitleContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginRight: 8,
  },
  proposalTitle: {
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
    lineHeight: 20,
  },
  linkIcon: {
    marginLeft: 4,
    marginTop: 3,
  },
  fundedBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  fundedText: {
    fontSize: 11,
    fontWeight: '600',
  },
  creatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 6,
    flexWrap: 'wrap',
  },
  creatorLabel: {
    fontSize: 13,
  },
  creatorName: {
    fontSize: 13,
    fontWeight: '500',
  },
  receiverText: {
    fontSize: 13,
  },
  detailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(128,128,128,0.1)',
  },
  detailItem: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 11,
    marginBottom: 2,
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '500',
  },
  detailsRow2: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  voteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  voteButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 60,
    gap: 12,
  },
  emptyText: {
    fontSize: 14,
  },
});

export default ProposalsScreen;
