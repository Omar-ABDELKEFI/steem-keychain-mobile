import {useState, useCallback, useEffect, useRef, useMemo} from 'react';
import {useAppSelector} from '@/shared/hooks/redux';
import {SteemDataService} from '@/services/steem/SteemDataService';
import {SdsAccountOperation} from '@/shared/types/sds.interface';
import {Logger} from '@/services/logging';
import {isOwnAction} from '@/utils/history.utils';

export type FilterType =
  'all' | 'transfer' | 'vote' | 'rewards' | 'power' | 'witness' | 'social' | 'account';

export const BASE_FILTER_OPTIONS: {key: FilterType; label: string}[] = [
  {key: 'all', label: 'All'},
  {key: 'transfer', label: 'Transfers'},
  {key: 'vote', label: 'Votes'},
  {key: 'rewards', label: 'Rewards'},
  {key: 'power', label: 'Power'},
  {key: 'witness', label: 'Witness'},
  {key: 'social', label: 'Social'},
  {key: 'account', label: 'Account'},
];

const FILTER_OP_TYPES: Record<FilterType, string> = {
  all: '',
  transfer:
    'transfer,transfer_to_savings,transfer_from_savings,cancel_transfer_from_savings,fill_transfer_from_savings,convert,fill_convert_request,escrow_transfer,escrow_approve,escrow_dispute,escrow_release',
  vote: 'vote',
  rewards:
    'curation_reward,author_reward,producer_reward,claim_reward_balance,comment_benefactor_reward,liquidity_reward,interest,proposal_pay,sps_fund',
  power:
    'transfer_to_vesting,withdraw_vesting,fill_vesting_withdraw,delegate_vesting_shares,return_vesting_delegation,set_withdraw_vesting_route',
  witness:
    'account_witness_vote,account_witness_proxy,witness_update,witness_set_properties,feed_publish,shutdown_witness',
  social: 'comment,delete_comment,custom_json,custom,comment_options',
  account:
    'account_create,account_create_with_delegation,account_update,account_update2,create_claimed_account,claim_account,change_recovery_account,recover_account,request_account_recovery,decline_voting_rights,fill_order,limit_order_create,limit_order_create2,limit_order_cancel,create_proposal,remove_proposal,update_proposal_votes,hardfork,hardfork23,pow,pow2',
};

const PAGE_SIZE = 200;
const FETCH_LIMIT = 10000;
const MAX_FETCH_ROUNDS = 5;
const STEEM_GENESIS = 1458835200;

function buildTimeWindows(): {fromTime: number; toTime: number}[] {
  const now = Math.floor(Date.now() / 1000);
  const day = 86400;
  const boundaries = [
    now,
    now - 7 * day,
    now - 30 * day,
    now - 90 * day,
    now - 365 * day,
    now - 3 * 365 * day,
    STEEM_GENESIS,
  ];

  const windows: {fromTime: number; toTime: number}[] = [];
  for (let i = 0; i < boundaries.length - 1; i++) {
    windows.push({fromTime: Reflect.get(boundaries, i + 1), toTime: Reflect.get(boundaries, i)});
  }
  return windows;
}

export const useAccountHistory = () => {
  const activeAccount = useAppSelector(state => state.activeAccount);

  const [history, setHistory] = useState<SdsAccountOperation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [filter, setFilter] = useState<FilterType>('all');
  const [loadError, setLoadError] = useState(false);
  const [searchingOlder, setSearchingOlder] = useState(false);
  const [isWitness, setIsWitness] = useState(false);

  const filterOptions = useMemo(
    () => (isWitness ? BASE_FILTER_OPTIONS : BASE_FILTER_OPTIONS.filter(f => f.key !== 'witness')),
    [isWitness],
  );

  const [toast, setToast] = useState<{
    visible: boolean;
    message: string;
    type: 'success' | 'error';
  }>({visible: false, message: '', type: 'success'});

  const abortControllerRef = useRef<AbortController | null>(null);
  const isLoadingMoreRef = useRef(false);
  const bufferRef = useRef<SdsAccountOperation[]>([]);
  const loadGenRef = useRef(0);
  const allWindowsDoneRef = useRef(false);

  const lastFetchedIdRef = useRef<number>(-1);

  const windowIndexRef = useRef(0);
  const windowsRef = useRef<{fromTime: number; toTime: number}[]>([]);
  const windowOffsetRef = useRef(0);

  const fillBufferAllTab = useCallback(
    async (gen: number, limit: number, signal: AbortSignal, rounds = 0): Promise<void> => {
      if (!activeAccount?.name || allWindowsDoneRef.current) {
        return;
      }
      const accountName = activeAccount.name;
      if (rounds >= MAX_FETCH_ROUNDS) {
        return;
      }

      try {
        const {operations: ops} = await SteemDataService.getHistoryFromStartId(
          accountName,
          lastFetchedIdRef.current,
          limit,
          signal,
        );

        if (gen !== loadGenRef.current) {
          return;
        }

        if (!ops || ops.length === 0) {
          allWindowsDoneRef.current = true;
          return;
        }

        const lastId = ops[ops.length - 1].id;
        if (lastId <= 0) {
          allWindowsDoneRef.current = true;
          lastFetchedIdRef.current = -1;
        } else {
          lastFetchedIdRef.current = lastId - 1;
        }
        const ownOps = ops.filter((op: SdsAccountOperation) => isOwnAction(op.op, accountName));
        bufferRef.current = [...bufferRef.current, ...ownOps];

        if (
          bufferRef.current.length < PAGE_SIZE &&
          !allWindowsDoneRef.current &&
          lastFetchedIdRef.current >= 0
        ) {
          await fillBufferAllTab(gen, FETCH_LIMIT, signal, rounds + 1);
        }
      } catch (err: unknown) {
        if ((err as Error).name !== 'AbortError' && (err as Error).message !== 'canceled') {
          Logger.error('fillBufferAllTab Error', err);
          throw err;
        }
      }
    },
    [activeAccount?.name],
  );

  const fillBufferFiltered = useCallback(
    async (
      gen: number,
      opTypes: string,
      limit: number,
      signal: AbortSignal,
      rounds = 0,
    ): Promise<void> => {
      if (!activeAccount?.name || allWindowsDoneRef.current) {
        return;
      }
      const accountName = activeAccount.name;
      if (rounds >= MAX_FETCH_ROUNDS) {
        return;
      }

      if (windowIndexRef.current >= windowsRef.current.length) {
        allWindowsDoneRef.current = true;
        return;
      }

      const {fromTime, toTime} = windowsRef.current[windowIndexRef.current];

      try {
        const {operations: ops} = await SteemDataService.getHistoryByOpTypesTime(
          accountName,
          opTypes,
          fromTime,
          toTime,
          limit,
          windowOffsetRef.current,
          signal,
        );

        if (gen !== loadGenRef.current) {
          return;
        }

        if (!ops || ops.length === 0) {
          windowIndexRef.current += 1;
          windowOffsetRef.current = 0;
          await fillBufferFiltered(gen, opTypes, limit, signal, rounds + 1);
          return;
        }

        windowOffsetRef.current += ops.length;
        const ownOps = ops.filter((op: SdsAccountOperation) => isOwnAction(op.op, accountName));
        bufferRef.current = [...bufferRef.current, ...ownOps];

        if (ops.length < limit) {
          windowIndexRef.current += 1;
          windowOffsetRef.current = 0;
        }

        if (bufferRef.current.length < PAGE_SIZE && !allWindowsDoneRef.current) {
          await fillBufferFiltered(gen, opTypes, limit, signal, rounds + 1);
        }
      } catch (err: unknown) {
        if ((err as Error).name !== 'AbortError' && (err as Error).message !== 'canceled') {
          Logger.error('fillBufferFiltered Error', err);
          throw err;
        }
      }
    },
    [activeAccount?.name],
  );

  const flushBufferToState = useCallback((gen: number) => {
    if (gen !== loadGenRef.current) {
      return;
    }

    if (bufferRef.current.length > 0) {
      const chunk = bufferRef.current.slice(0, PAGE_SIZE);
      bufferRef.current = bufferRef.current.slice(PAGE_SIZE);

      setHistory(prev => {
        const unique = [...prev];
        const seen = new Set(prev.map(x => x.id));
        for (const c of chunk) {
          if (!seen.has(c.id)) {
            unique.push(c);
            seen.add(c.id);
          }
        }
        return unique;
      });
      setHasMore(bufferRef.current.length > 0 || !allWindowsDoneRef.current);
    } else {
      setHasMore(false);
    }
  }, []);

  const resetAndLoad = useCallback(
    async (currentFilter: FilterType, isRefresh = false) => {
      if (!activeAccount?.name) {
        return;
      }

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      loadGenRef.current += 1;
      const currentGen = loadGenRef.current;

      bufferRef.current = [];
      allWindowsDoneRef.current = false;
      lastFetchedIdRef.current = -1;
      windowIndexRef.current = 0;
      windowOffsetRef.current = 0;
      windowsRef.current = buildTimeWindows();
      isLoadingMoreRef.current = false;

      if (!isRefresh) {
        setIsLoading(true);
        setHistory([]);
      }
      setLoadError(false);
      setHasMore(true);

      try {
        if (currentFilter === 'all') {
          await fillBufferAllTab(currentGen, PAGE_SIZE, controller.signal);
        } else {
          const opTypes = Reflect.get(FILTER_OP_TYPES, currentFilter);
          await fillBufferFiltered(currentGen, opTypes, PAGE_SIZE, controller.signal);
        }

        if (isRefresh && currentGen === loadGenRef.current) {
          setHistory([]);
        }
        flushBufferToState(currentGen);

        if (activeAccount.account) {
          const acc = activeAccount.account as {witness_votes?: string[]; proxy?: string};
          const witnessVotes = acc.witness_votes || [];
          const isProxy = !!acc.proxy;
          setIsWitness(witnessVotes.length > 0 || isProxy);
        }
      } catch (err: unknown) {
        if ((err as Error).name !== 'AbortError' && (err as Error).message !== 'canceled') {
          setLoadError(true);
          setToast({visible: true, message: 'Failed to load history.', type: 'error'});
        }
      } finally {
        if (currentGen === loadGenRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
          setSearchingOlder(false);
        }
      }
    },
    [
      activeAccount?.name,
      activeAccount?.account,
      fillBufferAllTab,
      fillBufferFiltered,
      flushBufferToState,
    ],
  );

  useEffect(() => {
    void resetAndLoad(filter, false);
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
    // Only reload when filter or account name changes, not on background account balance updates
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, activeAccount?.name]);

  const loadMore = useCallback(async () => {
    if (isLoading || isRefreshing || isLoadingMoreRef.current || !hasMore || !activeAccount?.name) {
      return;
    }

    if (bufferRef.current.length >= PAGE_SIZE) {
      flushBufferToState(loadGenRef.current);
      return;
    }

    isLoadingMoreRef.current = true;
    setIsLoadingMore(true);
    if (bufferRef.current.length === 0) {
      setSearchingOlder(true);
    }

    const controller = abortControllerRef.current || new AbortController();
    const currentGen = loadGenRef.current;

    try {
      if (filter === 'all') {
        await fillBufferAllTab(currentGen, Math.max(PAGE_SIZE, FETCH_LIMIT / 2), controller.signal);
      } else {
        const opTypes = Reflect.get(FILTER_OP_TYPES, filter);
        await fillBufferFiltered(
          currentGen,
          opTypes,
          Math.max(PAGE_SIZE, FETCH_LIMIT / 2),
          controller.signal,
        );
      }

      flushBufferToState(currentGen);
    } catch (err: unknown) {
      if ((err as Error).name !== 'AbortError' && (err as Error).message !== 'canceled') {
        setToast({visible: true, message: 'Failed to load older operations.', type: 'error'});
      }
    } finally {
      if (currentGen === loadGenRef.current) {
        setIsLoadingMore(false);
        setSearchingOlder(false);
        isLoadingMoreRef.current = false;
      }
    }
  }, [
    isLoading,
    isRefreshing,
    hasMore,
    activeAccount?.name,
    filter,
    fillBufferAllTab,
    fillBufferFiltered,
    flushBufferToState,
  ]);

  const onRefresh = useCallback(() => {
    setIsRefreshing(true);
    void resetAndLoad(filter, true);
  }, [filter, resetAndLoad]);

  return {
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
    resetAndLoad,
  };
};
